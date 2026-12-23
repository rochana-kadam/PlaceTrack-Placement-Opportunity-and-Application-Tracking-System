 (async () => {
  if (!window.PlaceTrackAuth.requireStudentSession()) return;

  const [dashboard, opportunities, student, skills, resume] = await Promise.all([window.PlaceTrackAPI.dashboard(),window.PlaceTrackAPI.opportunities(),window.PlaceTrackAPI.profile(),window.PlaceTrackAPI.skills(),window.PlaceTrackAPI.request("/student/resume")]);
  const academicDetails = student.academic_details || {};
  const hasPersonal = Boolean(student.full_name && student.contact_number && student.city);
  const hasRealAcademics = ["tenthInstitution","tenthPercentage","twelfthInstitution","twelfthPercentage","graduationInstitution","graduationScore","currentInstitution","currentScore"].some((key) => Boolean(String(academicDetails[key] || "").trim()));
  const hasSkills = skills.length > 0;
  const hasResume = Boolean(resume);
  const profilePercent = Math.round(([hasPersonal, hasRealAcademics, hasSkills, hasResume].filter(Boolean).length / 4) * 100);
  const fmt = value => new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"short",year:"numeric"}).format(new Date(value));
  const rawEvents = Array.isArray(dashboard.upcoming_events)
    ? dashboard.upcoming_events
    : (dashboard.upcoming_deadlines || []).map((o) => ({
        title: `${o.company} · ${o.role}`,
        event_type: "Application deadline",
        date: o.deadline,
        time: "",
        location: o.location,
        target: "",
      }));
  const viewModel = {student:{name:student.full_name,profileCompletion:profilePercent}, opportunities:opportunities.map(o=>({...o,id:String(o.id),monogram:o.company.slice(0,3).toUpperCase(),deadline:fmt(o.deadline)})),applications:dashboard.recent_applications.map(a=>({company:a.company,position:a.job_title,date:fmt(a.applied_at),status:a.status})),events:rawEvents.map(ev=>{const d=new Date(`${String(ev.date).slice(0,10)}T00:00:00`);return{day:String(d.getDate()).padStart(2,"0"),month:new Intl.DateTimeFormat("en",{month:"short"}).format(d).toUpperCase(),title:ev.title,type:ev.event_type||"Campus event",time:ev.time||"",place:ev.location||"",target:ev.target||""};}),announcement:{message:dashboard.recent_notifications[0]?.title||"Placement updates",detail:dashboard.recent_notifications[0]?.message||"View your latest placement updates."},stats:[{value:String(dashboard.total_applications),label:"Total Applications",icon:"document",tone:"blue",target:"student-applications.html"},{value:String(dashboard.under_review),label:"Applications Under Review",icon:"briefcase",tone:"blue",target:"student-applications.html"},{value:String(dashboard.interviews),label:"Interview-stage Applications",icon:"calendar",tone:"purple",target:"student-applications.html"},{value:String(dashboard.offers),label:"Offers Received",icon:"award",tone:"green",target:"student-applications.html"}]};
  const welcomeName = document.querySelector("#welcome-name");
  if (welcomeName) welcomeName.textContent = (student.full_name || "Student").trim().split(/\s+/)[0];
  const savedSections = new Set([
    hasPersonal && "personalDetails",
    hasRealAcademics && "educationalDetails",
    hasSkills && "skillsCertifications",
    hasResume && "resume",
  ].filter(Boolean));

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

  document.querySelector("#dashboard-stats").innerHTML = viewModel.stats.map((stat) => `
    <a class="stat-card" href="${stat.target}" aria-label="${escapeHtml(stat.value)} ${escapeHtml(stat.label)}">
      <span class="stat-card__value">${escapeHtml(stat.value)}</span><span class="stat-card__label">${escapeHtml(stat.label)}</span>
      <span class="stat-card__icon stat-card__icon--${escapeHtml(stat.tone)}">${statIcons[stat.icon] || ""}</span>
    </a>`).join("");

  const opportunityList = document.querySelector("#opportunity-list");
  function renderOpportunities(query = "") {
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = viewModel.opportunities.filter((item) => [item.company, item.type, item.location, item.role, ...item.skills].join(" ").toLocaleLowerCase().includes(normalized));
    opportunityList.innerHTML = filtered.map((item) => `
      <article class="opportunity-card" data-opportunity-id="${escapeHtml(item.id)}">
        <div class="opportunity-card__company"><span class="company-mark ${item.monogram.length > 1 ? "is-wordmark" : ""}">${escapeHtml(item.monogram)}</span><span class="company-copy"><strong>${escapeHtml(item.company)}</strong><small>${escapeHtml(item.type)} · ${escapeHtml(item.location)}</small></span></div>
        <h3>${escapeHtml(item.role)}</h3><div class="opportunity-tags">${item.skills.map((skill) => `<span class="opportunity-tag">${escapeHtml(skill)}</span>`).join("")}</div>
        <div class="opportunity-card__footer"><span class="opportunity-deadline"><small>Apply by</small><strong>${escapeHtml(item.deadline)}</strong></span><button class="details-button" type="button" data-view-opportunity="${escapeHtml(item.id)}">View Details</button></div>
      </article>`).join("");
    const emptyState = document.querySelector("#empty-search");
    emptyState.hidden = filtered.length > 0;
    emptyState.textContent = viewModel.opportunities.length === 0 ? "No active placement opportunities yet. Check back soon." : "No opportunities match your search.";
  }
  renderOpportunities();

  document.querySelector("#applications-list").innerHTML = viewModel.applications.length
    ? viewModel.applications.map((application) => {
        const statusClass = application.status.toLowerCase().replace(/\s+/g, "-");
        return `<tr><td>${escapeHtml(application.company)}</td><td>${escapeHtml(application.position)}</td><td>${escapeHtml(application.date)}</td><td><span class="status-pill status-pill--${escapeHtml(statusClass)}">${escapeHtml(application.status)}</span></td></tr>`;
      }).join("")
    : '<tr><td colspan="4" class="dashboard-empty-cell">No applications submitted yet.</td></tr>';

  document.querySelector("#events-list").innerHTML = viewModel.events.length
    ? viewModel.events.map((item) => {
        const meta = [item.time, item.place].filter(Boolean).join(" · ") || "See details";
        const body = `<time class="event-date"><small>${escapeHtml(item.month)}</small><strong>${escapeHtml(item.day)}</strong></time><div class="event-copy"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.type)}</p><small><span aria-hidden="true">◷</span> ${escapeHtml(meta)}</small></div>`;
        return item.target
          ? `<a class="event-row event-row--link" href="${escapeHtml(item.target)}">${body}</a>`
          : `<article class="event-row">${body}</article>`;
      }).join("")
    : '<p class="events-empty">No upcoming interviews or campus events scheduled right now.</p>';
  document.querySelector("#announcement-message").textContent = viewModel.announcement.message;
  document.querySelector("#announcement-link").textContent = viewModel.announcement.detail;

  document.querySelector("#opportunity-search").addEventListener("input", (event) => renderOpportunities(event.target.value));

  const dialog = document.querySelector("#opportunity-dialog");
  document.addEventListener("click", (event) => {
    const detailsButton = event.target.closest("[data-view-opportunity]");
    if (!detailsButton) return;
    const item = viewModel.opportunities.find((opportunity) => opportunity.id === detailsButton.dataset.viewOpportunity);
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
    const id=document.querySelector("#dialog-apply").dataset.opportunityId;
    dialog.close();
    window.PlaceTrackProfile.save("opportunityActivity",{pendingOpportunityId:id});
    window.location.href=`student-application-confirmation.html?opportunityId=${encodeURIComponent(id)}`;
  });

})().catch(error=>{const banner=document.querySelector("#announcement-message");if(banner)banner.textContent=error.message;});
