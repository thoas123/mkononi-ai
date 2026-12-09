
import api from "./api";

// GET ALL CUSTOMERS
export async function getCustomers(businessId) {
    const response = await api.get(`/customers/${businessId}`);
    return response.data.data;
}

// GET ONE CUSTOMER
export async function getCustomer(businessId, customerId) {
    const response = await api.get(
        `/customers/${businessId}/${customerId}`
    );

    return response.data.data;
}

// CREATE CUSTOMER
export async function createCustomer(businessId, customerData) {
    const response = await api.post(
        `/customers/${businessId}`,
        customerData
    );

    return response.data.data;
}

// UPDATE CUSTOMER
export async function updateCustomer(
    businessId,
    customerId,
    customerData
) {
    const response = await api.put(
        `/customers/${businessId}/${customerId}`,
        customerData
    );

    return response.data.data;
}

// UPDATE CUSTOMER STATUS
export async function updateCustomerStatus(
    businessId,
    customerId,
    status
) {
    const response = await api.patch(
        `/customers/${businessId}/${customerId}/status`,
        { status }
    );

    return response.data.data;
}

// DELETE CUSTOMER
export async function deleteCustomer(businessId, customerId) {
    const response = await api.delete(
        `/customers/${businessId}/${customerId}`
    );

    return response.data;
}
