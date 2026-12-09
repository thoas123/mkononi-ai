
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import api from "../services/api";
import { useAuth } from "./AuthContext";

const BusinessContext = createContext(null);

export function BusinessProvider({ children }) {
    const { user, isAuthenticated } = useAuth();

    const [businesses, setBusinesses] = useState([]);
    const [selectedBusiness, setSelectedBusiness] = useState(null);
    const [loadingBusinesses, setLoadingBusinesses] = useState(false);

    // Fetch businesses belonging to the logged-in user
    const fetchBusinesses = async () => {
        if (!isAuthenticated) {
            setBusinesses([]);
            setSelectedBusiness(null);
            return [];
        }

        setLoadingBusinesses(true);

        try {
            const response = await api.get(
                "/businesses/my-businesses"
            );

            const businessList = response.data.businesses || [];

            setBusinesses(businessList);

            // Restore previously selected business
            const savedBusinessId = localStorage.getItem(
                "mkononi_business_id"
            );

            const savedBusiness = businessList.find(
                (business) =>
                    String(business.business_id) ===
                    String(savedBusinessId)
            );

            const activeBusiness =
                savedBusiness ||
                businessList[0] ||
                null;

            setSelectedBusiness(activeBusiness);

            if (activeBusiness) {
                localStorage.setItem(
                    "mkononi_business_id",
                    String(activeBusiness.business_id)
                );
            } else {
                localStorage.removeItem("mkononi_business_id");
            }

            return businessList;

        } catch (error) {
            console.error(
                "Failed to retrieve businesses:",
                error.response?.data?.message || error.message
            );

            setBusinesses([]);
            setSelectedBusiness(null);

            return [];

        } finally {
            setLoadingBusinesses(false);
        }
    };

    // Select a business
    const selectBusiness = (businessId) => {
        const business = businesses.find(
            (item) =>
                String(item.business_id) === String(businessId)
        );

        if (!business) {
            return false;
        }

        setSelectedBusiness(business);

        localStorage.setItem(
            "mkononi_business_id",
            String(business.business_id)
        );

        return true;
    };

    // Load businesses when authentication changes
    useEffect(() => {
        if (isAuthenticated && user) {
            fetchBusinesses();
        } else {
            setBusinesses([]);
            setSelectedBusiness(null);
            localStorage.removeItem("mkononi_business_id");
        }
    }, [isAuthenticated, user?.user_id]);

    const value = {
        businesses,
        selectedBusiness,
        loadingBusinesses,
        fetchBusinesses,
        selectBusiness,
        hasBusinesses: businesses.length > 0
    };

    return (
        <BusinessContext.Provider value={value}>
            {children}
        </BusinessContext.Provider>
    );
}

// Custom business hook
export function useBusiness() {
    const context = useContext(BusinessContext);

    if (!context) {
        throw new Error(
            "useBusiness must be used inside BusinessProvider."
        );
    }

    return context;
}