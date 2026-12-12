const passwordField = document.querySelector("#password");
const passwordToggle = document.querySelector(".password-toggle");
const signInForm = document.querySelector(".credentials");

signInForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!signInForm.reportValidity()) return;

  // Frontend-only sign-in state. Passwords are never persisted.
  window.PlaceTrackAuth.signIn(document.querySelector("#email").value.trim());
  window.location.href = "pages/student-dashboard.html";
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
