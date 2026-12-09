
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem("mkononi_user");

        return savedUser ? JSON.parse(savedUser) : null;
    });

    const [loading, setLoading] = useState(true);

    // Save authentication data
    const saveAuth = (token, userData) => {
        localStorage.setItem("mkononi_token", token);
        localStorage.setItem(
            "mkononi_user",
            JSON.stringify(userData)
        );

        setUser(userData);
    };

    // Login
    const login = async (email, password) => {
        const response = await api.post("/auth/login", {
            email,
            password
        });

        const { token, user: userData } = response.data;

        saveAuth(token, userData);

        return userData;
    };

    // Register
    const register = async (userData) => {
        const response = await api.post(
            "/auth/register",
            userData
        );

        const {
            token,
            user: registeredUser
        } = response.data;

        saveAuth(token, registeredUser);

        return registeredUser;
    };

    // Logout
    const logout = () => {
        localStorage.removeItem("mkononi_token");
        localStorage.removeItem("mkononi_user");

        setUser(null);
    };

    // Verify saved authentication
    useEffect(() => {
        const verifyUser = async () => {
            const token = localStorage.getItem("mkononi_token");

            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const response = await api.get("/auth/me");

                const currentUser = response.data.user;

                setUser(currentUser);

                localStorage.setItem(
                    "mkononi_user",
                    JSON.stringify(currentUser)
                );

            } catch (error) {
                localStorage.removeItem("mkononi_token");
                localStorage.removeItem("mkononi_user");

                setUser(null);

            } finally {
                setLoading(false);
            }
        };

        verifyUser();
    }, []);

    const value = {
        user,
        loading,
        login,
        register,
        logout,
        isAuthenticated: Boolean(user)
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
}

// Custom authentication hook
export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used inside AuthProvider."
        );
    }

    return context;
}
