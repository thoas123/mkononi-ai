
import axios from "axios";

const api = axios.create({
    baseURL: "http://localhost:5000/api",
    headers: {
        "Content-Type": "application/json"
    },
    timeout: 15000
});

// Attach authentication token to requests
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("mkononi_token");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Handle expired or invalid authentication
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            const requestUrl = error.config?.url || "";

            // Let login and registration display their own errors
            if (
                !requestUrl.includes("/auth/login") &&
                !requestUrl.includes("/auth/register")
            ) {
                localStorage.removeItem("mkononi_token");
                localStorage.removeItem("mkononi_user");
            }
        }

        return Promise.reject(error);
    }
);

export default api;