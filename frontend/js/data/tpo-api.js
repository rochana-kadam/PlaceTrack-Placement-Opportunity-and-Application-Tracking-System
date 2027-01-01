(() => {
  if (!window.PlaceTrackLoader && typeof document !== "undefined") {
    let active = 0;
    let overlay = null;
    const ensure = () => {
      if (overlay || !document.body) return overlay;
      overlay = document.createElement("div");
      overlay.className = "pt-loader-overlay";
      overlay.setAttribute("role", "status");
      overlay.setAttribute("aria-live", "polite");
      overlay.innerHTML = '<div class="pt-loader-card"><span class="pt-loader-spinner" aria-hidden="true"></span><p class="pt-loader-text">Loading, please wait…</p></div>';
      document.body.appendChild(overlay);
      return overlay;
    };
    const show = (message) => {
      active += 1;
      const el = ensure();
      if (!el) return;
      if (message) {
        const text = el.querySelector(".pt-loader-text");
        if (text) text.textContent = message;
      }
      el.classList.add("is-visible");
    };
    const hide = () => {
      active = Math.max(0, active - 1);
      if (active === 0 && overlay) overlay.classList.remove("is-visible");
    };
    window.PlaceTrackLoader = { show, hide };
  }
  const shouldShowLoader = (path, options) => !options?.silent && !/\/search(?:$|\?)|\/auth\/me(?:$|\?)/.test(String(path || ""));
  const isLocalHost = ["127.0.0.1", "localhost", ""].includes(window.location.hostname);
  const DEFAULT_API_BASE = isLocalHost ? "http://127.0.0.1:8000/api/v1" : "/api/v1";
  const TOKEN_KEY = "placetrack_token";
  const USER_KEY = "placetrack_user";

  function getApiBase() {
    return localStorage.getItem("placetrack_api_url") || window.PLACETRACK_API_URL || DEFAULT_API_BASE;
  }

  function getToken() {
    const shared = window.PlaceTrackAuth?.read?.();
    if (shared?.authenticated && shared?.token && (!shared.role || shared.role === "tpo")) {
      return shared.token;
    }
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function getUser() {
    const shared = window.PlaceTrackAuth?.read?.();
    if (shared?.authenticated && shared?.token && shared?.user) {
      return shared.user;
    }
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(token, user) {
    if (window.PlaceTrackAuth?.signIn && user?.email) {
      window.PlaceTrackAuth.signIn(user.email, user.role || "tpo", token, user);
    }
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    window.PlaceTrackAuth?.signOut?.();
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function request(path, options = {}, fallbackFn) {
    const token = getToken();
    const method = String(options.method || "GET").toUpperCase();
    const isRead = method === "GET";
    if (!token && fallbackFn) {
      return fallbackFn();
    }

    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const useLoader = shouldShowLoader(path, options) && !/tab=unread&page_size=1/.test(String(path || ""));
    if (useLoader) window.PlaceTrackLoader?.show("Loading, please wait…");
    try {
      const res = await fetch(`${getApiBase()}${path}`, { ...options, headers });
      if (res.status === 401) {
        clearSession();
        window.dispatchEvent(new CustomEvent("placetrack:auth-required"));
        throw new Error("Session expired. Please sign in to the MySQL backend again.");
      }
      if (!res.ok) {
        let detail = `Request failed (${res.status})`;
        try {
          const body = await res.json();
          if (body && body.detail) detail = body.detail;
        } catch {
          // Keep default error text
        }
        const err = new Error(detail);
        err.status = res.status;
        throw err;
      }
      if (res.status === 204) return null;
      return res.json();
    } catch (err) {
      // Never silently fake database writes in localStorage when authenticated
      if ((err.message === "Failed to fetch" || err.name === "TypeError")) {
        if (!token && isRead && fallbackFn) return fallbackFn();
        throw new Error("Cannot reach FastAPI backend on port 8000. Changes were NOT saved to MySQL.");
      }
      throw err;
    } finally {
      if (useLoader) window.PlaceTrackLoader?.hide();
    }
  }

  async function requestBlob(path, fallbackCsvFn) {
    const token = getToken();
    if (!token && fallbackCsvFn) return fallbackCsvFn();
    window.PlaceTrackLoader?.show("Loading file…");
    try {
      const res = await fetch(`${getApiBase()}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      return res.blob();
    } catch (err) {
      if ((err.message === "Failed to fetch" || err.name === "TypeError") && fallbackCsvFn) {
        return fallbackCsvFn();
      }
      throw err;
    } finally {
      window.PlaceTrackLoader?.hide();
    }
  }

  const store = () => window.PlaceTrackTpoStore;

  function makeFallbackCsv(reportType, academicYear) {
    const s = store();
    if (!s) return new Blob([""], { type: "text/csv" });
    let rows = [];
    if (reportType === "students") {
      const items = s.listStudents({ academic_year: academicYear, page_size: 200 }).items;
      rows = [["Code", "Name", "Course", "Grad%", "Status"], ...items.map((x) => [x.student_code, x.name, x.course, x.grad_pct, x.placement_status])];
    } else if (reportType === "companies") {
      const items = s.listCompanies();
      rows = [["Company", "Industry", "Opportunities"], ...items.map((c) => [c.name, c.industry || "", c.opportunities_count])];
    } else {
      const items = s.listApplications({ page_size: 200 }).items;
      rows = [["Code", "Student", "Company", "Role", "Status"], ...items.map((a) => [a.application_code, a.student_name, a.company_name, a.job_title, a.status])];
    }
    return new Blob([`\ufeff${rows.map((r) => r.join(",")).join("\n")}`], { type: "text/csv;charset=utf-8" });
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
    setTimeout(() => toast.remove(), 3600);
  }

  function formatDate(value) {
    if (!value) return "—";
    const dt = String(value).includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
    return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function pillClass(status) {
    return `tpo-pill tpo-pill--${String(status || "").toLowerCase().replace(/\s+/g, "-")}`;
  }

  function buildQuery(params = {}) {
    const clean = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
    const qs = new URLSearchParams(clean).toString();
    return qs ? `?${qs}` : "";
  }

  window.PlaceTrackTpoApi = {
    getUser,
    getToken,
    saveSession,
    clearSession,
    checkHealth: () =>
      fetch(`${getApiBase().replace(/\/api\/v1\/?$/, "")}/health`)
        .then((res) => res.ok)
        .catch(() => false),
    escapeHtml,
    showToast,
    formatDate,
    pillClass,
    login: (email, password) =>
      request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
    me: () => request("/auth/me"),
    logout: () => request("/auth/logout", { method: "POST" }).catch(() => {}),
    getDashboard: () => request("/tpo/dashboard", {}, () => store()?.getDashboard()),
    globalSearch: (q) => request(`/tpo/search?q=${encodeURIComponent(q)}`, {}, () => store()?.globalSearch(q)),
    listCompanies: (params) => request(`/tpo/companies${buildQuery(params)}`, {}, () => store()?.listCompanies(params)),
    createCompany: (payload) => request("/tpo/companies", { method: "POST", body: JSON.stringify(payload) }, () => store()?.createCompany(payload)),
    updateCompany: (id, payload) => request(`/tpo/companies/${id}`, { method: "PUT", body: JSON.stringify(payload) }, () => store()?.updateCompany(id, payload)),
    deleteCompany: (id) => request(`/tpo/companies/${id}`, { method: "DELETE" }, () => store()?.deleteCompany(id)),
    listOpportunities: (params) => request(`/tpo/opportunities${buildQuery(params)}`, {}, () => store()?.listOpportunities(params)),
    getOpportunity: (id) => request(`/tpo/opportunities/${id}`, {}, () => store()?.getOpportunity(id)),
    createOpportunity: (payload) => request("/tpo/opportunities", { method: "POST", body: JSON.stringify(payload) }, () => store()?.createOpportunity(payload)),
    updateOpportunity: (id, payload) => request(`/tpo/opportunities/${id}`, { method: "PUT", body: JSON.stringify(payload) }, () => store()?.updateOpportunity(id, payload)),
    changeOpportunityStatus: (id, status) => request(`/tpo/opportunities/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }, () => store()?.changeOpportunityStatus(id, status)),
    verifyOpportunity: (id, is_verified) => request(`/tpo/opportunities/${id}/verify`, { method: "PATCH", body: JSON.stringify({ is_verified }) }, () => store()?.verifyOpportunity(id, is_verified)),
    getEligibleStudents: (id) => request(`/tpo/opportunities/${id}/eligible-students`, {}, () => store()?.getEligibleStudents(id)),
    listCoordinators: () => request("/tpo/coordinators"),
    getOpportunityCoordinators: (id) => request(`/tpo/opportunities/${id}/coordinators`),
    assignOpportunityCoordinators: (id, coordinator_ids) =>
      request(`/tpo/opportunities/${id}/coordinators`, {
        method: "PUT",
        body: JSON.stringify({ coordinator_ids }),
      }),
    deleteOpportunity: (id) => request(`/tpo/opportunities/${id}`, { method: "DELETE" }, () => store()?.deleteOpportunity(id)),
    listDrives: () => request("/tpo/drives", {}, () => store()?.listDrives()),
    createDrive: (payload) => request("/tpo/drives", { method: "POST", body: JSON.stringify(payload) }, () => store()?.createDrive(payload)),
    updateDrive: (id, payload) => request(`/tpo/drives/${id}`, { method: "PUT", body: JSON.stringify(payload) }, () => store()?.updateDrive(id, payload)),
    deleteDrive: (id) => request(`/tpo/drives/${id}`, { method: "DELETE" }, () => store()?.deleteDrive(id)),
    listApplications: (params) => request(`/tpo/applications${buildQuery(params)}`, {}, () => store()?.listApplications(params)),
    getApplicationDetail: (id) => request(`/tpo/applications/${id}`, {}, () => store()?.getApplicationDetail(id)),
    updateApplicationStatus: (id, payload) => request(`/tpo/applications/${id}/status`, { method: "PATCH", body: JSON.stringify(payload) }, () => store()?.updateApplicationStatus(id, payload)),
    fetchResumeBlob: (id, download = false) =>
      requestBlob(`/tpo/applications/${id}/resume?download=${Boolean(download)}`, () =>
        new Blob(["PlaceTrack Sample Resume PDF Placeholder"], { type: "application/pdf" })
      ),
    listStudents: (params) => request(`/tpo/students${buildQuery(params)}`, {}, () => store()?.listStudents(params)),
    getStudentDetail: (id) => request(`/tpo/students/${id}`),
    createStudent: (payload) => request("/tpo/students", { method: "POST", body: JSON.stringify(payload) }, () => store()?.createStudent(payload)),
    updateStudent: (id, payload) => request(`/tpo/students/${id}`, { method: "PUT", body: JSON.stringify(payload) }, () => store()?.updateStudent(id, payload)),
    getStudentApplications: (id) => request(`/tpo/students/${id}/applications`, {}, () => store()?.getStudentApplications(id)),
    listNotifications: (params = {}) => request(`/tpo/notifications${buildQuery(params)}`, {}, () => store()?.listNotifications(params)),
    markNotificationRead: (id) => request(`/tpo/notifications/${id}/read`, { method: "PATCH" }, () => store()?.markNotificationRead(id)),
    markAllNotificationsRead: () => request("/tpo/notifications/read-all", { method: "POST" }, () => store()?.markAllNotificationsRead()),
    deleteNotification: (id) => request(`/tpo/notifications/${id}`, { method: "DELETE" }, () => store()?.deleteNotification(id)),
    getReports: (academic_year, placement_status) =>
      request(`/tpo/reports${buildQuery({ academic_year, placement_status })}`, {}, () => store()?.getReports(academic_year, placement_status)),
    exportReportCsv: (reportType, academic_year, placement_status) =>
      requestBlob(`/tpo/reports/export/${reportType}${buildQuery({ academic_year, placement_status })}`, () =>
        makeFallbackCsv(reportType, academic_year)
      ),
    listAuditLogs: (params = {}) => request(`/tpo/audit-logs${buildQuery(params)}`, {}, () => store()?.listAuditLogs(params)),
    getSettings: () => request("/tpo/settings", {}, () => store()?.getSettings()),
    updateProfile: (payload) => request("/tpo/settings/profile", { method: "PUT", body: JSON.stringify(payload) }, () => store()?.updateProfile(payload)),
    changePassword: (payload) => request("/tpo/settings/password", { method: "PUT", body: JSON.stringify(payload) }, () => ({ ok: true })),
    updatePreferences: (payload) => request("/tpo/settings/preferences", { method: "PUT", body: JSON.stringify(payload) }, () => store()?.updatePreferences(payload)),
    requestAccountDeletion: () => request("/tpo/settings/deletion-request", { method: "POST" }, () => store()?.requestAccountDeletion()),
    exportStudentsCsv: (params = {}) => requestBlob(`/tpo/students/export${buildQuery(params)}`),
    downloadStudentImportTemplate: () => requestBlob("/tpo/students/import-template"),
    importStudentsCsv: (payload) =>
      request("/tpo/students/import-csv", { method: "POST", body: JSON.stringify(payload) }),
    recalculateStudentEligibility: () =>
      request("/tpo/students/recalculate-eligibility", { method: "POST" }),
    bulkUpdateApplicationStatus: (payload) =>
      request("/tpo/applications/bulk-status", { method: "PATCH", body: JSON.stringify(payload) }),
    exportApplicationsCsv: (params = {}) => requestBlob(`/tpo/applications/export${buildQuery(params)}`),
    exportOpportunitiesCsv: (params = {}) => requestBlob(`/tpo/opportunities/export${buildQuery(params)}`),
    exportDrivesCsv: (params = {}) => requestBlob(`/tpo/drives/export${buildQuery(params)}`),
    closeExpiredOpportunities: () => request("/tpo/opportunities/close-expired", { method: "POST" }),
    getReportAnalytics: (academic_year) => request(`/tpo/reports/analytics${buildQuery({ academic_year })}`),
    scanUpcomingDeadlines: (days_ahead = 7) =>
      request(`/tpo/notifications/scan-deadlines${buildQuery({ days_ahead })}`, { method: "POST" }),
    exportAuditLogsCsv: (params = {}) => requestBlob(`/tpo/audit-logs/export${buildQuery(params)}`),
  };
})();
