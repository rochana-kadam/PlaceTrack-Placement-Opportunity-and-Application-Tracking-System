(() => {
  if (!window.PlaceTrackAuth.read().authenticated) return;

  const profileStore = window.PlaceTrackProfile;
  const registrationStore = window.PlaceTrackRegistration;
  const preferenceDefaults = { applicationStatusUpdates:true, interviewAssessmentReminders:true, newPlacementOpportunities:false, importantDeadlineReminders:true };
  const preferences = { ...preferenceDefaults, ...(profileStore.read().settings?.notificationPreferences || {}) };
  const status = document.querySelector("#settings-status");
  let statusTimer;

  function getStudentDetails() {
    const profile = profileStore.read();
    const registration = registrationStore.read();
    const personal = profile.personalDetails || {};
    const registered = registration.personalDetails || {};
    const email = personal.email || registered.collegeEmail || window.PlaceTrackAuth.read().email || "Not provided";
    const emailName = email.includes("@") ? email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "";
    return {
      name:personal.fullName || registered.fullName || emailName || "Student",
      email,
      phone:personal.phone || registered.contactNumber || "Not provided",
    };
  }

  function renderAccountDetails() {
    const student = getStudentDetails();
    document.querySelector("#settings-student-name").textContent = student.name;
    document.querySelector("#settings-student-email").textContent = student.email;
    document.querySelector("#settings-student-phone").textContent = student.phone;
  }

  function showStatus(message) {
    status.textContent = message;
    status.hidden = false;
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => { status.hidden = true; }, 3200);
  }

  renderAccountDetails();
  document.querySelectorAll("[data-preference]").forEach((input) => {
    const key = input.dataset.preference;
    input.checked = Boolean(preferences[key]);
    input.addEventListener("change", () => {
      preferences[key] = input.checked;
      profileStore.save("settings", { notificationPreferences:{ ...preferences } });
      showStatus("Notification preference saved.");
      window.dispatchEvent(new CustomEvent("placetrack:notifications-changed"));
    });
  });

  const passwordDialog = document.querySelector("#password-dialog");
  const passwordForm = document.querySelector("#password-change-form");
  const newPassword = document.querySelector("#new-password");
  const confirmPassword = document.querySelector("#confirm-new-password");
  const passwordStatus = document.querySelector("#password-dialog-status");
  const passwordUpdatedAt = profileStore.read().settings?.security?.passwordUpdatedAt;
  const passwordUpdatedLabel = document.querySelector("#password-updated-label");
  if (passwordUpdatedAt) {
    const updatedDate = new Intl.DateTimeFormat("en-GB", { day:"numeric", month:"short", year:"numeric" }).format(new Date(passwordUpdatedAt));
    passwordUpdatedLabel.textContent = `Last updated ${updatedDate}`;
    passwordUpdatedLabel.hidden = false;
  }

  function clearPasswordError(input, errorId) {
    input.removeAttribute("aria-invalid");
    document.querySelector(errorId).textContent = "";
  }
  function setPasswordError(input, errorId, message) {
    input.setAttribute("aria-invalid", "true");
    document.querySelector(errorId).textContent = message;
  }

  document.querySelector("#open-password-dialog").addEventListener("click", () => {
    passwordStatus.hidden = true;
    passwordForm.reset();
    clearPasswordError(newPassword, "#password-error");
    clearPasswordError(confirmPassword, "#confirm-password-error");
    passwordDialog.showModal();
    newPassword.focus();
  });
  document.querySelectorAll("#password-dialog-close, #password-dialog-cancel").forEach((button) => button.addEventListener("click", () => passwordDialog.close()));
  [newPassword, confirmPassword].forEach((input) => input.addEventListener("input", () => {
    clearPasswordError(input, input === newPassword ? "#password-error" : "#confirm-password-error");
    passwordStatus.hidden = true;
  }));
  passwordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    clearPasswordError(newPassword, "#password-error");
    clearPasswordError(confirmPassword, "#confirm-password-error");
    let firstInvalid = null;
    if (!newPassword.value) {
      setPasswordError(newPassword, "#password-error", "Enter a new password.");
      firstInvalid = newPassword;
    } else if (newPassword.value.length < 8) {
      setPasswordError(newPassword, "#password-error", "Use at least 8 characters.");
      firstInvalid = newPassword;
    } else if (newPassword.value.length > 128) {
      setPasswordError(newPassword, "#password-error", "Use no more than 128 characters.");
      firstInvalid = newPassword;
    }
    if (!confirmPassword.value) {
      setPasswordError(confirmPassword, "#confirm-password-error", "Confirm your new password.");
      firstInvalid ||= confirmPassword;
    } else if (confirmPassword.value !== newPassword.value) {
      setPasswordError(confirmPassword, "#confirm-password-error", "The passwords do not match.");
      firstInvalid ||= confirmPassword;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const timestamp = new Date().toISOString();
    profileStore.save("settings", { security:{ passwordUpdatedAt:timestamp } });
    passwordUpdatedLabel.textContent = `Last updated ${new Intl.DateTimeFormat("en-GB", { day:"numeric", month:"short", year:"numeric" }).format(new Date(timestamp))}`;
    passwordUpdatedLabel.hidden = false;
    passwordForm.reset();
    passwordStatus.textContent = "Password update recorded for this demo. Your password was not stored in the browser.";
    passwordStatus.hidden = false;
  });

  const signOut = () => {
    window.PlaceTrackAuth.signOut();
    window.location.href = "../index.html";
  };
  document.querySelector("#settings-logout").addEventListener("click", signOut);
  const deleteDialog = document.querySelector("#delete-account-dialog");
  const confirmDeleteButton = document.querySelector("#confirm-account-deletion");
  document.querySelector("#settings-delete").addEventListener("click", () => {
    confirmDeleteButton.disabled = false;
    deleteDialog.showModal();
  });
  document.querySelector("#cancel-account-deletion").addEventListener("click", () => deleteDialog.close());
  deleteDialog.addEventListener("click", (event) => {
    if (event.target === deleteDialog) deleteDialog.close();
  });
  confirmDeleteButton.addEventListener("click", () => {
    if (confirmDeleteButton.disabled) return;
    confirmDeleteButton.disabled = true;
    deleteDialog.close();
    showStatus("Confirmation received. Account deletion is not enabled in this demo; no student data was deleted.");
  });
})();
