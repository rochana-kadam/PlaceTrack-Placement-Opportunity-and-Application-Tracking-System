const resumeForm = document.querySelector(".resume-form");
const fileInput = document.querySelector("#resume-file");
const dropzone = document.querySelector("#resume-dropzone");
const fileRow = document.querySelector("#resume-file-row");
const errorMessage = document.querySelector("#resume-error");
const statusMessage = document.querySelector(".resume-status");
let successMessageTimeout;
const successMessage = document.querySelector("#resume-success");
const profile = window.PlaceTrackProfile;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
let selectedFile = null;
let isComplete = Boolean(profile.read().completion?.isComplete);

function renderProgress() {
  const saved = new Set(profile.read().savedSections || []);
  if (isComplete) saved.add("resume");
  const count = Math.min(4, Math.max(3, saved.size));
  const percent = Math.round((count / 4) * 100);
  document.querySelector("#completion-percent").textContent = `${percent}%`;
  document.querySelector("#completion-sections").textContent = `${count} of 4 sections saved`;
  document.querySelector("#completion-fill").style.width = `${percent}%`;
  document.querySelector(".completion-track").setAttribute("aria-valuenow", String(percent));
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function saveResumeMetadata() {
  const existing = profile.read().resume || {};
  profile.save("resume", selectedFile
    ? { ...existing, fileName: selectedFile.name, fileSize: selectedFile.size, fileType: "application/pdf", uploadedAt: existing.fileName === selectedFile.name ? existing.uploadedAt : new Date().toISOString() }
    : { fileName: "", fileSize: 0, fileType: "", uploadedAt: "" });
}

function setError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.toggle("is-visible", Boolean(message));
  fileInput.setAttribute("aria-invalid", message ? "true" : "false");
}

function renderFile() {
  const saved = profile.read().resume || {};
  const hasFile = Boolean(selectedFile || saved.fileName);
  fileRow.hidden = !hasFile;
  dropzone.classList.toggle("has-file", hasFile);
  document.querySelector("#resume-file-name").textContent = selectedFile?.name || saved.fileName || "";
  const size = selectedFile?.size ?? saved.fileSize;
  const uploadedAt = saved.uploadedAt;
  const uploadLabel = uploadedAt ? "Uploaded just now" : "Selected just now";
  document.querySelector("#resume-file-info").textContent = `PDF · ${formatFileSize(size || 0)} · ${uploadLabel}`;
  document.querySelector("#resume-badge").innerHTML = hasFile
    ? '<span aria-hidden="true">✓</span> Ready to save'
    : '<span aria-hidden="true">•</span> Resume required';
  successMessage.hidden = !isComplete;
  if (isComplete) successMessage.textContent = "Your profile is complete. Your resume has been saved on this device.";
}

async function acceptFile(file) {
  if (!file) return;
  const hasPdfExtension = file.name.toLowerCase().endsWith(".pdf");
  const hasPdfMimeType = !file.type || file.type === "application/pdf";
  const isPdf = hasPdfExtension && hasPdfMimeType;
  if (!isPdf) {
    setError("Choose a PDF file. Other file formats aren't supported.");
    fileInput.value = "";
    return;
  }
  if (file.size > MAX_FILE_SIZE) {
    setError("The PDF must be 5 MB or smaller.");
    fileInput.value = "";
    return;
  }
  if (file.size === 0) {
    setError("This file is empty. Choose a different PDF.");
    fileInput.value = "";
    return;
  }

  try {
    await profile.saveResumeFile(file);
    selectedFile = file;
    setError("");
    saveResumeMetadata();
    renderFile();
  } catch {
    setError("The resume could not be saved in this browser. Please try again.");
  }
}

async function restoreResume() {
  const metadata = profile.read().resume || {};
  if (!metadata.fileName) { renderFile(); return; }
  try {
    const storedFile = await profile.readResumeFile();
    if (storedFile instanceof Blob && storedFile.size) selectedFile = storedFile;
    else {
      saveResumeMetadata();
      setError("Your saved resume file is unavailable. Please select the PDF again.");
    }
  } catch {
    // Metadata remains available; the page will still show the saved filename.
  }
  renderFile();
}

document.querySelector("#browse-resume").addEventListener("click", (event) => {
  event.stopPropagation();
  fileInput.click();
});
document.querySelector("#replace-resume").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => acceptFile(fileInput.files[0]));
dropzone.addEventListener("click", (event) => {
  if (!event.target.closest("button")) fileInput.click();
});
dropzone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); fileInput.click(); }
});
["dragenter", "dragover"].forEach((type) => dropzone.addEventListener(type, (event) => {
  event.preventDefault();
  dropzone.classList.add("is-dragging");
}));
["dragleave", "drop"].forEach((type) => dropzone.addEventListener(type, (event) => {
  event.preventDefault();
  dropzone.classList.remove("is-dragging");
}));
dropzone.addEventListener("drop", (event) => acceptFile(event.dataTransfer.files[0]));
document.querySelector("#remove-resume").addEventListener("click", async () => {
  try {
    await profile.clearResumeFile();
    selectedFile = null;
    fileInput.value = "";
    saveResumeMetadata();
    profile.unmarkSectionSaved("resume");
    profile.save("completion", { isComplete: false, completedAt: "" });
    isComplete = false;
    renderProgress();
    setError("");
    renderFile();
  } catch {
    setError("The saved resume could not be removed. Please try again.");
  }
});

document.querySelector(".profile-back-button").addEventListener("click", () => {
  saveResumeMetadata();
  window.location.href = "student-profile-skills.html";
});
document.querySelector(".skip-button").addEventListener("click", () => {
  saveResumeMetadata();
  statusMessage.textContent = "Your progress is saved. Add a resume when you're ready to complete your profile.";
  statusMessage.classList.add("is-visible");
  statusMessage.classList.remove("is-error");
});
document.querySelector(".draft-button").addEventListener("click", () => {
  saveResumeMetadata();
  if (selectedFile) profile.markSectionSaved("resume");
  renderProgress();
  statusMessage.textContent = selectedFile ? "Resume saved as a draft on this device." : "Your draft is saved. Add a PDF resume before completing your profile.";
  statusMessage.classList.add("is-visible");
  statusMessage.classList.remove("is-error");
});
resumeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!selectedFile) {
    setError("Please upload a PDF resume before saving your profile.");
    fileInput.focus();
    statusMessage.textContent = "Add a resume to complete your profile.";
    statusMessage.classList.add("is-visible", "is-error");
    return;
  }
  saveResumeMetadata();
  profile.markSectionSaved("resume");
  profile.save("completion", { isComplete: true, completedAt: new Date().toISOString() });
  isComplete = true;
  renderProgress();
  renderFile();
  statusMessage.textContent = "Profile saved successfully.";
  statusMessage.classList.add("is-visible", "is-toast");
  statusMessage.classList.remove("is-error");
  window.clearTimeout(successMessageTimeout);
  successMessageTimeout = window.setTimeout(() => {
    statusMessage.classList.remove("is-visible", "is-toast");
  }, 3000);
});

const notificationButton = document.querySelector(".notification-button");
const notificationPopover = document.querySelector(".notification-popover");
const accountButton = document.querySelector(".account-button");
const accountPopover = document.querySelector(".account-popover");
notificationButton.addEventListener("click", () => {
  const open = notificationPopover.hidden;
  notificationPopover.hidden = !open;
  notificationButton.setAttribute("aria-expanded", String(open));
  accountPopover.hidden = true;
  accountButton.setAttribute("aria-expanded", "false");
});
accountButton.addEventListener("click", () => {
  const open = accountPopover.hidden;
  accountPopover.hidden = !open;
  accountButton.setAttribute("aria-expanded", String(open));
  notificationPopover.hidden = true;
  notificationButton.setAttribute("aria-expanded", "false");
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".notification-control")) { notificationPopover.hidden = true; notificationButton.setAttribute("aria-expanded", "false"); }
  if (!event.target.closest(".account-button") && !event.target.closest(".account-popover")) { accountPopover.hidden = true; accountButton.setAttribute("aria-expanded", "false"); }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { notificationPopover.hidden = true; accountPopover.hidden = true; notificationButton.setAttribute("aria-expanded", "false"); accountButton.setAttribute("aria-expanded", "false"); }
});

restoreResume();
renderProgress();
