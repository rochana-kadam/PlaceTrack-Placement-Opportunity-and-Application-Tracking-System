(() => {
if (!window.PlaceTrackAuth.requireStudentSession()) return;
const profileStatus = document.querySelector(".profile-status");
const photoInput = document.querySelector("#profile-photo-input");
const photoPreview = document.querySelector(".profile-photo");
const topAvatar = document.querySelector(".top-avatar");
const photoError = document.querySelector("#photo-error");
const completionText = document.querySelector("#completion-sections");
const completionPercent = document.querySelector("#completion-percent");
const completionFill = document.querySelector("#completion-fill");
const completionBar = document.querySelector(".completion-track");

const controls = [
  { input: document.querySelector("#profile-name"), error: document.querySelector("#profile-name-error") },
  { input: document.querySelector("#profile-email"), error: document.querySelector("#profile-email-error") },
  { input: document.querySelector("#profile-phone"), error: document.querySelector("#profile-phone-error") },
  { input: document.querySelector("#profile-gender"), error: null },
  { input: document.querySelector("#profile-city"), error: document.querySelector("#profile-city-error") },
  { input: document.querySelector("#profile-linkedin"), error: document.querySelector("#profile-linkedin-error"), domain: "linkedin.com" },
  { input: document.querySelector("#profile-github"), error: document.querySelector("#profile-github-error"), domain: "github.com" },
  { input: document.querySelector("#profile-portfolio"), error: document.querySelector("#profile-portfolio-error"), isWebsite: true },
];

function readProfileDetails() {
  return Object.fromEntries(
    controls.map(({ input }) => [input.name, input.value.trim()]),
  );
}

function showStatus(message, isError = false) {
  profileStatus.textContent = message;
  profileStatus.classList.add("is-visible");
  profileStatus.classList.toggle("is-error", isError);
}

function renderCompletion() {
  if (window.PlaceTrackProfileCompletion) {
    return window.PlaceTrackProfileCompletion.refresh();
  }
  const savedSections = window.PlaceTrackProfile.read().savedSections || [];
  const savedCount = savedSections.length;
  const percent = Math.round((savedCount / 4) * 100);

  completionText.textContent = `${savedCount} of 4 sections saved`;
  completionPercent.textContent = `${percent}%`;
  completionFill.style.width = `${percent}%`;
  completionBar.setAttribute("aria-valuenow", String(percent));
  return Promise.resolve();
}

function restoreProfile() {
  const session = window.PlaceTrackAuth.read();
  document.querySelector("#profile-student-name").textContent = session.user?.name || "Student";
  renderCompletion();
}

function clearFieldError(control) {
  control.input.removeAttribute("aria-invalid");
  control.input.closest(".profile-field").classList.remove("has-error");
  if (control.error) control.error.textContent = "";
}

function setFieldError(control, message) {
  control.input.setAttribute("aria-invalid", "true");
  control.input.closest(".profile-field").classList.add("has-error");
  control.error.textContent = message;
}

function validateProfile() {
  let firstInvalid = null;

  controls.forEach((control) => {
    const { input, domain } = control;
    const value = input.value.trim();
    const digitCount = value.replace(/\D/g, "").length;
    input.value = value;
    let message = "";

    if (input.name === "fullName" && !value) message = "Enter your full name.";
    else if (input.name === "fullName" && value.length < 2) message = "Enter at least 2 characters.";
    else if (input.name === "email" && !value) message = "Enter your email address.";
    else if (input.name === "email" && !input.validity.valid) message = "Enter a valid email address.";
    else if (input.name === "phone" && !value) message = "Enter your contact number.";
    else if (input.name === "phone" && (!input.validity.valid || digitCount < 7 || digitCount > 15)) {
      message = "Enter a valid contact number.";
    } else if (input.name === "city" && !value) message = "Enter your city.";
    else if ((domain || control.isWebsite) && value && !isValidProfileUrl(value, domain)) {
      message = domain ? `Enter a valid ${domain} profile URL.` : "Enter a valid website URL.";
    }

    if (message) {
      setFieldError(control, message);
      firstInvalid ||= input;
    } else {
      clearFieldError(control);
    }
  });

  if (firstInvalid) firstInvalid.focus();
  return !firstInvalid;
}

function isValidProfileUrl(value, expectedDomain) {
  try {
    const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const url = new URL(candidate);
    const host = url.hostname.toLowerCase();
    if (expectedDomain) {
      return (host === expectedDomain || host === `www.${expectedDomain}`) && url.pathname.length > 1;
    }
    return Boolean(url.hostname);
  } catch {
    return false;
  }
}

function normalizeProfileUrl(value) {
  const trimmed = value.trim();
  return trimmed && !/^https?:\/\//i.test(trimmed) ? `https://${trimmed}` : trimmed;
}

async function saveProfile(markSaved) {
  const details = readProfileDetails();
  await window.PlaceTrackAPI.updateProfile({full_name:details.fullName,contact_number:details.phone,gender:details.gender,city:details.city,linkedin_url:normalizeProfileUrl(details.linkedin),github_url:normalizeProfileUrl(details.github),portfolio_url:normalizeProfileUrl(details.portfolio)});
  if (markSaved) window.PlaceTrackProfile.markSectionSaved("personalDetails");
  await renderCompletion();
}

restoreProfile();
window.PlaceTrackAPI.profile().then((data) => {
  const values = {fullName:data.full_name,email:data.email,phone:data.contact_number,gender:data.gender,city:data.city,linkedin:data.linkedin_url,github:data.github_url,portfolio:data.portfolio_url};
  controls.forEach(({input}) => { if (values[input.name] !== undefined && values[input.name] !== null) input.value = values[input.name]; });
  document.querySelector("#profile-student-name").textContent = data.full_name;
}).catch(error => showStatus(error.message, true));
window.PlaceTrackAPI.asset("/student/profile/photo").then(url=>{photoPreview.src=url;topAvatar.src=url;}).catch(()=>{});

controls.forEach((control) => {
  control.input.addEventListener("input", () => {
    clearFieldError(control);
    profileStatus.classList.remove("is-visible");
    if (control.input.name === "fullName") {
      const name = control.input.value.trim();
      const email = document.querySelector("#profile-email").value.trim();
      const emailName = email.includes("@")
        ? email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
        : "";
      document.querySelector("#profile-student-name").textContent = name || emailName || "Student";
    }
  });

  control.input.addEventListener("change", () => {
    clearFieldError(control);
    profileStatus.classList.remove("is-visible");
  });
});

document.querySelector(".change-photo-button").addEventListener("click", () => photoInput.click());

photoInput.addEventListener("change", () => {
  const file = photoInput.files?.[0];
  photoError.classList.remove("is-visible");
  photoError.textContent = "";

  if (!file) return;
  if (!["image/jpeg", "image/png"].includes(file.type)) {
    photoError.textContent = "Choose a JPG or PNG image.";
    photoError.classList.add("is-visible");
    photoInput.value = "";
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    photoError.textContent = "Choose an image that is 2 MB or smaller.";
    photoError.classList.add("is-visible");
    photoInput.value = "";
    return;
  }

  const data=new FormData();data.append("file",file);
  window.PlaceTrackAPI.request("/student/profile/photo",{method:"POST",body:data}).then(async()=>{const url=await window.PlaceTrackAPI.asset("/student/profile/photo");photoPreview.src=url;topAvatar.src=url;photoPreview.alt="Saved profile photo";}).catch(error=>{photoError.textContent=error.message;photoError.classList.add("is-visible");});
});

document.querySelector(".draft-button").addEventListener("click", async () => {
  try { await saveProfile(true); showStatus("Personal details saved."); } catch (error) { showStatus(error.message, true); }
});

document.querySelector(".save-continue-button").addEventListener("click", async () => {
  profileStatus.classList.remove("is-visible");
  if (!validateProfile()) {
    showStatus("Check the highlighted fields before continuing.", true);
    return;
  }

  try { await saveProfile(true); window.location.href = "student-profile-education.html"; } catch (error) { showStatus(error.message, true); }
});

document.querySelector(".skip-button").addEventListener("click", () => {
  window.location.href = "student-profile-education.html";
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
