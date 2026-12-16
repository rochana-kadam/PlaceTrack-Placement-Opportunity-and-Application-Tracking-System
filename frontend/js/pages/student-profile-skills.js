const skillsForm = document.querySelector(".skills-form");
const skillsStatus = document.querySelector(".skills-status");
const groups = {
  technicalSkills: { target: document.querySelector("#technical-skills-tags"), defaults: ["React", "Node.js", "SQL", "Git"] },
  programmingLanguages: { target: document.querySelector("#programming-languages-tags"), defaults: ["JavaScript", "Python", "Java"] },
  softSkills: { target: document.querySelector("#soft-skills-tags"), defaults: ["Problem-solving", "Communication", "Teamwork"] },
};
const defaultEntries = {
  certifications: [
    { name: "AWS Cloud Practitioner", detail: "Amazon Web Services · 2025", url: "https://aws.amazon.com/certification/" },
    { name: "Google Data Analytics", detail: "Coursera · 2024", url: "https://www.coursera.org/professional-certificates/google-data-analytics" },
  ],
  projects: [
    { name: "Campus Placement Tracker", detail: "React · Node.js · MongoDB", url: "" },
    { name: "Personal Portfolio", detail: "Next.js · Tailwind CSS", url: "" },
  ],
};
const profile = window.PlaceTrackProfile.read();
const current = profile.skillsCertifications || {};
const values = {
  technicalSkills: Array.isArray(current.technicalSkills) ? current.technicalSkills : groups.technicalSkills.defaults,
  programmingLanguages: Array.isArray(current.programmingLanguages) ? current.programmingLanguages : groups.programmingLanguages.defaults,
  softSkills: Array.isArray(current.softSkills) ? current.softSkills : groups.softSkills.defaults,
  certifications: Array.isArray(current.certifications) ? current.certifications : defaultEntries.certifications,
  projects: Array.isArray(current.projects) ? current.projects : defaultEntries.projects,
};

function renderCompletion() {
  const count = Math.max(2, (window.PlaceTrackProfile.read().savedSections || []).length);
  const percent = Math.round((count / 4) * 100);
  document.querySelector("#completion-percent").textContent = `${percent}%`;
  document.querySelector("#completion-sections").textContent = `${count} of 4 sections saved`;
  document.querySelector("#completion-fill").style.width = `${percent}%`;
  document.querySelector(".completion-track").setAttribute("aria-valuenow", String(percent));
}

function saveSkills(markSaved = false) {
  window.PlaceTrackProfile.save("skillsCertifications", values);
  if (markSaved) window.PlaceTrackProfile.markSectionSaved("skillsCertifications");
  renderCompletion();
}

function showStatus(message, isError = false) {
  skillsStatus.textContent = message;
  skillsStatus.classList.add("is-visible");
  skillsStatus.classList.toggle("is-error", isError);
}

function renderSkills() {
  Object.entries(groups).forEach(([key, group]) => {
    group.target.replaceChildren();
    values[key].forEach((label, index) => {
      const tag = document.createElement("span");
      tag.className = "skill-tag";
      const text = document.createElement("span");
      text.textContent = label;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${label}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        values[key].splice(index, 1);
        saveSkills();
        renderSkills();
      });
      tag.append(text, remove);
      group.target.append(tag);
    });
  });
}

function renderEntries(type) {
  const list = document.querySelector(`#${type}-list`);
  list.replaceChildren();
  values[type].forEach((entry, index) => {
    const row = document.createElement("article");
    row.className = "profile-entry";
    const icon = document.createElement("span");
    icon.className = "entry-icon";
    icon.innerHTML = type === "projects"
      ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 6-4 4 4 4M13 6l4 4-4 4m-1-6-3 5"/></svg>'
      : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.5h8v13l-4-2-4 2v-13Z"/><path d="m8 7 1.3 1.3L12 5.8"/></svg>';
    const copy = document.createElement("span");
    copy.className = "entry-copy";
    const name = document.createElement("strong");
    name.textContent = entry.name;
    const detail = document.createElement("small");
    detail.textContent = entry.detail || "";
    copy.append(name, detail);
    const actions = document.createElement("span");
    actions.className = "entry-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "entry-remove";
    edit.setAttribute("aria-label", `Remove ${entry.name}`);
    edit.textContent = "×";
    edit.addEventListener("click", () => {
      values[type].splice(index, 1);
      saveSkills();
      renderEntries(type);
    });
    actions.append(edit);
    if (entry.url) {
      const link = document.createElement("a");
      link.className = "entry-link";
      link.href = entry.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", `Open ${entry.name}`);
      link.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11 4h5v5M16 4l-7 7"/><path d="M14 11v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/></svg>';
      actions.append(link);
    }
    row.append(icon, copy, actions);
    list.append(row);
  });
}

function clearGroupError(key) {
  const error = document.querySelector(`[data-error-for="${key}"]`);
  error.textContent = "";
  error.classList.remove("is-visible");
}

Object.keys(groups).forEach((key) => {
  document.querySelector(`[data-add-skill="${key}"]`).addEventListener("click", (event) => {
    const container = event.currentTarget.closest(".tag-input");
    if (container.querySelector(".skill-entry-input")) return;
    const input = document.createElement("input");
    input.className = "skill-entry-input";
    input.type = "text";
    input.maxLength = 40;
    input.placeholder = "Type and press Enter";
    input.setAttribute("aria-label", `Add ${key === "programmingLanguages" ? "programming language" : "skill"}`);
    event.currentTarget.before(input);
    input.focus();
    let committed = false;
    const commit = () => {
      if (committed) return;
      const value = input.value.trim();
      const error = document.querySelector(`[data-error-for="${key}"]`);
      if (!value) { input.remove(); return; }
      if (values[key].some((existing) => existing.toLocaleLowerCase() === value.toLocaleLowerCase())) {
        error.textContent = "That entry is already in this list.";
        error.classList.add("is-visible");
        input.focus();
        return;
      }
      committed = true;
      values[key].push(value);
      clearGroupError(key);
      saveSkills();
      renderSkills();
    };
    input.addEventListener("keydown", (keyEvent) => {
      if (keyEvent.key === "Enter") { keyEvent.preventDefault(); commit(); }
      if (keyEvent.key === "Escape") { committed = true; input.remove(); }
    });
    input.addEventListener("blur", commit, { once: true });
  });
});

function addProfileEntry(type) {
  const label = type === "certifications" ? "Certification" : "Project";
  const name = window.prompt(`${label} name:`);
  if (name === null) return;
  const cleanName = name.trim();
  if (!cleanName) {
    const error = document.querySelector(`[data-entry-error="${type}"]`);
    error.textContent = `Enter a ${label.toLowerCase()} name.`;
    error.classList.add("is-visible");
    return;
  }
  if (values[type].some((entry) => entry.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase())) {
    const error = document.querySelector(`[data-entry-error="${type}"]`);
    error.textContent = `That ${label.toLowerCase()} is already listed.`;
    error.classList.add("is-visible");
    return;
  }
  const detail = window.prompt(type === "certifications" ? "Issuer and year (optional):" : "Technologies used (optional):");
  if (detail === null) return;
  const url = type === "certifications" ? window.prompt("Certificate link (optional):") : "";
  if (url === null) return;
  if (url && !/^https?:\/\//i.test(url.trim())) {
    const error = document.querySelector(`[data-entry-error="${type}"]`);
    error.textContent = "Use a link beginning with http:// or https://.";
    error.classList.add("is-visible");
    return;
  }
  values[type].push({ name: cleanName, detail: detail.trim(), url: url.trim() });
  const error = document.querySelector(`[data-entry-error="${type}"]`);
  error.textContent = "";
  error.classList.remove("is-visible");
  saveSkills();
  renderEntries(type);
}

document.querySelectorAll("[data-add-entry]").forEach((button) => button.addEventListener("click", () => addProfileEntry(button.dataset.addEntry)));
document.querySelector(".profile-back-button").addEventListener("click", () => {
  saveSkills();
  window.location.href = "student-profile-education.html";
});
document.querySelector(".skip-button").addEventListener("click", () => {
  saveSkills();
  showStatus("Your changes are saved. You can finish this section later.");
});
document.querySelector(".draft-button").addEventListener("click", () => {
  saveSkills(true);
  showStatus("Skills and certifications saved as a draft.");
});
skillsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  saveSkills(true);
  window.location.href = "student-profile-resume.html";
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

renderSkills();
renderEntries("certifications");
renderEntries("projects");
renderCompletion();
