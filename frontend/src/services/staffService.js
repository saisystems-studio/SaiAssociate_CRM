
import { api } from "./authService";

// Fetch roles from role_tbl
export const getRoles = async () => {
    const response = await api.get("/roles/");
    return response.data;
};

// Fetch active menus from menu_tbl
export const getMenusForPermissions = async () => {
    const response = await api.get("/menus/");
    return response.data;
};

// Fetch permissions for the selected role
export const getRolePermissions = async (roleId) => {
    const response = await api.get(
        `/role-permissions/?role_id=${roleId}`
    );
    return response.data;
};

// Create staff and login account
export const createStaff = async (staffData) => {
    const response = await api.post("/staff/", staffData);
    return response.data;
};

// Create permissions for a role/menu combination
export const createRolePermission = async (permissionData) => {
    const response = await api.post(
        "/role-permissions/",
        permissionData
    );
    return response.data;
};

// Update an existing role/menu permission
export const updateRolePermission = async (permissionId, permissionData) => {
    const response = await api.put(
        `/role-permissions/${permissionId}/`,
        permissionData
    );
    return response.data;
};
