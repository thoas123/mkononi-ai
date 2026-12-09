
import api from "./api";

// Fetch dashboard overview for the selected business
export async function getDashboardOverview(businessId) {
    if (!businessId) {
        throw new Error("Please select a business first.");
    }

    const response = await api.get(`/dashboard/${businessId}`);

    return response.data.data;
}
