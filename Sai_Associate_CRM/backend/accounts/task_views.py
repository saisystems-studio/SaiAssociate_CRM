from django.db import transaction
from django.db.models import OuterRef, Subquery
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .access import is_super_admin, staff_grants
from .models import Customer, Service, Staff, Task, TaskUpdate


def can_assign_tasks(login):
    return is_super_admin(login)


def active_staff():
    return Staff.objects.filter(login__is_active=True)


class AssignmentChanged(APIException):
    status_code = 409
    default_detail = "The assignment changed or already has saved progress. Reload the task."


class TaskAssignmentSerializer(serializers.Serializer):
    customer = serializers.PrimaryKeyRelatedField(queryset=Customer.objects.all())
    service = serializers.PrimaryKeyRelatedField(queryset=Service.objects.all())
    staff = serializers.PrimaryKeyRelatedField(queryset=active_staff())
    scheduled_at = serializers.DateTimeField()

    def create(self, validated_data):
        staff = validated_data.pop("staff")
        return Task.objects.create(
            **validated_data,
            assignee_id=staff.login_id,
            staff_name=staff.full_name,
            company_name=validated_data["customer"].customer_name,
            service_name=validated_data["service"].service_name,
        )

    def update(self, task, validated_data):
        staff = validated_data.pop("staff")
        changed = Task.objects.filter(pk=task.pk, status=Task.Status.PENDING).update(
            **validated_data,
            assignee_id=staff.login_id,
            staff_name=staff.full_name,
            company_name=validated_data["customer"].customer_name,
            service_name=validated_data["service"].service_name,
        )
        if not changed:
            raise AssignmentChanged()
        task.refresh_from_db()
        return task


class TaskUpdateSerializer(serializers.ModelSerializer):
    status = serializers.ChoiceField(choices=(
        Task.Status.PARTIAL, Task.Status.COMPLETE,
    ))
    notes = serializers.CharField(max_length=4000, allow_blank=True)

    class Meta:
        model = TaskUpdate
        fields = ("id", "status", "notes", "saved_at")
        read_only_fields = ("id", "saved_at")


class TaskSerializer(serializers.ModelSerializer):
    latest_note = serializers.SerializerMethodField()

    def get_latest_note(self, task):
        if hasattr(task, "latest_note"):
            return task.latest_note or ""
        latest = task.updates.first()
        return latest.notes if latest else ""

    class Meta:
        model = Task
        fields = (
            "id", "company_name", "service_name", "staff_name", "scheduled_at",
            "status", "completed_at", "latest_note",
        )


class TaskDetailSerializer(TaskSerializer):
    updates = TaskUpdateSerializer(many=True, read_only=True)
    can_update = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()
    assignment = serializers.SerializerMethodField()

    def get_can_manage(self, task):
        return is_super_admin(self.context["login"])

    def get_assignment(self, task):
        if not self.get_can_manage(task):
            return None
        return {
            "customer": task.customer_id,
            "service": task.service_id,
            "staff": Staff.objects.filter(login_id=task.assignee_id).values_list("pk", flat=True).first(),
        }

    def get_can_update(self, task):
        login = self.context["login"]
        return task.assignee_id == login.pk and (
            is_super_admin(login) or staff_grants(login).filter(
                menu__route_path="/tasks", can_read=True,
            ).exists()
        )

    class Meta(TaskSerializer.Meta):
        fields = TaskSerializer.Meta.fields + ("updates", "can_update", "can_manage", "assignment")


class TaskListAPIView(APIView):
    crm_page = "/tasks"
    def get(self, request):
        can_assign = can_assign_tasks(request.user)
        tasks = Task.objects.all() if can_assign else Task.objects.filter(assignee=request.user)
        tasks = tasks.annotate(latest_note=Subquery(
            TaskUpdate.objects.filter(task=OuterRef("pk")).values("notes")[:1]))
        return Response({
            "can_assign": can_assign,
            "tasks": TaskSerializer(tasks, many=True).data,
        })

    def post(self, request):
        if not can_assign_tasks(request.user):
            raise PermissionDenied()
        serializer = TaskAssignmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = serializer.save(assigned_by=request.user)
        return Response(TaskSerializer(task).data, status=status.HTTP_201_CREATED)


class TaskOptionsAPIView(APIView):
    crm_page = "/tasks"
    def get(self, request):
        if not can_assign_tasks(request.user):
            raise PermissionDenied()
        return Response({
            "customers": list(Customer.objects.order_by("customer_name").values("id", "customer_name")),
            "services": list(Service.objects.order_by("service_name").values("id", "service_name")),
            "staff": list(active_staff().order_by("full_name").values("staff_id", "full_name")),
        })


class TaskDetailAPIView(APIView):
    crm_page = "/tasks"
    crm_actions = {"POST": "can_read"}

    def get(self, request, pk):
        tasks = Task.objects.all()
        if not can_assign_tasks(request.user):
            tasks = tasks.filter(assignee=request.user)
        task = get_object_or_404(tasks, pk=pk)
        return Response(TaskDetailSerializer(task, context={"login": request.user}).data)

    @transaction.atomic
    def put(self, request, pk):
        if not can_assign_tasks(request.user):
            raise PermissionDenied()
        task = get_object_or_404(Task.objects.select_for_update(), pk=pk)
        if task.status != Task.Status.PENDING:
            return Response({"detail": "Assignments with saved progress cannot be changed."}, status=409)
        serializer = TaskAssignmentSerializer(task, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(TaskDetailSerializer(task, context={"login": request.user}).data)

    def delete(self, request, pk):
        if not can_assign_tasks(request.user):
            raise PermissionDenied()
        get_object_or_404(Task, pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    def post(self, request, pk):
        tasks = Task.objects.filter(assignee=request.user)
        task = get_object_or_404(tasks, pk=pk)
        if task.completed_at:
            return Response({"detail": "This task is already complete."}, status=status.HTTP_409_CONFLICT)

        serializer = TaskUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        progress = serializer.validated_data["status"]
        saved_at = timezone.now()
        completed_at = saved_at if progress == Task.Status.COMPLETE else None
        with transaction.atomic():
            saved = tasks.filter(pk=pk, completed_at__isnull=True).update(
                status=progress, completed_at=completed_at,
            )
            if not saved:
                return Response(
                    {"detail": "The task changed. Reopen it to see the latest status."},
                    status=status.HTTP_409_CONFLICT,
                )
            serializer.save(task=task, saved_at=saved_at)
            task.refresh_from_db()
            return Response(TaskDetailSerializer(task, context={"login": request.user}).data)
