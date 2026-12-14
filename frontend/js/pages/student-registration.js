(() => {
  const form = document.querySelector(".registration-form");
  const status = document.querySelector(".registration-status");
  const fields = [
    { input: document.querySelector("#full-name"), error: document.querySelector("#full-name-error") },
    { input: document.querySelector("#college-email"), error: document.querySelector("#college-email-error") },
    { input: document.querySelector("#contact-number"), error: document.querySelector("#contact-number-error") },
    { input: document.querySelector("#student-id"), error: document.querySelector("#student-id-error") },
  ];

  const savedDetails = window.PlaceTrackRegistration.read().personalDetails || {};
  fields.forEach(({ input }) => {
    input.value = savedDetails[input.name] || "";
  });

  function readStudentDetails() {
    return Object.fromEntries(fields.map(({ input }) => [input.name, input.value.trim()]));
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

  function validateField(field, index) {
    const value = field.input.value.trim();
    if (!value) return ["Enter your full name.", "Enter your college email.", "Enter your contact number.", "Enter your student ID or roll number."][index];
    if (index === 1 && !field.input.validity.valid) return "Enter a valid email address.";
    if (index === 2 && !/^[6-9]\d{9}$/.test(value)) return "Enter a valid 10-digit Indian mobile number.";
    return "";
  }

  fields.forEach((field) => {
    field.input.addEventListener("input", () => {
      clearError(field);
      status.textContent = "";
      status.classList.remove("is-visible");
      saveStudentDetails();
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    status.textContent = "";
    status.classList.remove("is-visible");

    let firstInvalid = null;
    fields.forEach((field, index) => {
      const message = validateField(field, index);
      if (message) {
        setError(field, message);
        firstInvalid ||= field.input;
      } else {
        clearError(field);
      }
    });

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    saveStudentDetails();
    window.location.href = "student-academic.html";
  });
})();
