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
    window.PlaceTrackLoader = {
      show(message) {
        active += 1;
        const el = ensure();
        if (!el) return;
        if (message) {
          const text = el.querySelector(".pt-loader-text");
          if (text) text.textContent = message;
        }
        el.classList.add("is-visible");
      },
      hide() {
        active = Math.max(0, active - 1);
        if (active === 0 && overlay) overlay.classList.remove("is-visible");
      },
    };
  }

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
    if (session.token && !options.skipAuth) {
      headers.set("Authorization", `Bearer ${session.token}`);
    }
    if (options.body && !(options.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }

    const useLoader = !options.silent;
    if (useLoader) window.PlaceTrackLoader?.show("Loading, please wait…");
    try {
      const res = await fetch(`${DEFAULT_API_BASE}${path}`, { ...options, headers });
      if (res.status === 401 && !options.skipAuth) {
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

  function escapeHtml(text) {
    return String(text ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function formatDateTime(value) {
    if (!value) return "—";
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) return String(value);
    return dt.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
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
    setTimeout(() => toast.remove(), 4200);
  }

  const json = (method, body) => ({ method, body: JSON.stringify(body) });

  window.AdminAPI = {
    escapeHtml,
    formatDateTime,
    showToast,
    logout: () => request("/auth/logout", { method: "POST", silent: true }).catch(() => {}),
    dashboard: () => request("/admin/dashboard"),
    listInvites: (params = {}, options = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
      ).toString();
      return request(`/admin/invites${qs ? `?${qs}` : ""}`, options);
    },
    createInvite: (payload) => request("/admin/invites", json("POST", payload)),
    revokeInvite: (id) => request(`/admin/invites/${encodeURIComponent(id)}/revoke`, { method: "POST" }),
    resendInvite: (id) => request(`/admin/invites/${encodeURIComponent(id)}/resend`, { method: "POST" }),
    listStaff: () => request("/admin/staff"),
    updateStaffStatus: (id, is_active) =>
      request(`/admin/staff/${encodeURIComponent(id)}/status`, json("PATCH", { is_active })),
    notifications: (params = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
      ).toString();
      return request(`/admin/notifications${qs ? `?${qs}` : ""}`);
    },
    unreadCount: () =>
      request("/admin/notifications?tab=unread&page_size=1", { silent: true })
        .then((res) => res?.counts?.unread ?? 0),
    markNotificationRead: (id) =>
      request(`/admin/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" }),
    markAllNotificationsRead: () =>
      request("/admin/notifications/read-all", { method: "POST" }),
    settings: () => request("/admin/settings"),
    updateProfile: (payload) => request("/admin/settings/profile", json("PUT", payload)),
    changePassword: (payload) => request("/admin/settings/password", json("PUT", payload)),
    verifyInvite: (token) =>
      request(`/invites/verify?token=${encodeURIComponent(token)}`, { skipAuth: true }),
    acceptInvite: (payload) =>
      request("/invites/accept", { ...json("POST", payload), skipAuth: true }),
  };
})();
