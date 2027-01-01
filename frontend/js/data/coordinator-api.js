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
  const shouldShowLoader = (path, options) => !options?.silent && !/\/unread-count(?:$|\?)|\/search(?:$|\?)/.test(String(path || ""));
  const isLocalHost = ["127.0.0.1", "localhost", ""].includes(window.location.hostname);
  const DEFAULT_API_BASE = window.PLACETRACK_API_URL || (isLocalHost ? "http://127.0.0.1:8000/api/v1" : "/api/v1");

  function readSession() {
    return window.PlaceTrackAuth?.read?.() || {};
  }

  function clearAndRedirect() {
    window.PlaceTrackAuth?.signOut?.();
    const onPagesDir = /\/pages\//i.test(window.location.pathname || "");
    window.location.replace(onPagesDir ? "../index.html" : "index.html");
  }

  async function request(path, options = {}) {
    const session = readSession();
    const headers = new Headers(options.headers || {});
    if (session.token) {
      headers.set("Authorization", `Bearer ${session.token}`);
    }
    if (options.body && !(options.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }

    const useLoader = shouldShowLoader(path, options);
    if (useLoader) window.PlaceTrackLoader?.show("Loading, please wait…");
    try {
      const res = await fetch(`${DEFAULT_API_BASE}${path}`, { ...options, headers });
      if (res.status === 401) {
        clearAndRedirect();
        throw new Error("Session expired. Please sign in again.");
      }
      if (res.status === 204) return null;

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = data?.detail;
        const message = Array.isArray(detail)
          ? detail.map((d) => d.msg || "Invalid input").join(" ")
          : typeof detail === "string"
            ? detail
            : `Request failed (${res.status})`;
        const err = new Error(message);
        err.status = res.status;
        throw err;
      }
      return data;
    } finally {
      if (useLoader) window.PlaceTrackLoader?.hide();
    }
  }

  async function fetchBlob(path) {
    const session = readSession();
    const headers = {};
    if (session.token) headers.Authorization = `Bearer ${session.token}`;
    window.PlaceTrackLoader?.show("Loading file…");
    try {
      const res = await fetch(`${DEFAULT_API_BASE}${path}`, { headers });
      if (res.status === 401) {
        clearAndRedirect();
        throw new Error("Session expired.");
      }
      if (!res.ok) throw new Error("Unable to load resume file.");
      return res.blob();
    } finally {
      window.PlaceTrackLoader?.hide();
    }
  }

  const json = (method, body) => ({ method, body: JSON.stringify(body) });

  window.CoordinatorAPI = {
    request,
    fetchBlob,
    logout: () => request("/auth/logout", { method: "POST" }).catch(() => {}),
    dashboard: () => request("/coordinator/dashboard"),
    opportunities: () => request("/coordinator/opportunities"),
    opportunityDetail: (id) => request(`/coordinator/opportunities/${encodeURIComponent(id)}`),
    applications: (params = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
      ).toString();
      return request(`/coordinator/applications${qs ? `?${qs}` : ""}`);
    },
    applicationDetail: (id) => request(`/coordinator/applications/${encodeURIComponent(id)}`),
    reviewApplication: (id, payload) =>
      request(`/coordinator/applications/${encodeURIComponent(id)}/status`, json("PATCH", payload)),
    resumeBlob: (id, download = false) =>
      fetchBlob(`/coordinator/applications/${encodeURIComponent(id)}/resume?download=${Boolean(download)}`),
    interviews: () => request("/coordinator/interviews"),
    interviewDetail: (id) => request(`/coordinator/interviews/${encodeURIComponent(id)}`),
    scheduleInterview: (payload) => request("/coordinator/interviews", json("POST", payload)),
    rescheduleInterview: (id, payload) =>
      request(`/coordinator/interviews/${encodeURIComponent(id)}/reschedule`, json("POST", payload)),
    updateInterviewResult: (id, payload) =>
      request(`/coordinator/interviews/${encodeURIComponent(id)}/result`, json("PATCH", payload)),
    cancelInterview: (id) =>
      request(`/coordinator/interviews/${encodeURIComponent(id)}/cancel`, { method: "POST" }),
    supportTickets: () => request("/coordinator/support"),
    supportTicketDetail: (id) => request(`/coordinator/support/${encodeURIComponent(id)}`),
    addSupportResponse: (id, message) =>
      request(`/coordinator/support/${encodeURIComponent(id)}/responses`, json("POST", { message })),
    updateSupportStatus: (id, status) =>
      request(`/coordinator/support/${encodeURIComponent(id)}/status`, json("PATCH", { status })),
    escalateSupportTicket: (id, reason, remarks = "") =>
      request(`/coordinator/support/${encodeURIComponent(id)}/escalate`, json("POST", { reason, remarks })),
    notifications: () => request("/coordinator/notifications"),
    unreadCount: () => request("/coordinator/notifications/unread-count"),
    markNotificationRead: (id) =>
      request(`/coordinator/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" }),
    markAllNotificationsRead: () =>
      request("/coordinator/notifications/read-all", { method: "PATCH" }),
    profile: () => request("/coordinator/profile"),
    updateProfile: (payload) => request("/coordinator/profile", json("PATCH", payload)),
    preferences: () => request("/coordinator/notification-preferences"),
    updatePreferences: (preferences) =>
      request("/coordinator/notification-preferences", json("PATCH", { preferences })),
    changePassword: (payload) => request("/coordinator/password", json("PATCH", payload)),
    requestDeletion: () => request("/coordinator/deletion-request", { method: "POST" }),
  };
})();
