
import { useCallback, useEffect, useState } from "react";

import {
    MessageCircle,
    Phone,
    ShieldCheck,
    RefreshCw,
    Unplug,
    Trash2,
    Eye,
    EyeOff,
    AlertCircle,
    CheckCircle2,
    Clock,
    LoaderCircle
} from "lucide-react";

import { useBusiness } from "../context/BusinessContext";

import {
    getWhatsAppAccount,
    connectWhatsAppAccount,
    updateWhatsAppAccount,
    disconnectWhatsAppAccount,
    deleteWhatsAppAccount
} from "../services/whatsappAccountService";

import "./WhatsAppAccounts.css";

const initialForm = {
    phone_number: "",
    phone_number_id: "",
    whatsapp_business_account_id: "",
    access_token: "",
    token_expires_at: ""
};

function formatDate(value) {
    if (!value) return "Not specified";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not specified";
    }

    return date.toLocaleDateString("en-KE", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function WhatsAppAccounts() {
    const { selectedBusiness } = useBusiness();

    const businessId = selectedBusiness?.business_id;

    const [account, setAccount] = useState(null);
    const [form, setForm] = useState(initialForm);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [disconnecting, setDisconnecting] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [showToken, setShowToken] = useState(false);
    const [showForm, setShowForm] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const loadAccount = useCallback(async () => {
        if (!businessId) {
            setAccount(null);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");

        try {
            const response = await getWhatsAppAccount(businessId);

            setAccount(response.account || null);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load WhatsApp account information."
            );
        } finally {
            setLoading(false);
        }
    }, [businessId]);

    useEffect(() => {
        loadAccount();
    }, [loadAccount]);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value
        }));
    }

    function clearMessages() {
        setError("");
        setSuccess("");
    }

    function openConnectionForm() {
        clearMessages();

        if (account) {
            setForm({
                ...initialForm,
                phone_number: account.phone_number || "",
                phone_number_id: account.phone_number_id || "",
                whatsapp_business_account_id:
                    account.whatsapp_business_account_id || "",
                token_expires_at: account.token_expires_at
                    ? new Date(account.token_expires_at)
                        .toISOString()
                        .slice(0, 10)
                    : ""
            });
        } else {
            setForm(initialForm);
        }

        setShowForm(true);
    }

    async function handleSubmit(event) {
        event.preventDefault();

        clearMessages();

        if (!businessId) {
            setError("Please select a business first.");
            return;
        }

        setSaving(true);

        try {
            const accountData = {
                phone_number: form.phone_number.trim(),
                phone_number_id: form.phone_number_id.trim(),
                whatsapp_business_account_id:
                    form.whatsapp_business_account_id.trim(),
                token_expires_at: form.token_expires_at || null
            };

            let response;

            if (account) {
                if (form.access_token.trim()) {
                    accountData.access_token = form.access_token.trim();
                }

                response = await updateWhatsAppAccount(
                    businessId,
                    accountData
                );
            } else {
                if (!form.access_token.trim()) {
                    setError("An access token is required.");
                    setSaving(false);
                    return;
                }

                accountData.access_token = form.access_token.trim();

                response = await connectWhatsAppAccount(
                    businessId,
                    accountData
                );
            }

            setAccount(response.account || null);
            setForm(initialForm);
            setShowForm(false);

            setSuccess(
                response.message ||
                "WhatsApp account saved successfully."
            );

            await loadAccount();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.response?.data?.error ||
                err.message ||
                "Unable to save WhatsApp account."
            );
        } finally {
            setSaving(false);
        }
    }

    async function handleDisconnect() {
        if (!window.confirm(
            "Are you sure you want to disconnect this WhatsApp account?"
        )) {
            return;
        }

        clearMessages();
        setDisconnecting(true);

        try {
            const response = await disconnectWhatsAppAccount(businessId);

            setAccount(response.account || null);

            setSuccess(
                response.message ||
                "WhatsApp account disconnected."
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to disconnect WhatsApp account."
            );
        } finally {
            setDisconnecting(false);
        }
    }

    async function handleDelete() {
        if (!window.confirm(
            "This will permanently remove the WhatsApp account connection. Continue?"
        )) {
            return;
        }

        clearMessages();
        setDeleting(true);

        try {
            const response = await deleteWhatsAppAccount(businessId);

            setAccount(null);
            setForm(initialForm);
            setShowForm(false);

            setSuccess(
                response.message ||
                "WhatsApp account removed successfully."
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to remove WhatsApp account."
            );
        } finally {
            setDeleting(false);
        }
    }

    if (!businessId) {
        return (
            <div className="whatsapp-page">
                <div className="whatsapp-empty">
                    <MessageCircle size={32} />

                    <h2>No business selected</h2>

                    <p>
                        Select a business workspace to configure
                        its WhatsApp Business connection.
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="whatsapp-page">

            <div className="whatsapp-page-header">
                <div>
                    <span className="whatsapp-eyebrow">
                        CONFIGURATION
                    </span>

                    <h1>WhatsApp Accounts</h1>

                    <p>
                        Connect your WhatsApp Business account
                        to manage customer conversations from Mkononi AI.
                    </p>
                </div>

                <button
                    type="button"
                    className="whatsapp-refresh-button"
                    onClick={loadAccount}
                    disabled={loading}
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="whatsapp-alert error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                </div>
            )}

            {success && (
                <div className="whatsapp-alert success">
                    <CheckCircle2 size={18} />
                    <span>{success}</span>
                </div>
            )}

            <section className="whatsapp-intro-card">
                <div className="whatsapp-intro-icon">
                    <MessageCircle size={29} />
                </div>

                <div>
                    <h2>WhatsApp Business Platform</h2>

                    <p>
                        Connect using Meta WhatsApp Cloud API credentials.
                        Your access token is encrypted before it is stored.
                    </p>
                </div>
            </section>

            {loading ? (
                <div className="whatsapp-loading">
                    <LoaderCircle size={22} className="whatsapp-spinner" />
                    Loading WhatsApp account...
                </div>
            ) : account ? (
                <section className="whatsapp-account-card">

                    <div className="whatsapp-account-heading">
                        <div className="whatsapp-account-title">
                            <div className="whatsapp-phone-icon">
                                <Phone size={21} />
                            </div>

                            <div>
                                <h2>Connected account</h2>

                                <p>
                                    {account.phone_number}
                                </p>
                            </div>
                        </div>

                        <span
                            className={`whatsapp-status ${account.status}`}
                        >
                            <span />
                            {account.status}
                        </span>
                    </div>

                    <div className="whatsapp-account-details">

                        <div className="whatsapp-detail">
                            <span>Phone number</span>
                            <strong>{account.phone_number}</strong>
                        </div>

                        <div className="whatsapp-detail">
                            <span>Phone number ID</span>
                            <strong>{account.phone_number_id}</strong>
                        </div>

                        <div className="whatsapp-detail">
                            <span>Business account ID</span>
                            <strong>
                                {account.whatsapp_business_account_id}
                            </strong>
                        </div>

                        <div className="whatsapp-detail">
                            <span>Token expiry</span>
                            <strong>
                                {formatDate(account.token_expires_at)}
                            </strong>
                        </div>

                        <div className="whatsapp-detail">
                            <span>Webhook verification</span>

                            <strong className="whatsapp-verification">
                                {account.webhook_verified ? (
                                    <>
                                        <CheckCircle2 size={15} />
                                        Verified
                                    </>
                                ) : (
                                    <>
                                        <Clock size={15} />
                                        Not verified
                                    </>
                                )}
                            </strong>
                        </div>

                        <div className="whatsapp-detail">
                            <span>Connected on</span>
                            <strong>
                                {formatDate(account.created_at)}
                            </strong>
                        </div>

                    </div>

                    <div className="whatsapp-account-actions">

                        <button
                            type="button"
                            className="whatsapp-primary-button"
                            onClick={openConnectionForm}
                        >
                            Update credentials
                        </button>

                        {account.status === "connected" && (
                            <button
                                type="button"
                                className="whatsapp-secondary-button"
                                onClick={handleDisconnect}
                                disabled={disconnecting}
                            >
                                <Unplug size={16} />
                                {disconnecting
                                    ? "Disconnecting..."
                                    : "Disconnect"}
                            </button>
                        )}

                        <button
                            type="button"
                            className="whatsapp-danger-button"
                            onClick={handleDelete}
                            disabled={deleting}
                        >
                            <Trash2 size={16} />
                            {deleting ? "Removing..." : "Remove account"}
                        </button>

                    </div>

                </section>
            ) : (
                <section className="whatsapp-no-account">

                    <div className="whatsapp-no-account-icon">
                        <MessageCircle size={34} />
                    </div>

                    <h2>No WhatsApp account connected</h2>

                    <p>
                        Connect your Meta WhatsApp Business account
                        to start managing WhatsApp customer conversations.
                    </p>

                    <button
                        type="button"
                        className="whatsapp-primary-button"
                        onClick={openConnectionForm}
                    >
                        Connect WhatsApp account
                    </button>

                </section>
            )}

            {showForm && (
                <div className="whatsapp-modal-overlay">

                    <div className="whatsapp-modal">

                        <div className="whatsapp-modal-header">
                            <div>
                                <span className="whatsapp-eyebrow">
                                    META CLOUD API
                                </span>

                                <h2>
                                    {account
                                        ? "Update WhatsApp account"
                                        : "Connect WhatsApp account"}
                                </h2>

                                <p>
                                    Enter your WhatsApp Business API details.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="whatsapp-modal-close"
                                onClick={() => setShowForm(false)}
                                aria-label="Close form"
                            >
                                ×
                            </button>
                        </div>

                        <form
                            className="whatsapp-form"
                            onSubmit={handleSubmit}
                        >

                            <label>
                                Phone number

                                <input
                                    name="phone_number"
                                    type="tel"
                                    placeholder="+254712345678"
                                    value={form.phone_number}
                                    onChange={handleChange}
                                    required
                                />
                            </label>

                            <label>
                                Phone number ID

                                <input
                                    name="phone_number_id"
                                    type="text"
                                    placeholder="Meta phone number ID"
                                    value={form.phone_number_id}
                                    onChange={handleChange}
                                    required
                                />
                            </label>

                            <label>
                                WhatsApp Business Account ID

                                <input
                                    name="whatsapp_business_account_id"
                                    type="text"
                                    placeholder="Meta business account ID"
                                    value={form.whatsapp_business_account_id}
                                    onChange={handleChange}
                                    required
                                />
                            </label>

                            <label>
                                {account
                                    ? "New access token (optional)"
                                    : "Access token"}

                                <div className="whatsapp-token-input">
                                    <input
                                        name="access_token"
                                        type={showToken ? "text" : "password"}
                                        placeholder={
                                            account
                                                ? "Leave blank to keep existing token"
                                                : "Paste your Meta access token"
                                        }
                                        value={form.access_token}
                                        onChange={handleChange}
                                        required={!account}
                                        autoComplete="new-password"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setShowToken(!showToken)}
                                        aria-label={
                                            showToken
                                                ? "Hide access token"
                                                : "Show access token"
                                        }
                                    >
                                        {showToken
                                            ? <EyeOff size={18} />
                                            : <Eye size={18} />}
                                    </button>
                                </div>
                            </label>

                            <label>
                                Token expiry date (optional)

                                <input
                                    name="token_expires_at"
                                    type="date"
                                    value={form.token_expires_at}
                                    onChange={handleChange}
                                />
                            </label>

                            <div className="whatsapp-security-note">
                                <ShieldCheck size={18} />

                                <p>
                                    Your access token is sent securely
                                    to your backend and encrypted before
                                    database storage. Never share it with
                                    anyone.
                                </p>
                            </div>

                            <div className="whatsapp-form-actions">

                                <button
                                    type="button"
                                    className="whatsapp-secondary-button"
                                    onClick={() => setShowForm(false)}
                                    disabled={saving}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="whatsapp-primary-button"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Verifying with Meta..."
                                        : account
                                            ? "Save changes"
                                            : "Verify and connect"}
                                </button>

                            </div>

                        </form>

                    </div>

                </div>
            )}

        </div>
    );
}

export default WhatsAppAccounts;
