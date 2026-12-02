from django.conf import settings
from rest_framework.permissions import BasePermission

from .models import Menu, StaffMenuPermission


METHOD_ACTION = {
    "GET": "can_read", "HEAD": "can_read", "OPTIONS": "can_read",
    "POST": "can_create", "PUT": "can_update", "PATCH": "can_update",
    "DELETE": "can_delete",
}
GRANT_FIELDS = tuple(dict.fromkeys(METHOD_ACTION.values()))
# These pages administer credentials and access. Staff grants permit viewing them.
ADMIN_WRITE_PAGES = {"/masters/staff", "/masters/menu-permissions"}
READ_ONLY_PAGES = ADMIN_WRITE_PAGES | {"/dashboard", "/reports", "/staff-reports"}


def staff_actions(page):
    if page == "/tasks":
        # Anyone who can open Tasks may update progress on the tasks assigned to them.
        return ("can_read",)
    if page in READ_ONLY_PAGES:
        return ("can_read",)
    return GRANT_FIELDS


def is_super_admin(login):
    return login.is_super_admin or login.pk in settings.CRM_TASK_ADMIN_LOGIN_IDS


def staff_grants(login):
    return StaffMenuPermission.objects.filter(staff__login=login, menu__is_active=True)


def available_menus(login):
    # Match route-based authorization and retain headings for the allowed children.
    menus = list(Menu.objects.filter(is_active=True).order_by("display_order", "id"))
    if is_super_admin(login):
        return menus
    readable_ids = set(staff_grants(login).filter(can_read=True).values_list("menu_id", flat=True))
    by_id = {menu.pk: menu for menu in menus}
    visible = set(readable_ids)
    for menu_id in readable_ids:
        item = by_id.get(menu_id)
        while item and item.parent_id and item.parent_id not in visible:
            visible.add(item.parent_id)
            item = by_id.get(item.parent_id)
    return [menu for menu in menus if menu.pk in visible and (not menu.route_path or menu.pk in readable_ids)]


class CRMPagePermission(BasePermission):
    def has_permission(self, request, view):
        login = request.user
        if not login or not login.is_authenticated:
            return False
        if is_super_admin(login):
            return True
        page = getattr(view, "crm_page", None)
        if page == "authenticated":
            return True
        if not page:
            return False
        action = getattr(view, "crm_actions", {}).get(request.method, METHOD_ACTION.get(request.method))
        if action not in staff_actions(page):
            return False
        return staff_grants(login).filter(
            menu__route_path=page, can_read=True, **({action: True} if action != "can_read" else {}),
        ).exists()
