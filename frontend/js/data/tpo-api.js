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

    if (res.status === 401 && !window.location.pathname.endsWith("tpo-login.html")) {
      clearSession();
      window.location.href = "tpo-login.html";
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

  window.PlaceTrackTpoApi = {
    getUser,
    getToken,
    saveSession,
    clearSession,
    escapeHtml,
    showToast,
    login: (email, password) =>
      request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    me: () => request("/auth/me"),
    logout: () => request("/auth/logout", { method: "POST" }).catch(() => {}),
    getDashboard: () => request("/tpo/dashboard"),
    globalSearch: (q) => request(`/tpo/search?q=${encodeURIComponent(q)}`),
    listDrives: () => request("/tpo/drives"),
    createDrive: (payload) =>
      request("/tpo/drives", { method: "POST", body: JSON.stringify(payload) }),
    listNotifications: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return request(`/tpo/notifications${qs ? `?${qs}` : ""}`);
    },
  };
})();
