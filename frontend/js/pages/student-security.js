(() => {
const savedRegistration = window.PlaceTrackRegistration.read();
const savedPersonal = savedRegistration.personalDetails || {};
const savedAcademic = savedRegistration.academicDetails || {};
if (!savedPersonal.fullName || !savedPersonal.collegeEmail || !savedPersonal.contactNumber || !savedPersonal.studentId) {
  window.location.replace("student-registration.html");
  return;
}
if (!savedAcademic.course || !savedAcademic.academicYear || !savedAcademic.division || !savedAcademic.department) {
  window.location.replace("student-academic.html");
  return;
}

const securityForm = document.querySelector(".security-form");
const securityStatus = document.querySelector(".security-status");
const backButton = document.querySelector(".security-back");
const passwordInput = document.querySelector("#password");
const confirmPasswordInput = document.querySelector("#confirm-password");
const termsInput = document.querySelector("#terms");

const securityFields = [
  {
    input: passwordInput,
    error: document.querySelector("#password-error"),
    validate() {
      if (!passwordInput.value) return "Create a password.";
      if (passwordInput.value.length < 8) return "Use at least 8 characters.";
      if (passwordInput.value.length > 128) return "Use no more than 128 characters.";
      return "";
    },
  },
  {
    input: confirmPasswordInput,
    error: document.querySelector("#confirm-password-error"),
    validate() {
      if (!confirmPasswordInput.value) return "Re-enter your password.";
      if (confirmPasswordInput.value !== passwordInput.value) {
        return "Passwords do not match.";
      }
      return "";
    },
  },
];

function clearFieldError(field) {
  field.input.removeAttribute("aria-invalid");
  field.input.closest(".field").classList.remove("has-error");
  field.error.textContent = "";
}

function setFieldError(field, message) {
  field.input.setAttribute("aria-invalid", "true");
  field.input.closest(".field").classList.add("has-error");
  field.error.textContent = message;
}

document.querySelectorAll(".password-toggle").forEach((toggle) => {
  toggle.addEventListener("click", () => {
    const target = document.getElementById(toggle.dataset.passwordTarget);
    const shouldShowPassword = target.type === "password";

    target.type = shouldShowPassword ? "text" : "password";
    toggle.setAttribute("aria-pressed", String(shouldShowPassword));
    toggle.setAttribute(
      "aria-label",
      shouldShowPassword ? "Hide password" : "Show password",
    );
  });
});

securityFields.forEach((field) => {
  field.input.addEventListener("input", () => {
    clearFieldError(field);
    securityStatus.classList.remove("is-visible");
    securityStatus.textContent = "";

    if (field.input === passwordInput && confirmPasswordInput.value) {
      clearFieldError(securityFields[1]);
    }
  });
});

termsInput.addEventListener("change", () => {
  document.querySelector(".security-terms").classList.remove("has-error");
  termsInput.removeAttribute("aria-invalid");
  document.querySelector("#terms-error").textContent = "";
  securityStatus.classList.remove("is-visible");
  securityStatus.textContent = "";
});

backButton.addEventListener("click", () => {
  window.location.href = "student-academic.html";
});

securityForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  securityStatus.classList.remove("is-visible");
  securityStatus.textContent = "";

  let firstInvalidControl = null;

  securityFields.forEach((field) => {
    const errorMessage = field.validate();
    if (errorMessage) {
      setFieldError(field, errorMessage);
      firstInvalidControl ??= field.input;
    } else {
      clearFieldError(field);
    }
  });

  const termsField = document.querySelector(".security-terms");
  if (!termsInput.checked) {
    termsField.classList.add("has-error");
    termsInput.setAttribute("aria-invalid", "true");
    document.querySelector("#terms-error").textContent = "Please agree to the Terms and Conditions.";
    firstInvalidControl ??= termsInput;
  } else {
    termsField.classList.remove("has-error");
    termsInput.removeAttribute("aria-invalid");
    document.querySelector("#terms-error").textContent = "";
  }

  if (firstInvalidControl) {
    firstInvalidControl.focus();
    return;
  }

  const registration = window.PlaceTrackRegistration.read();
  const personal = registration.personalDetails || {};
  const academic = registration.academicDetails || {};
  const submit = securityForm.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const result = await window.PlaceTrackAPI.register({ fullName:personal.fullName, collegeEmail:personal.collegeEmail,
      contactNumber:personal.contactNumber, studentId:personal.studentId, course:academic.course,
      academicYear:academic.academicYear, division:academic.division, department:academic.department, password:passwordInput.value });
    window.PlaceTrackAuth.signIn(result.user.email, "student", result.access_token, result.user);
    window.PlaceTrackRegistration.save("accountDetails", { role: "student", createdAt: new Date().toISOString() });
    window.location.href = "student-account-created.html";
  } catch (error) { securityStatus.textContent = error.message; securityStatus.classList.add("is-visible"); securityStatus.classList.add("is-error"); }
  finally { submit.disabled = false; }
});
})();
