
import { api } from "./authService";

const PRODUCT_API_URL = "/products/";
const GROUP_API_URL = "/products/groups/";


// FETCH GROUPS
export const getProductGroups = async () => {
    const response = await api.get(
        GROUP_API_URL
    );

    return response.data;
};

// FETCH PRODUCTS
export const getProducts = async () => {
    const response = await api.get(
        PRODUCT_API_URL
    );

    return response.data;
};

// SAVE PRODUCT
export const saveProduct = async (productData) => {
    const response = await api.post(
        PRODUCT_API_URL,
        productData
    );

    return response.data;
};

// UPDATE PRODUCT
export const updateProduct = async (id, productData) => {
    const response = await api.put(
        `${PRODUCT_API_URL}${id}/`,
        productData
    );

    return response.data;
};

// DELETE PRODUCT
export const deleteProduct = async (id) => {
    const response = await api.delete(
        `${PRODUCT_API_URL}${id}/`
    );

    return response.data;
};
