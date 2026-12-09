
import { useEffect, useState } from "react";

import {
    BrowserRouter,
    Navigate,
    Outlet,
    Route,
    Routes,
    useLocation,
    useNavigate
} from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Conversations from "./pages/Conversations";
import Customers from "./pages/Customers";
import WhatsAppAccounts from "./pages/WhatsAppAccounts";

import { getDashboardOverview } from "./services/dashboardService";

import {
    Activity,
    Bell,
    BookOpen,
    ChevronDown,
    ChevronRight,
    CircleHelp,
    LayoutDashboard,
    LogOut,
    Menu,
    MessageCircle,
    MessageSquare,
    Search,
    Settings,
    ShieldCheck,
    Users,
    X,
    Zap,
    Smartphone
} from "lucide-react";

import "./App.css";

import { useAuth } from "./context/AuthContext";
import { useBusiness } from "./context/BusinessContext";

// SIDEBAR NAVIGATION
const navigation = [
    {
        section: "WORKSPACE",
        items: [
            { label: "Overview", icon: LayoutDashboard },
            { label: "Conversations", icon: MessageSquare },
            { label: "Customers", icon: Users }
        ]
    },
    {
        section: "MANAGEMENT",
        items: [
            { label: "WhatsApp Accounts", icon: Smartphone },
            { label: "Knowledge base", icon: BookOpen },
            { label: "Team members", icon: Users },
            { label: "Activity logs", icon: Activity }
        ]
    },
    {
        section: "CONFIGURATION",
        items: [
            { label: "AI settings", icon: Zap },
            { label: "Business settings", icon: Settings }
        ]
    }
];

// INITIALS
function getInitials(name = "") {
    return name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("") || "U";
}

// FORMAT ROLE
function formatRole(role = "") {
    return role
        .replace(/_/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// FORMAT DATE
function formatDate(dateValue) {
    if (!dateValue) return "";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString("en-KE", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

// SIDEBAR
function Sidebar({
    activePage,
    setActivePage,
    mobileOpen,
    setMobileOpen,
    user,
    logout,
    businesses,
    selectedBusiness,
    selectBusiness,
    loadingBusinesses
}) {
    const [businessMenuOpen, setBusinessMenuOpen] = useState(false);

    return (
        <>
            {mobileOpen && (
                <div
                    className="sidebar-overlay"
                    onClick={() => setMobileOpen(false)}
                />
            )}

            <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>

                {/* BRAND */}
                <div className="brand">
                    <div className="brand-icon">
                        <MessageCircle size={23} strokeWidth={2.3} />
                    </div>

                    <div className="brand-text">
                        <span className="brand-name">mkononi</span>

                        <span className="brand-subtitle">
                            AI BUSINESS ASSISTANT
                        </span>
                    </div>

                    <button
                        className="mobile-close"
                        onClick={() => setMobileOpen(false)}
                        aria-label="Close menu"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* BUSINESS SELECTOR */}
                <div className="business-selector-wrapper">

                    <button
                        type="button"
                        className="business-switcher"
                        onClick={() => setBusinessMenuOpen(!businessMenuOpen)}
                    >
                        <div className="business-avatar">
                            {selectedBusiness
                                ? getInitials(selectedBusiness.business_name)
                                : "M"}
                        </div>

                        <div className="business-details">
                            <span className="business-name">
                                {loadingBusinesses
                                    ? "Loading businesses..."
                                    : selectedBusiness?.business_name ||
                                      "No business selected"}
                            </span>

                            <span className="business-plan">
                                {selectedBusiness
                                    ? formatRole(selectedBusiness.role || "")
                                    : "Business workspace"}
                            </span>
                        </div>

                        <ChevronDown
                            size={16}
                            className="business-chevron"
                        />
                    </button>

                    {businessMenuOpen && (
                        <div className="business-dropdown">

                            <p className="business-dropdown-title">
                                YOUR BUSINESSES
                            </p>

                            {loadingBusinesses ? (
                                <p className="business-dropdown-empty">
                                    Loading your businesses...
                                </p>
                            ) : businesses.length > 0 ? (
                                businesses.map((business) => (
                                    <button
                                        key={business.business_id}
                                        type="button"
                                        className={`business-dropdown-item ${
                                            String(selectedBusiness?.business_id) ===
                                            String(business.business_id)
                                                ? "selected"
                                                : ""
                                        }`}
                                        onClick={() => {
                                            selectBusiness(business.business_id);
                                            setBusinessMenuOpen(false);
                                        }}
                                    >
                                        <div className="business-dropdown-avatar">
                                            {getInitials(business.business_name)}
                                        </div>

                                        <div className="business-dropdown-details">
                                            <strong>
                                                {business.business_name}
                                            </strong>

                                            <span>
                                                {formatRole(business.role || "")}
                                            </span>
                                        </div>

                                        {String(selectedBusiness?.business_id) ===
                                            String(business.business_id) && (
                                                <ShieldCheck size={17} />
                                            )}
                                    </button>
                                ))
                            ) : (
                                <p className="business-dropdown-empty">
                                    You don't belong to any active business yet.
                                </p>
                            )}

                        </div>
                    )}
                </div>

                {/* NAVIGATION */}
                <nav className="sidebar-navigation">
                    {navigation.map((group) => (
                        <div className="nav-group" key={group.section}>

                            <p className="nav-section-title">
                                {group.section}
                            </p>

                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const isActive = activePage === item.label;

                                return (
                                    <button
                                        key={item.label}
                                        className={`nav-link ${
                                            isActive ? "active" : ""
                                        }`}
                                        onClick={() => {
                                            setActivePage(item.label);
                                            setMobileOpen(false);
                                        }}
                                    >
                                        <Icon size={18} strokeWidth={1.9} />
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}

                        </div>
                    ))}
                </nav>

                {/* SIDEBAR BOTTOM */}
                <div className="sidebar-bottom">

                    <div className="help-card">
                        <div className="help-icon">
                            <CircleHelp size={19} />
                        </div>

                        <div>
                            <p>Need some help?</p>
                            <span>Visit our help centre</span>
                        </div>

                        <ChevronRight size={16} />
                    </div>

                    {/* AUTHENTICATED USER */}
                    <div className="sidebar-user">

                        <div className="user-avatar">
                            {getInitials(user?.full_name)}
                        </div>

                        <div className="user-info">
                            <span className="user-name">
                                {user?.full_name || "Account"}
                            </span>

                            <span className="user-email">
                                {user?.email || "Manage your account"}
                            </span>
                        </div>

                        <button
                            className="logout-button"
                            title="Sign out"
                            onClick={logout}
                        >
                            <LogOut size={17} />
                        </button>

                    </div>
                </div>

            </aside>
        </>
    );
}

// TOPBAR
function Topbar({
    activePage,
    mobileOpen,
    setMobileOpen,
    notificationOpen,
    setNotificationOpen,
    user
}) {
    return (
        <header className="topbar">

            <div className="topbar-left">

                <button
                    className="mobile-menu-button"
                    onClick={() => setMobileOpen(!mobileOpen)}
                    aria-label="Open menu"
                >
                    <Menu size={21} />
                </button>

                <div className="breadcrumb">
                    <span>Workspace</span>
                    <ChevronRight size={15} />
                    <strong>{activePage}</strong>
                </div>

            </div>

            <div className="topbar-actions">

                <div className="search-box">
                    <Search size={17} />

                    <input
                        type="text"
                        placeholder="Search anything..."
                    />

                    <span className="search-shortcut">⌘ K</span>
                </div>

                {/* NOTIFICATIONS */}
                <div className="notification-wrapper">

                    <button
                        className={`icon-button ${
                            notificationOpen ? "selected" : ""
                        }`}
                        onClick={() => setNotificationOpen(!notificationOpen)}
                        aria-label="Notifications"
                    >
                        <Bell size={19} />
                    </button>

                    {notificationOpen && (
                        <div className="notification-panel">

                            <div className="notification-heading">
                                <div>
                                    <h3>Notifications</h3>
                                    <p>Your latest updates</p>
                                </div>

                                <span className="notification-count">
                                    0 unread
                                </span>
                            </div>

                            <div className="notification-empty">
                                <div className="empty-notification-icon">
                                    <Bell size={22} />
                                </div>

                                <strong>You're all caught up</strong>

                                <p>
                                    New notifications will appear here.
                                </p>
                            </div>

                            <div className="notification-footer">
                                Notifications are updated from your workspace.
                            </div>

                        </div>
                    )}

                </div>

                <div className="topbar-divider" />

                <div className="topbar-profile">
                    <div className="user-avatar small">
                        {getInitials(user?.full_name)}
                    </div>

                    <span className="topbar-user-name">
                        {user?.full_name || "Account"}
                    </span>
                </div>

            </div>

        </header>
    );
}

// DASHBOARD
function Dashboard({ user, selectedBusiness }) {
    const navigate = useNavigate();

    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryCount, setRetryCount] = useState(0);

    const businessId = selectedBusiness?.business_id;

    // LOAD DASHBOARD DATA
    useEffect(() => {
        let active = true;

        async function loadDashboard() {
            if (!businessId) {
                setDashboardData(null);
                setLoading(false);
                setError("");
                return;
            }

            setLoading(true);
            setError("");

            try {
                const data = await getDashboardOverview(businessId);

                if (active) {
                    setDashboardData(data);
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                        err.message ||
                        "Unable to load dashboard information."
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        loadDashboard();

        return () => {
            active = false;
        };
    }, [businessId, retryCount]);

    const statistics = dashboardData?.statistics;

    const conversations = statistics?.conversations;
    const customers = statistics?.customers;
    const messages = statistics?.messages;
    const aiSettings = statistics?.ai;

    const recentConversations =
        dashboardData?.recent_conversations || [];

    // GREETING
    const firstName = user?.full_name
        ? user.full_name.trim().split(/\s+/)[0]
        : "there";

    const currentHour = new Date().getHours();

    const greeting =
        currentHour < 12
            ? "Good morning"
            : currentHour < 17
                ? "Good afternoon"
                : "Good evening";

    // AI STATUS
    const aiEnabled =
        aiSettings?.is_enabled === 1 ||
        aiSettings?.is_enabled === true ||
        aiSettings?.is_enabled === "1";

    // METRICS
    const metrics = [
        {
            label: "Total conversations",
            value: conversations?.total,
            description: "All recorded conversations",
            icon: MessageSquare
        },
        {
            label: "Active customers",
            value: customers?.active,
            description: "Customers currently active",
            icon: Users
        },
        {
            label: "AI messages",
            value: messages?.ai,
            description: "Messages generated by AI",
            icon: Zap
        },
        {
            label: "Pending conversations",
            value: conversations?.pending,
            description: "Awaiting attention",
            icon: Activity
        }
    ];

    if (!businessId) {
        return (
            <div className="dashboard-content">

                <div className="dashboard-header">
                    <div>
                        <div className="dashboard-eyebrow">
                            BUSINESS OVERVIEW
                        </div>

                        <h1>{greeting}, {firstName}</h1>

                        <p className="dashboard-subtitle">
                            Select a business workspace to get started.
                        </p>
                    </div>
                </div>

                <div className="dashboard-panel">
                    <div className="dashboard-empty-state">
                        <div className="dashboard-empty-icon">
                            <MessageSquare size={26} />
                        </div>

                        <h3>Select a business workspace</h3>

                        <p>
                            Select or create a business to view its
                            conversations, customers and AI activity.
                        </p>
                    </div>
                </div>

            </div>
        );
    }

    return (
        <div className="dashboard-content">

            {/* PAGE HEADER */}
            <div className="dashboard-header">

                <div>
                    <div className="dashboard-eyebrow">
                        BUSINESS OVERVIEW
                    </div>

                    <h1>{greeting}, {firstName}</h1>

                    <p className="dashboard-subtitle">
                        Here's what's happening in your workspace today.
                    </p>
                </div>

                <div className="dashboard-workspace-status">
                    <span className="dashboard-status-dot"></span>

                    {selectedBusiness?.business_name || "Business workspace"}
                </div>

            </div>

            {/* WELCOME BANNER */}
            <section className="dashboard-welcome">

                <div className="dashboard-welcome-content">

                    <span className="dashboard-welcome-label">
                        MKONONI AI WORKSPACE
                    </span>

                    <h2>
                        Manage customer conversations with confidence.
                    </h2>

                    <p>
                        Keep track of customer interactions and let
                        your AI assistant help your business respond
                        faster.
                    </p>

                    <button
                        className="dashboard-primary-button"
                        onClick={() => navigate("/conversations")}
                    >
                        View conversations
                        <ChevronRight size={17} />
                    </button>

                </div>

                <div className="dashboard-welcome-decoration">
                    <MessageCircle size={76} />
                </div>

            </section>

            {/* ERROR MESSAGE */}
            {error && (
                <div className="dashboard-message">
                    <strong>Dashboard could not load.</strong>

                    <p>{error}</p>

                    <button
                        className="dashboard-text-button"
                        onClick={() => setRetryCount((count) => count + 1)}
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* BUSINESS STATISTICS */}
            <section>

                <div className="dashboard-section-heading">

                    <div>
                        <h2>Business overview</h2>

                        <p>
                            A summary of your business activity.
                        </p>
                    </div>

                    <span className="dashboard-data-label">
                        LIVE BUSINESS DATA
                    </span>

                </div>

                <div className="dashboard-stats-grid">

                    {metrics.map((metric) => {
                        const Icon = metric.icon;

                        return (
                            <div
                                className="dashboard-stat-card"
                                key={metric.label}
                            >

                                <div className="dashboard-stat-top">
                                    <div className="dashboard-stat-icon">
                                        <Icon size={20} />
                                    </div>

                                    <span className="dashboard-stat-period">
                                        Overview
                                    </span>
                                </div>

                                <div className="dashboard-stat-label">
                                    {metric.label}
                                </div>

                                <div className="dashboard-stat-value">
                                    {loading
                                        ? "—"
                                        : error
                                            ? "—"
                                            : Number(metric.value || 0).toLocaleString("en-KE")}
                                </div>

                                <div className="dashboard-stat-description">
                                    {metric.description}
                                </div>

                            </div>
                        );
                    })}

                </div>

            </section>

            {/* LOWER DASHBOARD */}
            <div className="dashboard-main-grid">

                {/* RECENT CONVERSATIONS */}
                <section className="dashboard-panel">

                    <div className="dashboard-panel-header">

                        <div>
                            <h2>Recent conversations</h2>

                            <p>
                                The latest customer interactions.
                            </p>
                        </div>

                        <button
                            className="dashboard-text-button"
                            onClick={() => navigate("/conversations")}
                        >
                            View all
                            <ChevronRight size={16} />
                        </button>

                    </div>

                    {loading ? (
                        <div className="dashboard-empty-state">
                            <p>Loading conversations...</p>
                        </div>
                    ) : error ? (
                        <div className="dashboard-empty-state">
                            <p>Conversation data is unavailable.</p>
                        </div>
                    ) : recentConversations.length === 0 ? (
                        <div className="dashboard-empty-state">

                            <div className="dashboard-empty-icon">
                                <MessageSquare size={24} />
                            </div>

                            <h3>No conversations yet</h3>

                            <p>
                                Customer conversations will appear here
                                when they start interacting with your business.
                            </p>

                            <button
                                className="dashboard-text-button"
                                onClick={() => navigate("/conversations")}
                            >
                                Open conversations
                                <ChevronRight size={16} />
                            </button>

                        </div>
                    ) : (
                        <div className="dashboard-conversation-list">

                            {recentConversations.map((conversation) => {
                                const customerName =
                                    conversation.customer_name ||
                                    conversation.customer_phone ||
                                    "Unknown customer";

                                const status =
                                    conversation.status || "open";

                                return (
                                    <div
                                        className="dashboard-conversation-item"
                                        key={conversation.conversation_id}
                                    >

                                        <div className="dashboard-customer-avatar">
                                            {getInitials(customerName)}
                                        </div>

                                        <div className="dashboard-conversation-details">

                                            <strong>{customerName}</strong>

                                            <p>
                                                {conversation.last_message ||
                                                    "No message yet"}
                                            </p>

                                            <div className="dashboard-conversation-meta">

                                                <span>
                                                    {conversation.channel || "other"}
                                                </span>

                                                <span className="dashboard-conversation-date">
                                                    {formatDate(
                                                        conversation.last_message_at ||
                                                        conversation.created_at
                                                    )}
                                                </span>

                                            </div>

                                        </div>

                                        <span
                                            className={`dashboard-conversation-status ${status}`}
                                        >
                                            {status}
                                        </span>

                                    </div>
                                );
                            })}

                        </div>
                    )}

                </section>

                {/* RIGHT DASHBOARD COLUMN */}
                <div className="dashboard-side-column">

                    {/* AI ASSISTANT */}
                    <section className="dashboard-panel dashboard-ai-panel">

                        <div className="dashboard-ai-heading">

                            <div className="dashboard-ai-icon">
                                <Zap size={21} />
                            </div>

                            <div>
                                <h2>AI assistant</h2>

                                <p>
                                    {aiSettings?.assistant_name ||
                                        "Your business assistant"}
                                </p>
                            </div>

                        </div>

                        <div className="dashboard-ai-status">

                            <span
                                className="dashboard-status-dot"
                                style={{
                                    background: loading
                                        ? "#94A3B8"
                                        : aiEnabled
                                            ? "#168C83"
                                            : "#94A3B8"
                                }}
                            />

                            {loading
                                ? "Checking assistant status..."
                                : error
                                    ? "Status unavailable"
                                    : aiSettings
                                        ? aiEnabled
                                            ? "Assistant is enabled"
                                            : "Assistant is disabled"
                                        : "AI settings not configured"}

                        </div>

                        <p className="dashboard-subtitle">
                            Manage your assistant's behaviour,
                            responses and handover settings.
                        </p>

                        <button
                            className="dashboard-text-button"
                            onClick={() => navigate("/ai-settings")}
                        >
                            Configure assistant
                            <ChevronRight size={16} />
                        </button>

                    </section>

                    {/* GETTING STARTED */}
                    <section className="dashboard-panel">

                        <div className="dashboard-panel-header">
                            <div>
                                <h2>Getting started</h2>

                                <p>
                                    Manage your workspace.
                                </p>
                            </div>
                        </div>

                        <div className="dashboard-setup-list">

                            <button
                                className="dashboard-setup-item"
                                onClick={() => navigate("/knowledge-base")}
                            >
                                <div className="dashboard-setup-icon">
                                    <BookOpen size={19} />
                                </div>

                                <div className="dashboard-setup-details">
                                    <strong>Knowledge base</strong>
                                    <span>Add business information</span>
                                </div>

                                <ChevronRight size={17} />
                            </button>

                            <button
                                className="dashboard-setup-item"
                                onClick={() => navigate("/team-members")}
                            >
                                <div className="dashboard-setup-icon">
                                    <Users size={19} />
                                </div>

                                <div className="dashboard-setup-details">
                                    <strong>Team members</strong>
                                    <span>Manage your business team</span>
                                </div>

                                <ChevronRight size={17} />
                            </button>

                            <button
                                className="dashboard-setup-item"
                                onClick={() => navigate("/business-settings")}
                            >
                                <div className="dashboard-setup-icon">
                                    <ShieldCheck size={19} />
                                </div>

                                <div className="dashboard-setup-details">
                                    <strong>Business settings</strong>
                                    <span>Update business information</span>
                                </div>

                                <ChevronRight size={17} />
                            </button>

                        </div>

                    </section>

                </div>

            </div>

            {/* FOOTER */}
            <footer className="dashboard-footer">
                <span>Mkononi AI · Business workspace</span>

                <span>
                    {selectedBusiness?.business_name || "Workspace"}
                </span>
            </footer>

        </div>
    );
}

// PLACEHOLDER PAGES
function PlaceholderPage({ page }) {
    return (
        <div className="dashboard-content">

            <div className="page-heading">

                <div>
                    <p className="page-eyebrow">WORKSPACE</p>

                    <h1>{page}</h1>

                    <p className="page-description">
                        Manage your {page.toLowerCase()} in Mkononi AI.
                    </p>
                </div>

            </div>

            <div className="panel placeholder-panel">

                <div className="empty-state">

                    <div className="empty-state-icon">
                        <Settings size={24} />
                    </div>

                    <h3>{page} is coming next</h3>

                    <p>
                        This section will be connected to your existing
                        backend APIs as we build the application.
                    </p>

                </div>

            </div>

        </div>
    );
}

// APPLICATION ROUTES
const pageRoutes = {
    "Overview": "/",
    "Conversations": "/conversations",
    "Customers": "/customers",
    "WhatsApp Accounts": "/whatsapp-accounts",
    "Knowledge base": "/knowledge-base",
    "Team members": "/team-members",
    "Activity logs": "/activity-logs",
    "AI settings": "/ai-settings",
    "Business settings": "/business-settings"
};

// PROTECTED APPLICATION LAYOUT
function ProtectedLayout() {
    const location = useLocation();
    const navigate = useNavigate();

    const { user, logout, loading } = useAuth();

    const {
        businesses,
        selectedBusiness,
        selectBusiness,
        loadingBusinesses
    } = useBusiness();

    const [mobileOpen, setMobileOpen] = useState(false);
    const [notificationOpen, setNotificationOpen] = useState(false);

    const activePage =
        Object.entries(pageRoutes).find(
            ([, path]) => path === location.pathname
        )?.[0] || "Overview";

    if (loading) {
        return (
            <div className="auth-page">
                <p>Checking your account...</p>
            </div>
        );
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    const handlePageChange = (page) => {
        navigate(pageRoutes[page] || "/");
    };

    return (
        <div className="app-shell">

            <Sidebar
                activePage={activePage}
                setActivePage={handlePageChange}
                mobileOpen={mobileOpen}
                setMobileOpen={setMobileOpen}
                user={user}
                logout={logout}
                businesses={businesses}
                selectedBusiness={selectedBusiness}
                selectBusiness={selectBusiness}
                loadingBusinesses={loadingBusinesses}
            />

            <main className="main-area">

                <Topbar
                    activePage={activePage}
                    mobileOpen={mobileOpen}
                    setMobileOpen={setMobileOpen}
                    notificationOpen={notificationOpen}
                    setNotificationOpen={setNotificationOpen}
                    user={user}
                />

                <Outlet />

            </main>

        </div>
    );
}

// PUBLIC ROUTES
function PublicOnly({ children }) {
    const { user, loading } = useAuth();

    if (loading) {
        return (
            <div className="auth-page">
                <p>Checking your account...</p>
            </div>
        );
    }

    if (user) {
        return <Navigate to="/" replace />;
    }

    return children;
}

// ROUTE CONFIGURATION
function AppRouter() {
    const { user, loading } = useAuth();

    const { selectedBusiness } = useBusiness();

    if (loading) {
        return (
            <div className="auth-page">
                <p>Loading Mkononi AI...</p>
            </div>
        );
    }

    return (
        <Routes>

            {/* PUBLIC ROUTES */}
            <Route
                path="/login"
                element={
                    <PublicOnly>
                        <Login />
                    </PublicOnly>
                }
            />

            <Route
                path="/register"
                element={
                    <PublicOnly>
                        <Register />
                    </PublicOnly>
                }
            />

            {/* PROTECTED ROUTES */}
            <Route element={<ProtectedLayout />}>

                <Route
                    path="/"
                    element={
                        <Dashboard
                            user={user}
                            selectedBusiness={selectedBusiness}
                        />
                    }
                />

                <Route
                    path="/conversations"
                    element={<Conversations />}
                />

                <Route
                    path="/customers"
                    element={<Customers />}
                />

                <Route
                    path="/whatsapp-accounts"
                    element={<WhatsAppAccounts />}
                />

                <Route
                    path="/knowledge-base"
                    element={<PlaceholderPage page="Knowledge base" />}
                />

                <Route
                    path="/team-members"
                    element={<PlaceholderPage page="Team members" />}
                />

                <Route
                    path="/activity-logs"
                    element={<PlaceholderPage page="Activity logs" />}
                />

                <Route
                    path="/ai-settings"
                    element={<PlaceholderPage page="AI settings" />}
                />

                <Route
                    path="/business-settings"
                    element={<PlaceholderPage page="Business settings" />}
                />

            </Route>

            {/* UNKNOWN ROUTES */}
            <Route
                path="*"
                element={
                    <Navigate to={user ? "/" : "/login"} replace />
                }
            />

        </Routes>
    );
}

// MAIN APPLICATION
function App() {
    return (
        <BrowserRouter>
            <AppRouter />
        </BrowserRouter>
    );
}

export default App;
