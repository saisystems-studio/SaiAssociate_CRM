import json
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory

from django.contrib.auth.hashers import check_password
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from .models import Login, Menu, Role


REGISTRATION = {
    "username": "accounts-admin",
    "employee_name": "Accounts Admin",
    "password": "Bright-River_47_Pebble",
}


class CRMWorkflowTests(APITestCase):
    def assert_status(self, response, expected):
        self.assertEqual(response.status_code, expected, getattr(response, "data", None))
        return getattr(response, "data", None)

    def sign_in(self, credentials):
        client = APIClient()
        signed_in = self.assert_status(client.post("/api/login/", {
            key: credentials[key] for key in ("username", "password")
        }, format="json"), 200)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {signed_in['access']}")
        return client

    def register(self):
        self.assert_status(self.client.post("/api/register/", REGISTRATION, format="json"), 201)
        admin = Login.objects.get(username=REGISTRATION["username"])
        self.assertTrue(admin.is_super_admin)
        self.assertTrue(check_password(REGISTRATION["password"], admin.password))
        self.assert_status(self.client.post(
            "/api/register/", REGISTRATION, format="json", HTTP_AUTHORIZATION="Bearer stale-token",
        ), 400)
        return self.sign_in(REGISTRATION)

    def create_customer(self, admin, name, enabled):
        return self.assert_status(admin.post("/api/customers/", {
            "customer_name": name, "email": "accounts@example.test", "address": "42 Example Road",
            "pincode": "600001", "city": "Chennai", "state": "Tamil Nadu", "country": "India",
            "monthly_billing": enabled,
            "contacts": [{"contact_name": "Accounts Team", "contact_number": "+919876543210"}],
        }, format="json"), 201)["customer"]

    def make_staff(self, admin, name, perms, photo=None, documents=()):
        data = {
            "full_name": name, "email_address": "staff@example.test", "phone_number": "+919876543210",
            "designation": "Accountant", "hire_date": "2026-10-01",
            "role_id": Role.objects.first().pk, "is_active": "true", "permissions": json.dumps(perms),
        }
        if photo:
            data["profile_photo"] = photo
        if documents:
            data["documents"] = list(documents)
        return self.assert_status(admin.post("/api/staff/", data, format="multipart"), 201)

    def grant(self, route, **actions):
        return {"menu": Menu.objects.get(route_path=route).pk, "can_read": True, **actions}

    def test_registration_to_monthly_billing(self):
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media, CRM_TASK_ADMIN_LOGIN_IDS=set()):
            self.exercise_workflow(Path(media))

    def exercise_workflow(self, media):
        self.assert_status(self.client.get("/api/menus/"), 401)
        admin = self.register()
        menus = self.assert_status(admin.get("/api/menus/"), 200)
        self.assertTrue(menus["is_super_admin"])
        routes = {row["route_path"] for row in menus["menus"] if row["route_path"]}
        self.assertEqual(routes, {
            "/dashboard", "/masters/groups", "/masters/products", "/masters/service",
            "/masters/customer", "/masters/staff", "/masters/menu-permissions", "/tasks",
            "/staff-reports", "/reports", "/transactions",
        })

        root = self.assert_status(admin.post("/api/groups/", {"group_name": "Accounting"}, format="json"), 201)["group"]
        subgroup = self.assert_status(admin.post("/api/groups/", {
            "group_name": "Compliance", "parent": root["id"],
        }, format="json"), 201)["group"]
        third_level = self.assert_status(admin.post("/api/groups/", {
            "group_name": "GST", "parent": subgroup["id"],
        }, format="json"), 201)["group"]
        self.assert_status(admin.put(f"/api/groups/{root['id']}/", {
            "group_name": "Accounting", "parent": third_level["id"],
        }, format="json"), 400)
        self.assert_status(admin.delete(f"/api/groups/{root['id']}/"), 409)

        product = self.assert_status(admin.post("/api/products/", {
            "product_name": "GST Filing", "group": third_level["id"],
        }, format="json"), 201)["product"]
        service = self.assert_status(admin.post("/api/services/", {
            "service_name": "GST Service",
        }, format="json"), 201)["service"]
        eligible = self.create_customer(admin, "Example Monthly Company", True)
        excluded = self.create_customer(admin, "Example One-Off Company", False)

        task_grant = self.grant("/tasks", can_update=True, can_create=True)
        staff_report_grant = self.grant("/staff-reports")
        staff_record = self.make_staff(
            admin, "First Accountant", [task_grant, staff_report_grant],
            SimpleUploadedFile("photo.png", b"image content", "image/png"),
            [SimpleUploadedFile("contract.txt", b"staff contract", "text/plain")],
        )
        second_record = self.make_staff(admin, "Second Accountant", [self.grant("/tasks")])
        staff_id = staff_record["staff"]["staff_id"]
        permissions = f"/api/staff/{staff_id}/permissions/"
        self.assertEqual(len(list(media.glob(f"staff/{staff_id}/*/*"))), 2)
        files = staff_record["staff"]["files"]
        doc = next(item for item in files if item["kind"] == "document")
        doc_url = f"/api/staff-files/{doc['id']}/"
        self.assertEqual(b"".join(admin.get(doc_url).streaming_content), b"staff contract")
        staff = self.sign_in(staff_record["credentials"])
        second = self.sign_in(second_record["credentials"])
        staff_menus = self.assert_status(staff.get("/api/menus/"), 200)
        self.assertFalse(staff_menus["is_super_admin"])
        self.assertEqual({row["route_path"] for row in staff_menus["menus"]}, {"/tasks", "/staff-reports"})
        self.assert_status(staff.get("/api/customers/"), 403)
        self.assert_status(staff.get("/api/products/groups/"), 403)
        self.assert_status(staff.get("/api/staff/"), 403)
        self.assert_status(staff.get(doc_url), 403)
        self.assert_status(staff.put(permissions, {"permissions": []}, format="json"), 403)
        self.assert_status(staff.get("/api/reports/party/"), 403)
        self.assert_status(staff.get("/api/transactions/"), 403)

        assignment = {
            "customer": eligible["id"], "service": service["id"], "staff": staff_id,
            "scheduled_at": "2026-11-23T10:00:00+05:30",
        }
        self.assert_status(staff.post("/api/tasks/", assignment, format="json"), 403)
        self.assert_status(staff.get("/api/tasks/options/"), 403)
        task = self.assert_status(admin.post("/api/tasks/", assignment, format="json"), 201)
        task_url = f"/api/tasks/{task['id']}/"
        reassigned = self.assert_status(admin.put(task_url, {
            **assignment, "scheduled_at": "2026-11-24T10:00:00+05:30",
        }, format="json"), 200)
        self.assertEqual(reassigned["scheduled_at"], "2026-11-24T10:00:00+05:30")
        self.assertEqual(self.assert_status(second.get("/api/tasks/"), 200)["tasks"], [])
        self.assert_status(second.get(task_url), 404)
        self.assert_status(second.post(task_url, {"status": "complete", "notes": ""}, format="json"), 404)
        self.assertEqual(len(self.assert_status(staff.get("/api/tasks/"), 200)["tasks"]), 1)
        read = self.assert_status(staff.get(task_url), 200)
        self.assertTrue(read["can_update"])
        self.assertEqual(read["company_name"], eligible["customer_name"])
        self.assertEqual(read["service_name"], service["service_name"])
        partial = self.assert_status(staff.post(task_url, {
            "status": "partial", "notes": "Documents checked",
        }, format="json"), 200)
        self.assertIsNone(partial["completed_at"])
        report = self.assert_status(admin.get("/api/reports/staff/", {"party": "monthly", "status": "partial"}), 200)
        self.assertEqual(report["rows"][0]["status"], "Partially Complete")
        self.assertEqual(report["rows"][0]["notes"], "Documents checked")
        complete = self.assert_status(staff.post(task_url, {
            "status": "complete", "notes": "Return filed",
        }, format="json"), 200)
        self.assertEqual(complete["completed_at"], complete["updates"][0]["saved_at"])
        self.assertEqual([row["notes"] for row in complete["updates"]], ["Return filed", "Documents checked"])
        self.assert_status(staff.post(task_url, {"status": "partial", "notes": ""}, format="json"), 409)
        self.assert_status(admin.put(task_url, assignment, format="json"), 409)
        result = self.assert_status(staff.get("/api/staff-reports/", {"status": "complete"}), 200)
        self.assertEqual(result["rows"][0]["staff_name"], "First Accountant")
        self.assertEqual(result["rows"][0]["status"], "Complete")
        export = admin.get("/api/reports/staff/", {"export": "csv"})
        self.assertEqual(export.status_code, 200)
        self.assertIn("First Accountant", export.content.decode("utf-8-sig"))

        self.assert_status(admin.put(permissions, {"permissions": [staff_report_grant]}, format="json"), 200)
        self.assert_status(staff.get(task_url), 403)
        self.assertEqual(self.assert_status(staff.get("/api/staff-reports/"), 200)["rows"], [])
        self.assert_status(admin.put(permissions, {"permissions": [self.grant("/tasks")]}, format="json"), 200)
        self.assertTrue(self.assert_status(staff.get(task_url), 200)["can_update"])
        self.assert_status(staff.post(task_url, {"status": "complete", "notes": "Own task"}, format="json"), 409)
        self.assert_status(staff.get("/api/staff-reports/"), 403)

        ledger = {
            "customer": eligible["id"], "product": product["id"], "amount": "250.25",
            "paid_amount": "50.10", "transaction_date": "2026-11-03", "due_date": "2026-11-30",
        }
        first_txn = self.assert_status(admin.post("/api/transactions/", ledger, format="json"), 201)
        self.assertEqual(first_txn["pending_amount"], "200.15")
        self.assert_status(admin.post("/api/transactions/", {**ledger, "paid_amount": "999"}, format="json"), 400)
        off_txn = self.assert_status(admin.post("/api/transactions/", {
            **ledger, "customer": excluded["id"],
        }, format="json"), 201)
        december = self.assert_status(admin.post("/api/transactions/", {
            **ledger, "transaction_date": "2026-12-01", "due_date": "2026-12-20",
        }, format="json"), 201)
        self.assertEqual(len(self.assert_status(admin.get("/api/transactions/", {"party": "Monthly"}), 200)), 2)
        url = f"/api/transactions/{first_txn['id']}/"
        updated = self.assert_status(admin.patch(url, {"paid_amount": "100.10"}, format="json"), 200)
        self.assertEqual(updated["pending_amount"], "150.15")

        billing_url = "/api/reports/monthly-billing/"
        billing = self.assert_status(admin.get(billing_url, {"month": "2026-11"}), 200)
        self.assertEqual([row["id"] for row in billing["rows"]], [first_txn["id"]])
        self.assertEqual(billing["totals"], {"amount": "250.25", "paid_amount": "100.10", "pending_amount": "150.15"})
        csv = admin.get(billing_url, {"month": "2026-11", "export": "csv"})
        self.assertEqual(csv.status_code, 200)
        self.assertIn("Example Monthly Company", csv.content.decode("utf-8-sig"))
        self.assertNotIn("Example One-Off Company", csv.content.decode("utf-8-sig"))
        self.assertEqual(self.assert_status(admin.get(billing_url, {"month": "2026-12"}), 200)["rows"][0]["id"], december["id"])
        self.assert_status(admin.get(billing_url, {"month": "2026-13"}), 400)

        # Party-wise report: only Monthly Billing parties, with phone, amount, due date and overdue.
        party_url = "/api/reports/party/"
        party = self.assert_status(admin.get(party_url), 200)
        self.assertEqual([c["key"] for c in party["columns"]], [
            "invoice_date", "company_name", "phone", "amount", "due_date", "overdue",
        ])
        self.assertEqual({row["company_name"] for row in party["rows"]}, {"Example Monthly Company"})
        self.assertEqual(len(party["rows"]), 2)
        self.assertEqual(party["rows"][0]["phone"], "+919876543210")
        self.assertEqual(party["rows"][0]["invoice_date"], "2026-11-03")
        self.assertRegex(party["rows"][0]["overdue"], r"^\d+ days?$")  # 30 Nov is in the past
        if date.today() < date(2026, 12, 20):
            self.assertEqual(party["rows"][1]["overdue"], "—")
        self.assertTrue(self.assert_status(admin.get(party_url, {"overdue": "true"}), 200)["rows"])
        self.assertEqual(len(self.assert_status(admin.get(party_url, {"start": "2026-12-01"}), 200)["rows"]), 1)
        self.assertIn("Phone number", admin.get(party_url, {"export": "csv"}).content.decode("utf-8-sig"))
        # A monthly-billing party with no invoice yet is still listed; a one-off party never is.
        fresh = self.create_customer(admin, "Brand New Monthly Co", True)
        listed = self.assert_status(admin.get(party_url, {"party": "Brand"}), 200)["rows"]
        self.assertEqual([(row["company_name"], row["amount"]) for row in listed], [("Brand New Monthly Co", "—")])
        self.assertEqual(self.assert_status(admin.get(party_url, {"party": "One-Off"}), 200)["rows"], [])
        self.assert_status(admin.delete(f"/api/customers/{fresh['id']}/"), 200)

        self.assert_status(admin.delete(f"/api/transactions/{off_txn['id']}/"), 204)
        self.assert_status(admin.put(f"/api/staff/{staff_id}/", {"is_active": False}, format="json"), 200)
        self.assert_status(staff.get("/api/menus/"), 401)
        self.assert_status(admin.delete(f"/api/staff/{staff_id}/"), 200)
        self.assert_status(admin.get(doc_url), 404)
        self.assert_status(admin.delete(task_url), 204)
