(() => {
if (!window.PlaceTrackAuth.requireStudentSession()) return;
const educationForm = document.querySelector(".education-form");
const educationStatus = document.querySelector(".education-status");
window.PlaceTrackAPI.profile().then(profile=>{const name=document.querySelector(".account-button__text strong");if(name)name.textContent=profile.full_name;}).catch(()=>{});
window.PlaceTrackAPI.asset("/student/profile/photo").then(url=>{const avatar=document.querySelector(".top-avatar");if(avatar)avatar.src=url;}).catch(()=>{});
const educationFields = [...document.querySelectorAll(".education-field input")].map((input) => ({
  input,
  error: document.querySelector(`#${input.id}-error`),
}));

function readEducationDetails() {
  return Object.fromEntries(
    educationFields.map(({ input }) => [input.name, input.value.trim()]),
  );
}

function renderCompletion() {
  if (window.PlaceTrackProfileCompletion) {
    window.PlaceTrackProfileCompletion.refresh();
    return;
  }
  const savedSections = window.PlaceTrackProfile.read().savedSections || [];
  const savedCount = savedSections.length;
  const percent = Math.round((savedCount / 4) * 100);
  const progressBar = document.querySelector(".completion-track");

  document.querySelector("#completion-percent").textContent = `${percent}%`;
  document.querySelector("#completion-sections").textContent = `${savedCount} of 4 sections saved`;
  document.querySelector("#completion-fill").style.width = `${percent}%`;
  progressBar.setAttribute("aria-valuenow", String(percent));
}

async function saveEducation(markSaved = false) {
  await window.PlaceTrackAPI.updateAcademics(readEducationDetails());
  if (markSaved) window.PlaceTrackProfile.markSectionSaved("educationalDetails");
  renderCompletion();
}

function clearFieldError(field) {
  field.input.removeAttribute("aria-invalid");
  field.input.closest(".education-field").classList.remove("has-error");
  if (field.error) field.error.textContent = "";
}

function setFieldError(field, message) {
  field.input.setAttribute("aria-invalid", "true");
  field.input.closest(".education-field").classList.add("has-error");
  if (field.error) field.error.textContent = message;
}

function validateField(field) {
  const { input } = field;
  const value = input.value.trim();
  input.value = value;

  if (!value) return `Enter ${input.labels[0].textContent.toLowerCase()}.`;

  if (input.dataset.validation === "year") {
    const year = Number(value);
    if (!/^\d{4}$/.test(value) || year < 1900 || year > 2100) {
      return "Enter a valid four-digit year.";
    }
  }

  if (input.dataset.validation === "percentage") {
    const percentage = Number(value.replace(/%/g, "").trim());
    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      return "Enter a percentage from 0 to 100.";
    }
  }

  if (input.dataset.validation === "cgpa") {
    const match = value.match(/^\s*(\d+(?:\.\d+)?)\s*(?:\/\s*10)?\s*$/);
    const cgpa = match ? Number(match[1]) : Number.NaN;
    if (!Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10) {
      return "Enter a CGPA from 0 to 10.";
    }
  }

  if (input.dataset.validation === "cgpa-or-percentage") {
    const percentageMatch = value.match(/^\s*(\d+(?:\.\d+)?)\s*%\s*$/);
    const cgpaMatch = value.match(/^\s*(\d+(?:\.\d+)?)\s*(?:\/\s*10)?\s*$/);
    const score = percentageMatch ? Number(percentageMatch[1]) : Number(cgpaMatch?.[1]);
    const maximum = percentageMatch ? 100 : 10;
    if (!Number.isFinite(score) || score < 0 || score > maximum) {
      return "Enter a CGPA from 0 to 10 or a percentage from 0 to 100.";
    }
  }

  if (input.dataset.validation === "backlog-count") {
    const count = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(count)) {
      return "Enter a whole number of backlogs (0 or more).";
    }
  }

  return "";
}

function showStatus(message, isError = false) {
  educationStatus.textContent = message;
  educationStatus.classList.add("is-visible");
  educationStatus.classList.toggle("is-error", isError);
}

window.PlaceTrackAPI.academics().then(({details={}}) => {
  educationFields.forEach(({input}) => { if (details[input.name] !== undefined) input.value = details[input.name]; });
}).catch(error => showStatus(error.message, true));
educationFields.forEach((field) => {

  field.input.addEventListener("input", () => {
    clearFieldError(field);
    educationStatus.classList.remove("is-visible");
  });

  field.input.addEventListener("change", () => {
    clearFieldError(field);
    educationStatus.classList.remove("is-visible");
  });
});

document.querySelector(".profile-back-button").addEventListener("click", async () => {
  try { await saveEducation(); window.location.href = "student-profile-personal.html"; } catch (error) { showStatus(error.message, true); }
});

document.querySelector(".skip-button").addEventListener("click", () => {
  window.location.href = "student-profile-skills.html";
});

document.querySelector(".draft-button").addEventListener("click", async () => {
  try { await saveEducation(true); showStatus("Educational details saved."); } catch (error) { showStatus(error.message, true); }
});

educationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  let firstInvalid = null;
  educationFields.forEach((field) => {
    const message = validateField(field);
    if (message) {
      setFieldError(field, message);
      firstInvalid ||= field.input;
    } else {
      clearFieldError(field);
    }
  });
  if (firstInvalid) {
    firstInvalid.focus();
    showStatus("Check the highlighted fields before continuing.", true);
    return;
  }
  try { await saveEducation(true); window.location.href = "student-profile-skills.html"; } catch (error) { showStatus(error.message, true); }
});

const notificationButton = document.querySelector(".notification-button");
const notificationPopover = document.querySelector(".notification-popover");
const accountButton = document.querySelector(".account-button");
const accountPopover = document.querySelector(".account-popover");
accountPopover?.querySelector('a[href="../index.html"]')?.addEventListener("click", (event) => {
  event.preventDefault();
  window.PlaceTrackAuth.signOut();
  window.location.href = "../index.html";
});

notificationButton.addEventListener("click", () => {
  const willOpen = notificationPopover.hidden;
  notificationPopover.hidden = !willOpen;
  notificationButton.setAttribute("aria-expanded", String(willOpen));
  accountPopover.hidden = true;
  accountButton.setAttribute("aria-expanded", "false");
});

accountButton.addEventListener("click", () => {
  const willOpen = accountPopover.hidden;
  accountPopover.hidden = !willOpen;
  accountButton.setAttribute("aria-expanded", String(willOpen));
  notificationPopover.hidden = true;
  notificationButton.setAttribute("aria-expanded", "false");
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".notification-control")) {
    notificationPopover.hidden = true;
    notificationButton.setAttribute("aria-expanded", "false");
  }
  if (!event.target.closest(".account-button") && !event.target.closest(".account-popover")) {
    accountPopover.hidden = true;
    accountButton.setAttribute("aria-expanded", "false");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    notificationPopover.hidden = true;
    accountPopover.hidden = true;
    notificationButton.setAttribute("aria-expanded", "false");
    accountButton.setAttribute("aria-expanded", "false");
  }
});
})();
