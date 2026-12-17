(() => {
  const storageKey = "placetrack.profile";

  function read() {
    try {
      return JSON.parse(sessionStorage.getItem(storageKey) || "{}") || {};
    } catch {
      return {};
    }
  }

  function save(section, values) {
    const profile = read();
    profile[section] = {
      ...(profile[section] || {}),
      ...values,
    };

    try {
      sessionStorage.setItem(storageKey, JSON.stringify(profile));
    } catch {
      // Keep the profile form usable if session storage is unavailable.
    }

    return profile;
  }

  function markSectionSaved(section) {
    const profile = read();
    const savedSections = new Set(profile.savedSections || []);
    savedSections.add(section);

    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ ...profile, savedSections: [...savedSections] }),
      );
    } catch {
      // The current page still works without persistence.
    }

    return [...savedSections];
  }

  function unmarkSectionSaved(section) {
    const profile = read();
    const savedSections = (profile.savedSections || []).filter((savedSection) => savedSection !== section);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ ...profile, savedSections }));
    } catch {
      // The current page remains usable if session storage is unavailable.
    }
    return savedSections;
  }

  function openFileDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("This browser cannot store the selected file between pages."));
        return;
      }
      const request = indexedDB.open("placetrack-profile-files", 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("files")) {
          request.result.createObjectStore("files");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open profile file storage."));
    });
  }

  async function saveResumeFile(file) {
    const database = await openFileDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("files", "readwrite");
      transaction.objectStore("files").put(file, "resume");
      transaction.oncomplete = () => { database.close(); resolve(true); };
      transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Could not save the resume file.")); };
      transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Resume file storage was interrupted.")); };
    });
  }

  async function readResumeFile() {
    const database = await openFileDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("files", "readonly");
      const request = transaction.objectStore("files").get("resume");
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error("Could not read the saved resume file."));
      transaction.oncomplete = () => database.close();
      transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Could not read the saved resume file.")); };
    });
  }

  async function clearResumeFile() {
    const database = await openFileDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("files", "readwrite");
      transaction.objectStore("files").delete("resume");
      transaction.oncomplete = () => { database.close(); resolve(true); };
      transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Could not remove the saved resume file.")); };
      transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Resume file removal was interrupted.")); };
    });
  }

  window.PlaceTrackProfile = { read, save, markSectionSaved, unmarkSectionSaved, saveResumeFile, readResumeFile, clearResumeFile };
})();
