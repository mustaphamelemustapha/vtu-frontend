import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "../services/api";
import { useToast } from "../context/toast.jsx";

const DEFAULT_PAGE_SIZE = 50;
const SERVICE_PROVIDER_OPTIONS = {
  data: ["mtn", "glo", "airtel", "9mobile"],
  airtime: ["mtn", "glo", "airtel", "9mobile"],
  cable: ["dstv", "gotv", "startimes"],
  electricity: ["ikeja", "eko", "abuja", "kano", "ibadan", "enugu", "portharcourt", "kaduna"],
  exam: ["waec", "neco", "jamb"],
};
const ANNOUNCEMENT_LEVEL_OPTIONS = ["info", "success", "warning", "critical"];

function toAnnouncementType(level) {
  const key = String(level || "").toLowerCase();
  if (key === "critical") return "error";
  if (key === "warning") return "warning";
  if (key === "success") return "success";
  return "info";
}

function formatDateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIsoOrNull(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function statusKey(value) {
  return String(value || "").toLowerCase();
}

function statusLabel(value) {
  const key = statusKey(value);
  if (key === "success") return "Success";
  if (key === "pending") return "Pending";
  if (key === "failed") return "Failed";
  if (key === "refunded") return "Refunded";
  if (key === "open") return "Open";
  if (key === "resolved") return "Resolved";
  if (key === "rejected") return "Rejected";
  return String(value || "—");
}

function typeLabel(value) {
  const key = String(value || "").toLowerCase();
  if (key === "wallet_fund") return "Wallet Fund";
  if (key === "data") return "Data";
  if (key === "airtime") return "Airtime";
  if (key === "cable") return "Cable";
  if (key === "electricity") return "Electricity";
  if (key === "exam") return "Exam";
  return String(value || "—");
}

function formatMoney(value) {
  const num = Number(value || 0);
  if (Number.isNaN(num)) return String(value || "0.00");
  return num.toFixed(2);
}

function formatCurrency(value) {
  const num = Number(value || 0);
  if (Number.isNaN(num)) return `₦ ${value || 0}`;
  return `₦ ${num.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value || "—");
  }
}

function qs(params) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    const str = String(v).trim();
    if (!str) return;
    sp.set(k, str);
  });
  const out = sp.toString();
  return out ? `?${out}` : "";
}

export default function Admin() {
  const { showToast } = useToast();

  const [tab, setTab] = useState("overview"); // overview|transactions|reports|users|pricing
  const [analytics, setAnalytics] = useState(null);

  const chartData = useMemo(() => {
    const monthlyTrends = analytics?.monthly_trends || [];
    const hasTrends = monthlyTrends.length > 0;

    const svgW = 600;
    const svgH = 240;
    const paddingX = 50;
    const paddingY = 30;
    const chartW = svgW - paddingX * 2;
    const chartH = svgH - paddingY * 2;

    const maxVal = Math.max(...monthlyTrends.map(d => d.revenue), 1000);
    const pointsRevenue = monthlyTrends.map((d, i) => {
      const x = paddingX + (i * chartW) / Math.max(1, monthlyTrends.length - 1);
      const y = svgH - paddingY - (d.revenue / maxVal) * chartH;
      return { x, y, val: d.revenue, label: d.label };
    });

    const pointsProfit = monthlyTrends.map((d, i) => {
      const x = paddingX + (i * chartW) / Math.max(1, monthlyTrends.length - 1);
      const y = svgH - paddingY - (d.profit_estimate / maxVal) * chartH;
      return { x, y, val: d.profit_estimate, label: d.label };
    });

    const revenuePath = pointsRevenue.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const profitPath = pointsProfit.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

    const revenueAreaPath = hasTrends ? `${revenuePath} L ${pointsRevenue[pointsRevenue.length - 1].x} ${svgH - paddingY} L ${pointsRevenue[0].x} ${svgH - paddingY} Z` : "";
    const profitAreaPath = hasTrends ? `${profitPath} L ${pointsProfit[pointsProfit.length - 1].x} ${svgH - paddingY} L ${pointsProfit[0].x} ${svgH - paddingY} Z` : "";

    // Health and splits calculations
    const todaySucc = Number(analytics?.today_successful_tx || 0);
    const todayFail = Number(analytics?.today_failed_tx || 0);
    const todayPend = Number(analytics?.today_pending_tx || 0);
    const totalTx = todaySucc + todayFail + todayPend;
    const successPct = totalTx > 0 ? (todaySucc / totalTx) * 100 : 0;
    const failedPct = totalTx > 0 ? (todayFail / totalTx) * 100 : 0;
    const pendingPct = totalTx > 0 ? (todayPend / totalTx) * 100 : 0;

    const dataRev = Number(analytics?.data_revenue || 0);
    const servRev = Number(analytics?.service_revenue || 0);
    const totalRevSplit = dataRev + servRev;
    const dataPct = totalRevSplit > 0 ? (dataRev / totalRevSplit) * 100 : 0;
    const servPct = totalRevSplit > 0 ? (servRev / totalRevSplit) * 100 : 0;

    return {
      monthlyTrends,
      pointsRevenue,
      pointsProfit,
      revenuePath,
      profitPath,
      revenueAreaPath,
      profitAreaPath,
      maxVal,
      hasTrends,
      totalTx,
      successPct,
      failedPct,
      pendingPct,
      totalRevSplit,
      dataPct,
      servPct,
      dataRev,
      servRev
    };
  }, [analytics]);

  // Promos
  const [promoForm, setPromoForm] = useState({
    code: "",
    description: "",
    discount_amount: "",
    is_percentage: false,
    is_fixed_price: false,
    max_uses_per_user: 1,
    max_total_uses: 100,
    is_active: true
  });
  const [promoBusy, setPromoBusy] = useState(false);

  // Pricing
  const [pricingForm, setPricingForm] = useState({ tx_type: "data", provider: "mtn", margin: 0, role: "user" });
  const [pricingBusy, setPricingBusy] = useState(false);
  const [pricingRules, setPricingRules] = useState([]);
  const [pricingLoadBusy, setPricingLoadBusy] = useState(false);
  const [announceBusy, setAnnounceBusy] = useState(false);
  const [announceSaveBusy, setAnnounceSaveBusy] = useState(false);
  const [announceActionBusyId, setAnnounceActionBusyId] = useState(null);
  const [announceItems, setAnnounceItems] = useState([]);
  const [announceEditingId, setAnnounceEditingId] = useState(null);
  const [announceForm, setAnnounceForm] = useState({
    title: "",
    message: "",
    level: "info",
    is_active: true,
    starts_at: "",
    ends_at: "",
    button_label: "",
    button_link: "",
  });

  // Transactions
  const [txState, setTxState] = useState({ items: [], total: 0, page: 1, page_size: DEFAULT_PAGE_SIZE });
  const [txBusy, setTxBusy] = useState(false);
  const [txFilters, setTxFilters] = useState({ q: "", status: "", tx_type: "", network: "" });
  const [selectedTx, setSelectedTx] = useState(null);

  // Reports
  const [reportState, setReportState] = useState({ items: [], total: 0, page: 1, page_size: DEFAULT_PAGE_SIZE });
  const [reportBusy, setReportBusy] = useState(false);
  const [reportActionBusyId, setReportActionBusyId] = useState(null);
  const [reportFilters, setReportFilters] = useState({ q: "", status: "" });

  // Users
  const [userState, setUserState] = useState({ items: [], total: 0, page: 1, page_size: DEFAULT_PAGE_SIZE });
  const [userBusy, setUserBusy] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [fundOpen, setFundOpen] = useState(false);
  const [fundForm, setFundForm] = useState({ amount: 1000, description: "Admin funding" });
  const [fundBusy, setFundBusy] = useState(false);
  const [userDetailOpen, setUserDetailOpen] = useState(false);
  const [userDetailBusy, setUserDetailBusy] = useState(false);
  const [userDetailData, setUserDetailData] = useState(null);

  const loadAnalytics = async () => {
    try {
      const data = await apiFetch("/admin/analytics");
      setAnalytics(data);
    } catch {
      // keep UI usable even when analytics endpoint is temporarily unavailable
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const fetchTransactions = async (next = {}) => {
    const page = next.page ?? txState.page ?? 1;
    const page_size = next.page_size ?? txState.page_size ?? DEFAULT_PAGE_SIZE;
    setTxBusy(true);
    try {
      const data = await apiFetch(
        `/admin/transactions${qs({
          page,
          page_size,
          q: txFilters.q,
          status: txFilters.status,
          tx_type: txFilters.tx_type,
          network: txFilters.network,
        })}`
      );
      setTxState(data);
    } catch (err) {
      showToast(err?.message || "Failed to load transactions.", "error");
    } finally {
      setTxBusy(false);
    }
  };

  const fetchUsers = async (next = {}) => {
    const page = next.page ?? userState.page ?? 1;
    const page_size = next.page_size ?? userState.page_size ?? DEFAULT_PAGE_SIZE;
    setUserBusy(true);
    try {
      const data = await apiFetch(`/admin/users${qs({ page, page_size, q: userQuery })}`);
      setUserState(data);
    } catch (err) {
      showToast(err?.message || "Failed to load users.", "error");
    } finally {
      setUserBusy(false);
    }
  };

  const fetchUserDetails = async (userId, { silent = false } = {}) => {
    if (!userId) return null;
    if (!silent) setUserDetailBusy(true);
    try {
      const data = await apiFetch(`/admin/users/${userId}/details`);
      setUserDetailData(data);
      return data;
    } catch (err) {
      showToast(err?.message || "Failed to load user details.", "error");
      return null;
    } finally {
      if (!silent) setUserDetailBusy(false);
    }
  };

  const openUserDetails = async (user) => {
    if (!user?.id) return;
    setSelectedUser(user);
    setUserDetailOpen(true);
    setUserDetailData(null);
    await fetchUserDetails(user.id);
  };

  const fetchReports = async (next = {}) => {
    const page = next.page ?? reportState.page ?? 1;
    const page_size = next.page_size ?? reportState.page_size ?? DEFAULT_PAGE_SIZE;
    setReportBusy(true);
    try {
      const data = await apiFetch(
        `/admin/reports${qs({
          page,
          page_size,
          q: reportFilters.q,
          status: reportFilters.status,
        })}`
      );
      setReportState(data);
    } catch (err) {
      showToast(err?.message || "Failed to load reports.", "error");
    } finally {
      setReportBusy(false);
    }
  };

  const updateReportStatus = async (item, nextStatus) => {
    const isReject = nextStatus === "rejected";
    const promptLabel = isReject
      ? "Add rejection note (required):"
      : "Add resolution note (optional):";
    const input = window.prompt(promptLabel, item.admin_note || "");
    if (input === null) return;
    const note = String(input || "").trim();
    if (isReject && !note) {
      showToast("Rejection note is required.", "error");
      return;
    }
    setReportActionBusyId(`${item.id}:${nextStatus}`);
    try {
      await apiFetch(`/admin/reports/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          admin_note: note,
        }),
      });
      showToast(
        nextStatus === "resolved" ? "Report marked as resolved." : "Report rejected.",
        "success"
      );
      await Promise.all([
        fetchReports({ page: reportState.page || 1 }),
        loadAnalytics(),
      ]);
    } catch (err) {
      showToast(err?.message || "Failed to update report.", "error");
    } finally {
      setReportActionBusyId(null);
    }
  };

  const fetchPricingRules = async () => {
    setPricingLoadBusy(true);
    try {
      const data = await apiFetch("/admin/pricing");
      setPricingRules(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      showToast(err?.message || "Failed to load pricing rules.", "error");
    } finally {
      setPricingLoadBusy(false);
    }
  };

  const resetAnnouncementForm = () => {
    setAnnounceEditingId(null);
    setAnnounceForm({
      title: "",
      message: "",
      level: "info",
      is_active: true,
      starts_at: "",
      ends_at: "",
      button_label: "",
      button_link: "",
    });
  };

  const fetchAnnouncements = async () => {
    setAnnounceBusy(true);
    try {
      const data = await apiFetch("/notifications/broadcast/admin");
      setAnnounceItems(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err?.message || "Failed to load announcements.", "error");
    } finally {
      setAnnounceBusy(false);
    }
  };

  const submitPromo = async (e) => {
    e.preventDefault();
    if (!promoForm.code || !promoForm.discount_amount) {
      showToast("Code and discount amount are required.", "error");
      return;
    }
    
    setPromoBusy(true);
    try {
      await apiFetch("/promos/admin/create", {
        method: "POST",
        body: {
          code: promoForm.code,
          description: promoForm.description,
          discount_amount: parseFloat(promoForm.discount_amount),
          is_percentage: promoForm.is_percentage,
          is_fixed_price: promoForm.is_fixed_price,
          max_uses_per_user: parseInt(promoForm.max_uses_per_user),
          max_total_uses: parseInt(promoForm.max_total_uses),
          is_active: promoForm.is_active
        }
      });
      showToast("Promo code created successfully!", "success");
      setPromoForm({
        code: "", description: "", discount_amount: "", is_percentage: false, is_fixed_price: false,
        max_uses_per_user: 1, max_total_uses: 100, is_active: true
      });
    } catch (err) {
      showToast(err?.message || "Failed to create promo code.", "error");
    } finally {
      setPromoBusy(false);
    }
  };

  const submitAnnouncement = async (e) => {
    e.preventDefault();
    const startsAt = toIsoOrNull(announceForm.starts_at);
    const endsAt = toIsoOrNull(announceForm.ends_at);
    if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      showToast("End time must be after start time.", "error");
      return;
    }
    const payload = {
      title: String(announceForm.title || "").trim(),
      message: String(announceForm.message || "").trim(),
      level: String(announceForm.level || "info").toLowerCase(),
      is_active: !!announceForm.is_active,
      starts_at: startsAt,
      ends_at: endsAt,
      button_label: String(announceForm.button_label || "").trim() || null,
      button_link: String(announceForm.button_link || "").trim() || null,
    };
    if (!payload.title || !payload.message) {
      showToast("Title and message are required.", "error");
      return;
    }
    setAnnounceSaveBusy(true);
    try {
      if (announceEditingId) {
        await apiFetch(`/notifications/broadcast/admin/${announceEditingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        showToast("Announcement updated.", "success");
      } else {
        await apiFetch("/notifications/broadcast/admin", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Announcement published.", "success");
      }
      await fetchAnnouncements();
      resetAnnouncementForm();
    } catch (err) {
      showToast(err?.message || "Failed to save announcement.", "error");
    } finally {
      setAnnounceSaveBusy(false);
    }
  };

  const editAnnouncement = (item) => {
    setAnnounceEditingId(item.id);
    setAnnounceForm({
      title: item.title || "",
      message: item.message || "",
      level: String(item.level || "info").toLowerCase(),
      is_active: !!item.is_active,
      starts_at: formatDateInput(item.starts_at),
      ends_at: formatDateInput(item.ends_at),
      button_label: item.button_label || "",
      button_link: item.button_link || "",
    });
  };

  const toggleAnnouncement = async (item) => {
    setAnnounceActionBusyId(item.id);
    try {
      await apiFetch(`/notifications/broadcast/admin/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      showToast(item.is_active ? "Announcement disabled." : "Announcement enabled.", "success");
      await fetchAnnouncements();
    } catch (err) {
      showToast(err?.message || "Failed to update announcement.", "error");
    } finally {
      setAnnounceActionBusyId(null);
    }
  };

  useEffect(() => {
    if (tab === "transactions" && txState.items.length === 0) fetchTransactions({ page: 1 });
    if (tab === "reports" && reportState.items.length === 0) fetchReports({ page: 1 });
    if (tab === "users" && userState.items.length === 0) fetchUsers({ page: 1 });
    if (tab === "pricing" && pricingRules.length === 0) fetchPricingRules();
    if (tab === "announcements" && announceItems.length === 0) fetchAnnouncements();
  }, [tab]);

  const updatePricing = async (e) => {
    e.preventDefault();
    setPricingBusy(true);
    try {
      const txType = String(pricingForm.tx_type || "data").toLowerCase();
      const provider = String(pricingForm.provider || "").trim().toLowerCase();
      if (!provider) {
        showToast("Provider/network is required.", "error");
        return;
      }
      await apiFetch("/admin/pricing", {
        method: "POST",
        body: JSON.stringify({
          tx_type: txType,
          provider,
          network: provider,
          role: pricingForm.role || "user",
          margin: Number(pricingForm.margin),
        }),
      });
      showToast("Pricing updated.", "success");
      fetchPricingRules();
    } catch (err) {
      showToast(err?.message || "Pricing update failed.", "error");
    } finally {
      setPricingBusy(false);
    }
  };

  const suspendUser = async (user) => {
    if (!window.confirm(`Suspend ${user.email}?`)) return;
    try {
      await apiFetch(`/admin/users/${user.id}/suspend`, { method: "POST" });
      showToast("User suspended.", "success");
      await fetchUsers({ page: userState.page || 1 });
      if (Number(userDetailData?.user?.id) === Number(user.id)) {
        await fetchUserDetails(user.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "Suspend failed.", "error");
    }
  };

  const activateUser = async (user) => {
    if (!window.confirm(`Activate ${user.email}?`)) return;
    try {
      await apiFetch(`/admin/users/${user.id}/activate`, { method: "POST" });
      showToast("User activated.", "success");
      await fetchUsers({ page: userState.page || 1 });
      if (Number(userDetailData?.user?.id) === Number(user.id)) {
        await fetchUserDetails(user.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "Activate failed.", "error");
    }
  };

  const resetUserPin = async (user) => {
    if (!window.confirm(`Clear transaction PIN for ${user.email}? They will be able to set a new 4-digit PIN.`)) return;
    try {
      const res = await apiFetch(`/admin/users/${user.id}/reset-pin`, { method: "POST" });
      showToast(res?.message || "Transaction PIN cleared.", "success");
      if (Number(userDetailData?.user?.id) === Number(user.id)) {
        await fetchUserDetails(user.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "PIN reset failed.", "error");
    }
  };

  const setUserPin = async (user) => {
    const raw = window.prompt(`Enter a new 4-digit transaction PIN for ${user.email}:`);
    if (raw === null) return;
    const pin = raw.replace(/\D/g, "");
    if (pin.length !== 4) {
      showToast("PIN must be exactly 4 digits.", "error");
      return;
    }
    try {
      const res = await apiFetch(`/admin/users/${user.id}/set-pin`, {
        method: "POST",
        body: { pin },
      });
      showToast(res?.message || "Transaction PIN updated.", "success");
      if (Number(userDetailData?.user?.id) === Number(user.id)) {
        await fetchUserDetails(user.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "Set PIN failed.", "error");
    }
  };

  const resetUserPassword = async (user) => {
    const raw = window.prompt(
      `Enter a temporary password for ${user.email} (min 6 chars), or leave blank to auto-generate one:`
    );
    if (raw === null) return;
    const trimmed = raw.trim();
    if (trimmed && trimmed.length < 6) {
      showToast("Password must be at least 6 characters.", "error");
      return;
    }
    if (!window.confirm(`Reset login password for ${user.email}?`)) return;
    try {
      const res = await apiFetch(`/admin/users/${user.id}/reset-password`, {
        method: "POST",
        body: trimmed ? { new_password: trimmed } : { generate: true },
      });
      showToast(res?.message || "Password updated.", "success");
      if (res?.temporary_password) {
        window.prompt(`Temporary password for ${user.email} (copy and share securely):`, res.temporary_password);
      }
    } catch (err) {
      showToast(err?.message || "Password reset failed.", "error");
    }
  };

  const openFund = (user) => {
    setSelectedUser(user);
    setFundForm({ amount: 1000, description: "Admin funding" });
    setFundOpen(true);
  };

  const submitFund = async (e) => {
    e.preventDefault();
    if (!selectedUser?.id) return;
    const amount = Number(fundForm.amount || 0);
    if (!amount || amount <= 0) {
      showToast("Enter a valid amount.", "error");
      return;
    }
    setFundBusy(true);
    try {
      await apiFetch("/admin/fund-wallet", {
        method: "POST",
        body: JSON.stringify({
          user_id: selectedUser.id,
          amount,
          description: fundForm.description || "Admin funding",
        }),
      });
      showToast("Wallet funded.", "success");
      setFundOpen(false);
      await fetchUsers({ page: userState.page || 1 });
      if (Number(userDetailData?.user?.id) === Number(selectedUser.id)) {
        await fetchUserDetails(selectedUser.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "Funding failed.", "error");
    } finally {
      setFundBusy(false);
    }
  };
  const updateUserRole = async (user, newRole) => {
    if (!window.confirm(`Change role to ${newRole.toUpperCase()} for ${user.email}?`)) return;
    try {
      await apiFetch("/admin/users/update-role", {
        method: "POST",
        body: JSON.stringify({
          email: user.email,
          role: newRole,
        }),
      });
      showToast("Role updated successfully.", "success");
      await fetchUsers({ page: userState.page || 1 });
      if (Number(userDetailData?.user?.id) === Number(user.id)) {
        await fetchUserDetails(user.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "Role update failed.", "error");
    }
  };

  const approveDeveloper = async (user) => {
    if (!window.confirm(`Approve developer API access for ${user.email}?`)) return;
    try {
      await apiFetch(`/admin/developers/${user.id}/approve`, {
        method: "POST"
      });
      showToast("Developer approved successfully.", "success");
      await fetchUsers({ page: userState.page || 1 });
      if (Number(userDetailData?.user?.id) === Number(user.id)) {
        await fetchUserDetails(user.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "Approval failed.", "error");
    }
  };

  const suspendDeveloper = async (user) => {
    if (!window.confirm(`Suspend developer API access for ${user.email}? This will revoke their API key access!`)) return;
    try {
      await apiFetch(`/admin/developers/${user.id}/suspend`, {
        method: "POST"
      });
      showToast("Developer suspended successfully.", "success");
      await fetchUsers({ page: userState.page || 1 });
      if (Number(userDetailData?.user?.id) === Number(user.id)) {
        await fetchUserDetails(user.id, { silent: true });
      }
    } catch (err) {
      showToast(err?.message || "Suspension failed.", "error");
    }
  };


  const txPages = useMemo(() => {
    const total = Number(txState.total || 0);
    const size = Number(txState.page_size || DEFAULT_PAGE_SIZE);
    return Math.max(1, Math.ceil(total / Math.max(1, size)));
  }, [txState.total, txState.page_size]);

  const userPages = useMemo(() => {
    const total = Number(userState.total || 0);
    const size = Number(userState.page_size || DEFAULT_PAGE_SIZE);
    return Math.max(1, Math.ceil(total / Math.max(1, size)));
  }, [userState.total, userState.page_size]);

  const reportPages = useMemo(() => {
    const total = Number(reportState.total || 0);
    const size = Number(reportState.page_size || DEFAULT_PAGE_SIZE);
    return Math.max(1, Math.ceil(total / Math.max(1, size)));
  }, [reportState.total, reportState.page_size]);

  return (
    <div className="page admin-page">
      <section className="section">
        <div className="admin-head card">
          <div className="admin-title">
            <div>
              <div className="label">Admin</div>
              <h3>Console</h3>
              <div className="muted">Manage pricing, users, and platform activity.</div>
            </div>
            <div className="admin-tabs">
              {[
                { id: "overview", label: "Overview" },
                { id: "transactions", label: "Transactions" },
                { id: "reports", label: "Reports" },
                { id: "users", label: "Users" },
                { id: "pricing", label: "Pricing" },
                { id: "announcements", label: "Announcements" },
                { id: "promos", label: "Promos" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`pill tab ${tab === t.id ? "active" : ""}`}
                  onClick={() => setTab(t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {tab === "overview" && (
        <section className="section">
          <div className="grid-3">
            <div className="card stat-card">
              <div className="label">Total Revenue</div>
              <div className="value">₦ {analytics?.total_revenue || 0}</div>
              <div className="muted">Successful transactions</div>
            </div>
            <div className="card stat-card">
              <div className="label">Gross Profit (Est.)</div>
              <div className="value">₦ {analytics?.gross_profit_estimate || 0}</div>
              <div className="muted">{analytics?.gross_margin_pct || 0}% margin on data</div>
            </div>
            <div className="card stat-card">
              <div className="label">Total Users</div>
              <div className="value">{analytics?.total_users || 0}</div>
              <div className="muted">Registered accounts</div>
            </div>
          </div>
          <div className="grid-3" style={{ marginTop: 16 }}>
            <div className="card stat-card">
              <div className="label">Data Revenue</div>
              <div className="value">₦ {analytics?.data_revenue || 0}</div>
              <div className="muted">Successful data purchases</div>
            </div>
            <div className="card stat-card">
              <div className="label">Data Cost (Est.)</div>
              <div className="value">₦ {analytics?.data_cost_estimate || 0}</div>
              <div className="muted">From current base prices</div>
            </div>
            <div className="card stat-card">
              <div className="label">Service Revenue</div>
              <div className="value">₦ {analytics?.service_revenue || 0}</div>
              <div className="muted">Airtime, cable, electricity, exam</div>
            </div>
          </div>
          <div className="grid-3" style={{ marginTop: 16 }}>
            <div className="card stat-card">
              <div className="label">Service Cost (Est.)</div>
              <div className="value">₦ {analytics?.service_cost_estimate || 0}</div>
              <div className="muted">From service base amounts</div>
            </div>
            <div className="card stat-card">
              <div className="label">Service Profit (Est.)</div>
              <div className="value">₦ {analytics?.service_profit_estimate || 0}</div>
              <div className="muted">Revenue minus base estimate</div>
            </div>
            <div className="card stat-card">
              <div className="label">API Success</div>
              <div className="value">{analytics?.api_success || 0}</div>
              <div className="muted">Provider deliveries</div>
            </div>
            <div className="card stat-card">
              <div className="label">Open Reports</div>
              <div className="value">{analytics?.reports_open || 0}</div>
              <div className="muted">Unresolved transaction issues</div>
            </div>
          </div>
          <div className="grid-2" style={{ marginTop: 16 }}>
            <div className="card" style={{ padding: "20px" }}>
              <div className="section-head" style={{ marginBottom: "16px" }}>
                <h3>6-Month Performance Trend</h3>
                <span className="muted">Chronological monthly revenue vs estimated profit</span>
              </div>
              {chartData.hasTrends ? (
                <div style={{ position: "relative", width: "100%" }}>
                  <svg viewBox="0 0 600 240" width="100%" height="auto" style={{ overflow: "visible" }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2"/>
                        <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0"/>
                      </linearGradient>
                      <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.2"/>
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0"/>
                      </linearGradient>
                    </defs>
                    
                    {/* Horizontal grid lines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                      const y = 30 + (1 - pct) * 180;
                      const val = (pct * chartData.maxVal).toLocaleString("en-NG", { maximumFractionDigits: 0 });
                      return (
                        <g key={idx}>
                          <line x1="50" y1={y} x2="550" y2={y} stroke="#e5e7eb" strokeDasharray="4 4" />
                          <text x="45" y={y + 4} textAnchor="end" fontSize="10" fill="#9ca3af">₦{val}</text>
                        </g>
                      );
                    })}

                    {/* Area charts */}
                    <path d={chartData.revenueAreaPath} fill="url(#revGrad)" />
                    <path d={chartData.profitAreaPath} fill="url(#profGrad)" />

                    {/* Line charts */}
                    <path d={chartData.revenuePath} fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d={chartData.profitPath} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                    {/* Interactive dots and labels */}
                    {chartData.pointsRevenue.map((p, i) => (
                      <g key={`rev-dot-${i}`}>
                        <circle cx={p.x} cy={p.y} r="4" fill="#3b82f6" stroke="#ffffff" strokeWidth="1.5" />
                        <title>{p.label}: Revenue ₦{p.val.toLocaleString()}</title>
                      </g>
                    ))}
                    {chartData.pointsProfit.map((p, i) => (
                      <g key={`prof-dot-${i}`}>
                        <circle cx={p.x} cy={p.y} r="4" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
                        <title>{p.label}: Profit ₦{p.val.toLocaleString()}</title>
                      </g>
                    ))}

                    {/* X-axis labels */}
                    {chartData.pointsRevenue.map((p, i) => (
                      <text key={`label-${i}`} x={p.x} y="225" textAnchor="middle" fontSize="10" fill="#6b7280" fontWeight="500">
                        {p.label}
                      </text>
                    ))}
                  </svg>
                  <div style={{ display: "flex", gap: "16px", justifyContent: "center", marginTop: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ display: "inline-block", width: "12px", height: "12px", borderRadius: "3px", backgroundColor: "#3b82f6" }}></span>
                      <span className="muted" style={{ fontSize: "12px" }}>Revenue</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ display: "inline-block", width: "12px", height: "12px", borderRadius: "3px", backgroundColor: "#10b981" }}></span>
                      <span className="muted" style={{ fontSize: "12px" }}>Profit</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty" style={{ height: "200px", display: "flex", alignItems: "center", justifyContent: "center" }}>No trend data available</div>
              )}
            </div>

            <div className="card" style={{ padding: "20px" }}>
              <div className="section-head" style={{ marginBottom: "16px" }}>
                <h3>Platform Splits & Health</h3>
                <span className="muted">Today's transaction success rates and service distribution</span>
              </div>
              
              {/* Today's Transactions Split */}
              <div style={{ marginBottom: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "13px" }}>
                  <span style={{ fontWeight: "600" }}>Today's Transaction Health</span>
                  <span className="muted">{chartData.totalTx} transactions</span>
                </div>
                <div style={{ display: "flex", height: "12px", borderRadius: "6px", overflow: "hidden", backgroundColor: "#f3f4f6", margin: "8px 0" }}>
                  {chartData.totalTx > 0 ? (
                    <>
                      {chartData.successPct > 0 && <div style={{ width: `${chartData.successPct}%`, backgroundColor: "#10b981" }} title={`Success: ${chartData.successPct.toFixed(1)}%`} />}
                      {chartData.pendingPct > 0 && <div style={{ width: `${chartData.pendingPct}%`, backgroundColor: "#f59e0b" }} title={`Pending: ${chartData.pendingPct.toFixed(1)}%`} />}
                      {chartData.failedPct > 0 && <div style={{ width: `${chartData.failedPct}%`, backgroundColor: "#ef4444" }} title={`Failed/Refunded: ${chartData.failedPct.toFixed(1)}%`} />}
                    </>
                  ) : (
                    <div style={{ width: "100%", backgroundColor: "#e5e7eb" }} />
                  )}
                </div>
                <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#10b981" }}></span>
                    <span>Success: {analytics?.today_successful_tx || 0} ({chartData.successPct.toFixed(0)}%)</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#f59e0b" }}></span>
                    <span>Pending: {analytics?.today_pending_tx || 0} ({chartData.pendingPct.toFixed(0)}%)</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#ef4444" }}></span>
                    <span>Failed: {analytics?.today_failed_tx || 0} ({chartData.failedPct.toFixed(0)}%)</span>
                  </div>
                </div>
              </div>

              {/* Data vs Service Revenue Split */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px", fontSize: "13px" }}>
                  <span style={{ fontWeight: "600" }}>Revenue Distribution Split</span>
                  <span className="muted">{formatCurrency(chartData.totalRevSplit)} total</span>
                </div>
                <div style={{ display: "flex", height: "12px", borderRadius: "6px", overflow: "hidden", backgroundColor: "#f3f4f6", margin: "8px 0" }}>
                  {chartData.totalRevSplit > 0 ? (
                    <>
                      {chartData.dataPct > 0 && <div style={{ width: `${chartData.dataPct}%`, backgroundColor: "#3b82f6" }} title={`Data: ${chartData.dataPct.toFixed(1)}%`} />}
                      {chartData.servPct > 0 && <div style={{ width: `${chartData.servPct}%`, backgroundColor: "#8b5cf6" }} title={`Services: ${chartData.servPct.toFixed(1)}%`} />}
                    </>
                  ) : (
                    <div style={{ width: "100%", backgroundColor: "#e5e7eb" }} />
                  )}
                </div>
                <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginTop: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#3b82f6" }}></span>
                    <span>Data: {formatCurrency(chartData.dataRev)} ({chartData.dataPct.toFixed(0)}%)</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#8b5cf6" }}></span>
                    <span>Services: {formatCurrency(chartData.servRev)} ({chartData.servPct.toFixed(0)}%)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="card admin-earnings-card">
            <div className="section-head">
              <h3>Earnings Snapshot</h3>
              <span className="muted">Estimated revenue, cost and profit</span>
            </div>
            <div className="admin-earnings-grid">
              {[
                { key: "daily", label: "Today" },
                { key: "weekly", label: "This Week" },
                { key: "monthly", label: "This Month" },
              ].map((period) => {
                const row = analytics?.profit_period_estimates?.[period.key] || {};
                return (
                  <div key={period.key} className="card admin-earnings-item">
                    <div className="label">{period.label}</div>
                    <div className="value">{formatCurrency(row.profit_estimate || 0)}</div>
                    <div className="muted">
                      Revenue {formatCurrency(row.revenue || 0)} • Cost {formatCurrency(row.cost_estimate || 0)}
                    </div>
                    <div className="muted">{Number(row.tx_count || 0)} successful transaction(s)</div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="admin-overview-grid">
            <div className="card">
              <div className="section-head">
                <h3>Fast Actions</h3>
                <span className="muted">Most used admin tools</span>
              </div>
              <div className="grid-2">
                <button className="card action-card" type="button" onClick={() => setTab("transactions")}>
                  <div className="label">View</div>
                  <div className="value">All Transactions</div>
                  <div className="muted">Search, filter, open receipts</div>
                </button>
                <button className="card action-card" type="button" onClick={() => setTab("users")}>
                  <div className="label">Manage</div>
                  <div className="value">Users</div>
                  <div className="muted">Suspend/activate and fund wallets</div>
                </button>
                <button className="card action-card" type="button" onClick={() => setTab("announcements")}>
                  <div className="label">Publish</div>
                  <div className="value">Broadcast Alerts</div>
                  <div className="muted">Send promo, outage, and maintenance notices</div>
                </button>
                <a className="card action-card" href="https://chat.whatsapp.com/JvmyGaCuxeeAPBjKAKZJhk?s=cl&p=i&mlu=3&amv=0" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="label">Join</div>
                  <div className="value">Admin WhatsApp Chat</div>
                  <div className="muted">Connect with the admin team</div>
                </a>
              </div>
            </div>
            <div className="card">
              <h3>Notes</h3>
              <div className="muted">
                Pricing rules affect new purchases immediately. Use the Transactions tab to audit all platform activity.
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === "transactions" && (
        <section className="section">
          <div className="card">
            <div className="admin-toolbar">
              <input
                placeholder="Search by email, reference, plan code..."
                value={txFilters.q}
                onChange={(e) => setTxFilters({ ...txFilters, q: e.target.value })}
              />
              <select
                value={txFilters.status}
                onChange={(e) => setTxFilters({ ...txFilters, status: e.target.value })}>
                <option value="">All Status</option>
                <option value="success">Success</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
              <select
                value={txFilters.tx_type}
                onChange={(e) => setTxFilters({ ...txFilters, tx_type: e.target.value })}>
                <option value="">All Types</option>
                <option value="data">Data</option>
                <option value="airtime">Airtime</option>
                <option value="cable">Cable</option>
                <option value="electricity">Electricity</option>
                <option value="exam">Exam</option>
                <option value="wallet_fund">Wallet Fund</option>
              </select>
              <button
                className="primary"
                type="button"
                onClick={() => fetchTransactions({ page: 1 })}
                disabled={txBusy}>
                {txBusy ? "Loading..." : "Search"}
              </button>
            </div>

            <div className="admin-subhead">
              <div className="muted">
                Showing page {txState.page} of {txPages} ({txState.total} total)
              </div>
              <div className="admin-pager">
                <button
                  className="ghost"
                  type="button"
                  onClick={() => fetchTransactions({ page: Math.max(1, (txState.page || 1) - 1) })}
                  disabled={txBusy || (txState.page || 1) <= 1}>
                  Prev
                </button>
                <button
                  className="ghost"
                  type="button"
                  onClick={() => fetchTransactions({ page: Math.min(txPages, (txState.page || 1) + 1) })}
                  disabled={txBusy || (txState.page || 1)>= txPages}>
                  Next
                </button>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table" aria-label="All platform transactions">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Amount</th>
                    <th>Reference</th>
                    <th>Network</th>
                  </tr>
                </thead>
                <tbody>
                  {txState.items.map((tx) => (
                    <tr key={tx.id} onClick={() => setSelectedTx(tx)} role="button" tabIndex={0}>
                      <td className="mono">{formatDate(tx.created_at)}</td>
                      <td>{tx.user_email}</td>
                      <td>{typeLabel(tx.tx_type)}</td>
                      <td>
                        <span className={`pill ${statusKey(tx.status)}`}>{statusLabel(tx.status)}</span>
                      </td>
                      <td className="mono">₦ {formatMoney(tx.amount)}</td>
                      <td className="mono">{tx.reference}</td>
                      <td>{tx.network || "—"}</td>
                    </tr>
                  ))}
                  {!txBusy && txState.items.length === 0 && (
                    <tr>
                      <td colSpan={7}>
                        <div className="empty">No transactions found.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="admin-card-list" aria-label="Transactions list (mobile)">
                {txState.items.map((tx) => (
                  <button key={tx.id} type="button" className="list-card" onClick={() => setSelectedTx(tx)}>
                    <div>
                      <div className="list-title">{typeLabel(tx.tx_type)}</div>
                      <div className="muted">{tx.user_email}</div>
                      <div className="muted">{tx.reference}</div>
                    </div>
                    <div className="list-meta">
                      <div className="value">₦ {formatMoney(tx.amount)}</div>
                      <span className={`pill ${statusKey(tx.status)}`}>{statusLabel(tx.status)}</span>
                    </div>
                  </button>
                ))}
                {!txBusy && txState.items.length === 0 && <div className="empty">No transactions found.</div>}
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === "reports" && (
        <section className="section">
          <div className="card">
            <div className="admin-toolbar">
              <input
                placeholder="Search by user, reference, reason..."
                value={reportFilters.q}
                onChange={(e) => setReportFilters({ ...reportFilters, q: e.target.value })}
              />
              <select
                value={reportFilters.status}
                onChange={(e) => setReportFilters({ ...reportFilters, status: e.target.value })}>
                <option value="">All Status</option>
                <option value="open">Open</option>
                <option value="resolved">Resolved</option>
                <option value="rejected">Rejected</option>
              </select>
              <button
                className="primary"
                type="button"
                onClick={() => fetchReports({ page: 1 })}
                disabled={reportBusy}>
                {reportBusy ? "Loading..." : "Search"}
              </button>
            </div>

            <div className="admin-subhead">
              <div className="muted">
                Showing page {reportState.page} of {reportPages} ({reportState.total} total)
              </div>
              <div className="admin-pager">
                <button
                  className="ghost"
                  type="button"
                  onClick={() => fetchReports({ page: Math.max(1, (reportState.page || 1) - 1) })}
                  disabled={reportBusy || (reportState.page || 1) <= 1}>
                  Prev
                </button>
                <button
                  className="ghost"
                  type="button"
                  onClick={() => fetchReports({ page: Math.min(reportPages, (reportState.page || 1) + 1) })}
                  disabled={reportBusy || (reportState.page || 1)>= reportPages}>
                  Next
                </button>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table" aria-label="Transaction reports">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Reference</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Reason</th>
                    <th>Admin Note</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reportState.items.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{formatDate(item.created_at)}</td>
                      <td>{item.user_email}</td>
                      <td className="mono">{item.transaction_reference}</td>
                      <td>{typeLabel(item.tx_type)}</td>
                      <td>{String(item.category || "other").replaceAll("_", " ")}</td>
                      <td>
                        <span className={`pill ${statusKey(item.status)}`}>{statusLabel(item.status)}</span>
                      </td>
                      <td>{item.reason}</td>
                      <td>{item.admin_note || "—"}</td>
                      <td className="admin-actions">
                        {statusKey(item.status) === "open" ? (
                          <>
                            <button
                              className="ghost"
                              type="button"
                              onClick={() => updateReportStatus(item, "resolved")}
                              disabled={reportActionBusyId === `${item.id}:resolved`}>
                              {reportActionBusyId === `${item.id}:resolved` ? "Saving..." : "Resolve"}
                            </button>
                            <button
                              className="ghost danger"
                              type="button"
                              onClick={() => updateReportStatus(item, "rejected")}
                              disabled={reportActionBusyId === `${item.id}:rejected`}>
                              {reportActionBusyId === `${item.id}:rejected` ? "Saving..." : "Reject"}
                            </button>
                          </>
                        ) : (
                          <span className="muted">Closed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!reportBusy && reportState.items.length === 0 && (
                    <tr>
                      <td colSpan={9}>
                        <div className="empty">No reports found.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="admin-card-list" aria-label="Reports list (mobile)">
                {reportState.items.map((item) => (
                  <div key={item.id} className="list-card">
                    <div>
                      <div className="list-title">{item.user_email}</div>
                      <div className="muted">{item.transaction_reference}</div>
                      <div className="muted">{String(item.category || "other").replaceAll("_", " ")}</div>
                      <div className="muted">{item.admin_note || "No admin note yet"}</div>
                    </div>
                    <div className="list-meta">
                      <span className={`pill ${statusKey(item.status)}`}>{statusLabel(item.status)}</span>
                      {statusKey(item.status) === "open" ? (
                        <div className="admin-actions">
                          <button
                            className="ghost"
                            type="button"
                            onClick={() => updateReportStatus(item, "resolved")}
                            disabled={reportActionBusyId === `${item.id}:resolved`}>
                            Resolve
                          </button>
                          <button
                            className="ghost danger"
                            type="button"
                            onClick={() => updateReportStatus(item, "rejected")}
                            disabled={reportActionBusyId === `${item.id}:rejected`}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="muted">Closed</span>
                      )}
                    </div>
                  </div>
                ))}
                {!reportBusy && reportState.items.length === 0 && <div className="empty">No reports found.</div>}
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === "users" && (
        <section className="section">
          <div className="card">
            <div className="admin-toolbar">
              <input
                placeholder="Search users by email, name, or phone..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
              />
              <button className="primary" type="button" onClick={() => fetchUsers({ page: 1 })} disabled={userBusy}>
                {userBusy ? "Loading..." : "Search"}
              </button>
            </div>

            <div className="admin-subhead">
              <div className="muted">
                Showing page {userState.page} of {userPages} ({userState.total} total)
              </div>
              <div className="admin-pager">
                <button
                  className="ghost"
                  type="button"
                  onClick={() => fetchUsers({ page: Math.max(1, (userState.page || 1) - 1) })}
                  disabled={userBusy || (userState.page || 1) <= 1}>
                  Prev
                </button>
                <button
                  className="ghost"
                  type="button"
                  onClick={() => fetchUsers({ page: Math.min(userPages, (userState.page || 1) + 1) })}
                  disabled={userBusy || (userState.page || 1)>= userPages}>
                  Next
                </button>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table" aria-label="All users">
                <thead>
                  <tr>
                    <th>Joined</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Referrals</th>
                    <th>Status</th>
                    <th>Verified</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {userState.items.map((u) => (
                    <tr key={u.id}>
                      <td className="mono">{formatDate(u.created_at)}</td>
                      <td>{u.email}</td>
                      <td>{u.phone_number || "—"}</td>
                      <td>{u.full_name}</td>
                      <td>
                        <span className="pill">{String(u.role || "user")}</span>
                      </td>
                      <td className="mono font-semibold" style={{ textAlign: "center" }}>
                        {u.referral_count || 0}
                      </td>
                      <td>
                        <span className={`pill ${u.is_active ? "success" : "failed"}`}>
                          {u.is_active ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td>{u.is_verified ? "Yes" : "No"}</td>
                      <td className="admin-actions">
                        <button className="ghost" type="button" onClick={() => openUserDetails(u)}>
                          View
                        </button>
                        <button className="ghost" type="button" onClick={() => openFund(u)}>
                          Fund
                        </button>
                        {u.is_active ? (
                          <button className="ghost danger" type="button" onClick={() => suspendUser(u)}>
                            Suspend
                          </button>
                        ) : (
                          <button className="ghost" type="button" onClick={() => activateUser(u)}>
                            Activate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!userBusy && userState.items.length === 0 && (
                    <tr>
                      <td colSpan={9}>
                        <div className="empty">No users found.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="admin-card-list" aria-label="Users list (mobile)">
                {userState.items.map((u) => (
                  <div key={u.id} className="list-card">
                    <div>
                      <div className="list-title">{u.full_name}</div>
                      <div className="muted">{u.email}</div>
                      <div className="muted">{u.phone_number || "No phone number"}</div>
                      <div className="muted">{String(u.role || "user")} • {u.referral_count || 0} referral(s)</div>
                    </div>
                    <div className="list-meta">
                      <span className={`pill ${u.is_active ? "success" : "failed"}`}>
                        {u.is_active ? "Active" : "Suspended"}
                      </span>
                      <button className="ghost" type="button" onClick={() => openUserDetails(u)}>
                        View
                      </button>
                      <button className="ghost" type="button" onClick={() => openFund(u)}>
                        Fund
                      </button>
                      {u.is_active ? (
                        <button className="ghost danger" type="button" onClick={() => suspendUser(u)}>
                          Suspend
                        </button>
                      ) : (
                        <button className="ghost" type="button" onClick={() => activateUser(u)}>
                          Activate
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {!userBusy && userState.items.length === 0 && <div className="empty">No users found.</div>}
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === "pricing" && (
        <section className="section">
          <div className="card">
            <h3>Pricing Rules</h3>
            <form onSubmit={updatePricing} className="form-grid">
              <label>
                Service Type
                <select
                  value={pricingForm.tx_type}
                  onChange={(e) => {
                    const nextType = e.target.value;
                    const defaults = SERVICE_PROVIDER_OPTIONS[nextType] || [];
                    setPricingForm({
                      ...pricingForm,
                      tx_type: nextType,
                      provider: defaults[0] || "",
                    });
                  }}>
                  <option value="data">Data</option>
                  <option value="airtime">Airtime</option>
                  <option value="cable">Cable</option>
                  <option value="electricity">Electricity</option>
                  <option value="exam">Exam</option>
                </select>
              </label>
              <label>
                Provider / Network
                {Array.isArray(SERVICE_PROVIDER_OPTIONS[pricingForm.tx_type]) &&
                SERVICE_PROVIDER_OPTIONS[pricingForm.tx_type].length> 0 ? (
                  <select
                    value={pricingForm.provider}
                    onChange={(e) => setPricingForm({ ...pricingForm, provider: e.target.value })}>
                    {SERVICE_PROVIDER_OPTIONS[pricingForm.tx_type].map((item) => (
                      <option key={item} value={item}>
                        {String(item).toUpperCase()}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={pricingForm.provider}
                    onChange={(e) => setPricingForm({ ...pricingForm, provider: e.target.value })}
                  />
                )}
              </label>
              <label>
                Target Role
                <select
                  value={pricingForm.role}
                  onChange={(e) => setPricingForm({ ...pricingForm, role: e.target.value })}>
                  <option value="user">Normal User</option>
                  <option value="reseller">Agent / Reseller</option>
                </select>
              </label>
              <label>
                Margin (₦)
                <input
                  type="number"
                  value={pricingForm.margin}
                  onChange={(e) => setPricingForm({ ...pricingForm, margin: e.target.value })}
                />
              </label>
              <button className="primary" type="submit" disabled={pricingBusy}>
                {pricingBusy ? "Updating..." : "Update"}
              </button>
            </form>
            <div className="muted" style={{ marginTop: 12 }}>
              Tip: margin applies to charge amount (base amount + margin). You can now configure different margins for Normal Users and Agents.
            </div>
            <div className="section-head" style={{ marginTop: 16 }}>
              <h3>Configured Rules</h3>
              <button className="ghost" type="button" onClick={fetchPricingRules} disabled={pricingLoadBusy}>
                {pricingLoadBusy ? "Refreshing..." : "Refresh"}
              </button>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table" aria-label="Pricing rules">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Provider</th>
                    <th>Role</th>
                    <th>Margin</th>
                    <th>Key</th>
                  </tr>
                </thead>
                <tbody>
                  {pricingRules
                    .map((rule) => (
                      <tr key={rule.id}>
                        <td>{typeLabel(rule.tx_type)}</td>
                        <td>{rule.provider || rule.network}</td>
                        <td>
                          <span className={`pill ${String(rule.role || "").toLowerCase() === "reseller" ? "success" : ""}`}>
                            {String(rule.role || "USER").toUpperCase()}
                          </span>
                        </td>
                        <td className="mono">₦ {formatMoney(rule.margin)}</td>
                        <td className="mono">{rule.network}</td>
                      </tr>
                    ))}
                  {!pricingLoadBusy &&
                    pricingRules.length === 0 && (
                      <tr>
                        <td colSpan={5}>
                          <div className="empty">No pricing rules yet.</div>
                        </td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {tab === "announcements" && (
        <section className="section">
          <div className="card">
            <div className="section-head">
              <h3>Broadcast Announcements</h3>
              <button className="ghost" type="button" onClick={fetchAnnouncements} disabled={announceBusy}>
                {announceBusy ? "Refreshing..." : "Refresh"}
              </button>
            </div>
            <form onSubmit={submitAnnouncement} className="form-grid admin-announcement-form">
              <label className="admin-field-span-2">
                Title
                <input
                  maxLength={120}
                  value={announceForm.title}
                  onChange={(e) => setAnnounceForm({ ...announceForm, title: e.target.value })}
                  placeholder="Scheduled Maintenance"
                />
              </label>
              <label className="admin-field-span-2">
                Message
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={announceForm.message}
                  onChange={(e) => setAnnounceForm({ ...announceForm, message: e.target.value })}
                  placeholder="Platform will be in maintenance mode from 11:00 PM to 11:20 PM."
                />
              </label>
              <label>
                Level
                <select
                  value={announceForm.level}
                  onChange={(e) => setAnnounceForm({ ...announceForm, level: e.target.value })}>
                  {ANNOUNCEMENT_LEVEL_OPTIONS.map((level) => (
                    <option value={level} key={level}>
                      {level.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Start Time (Optional)
                <input
                  type="datetime-local"
                  value={announceForm.starts_at}
                  onChange={(e) => setAnnounceForm({ ...announceForm, starts_at: e.target.value })}
                />
              </label>
              <label>
                End Time (Optional)
                <input
                  type="datetime-local"
                  value={announceForm.ends_at}
                  onChange={(e) => setAnnounceForm({ ...announceForm, ends_at: e.target.value })}
                />
              </label>
              <label className="admin-field-span-2">
                Button Label (Optional)
                <input
                  maxLength={50}
                  value={announceForm.button_label}
                  onChange={(e) => setAnnounceForm({ ...announceForm, button_label: e.target.value })}
                  placeholder="e.g. Join Telegram"
                />
              </label>
              <label className="admin-field-span-2">
                Button Link (Optional)
                <input
                  maxLength={255}
                  value={announceForm.button_link}
                  onChange={(e) => setAnnounceForm({ ...announceForm, button_link: e.target.value })}
                  placeholder="e.g. https://t.me/yourchannel"
                />
              </label>
              <label className="admin-checkbox-field">
                <span>Active</span>
                <input
                  type="checkbox"
                  checked={announceForm.is_active}
                  onChange={(e) => setAnnounceForm({ ...announceForm, is_active: e.target.checked })}
                />
              </label>
              <div className="admin-actions admin-field-span-2">
                <button className="primary" type="submit" disabled={announceSaveBusy}>
                  {announceSaveBusy
                    ? (announceEditingId ? "Saving..." : "Publishing...")
                    : (announceEditingId ? "Save Changes" : "Publish Announcement")}
                </button>
                {announceEditingId && (
                  <button className="ghost" type="button" onClick={resetAnnouncementForm} disabled={announceSaveBusy}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>

            <div className="admin-table-wrap">
              <table className="admin-table" aria-label="Broadcast announcements">
                <thead>
                  <tr>
                    <th>Created</th>
                    <th>Title</th>
                    <th>Level</th>
                    <th>Status</th>
                    <th>Schedule Window</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {announceItems.map((item) => (
                    <tr key={item.id}>
                      <td className="mono">{formatDate(item.created_at)}</td>
                      <td>
                        <div className="list-title">{item.title}</div>
                        <div className="muted">{item.message}</div>
                      </td>
                      <td>
                        <span className={`pill ${toAnnouncementType(item.level)}`}>{String(item.level || "info").toUpperCase()}</span>
                      </td>
                      <td>
                        <span className={`pill ${item.is_active ? "success" : "failed"}`}>
                          {item.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="mono">{item.starts_at ? formatDate(item.starts_at) : "Immediate"}</div>
                        <div className="mono">{item.ends_at ? formatDate(item.ends_at) : "No end"}</div>
                      </td>
                      <td className="admin-actions">
                        <button className="ghost" type="button" onClick={() => editAnnouncement(item)}>
                          Edit
                        </button>
                        <button
                          className={`ghost ${item.is_active ? "danger" : ""}`}
                          type="button"
                          onClick={() => toggleAnnouncement(item)}
                          disabled={announceActionBusyId === item.id}>
                          {announceActionBusyId === item.id
                            ? "Saving..."
                            : (item.is_active ? "Disable" : "Enable")}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!announceBusy && announceItems.length === 0 && (
                    <tr>
                      <td colSpan={6}>
                        <div className="empty">No announcements yet.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="admin-card-list" aria-label="Broadcast announcements list (mobile)">
                {announceItems.map((item) => (
                  <div key={item.id} className="list-card">
                    <div>
                      <div className="list-title">{item.title}</div>
                      <div className="muted">{item.message}</div>
                      <div className="mono">
                        {item.starts_at ? formatDate(item.starts_at) : "Immediate"}
                        {" -> "}
                        {item.ends_at ? formatDate(item.ends_at) : "No end"}
                      </div>
                    </div>
                    <div className="list-meta">
                      <span className={`pill ${toAnnouncementType(item.level)}`}>{String(item.level || "info").toUpperCase()}</span>
                      <span className={`pill ${item.is_active ? "success" : "failed"}`}>
                        {item.is_active ? "Active" : "Inactive"}
                      </span>
                      <button className="ghost" type="button" onClick={() => editAnnouncement(item)}>
                        Edit
                      </button>
                      <button
                        className={`ghost ${item.is_active ? "danger" : ""}`}
                        type="button"
                        onClick={() => toggleAnnouncement(item)}
                        disabled={announceActionBusyId === item.id}>
                        {announceActionBusyId === item.id
                          ? "Saving..."
                          : (item.is_active ? "Disable" : "Enable")}
                      </button>
                    </div>
                  </div>
                ))}
                {!announceBusy && announceItems.length === 0 && <div className="empty">No announcements yet.</div>}
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === "promos" && (
        <section className="admin-section fade-in">
          <div className="section-head">
            <h2>Promos</h2>
            <div className="muted">Create and manage promo codes.</div>
          </div>

          <div className="card form-card">
            <h3 className="mb">Create Promo Code</h3>
            <form onSubmit={submitPromo}>
              <div className="input-group">
                <label>Code (e.g. LAUNCH20)</label>
                <input
                  type="text"
                  required
                  placeholder="CODE"
                  value={promoForm.code}
                  onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="input-group">
                <label>Description</label>
                <input
                  type="text"
                  placeholder="Special discount..."
                  value={promoForm.description}
                  onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
                />
              </div>
              <div className="row-split">
                <div className="input-group">
                  <label>Discount Amount</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={promoForm.discount_amount}
                    onChange={(e) => setPromoForm({ ...promoForm, discount_amount: e.target.value })}
                  />
                </div>
                <div className="input-group flex-row-align">
                  <input
                    type="checkbox"
                    id="promo_is_pct"
                    checked={promoForm.is_percentage}
                    onChange={(e) => setPromoForm({ ...promoForm, is_percentage: e.target.checked })}
                  />
                  <label htmlFor="promo_is_pct" className="ml">Percentage Discount?</label>
                </div>
                <div className="input-group flex-row-align">
                  <input
                    type="checkbox"
                    id="promo_is_fixed"
                    checked={promoForm.is_fixed_price}
                    onChange={(e) => setPromoForm({ ...promoForm, is_fixed_price: e.target.checked })}
                  />
                  <label htmlFor="promo_is_fixed" className="ml">Fixed Price?</label>
                </div>
              </div>
              <div className="row-split">
                <div className="input-group">
                  <label>Max Uses Per User</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={promoForm.max_uses_per_user}
                    onChange={(e) => setPromoForm({ ...promoForm, max_uses_per_user: e.target.value })}
                  />
                </div>
                <div className="input-group">
                  <label>Max Total Uses</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={promoForm.max_total_uses}
                    onChange={(e) => setPromoForm({ ...promoForm, max_total_uses: e.target.value })}
                  />
                </div>
              </div>
              <div className="input-group flex-row-align">
                <input
                  type="checkbox"
                  id="promo_active"
                  checked={promoForm.is_active}
                  onChange={(e) => setPromoForm({ ...promoForm, is_active: e.target.checked })}
                />
                <label htmlFor="promo_active" className="ml">Active</label>
              </div>

              <div className="mt">
                <button type="submit" className="primary btn" disabled={promoBusy}>
                  {promoBusy ? "Creating..." : "Create Promo Code"}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {userDetailOpen && selectedUser && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal admin-user-modal">
            <div className="modal-head">
                <div>
                  <div className="label">User Details</div>
                <h3>{userDetailData?.user?.full_name || selectedUser.full_name || selectedUser.email}</h3>
                <div className="muted">{userDetailData?.user?.email || selectedUser.email}</div>
                <div className="muted">{userDetailData?.user?.phone_number || selectedUser.phone_number || "No phone number"}</div>
              </div>
              <button
                className="ghost"
                type="button"
                onClick={() => {
                  setUserDetailOpen(false);
                  setUserDetailData(null);
                }}>
                Close
              </button>
            </div>
            <div className="modal-body">
              {userDetailBusy ? (
                <div className="empty">Loading user details...</div>
              ) : (
                <>
                  <div className="admin-user-head">
                    <div className="card admin-user-summary-card">
                      <div className="label">Account</div>
                      <div className="value">{String(userDetailData?.user?.role || selectedUser.role || "user").toUpperCase()}</div>
                      <div className="muted">
                        Joined {formatDate(userDetailData?.user?.created_at || selectedUser.created_at)}
                      </div>
                      <div className="admin-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <span className={`pill ${userDetailData?.user?.is_active ? "success" : "failed"}`}>
                          {userDetailData?.user?.is_active ? "Active" : "Suspended"}
                        </span>
                        <span className={`pill ${userDetailData?.user?.is_verified ? "success" : "warning"}`}>
                          {userDetailData?.user?.is_verified ? "Verified" : "Not Verified"}
                        </span>
                        
                        <div style={{ width: '100%' }}></div>

                        {String(userDetailData?.user?.role || selectedUser.role).toLowerCase() !== "reseller" ? (
                          <button 
                            className="ghost success" 
                            type="button" 
                            onClick={() => updateUserRole(selectedUser, 'reseller')}>
                            Upgrade to Agent
                          </button>
                        ) : (
                          <button 
                            className="ghost warning" 
                            type="button" 
                            onClick={() => updateUserRole(selectedUser, 'user')}>
                            Downgrade to User
                          </button>
                        )}

                        <div style={{ width: '100%', display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px', borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '10px' }}>
                          <span className="pill" style={{ textTransform: 'uppercase', background: '#e9ecef', color: '#495057', fontSize: '11px', display: 'flex', alignItems: 'center' }}>
                            API Dev: {userDetailData?.user?.developer_status || 'NONE'}
                          </span>
                          
                          {userDetailData?.user?.developer_status === "applied" && (
                            <button 
                              className="ghost success" 
                              type="button" 
                              style={{ fontSize: '11px', padding: '4px 8px' }}
                              onClick={() => approveDeveloper(selectedUser)}>
                              Approve API
                            </button>
                          )}
                          {userDetailData?.user?.developer_status === "approved" && (
                            <button 
                              className="ghost warning" 
                              type="button" 
                              style={{ fontSize: '11px', padding: '4px 8px' }}
                              onClick={() => suspendDeveloper(selectedUser)}>
                              Suspend API
                            </button>
                          )}
                          {(userDetailData?.user?.developer_status === "none" || userDetailData?.user?.developer_status === "suspended") && (
                            <button 
                              className="ghost success" 
                              type="button" 
                              style={{ fontSize: '11px', padding: '4px 8px' }}
                              onClick={() => approveDeveloper(selectedUser)}>
                              Enable API
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="card admin-user-summary-card">
                      <div className="label">Wallet Balance</div>
                      <div className="value">{formatCurrency(userDetailData?.wallet?.balance || 0)}</div>
                      <div className="muted">
                        {userDetailData?.wallet?.is_locked ? "Wallet locked" : "Wallet active"}
                      </div>
                      <div className="muted">
                        Last update {formatDate(userDetailData?.wallet?.updated_at || userDetailData?.user?.created_at)}
                      </div>
                    </div>
                  </div>

                  <div className="section-head">
                    <h3>Recent Transactions</h3>
                    <span className="muted">
                      {(userDetailData?.recent_transactions || []).length} latest records
                    </span>
                  </div>
                  <div className="admin-user-recent-list">
                    {(userDetailData?.recent_transactions || []).map((tx) => (
                      <div className="list-card" key={`${tx.tx_type}-${tx.reference}-${tx.id}`}>
                        <div>
                          <div className="list-title">{typeLabel(tx.tx_type)}</div>
                          <div className="muted">{tx.reference}</div>
                          <div className="muted">{formatDate(tx.created_at)}</div>
                        </div>
                        <div className="list-meta">
                          <div className="value">{formatCurrency(tx.amount || 0)}</div>
                          <span className={`pill ${statusKey(tx.status)}`}>{statusLabel(tx.status)}</span>
                        </div>
                      </div>
                    ))}
                    {(userDetailData?.recent_transactions || []).length === 0 && (
                      <div className="empty">No recent transactions found for this user.</div>
                    )}
                  </div>

                  <div className="section-head" style={{ marginTop: "24px" }}>
                    <h3>Referred Users</h3>
                    <span className="muted">
                      {(userDetailData?.referred_users || []).length} users referred
                    </span>
                  </div>
                  <div className="admin-user-recent-list">
                    {(userDetailData?.referred_users || []).map((ref) => (
                      <div className="list-card" key={`ref-${ref.id}`}>
                        <div>
                          <div className="list-title">{ref.referred_name || "No Name"}</div>
                          <div className="muted">{ref.referred_email}</div>
                          {ref.referred_phone && <div className="muted">{ref.referred_phone}</div>}
                          <div className="muted">Joined {formatDate(ref.created_at)}</div>
                        </div>
                        <div className="list-meta">
                          <div className="value">{formatCurrency(ref.reward_amount)} earned</div>
                          <span className={`pill ${statusKey(ref.status)}`}>{statusLabel(ref.status)}</span>
                        </div>
                      </div>
                    ))}
                    {(userDetailData?.referred_users || []).length === 0 && (
                      <div className="empty">No users referred by this user.</div>
                    )}
                  </div>
                </>
              )}
            </div>
            <div className="modal-actions admin-user-actions">
              <button
                className="ghost"
                type="button"
                onClick={() => fetchUserDetails(userDetailData?.user?.id || selectedUser.id)}
                disabled={userDetailBusy}>
                {userDetailBusy ? "Refreshing..." : "Refresh"}
              </button>
              <button
                className="ghost"
                type="button"
                onClick={() => openFund(userDetailData?.user || selectedUser)}>
                Fund Wallet
              </button>
              <button
                className="ghost"
                type="button"
                onClick={() => resetUserPin(userDetailData?.user || selectedUser)}>
                Clear PIN
              </button>
              <button
                className="ghost"
                type="button"
                onClick={() => setUserPin(userDetailData?.user || selectedUser)}>
                Set PIN
              </button>
              <button
                className="ghost danger"
                type="button"
                onClick={() => resetUserPassword(userDetailData?.user || selectedUser)}>
                Reset Password
              </button>
              {(userDetailData?.user?.is_active ?? selectedUser.is_active) ? (
                <button
                  className="ghost danger"
                  type="button"
                  onClick={() => suspendUser(userDetailData?.user || selectedUser)}>
                  Suspend User
                </button>
              ) : (
                <button
                  className="ghost"
                  type="button"
                  onClick={() => activateUser(userDetailData?.user || selectedUser)}>
                  Activate User
                </button>
              )}
              <button
                className="primary"
                type="button"
                onClick={() => {
                  setUserDetailOpen(false);
                  setUserDetailData(null);
                }}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedTx && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal modal-receipt">
            <div className="modal-head">
              <div>
                <div className="label">Platform Receipt</div>
                <h3>{typeLabel(selectedTx.tx_type)}</h3>
              </div>
              <button className="ghost" type="button" onClick={() => setSelectedTx(null)}>
                Close
              </button>
            </div>
            <div className="modal-body">
              <div className="list-card">
                <div>
                  <div className="list-title">{selectedTx.user_email}</div>
                  <div className="muted">{selectedTx.reference}</div>
                  <div className="muted">{formatDate(selectedTx.created_at)}</div>
                </div>
                <div className="list-meta">
                  <div className="value">₦ {formatMoney(selectedTx.amount)}</div>
                  <span className={`pill ${statusKey(selectedTx.status)}`}>{statusLabel(selectedTx.status)}</span>
                </div>
              </div>
              <div className="receipt-grid">
                <div>
                  <div className="label">Network</div>
                  <div>{selectedTx.network || "—"}</div>
                </div>
                <div>
                  <div className="label">Plan</div>
                  <div>{selectedTx.data_plan_code || "—"}</div>
                </div>
                <div>
                  <div className="label">Type</div>
                  <div>{typeLabel(selectedTx.tx_type)}</div>
                </div>
                <div>
                  <div className="label">Status</div>
                  <div>{statusLabel(selectedTx.status)}</div>
                </div>
                <div>
                  <div className="label">External Ref</div>
                  <div>{selectedTx.external_reference || "—"}</div>
                </div>
                <div>
                  <div className="label">Failure Reason</div>
                  <div>{selectedTx.failure_reason || "—"}</div>
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button
                className="ghost"
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(selectedTx.reference || "");
                  showToast("Reference copied.", "success");
                }}>
                Copy Reference
              </button>
              <button className="primary" type="button" onClick={() => setSelectedTx(null)}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {fundOpen && selectedUser && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <div className="modal-head">
              <div>
                <div className="label">Fund Wallet</div>
                <h3>{selectedUser.email}</h3>
              </div>
              <button className="ghost" type="button" onClick={() => setFundOpen(false)}>
                Close
              </button>
            </div>
            <form onSubmit={submitFund} className="form-grid">
              <label>
                Amount (₦)
                <input
                  type="number"
                  min="1"
                  value={fundForm.amount}
                  onChange={(e) => setFundForm({ ...fundForm, amount: e.target.value })}
                />
              </label>
              <label>
                Description
                <input
                  value={fundForm.description}
                  onChange={(e) => setFundForm({ ...fundForm, description: e.target.value })}
                />
              </label>
              <div className="modal-actions">
                <button className="ghost" type="button" onClick={() => setFundOpen(false)} disabled={fundBusy}>
                  Cancel
                </button>
                <button className="primary" type="submit" disabled={fundBusy}>
                  {fundBusy ? "Funding..." : "Fund Wallet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
