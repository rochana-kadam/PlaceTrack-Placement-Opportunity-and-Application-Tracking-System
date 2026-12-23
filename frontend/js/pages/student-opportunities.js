 (async () => {
  if (!window.PlaceTrackAuth.read().authenticated) return;
  const rows = await window.PlaceTrackAPI.opportunities().catch(() => []);
  const opportunities = rows.map(item => ({...item, id:String(item.id), monogram:item.company.slice(0,3).toUpperCase(), workMode:item.workMode || "On-site", status:"Open", postedAt:item.posted_at||item.deadline, salaryValue:Number(item.salary.match(/[\d.]+/)?.[0]||0)}));
  const records = await window.PlaceTrackAPI.applications().catch(() => []);
  const appliedIds = () => records.map(a=>String(a.opportunity_id));
  let savedSet = new Set((await window.PlaceTrackAPI.savedOpportunities().catch(()=>[])).map(String));
  const profileStore = window.PlaceTrackProfile;
  const pageSize = 4;
  let currentPage = 1;
  let visibleOpportunities = [];

  const searchInput = document.querySelector("#opportunity-filter-search");
  const headerSearch = document.querySelector("#opportunity-search");
  const filters = {
    type: document.querySelector("#job-type-filter"),
    location: document.querySelector("#location-filter"),
    skill: document.querySelector("#skills-filter"),
    eligibility: document.querySelector("#eligibility-filter"),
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
  addOptions(filters.eligibility, ["CGPA ≥ 7.0", "CGPA ≥ 6.5", "CGPA ≥ 6.0", "Portfolio required"]);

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
    const applied = appliedIds().includes(item.id);
    const closed = item.status !== "Open";
    const ineligible = item.eligible === false;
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
      <div class="listing-card__actions"><button class="listing-action" type="button" data-details="${escapeHtml(item.id)}">View Details</button><button class="listing-action listing-action--primary" type="button" data-apply="${escapeHtml(item.id)}" ${closed || applied || ineligible ? "disabled" : ""}>${applied ? "Applied" : ineligible ? "Not Eligible" : "Apply Now"}</button></div>
    </article>`;
  }

  function eligibilityMatches(item, value) {
    if (!value) return true;
    if (value === "Portfolio required") return item.eligibility.toLocaleLowerCase().includes("portfolio");
    const threshold = Number(value.match(/[\d.]+/)?.[0]);
    const itemThreshold = Number(item.min_grad_pct) / 10;
    return Number.isFinite(threshold) && itemThreshold >= threshold;
  }

  function getFilteredOpportunities() {
    const query = (searchInput.value || headerSearch.value).trim().toLocaleLowerCase();
    const matches = opportunities.filter((item) => {
      const searchable = [item.company, item.role, item.location, item.workMode, item.type, item.description, item.eligibility, item.salary, ...item.skills].join(" ").toLocaleLowerCase();
      return (!query || searchable.includes(query))
        && (!filters.type.value || item.type === filters.type.value)
        && (!filters.location.value || item.location === filters.location.value)
        && (!filters.skill.value || item.skills.includes(filters.skill.value))
        && eligibilityMatches(item, filters.eligibility.value);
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

  function render() {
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
    document.querySelector("#opportunity-empty").hidden = visibleOpportunities.length > 0;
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
  document.querySelector("#empty-clear-filters").addEventListener("click", clearFilters);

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
    const applied = appliedIds().includes(item.id);
    const ineligible = item.eligible === false;
    applyButton.dataset.opportunityId = item.id;
    applyButton.disabled = item.status !== "Open" || applied || ineligible;
    applyButton.textContent = applied ? "Applied" : ineligible ? "Not Eligible" : item.status === "Open" ? "Apply Now" : "Applications closed";
    const status = document.querySelector("#detail-status");
    status.hidden = !applied && !ineligible;
    status.classList.toggle("is-ineligible", !applied && ineligible);
    status.textContent = applied ? "You have already applied to this opportunity." : ineligible ? "Your profile does not currently meet the eligibility criteria for this opportunity." : "";
    detailDialog.showModal();
  }

  function applyToOpportunity(id) {
    const item = opportunities.find((opportunity) => opportunity.id === id);
    if (!item || item.status !== "Open" || item.eligible === false || appliedIds().includes(id)) return;
    if (detailDialog.open) detailDialog.close();
    profileStore.save("opportunityActivity", { pendingOpportunityId:id });
    window.location.href = `student-application-confirmation.html?opportunityId=${encodeURIComponent(id)}`;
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
      (wasSaved?window.PlaceTrackAPI.request(`/student/saved-opportunities/${id}`,{method:"DELETE"}):window.PlaceTrackAPI.request(`/student/saved-opportunities/${id}`,{method:"POST"})).then(()=>{if(wasSaved)savedSet.delete(id);else savedSet.add(id);render();const item=opportunities.find(opportunity=>opportunity.id===id);window.dispatchEvent(new CustomEvent("placetrack:notice",{detail:`${wasSaved?"Removed":"Saved"} ${item.company} opportunity.`}));}).catch(error=>window.dispatchEvent(new CustomEvent("placetrack:notice",{detail:error.message})));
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
