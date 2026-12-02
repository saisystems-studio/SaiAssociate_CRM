
import { api } from "./authService";

const API_URL = "/services/";


// Fetch all services
export const getServices = async () => {
    const response = await api.get(API_URL);
    return response.data;
};

// Save a new service
export const saveService = async (serviceName) => {
    const response = await api.post(
        API_URL,
        { service_name: serviceName }
    );

    return response.data;
};

// Update an existing service
export const updateService = async (id, serviceName) => {
    const response = await api.put(
        `${API_URL}${id}/`,
        { service_name: serviceName }
    );

    return response.data;
};

// Delete a service
export const deleteService = async (id) => {
    const response = await api.delete(
        `${API_URL}${id}/`
    );

    return response.data;
};
