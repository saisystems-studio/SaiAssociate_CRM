import csv
from datetime import date
from decimal import Decimal

from django.db.models import OuterRef, Subquery, Sum
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, serializers
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .access import is_super_admin, staff_grants
from .models import Customer, Product, Task, TaskUpdate, Transaction


class TransactionSerializer(serializers.ModelSerializer):
    party_name = serializers.CharField(source="customer.customer_name", read_only=True)
    product_name = serializers.CharField(source="product.product_name", read_only=True)
    pending_amount = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = Transaction
        fields = (
            "id", "customer", "party_name", "product", "product_name", "amount",
            "paid_amount", "pending_amount", "transaction_date", "due_date",
        )

    def validate(self, values):
        def field_value(key, default=None):
            return values.get(key, getattr(self.instance, key, default))

        amount = field_value("amount")
        paid = field_value("paid_amount", Decimal("0"))
        if amount <= 0:
            raise ValidationError({"amount": "Amount must be greater than zero."})
        if paid < 0 or paid > amount:
            raise ValidationError({"paid_amount": "Paid amount must be between zero and the amount."})
        if field_value("due_date") < field_value("transaction_date"):
            raise ValidationError({"due_date": "Due date cannot be before the transaction date."})
        return values


class TransactionFilters(serializers.Serializer):
    party = serializers.CharField(required=False, allow_blank=True, max_length=150)
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)

    def validate(self, values):
        if values.get("start") and values.get("end") and values["start"] > values["end"]:
            raise ValidationError({"end": "End date cannot be before start date."})
        return values


class ReportFilters(TransactionFilters):
    staff = serializers.CharField(required=False, allow_blank=True, max_length=150)
    service = serializers.CharField(required=False, allow_blank=True, max_length=100)
    status = serializers.ChoiceField(required=False, choices=("partial", "complete"))
    export = serializers.ChoiceField(required=False, choices=("csv",))


def filters_for(request, serializer_class):
    serializer = serializer_class(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def apply_filters(queryset, values, fields):
    return queryset.filter(**{
        lookup: values[key] for key, lookup in fields.items() if values.get(key)
    })


def transactions():
    return Transaction.objects.select_related("customer", "product")


class TransactionListAPIView(generics.ListCreateAPIView):
    crm_page = "/transactions"
    serializer_class = TransactionSerializer

    def get_queryset(self):
        return apply_filters(transactions(), filters_for(self.request, TransactionFilters), {
            "party": "customer__customer_name__icontains",
            "start": "transaction_date__gte",
            "end": "transaction_date__lte",
        })


class TransactionDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    crm_page = "/transactions"
    serializer_class = TransactionSerializer
    queryset = transactions()


class TransactionOptionsAPIView(APIView):
    crm_page = "/transactions"

    def get(self, request):
        return Response({
            "customers": list(Customer.objects.order_by("customer_name").values("id", "customer_name")),
            "products": list(Product.objects.order_by("product_name").values("id", "product_name")),
        })


def csv_text(value):
    if isinstance(value, str) and value.lstrip()[:1] in ("=", "+", "-", "@"):
        return "'" + value
    if isinstance(value, str) and value[:1] in ("\t", "\r", "\n"):
        return "'" + value
    return value


def report_response(columns, rows, values, filename, totals=None, label_key="party_name"):
    if values.get("export") == "csv":
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="{filename}.csv"'
        response.write("\ufeff")
        writer = csv.writer(response)
        writer.writerow(columns.values())
        for row in rows:
            writer.writerow(csv_text(row[key]) for key in columns)
        if totals:
            summary = {**totals, label_key: "Total"}
            writer.writerow(summary.get(key, "") for key in columns)
        return response
    return Response({
        "columns": [{"key": key, "label": label} for key, label in columns.items()],
        "rows": rows,
        "totals": totals,
    })


class StaffReportAPIView(APIView):
    """Staff-wise service report. Super Admins see everyone; staff see only their own work."""

    crm_page = "/staff-reports"

    def get(self, request):
        values = filters_for(request, ReportFilters)
        tasks = Task.objects.filter(status__in=(Task.Status.PARTIAL, Task.Status.COMPLETE))
        if not is_super_admin(request.user):
            if staff_grants(request.user).filter(menu__route_path="/tasks", can_read=True).exists():
                tasks = tasks.filter(assignee=request.user)
            else:
                tasks = tasks.none()
        tasks = apply_filters(tasks, values, {
            "party": "company_name__icontains", "staff": "staff_name__icontains",
            "service": "service_name__icontains", "status": "status",
            "start": "scheduled_at__date__gte", "end": "scheduled_at__date__lte",
        })
        latest_note = TaskUpdate.objects.filter(task=OuterRef("pk")).values("notes")[:1]
        columns = {
            "staff_name": "Staff name",
            "company_name": "Company name",
            "service_name": "Service",
            "scheduled_on": "Scheduled",
            "status": "Status",
            "notes": "Latest note",
        }
        rows = list(
            tasks.annotate(notes=Subquery(latest_note))
            .order_by("staff_name", "company_name", "scheduled_at", "pk")
            .values("staff_name", "company_name", "service_name", "scheduled_at", "status", "notes")
        )
        for row in rows:
            row["scheduled_on"] = timezone.localtime(row.pop("scheduled_at")).date().isoformat()
            row["status"] = "Complete" if row["status"] == Task.Status.COMPLETE else "Partially Complete"
            row["notes"] = row["notes"] or ""
        return report_response(columns, rows, values, "staff-service-report", label_key="staff_name")


class StaffGroupedReportAPIView(StaffReportAPIView):
    crm_page = "/reports"


class PartyFilters(TransactionFilters):
    overdue = serializers.BooleanField(required=False)
    export = serializers.ChoiceField(required=False, choices=("csv",))


def overdue_text(record, today):
    days = (today - record.due_date).days
    if record.pending_amount > 0 and days > 0:
        return f"{days} day{'s' if days != 1 else ''}"
    return "—"


class PartyReportAPIView(APIView):
    """Invoices of parties whose Customer Master has Monthly Billing switched on.

    A party appears here the moment Monthly Billing is saved on its customer record,
    even before its first invoice (shown with blank invoice columns).
    """

    crm_page = "/reports"

    def get(self, request):
        values = filters_for(request, PartyFilters)
        today = timezone.localdate()
        records = apply_filters(
            transactions().filter(customer__monthly_billing=True).prefetch_related("customer__contacts"),
            values, {
                "party": "customer__customer_name__icontains",
                "start": "transaction_date__gte", "end": "transaction_date__lte",
            },
        )
        if values.get("overdue"):
            records = records.filter(due_date__lt=today)
        columns = {
            "invoice_date": "Invoice date", "company_name": "Company name", "phone": "Phone number",
            "amount": "Amount", "due_date": "Due date", "overdue": "Overdue",
        }

        def phone_of(customer):
            contacts = sorted(customer.contacts.all(), key=lambda contact: contact.pk)
            return contacts[0].contact_number if contacts else ""

        rows, amount, overdue_amount = [], Decimal("0"), Decimal("0")
        invoiced = set()
        for record in records.order_by("customer__customer_name", "transaction_date", "pk"):
            late = overdue_text(record, today) != "—"
            amount += record.amount
            overdue_amount += record.pending_amount if late else 0
            invoiced.add(record.customer_id)
            rows.append({
                "id": record.pk, "invoice_date": record.transaction_date.isoformat(),
                "company_name": record.customer.customer_name, "phone": phone_of(record.customer),
                "amount": f"{record.amount:.2f}", "due_date": record.due_date.isoformat(),
                "overdue": overdue_text(record, today),
            })
        if not (values.get("start") or values.get("end") or values.get("overdue")):
            waiting = Customer.objects.filter(monthly_billing=True).exclude(pk__in=invoiced).prefetch_related("contacts")
            waiting = apply_filters(waiting, values, {"party": "customer_name__icontains"})
            for customer in waiting:
                rows.append({
                    "id": f"c{customer.pk}", "invoice_date": "—", "company_name": customer.customer_name,
                    "phone": phone_of(customer), "amount": "—", "due_date": "—", "overdue": "—",
                })
            rows.sort(key=lambda row: row["company_name"].lower())
        totals = {"amount": f"{amount:.2f}", "overdue_amount": f"{overdue_amount:.2f}"}
        return report_response(columns, rows, values, "party-report", totals, label_key="company_name")


class BillingFilters(serializers.Serializer):
    month = serializers.RegexField(r"^[0-9]{4}-(0[1-9]|1[0-2])$")
    party = serializers.CharField(required=False, allow_blank=True, max_length=150)
    export = serializers.ChoiceField(required=False, choices=("csv",))

    def validate_month(self, value):
        year = int(value[:4])
        if year < 1 or year >= 9999:
            raise ValidationError("Enter a supported year.")
        return value


class BillingReportAPIView(APIView):
    crm_page = "/reports"

    def get(self, request):
        values = filters_for(request, BillingFilters)
        year, month = (int(part) for part in values["month"].split("-"))
        first = date(year, month, 1)
        following = date(year + (month == 12), month % 12 + 1, 1)
        records = transactions().filter(
            customer__monthly_billing=True, transaction_date__gte=first, transaction_date__lt=following,
        )
        records = apply_filters(records, values, {"party": "customer__customer_name__icontains"})
        columns = {
            "id": "Transaction ID", "party_name": "Party name", "product_name": "Product name",
            "transaction_date": "Transaction date", "due_date": "Due date",
            "amount": "Amount", "paid_amount": "Paid amount", "pending_amount": "Pending amount",
        }
        sums = records.aggregate(amount=Sum("amount", default=0), paid_amount=Sum("paid_amount", default=0))
        totals = {key: f"{value:.2f}" for key, value in sums.items()}
        totals["pending_amount"] = f"{sums['amount'] - sums['paid_amount']:.2f}"
        rows = TransactionSerializer(records.order_by("customer__customer_name", "transaction_date", "pk"), many=True).data
        return report_response(columns, rows, values, f"monthly-billing-{values['month']}", totals)
