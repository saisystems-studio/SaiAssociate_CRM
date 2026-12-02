import { api } from "./authService";

export function errorText(error) {
    const data = error?.response?.data;
    if (data?.detail) return data.detail;
    if (data?.message) return data.message;
    if (data && typeof data === "object") {
        return Object.values(data.errors || data).flat(Infinity).map((value) =>
            typeof value === "object" ? JSON.stringify(value) : value).join(" ");
    }
    return "The request could not be completed. Please try again.";
}

export async function download(url, name, params) {
    const response = await api.get(url, { params, responseType: "blob" });
    const objectUrl = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function permissionPayload(values) {
    return Object.entries(values).map(([menu, entry]) => ({ menu: Number(menu), ...entry }));
}

