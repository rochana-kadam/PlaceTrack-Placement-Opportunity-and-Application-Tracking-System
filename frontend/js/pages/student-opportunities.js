 (async () => {
  if (!window.PlaceTrackAuth.read().authenticated) return;
  const rows = await window.PlaceTrackAPI.opportunities().catch(() => []);
  const opportunities = rows.map(item => ({...item, id:String(item.id), monogram:item.company.slice(0,3).toUpperCase(), workMode:item.workMode || "On-site", status:"Open", postedAt:item.posted_at||item.deadline, salaryValue:Number(item.salary.match(/[\d.]+/)?.[0]||0)}));
  const records = await window.PlaceTrackAPI.applications().catch(() => []);
  const appByOppId = (id) => records.find(a => String(a.opportunity_id) === String(id));
  const isWithdrawnApp = (id) => {
    const app = appByOppId(id);
    return Boolean(app && String(app.source_status || app.status || "").toLowerCase() === "withdrawn");
  };
  const isActiveApplied = (id) => {
    const app = appByOppId(id);
    return Boolean(app && String(app.source_status || app.status || "").toLowerCase() !== "withdrawn");
  };
  let savedSet = new Set((await window.PlaceTrackAPI.savedOpportunities().catch(()=>[])).map(String));
  const profileStore = window.PlaceTrackProfile;
  const pageSize = 4;
  let currentPage = 1;
  let activeView = new URLSearchParams(window.location.search).get("view") === "saved" ? "saved" : "all";
  let visibleOpportunities = [];
  const viewTabs = [...document.querySelectorAll("[data-view-tab]")];

  const searchInput = document.querySelector("#opportunity-filter-search");
  const headerSearch = document.querySelector("#opportunity-search");
  const filters = {
    type: document.querySelector("#job-type-filter"),
    location: document.querySelector("#location-filter"),
    skill: document.querySelector("#skills-filter"),
    sort: document.querySelector("#sort-order"),
  };

  function addOptions(select, values) {
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.append(option);
    });
  }
  addOptions(filters.type, [...new Set(opportunities.map((item) => item.type))].sort());
  addOptions(filters.location, [...new Set(opportunities.map((item) => item.location))].sort());
  addOptions(filters.skill, [...new Set(opportunities.flatMap((item) => item.skills))].sort());

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const bookmarkIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 3.5h9v13l-4.5-2.8-4.5 2.8z"/></svg>';
  const mapIcon = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 12s4-4.1 4-7a4 4 0 0 0-8 0c0 2.9 4 7 4 7Z"/><circle cx="7" cy="5" r="1.2"/></svg>';
  const eligibilityIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 1.7 5.2 1.9v3.5c0 3.2-2 5.6-5.2 7.2-3.2-1.6-5.2-4-5.2-7.2V3.6z"/><path d="m5.8 7.7 1.5 1.5 3-3"/></svg>';
  const salaryIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.7" y="3.5" width="12.6" height="9" rx="1.3"/><circle cx="8" cy="8" r="2.1"/><path d="M4 5.5h.1m7.8 5h.1"/></svg>';
  const calendarIcon = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3.5" width="12" height="10.5" rx="1.5"/><path d="M5 2v3m6-3v3M2 6.5h12"/></svg>';

  function savedIds() {
    return [...savedSet];
  }

  function renderCard(item) {
    const bookmarked = savedIds().includes(item.id);
    const applied = isActiveApplied(item.id);
    const withdrawn = isWithdrawnApp(item.id);
    const closed = item.status !== "Open";
    const ineligible = item.eligible === false;
    const actionLabel = applied ? "Applied" : ineligible ? "Not Eligible" : withdrawn ? "Re-apply" : "Apply Now";
    return `<article class="listing-card" data-opportunity-id="${escapeHtml(item.id)}">
      <div class="listing-card__top">
        <span class="listing-company-mark ${item.monogram.length > 1 ? "listing-company-mark--word" : ""}">${escapeHtml(item.monogram)}</span>
        <span class="listing-company-copy"><strong>${escapeHtml(item.company)}</strong><small class="listing-location">${mapIcon}<span>${escapeHtml(item.location)} · ${escapeHtml(item.workMode)}</span></small></span>
        <div class="listing-card__tools"><span class="listing-status ${closed ? "is-closed" : ""}">${escapeHtml(item.status)}</span><button class="bookmark-button" type="button" data-bookmark="${escapeHtml(item.id)}" aria-label="${bookmarked ? "Remove saved" : "Save"} ${escapeHtml(item.company)} opportunity" aria-pressed="${bookmarked}">${bookmarkIcon}</button></div>
      </div>
      <div class="listing-card__heading"><h3>${escapeHtml(item.role)}</h3><span class="listing-type">${escapeHtml(item.type)}</span></div>
      <p class="listing-description">${escapeHtml(item.description)}</p>
      <div class="listing-skills">${item.skills.map((skill) => `<span class="listing-skill">${escapeHtml(skill)}</span>`).join("")}</div>
      <div class="listing-eligibility">${eligibilityIcon}<span>${escapeHtml(item.eligibility)}</span></div>
      <div class="listing-card__salary-deadline"><span class="listing-salary">${salaryIcon}${escapeHtml(item.salary)}</span><span class="listing-deadline">${calendarIcon}${escapeHtml(item.status === "Open" ? `Apply by ${item.deadline}` : item.deadline)}</span></div>
      <div class="listing-card__actions"><button class="listing-action" type="button" data-details="${escapeHtml(item.id)}">View Details</button><button class="listing-action listing-action--primary" type="button" data-apply="${escapeHtml(item.id)}" ${closed || applied || ineligible ? "disabled" : ""}>${actionLabel}</button></div>
    </article>`;
  }

  function getFilteredOpportunities() {
    const query = (searchInput.value || headerSearch.value).trim().toLocaleLowerCase();
    const matches = opportunities.filter((item) => {
      if (activeView === "saved" && !savedSet.has(item.id)) return false;
      const searchable = [item.company, item.role, item.location, item.workMode, item.type, item.description, item.eligibility, item.salary, ...item.skills].join(" ").toLocaleLowerCase();
      return (!query || searchable.includes(query))
        && (!filters.type.value || item.type === filters.type.value)
        && (!filters.location.value || item.location === filters.location.value)
        && (!filters.skill.value || item.skills.includes(filters.skill.value));
    });
    const sort = filters.sort.value;
    if (sort === "oldest") matches.sort((a, b) => a.postedAt.localeCompare(b.postedAt));
    else if (sort === "salary-high") matches.sort((a, b) => b.salaryValue - a.salaryValue);
    else if (sort === "salary-low") matches.sort((a, b) => a.salaryValue - b.salaryValue);
    else matches.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
    return matches;
  }

  function renderPagination(totalPages) {
    const controls = document.querySelector("#pagination-controls");
    const previous = document.createElement("button");
    previous.className = "page-button page-button--wide";
    previous.type = "button";
    previous.textContent = "Previous";
    previous.disabled = currentPage === 1;
    previous.addEventListener("click", () => { currentPage -= 1; render(); });
    controls.replaceChildren(previous);

    for (let page = 1; page <= totalPages; page += 1) {
      const button = document.createElement("button");
      button.className = `page-button ${page === currentPage ? "is-current" : ""}`;
      button.type = "button";
      button.textContent = String(page);
      button.setAttribute("aria-label", `Page ${page}`);
      if (page === currentPage) button.setAttribute("aria-current", "page");
      button.addEventListener("click", () => { currentPage = page; render(); });
      controls.append(button);
    }

    const next = document.createElement("button");
    next.className = "page-button page-button--wide";
    next.type = "button";
    next.textContent = "Next";
    next.disabled = currentPage === totalPages;
    next.addEventListener("click", () => { currentPage += 1; render(); });
    controls.append(next);
  }

  function updateTabUI() {
    const allCountEl = document.querySelector("#tab-count-all");
    const savedCountEl = document.querySelector("#tab-count-saved");
    const savedVisibleCount = opportunities.filter((item) => savedSet.has(item.id)).length;
    if (allCountEl) allCountEl.textContent = String(opportunities.length);
    if (savedCountEl) savedCountEl.textContent = String(savedVisibleCount);
    viewTabs.forEach((tab) => {
      const active = tab.dataset.viewTab === activeView;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function render() {
    updateTabUI();
    visibleOpportunities = getFilteredOpportunities();
    const totalPages = Math.max(1, Math.ceil(visibleOpportunities.length / pageSize));
    currentPage = Math.min(currentPage, totalPages);
    const start = (currentPage - 1) * pageSize;
    const pageItems = visibleOpportunities.slice(start, start + pageSize);
    const openCount = visibleOpportunities.filter((item) => item.status === "Open").length;
    const closedCount = visibleOpportunities.length - openCount;

    document.querySelector("#result-count").textContent = String(visibleOpportunities.length);
    document.querySelector("#results-breakdown").textContent = `${openCount} open · ${closedCount} closed`;
    document.querySelector("#opportunity-card-grid").innerHTML = pageItems.map(renderCard).join("");
    const emptyEl = document.querySelector("#opportunity-empty");
    const emptyTitle = emptyEl.querySelector("strong");
    const emptyNote = emptyEl.querySelector("span");
    const emptyBtn = emptyEl.querySelector("button");
    if (activeView === "saved" && !opportunities.some((item) => savedSet.has(item.id))) {
      emptyTitle.textContent = "No saved jobs yet";
      emptyNote.textContent = "Click the bookmark icon on any opportunity to save it here for quick access.";
      emptyBtn.textContent = "Browse all opportunities";
    } else {
      emptyTitle.textContent = "No opportunities found";
      emptyNote.textContent = "Try changing your search or filters.";
      emptyBtn.textContent = "Clear filters";
    }
    emptyEl.hidden = visibleOpportunities.length > 0;
    document.querySelector("#opportunity-card-grid").hidden = visibleOpportunities.length === 0;
    document.querySelector(".opportunity-pagination").hidden = visibleOpportunities.length === 0;
    document.querySelector("#pagination-summary").textContent = visibleOpportunities.length
      ? `Showing ${start + 1}–${Math.min(start + pageSize, visibleOpportunities.length)} of ${visibleOpportunities.length} opportunities`
      : "";
    renderPagination(totalPages);
  }

  function clearFilters() {
    searchInput.value = "";
    headerSearch.value = "";
    Object.values(filters).forEach((select) => { if (select !== filters.sort) select.value = ""; });
    filters.sort.value = "newest";
    currentPage = 1;
    render();
  }

  viewTabs.forEach((tab) => tab.addEventListener("click", () => {
    activeView = tab.dataset.viewTab === "saved" ? "saved" : "all";
    currentPage = 1;
    render();
  }));

  [searchInput, headerSearch].forEach((input) => input.addEventListener("input", () => {
    if (input === searchInput) headerSearch.value = input.value;
    else searchInput.value = input.value;
    currentPage = 1;
    render();
  }));
  document.querySelector("#opportunity-filters").addEventListener("submit", (event) => {
    event.preventDefault();
    currentPage = 1;
    render();
  });
  Object.values(filters).forEach((select) => select.addEventListener("change", () => { currentPage = 1; render(); }));
  document.querySelector("#clear-filters").addEventListener("click", clearFilters);
  document.querySelector("#empty-clear-filters").addEventListener("click", () => {
    if (activeView === "saved" && !opportunities.some((item) => savedSet.has(item.id))) {
      activeView = "all";
      currentPage = 1;
      render();
      return;
    }
    clearFilters();
  });

  const detailDialog = document.querySelector("#opportunity-detail-dialog");
  function showDetails(id) {
    const item = opportunities.find((opportunity) => opportunity.id === id);
    if (!item) return;
    document.querySelector("#detail-company").textContent = item.company;
    document.querySelector("#detail-title").textContent = item.role;
    document.querySelector("#detail-location").textContent = `${item.location} · ${item.workMode} · ${item.type}`;
    document.querySelector("#detail-description").textContent = item.description;
    document.querySelector("#detail-meta").innerHTML = `<span>${escapeHtml(item.salary)}</span><span>${escapeHtml(item.status)}</span>`;
    document.querySelector("#detail-skills").innerHTML = item.skills.map((skill) => `<span class="listing-skill">${escapeHtml(skill)}</span>`).join("");
    document.querySelector("#detail-eligibility").textContent = `Eligibility: ${item.eligibility}`;
    document.querySelector("#detail-deadline").textContent = item.status === "Open" ? `Apply by ${item.deadline}` : item.deadline;
    const applyButton = document.querySelector("#detail-apply-button");
    const applied = isActiveApplied(item.id);
    const withdrawn = isWithdrawnApp(item.id);
    const ineligible = item.eligible === false;
    applyButton.dataset.opportunityId = item.id;
    applyButton.disabled = item.status !== "Open" || applied || ineligible;
    applyButton.textContent = applied ? "Applied" : ineligible ? "Not Eligible" : item.status !== "Open" ? "Applications closed" : withdrawn ? "Re-apply" : "Apply Now";
    const status = document.querySelector("#detail-status");
    status.hidden = !applied && !withdrawn && !ineligible;
    status.classList.toggle("is-ineligible", !applied && ineligible);
    status.textContent = applied
      ? "You have already applied to this opportunity."
      : ineligible
        ? "Your profile does not currently meet the eligibility criteria for this opportunity."
        : withdrawn
          ? "You previously withdrew this application. Re-applying will resend your latest profile."
          : "";
    detailDialog.showModal();
  }

  function applyToOpportunity(id) {
    const item = opportunities.find((opportunity) => opportunity.id === id);
    if (!item || item.status !== "Open" || item.eligible === false || isActiveApplied(id)) return;
    if (detailDialog.open) detailDialog.close();
    const reapplyQuery = isWithdrawnApp(id) ? "&reapply=1" : "";
    profileStore.save("opportunityActivity", { pendingOpportunityId:id });
    window.location.href = `student-application-confirmation.html?opportunityId=${encodeURIComponent(id)}${reapplyQuery}`;
  }

  document.addEventListener("click", (event) => {
    const detailsButton = event.target.closest("[data-details]");
    if (detailsButton) { showDetails(detailsButton.dataset.details); return; }
    const applyButton = event.target.closest("[data-apply]");
    if (applyButton && !applyButton.disabled) { applyToOpportunity(applyButton.dataset.apply); return; }
    const bookmarkButton = event.target.closest("[data-bookmark]");
    if (bookmarkButton) {
      const id = bookmarkButton.dataset.bookmark;
      const wasSaved=savedSet.has(id);
      (wasSaved?window.PlaceTrackAPI.request(`/student/saved-opportunities/${id}`,{method:"DELETE"}):window.PlaceTrackAPI.request(`/student/saved-opportunities/${id}`,{method:"POST"})).then(()=>{if(wasSaved)savedSet.delete(id);else savedSet.add(id);render();const item=opportunities.find(opportunity=>opportunity.id===id);window.dispatchEvent(new CustomEvent("placetrack:notice",{detail:`${wasSaved?"Removed":"Saved"} ${item.company} ${wasSaved?"from":"to"} Saved Jobs.`}));}).catch(error=>window.dispatchEvent(new CustomEvent("placetrack:notice",{detail:error.message})));
    }
  });
  document.querySelector("#detail-apply-button").addEventListener("click", (event) => applyToOpportunity(event.currentTarget.dataset.opportunityId));

  const initialParams = new URLSearchParams(window.location.search);
  const initialSearch = initialParams.get("search") || "";
  if (initialSearch) {
    searchInput.value = initialSearch;
    headerSearch.value = initialSearch;
  }
  render();
  const linkedOpportunityId = initialParams.get("opportunityId");
  if (linkedOpportunityId && opportunities.some((item) => item.id === linkedOpportunityId)) showDetails(linkedOpportunityId);
})();
