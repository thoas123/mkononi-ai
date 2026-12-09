
import { useEffect, useMemo, useState } from "react";

import {
    Search,
    MessageSquare,
    Send,
    UserRound,
    RefreshCw,
    Phone,
    ChevronDown,
    MessageCircle,
    Plus,
    X
} from "lucide-react";

import { useBusiness } from "../context/BusinessContext";

import {
    getConversations,
    getConversationMessages,
    sendConversationMessage,
    updateConversationStatus,
    getCustomers,
    getBusinessMembers,
    assignConversation,
    createConversation
} from "../services/conversationService";

import "./Conversations.css";

// FORMAT DATE
function formatDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString("en-KE", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}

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

// NORMALIZE STATUS
function formatStatus(status = "") {
    return status.charAt(0).toUpperCase() + status.slice(1);
}

// CONVERSATIONS PAGE
function Conversations() {
    const { selectedBusiness } = useBusiness();

    const businessId = selectedBusiness?.business_id;
    const role = selectedBusiness?.role || "";

    const canChangeStatus = [
        "owner",
        "manager",
        "support_agent"
    ].includes(role);

    const canAssign = [
        "owner",
        "manager"
    ].includes(role);

    // STATE
    const [conversations, setConversations] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [members, setMembers] = useState([]);

    const [selectedConversation, setSelectedConversation] =
        useState(null);

    const [messages, setMessages] = useState([]);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [messageText, setMessageText] = useState("");

    const [loading, setLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [updating, setUpdating] = useState(false);

    const [error, setError] = useState("");
    const [messageError, setMessageError] = useState("");
    const [success, setSuccess] = useState("");

    // NEW CONVERSATION STATE
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [newCustomerId, setNewCustomerId] = useState("");
    const [newChannel, setNewChannel] = useState("web");
    const [creatingConversation, setCreatingConversation] =
        useState(false);

    // CUSTOMER LOOKUP
    const customerMap = useMemo(() => {
        const map = {};

        customers.forEach((customer) => {
            map[String(customer.customer_id)] = customer;
        });

        return map;
    }, [customers]);

    // LOAD CONVERSATIONS AND CUSTOMERS
    async function loadInbox() {
        if (!businessId) {
            setConversations([]);
            setCustomers([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");

        try {
            const [conversationData, customerData] = await Promise.all([
                getConversations(businessId),
                getCustomers(businessId)
            ]);

            setConversations(
                Array.isArray(conversationData)
                    ? conversationData
                    : []
            );

            setCustomers(
                Array.isArray(customerData)
                    ? customerData
                    : []
            );

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to load conversations."
            );
        } finally {
            setLoading(false);
        }
    }

    // CREATE NEW CONVERSATION
    async function handleCreateConversation(event) {
        event.preventDefault();

        if (!businessId || !newCustomerId || creatingConversation) {
            return;
        }

        setCreatingConversation(true);
        setError("");
        setSuccess("");

        try {
            const created = await createConversation(businessId, {
                customer_id: Number(newCustomerId),
                channel: newChannel
            });

            await loadInbox();

            if (created) {
                setSelectedConversation(created);
            }

            setShowCreateForm(false);
            setNewCustomerId("");
            setNewChannel("web");

            setSuccess("Conversation created successfully.");

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to create conversation."
            );
        } finally {
            setCreatingConversation(false);
        }
    }

    // LOAD TEAM MEMBERS
    async function loadMembers() {
        if (!businessId || !canAssign) return;

        try {
            const data = await getBusinessMembers(businessId);

            setMembers(Array.isArray(data) ? data : []);

        } catch (err) {
            console.error("Unable to load team members:", err);
        }
    }

    // INITIAL LOAD
    useEffect(() => {
        loadInbox();
    }, [businessId]);

    useEffect(() => {
        loadMembers();
    }, [businessId, canAssign]);

    // LOAD SELECTED CONVERSATION MESSAGES
    useEffect(() => {
        let active = true;

        async function loadMessages() {
            if (!businessId || !selectedConversation) {
                setMessages([]);
                return;
            }

            setMessagesLoading(true);
            setMessageError("");

            try {
                const data = await getConversationMessages(
                    businessId,
                    selectedConversation.conversation_id
                );

                if (active) {
                    setMessages(Array.isArray(data) ? data : []);
                }

            } catch (err) {
                if (active) {
                    setMessageError(
                        err.response?.data?.message ||
                        err.message ||
                        "Unable to load messages."
                    );
                }
            } finally {
                if (active) {
                    setMessagesLoading(false);
                }
            }
        }

        loadMessages();

        return () => {
            active = false;
        };
    }, [
        businessId,
        selectedConversation?.conversation_id
    ]);

    // FILTER CONVERSATIONS
    const filteredConversations = useMemo(() => {
        return conversations.filter((conversation) => {
            const customer =
                customerMap[String(conversation.customer_id)];

            const customerName =
                customer?.full_name ||
                customer?.phone ||
                "";

            const matchesSearch =
                customerName.toLowerCase().includes(search.toLowerCase()) ||
                String(customer?.phone || "").includes(search) ||
                String(conversation.conversation_id).includes(search);

            const matchesStatus =
                statusFilter === "all" ||
                conversation.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [
        conversations,
        customerMap,
        search,
        statusFilter
    ]);

    // SELECT CONVERSATION
    function selectConversation(conversation) {
        setSelectedConversation(conversation);
        setMessageText("");
        setSuccess("");
        setMessageError("");
    }

    // SEND MESSAGE
    async function handleSendMessage(event) {
        event.preventDefault();

        const content = messageText.trim();

        if (!content || !selectedConversation || sending) return;

        if (selectedConversation.status === "closed") {
            setMessageError(
                "This conversation is closed. Reopen it before replying."
            );
            return;
        }

        setSending(true);
        setMessageError("");
        setSuccess("");

        try {
            await sendConversationMessage(
                businessId,
                selectedConversation.conversation_id,
                content
            );

            setMessageText("");

            const updatedMessages = await getConversationMessages(
                businessId,
                selectedConversation.conversation_id
            );

            setMessages(
                Array.isArray(updatedMessages)
                    ? updatedMessages
                    : []
            );

            await loadInbox();

            setSuccess("Reply saved successfully.");

        } catch (err) {
            setMessageError(
                err.response?.data?.message ||
                err.message ||
                "Unable to save your reply."
            );
        } finally {
            setSending(false);
        }
    }

    // CHANGE STATUS
    async function handleStatusChange(status) {
        if (!selectedConversation || updating) return;

        setUpdating(true);
        setError("");
        setSuccess("");

        try {
            const updated = await updateConversationStatus(
                businessId,
                selectedConversation.conversation_id,
                status
            );

            setSelectedConversation((current) => ({
                ...current,
                ...(updated || {}),
                status
            }));

            await loadInbox();

            setSuccess("Conversation status updated.");

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to update conversation status."
            );
        } finally {
            setUpdating(false);
        }
    }

    // ASSIGN CONVERSATION
    async function handleAssignment(memberId) {
        if (!selectedConversation || updating) return;

        setUpdating(true);
        setError("");
        setSuccess("");

        try {
            await assignConversation(
                businessId,
                selectedConversation.conversation_id,
                memberId === "" ? null : memberId
            );

            const updated = await getConversations(businessId);

            setConversations(
                Array.isArray(updated) ? updated : []
            );

            const refreshed = updated.find(
                (item) =>
                    String(item.conversation_id) ===
                    String(selectedConversation.conversation_id)
            );

            if (refreshed) {
                setSelectedConversation(refreshed);
            }

            setSuccess("Conversation assignment updated.");

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to assign conversation."
            );
        } finally {
            setUpdating(false);
        }
    }

    // MEMBER IDENTIFIER
    function getMemberId(member) {
        return member.member_id ??
            member.business_member_id ??
            "";
    }

    // MEMBER NAME
    function getMemberName(member) {
        return member.full_name ||
            member.name ||
            member.email ||
            `Team member ${getMemberId(member)}`;
    }

    // NO BUSINESS
    if (!businessId) {
        return (
            <div className="conversations-page">
                <div className="conversation-empty-page">
                    <MessageSquare size={36} />

                    <h2>No business selected</h2>

                    <p>
                        Select a business workspace to manage
                        its customer conversations.
                    </p>
                </div>
            </div>
        );
    }

    // SELECTED CUSTOMER
    const selectedCustomer = selectedConversation
        ? customerMap[String(selectedConversation.customer_id)]
        : null;

    // ACTIVE CUSTOMERS
    const activeCustomers = customers.filter(
        (customer) => customer.status === "active"
    );

    return (
        <div className="conversations-page">

            {/* HEADER */}
            <div className="conversations-header">
                <div>
                    <p className="conversations-eyebrow">
                        CUSTOMER SUPPORT
                    </p>

                    <h1>Conversations</h1>

                    <p>
                        Manage customer interactions and team replies.
                    </p>
                </div>

                <button
                    type="button"
                    className="conversation-refresh-button"
                    onClick={loadInbox}
                    disabled={loading}
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {/* NOTICES */}
            {error && (
                <div className="conversation-alert error">
                    {error}
                </div>
            )}

            {success && (
                <div className="conversation-alert success">
                    {success}
                </div>
            )}

            {/* INBOX */}
            <div className="conversation-workspace">

                {/* LEFT: CONVERSATION LIST */}
                <section className="conversation-inbox">

                    <div className="conversation-inbox-header">
                        <div>
                            <h2>Inbox</h2>

                            <span>
                                {conversations.length} conversations
                            </span>
                        </div>

                        <button
                            type="button"
                            className="conversation-new-button"
                            onClick={() => {
                                setShowCreateForm((current) => !current);
                                setError("");
                                setSuccess("");
                            }}
                        >
                            {showCreateForm ? (
                                <>
                                    <X size={16} />
                                    Close
                                </>
                            ) : (
                                <>
                                    <Plus size={16} />
                                    New Conversation
                                </>
                            )}
                        </button>
                    </div>

                    {/* CREATE CONVERSATION FORM */}
                    {showCreateForm && (
                        <form
                            className="conversation-create-form"
                            onSubmit={handleCreateConversation}
                        >
                            <h3>Start a new conversation</h3>

                            <label htmlFor="new-conversation-customer">
                                Select customer
                            </label>

                            <select
                                id="new-conversation-customer"
                                value={newCustomerId}
                                onChange={(event) =>
                                    setNewCustomerId(event.target.value)
                                }
                                required
                            >
                                <option value="">
                                    Choose a customer
                                </option>

                                {activeCustomers.map((customer) => (
                                    <option
                                        key={customer.customer_id}
                                        value={customer.customer_id}
                                    >
                                        {customer.full_name || customer.phone}
                                        {customer.phone
                                            ? ` — ${customer.phone}`
                                            : ""}
                                    </option>
                                ))}
                            </select>

                            {activeCustomers.length === 0 && (
                                <p className="conversation-form-hint">
                                    No active customers found. Add an active
                                    customer from the Customers page first.
                                </p>
                            )}

                            <label htmlFor="new-conversation-channel">
                                Conversation channel
                            </label>

                            <select
                                id="new-conversation-channel"
                                value={newChannel}
                                onChange={(event) =>
                                    setNewChannel(event.target.value)
                                }
                            >
                                <option value="web">Web</option>
                                <option value="whatsapp">WhatsApp</option>
                                <option value="other">Other</option>
                            </select>

                            <div className="conversation-create-actions">
                                <button
                                    type="submit"
                                    disabled={
                                        !newCustomerId ||
                                        creatingConversation
                                    }
                                >
                                    {creatingConversation
                                        ? "Creating..."
                                        : "Create Conversation"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCreateForm(false);
                                        setNewCustomerId("");
                                        setNewChannel("web");
                                    }}
                                    disabled={creatingConversation}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}

                    {/* SEARCH */}
                    <div className="conversation-search">
                        <Search size={17} />

                        <input
                            type="text"
                            placeholder="Search customers..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    {/* FILTER */}
                    <div className="conversation-filter">
                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                        >
                            <option value="all">All conversations</option>
                            <option value="open">Open</option>
                            <option value="pending">Pending</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                        </select>

                        <ChevronDown size={15} />
                    </div>

                    {/* LIST */}
                    <div className="conversation-list">

                        {loading ? (
                            <div className="conversation-list-empty">
                                Loading conversations...
                            </div>
                        ) : filteredConversations.length === 0 ? (
                            <div className="conversation-list-empty">
                                <MessageCircle size={28} />

                                <strong>No conversations found</strong>

                                <p>
                                    Conversations will appear here
                                    when customers interact with your business.
                                </p>
                            </div>
                        ) : (
                            filteredConversations.map((conversation) => {
                                const customer =
                                    customerMap[
                                        String(conversation.customer_id)
                                    ];

                                const customerName =
                                    customer?.full_name ||
                                    customer?.phone ||
                                    "Unknown customer";

                                const isSelected =
                                    String(selectedConversation?.conversation_id) ===
                                    String(conversation.conversation_id);

                                return (
                                    <button
                                        type="button"
                                        key={conversation.conversation_id}
                                        className={`conversation-list-item ${
                                            isSelected ? "selected" : ""
                                        }`}
                                        onClick={() =>
                                            selectConversation(conversation)
                                        }
                                    >

                                        <div className="conversation-avatar">
                                            {getInitials(customerName)}
                                        </div>

                                        <div className="conversation-list-details">

                                            <div className="conversation-list-top">
                                                <strong>
                                                    {customerName}
                                                </strong>

                                                <span>
                                                    {formatDate(
                                                        conversation.last_message_at ||
                                                        conversation.created_at
                                                    )}
                                                </span>
                                            </div>

                                            <div className="conversation-list-bottom">
                                                <span>
                                                    {conversation.channel || "other"}
                                                </span>

                                                <span
                                                    className={`conversation-status ${conversation.status}`}
                                                >
                                                    {formatStatus(conversation.status)}
                                                </span>
                                            </div>

                                        </div>

                                    </button>
                                );
                            })
                        )}

                    </div>

                </section>

                {/* RIGHT: MESSAGE PANEL */}
                <section className="conversation-chat">

                    {!selectedConversation ? (
                        <div className="conversation-empty-chat">
                            <div className="conversation-empty-chat-icon">
                                <MessageSquare size={32} />
                            </div>

                            <h2>Select a conversation</h2>

                            <p>
                                Choose a customer conversation from the
                                inbox to view its messages and reply.
                            </p>
                        </div>
                    ) : (
                        <>

                            {/* CHAT HEADER */}
                            <div className="conversation-chat-header">

                                <div className="conversation-chat-customer">

                                    <div className="conversation-avatar large">
                                        {getInitials(
                                            selectedCustomer?.full_name ||
                                            selectedCustomer?.phone ||
                                            "Customer"
                                        )}
                                    </div>

                                    <div>
                                        <h2>
                                            {selectedCustomer?.full_name ||
                                                "Unknown customer"}
                                        </h2>

                                        <p>
                                            <Phone size={13} />

                                            {selectedCustomer?.phone ||
                                                "No phone number"}
                                        </p>
                                    </div>

                                </div>

                                <div className="conversation-chat-actions">

                                    {canChangeStatus && (
                                        <select
                                            value={selectedConversation.status}
                                            disabled={updating}
                                            onChange={(event) =>
                                                handleStatusChange(event.target.value)
                                            }
                                            aria-label="Conversation status"
                                        >
                                            <option value="open">Open</option>
                                            <option value="pending">Pending</option>
                                            <option value="resolved">Resolved</option>
                                            <option value="closed">Closed</option>
                                        </select>
                                    )}

                                </div>

                            </div>

                            {/* CONVERSATION DETAILS */}
                            <div className="conversation-details-bar">

                                <span>
                                    Channel: <strong>
                                        {selectedConversation.channel || "other"}
                                    </strong>
                                </span>

                                <span>
                                    Conversation #{selectedConversation.conversation_id}
                                </span>

                            </div>

                            {/* ASSIGNMENT */}
                            {canAssign && (
                                <div className="conversation-assignment">

                                    <UserRound size={16} />

                                    <label htmlFor="conversation-assignee">
                                        Assigned to
                                    </label>

                                    <select
                                        id="conversation-assignee"
                                        disabled={updating}
                                        value={
                                            selectedConversation.assigned_member_id || ""
                                        }
                                        onChange={(event) =>
                                            handleAssignment(event.target.value)
                                        }
                                    >
                                        <option value="">
                                            Unassigned
                                        </option>

                                        {members.map((member) => {
                                            const memberId = getMemberId(member);

                                            if (!memberId) return null;

                                            return (
                                                <option
                                                    key={memberId}
                                                    value={memberId}
                                                >
                                                    {getMemberName(member)}
                                                </option>
                                            );
                                        })}
                                    </select>

                                </div>
                            )}

                            {/* MESSAGES */}
                            <div className="conversation-messages">

                                {messagesLoading ? (
                                    <div className="conversation-messages-empty">
                                        Loading messages...
                                    </div>
                                ) : messageError ? (
                                    <div className="conversation-messages-empty error">
                                        {messageError}
                                    </div>
                                ) : messages.length === 0 ? (
                                    <div className="conversation-messages-empty">
                                        <MessageSquare size={28} />

                                        <p>
                                            No messages in this conversation yet.
                                        </p>
                                    </div>
                                ) : (
                                    messages.map((message) => {
                                        const isHuman =
                                            message.sender_type === "human";

                                        const isAI =
                                            message.sender_type === "ai";

                                        return (
                                            <div
                                                key={message.message_id}
                                                className={`message-row ${
                                                    isHuman ? "outgoing" : "incoming"
                                                }`}
                                            >

                                                <div className="message-bubble">

                                                    <span className="message-sender">
                                                        {isHuman
                                                            ? "Team member"
                                                            : isAI
                                                                ? "AI assistant"
                                                                : "Customer"}
                                                    </span>

                                                    <p>
                                                        {message.message_content ||
                                                            `[${message.message_type || "Message"}]`}
                                                    </p>

                                                    {message.media_url && (
                                                        <a
                                                            href={message.media_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        >
                                                            View attachment
                                                        </a>
                                                    )}

                                                    <div className="message-meta">
                                                        <span>
                                                            {formatDate(message.created_at)}
                                                        </span>

                                                        {isHuman && (
                                                            <span>
                                                                {message.delivery_status ||
                                                                    "pending"}
                                                            </span>
                                                        )}
                                                    </div>

                                                </div>

                                            </div>
                                        );
                                    })
                                )}

                            </div>

                            {/* REPLY COMPOSER */}
                            <div className="conversation-composer-area">

                                {selectedConversation.status === "closed" ? (
                                    <div className="conversation-closed-notice">
                                        This conversation is closed.
                                        Reopen it to send a reply.
                                    </div>
                                ) : (
                                    <form
                                        className="conversation-composer"
                                        onSubmit={handleSendMessage}
                                    >
                                        <textarea
                                            placeholder="Write a reply..."
                                            value={messageText}
                                            onChange={(event) =>
                                                setMessageText(event.target.value)
                                            }
                                            rows={2}
                                        />

                                        <button
                                            type="submit"
                                            disabled={
                                                sending ||
                                                !messageText.trim()
                                            }
                                        >
                                            <Send size={17} />

                                            {sending ? "Saving..." : "Send"}
                                        </button>
                                    </form>
                                )}

                                <p className="conversation-composer-note">
                                    Replies are saved to the conversation.
                                    WhatsApp delivery is not confirmed by this action.
                                </p>

                            </div>

                        </>
                    )}

                </section>

            </div>

        </div>
    );
}

export default Conversations;