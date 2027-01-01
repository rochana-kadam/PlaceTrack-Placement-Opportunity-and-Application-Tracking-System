(async () => {
  const api = window.AdminAPI;
  const auth = window.PlaceTrackAuth;
  if (!api || !auth) return;

  const token = new URLSearchParams(window.location.search).get("token") || "";
  const subtitle = document.querySelector("#invite-subtitle");
  const notice = document.querySelector("#invite-accept-notice");
  const meta = document.querySelector("#invite-meta");
  const form = document.querySelector("#accept-invite-form");
  const submitBtn = document.querySelector("#accept-submit-btn");

  function showNotice(msg, isError = false) {
    notice.textContent = msg;
    notice.classList.toggle("is-error", isError);
    notice.hidden = false;
  }

  function roleLabel(role) {
    return role === "TPO"
      ? "Training & Placement Officer (TPO)"
      : role === "PLACEMENT_COORDINATOR"
        ? "Placement Coordinator"
        : role || "—";
  }

  if (!token) {
    subtitle.textContent = "No invitation token was found in this link.";
    showNotice("Check your email for the complete invitation link or contact an Admin.", true);
    return;
  }

  try {
    const verification = await api.verifyInvite(token);
    if (!verification.valid) {
      subtitle.textContent = `Invitation status: ${verification.status}`;
      showNotice(verification.message || "This invitation link is not valid.", true);
      if (verification.masked_email || verification.target_role) {
        document.querySelector("#meta-email").textContent = verification.masked_email || "—";
        document.querySelector("#meta-role").textContent = roleLabel(verification.target_role);
        document.querySelector("#meta-department").textContent = verification.department || "—";
        document.querySelector("#meta-expires").textContent = api.formatDateTime(verification.expires_at);
        meta.hidden = false;
      }
      return;
    }

    subtitle.textContent = verification.message;
    document.querySelector("#meta-email").textContent = verification.masked_email || "—";
    document.querySelector("#meta-role").textContent = roleLabel(verification.target_role);
    document.querySelector("#meta-department").textContent = verification.department || "—";
    document.querySelector("#meta-expires").textContent = api.formatDateTime(verification.expires_at);
    meta.hidden = false;
    form.hidden = false;
  } catch (err) {
    subtitle.textContent = "Unable to verify invitation.";
    showNotice(err.message || "Could not verify this invitation link.", true);
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    notice.hidden = true;
    const password = document.querySelector("#accept-password").value;
    const confirmPassword = document.querySelector("#accept-confirm-password").value;
    if (password !== confirmPassword) {
      showNotice("Passwords do not match.", true);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Creating account…";
    try {
      const res = await api.acceptInvite({
        token,
        email: document.querySelector("#accept-email").value.trim(),
        full_name: document.querySelector("#accept-name").value.trim(),
        contact_number: document.querySelector("#accept-phone").value.trim(),
        institution: document.querySelector("#accept-institution").value.trim(),
        password,
      });
      const role = res.user.role;
      auth.signIn(res.user.email, role, res.access_token, res.user);
      auth.setRole(role);
      form.hidden = true;
      showNotice("Account created successfully! Redirecting to your dashboard…");
      setTimeout(() => {
        window.location.href =
          role === "tpo"
            ? "tpo-dashboard.html"
            : role === "coordinator"
              ? "coordinator-dashboard.html"
              : role === "admin"
                ? "admin-dashboard.html"
                : "student-dashboard.html";
      }, 900);
    } catch (err) {
      showNotice(err.message || "Could not accept invitation.", true);
      submitBtn.disabled = false;
      submitBtn.textContent = "Create Account & Continue";
    }
  });
})();
