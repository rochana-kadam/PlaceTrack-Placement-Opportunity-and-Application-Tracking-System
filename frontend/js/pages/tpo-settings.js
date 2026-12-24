(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const PREF_ITEMS = [
    { key: "new_student_applications", label: "New student applications" },
    { key: "coordinator_status_updates", label: "Application status updates by coordinators" },
    { key: "new_opportunity_activity", label: "New opportunity activity" },
    { key: "upcoming_deadlines", label: "Upcoming application deadlines" },
    { key: "student_account_restrictions", label: "Student account restriction updates" },
    { key: "important_announcements", label: "Important placement announcements" },
  ];

  let snapshot = null;
  let notifPrefs = {};

  const errorBox = document.querySelector("#settings-error");
  const profileModal = document.querySelector("#edit-profile-modal");
  const pwModal = document.querySelector("#pw-modal");
  const delModal = document.querySelector("#del-acct-modal");

  function renderToggles() {
    const list = document.querySelector("#notif-pref-list");
    if (!list) return;
    list.innerHTML = PREF_ITEMS.map(
      (item) => `
      <div class="tpo-toggle-row">
        <span>${api.escapeHtml(item.label)}</span>
        <button class="tpo-switch ${notifPrefs[item.key] ? "is-on" : ""}" type="button" role="switch" aria-checked="${Boolean(notifPrefs[item.key])}" data-pref-key="${item.key}"></button>
      </div>`
    ).join("");
  }

  function applySettings(res) {
    snapshot = res;
    notifPrefs = { ...(res.notification_preferences || {}) };
    document.querySelector("#set-name").textContent = res.name || "—";
    document.querySelector("#set-email").textContent = res.email || "—";
    document.querySelector("#set-phone").textContent = res.contact_number || "—";
    document.querySelector("#set-role").textContent = res.role_display || "Training & Placement Officer";
    document.querySelector("#set-inst").textContent = res.institution || "—";

    const admin = res.admin_preferences || {};
    document.querySelector("#pref-year").value = admin.default_academic_year || "2026–2027";
    document.querySelector("#pref-view").value = admin.default_application_view || "All Applications";
    document.querySelector("#pref-rows").value = String(admin.records_per_page || 25);

    document.querySelector("#ep-name").value = res.name || "";
    document.querySelector("#ep-phone").value = res.contact_number || "";
    document.querySelector("#ep-inst").value = res.institution || "";

    const delBtn = document.querySelector("#open-del-acct-modal");
    if (delBtn && res.deletion_requested) {
      delBtn.disabled = true;
      delBtn.textContent = "Requested";
    }
    renderToggles();
  }

  async function loadSettings() {
    try {
      const res = await api.getSettings();
      if (errorBox) errorBox.hidden = true;
      applySettings(res);
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Unable to load settings.";
        errorBox.hidden = false;
      }
    }
  }

  document.addEventListener("click", (e) => {
    const sw = e.target.closest("[data-pref-key]");
    if (!sw) return;
    const key = sw.dataset.prefKey;
    notifPrefs[key] = !notifPrefs[key];
    renderToggles();
  });

  document.querySelector("#open-profile-modal")?.addEventListener("click", () => (profileModal.hidden = false));
  document.querySelector("#close-profile-modal")?.addEventListener("click", () => (profileModal.hidden = true));
  document.querySelector("#cancel-profile-modal")?.addEventListener("click", () => (profileModal.hidden = true));

  document.querySelector("#open-pw-modal")?.addEventListener("click", () => {
    document.querySelector("#pw-form").reset();
    pwModal.hidden = false;
  });
  document.querySelector("#close-pw-modal")?.addEventListener("click", () => (pwModal.hidden = true));
  document.querySelector("#cancel-pw-modal")?.addEventListener("click", () => (pwModal.hidden = true));

  document.querySelector("#open-del-acct-modal")?.addEventListener("click", () => (delModal.hidden = false));
  document.querySelector("#close-del-acct")?.addEventListener("click", () => (delModal.hidden = true));
  document.querySelector("#cancel-del-acct")?.addEventListener("click", () => (delModal.hidden = true));

  document.querySelector("#edit-profile-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const updated = await api.updateProfile({
        name: document.querySelector("#ep-name").value.trim(),
        contact_number: document.querySelector("#ep-phone").value.trim(),
        institution: document.querySelector("#ep-inst").value.trim(),
      });
      const currentUser = api.getUser() || {};
      const nextUser = { ...currentUser, name: updated.name, institution: updated.institution };
      if (api.getToken()) {
        api.saveSession(api.getToken(), nextUser);
      }
      window.dispatchEvent(new CustomEvent("placetrack:profile-updated", { detail: nextUser }));
      applySettings(updated);
      profileModal.hidden = true;
      api.showToast("Profile details updated.");
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#pw-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cur = document.querySelector("#pw-cur").value;
    const nextPw = document.querySelector("#pw-new").value;
    const conf = document.querySelector("#pw-conf").value;
    if (nextPw.length < 6) {
      api.showToast("New password must be at least 6 characters.", "error");
      return;
    }
    if (nextPw !== conf) {
      api.showToast("New password and confirmation do not match.", "error");
      return;
    }
    try {
      await api.changePassword({
        current_password: cur,
        new_password: nextPw,
        confirm_password: conf,
      });
      pwModal.hidden = true;
      api.showToast("Password updated successfully.");
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#save-prefs-btn")?.addEventListener("click", async () => {
    try {
      const updated = await api.updatePreferences({
        notification_preferences: notifPrefs,
        admin_preferences: {
          default_academic_year: document.querySelector("#pref-year").value,
          default_application_view: document.querySelector("#pref-view").value,
          records_per_page: Number(document.querySelector("#pref-rows").value),
        },
      });
      applySettings(updated);
      api.showToast("Preferences saved.");
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#discard-prefs-btn")?.addEventListener("click", () => {
    if (snapshot) applySettings(snapshot);
    api.showToast("Unsaved changes discarded.");
  });

  document.querySelector("#confirm-del-acct")?.addEventListener("click", async () => {
    try {
      const updated = await api.requestAccountDeletion();
      applySettings(updated);
      delModal.hidden = true;
      api.showToast("Account deletion authorization request logged.");
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#set-logout-btn")?.addEventListener("click", async () => {
    await api.logout();
    api.clearSession();
    sessionStorage.removeItem("tpo_demo_dismissed");
    window.location.reload();
  });

  loadSettings();
})();
