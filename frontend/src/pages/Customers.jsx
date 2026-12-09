
import { useEffect, useMemo, useState } from "react";

import {
    Search,
    Plus,
    Users,
    UserCheck,
    UserX,
    Phone,
    Mail,
    MapPin,
    MoreHorizontal,
    Pencil,
    Trash2,
    X,
    RefreshCw
} from "lucide-react";

import { useBusiness } from "../context/BusinessContext";

import {
    getCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer
} from "../services/customerService";

import "./Customers.css";

const initialForm = {
    full_name: "",
    phone: "",
    whatsapp_id: "",
    email: "",
    address: "",
    notes: ""
};

function getInitials(name) {
    if (!name) return "CU";

    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("");
}

function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-KE", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function Customers() {
    const { selectedBusiness, loadingBusinesses } = useBusiness();

    const businessId = selectedBusiness?.business_id;

    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [showForm, setShowForm] = useState(false);
    const [editingCustomer, setEditingCustomer] = useState(null);
    const [formData, setFormData] = useState(initialForm);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState("");

    const [menuCustomer, setMenuCustomer] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    // LOAD CUSTOMERS
    async function loadCustomers() {
        if (!businessId) {
            setCustomers([]);
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const data = await getCustomers(businessId);

            setCustomers(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load customers."
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadCustomers();
    }, [businessId]);

    // CUSTOMER STATISTICS
    const statistics = useMemo(() => {
        return {
            total: customers.length,
            active: customers.filter(
                (customer) => customer.status === "active"
            ).length,
            inactive: customers.filter(
                (customer) => customer.status === "inactive"
            ).length
        };
    }, [customers]);

    // FILTER CUSTOMERS
    const filteredCustomers = useMemo(() => {
        return customers.filter((customer) => {
            const searchText = search.toLowerCase();

            const matchesSearch =
                (customer.full_name || "").toLowerCase().includes(searchText) ||
                (customer.phone || "").toLowerCase().includes(searchText) ||
                (customer.email || "").toLowerCase().includes(searchText);

            const matchesStatus =
                statusFilter === "all" ||
                customer.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [customers, search, statusFilter]);

    // OPEN CREATE FORM
    function openCreateForm() {
        setEditingCustomer(null);
        setFormData(initialForm);
        setFormError("");
        setShowForm(true);
    }

    // OPEN EDIT FORM
    function openEditForm(customer) {
        setEditingCustomer(customer);

        setFormData({
            full_name: customer.full_name || "",
            phone: customer.phone || "",
            whatsapp_id: customer.whatsapp_id || "",
            email: customer.email || "",
            address: customer.address || "",
            notes: customer.notes || ""
        });

        setFormError("");
        setMenuCustomer(null);
        setShowForm(true);
    }

    // HANDLE FORM INPUT
    function handleInputChange(event) {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));
    }

    // SAVE CUSTOMER
    async function handleSubmit(event) {
        event.preventDefault();

        if (!formData.phone.trim()) {
            setFormError("Customer phone number is required.");
            return;
        }

        try {
            setSaving(true);
            setFormError("");

            const customerData = {
                full_name: formData.full_name.trim() || null,
                phone: formData.phone.trim(),
                whatsapp_id: formData.whatsapp_id.trim() || null,
                email: formData.email.trim() || null,
                address: formData.address.trim() || null,
                notes: formData.notes.trim() || null
            };

            if (editingCustomer) {
                await updateCustomer(
                    businessId,
                    editingCustomer.customer_id,
                    customerData
                );
            } else {
                await createCustomer(businessId, customerData);
            }

            setShowForm(false);
            setEditingCustomer(null);
            setFormData(initialForm);

            await loadCustomers();
        } catch (err) {
            setFormError(
                err.response?.data?.message ||
                "Unable to save customer."
            );
        } finally {
            setSaving(false);
        }
    }

    // DELETE CUSTOMER
    async function handleDelete(customer) {
        const confirmed = window.confirm(
            `Are you sure you want to delete ${customer.full_name || customer.phone}?`
        );

        if (!confirmed) return;

        try {
            setDeletingId(customer.customer_id);
            setMenuCustomer(null);

            await deleteCustomer(
                businessId,
                customer.customer_id
            );

            await loadCustomers();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete customer."
            );
        } finally {
            setDeletingId(null);
        }
    }

    // NO BUSINESS SELECTED
    if (loadingBusinesses) {
        return (
            <div className="customers-loading">
                Loading business workspace...
            </div>
        );
    }

    if (!businessId) {
        return (
            <div className="customers-empty-state">
                <Users size={36} />
                <h2>No business selected</h2>
                <p>Select a business workspace to manage customers.</p>
            </div>
        );
    }

    return (
        <div className="customers-page">

            {/* PAGE HEADER */}
            <div className="customers-page-header">
                <div>
                    <span className="customers-eyebrow">
                        CUSTOMER MANAGEMENT
                    </span>

                    <h1>Customers</h1>

                    <p>
                        Manage your customer relationships and contact information.
                    </p>
                </div>

                <button
                    className="customers-primary-button"
                    onClick={openCreateForm}
                >
                    <Plus size={18} />
                    Add customer
                </button>
            </div>

            {/* STATISTICS */}
            <div className="customers-stats-grid">

                <div className="customers-stat-card">
                    <div className="customers-stat-icon blue">
                        <Users size={20} />
                    </div>

                    <div>
                        <span>Total customers</span>
                        <h2>{statistics.total}</h2>
                    </div>
                </div>

                <div className="customers-stat-card">
                    <div className="customers-stat-icon green">
                        <UserCheck size={20} />
                    </div>

                    <div>
                        <span>Active customers</span>
                        <h2>{statistics.active}</h2>
                    </div>
                </div>

                <div className="customers-stat-card">
                    <div className="customers-stat-icon orange">
                        <UserX size={20} />
                    </div>

                    <div>
                        <span>Inactive customers</span>
                        <h2>{statistics.inactive}</h2>
                    </div>
                </div>

            </div>

            {/* CUSTOMER CONTENT */}
            <div className="customers-content">

                <div className="customers-toolbar">

                    <div className="customers-search">
                        <Search size={18} />

                        <input
                            type="text"
                            placeholder="Search customers..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(event) =>
                            setStatusFilter(event.target.value)
                        }
                    >
                        <option value="all">All customers</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="blocked">Blocked</option>
                    </select>

                    <button
                        className="customers-refresh-button"
                        onClick={loadCustomers}
                        title="Refresh customers"
                        disabled={loading}
                    >
                        <RefreshCw size={17} />
                    </button>

                </div>

                {error && (
                    <div className="customers-error">
                        {error}
                    </div>
                )}

                {loading ? (
                    <div className="customers-loading">
                        Loading customers...
                    </div>
                ) : filteredCustomers.length === 0 ? (

                    <div className="customers-empty-state">
                        <div className="customers-empty-icon">
                            <Users size={30} />
                        </div>

                        <h3>
                            {search || statusFilter !== "all"
                                ? "No matching customers"
                                : "No customers yet"}
                        </h3>

                        <p>
                            {search || statusFilter !== "all"
                                ? "Try changing your search or filters."
                                : "Add your first customer to start managing conversations."}
                        </p>

                        {!search && statusFilter === "all" && (
                            <button
                                className="customers-primary-button"
                                onClick={openCreateForm}
                            >
                                <Plus size={17} />
                                Add first customer
                            </button>
                        )}
                    </div>

                ) : (

                    <div className="customers-table-wrapper">
                        <table className="customers-table">
                            <thead>
                                <tr>
                                    <th>Customer</th>
                                    <th>Contact</th>
                                    <th>Address</th>
                                    <th>Status</th>
                                    <th>Date added</th>
                                    <th></th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredCustomers.map((customer) => (
                                    <tr key={customer.customer_id}>

                                        <td>
                                            <div className="customers-person">
                                                <div className="customers-avatar">
                                                    {getInitials(customer.full_name)}
                                                </div>

                                                <div>
                                                    <strong>
                                                        {customer.full_name || "Unnamed customer"}
                                                    </strong>

                                                    <span>
                                                        ID #{customer.customer_id}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>

                                        <td>
                                            <div className="customers-contact">
                                                <span>
                                                    <Phone size={13} />
                                                    {customer.phone}
                                                </span>

                                                {customer.email && (
                                                    <span>
                                                        <Mail size={13} />
                                                        {customer.email}
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        <td>
                                            <span className="customers-address">
                                                {customer.address ? (
                                                    <>
                                                        <MapPin size={13} />
                                                        {customer.address}
                                                    </>
                                                ) : "—"}
                                            </span>
                                        </td>

                                        <td>
                                            <span
                                                className={`customers-status ${customer.status}`}
                                            >
                                                {customer.status || "unknown"}
                                            </span>
                                        </td>

                                        <td>
                                            {formatDate(customer.created_at)}
                                        </td>

                                        <td>
                                            <div className="customers-actions">
                                                <button
                                                    className="customers-menu-button"
                                                    onClick={() =>
                                                        setMenuCustomer(
                                                            menuCustomer?.customer_id === customer.customer_id
                                                                ? null
                                                                : customer
                                                        )
                                                    }
                                                >
                                                    <MoreHorizontal size={19} />
                                                </button>

                                                {menuCustomer?.customer_id === customer.customer_id && (
                                                    <div className="customers-action-menu">
                                                        <button
                                                            onClick={() =>
                                                                openEditForm(customer)
                                                            }
                                                        >
                                                            <Pencil size={15} />
                                                            Edit customer
                                                        </button>

                                                        <button
                                                            className="danger"
                                                            disabled={deletingId === customer.customer_id}
                                                            onClick={() =>
                                                                handleDelete(customer)
                                                            }
                                                        >
                                                            <Trash2 size={15} />
                                                            Delete customer
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </td>

                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                )}

                <div className="customers-table-footer">
                    Showing {filteredCustomers.length} of {customers.length} customers
                </div>

            </div>

            {/* CUSTOMER FORM MODAL */}
            {showForm && (
                <div className="customers-modal-overlay">

                    <div className="customers-modal">

                        <div className="customers-modal-header">
                            <div>
                                <h2>
                                    {editingCustomer
                                        ? "Edit customer"
                                        : "Add customer"}
                                </h2>

                                <p>
                                    Enter the customer's contact information.
                                </p>
                            </div>

                            <button
                                className="customers-modal-close"
                                onClick={() => setShowForm(false)}
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>

                            <div className="customers-form-grid">

                                <div className="customers-form-group">
                                    <label>Full name</label>

                                    <input
                                        name="full_name"
                                        value={formData.full_name}
                                        onChange={handleInputChange}
                                        placeholder="e.g. John Kamau"
                                        maxLength={150}
                                    />
                                </div>

                                <div className="customers-form-group">
                                    <label>
                                        Phone number <span>*</span>
                                    </label>

                                    <input
                                        name="phone"
                                        value={formData.phone}
                                        onChange={handleInputChange}
                                        placeholder="+254 7XX XXX XXX"
                                        maxLength={30}
                                        required
                                    />
                                </div>

                                <div className="customers-form-group">
                                    <label>WhatsApp ID</label>

                                    <input
                                        name="whatsapp_id"
                                        value={formData.whatsapp_id}
                                        onChange={handleInputChange}
                                        placeholder="WhatsApp identifier"
                                        maxLength={100}
                                    />
                                </div>

                                <div className="customers-form-group">
                                    <label>Email address</label>

                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleInputChange}
                                        placeholder="customer@example.com"
                                        maxLength={191}
                                    />
                                </div>

                                <div className="customers-form-group full">
                                    <label>Address</label>

                                    <input
                                        name="address"
                                        value={formData.address}
                                        onChange={handleInputChange}
                                        placeholder="Customer address"
                                    />
                                </div>

                                <div className="customers-form-group full">
                                    <label>Notes</label>

                                    <textarea
                                        name="notes"
                                        value={formData.notes}
                                        onChange={handleInputChange}
                                        placeholder="Additional customer information..."
                                        rows={3}
                                    />
                                </div>

                            </div>

                            {formError && (
                                <div className="customers-error">
                                    {formError}
                                </div>
                            )}

                            <div className="customers-modal-footer">

                                <button
                                    type="button"
                                    className="customers-cancel-button"
                                    onClick={() => setShowForm(false)}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="customers-primary-button"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving..."
                                        : editingCustomer
                                            ? "Save changes"
                                            : "Create customer"}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>
            )}

        </div>
    );
}

export default Customers;
