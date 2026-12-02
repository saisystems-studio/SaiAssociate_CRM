
from django.db import models


class Login(models.Model):
    username = models.CharField(max_length=50, unique=True)
    password = models.CharField(max_length=128)
    employee_name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)
    is_super_admin = models.BooleanField(default=False)

    class Meta:
        db_table = "login_tbl"

    @property
    def is_authenticated(self):
        return True

    @property
    def is_anonymous(self):
        return False

    def __str__(self):
        return self.username


class Group(models.Model):
    id = models.AutoField(primary_key=True)
    group_name = models.CharField(max_length=100, unique=True)
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.PROTECT, related_name="subgroups",
    )

    class Meta:
        db_table = "group_tbl"

    def __str__(self):
        return self.group_name

class Service(models.Model):
    id = models.AutoField(primary_key=True)
    service_name = models.CharField(max_length=100, unique=True)

    class Meta:
        db_table = "service_tbl"

    def __str__(self):
        return self.service_name 


class Customer(models.Model):
    id = models.AutoField(primary_key=True)

    customer_name = models.CharField(max_length=150)
    email = models.EmailField(max_length=254, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    pincode = models.CharField(max_length=20, blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    gst_number = models.CharField(max_length=30, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    monthly_billing = models.BooleanField(default=False)

    class Meta:
        db_table = "customer_tbl"

    def __str__(self):
        return self.customer_name


class CustomerContact(models.Model):
    id = models.AutoField(primary_key=True)

    customer = models.ForeignKey(
        Customer,
        on_delete=models.CASCADE,
        db_column="customer_id",
        related_name="contacts"
    )

    contact_name = models.CharField(max_length=100)
    contact_number = models.CharField(max_length=20)

    class Meta:
        db_table = "customer_contact_tbl"

    def __str__(self):
        return self.contact_name

class Product(models.Model):
    id = models.AutoField(primary_key=True)

    group = models.ForeignKey(
        Group,
        on_delete=models.PROTECT,
        db_column="group_id",
        related_name="products"
    )

    product_name = models.CharField(max_length=100)

    class Meta:
        db_table = "product_tbl"
        constraints = [
            models.UniqueConstraint(
                fields=["group", "product_name"],
                name="unique_product_per_group"
            )
        ]

    def __str__(self):
        return f"{self.group.group_name} - {self.product_name}"
      

class Menu(models.Model):
    id = models.AutoField(primary_key=True)
    menu_name = models.CharField(max_length=150)
    icon = models.CharField(
        max_length=100,
        null=True,
        blank=True
    )
    display_order = models.IntegerField(default=1)
    is_active = models.BooleanField(default=True)
    parent = models.ForeignKey(
        "self",
        db_column="parent_id",
        null=True,
        blank=True,
        on_delete=models.DO_NOTHING,
        related_name="children"
    )
    route_path = models.CharField(
        max_length=255,
        null=True,
        blank=True
    )

    class Meta:
        managed = False
        db_table = "menu_tbl"

    def __str__(self):
        return self.menu_name


class Role(models.Model):
    role_id = models.AutoField(primary_key=True)

    role_name = models.CharField(max_length=100)

    description = models.CharField(
        max_length=255,
        null=True,
        blank=True
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "role_tbl"

    def __str__(self):
        return self.role_name

    role_id = models.AutoField(primary_key=True)

    class Meta:
        managed = False
        db_table = "role_tbl"

    def __str__(self):
        return str(self.role_id)
class RolePermission(models.Model):
    role_permission_id = models.AutoField(primary_key=True)

    role = models.ForeignKey(
        Role,
        on_delete=models.CASCADE,
        db_column="role_id",
        related_name="permissions"
    )

    menu = models.ForeignKey(
        Menu,
        on_delete=models.CASCADE,
        db_column="menu_id",
        related_name="role_permissions"
    )

    can_create = models.BooleanField(default=False)
    can_read = models.BooleanField(default=False)
    can_update = models.BooleanField(default=False)
    can_delete = models.BooleanField(default=False)

    class Meta:
        managed = False
        db_table = "role_permission_tbl"

    def __str__(self):
        return f"Role {self.role_id} - Menu {self.menu_id}"
class Staff(models.Model):
    staff_id = models.AutoField(primary_key=True)

    login = models.OneToOneField(
        Login,
        on_delete=models.PROTECT,
        db_column="login_id",
        related_name="staff_profile"
    )

    role = models.ForeignKey(
        Role,
        on_delete=models.PROTECT,
        db_column="role_id",
        related_name="staff_members",
        null=True,
        blank=True
    )

    full_name = models.CharField(max_length=150)

    phone_number = models.CharField(max_length=20)

    email_address = models.EmailField(max_length=254)

    designation = models.CharField(
        max_length=100,
        null=True,
        blank=True
    )

    hire_date = models.DateField()

    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = "staff_tbl"

    def __str__(self):
        return self.full_name


class Task(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PARTIAL = "partial", "Partially complete"
        COMPLETE = "complete", "Fully complete"

    customer = models.ForeignKey(Customer, null=True, on_delete=models.SET_NULL)
    service = models.ForeignKey(Service, null=True, on_delete=models.SET_NULL)
    assignee = models.ForeignKey(
        Login, null=True, on_delete=models.SET_NULL, related_name="assigned_tasks",
    )
    assigned_by = models.ForeignKey(
        Login, null=True, on_delete=models.SET_NULL, related_name="created_tasks",
    )
    company_name = models.CharField(max_length=150)
    service_name = models.CharField(max_length=100)
    staff_name = models.CharField(max_length=150)
    scheduled_at = models.DateTimeField()
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.PENDING)
    completed_at = models.DateTimeField(null=True)

    class Meta:
        db_table = "task_tbl"
        ordering = ("scheduled_at", "pk")


class TaskUpdate(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="updates")
    status = models.CharField(max_length=8, choices=Task.Status.choices)
    notes = models.TextField(blank=True)
    saved_at = models.DateTimeField()

    class Meta:
        db_table = "task_update_tbl"
        ordering = ("-pk",)


class StaffMenuPermission(models.Model):
    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name="page_permissions")
    menu = models.ForeignKey(Menu, on_delete=models.CASCADE)
    can_read = models.BooleanField(default=False)
    can_create = models.BooleanField(default=False)
    can_update = models.BooleanField(default=False)
    can_delete = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=("staff", "menu"), name="unique_staff_menu_permission"),
        ]


def staff_upload_path(instance, filename):
    from pathlib import Path
    from uuid import uuid4

    return f"staff/{instance.staff_id}/{instance.kind}/{uuid4().hex}{Path(filename).suffix.lower()}"


class StaffFile(models.Model):
    class Kind(models.TextChoices):
        PHOTO = "photo", "Profile photo"
        DOCUMENT = "document", "Document"

    staff = models.ForeignKey(Staff, on_delete=models.CASCADE, related_name="files")
    kind = models.CharField(max_length=10, choices=Kind.choices)
    file = models.FileField(upload_to=staff_upload_path)
    original_name = models.CharField(max_length=255)


class Transaction(models.Model):
    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name="transactions")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="transactions")
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    transaction_date = models.DateField()
    due_date = models.DateField()

    class Meta:
        ordering = ("-transaction_date", "-pk")
        constraints = [
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="transaction_positive_amount"),
            models.CheckConstraint(
                condition=models.Q(paid_amount__gte=0, paid_amount__lte=models.F("amount")),
                name="transaction_valid_payment",
            ),
            models.CheckConstraint(
                condition=models.Q(due_date__gte=models.F("transaction_date")), name="transaction_valid_due_date",
            ),
        ]

    @property
    def pending_amount(self):
        return self.amount - self.paid_amount
