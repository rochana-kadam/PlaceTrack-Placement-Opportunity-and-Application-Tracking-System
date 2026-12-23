(() => {
if (!window.PlaceTrackAuth.requireStudentSession()) return;
const resumeForm = document.querySelector(".resume-form");
const fileInput = document.querySelector("#resume-file");
const dropzone = document.querySelector("#resume-dropzone");
const fileRow = document.querySelector("#resume-file-row");
const errorMessage = document.querySelector("#resume-error");
const statusMessage = document.querySelector(".resume-status");
let successMessageTimeout;
const successMessage = document.querySelector("#resume-success");
const profile = window.PlaceTrackProfile;
window.PlaceTrackAPI.profile().then(data=>{const name=document.querySelector(".account-button__text strong");if(name)name.textContent=data.full_name;}).catch(()=>{});
window.PlaceTrackAPI.asset("/student/profile/photo").then(url=>{const avatar=document.querySelector(".top-avatar");if(avatar)avatar.src=url;}).catch(()=>{});
let serverResume = null;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
let selectedFile = null;
let isComplete = Boolean(profile.read().completion?.isComplete);

function renderProgress() {
  if (window.PlaceTrackProfileCompletion) {
    window.PlaceTrackProfileCompletion.refresh();
    return;
  }
  const saved = new Set(profile.read().savedSections || []);
  if (isComplete) saved.add("resume");
  const count = Math.min(4, saved.size);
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

function setError(message) {
  errorMessage.textContent = message;
  errorMessage.classList.toggle("is-visible", Boolean(message));
  fileInput.setAttribute("aria-invalid", message ? "true" : "false");
}

function renderFile() {
  const saved = serverResume || {};
  const hasFile = Boolean(selectedFile || saved.file_name);
  fileRow.hidden = !hasFile;
  dropzone.classList.toggle("has-file", hasFile);
  document.querySelector("#resume-file-name").textContent = selectedFile?.name || saved.file_name || "";
  const size = selectedFile?.size ?? saved.file_size ?? 0;
  const uploadedAt = saved.uploaded_at;
  const formattedDate = uploadedAt ? new Date(uploadedAt) : null;
  const uploadLabel = formattedDate && !Number.isNaN(formattedDate.getTime())
    ? `Uploaded ${new Intl.DateTimeFormat("en-GB", { day:"2-digit", month:"short", year:"numeric" }).format(formattedDate)}`
    : uploadedAt ? "Uploaded" : "Selected just now";
  document.querySelector("#resume-file-info").textContent = size > 0
    ? `PDF · ${formatFileSize(size)} · ${uploadLabel}`
    : `PDF document · ${uploadLabel}`;
  const badge = document.querySelector("#resume-badge");
  badge.classList.toggle("is-complete", hasFile);
  badge.innerHTML = hasFile
    ? '<span aria-hidden="true">✓</span> Ready to save'
    : '<span aria-hidden="true">•</span> Resume required';
  successMessage.hidden = !isComplete;
  if (isComplete) successMessage.textContent = "Your profile is complete and your resume is saved to your profile.";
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
    const form = new FormData(); form.append("file", file);
    serverResume = await PlaceTrackAPI.request("/student/resume", {method:"POST",body:form});
    selectedFile = file;
    setError("");
    renderFile();
  } catch (error) {
    setError(error.message || "The resume could not be uploaded. Please try again.");
  }
}

async function restoreResume() {
  try { serverResume=await PlaceTrackAPI.request("/student/resume"); }
  catch(error){setError(error.message);}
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
    await PlaceTrackAPI.request("/student/resume",{method:"DELETE"});
    serverResume=null;
    selectedFile = null;
    fileInput.value = "";
    profile.unmarkSectionSaved("resume");
    profile.save("completion", { isComplete: false, completedAt: "" });
    isComplete = false;
    renderProgress();
    setError("");
    renderFile();
  } catch(error) {
    setError(error.message || "The saved resume could not be removed. Please try again.");
  }
});

document.querySelector(".profile-back-button").addEventListener("click", () => {
  window.location.href = "student-profile-skills.html";
});
document.querySelector(".skip-button").addEventListener("click", () => {
  window.location.href = "student-dashboard.html";
});
document.querySelector(".draft-button").addEventListener("click", () => {
  const hasResume = Boolean(selectedFile || serverResume);
  if (hasResume) profile.markSectionSaved("resume");
  renderProgress();
  statusMessage.textContent = hasResume ? "Resume saved to your profile." : "Your draft is saved. Add a PDF resume before completing your profile.";
  statusMessage.classList.add("is-visible");
  statusMessage.classList.remove("is-error");
});
resumeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!selectedFile && !serverResume) {
    setError("Please upload a PDF resume before saving your profile.");
    fileInput.focus();
    statusMessage.textContent = "Add a resume to complete your profile.";
    statusMessage.classList.add("is-visible", "is-error");
    return;
  }
  if (!serverResume && selectedFile) { setError("Upload the selected PDF before continuing."); return; }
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
accountPopover?.querySelector('a[href="../index.html"]')?.addEventListener("click", (event) => {
  event.preventDefault();
  window.PlaceTrackAuth.signOut();
  window.location.href = "../index.html";
});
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
})();
