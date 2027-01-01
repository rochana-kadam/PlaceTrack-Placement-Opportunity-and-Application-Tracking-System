(() => {
  const key = "placetrack.auth";

  function read() {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "{}") || {};
    } catch {
      return {};
    }
  }

  function signIn(email, role = "student", token = "", user = null) {
    const session = { authenticated: true, email: String(email || "").trim(), role, token, user, signedInAt: new Date().toISOString() };
    try {
      sessionStorage.setItem(key, JSON.stringify(session));
    } catch {
      // Keep the login flow usable if session storage is unavailable.
    }
    return session;
  }

  function signOut() {
    try {
      sessionStorage.removeItem(key);
      sessionStorage.removeItem("placetrack.role");
      sessionStorage.removeItem("placetrack.profile");
      sessionStorage.removeItem("placetrack.application.notice");
      localStorage.removeItem("placetrack-registration");
    } catch {
      // The login screen remains reachable even if storage is unavailable.
    }
  }

  function setRole(role) {
    const session = read();
    session.role = role;
    try { sessionStorage.setItem(key, JSON.stringify(session)); } catch {}
    try { sessionStorage.setItem("placetrack.role", role); } catch {}
  }
  function role() { return read().role || (() => { try { return sessionStorage.getItem("placetrack.role") || "student"; } catch { return "student"; } })(); }

  function requireStudentSession(loginPath = "../index.html") {
    const session = read();
    if (!session.authenticated || !session.token) {
      signOut();
      window.location.replace(loginPath);
      return false;
    }
    if (session.role && session.role !== "student") {
      const target = session.role === "admin"
        ? "admin-dashboard.html"
        : session.role === "coordinator"
          ? "coordinator-dashboard.html"
          : session.role === "tpo"
            ? "tpo-dashboard.html"
            : loginPath;
      window.location.replace(target);
      return false;
    }
    return true;
  }

  window.PlaceTrackAuth = { read, signIn, signOut, setRole, role, requireStudentSession };
})();
