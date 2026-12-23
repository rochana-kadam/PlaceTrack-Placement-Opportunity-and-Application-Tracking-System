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
  async function refreshCompletion() {
    const percentEl = document.querySelector("#completion-percent");
    const sectionsEl = document.querySelector("#completion-sections");
    const fillEl = document.querySelector("#completion-fill");
    const trackEl = document.querySelector(".completion-track");
    if (!percentEl || !sectionsEl || !fillEl || !trackEl) return;
    try {
      const [profile, skills, resume] = await Promise.all([
        window.PlaceTrackAPI.profile(),
        window.PlaceTrackAPI.skills(),
        window.PlaceTrackAPI.request("/student/resume"),
      ]);
      const details = profile.academic_details || {};
      const hasPersonal = Boolean(profile.full_name && profile.contact_number && profile.city);
      const hasAcademics = academicKeys.some((key) => Boolean(String(details[key] || "").trim()));
      const hasSkills = Array.isArray(skills) && skills.length > 0;
      const hasResume = Boolean(resume);
      const count = [hasPersonal, hasAcademics, hasSkills, hasResume].filter(Boolean).length;
      const percent = Math.round((count / 4) * 100);
      percentEl.textContent = `${percent}%`;
      sectionsEl.textContent = `${count} of 4 sections saved`;
      fillEl.style.width = `${percent}%`;
      trackEl.setAttribute("aria-valuenow", String(percent));
    } catch {}
  }
  window.PlaceTrackProfileCompletion = { refresh: refreshCompletion };
  refreshCompletion();
})();
