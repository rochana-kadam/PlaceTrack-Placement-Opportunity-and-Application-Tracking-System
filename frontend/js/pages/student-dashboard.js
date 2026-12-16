(() => {
  const auth = window.PlaceTrackAuth.read();
  if (!auth.authenticated) {
    window.location.replace("../index.html");
    return;
  }

  const sample = window.PlaceTrackDashboardSample;
  const profile = window.PlaceTrackProfile.read();
  const savedSections = new Set(profile.savedSections || []);
  const registration = window.PlaceTrackRegistration.read();
  const registrationDetails = registration.personalDetails || {};
  const hasRegistration = Boolean(registrationDetails.fullName || registrationDetails.collegeEmail);
  const profilePercent = profile.completion?.isComplete
    ? 100
    : savedSections.size
      ? Math.round((Math.min(4, savedSections.size) / 4) * 100)
      : hasRegistration ? 0 : sample.student.profileCompletion;

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  document.querySelector("#profile-percent").textContent = `${profilePercent}%`;
  document.querySelector(".profile-progress-track").setAttribute("aria-valuenow", String(profilePercent));
  document.querySelector("#profile-progress-fill").style.width = `${profilePercent}%`;

  const profileDestinations = [
    ["personalDetails", "student-profile-personal.html"],
    ["educationalDetails", "student-profile-education.html"],
    ["skillsCertifications", "student-profile-skills.html"],
    ["resume", "student-profile-resume.html"],
  ];
  const nextProfileStep = profileDestinations.find(([section]) => !savedSections.has(section));
  const completeProfileLink = document.querySelector("#complete-profile-link");
  completeProfileLink.href = profilePercent >= 100 ? "student-profile-personal.html" : (nextProfileStep?.[1] || "student-profile-personal.html");
  completeProfileLink.innerHTML = profilePercent >= 100 ? 'View Profile <span aria-hidden="true">→</span>' : 'Complete Profile <span aria-hidden="true">→</span>';
  if (profilePercent >= 100) document.querySelector("#profile-message").textContent = "Your profile is complete and placement-ready.";
  else if (profilePercent === 0) document.querySelector("#profile-message").textContent = "Complete your profile details to help placement teams discover you.";

  const statIcons = {
    briefcase: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="6" width="14" height="11" rx="2"/><path d="M7 6V4h6v2M3 10h14m-8 0v2h2v-2"/></svg>',
    document: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h7l4 4v10H5zM12 3v4h4M8 11h5M8 14h5"/></svg>',
    calendar: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M6 2v4m8-4v4M3 8h14M7 11h2m2 0h2m-6 3h2"/></svg>',
    award: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="7" r="4"/><path d="m7.5 10.2-1 7 3.5-2 3.5 2-1-7"/></svg>',
  };

  document.querySelector("#dashboard-stats").innerHTML = sample.stats.map((stat) => `
    <a class="stat-card" href="${stat.target}" aria-label="${escapeHtml(stat.value)} ${escapeHtml(stat.label)}">
      <span class="stat-card__value">${escapeHtml(stat.value)}</span><span class="stat-card__label">${escapeHtml(stat.label)}</span>
      <span class="stat-card__icon stat-card__icon--${escapeHtml(stat.tone)}">${statIcons[stat.icon] || ""}</span>
    </a>`).join("");

  const opportunityList = document.querySelector("#opportunity-list");
  function renderOpportunities(query = "") {
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = sample.opportunities.filter((item) => [item.company, item.type, item.location, item.role, ...item.skills].join(" ").toLocaleLowerCase().includes(normalized));
    opportunityList.innerHTML = filtered.map((item) => `
      <article class="opportunity-card" data-opportunity-id="${escapeHtml(item.id)}">
        <div class="opportunity-card__company"><span class="company-mark ${item.monogram.length > 1 ? "is-wordmark" : ""}">${escapeHtml(item.monogram)}</span><span class="company-copy"><strong>${escapeHtml(item.company)}</strong><small>${escapeHtml(item.type)} · ${escapeHtml(item.location)}</small></span></div>
        <h3>${escapeHtml(item.role)}</h3><div class="opportunity-tags">${item.skills.map((skill) => `<span class="opportunity-tag">${escapeHtml(skill)}</span>`).join("")}</div>
        <div class="opportunity-card__footer"><span class="opportunity-deadline"><small>Apply by</small><strong>${escapeHtml(item.deadline)}</strong></span><button class="details-button" type="button" data-view-opportunity="${escapeHtml(item.id)}">View Details</button></div>
      </article>`).join("");
    document.querySelector("#empty-search").hidden = filtered.length > 0;
  }
  renderOpportunities();

  document.querySelector("#applications-list").innerHTML = sample.applications.map((application) => {
    const statusClass = application.status.toLowerCase().replace(/\s+/g, "-");
    return `<tr><td>${escapeHtml(application.company)}</td><td>${escapeHtml(application.position)}</td><td>${escapeHtml(application.date)}</td><td><span class="status-pill status-pill--${escapeHtml(statusClass)}">${escapeHtml(application.status)}</span></td></tr>`;
  }).join("");

  document.querySelector("#events-list").innerHTML = sample.events.map((item) => `
    <article class="event-row"><time class="event-date"><small>${escapeHtml(item.month)}</small><strong>${escapeHtml(item.day)}</strong></time><div class="event-copy"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.type)}</p><small><span aria-hidden="true">◷</span> ${escapeHtml(item.time)} · ${escapeHtml(item.place)}</small></div></article>`).join("");
  document.querySelector("#announcement-message").textContent = sample.announcement.message;
  document.querySelector("#announcement-link").textContent = sample.announcement.detail;

  function showToast(message) {
    window.dispatchEvent(new CustomEvent("placetrack:notice", { detail:message }));
  }
  document.querySelector("#opportunity-search").addEventListener("input", (event) => renderOpportunities(event.target.value));

  const dialog = document.querySelector("#opportunity-dialog");
  document.addEventListener("click", (event) => {
    const detailsButton = event.target.closest("[data-view-opportunity]");
    if (!detailsButton) return;
    const item = sample.opportunities.find((opportunity) => opportunity.id === detailsButton.dataset.viewOpportunity);
    if (!item) return;
    document.querySelector("#dialog-company").textContent = `${item.company} · ${item.type}`;
    document.querySelector("#dialog-title").textContent = item.role;
    document.querySelector("#dialog-meta").textContent = item.location;
    document.querySelector("#dialog-skills").innerHTML = item.skills.map((skill) => `<span class="opportunity-tag">${escapeHtml(skill)}</span>`).join("");
    document.querySelector("#dialog-deadline").textContent = `Applications close ${item.deadline}.`;
    document.querySelector("#dialog-apply").dataset.opportunityId = item.id;
    dialog.showModal();
  });
  document.querySelector("#dialog-apply").addEventListener("click", () => {
    dialog.close();
    showToast("Application submission will be available when opportunities are connected.");
  });

})();
