(() => {
  const key = "placetrack.auth";

  function read() {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "{}") || {};
    } catch {
      return {};
    }
  }

  function signIn(email) {
    const session = { authenticated: true, email: String(email || "").trim(), signedInAt: new Date().toISOString() };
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

  window.PlaceTrackAuth = { read, signIn, signOut };
})();
