const passwordField = document.querySelector("#password");
const passwordToggle = document.querySelector(".password-toggle");
const signInForm = document.querySelector(".credentials");

signInForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!signInForm.reportValidity()) return;

  // Frontend-only sign-in state. Passwords are never persisted.
  const email = document.querySelector("#email").value.trim();
  const role = /coordinator/.test(email.toLowerCase()) ? "coordinator" : /tpo|placement/.test(email.toLowerCase()) ? "tpo" : "student";
  window.PlaceTrackAuth.signIn(email, role);
  window.PlaceTrackAuth.setRole(role);
  window.location.href = role === "coordinator" ? "pages/coordinator-dashboard.html" : role === "tpo" ? "pages/tpo-dashboard.html" : "pages/student-dashboard.html";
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
