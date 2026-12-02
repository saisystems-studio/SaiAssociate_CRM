
import { api } from "./authService";

const API_URL = "/groups/";


// Fetch all groups
export const getGroups = async () => {
    const response = await api.get(API_URL);
    return response.data;
};

// Save a new group
export const saveGroup = async (groupName, parent) => {
    const response = await api.post(
        API_URL,
        { group_name: groupName, parent: parent || null }
    );

    return response.data;
};

// Update an existing group
export const updateGroup = async (id, groupName, parent) => {
    const response = await api.put(
        `${API_URL}${id}/`,
        { group_name: groupName, parent: parent || null }
    );

    return response.data;
};

// Delete a group
export const deleteGroup = async (id) => {
    const response = await api.delete(
        `${API_URL}${id}/`
    );

    return response.data;
};
