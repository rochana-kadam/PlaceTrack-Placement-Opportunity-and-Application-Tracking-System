(() => {
  const api = window.AdminAPI;
  if (!api) return;

  const noticeEl = document.querySelector("#admin-settings-notice");
  const noticeTextEl = document.querySelector("#admin-settings-notice-text");
  const noticeCloseBtn = document.querySelector("#admin-notice-close");
  const saveProfileBtn = document.querySelector("#admin-save-profile-btn");
  const updatePwBtn = document.querySelector("#admin-update-pw-btn");

  function initials(name) {
    const parts = String(name || "AD").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "AD";
    return parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : parts[0].slice(0, 2).toUpperCase();
  }

  function showNotice(msg, isError = false) {
    if (!noticeEl) return;
    if (noticeTextEl) {
      noticeTextEl.textContent = msg;
    } else {
      noticeEl.textContent = msg;
    }
    noticeEl.classList.toggle("is-error", isError);
    noticeEl.hidden = false;
    noticeEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function hideNotice() {
    if (noticeEl) noticeEl.hidden = true;
  }

  function syncHero(data) {
    const name = data?.name || "PlaceTrack Admin";
    const email = data?.email || "—";
    const roleDisplay = data?.role_display || "System Administrator";
    const avatarEl = document.querySelector("#admin-settings-avatar");
    const heroNameEl = document.querySelector("#admin-hero-name");
    const heroEmailEl = document.querySelector("#admin-hero-email");
    const heroRoleEl = document.querySelector("#admin-hero-role");
    if (avatarEl) avatarEl.textContent = initials(name);
    if (heroNameEl) heroNameEl.textContent = name;
    if (heroEmailEl) heroEmailEl.textContent = email;
    if (heroRoleEl) heroRoleEl.textContent = roleDisplay;
  }

  noticeCloseBtn?.addEventListener("click", hideNotice);

  // Show/hide password toggles
  document.querySelectorAll(".admin-pw-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;
      const revealing = input.type === "password";
      input.type = revealing ? "text" : "password";
      btn.textContent = revealing ? "Hide" : "Show";
      btn.setAttribute("aria-label", revealing ? "Hide password" : "Show password");
    });
  });

  api.settings()
    .then((data) => {
      document.querySelector("#admin-name").value = data.name || "";
      document.querySelector("#admin-email").value = data.email || "";
      document.querySelector("#admin-phone").value = data.contact_number || "";
      document.querySelector("#admin-institution").value = data.institution || "";
      syncHero(data);
    })
    .catch((err) => showNotice(err.message || "Failed to load settings.", true));

  document.querySelector("#admin-profile-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    hideNotice();
    const name = document.querySelector("#admin-name").value.trim();
    if (!name) {
      showNotice("Full Name is required.", true);
      document.querySelector("#admin-name").focus();
      return;
    }

    const originalLabel = saveProfileBtn.textContent;
    saveProfileBtn.disabled = true;
    saveProfileBtn.textContent = "Saving…";
    try {
      const updated = await api.updateProfile({
        name,
        contact_number: document.querySelector("#admin-phone").value.trim(),
        institution: document.querySelector("#admin-institution").value.trim(),
      });
      const session = window.PlaceTrackAuth.read();
      window.PlaceTrackAuth.signIn(
        session.email,
        session.role,
        session.token,
        { ...(session.user || {}), name: updated.name, institution: updated.institution }
      );
      syncHero(updated);
      window.dispatchEvent(new CustomEvent("placetrack:admin-profile-updated", { detail: updated }));
      showNotice("Profile updated successfully.");
    } catch (err) {
      showNotice(err.message || "Could not save profile.", true);
    } finally {
      saveProfileBtn.disabled = false;
      saveProfileBtn.textContent = originalLabel;
    }
  });

  document.querySelector("#admin-password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    hideNotice();
    const currentPassword = document.querySelector("#admin-current-pw").value;
    const newPassword = document.querySelector("#admin-new-pw").value;
    const confirmPassword = document.querySelector("#admin-confirm-pw").value;

    if (!currentPassword) {
      showNotice("Please enter your current password.", true);
      document.querySelector("#admin-current-pw").focus();
      return;
    }
    if (newPassword.length < 8) {
      showNotice("New password must be at least 8 characters long.", true);
      document.querySelector("#admin-new-pw").focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      showNotice("New password and confirmation do not match.", true);
      document.querySelector("#admin-confirm-pw").focus();
      return;
    }

    const originalLabel = updatePwBtn.textContent;
    updatePwBtn.disabled = true;
    updatePwBtn.textContent = "Updating…";
    try {
      await api.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      event.target.reset();
      document.querySelectorAll(".admin-pw-toggle").forEach((btn) => {
        const input = document.getElementById(btn.getAttribute("data-target"));
        if (input) input.type = "password";
        btn.textContent = "Show";
        btn.setAttribute("aria-label", "Show password");
      });
      showNotice("Password updated successfully.");
    } catch (err) {
      showNotice(err.message || "Could not update password.", true);
    } finally {
      updatePwBtn.disabled = false;
      updatePwBtn.textContent = originalLabel;
    }
  });
})();
