(() => {
  const form = document.querySelector("#reset-password-form");
  const tokenInput = document.querySelector("#reset-token");
  const newPasswordInput = document.querySelector("#new-password");
  const confirmPasswordInput = document.querySelector("#confirm-password");
  const submitBtn = document.querySelector("#reset-submit");
  const statusEl = document.querySelector("#reset-status");

  const urlToken = new URLSearchParams(window.location.search).get("token") || "";
  if (urlToken) tokenInput.value = urlToken;

  document.querySelectorAll(".auth-password-toggle").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const target = document.getElementById(toggle.dataset.passwordTarget);
      if (!target) return;
      const shouldShow = target.type === "password";
      target.type = shouldShow ? "text" : "password";
      toggle.setAttribute("aria-pressed", String(shouldShow));
      toggle.setAttribute("aria-label", shouldShow ? "Hide password" : "Show password");
    });
  });

  function showStatus(message, isError = false) {
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
    statusEl.hidden = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    statusEl.hidden = true;

    const token = tokenInput.value.trim();
    const newPassword = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (!token) {
      showStatus("Enter your password reset token.", true);
      tokenInput.focus();
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      showStatus("New password must be between 8 and 128 characters.", true);
      newPasswordInput.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      showStatus("Passwords do not match.", true);
      confirmPasswordInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Updating…";
    try {
      const res = await window.PlaceTrackAPI.request("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      showStatus(res?.message || "Password updated successfully. You can now sign in.");
      form.reset();
    } catch (err) {
      showStatus(err.message || "Could not reset password.", true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Update Password";
    }
  });
})();
