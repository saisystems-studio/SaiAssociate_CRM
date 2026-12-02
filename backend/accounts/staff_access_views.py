import json
from pathlib import Path
from secrets import token_urlsafe

from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.db import IntegrityError, transaction
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .access import GRANT_FIELDS, is_super_admin, staff_actions
from .models import Login, Menu, Staff, StaffFile, StaffMenuPermission


class RegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False, min_length=8, max_length=128)
    username = serializers.RegexField(r"^[a-zA-Z0-9_.@+-]+$", max_length=50)

    class Meta:
        model = Login
        fields = ("username", "password", "employee_name")

    def validate_username(self, username):
        if Login.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError("This username is already in use.")
        return username

    def validate_password(self, password):
        validate_password(password)
        return password

    def create(self, values):
        values["password"] = make_password(values["password"])
        try:
            with transaction.atomic():
                return Login.objects.create(**values, is_super_admin=True)
        except IntegrityError as error:
            raise serializers.ValidationError({"username": "This username is already in use."}) from error


class RegistrationAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "registration"

    def post(self, request):
        serializer = RegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"message": "Super Admin account created. Sign in to continue."}, status=201)


class GrantSerializer(serializers.Serializer):
    menu = serializers.PrimaryKeyRelatedField(queryset=Menu.objects.exclude(
        route_path__isnull=True,
    ).exclude(route_path="").filter(is_active=True))
    can_read = serializers.BooleanField(default=False)
    can_create = serializers.BooleanField(default=False)
    can_update = serializers.BooleanField(default=False)
    can_delete = serializers.BooleanField(default=False)

    def validate(self, values):
        available = staff_actions(values["menu"].route_path)
        for field in GRANT_FIELDS:
            if field not in available or not values["can_read"]:
                values[field] = False
        return values


def validate_grants(data):
    serializer = GrantSerializer(data=data, many=True, max_length=250)
    serializer.is_valid(raise_exception=True)
    menus = [row["menu"].pk for row in serializer.validated_data]
    if len(menus) != len(set(menus)):
        raise serializers.ValidationError({"permissions": "Each page may appear once."})
    return serializer.validated_data


def replace_grants(staff, grants):
    StaffMenuPermission.objects.filter(staff=staff).delete()
    StaffMenuPermission.objects.bulk_create([
        StaffMenuPermission(staff=staff, **row) for row in grants if row["can_read"]
    ])


class StaffPermissionAPIView(APIView):
    crm_page = "/masters/menu-permissions"

    def get(self, request, pk=None):
        if pk is None:
            records = Staff.objects.order_by("full_name")
            if not is_super_admin(request.user):
                records = records.filter(login=request.user)
            return Response({"staff": list(records.values("staff_id", "full_name"))})
        staff = get_object_or_404(Staff, pk=pk)
        if not is_super_admin(request.user) and staff.login_id != request.user.pk:
            raise PermissionDenied()
        return Response({"permissions": list(staff.page_permissions.values(
            "menu_id", *GRANT_FIELDS,
        ))})

    @transaction.atomic
    def put(self, request, pk):
        staff = get_object_or_404(Staff.objects.select_for_update(), pk=pk)
        replace_grants(staff, validate_grants(request.data.get("permissions")))
        return self.get(request, pk)


PHOTO_SUFFIXES = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
DOCUMENT_SUFFIXES = PHOTO_SUFFIXES | {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".txt", ".csv"}


def staff_uploads(request):
    photo = request.FILES.get("profile_photo")
    documents = request.FILES.getlist("documents")
    if len(documents) > 10:
        raise serializers.ValidationError({"documents": "Upload up to 10 documents at a time."})
    selections = [(StaffFile.Kind.DOCUMENT, doc) for doc in documents]
    if photo:
        selections.insert(0, (StaffFile.Kind.PHOTO, photo))
    for kind, upload in selections:
        allowed = PHOTO_SUFFIXES if kind == StaffFile.Kind.PHOTO else DOCUMENT_SUFFIXES
        limit_mb = 2 if kind == StaffFile.Kind.PHOTO else 10
        if Path(upload.name).suffix.lower() not in allowed or not 0 < upload.size <= limit_mb * 1024 * 1024:
            raise serializers.ValidationError({
                "files": f"Use a supported {kind} format and keep the file within {limit_mb} MB.",
            })
    return selections


def remove_local_file(item):
    path = item.file.name
    storage = item.file.storage
    transaction.on_commit(lambda: storage.delete(path))


def save_staff_uploads(staff, uploads, saved):
    for kind, upload in uploads:
        if kind == StaffFile.Kind.PHOTO:
            for item in staff.files.filter(kind=kind):
                remove_local_file(item)
                item.delete()
        item = StaffFile(staff=staff, kind=kind, original_name=upload.name)
        item.file.save(upload.name, upload, save=False)
        saved.append(item)
        item.save()


def read_staff_payload(request):
    data = {key: request.data[key] for key in request.data if key not in {
        "documents", "profile_photo", "permissions",
    }}
    raw_permissions = request.data.get("permissions")
    if isinstance(raw_permissions, str):
        try:
            raw_permissions = json.loads(raw_permissions)
        except ValueError as error:
            raise serializers.ValidationError({"permissions": "Invalid permissions format."}) from error
    grants = validate_grants(raw_permissions) if raw_permissions is not None else None
    return data, grants, staff_uploads(request)


def generate_credentials(data):
    if not data.get("username"):
        data["username"] = f"staff-{token_urlsafe(9)}"
    password = data.get("password") or token_urlsafe(18)
    data["password"] = password
    return {"username": data["username"], "password": password}


class StaffFileAPIView(APIView):
    crm_page = "/masters/staff"

    def get(self, request, pk):
        files = StaffFile.objects.all()
        if not is_super_admin(request.user):
            files = files.filter(staff__login=request.user)
        item = get_object_or_404(files, pk=pk)
        try:
            return FileResponse(item.file.open("rb"), as_attachment=True, filename=item.original_name)
        except FileNotFoundError:
            raise Http404()

    def delete(self, request, pk):
        item = get_object_or_404(StaffFile, pk=pk)
        with transaction.atomic():
            item.delete()
            remove_local_file(item)
        return Response(status=status.HTTP_204_NO_CONTENT)
