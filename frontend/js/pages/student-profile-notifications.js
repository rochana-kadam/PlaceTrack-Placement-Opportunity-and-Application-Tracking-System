(() => {
  if (!window.PlaceTrackAuth?.read?.().token || !window.PlaceTrackAPI) return;
  const popover = document.querySelector("#notification-popover");
  const button = document.querySelector(".notification-button");
  const dot = document.querySelector(".notification-dot");
  if (!popover || !button) return;

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const safeHref = (value) => {
    const raw = String(value ?? "").trim();
    if (!raw) return "student-notifications.html";
    if (/^https?:\/\//i.test(raw) || /^[a-z0-9_/-]+\.html(?:\?[^#\s]*)?(?:#[^\s]*)?$/i.test(raw)) return raw;
    return "student-notifications.html";
  };

  const setDot = (unread) => {
    if (dot) dot.hidden = unread === 0;
    button.setAttribute("aria-label", unread ? `Notifications, ${unread} unread` : "Notifications");
  };

  setDot(0);
  window.PlaceTrackAPI.notifications().then((items) => {
    const unread = items.filter((item) => !item.is_read).length;
    setDot(unread);
    const preview = items.slice(0, 3);
    popover.innerHTML = (preview.length
      ? preview.map((item) => `<a class="profile-notification-item" href="${escapeHtml(safeHref(item.action_target))}"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.message || "")}</span></a>`).join("")
      : '<p class="profile-notification-empty">You\'re all caught up.</p>')
      + '<a class="profile-notification-all" href="student-notifications.html">View all notifications</a>';
  }).catch(() => {});

  const academicKeys = [
    "tenthInstitution", "tenthPercentage",
    "twelfthInstitution", "twelfthPercentage",
    "graduationInstitution", "graduationScore",
    "currentInstitution", "currentScore",
  ];
  const stepDefinitions = [
    { key: "personalDetails", number: "1", href: "student-profile-personal.html" },
    { key: "educationalDetails", number: "2", href: "student-profile-education.html" },
    { key: "skillsCertifications", number: "3", href: "student-profile-skills.html" },
    { key: "resume", number: "4", href: "student-profile-resume.html" },
  ];

  function applyCompletionUI(doneMap) {
    const percentEl = document.querySelector("#completion-percent");
    const sectionsEl = document.querySelector("#completion-sections");
    const fillEl = document.querySelector("#completion-fill");
    const trackEl = document.querySelector(".completion-track");
    if (!percentEl || !sectionsEl || !fillEl || !trackEl) return;

    const count = stepDefinitions.filter((step) => Boolean(doneMap[step.key])).length;
    const percent = Math.round((count / 4) * 100);
    percentEl.textContent = `${percent}%`;
    sectionsEl.textContent = `${count} of 4 sections saved`;
    fillEl.style.width = `${percent}%`;
    trackEl.setAttribute("aria-valuenow", String(percent));

    const currentPage = (window.location.pathname || "").split("/").pop();
    stepDefinitions.forEach((step) => {
      const link = document.querySelector(`.profile-steps a[href="${step.href}"]`);
      if (!link) return;
      const isDone = Boolean(doneMap[step.key]);
      const isCurrent = step.href === currentPage;
      const numberEl = link.querySelector(".profile-step__number");
      const statusEl = link.querySelector(".profile-step__copy small");
      link.classList.toggle("is-complete", isDone);
      link.classList.toggle("is-current", isCurrent && !isDone);
      if (isCurrent) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
      if (numberEl) {
        if (isDone) {
          numberEl.innerHTML = '<span class="profile-step-check"><img src="../assets/icons/profile-step-check.svg" alt=""></span>';
        } else {
          numberEl.textContent = step.number;
        }
      }
      if (statusEl) {
        statusEl.textContent = isDone ? "Completed" : (isCurrent ? "In progress" : "Not started");
      }
    });
  }

  function readLocalSavedMap() {
    const saved = new Set(window.PlaceTrackProfile?.read?.().savedSections || []);
    return {
      personalDetails: saved.has("personalDetails"),
      educationalDetails: saved.has("educationalDetails"),
      skillsCertifications: saved.has("skillsCertifications"),
      resume: saved.has("resume"),
    };
  }

  async function refreshCompletion() {
    const percentEl = document.querySelector("#completion-percent");
    if (!percentEl) return;
    // Paint immediately from locally saved sections so navigating never flashes fake progress.
    const localMap = readLocalSavedMap();
    applyCompletionUI(localMap);
    try {
      const [profile, skills, resume] = await Promise.all([
        window.PlaceTrackAPI.profile(),
        window.PlaceTrackAPI.skills(),
        window.PlaceTrackAPI.request("/student/resume"),
      ]);
      const details = profile.academic_details || {};
      const doneMap = {
        personalDetails: Boolean(localMap.personalDetails || (profile.full_name && profile.contact_number && profile.city)),
        educationalDetails: Boolean(localMap.educationalDetails || academicKeys.some((key) => Boolean(String(details[key] || "").trim()))),
        skillsCertifications: Boolean(localMap.skillsCertifications || (Array.isArray(skills) && skills.length > 0)),
        resume: Boolean(resume),
      };
      applyCompletionUI(doneMap);
    } catch {}
  }

  window.PlaceTrackProfileCompletion = { refresh: refreshCompletion, apply: applyCompletionUI };
  refreshCompletion();

  document.querySelector("#sidebar-logout-button")?.addEventListener("click", () => {
    window.PlaceTrackAuth.signOut();
    window.location.href = "../index.html";
  });
})();
