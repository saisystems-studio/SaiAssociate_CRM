
from datetime import datetime, timezone as dt_timezone

from django.contrib.auth.hashers import check_password
from django.db import transaction
from django.shortcuts import get_object_or_404

from .access import GRANT_FIELDS, available_menus, is_super_admin, staff_actions, staff_grants
from .staff_access_views import (
    generate_credentials, read_staff_payload, remove_local_file, replace_grants,
    save_staff_uploads,
)

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny

from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken
from rest_framework_simplejwt.views import TokenRefreshView, TokenBlacklistView

from .models import (
    Login,
    Group,
    Service,
    Customer,
    CustomerContact,
    Product,
    Menu,
    Staff,
    Role,
    RolePermission
)

from .serializers import (
    LoginSerializer,
    GroupSerializer,
    ServiceSerializer,
    CustomerSerializer,
    CustomerContactSerializer,
    ProductSerializer,
    StaffSerializer,
    RoleSerializer,
    RolePermissionSerializer
)


class LoginAPIView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                {"success": False, "message": "Please enter valid login details."},
                status=status.HTTP_400_BAD_REQUEST
            )

        username = serializer.validated_data["username"]
        password = serializer.validated_data["password"]

        try:
            employee = Login.objects.get(
                username=username,
                is_active=True
            )
        except Login.DoesNotExist:
            return Response(
                {"success": False, "message": "Invalid username or password."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        if not check_password(password, employee.password):
            return Response(
                {"success": False, "message": "Invalid username or password."},
                status=status.HTTP_401_UNAUTHORIZED
            )

        # Create JWT refresh token for the custom employee
        refresh = RefreshToken()
        refresh["login_id"] = employee.id
        refresh["username"] = employee.username
        refresh["employee_name"] = employee.employee_name

        # Register token for blacklist support.
        OutstandingToken.objects.create(
            user=None,
            jti=refresh["jti"],
            token=str(refresh),
            created_at=None,
            expires_at=datetime.fromtimestamp(
                refresh["exp"], tz=dt_timezone.utc
            )
        )

        access = refresh.access_token

        return Response(
            {
                "success": True,
                "message": "Login successful.",
                "access": str(access),
                "refresh": str(refresh),
                "employee": {
                    "id": employee.id,
                    "username": employee.username,
                    "employee_name": employee.employee_name
                }
            },
            status=status.HTTP_200_OK
        )


class CRMTokenRefreshAPIView(TokenRefreshView):
    permission_classes = [AllowAny]


class CRMLogoutAPIView(TokenBlacklistView):
    permission_classes = [AllowAny]


class GroupAPIView(APIView):
    crm_page = "/masters/groups"

    # GET: Fetch all groups
    def get(self, request):
        groups = Group.objects.all().order_by("id")
        serializer = GroupSerializer(groups, many=True)

        return Response(
            {
                "success": True,
                "groups": serializer.data
            },
            status=status.HTTP_200_OK
        )

    # POST: Save a new group
    def post(self, request):
        serializer = GroupSerializer(data=request.data)

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Group saved successfully.",
                    "group": serializer.data
                },
                status=status.HTTP_201_CREATED
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # PUT: Update an existing group
    def put(self, request, pk):
        try:
            group = Group.objects.get(pk=pk)
        except Group.DoesNotExist:
            return Response(
                {"success": False, "message": "Group not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = GroupSerializer(
            group,
            data=request.data
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Group updated successfully.",
                    "group": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # DELETE: Delete an existing group
    def delete(self, request, pk):
        try:
            group = Group.objects.get(pk=pk)
        except Group.DoesNotExist:
            return Response(
                {"success": False, "message": "Group not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            group.delete()
        except ProtectedError:
            return Response({"success": False, "message": "Move its sub-groups and products before deleting this group."}, status=409)

        return Response(
            {
                "success": True,
                "message": "Group deleted successfully."
            },
            status=status.HTTP_200_OK
        )
class ServiceAPIView(APIView):
    crm_page = "/masters/service"

    # GET: Fetch all services
    def get(self, request):
        services = Service.objects.all().order_by("id")
        serializer = ServiceSerializer(services, many=True)

        return Response(
            {
                "success": True,
                "services": serializer.data
            },
            status=status.HTTP_200_OK
        )

    # POST: Save a new service
    def post(self, request):
        serializer = ServiceSerializer(data=request.data)

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Service saved successfully.",
                    "service": serializer.data
                },
                status=status.HTTP_201_CREATED
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # PUT: Update an existing service
    def put(self, request, pk):
        try:
            service = Service.objects.get(pk=pk)
        except Service.DoesNotExist:
            return Response(
                {"success": False, "message": "Service not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = ServiceSerializer(service, data=request.data)

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Service updated successfully.",
                    "service": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # DELETE: Delete an existing service
    def delete(self, request, pk):
        try:
            service = Service.objects.get(pk=pk)
        except Service.DoesNotExist:
            return Response(
                {"success": False, "message": "Service not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        service.delete()

        return Response(
            {
                "success": True,
                "message": "Service deleted successfully."
            },
            status=status.HTTP_200_OK
        )

class CustomerAPIView(APIView):
    crm_page = "/masters/customer"

    # GET: Fetch all customers or one customer
    def get(self, request, pk=None):
        if pk is not None:
            try:
                customer = Customer.objects.get(pk=pk)
            except Customer.DoesNotExist:
                return Response(
                    {
                        "success": False,
                        "message": "Customer not found."
                    },
                    status=status.HTTP_404_NOT_FOUND
                )

            serializer = CustomerSerializer(customer)

            return Response(
                {
                    "success": True,
                    "customer": serializer.data
                },
                status=status.HTTP_200_OK
            )

        customers = Customer.objects.all().order_by("-id")
        serializer = CustomerSerializer(customers, many=True)

        return Response(
            {
                "success": True,
                "customers": serializer.data
            },
            status=status.HTTP_200_OK
        )

    # POST: Create a new customer
    def post(self, request):
        serializer = CustomerSerializer(data=request.data)

        if serializer.is_valid():
            customer = serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Customer saved successfully.",
                    "customer": CustomerSerializer(customer).data
                },
                status=status.HTTP_201_CREATED
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # PUT: Update an existing customer
    def put(self, request, pk):
        try:
            customer = Customer.objects.get(pk=pk)
        except Customer.DoesNotExist:
            return Response(
                {
                    "success": False,
                    "message": "Customer not found."
                },
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = CustomerSerializer(
            customer,
            data=request.data
        )

        if serializer.is_valid():
            customer = serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Customer updated successfully.",
                    "customer": CustomerSerializer(customer).data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # DELETE: Delete an existing customer
    def delete(self, request, pk):
        try:
            customer = Customer.objects.get(pk=pk)
        except Customer.DoesNotExist:
            return Response(
                {
                    "success": False,
                    "message": "Customer not found."
                },
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            customer.delete()
        except ProtectedError:
            return Response({"success": False, "message": "Remove its transactions before deleting this customer."}, status=409)

        return Response(
            {
                "success": True,
                "message": "Customer deleted successfully."
            },
            status=status.HTTP_200_OK
        )

class ProductGroupOptionsAPIView(APIView):
    crm_page = "/masters/products"

    def get(self, request):
        return Response({"success": True, "groups": GroupSerializer(Group.objects.order_by("group_name"), many=True).data})


class ProductAPIView(APIView):
    crm_page = "/masters/products"

    # GET: Fetch all products
    def get(self, request):
        products = Product.objects.select_related(
            "group"
        ).all().order_by("id")

        serializer = ProductSerializer(products, many=True)

        return Response(
            {
                "success": True,
                "products": serializer.data
            },
            status=status.HTTP_200_OK
        )

    # POST: Create product
    def post(self, request):
        serializer = ProductSerializer(data=request.data)

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Product saved successfully.",
                    "product": serializer.data
                },
                status=status.HTTP_201_CREATED
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # PUT: Update product
    def put(self, request, pk):
        try:
            product = Product.objects.get(pk=pk)
        except Product.DoesNotExist:
            return Response(
                {
                    "success": False,
                    "message": "Product not found."
                },
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = ProductSerializer(
            product,
            data=request.data
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Product updated successfully.",
                    "product": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

    # DELETE: Delete product
    def delete(self, request, pk):
        try:
            product = Product.objects.get(pk=pk)
        except Product.DoesNotExist:
            return Response(
                {
                    "success": False,
                    "message": "Product not found."
                },
                status=status.HTTP_404_NOT_FOUND
            )

        try:
            product.delete()
        except ProtectedError:
            return Response({"success": False, "message": "Remove its transactions before deleting this product."}, status=409)

        return Response(
            {
                "success": True,
                "message": "Product deleted successfully."
            },
            status=status.HTTP_200_OK
        )

class MenuAPIView(APIView):
    crm_page = "authenticated"

    def get(self, request):

        admin = is_super_admin(request.user)
        menus = available_menus(request.user)
        grants = {} if admin else {
            menu_id: dict(zip(GRANT_FIELDS, actions))
            for menu_id, *actions in staff_grants(request.user).values_list("menu_id", *GRANT_FIELDS)
        }

        menu_data = []

        for menu in menus:
            menu_data.append({
                "id": menu.id,
                "menu_name": menu.menu_name,
                "icon": menu.icon,
                "display_order": menu.display_order,
                "is_active": menu.is_active,
                "parent_id": menu.parent_id,
                "route_path": menu.route_path,
                "staff_actions": staff_actions(menu.route_path),
                "grants": grants.get(menu.pk, {}),
            })

        return Response(
            {
                "success": True,
                "menus": menu_data,
                "is_super_admin": admin,
            },
            status=status.HTTP_200_OK
        )

from django.utils import timezone
from django.db.models import ProtectedError


class RoleAPIView(APIView):

    # GET: Fetch all roles
    def get(self, request):
        roles = Role.objects.all().order_by("role_id")
        serializer = RoleSerializer(roles, many=True)

        return Response({
            "success": True,
            "roles": serializer.data
        }, status=status.HTTP_200_OK)

    # POST: Create a role
    def post(self, request):
        serializer = RoleSerializer(data=request.data)

        if serializer.is_valid():
            role = serializer.save(created_at=timezone.now())

            return Response({
                "success": True,
                "message": "Role created successfully.",
                "role": RoleSerializer(role).data
            }, status=status.HTTP_201_CREATED)

        return Response({
            "success": False,
            "errors": serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)

    # PUT: Update a role
    def put(self, request, pk):
        try:
            role = Role.objects.get(pk=pk)
        except Role.DoesNotExist:
            return Response({
                "success": False,
                "message": "Role not found."
            }, status=status.HTTP_404_NOT_FOUND)

        serializer = RoleSerializer(role, data=request.data)

        if serializer.is_valid():
            role = serializer.save()

            return Response({
                "success": True,
                "message": "Role updated successfully.",
                "role": serializer.data
            }, status=status.HTTP_200_OK)

        return Response({
            "success": False,
            "errors": serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)

    # DELETE: Delete a role
    def delete(self, request, pk):
        try:
            role = Role.objects.get(pk=pk)
            role.delete()

            return Response({
                "success": True,
                "message": "Role deleted successfully."
            }, status=status.HTTP_200_OK)

        except Role.DoesNotExist:
            return Response({
                "success": False,
                "message": "Role not found."
            }, status=status.HTTP_404_NOT_FOUND)

        except ProtectedError:
            return Response({
                "success": False,
                "message": "This role is assigned to staff and cannot be deleted."
            }, status=status.HTTP_400_BAD_REQUEST)

class StaffAPIView(APIView):
    crm_page = "/masters/staff"

    def get(self, request, pk=None):
        records = Staff.objects.select_related("login", "role").prefetch_related("files").order_by("staff_id")
        if not is_super_admin(request.user):
            records = records.filter(login=request.user)
        staff = get_object_or_404(records, pk=pk) if pk else records
        return Response({"success": True, "staff": StaffSerializer(staff, many=pk is None).data})

    def post(self, request):
        return self.save_staff(request)

    def put(self, request, pk):
        return self.save_staff(request, pk)

    def save_staff(self, request, pk=None):
        data, grants, uploads = read_staff_payload(request)
        saved_files = []
        try:
            with transaction.atomic():
                staff = get_object_or_404(Staff.objects.select_for_update(), pk=pk) if pk else None
                credentials = None if staff else generate_credentials(data)
                serializer = StaffSerializer(staff, data=data, partial=bool(staff))
                if not serializer.is_valid():
                    return Response({"success": False, "errors": serializer.errors}, status=400)
                staff = serializer.save()
                if grants is not None:
                    replace_grants(staff, grants)
                save_staff_uploads(staff, uploads, saved_files)
                payload = {"success": True, "staff": StaffSerializer(staff).data}
                if credentials:
                    credentials["username"] = staff.login.username
                    payload["credentials"] = credentials
                return Response(payload, status=200 if pk else 201)
        except Exception:
            for item in saved_files:
                item.file.storage.delete(item.file.name)
            raise

    @transaction.atomic
    def delete(self, request, pk):
        staff = get_object_or_404(Staff.objects.select_for_update(), pk=pk)
        login = staff.login
        if is_super_admin(login):
            return Response({"message": "This staff record is linked to a Super Admin."}, status=409)
        for item in staff.files.all():
            remove_local_file(item)
        staff.delete()
        login.delete()
        return Response({"success": True, "message": "Staff deleted successfully."})


class RolePermissionAPIView(APIView):

    # GET: Fetch permissions, optionally filtered by role_id
    def get(self, request):
        role_id = request.query_params.get("role_id")

        permissions = RolePermission.objects.select_related(
            "role", "menu"
        ).all()

        if role_id:
            permissions = permissions.filter(role_id=role_id)

        permissions = permissions.order_by("role_permission_id")

        serializer = RolePermissionSerializer(
            permissions,
            many=True
        )

        return Response({
            "success": True,
            "permissions": serializer.data
        }, status=status.HTTP_200_OK)

    # POST: Create a permission
    def post(self, request):
        serializer = RolePermissionSerializer(data=request.data)

        if serializer.is_valid():
            permission = serializer.save()

            return Response({
                "success": True,
                "message": "Permission saved successfully.",
                "permission": RolePermissionSerializer(permission).data
            }, status=status.HTTP_201_CREATED)

        return Response({
            "success": False,
            "errors": serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)

    # PUT: Update a permission
    def put(self, request, pk):
        try:
            permission = RolePermission.objects.get(pk=pk)
        except RolePermission.DoesNotExist:
            return Response({
                "success": False,
                "message": "Permission not found."
            }, status=status.HTTP_404_NOT_FOUND)

        serializer = RolePermissionSerializer(
            permission,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            permission = serializer.save()

            return Response({
                "success": True,
                "message": "Permission updated successfully.",
                "permission": serializer.data
            }, status=status.HTTP_200_OK)

        return Response({
            "success": False,
            "errors": serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)

    # DELETE: Delete a permission
    def delete(self, request, pk):
        try:
            permission = RolePermission.objects.get(pk=pk)
        except RolePermission.DoesNotExist:
            return Response({
                "success": False,
                "message": "Permission not found."
            }, status=status.HTTP_404_NOT_FOUND)

        permission.delete()

        return Response({
            "success": True,
            "message": "Permission deleted successfully."
        }, status=status.HTTP_200_OK)
