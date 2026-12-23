(() => {
  const form = document.querySelector("#forgot-password-form");
  const emailInput = document.querySelector("#reset-email");
  const submitBtn = document.querySelector("#forgot-submit");
  const statusEl = document.querySelector("#forgot-status");

  function showStatus(message, isError = false) {
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
    statusEl.hidden = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    statusEl.hidden = true;
    const email = emailInput.value.trim();
    if (!email || !emailInput.validity.valid) {
      showStatus("Enter a valid email address.", true);
      emailInput.focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting…";
    try {
      const res = await window.PlaceTrackAPI.request("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      showStatus(res?.message || "If an account exists for that email, a reset link has been generated.");
      form.reset();
    } catch (err) {
      showStatus(err.message || "Could not process your request.", true);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Request Reset Link";
    }
  });
})();
