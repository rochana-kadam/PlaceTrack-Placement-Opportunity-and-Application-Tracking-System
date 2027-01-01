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
  const shouldShowLoader = (path, options) => !options?.silent && !/\/unread-count(?:$|\?)|\/search(?:$|\?)|\/profile\/photo(?:$|\?)/.test(String(path || ""));
  const isLocalHost = ["127.0.0.1", "localhost", ""].includes(window.location.hostname);
  const base = window.PLACETRACK_API_URL || (isLocalHost ? "http://127.0.0.1:8000/api/v1" : "/api/v1");
  function auth() { try { return JSON.parse(sessionStorage.getItem("placetrack.auth") || "{}"); } catch { return {}; } }
  function handleUnauthorized(path) {
    if (path === "/auth/login" || path === "/auth/register") return;
    try {
      sessionStorage.removeItem("placetrack.auth");
      sessionStorage.removeItem("placetrack.role");
      sessionStorage.removeItem("placetrack.profile");
      sessionStorage.removeItem("placetrack.application.notice");
    } catch {}
    const onPagesDir = /\/pages\//i.test(window.location.pathname || "");
    window.location.replace(onPagesDir ? "../index.html" : "index.html");
  }
  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {}), token = auth().token;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
    const useLoader = shouldShowLoader(path, options);
    if (useLoader) window.PlaceTrackLoader?.show("Loading, please wait…");
    try {
      const response = await fetch(`${base}${path}`, { ...options, headers });
      if (response.status === 204) return null;
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        handleUnauthorized(path);
      }
      if (!response.ok) {
        const detail = data.detail;
        const message = Array.isArray(detail)
          ? detail.map((issue) => {
              const field = Array.isArray(issue.loc) ? issue.loc.at(-1) : "";
              const labels = { fullName: "Full name", collegeEmail: "College email", contactNumber: "Contact number", studentId: "Student ID", course: "Course", academicYear: "Academic year", division: "Division", department: "Department", password: "Password" };
              return `${labels[field] || field || "Request"}: ${issue.msg || "is invalid"}`;
            }).join(" ")
          : (typeof detail === "string" ? detail : "The request could not be completed.");
        throw new Error(message);
      }
      return data;
    } finally {
      if (useLoader) window.PlaceTrackLoader?.hide();
    }
  }
  async function asset(path) {
    const headers = new Headers(); if (auth().token) headers.set("Authorization",`Bearer ${auth().token}`);
    const useLoader = shouldShowLoader(path, {});
    if (useLoader) window.PlaceTrackLoader?.show("Loading file…");
    try {
      const response=await fetch(`${base}${path}`,{headers});
      if (response.status === 401) handleUnauthorized(path);
      if(!response.ok) throw new Error("The file could not be loaded."); return URL.createObjectURL(await response.blob());
    } finally {
      if (useLoader) window.PlaceTrackLoader?.hide();
    }
  }
  const json = (method, body) => ({ method, body:JSON.stringify(body) });
  window.PlaceTrackAPI = { request, asset, login: body => request("/auth/login", json("POST", body)), register: body => request("/auth/register", json("POST", body)), profile: () => request("/student/profile"), updateProfile: body => request("/student/profile", json("PUT", body)), academics: () => request("/student/academics"), updateAcademics: details => request("/student/academics", json("PUT", {details})), skills: () => request("/student/skills"), setSkills: (category, items) => request("/student/skills", json("PUT", {category, items})), certifications: () => request("/student/certifications"), projects: () => request("/student/projects"), dashboard: () => request("/student/dashboard"), opportunities: query => request(`/student/opportunities${query ? `?${query}` : ""}`), savedOpportunities: () => request("/student/saved-opportunities"), applications: () => request("/student/applications"), notifications: () => request("/student/notifications"), unreadCount: () => request("/student/notifications/unread-count"), settings: () => request("/student/settings"), updatePreferences: preferences => request("/student/settings/preferences", json("PUT", {preferences})), changePassword: body => request("/student/settings/password", json("PUT", body)) };
})();
