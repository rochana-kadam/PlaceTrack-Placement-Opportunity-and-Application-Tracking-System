(() => {
  const api = window.PlaceTrackTpoApi;
  const form = document.querySelector("#tpo-login-form");
  const emailInput = document.querySelector("#email");
  const passwordInput = document.querySelector("#password");
  const toggleBtn = document.querySelector("#tpo-password-toggle");
  const submitBtn = document.querySelector("#tpo-login-submit");
  const errorBox = document.querySelector("#tpo-login-error");
  const forgotLink = document.querySelector("#tpo-forgot-link");
  const forgotModal = document.querySelector("#tpo-forgot-modal");
  const closeForgotBtn = document.querySelector("#close-forgot-modal");

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = !msg;
  }

  toggleBtn?.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    toggleBtn.setAttribute("aria-pressed", String(show));
    toggleBtn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });

  forgotLink?.addEventListener("click", () => {
    if (forgotModal) forgotModal.hidden = false;
  });

  closeForgotBtn?.addEventListener("click", () => {
    if (forgotModal) forgotModal.hidden = true;
  });

  forgotModal?.addEventListener("click", (event) => {
    if (event.target === forgotModal) forgotModal.hidden = true;
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && forgotModal && !forgotModal.hidden) {
      forgotModal.hidden = true;
    }
  });

  document.querySelectorAll("[data-demo-email]").forEach((btn) => {
    btn.addEventListener("click", () => {
      emailInput.value = btn.dataset.demoEmail || "";
      passwordInput.value = "Admin@123";
      showError("");
    });
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    showError("");

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) {
      showError("Please enter your institute email and password.");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Signing In...";
    try {
      const res = await api.login(email, password);
      if (res.user?.role !== "tpo") {
        showError("Student accounts use Student Sign In. Please use a TPO account.");
        return;
      }
      api.saveSession(res.access_token, res.user);
      window.location.href = "tpo-dashboard.html";
    } catch (err) {
      if (err.message === "Failed to fetch") {
        showError("Cannot reach the backend API server on port 8000.");
      } else {
        showError(err.message || "Unable to sign in. Please verify your credentials.");
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In";
    }
  });
})();
