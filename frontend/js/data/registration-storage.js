(() => {
  const storageKey = "placetrack-registration";

  function read() {
    try {
      const value = JSON.parse(window.localStorage.getItem(storageKey) || "{}");
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  }

  function save(section, details) {
    const registration = read();
    registration[section] = details;

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(registration));
    } catch {
      // Navigation should remain available when browser storage is unavailable.
    }
  }

  function clear() {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Navigation should remain available when browser storage is unavailable.
    }
  }

  window.PlaceTrackRegistration = { read, save, clear };
})();
