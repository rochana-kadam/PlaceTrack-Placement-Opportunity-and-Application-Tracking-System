(() => {
  const form = document.querySelector(".registration-form");
  const status = document.querySelector(".registration-status");
  const terms = document.querySelector("#terms");
  const password = document.querySelector("#password");
  const confirmPassword = document.querySelector("#confirm-password");
  const fields = [
    { input: document.querySelector("#full-name"), error: document.querySelector("#full-name-error") },
    { input: document.querySelector("#college-email"), error: document.querySelector("#college-email-error") },
    { input: document.querySelector("#contact-number"), error: document.querySelector("#contact-number-error") },
    { input: password, error: document.querySelector("#password-error") },
    { input: confirmPassword, error: document.querySelector("#confirm-password-error") },
  ];

  const registration = window.PlaceTrackRegistration.read();
  const savedDetails = registration.personalDetails || {};
  fields.slice(0, 3).forEach(({ input }) => {
    input.value = savedDetails[input.name] || "";
  });

  function readStudentDetails() {
    return {
      fullName: document.querySelector("#full-name").value.trim(),
      collegeEmail: document.querySelector("#college-email").value.trim(),
      contactNumber: document.querySelector("#contact-number").value.trim(),
    };
  }

  function saveStudentDetails() {
    window.PlaceTrackRegistration.save("personalDetails", readStudentDetails());
  }

  function clearError(field) {
    field.input.removeAttribute("aria-invalid");
    field.input.closest(".field").classList.remove("has-error");
    field.error.textContent = "";
  }

  function setError(field, message) {
    field.input.setAttribute("aria-invalid", "true");
    field.input.closest(".field").classList.add("has-error");
    field.error.textContent = message;
  }

  function validateField(field) {
    const { input } = field;
    const value = input === password || input === confirmPassword ? input.value : input.value.trim();

    if (!value) {
      if (input === fields[0].input) return "Enter your full name.";
      if (input === fields[1].input) return "Enter your college email.";
      if (input === fields[2].input) return "Enter your contact number.";
      if (input === password) return "Create a password.";
      return "Re-enter your password.";
    }

    if (input === fields[0].input && value.length < 2) return "Enter at least 2 characters.";
    if (input === fields[1].input && !input.validity.valid) return "Enter a valid email address.";
    if (input === fields[2].input) {
      const digits = value.replace(/\D/g, "").length;
      if (!/^[0-9()+ -]{7,20}$/.test(value) || digits < 7 || digits > 15) {
        return "Enter a valid contact number.";
      }
    }
    if (input === password && (value.length < 8 || !/[A-Za-z]/.test(value) || !/[0-9]/.test(value))) {
      return "Use at least 8 characters, including a letter and a number.";
    }
    if (input === confirmPassword && value !== password.value) return "Passwords do not match.";
    return "";
  }

  function validateForm() {
    let firstInvalid = null;
    fields.forEach((field) => {
      const message = validateField(field);
      if (message) {
        setError(field, message);
        firstInvalid ||= field.input;
      } else {
        clearError(field);
      }
    });

    const termsError = document.querySelector("#terms-error");
    const termsField = document.querySelector(".registration-terms");
    if (!terms.checked) {
      termsField.classList.add("has-error");
      terms.setAttribute("aria-invalid", "true");
      termsError.textContent = "Please accept the Terms & Conditions and Privacy Policy.";
      firstInvalid ||= terms;
    } else {
      termsField.classList.remove("has-error");
      terms.removeAttribute("aria-invalid");
      termsError.textContent = "";
    }

    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  fields.forEach((field) => {
    field.input.addEventListener("input", () => {
      clearError(field);
      status.textContent = "";
      status.classList.remove("is-visible");
      if (field.input === password && confirmPassword.value) {
        const confirmationField = fields[4];
        const confirmationError = validateField(confirmationField);
        if (confirmationError) setError(confirmationField, confirmationError);
        else clearError(confirmationField);
      }
      if (fields.indexOf(field) < 3) saveStudentDetails();
    });
  });

  terms.addEventListener("change", () => {
    document.querySelector(".registration-terms").classList.remove("has-error");
    terms.removeAttribute("aria-invalid");
    document.querySelector("#terms-error").textContent = "";
  });

  document.querySelectorAll("[data-password-target]").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const target = document.getElementById(toggle.dataset.passwordTarget);
      const reveal = target.type === "password";
      target.type = reveal ? "text" : "password";
      toggle.setAttribute("aria-pressed", String(reveal));
      toggle.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    status.textContent = "";
    status.classList.remove("is-visible");
    if (!validateForm()) return;

    saveStudentDetails();
    window.PlaceTrackRegistration.save("accountDetails", { role: "student" });
    // Use the existing frontend-only session; credentials are never stored.
    window.PlaceTrackAuth.signIn(readStudentDetails().collegeEmail);
    window.location.href = "student-account-created.html";
  });
})();
