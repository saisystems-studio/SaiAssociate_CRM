
import axios from "axios";

export const API_URL = import.meta.env.VITE_CRM_API_URL || "http://127.0.0.1:8000/api";

// Get token from whichever storage Remember Me selected
export const getAccessToken = () => {
    return (
        localStorage.getItem("accessToken") ||
        sessionStorage.getItem("accessToken")
    );
};

const getRefreshToken = () => {
    return (
        localStorage.getItem("refreshToken") ||
        sessionStorage.getItem("refreshToken")
    );
};

// Common authenticated API instance
export const api = axios.create({
    baseURL: API_URL,
});

// Automatically attach JWT access token
api.interceptors.request.use(
    (config) => {
        const accessToken = getAccessToken();

        if (accessToken) {
            config.headers.Authorization = `Bearer ${accessToken}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Employee login (public API)
export const loginUser = async (username, password) => {
    const response = await axios.post(`${API_URL}/login/`, {
        username,
        password,
    });

    return response.data;
};

// Fetch dynamic CRM menus
export const getMenus = async () => {
    const response = await api.get("/menus/");
    return response.data;
};

// Employee logout
export const logoutUser = async () => {
    const refreshToken = getRefreshToken();

    try {
        if (refreshToken) {
            await axios.post(`${API_URL}/logout/`, {
                refresh: refreshToken,
            });
        }
    } finally {
        // Clear tokens from both storage locations
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("employee");

        sessionStorage.removeItem("accessToken");
        sessionStorage.removeItem("refreshToken");
        sessionStorage.removeItem("employee");
    }
};
