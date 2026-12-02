
from django.urls import path
from .business_views import (
    BillingReportAPIView, PartyReportAPIView, StaffGroupedReportAPIView,
    StaffReportAPIView, TransactionDetailAPIView, TransactionListAPIView, TransactionOptionsAPIView,
)
from .staff_access_views import RegistrationAPIView, StaffFileAPIView, StaffPermissionAPIView
from .task_views import TaskDetailAPIView, TaskListAPIView, TaskOptionsAPIView

from .views import (
    LoginAPIView,
    CRMTokenRefreshAPIView,
    CRMLogoutAPIView,
    GroupAPIView,
    ServiceAPIView,
    CustomerAPIView,
    ProductAPIView,
    ProductGroupOptionsAPIView,
    MenuAPIView,
    RoleAPIView,
    StaffAPIView,
    RolePermissionAPIView,
)

urlpatterns = [
    path("register/", RegistrationAPIView.as_view(), name="register"),
    path("staff-permissions/", StaffPermissionAPIView.as_view(), name="staff_permission_options"),
    path("staff/<int:pk>/permissions/", StaffPermissionAPIView.as_view(), name="staff_permissions"),
    path("staff-files/<int:pk>/", StaffFileAPIView.as_view(), name="staff_file"),
    path("products/groups/", ProductGroupOptionsAPIView.as_view(), name="product_groups"),
    path("transactions/", TransactionListAPIView.as_view(), name="transaction_list"),
    path("transactions/options/", TransactionOptionsAPIView.as_view(), name="transaction_options"),
    path("transactions/<int:pk>/", TransactionDetailAPIView.as_view(), name="transaction_detail"),
    path("staff-reports/", StaffReportAPIView.as_view(), name="staff_reports"),
    path("reports/party/", PartyReportAPIView.as_view(), name="party_report"),
    path("reports/staff/", StaffGroupedReportAPIView.as_view(), name="staff_report"),
    path("reports/monthly-billing/", BillingReportAPIView.as_view(), name="billing_report"),
    path("tasks/", TaskListAPIView.as_view(), name="task_list"),
    path("tasks/options/", TaskOptionsAPIView.as_view(), name="task_options"),
    path("tasks/<int:pk>/", TaskDetailAPIView.as_view(), name="task_detail"),

    # Authentication APIs
    path("login/", LoginAPIView.as_view(), name="login"),
    path("token/refresh/", CRMTokenRefreshAPIView.as_view(), name="token_refresh"),
    path("logout/", CRMLogoutAPIView.as_view(), name="logout"),

    # Group Master APIs
    path("groups/", GroupAPIView.as_view(), name="group_list_create"),
    path("groups/<int:pk>/", GroupAPIView.as_view(), name="group_detail"),

    # Service Master APIs
    path("services/", ServiceAPIView.as_view(), name="service_list_create"),
    path("services/<int:pk>/", ServiceAPIView.as_view(), name="service_detail"),

    # Customer Master APIs
    path("customers/", CustomerAPIView.as_view(), name="customer_list_create"),
    path("customers/<int:pk>/", CustomerAPIView.as_view(), name="customer_detail"),

    # Product Master APIs
    path("products/", ProductAPIView.as_view(), name="product_list_create"),
    path("products/<int:pk>/", ProductAPIView.as_view(), name="product_detail"),

    # Menu APIs
    path("menus/", MenuAPIView.as_view(), name="menu_list"),

    # Role APIs
    path("roles/", RoleAPIView.as_view(), name="role_list_create"),
    path("roles/<int:pk>/", RoleAPIView.as_view(), name="role_detail"),

    # Staff APIs
    path("staff/", StaffAPIView.as_view(), name="staff_list_create"),
    path("staff/<int:pk>/", StaffAPIView.as_view(), name="staff_detail"),

    # Role Permission APIs
    path("role-permissions/", RolePermissionAPIView.as_view(), name="role_permission_list_create"),
    path("role-permissions/<int:pk>/", RolePermissionAPIView.as_view(), name="role_permission_detail"),
]
