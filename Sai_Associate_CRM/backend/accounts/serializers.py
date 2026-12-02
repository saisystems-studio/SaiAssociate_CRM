
import re

import phonenumbers
import pycountry

from django.db import transaction

from rest_framework import serializers
from .models import Product
from .models import (
    Login,
    Group,
    Service,
    Customer,
    CustomerContact,
    Staff,
    Role,
    RolePermission
)


# ==================================================
# COUNTRY HELPER
# ==================================================

def get_country_iso(country_name):
    """
    Convert the country name supplied by React into
    its ISO 2-letter country code.
    """

    if not country_name:
        return None

    aliases = {
        "United States": "US",
        "United Kingdom": "GB",
        "South Korea": "KR",
        "North Korea": "KP",
        "Russia": "RU",
        "Vietnam": "VN",
        "Iran": "IR",
        "Syria": "SY",
        "Bolivia": "BO",
        "Tanzania": "TZ",
        "Moldova": "MD",
        "Venezuela": "VE",
        "Taiwan": "TW",
        "Palestine": "PS",
    }

    if country_name in aliases:
        return aliases[country_name]

    # First try an exact country name match.
    for country in pycountry.countries:
        if country.name.lower() == country_name.lower():
            return country.alpha_2

        official_name = getattr(country, "official_name", "")

        if official_name.lower() == country_name.lower():
            return country.alpha_2

    # Try fuzzy matching for alternative country names.
    try:
        matches = pycountry.countries.search_fuzzy(country_name)

        if matches:
            return matches[0].alpha_2

    except LookupError:
        pass

    return None


# ==================================================
# LOGIN SERIALIZER
# ==================================================

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=50)
    password = serializers.CharField(
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )


# ==================================================
# GROUP SERIALIZER
# ==================================================

class GroupSerializer(serializers.ModelSerializer):

    class Meta:
        model = Group
        fields = ["id", "group_name", "parent"]

    def validate_parent(self, parent):
        ancestor = parent
        visited = {self.instance.pk} if self.instance else set()
        while ancestor:
            if ancestor.pk in visited:
                raise serializers.ValidationError("A group cannot be its own ancestor.")
            visited.add(ancestor.pk)
            ancestor = ancestor.parent
        return parent


# ==================================================
# SERVICE SERIALIZER
# ==================================================

class ServiceSerializer(serializers.ModelSerializer):

    class Meta:
        model = Service
        fields = ["id", "service_name"]
        read_only_fields = ["id"]


# ==================================================
# CUSTOMER CONTACT SERIALIZER
# ==================================================

class CustomerContactSerializer(serializers.ModelSerializer):

    contact_name = serializers.CharField(
        max_length=100,
        trim_whitespace=True
    )

    contact_number = serializers.CharField(
        max_length=20,
        trim_whitespace=True
    )

    class Meta:
        model = CustomerContact
        fields = [
            "id",
            "contact_name",
            "contact_number"
        ]

        read_only_fields = ["id"]

    def validate_contact_name(self, value):

        value = value.strip()

        if len(value) < 2:
            raise serializers.ValidationError(
                "Contact name must contain at least 2 characters."
            )

        if not re.match(r"^[\w\s.'-]+$", value, flags=re.UNICODE):
            raise serializers.ValidationError(
                "Enter a valid contact name."
            )

        return value


# ==================================================
# CUSTOMER SERIALIZER
# ==================================================

class CustomerSerializer(serializers.ModelSerializer):

    contacts = CustomerContactSerializer(
        many=True,
        allow_empty=False
    )

    customer_name = serializers.CharField(
        max_length=150,
        trim_whitespace=True
    )

    email = serializers.EmailField(
        required=True,
        allow_blank=False,
        max_length=254
    )

    address = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=1000
    )

    pincode = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=20
    )

    city = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=100
    )

    state = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=100
    )

    country = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=100
    )

    gst_number = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
        max_length=30
    )

    notes = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True
    )

    class Meta:
        model = Customer

        fields = [
            "id",
            "customer_name",
            "email",
            "address",
            "pincode",
            "city",
            "state",
            "country",
            "gst_number",
            "monthly_billing",
            "notes",
            "contacts"
        ]

        read_only_fields = ["id"]

    # --------------------------------------------------
    # CUSTOMER NAME VALIDATION
    # --------------------------------------------------

    def validate_customer_name(self, value):

        value = value.strip()

        if len(value) < 2:
            raise serializers.ValidationError(
                "Customer name must contain at least 2 characters."
            )

        if not re.match(
            r"^[\w\s.'-]+$",
            value,
            flags=re.UNICODE
        ):
            raise serializers.ValidationError(
                "Enter a valid customer name."
            )

        return value

    # --------------------------------------------------
    # ADDRESS VALIDATION
    # --------------------------------------------------

    def validate_address(self, value):

        value = value.strip()

        if len(value) < 5:
            raise serializers.ValidationError(
                "Please enter a complete address."
            )

        return value

    # --------------------------------------------------
    # CITY VALIDATION
    # --------------------------------------------------

    def validate_city(self, value):

        value = value.strip()

        if not re.match(
            r"^[\w\s.'-]+$",
            value,
            flags=re.UNICODE
        ):
            raise serializers.ValidationError(
                "Enter a valid city name."
            )

        return value

    # --------------------------------------------------
    # COUNTRY VALIDATION
    # --------------------------------------------------

    def validate_country(self, value):

        value = value.strip()

        country_iso = get_country_iso(value)

        if not country_iso:
            raise serializers.ValidationError(
                "Please select a valid country."
            )

        return value

    # --------------------------------------------------
    # GST / TAX NUMBER VALIDATION
    # --------------------------------------------------

    def validate_gst_number(self, value):

        value = (value or "").strip().upper()

        # Tax number is optional.
        if not value:
            return ""

        if len(value) > 30:
            raise serializers.ValidationError(
                "Tax identification number cannot exceed 30 characters."
            )

        return value

    # --------------------------------------------------
    # POSTAL CODE VALIDATION
    # --------------------------------------------------

    def validate(self, attrs):

        attrs = super().validate(attrs)

        country_name = attrs.get(
            "country",
            self.instance.country if self.instance else ""
        )

        country_iso = get_country_iso(country_name)

        if not country_iso:
            raise serializers.ValidationError({
                "country": "Please select a valid country."
            })

        pincode = attrs.get(
            "pincode",
            self.instance.pincode if self.instance else ""
        )

        if pincode:
            pincode = pincode.strip()

            if country_iso == "IN":

                if not re.fullmatch(r"[1-9][0-9]{5}", pincode):
                    raise serializers.ValidationError({
                        "pincode": (
                            "Indian PIN code must contain exactly "
                            "6 digits and cannot start with zero."
                        )
                    })

            else:

                if not re.fullmatch(
                    r"[A-Za-z0-9][A-Za-z0-9\s-]{1,10}",
                    pincode
                ):
                    raise serializers.ValidationError({
                        "pincode": "Enter a valid postal code."
                    })

            attrs["pincode"] = pincode

        # Validate GSTIN format only for India.
        gst_number = attrs.get(
            "gst_number",
            self.instance.gst_number if self.instance else ""
        ) or ""

        if country_iso == "IN" and gst_number:

            gst_regex = (
                r"^(0[1-9]|[1-2][0-9]|3[0-8]|97)"
                r"[A-Z]{5}[0-9]{4}[A-Z]"
                r"[1-9A-Z]Z[0-9A-Z]$"
            )

            if not re.fullmatch(
                gst_regex,
                gst_number.upper()
            ):
                raise serializers.ValidationError({
                    "gst_number": (
                        "Enter a valid 15-character Indian GSTIN format."
                    )
                })

        # --------------------------------------------------
        # INTERNATIONAL CONTACT NUMBER VALIDATION
        # --------------------------------------------------

        contacts_data = attrs.get("contacts", [])

        for index, contact in enumerate(contacts_data):

            number = contact["contact_number"].strip()

            try:
                phone = phonenumbers.parse(
                    number,
                    country_iso
                )

                if not phonenumbers.is_valid_number(phone):
                    raise serializers.ValidationError({
                        "contacts": {
                            index: {
                                "contact_number": (
                                    "Enter a valid phone number "
                                    "for the selected country."
                                )
                            }
                        }
                    })

                actual_region = phonenumbers.region_code_for_number(
                    phone
                )

                if actual_region != country_iso:
                    raise serializers.ValidationError({
                        "contacts": {
                            index: {
                                "contact_number": (
                                    "Phone number does not match "
                                    "the selected country."
                                )
                            }
                        }
                    })

                contact["contact_number"] = phonenumbers.format_number(
                    phone,
                    phonenumbers.PhoneNumberFormat.E164
                )

            except phonenumbers.NumberParseException:

                raise serializers.ValidationError({
                    "contacts": {
                        index: {
                            "contact_number": (
                                "Enter a valid international phone number."
                            )
                        }
                    }
                })

        return attrs

    # --------------------------------------------------
    # CREATE CUSTOMER AND CONTACTS
    # --------------------------------------------------

    def create(self, validated_data):

        contacts_data = validated_data.pop("contacts")

        with transaction.atomic():

            customer = Customer.objects.create(
                **validated_data
            )

            for contact_data in contacts_data:

                CustomerContact.objects.create(
                    customer=customer,
                    **contact_data
                )

        return customer

    # --------------------------------------------------
    # UPDATE CUSTOMER AND CONTACTS
    # --------------------------------------------------

    def update(self, instance, validated_data):

        contacts_data = validated_data.pop(
            "contacts",
            None
        )

        with transaction.atomic():

            # Update customer fields.
            for field, value in validated_data.items():
                setattr(instance, field, value)

            instance.save()

            # Replace contacts only when submitted.
            if contacts_data is not None:

                instance.contacts.all().delete()

                for contact_data in contacts_data:

                    CustomerContact.objects.create(
                        customer=instance,
                        **contact_data
                    )

        return instance

class ProductSerializer(serializers.ModelSerializer):
    group_name = serializers.CharField(
        source="group.group_name",
        read_only=True
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "group",
            "group_name",
            "product_name"
        ]

    def validate_product_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Product name is required."
            )

        group = self.initial_data.get("group")

        if group is not None:
            try:
                group_id = int(group)
            except (TypeError, ValueError):
                raise serializers.ValidationError(
                    "Invalid group selected."
                )

            existing = Product.objects.filter(
                group_id=group_id,
                product_name__iexact=value
            )

            if self.instance:
                existing = existing.exclude(pk=self.instance.pk)

            if existing.exists():
                raise serializers.ValidationError(
                    "This product already exists in the selected group."
                )

        return value

# ==================================================
# STAFF SERIALIZER
# ==================================================


class StaffSerializer(serializers.ModelSerializer):

    username = serializers.RegexField(
        r"^[a-zA-Z0-9_.@+-]+$",
        max_length=50,
        write_only=True
    )

    password = serializers.CharField(
        max_length=128,
        min_length=8,
        trim_whitespace=False,
        write_only=True
    )

    login_id = serializers.IntegerField(
        source="login.id",
        read_only=True
    )

    login_username = serializers.CharField(
        source="login.username",
        read_only=True
    )

    role_id = serializers.PrimaryKeyRelatedField(
        queryset=Role.objects.all(),
        source="role", required=False, allow_null=True
    )

    full_name = serializers.CharField(
        max_length=150,
        trim_whitespace=True
    )

    phone_number = serializers.CharField(
        max_length=20,
        trim_whitespace=True
    )

    email_address = serializers.EmailField(
        max_length=254
    )

    designation = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        allow_null=True
    )

    is_active = serializers.BooleanField(source="login.is_active", required=False)
    files = serializers.SerializerMethodField()

    def get_files(self, staff):
        return [
            {"id": item.pk, "kind": item.kind, "name": item.original_name}
            for item in staff.files.all()
        ]

    class Meta:
        model = Staff

        fields = [
            "staff_id",
            "is_active",
            "files",
            "login_id",
            "login_username",
            "username",
            "password",
            "role_id",
            "full_name",
            "phone_number",
            "email_address",
            "designation",
            "hire_date",
            "created_at"
        ]

        read_only_fields = [
            "staff_id",
            "login_id",
            "login_username",
            "created_at"
        ]

    def validate_full_name(self, value):
        value = value.strip()

        if len(value) < 2:
            raise serializers.ValidationError(
                "Staff name must contain at least 2 characters."
            )

        if not re.match(r"^[\w\s.'-]+$", value, flags=re.UNICODE):
            raise serializers.ValidationError(
                "Enter a valid staff name."
            )

        return value

    def validate_phone_number(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Phone number is required."
            )

        return value

    def validate_username(self, value):
        value = value.strip()

        existing = Login.objects.filter(username__iexact=value)
        if self.instance:
            existing = existing.exclude(pk=self.instance.login_id)
        if existing.exists():
            raise serializers.ValidationError(
                "This username already exists."
            )

        return value

    def create(self, validated_data):
        from django.db import transaction
        from django.utils import timezone
        from django.contrib.auth.hashers import make_password

        username = validated_data.pop("username")
        password = validated_data.pop("password")
        login_data = validated_data.pop("login", {})

        with transaction.atomic():

            login = Login.objects.create(
                username=username,
                password=make_password(password),
                employee_name=validated_data["full_name"],
                is_active=login_data.get("is_active", True)
            )

            validated_data["login"] = login
            validated_data["created_at"] = timezone.now()

            staff = Staff.objects.create(**validated_data)

        return staff

    def update(self, instance, validated_data):
        from django.contrib.auth.hashers import make_password

        from .access import is_super_admin

        login = instance.login
        if is_super_admin(login) and any(key in validated_data for key in ("username", "password", "login")):
            raise serializers.ValidationError({"staff": "Super Admin credentials cannot be edited from Staff."})
        login.username = validated_data.pop("username", login.username)
        password = validated_data.pop("password", None)
        if password:
            login.password = make_password(password)
        login.is_active = validated_data.pop("login", {}).get("is_active", login.is_active)
        staff = super().update(instance, validated_data)
        login.employee_name = staff.full_name
        login.save(update_fields=["username", "password", "is_active", "employee_name"])
        return staff

# ==================================================
# ROLE SERIALIZER
# ==================================================

class RoleSerializer(serializers.ModelSerializer):

    class Meta:
        model = Role
        fields = [
            "role_id",
            "role_name",
            "description",
            "is_active",
            "created_at"
        ]

        read_only_fields = [
            "role_id",
            "created_at"
        ]


# ==================================================
# ROLE PERMISSION SERIALIZER
# ==================================================

class RolePermissionSerializer(serializers.ModelSerializer):

    role_name = serializers.CharField(
        source="role.role_name",
        read_only=True
    )

    menu_name = serializers.CharField(
        source="menu.menu_name",
        read_only=True
    )

    class Meta:
        model = RolePermission

        fields = [
            "role_permission_id",
            "role",
            "role_name",
            "menu",
            "menu_name",
            "can_create",
            "can_read",
            "can_update",
            "can_delete"
        ]

        read_only_fields = [
            "role_permission_id",
            "role_name",
            "menu_name"
        ]
