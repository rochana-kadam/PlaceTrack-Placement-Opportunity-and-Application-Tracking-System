(() => {
const savedRegistration = window.PlaceTrackRegistration.read();
const personalDetails = savedRegistration.personalDetails || {};
if (!personalDetails.fullName || !personalDetails.collegeEmail || !personalDetails.contactNumber || !personalDetails.studentId) {
  window.location.replace("student-registration.html");
  return;
}

const academicForm = document.querySelector(".academic-form");
const academicStatus = document.querySelector(".academic-status");
const backButton = document.querySelector(".academic-back");
const academicFields = [
  { input: document.querySelector("#course"), error: document.querySelector("#course-error") },
  { input: document.querySelector("#academic-year"), error: document.querySelector("#academic-year-error") },
  { input: document.querySelector("#division"), error: document.querySelector("#division-error") },
  { input: document.querySelector("#department"), error: document.querySelector("#department-error") },
];

function readAcademicDetails() {
  return Object.fromEntries(
    academicFields.map(({ input }) => [input.name, input.value]),
  );
}

function clearFieldError(field) {
  field.input.removeAttribute("aria-invalid");
  field.input.closest(".field").classList.remove("has-error");
  field.error.textContent = "";
}

function setFieldError(field) {
  field.input.setAttribute("aria-invalid", "true");
  field.input.closest(".field").classList.add("has-error");
  field.error.textContent = "Choose an option to continue.";
}

academicFields.forEach((field) => {
  field.input.value = savedRegistration.academicDetails?.[field.input.name] || "";

  field.input.addEventListener("change", () => {
    clearFieldError(field);
    academicStatus.classList.remove("is-visible");
    academicStatus.textContent = "";
    window.PlaceTrackRegistration.save("academicDetails", readAcademicDetails());
  });
});

backButton.addEventListener("click", () => {
  window.PlaceTrackRegistration.save("academicDetails", readAcademicDetails());
  window.location.href = "student-registration.html";
});

academicForm.addEventListener("submit", (event) => {
  event.preventDefault();
  academicStatus.classList.remove("is-visible");
  academicStatus.textContent = "";

  let firstInvalidField = null;

  academicFields.forEach((field) => {
    if (!field.input.value) {
      setFieldError(field);
      firstInvalidField ??= field.input;
    } else {
      clearFieldError(field);
    }
  });

  if (firstInvalidField) {
    firstInvalidField.focus();
    return;
  }

  window.PlaceTrackRegistration.save("academicDetails", readAcademicDetails());
  window.location.href = "student-security.html";
});
})();
