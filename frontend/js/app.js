const passwordField = document.querySelector("#password");
const passwordToggle = document.querySelector(".password-toggle");
const signInForm = document.querySelector(".credentials");

signInForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!signInForm.reportValidity()) return;

  const email = document.querySelector("#email").value.trim();
  const submit = signInForm.querySelector('[type="submit"]'); submit.disabled = true;
  try {
    const result = await window.PlaceTrackAPI.login({ email, password: passwordField.value });
    const role = result.user.role;
    window.PlaceTrackAuth.signIn(email, role, result.access_token, result.user);
  window.PlaceTrackAuth.setRole(role);
  window.location.href =
    role === "admin"
      ? "pages/admin-dashboard.html"
      : role === "coordinator"
        ? "pages/coordinator-dashboard.html"
        : role === "tpo"
          ? "pages/tpo-dashboard.html"
          : "pages/student-dashboard.html";
  } catch (error) {
    let message = document.querySelector("#login-error");
    if (!message) { message = document.createElement("p"); message.id = "login-error"; message.setAttribute("role", "alert"); signInForm.append(message); }
    message.textContent = error.message;
  } finally { submit.disabled = false; }
});

passwordToggle.addEventListener("click", () => {
  const shouldShowPassword = passwordField.type === "password";

  passwordField.type = shouldShowPassword ? "text" : "password";
  passwordToggle.setAttribute("aria-pressed", String(shouldShowPassword));
  passwordToggle.setAttribute(
    "aria-label",
    shouldShowPassword ? "Hide password" : "Show password",
  );
});
