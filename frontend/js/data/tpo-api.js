(() => {
  const DEFAULT_API_BASE = "http://127.0.0.1:8000/api/v1";
  const TOKEN_KEY = "placetrack_token";
  const USER_KEY = "placetrack_user";

  function getApiBase() {
    return localStorage.getItem("placetrack_api_url") || DEFAULT_API_BASE;
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function request(path, options = {}) {
    const token = getToken();
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${getApiBase()}${path}`, {
      ...options,
      headers,
    });

    if (res.status === 401 && !window.location.pathname.endsWith("index.html")) {
      clearSession();
      window.location.href = "../index.html";
      throw new Error("Session expired. Please sign in again.");
    }

    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        if (body && body.detail) detail = body.detail;
      } catch {
        // Ignore invalid JSON error payload
      }
      const err = new Error(detail);
      err.status = res.status;
      throw err;
    }

    if (res.status === 204) return null;
    return res.json();
  }

  async function requestBlob(path) {
    const token = getToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(`${getApiBase()}${path}`, { headers });
    if (!res.ok) {
      throw new Error(`Download failed (${res.status})`);
    }
    return res.blob();
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function showToast(message, type = "success") {
    let stack = document.querySelector(".tpo-toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "tpo-toast-stack";
      document.body.appendChild(stack);
    }
    const toast = document.createElement("div");
    toast.className = `tpo-toast ${type === "error" ? "tpo-toast--error" : ""}`;
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => toast.remove(), 3800);
  }

  function formatDate(value) {
    if (!value) return "—";
    const dt = String(value).includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
    return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function pillClass(status) {
    const key = String(status || "").toLowerCase().replace(/\s+/g, "-");
    return `tpo-pill tpo-pill--${key}`;
  }

  function buildQuery(params = {}) {
    const clean = Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    );
    const qs = new URLSearchParams(clean).toString();
    return qs ? `?${qs}` : "";
  }

  window.PlaceTrackTpoApi = {
    getUser,
    getToken,
    saveSession,
    clearSession,
    escapeHtml,
    showToast,
    formatDate,
    pillClass,
    login: (email, password) =>
      request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    me: () => request("/auth/me"),
    logout: () => request("/auth/logout", { method: "POST" }).catch(() => {}),
    getDashboard: () => request("/tpo/dashboard"),
    globalSearch: (q) => request(`/tpo/search?q=${encodeURIComponent(q)}`),
    listCompanies: (params) => request(`/tpo/companies${buildQuery(params)}`),
    createCompany: (payload) =>
      request("/tpo/companies", { method: "POST", body: JSON.stringify(payload) }),
    updateCompany: (id, payload) =>
      request(`/tpo/companies/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteCompany: (id) => request(`/tpo/companies/${id}`, { method: "DELETE" }),
    listOpportunities: (params) => request(`/tpo/opportunities${buildQuery(params)}`),
    getOpportunity: (id) => request(`/tpo/opportunities/${id}`),
    createOpportunity: (payload) =>
      request("/tpo/opportunities", { method: "POST", body: JSON.stringify(payload) }),
    updateOpportunity: (id, payload) =>
      request(`/tpo/opportunities/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    changeOpportunityStatus: (id, status) =>
      request(`/tpo/opportunities/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    verifyOpportunity: (id, is_verified) =>
      request(`/tpo/opportunities/${id}/verify`, {
        method: "PATCH",
        body: JSON.stringify({ is_verified }),
      }),
    getEligibleStudents: (id) => request(`/tpo/opportunities/${id}/eligible-students`),
    deleteOpportunity: (id) => request(`/tpo/opportunities/${id}`, { method: "DELETE" }),
    listDrives: () => request("/tpo/drives"),
    createDrive: (payload) =>
      request("/tpo/drives", { method: "POST", body: JSON.stringify(payload) }),
    updateDrive: (id, payload) =>
      request(`/tpo/drives/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    deleteDrive: (id) => request(`/tpo/drives/${id}`, { method: "DELETE" }),
    listApplications: (params) => request(`/tpo/applications${buildQuery(params)}`),
    getApplicationDetail: (id) => request(`/tpo/applications/${id}`),
    updateApplicationStatus: (id, payload) =>
      request(`/tpo/applications/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    fetchResumeBlob: (id, download = false) =>
      requestBlob(`/tpo/applications/${id}/resume?download=${Boolean(download)}`),
    listStudents: (params) => request(`/tpo/students${buildQuery(params)}`),
    getStudentDetail: (id) => request(`/tpo/students/${id}`),
    createStudent: (payload) =>
      request("/tpo/students", { method: "POST", body: JSON.stringify(payload) }),
    updateStudent: (id, payload) =>
      request(`/tpo/students/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
    getStudentApplications: (id) => request(`/tpo/students/${id}/applications`),
    listNotifications: (params = {}) => request(`/tpo/notifications${buildQuery(params)}`),
    markNotificationRead: (id) => request(`/tpo/notifications/${id}/read`, { method: "PATCH" }),
    markAllNotificationsRead: () => request("/tpo/notifications/read-all", { method: "POST" }),
    deleteNotification: (id) => request(`/tpo/notifications/${id}`, { method: "DELETE" }),
    getReports: (academic_year) => request(`/tpo/reports${buildQuery({ academic_year })}`),
    exportReportCsv: (reportType, academic_year) =>
      requestBlob(`/tpo/reports/export/${reportType}${buildQuery({ academic_year })}`),
    listAuditLogs: (params = {}) => request(`/tpo/audit-logs${buildQuery(params)}`),
    getSettings: () => request("/tpo/settings"),
    updateProfile: (payload) =>
      request("/tpo/settings/profile", { method: "PUT", body: JSON.stringify(payload) }),
    changePassword: (payload) =>
      request("/tpo/settings/password", { method: "PUT", body: JSON.stringify(payload) }),
    updatePreferences: (payload) =>
      request("/tpo/settings/preferences", { method: "PUT", body: JSON.stringify(payload) }),
    requestAccountDeletion: () =>
      request("/tpo/settings/deletion-request", { method: "POST" }),
  };
})();
