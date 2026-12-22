(() => {
  const key = "placetrack.auth";

  function read() {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "{}") || {};
    } catch {
      return {};
    }
  }

  function signIn(email, role = "student") {
    const session = { authenticated: true, email: String(email || "").trim(), role, signedInAt: new Date().toISOString() };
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

  window.PlaceTrackAuth = { read, signIn, signOut, setRole, role };
})();
