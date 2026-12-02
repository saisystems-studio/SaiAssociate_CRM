
import { api } from "./authService";

const API_URL = "/customers/";


// Fetch all customers
export const getCustomers = async () => {
    const response = await api.get(API_URL);
    return response.data;
};

// Fetch one customer with all contacts
export const getCustomerById = async (id) => {
    const response = await api.get(
        `${API_URL}${id}/`
    );
    return response.data;
};

// Save customer with multiple contacts
export const saveCustomer = async (customerData) => {
    const response = await api.post(
        API_URL,
        customerData
    );
    return response.data;
};

// Update customer and contacts
export const updateCustomer = async (id, customerData) => {
    const response = await api.put(
        `${API_URL}${id}/`,
        customerData
    );
    return response.data;
};

// Delete customer
export const deleteCustomer = async (id) => {
    const response = await api.delete(
        `${API_URL}${id}/`
    );
    return response.data;
};
