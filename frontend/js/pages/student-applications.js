(() => {
  if (!window.PlaceTrackAuth.read().authenticated) return;

  const profileStore = window.PlaceTrackProfile;
  const getRecords = () => {
    const activity = profileStore.read().opportunityActivity || {};
    return Array.isArray(activity.applicationRecords) ? activity.applicationRecords : [];
  };
  const opportunities = window.PlaceTrackOpportunitiesSample || [];
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[character]);
  const records = getRecords().map((record) => {
    const opportunity = opportunities.find((item) => item.id === record.opportunityId);
    return { ...record, companyName:record.companyName || opportunity?.company || "Company", jobTitle:record.jobTitle || opportunity?.role || "Position", jobType:record.jobType || opportunity?.type || "—" };
  });
  const pageSize = 4;
  const state = { query:"", status:"", type:"", sort:"newest", page:1 };
  const statusFilter = document.querySelector("#application-status-filter");
  const typeFilter = document.querySelector("#application-type-filter");
  const tableBody = document.querySelector("#applications-table-body");

  const statusName = (record) => {
    const history = record.statusHistory || record.applicationStatusHistory || record.history || [];
    const latest = Array.isArray(history) ? history.filter((entry) => entry.newStatus || entry.new_status || entry.toStatus || entry.to || entry.status || entry.applicationStatus).map((entry, index) => ({
      entry,
      index,
      time:Date.parse(entry.updatedAt || entry.changedAt || entry.timestamp || entry.dateTime || entry.date || entry.createdAt || "") || 0,
    })).sort((a,b) => a.time - b.time || a.index - b.index).at(-1)?.entry : null;
    return String(latest?.newStatus || latest?.new_status || latest?.toStatus || latest?.to || latest?.status || latest?.applicationStatus || record.applicationStatus || record.status || "Applied");
  };
  const submittedTime = (record) => {
    const value = record.submissionDate || record.appliedAt || record.dateApplied || "";
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  };
  const formatDate = (record) => {
    const value = record.submissionDate || record.appliedAt || record.dateApplied || "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? (value || "—") : new Intl.DateTimeFormat("en-GB", { day:"2-digit", month:"short", year:"numeric" }).format(date);
  };
  const statusClass = (status) => status.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const makeOptions = (select, values) => values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  });
  const knownStatuses = ["Applied", "Assessment", "Interview", "Offer", "Rejected", "Withdrawn"];
  makeOptions(statusFilter, [...new Set([...knownStatuses, ...records.map(statusName)])]);
  makeOptions(typeFilter, [...new Set(records.map((record) => record.jobType).filter((type) => type && type !== "—"))].sort((a,b) => a.localeCompare(b)));

  const matchingRecords = () => {
    const query = state.query.trim().toLocaleLowerCase();
    const filtered = records.filter((record) => {
      const searchable = [record.companyName, record.jobTitle, record.jobType, record.applicationId].join(" ").toLocaleLowerCase();
      return (!query || searchable.includes(query)) && (!state.status || statusName(record) === state.status) && (!state.type || record.jobType === state.type);
    });
    return filtered.sort((a,b) => state.sort === "oldest" ? submittedTime(a) - submittedTime(b) : state.sort === "company" ? a.companyName.localeCompare(b.companyName) : submittedTime(b) - submittedTime(a));
  };

  const showDetails = (record) => {
    document.querySelector("#application-details-company").textContent = record.companyName;
    document.querySelector("#application-details-title").textContent = record.jobTitle;
    document.querySelector("#application-details-id").textContent = record.applicationId || "—";
    document.querySelector("#application-details-date").textContent = formatDate(record);
    document.querySelector("#application-details-type").textContent = record.jobType;
    document.querySelector("#application-details-status").textContent = statusName(record);
    document.querySelector("#application-details-dialog").showModal();
  };

  const renderPagination = (total, pageCount) => {
    const nav = document.querySelector("#application-page-controls");
    nav.innerHTML = "";
    if (!total) return;
    const addButton = (label, page, options = {}) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `application-page-button${options.wide ? " application-page-button--wide" : ""}${options.current ? " is-current" : ""}`;
      button.textContent = label;
      button.disabled = Boolean(options.disabled);
      if (options.current) button.setAttribute("aria-current", "page");
      button.addEventListener("click", () => { state.page = page; render(); });
      nav.append(button);
    };
    addButton("Previous", Math.max(1,state.page-1), { wide:true, disabled:state.page===1 });
    for (let page=1;page<=pageCount;page+=1) addButton(String(page), page, { current:page===state.page });
    addButton("Next", Math.min(pageCount,state.page+1), { wide:true, disabled:state.page===pageCount });
  };

  function render() {
    const filtered = matchingRecords();
    const total = filtered.length;
    const pageCount = Math.max(1,Math.ceil(total/pageSize));
    if (state.page > pageCount) state.page = pageCount;
    const visible = filtered.slice((state.page-1)*pageSize,state.page*pageSize);
    const noSubmitted = records.length === 0;
    document.querySelector("#stat-total").textContent = String(records.length).padStart(2,"0");
    document.querySelector("#stat-review").textContent = String(records.filter((record) => ["assessment","interview"].includes(statusName(record).toLocaleLowerCase())).length).padStart(2,"0");
    document.querySelector("#stat-shortlisted").textContent = String(records.filter((record) => statusName(record).toLocaleLowerCase() === "shortlisted").length).padStart(2,"0");
    document.querySelector("#stat-offers").textContent = String(records.filter((record) => statusName(record).toLocaleLowerCase() === "offer").length).padStart(2,"0");
    document.querySelector("#application-count").textContent = `${total} ${total === 1 ? "application" : "applications"}`;
    document.querySelector("#applications-empty").hidden = !noSubmitted;
    document.querySelector("#applications-no-matches").hidden = noSubmitted || total > 0;
    tableBody.closest("table").hidden = noSubmitted || total === 0;
    document.querySelector("#applications-pagination").hidden = total === 0;
    tableBody.innerHTML = visible.map((record) => {
      const status = statusName(record);
      return `<tr><td title="${escapeHtml(record.companyName)}">${escapeHtml(record.companyName)}</td><td title="${escapeHtml(record.jobTitle)}">${escapeHtml(record.jobTitle)}</td><td>${escapeHtml(record.jobType)}</td><td>${escapeHtml(formatDate(record))}</td><td><span class="application-status-badge application-status-badge--${escapeHtml(statusClass(status))}">${escapeHtml(status)}</span></td><td><button class="application-view-details" type="button" data-application-id="${escapeHtml(record.applicationId || "")}" data-record-index="${records.indexOf(record)}">View Details</button></td></tr>`;
    }).join("");
    const start = total ? (state.page-1)*pageSize+1 : 0;
    const end = Math.min(state.page*pageSize,total);
    document.querySelector("#applications-pagination-summary").textContent = `Showing ${start}–${end} of ${total} applications`;
    renderPagination(total,pageCount);
  }

  document.querySelector("#application-search").addEventListener("input", (event) => { state.query=event.target.value; state.page=1; render(); });
  document.querySelector("#application-filters").addEventListener("submit", (event) => event.preventDefault());
  document.querySelector("#opportunity-search")?.addEventListener("input", (event) => {
    state.query=event.target.value;
    document.querySelector("#application-search").value=event.target.value;
    state.page=1;
    render();
  });
  document.querySelector("#application-search").addEventListener("input", (event) => {
    const headerSearch=document.querySelector("#opportunity-search");
    if (headerSearch) headerSearch.value=event.target.value;
  });
  statusFilter.addEventListener("change", () => { state.status=statusFilter.value; state.page=1; render(); });
  typeFilter.addEventListener("change", () => { state.type=typeFilter.value; state.page=1; render(); });
  document.querySelector("#application-sort").addEventListener("change", (event) => { state.sort=event.target.value; state.page=1; render(); });
  const clearFilters = () => {
    state.query=""; state.status=""; state.type=""; state.sort="newest"; state.page=1;
    document.querySelector("#application-search").value="";
    const headerSearch=document.querySelector("#opportunity-search");
    if (headerSearch) headerSearch.value="";
    statusFilter.value=""; typeFilter.value=""; document.querySelector("#application-sort").value="newest";
    render();
  };
  document.querySelector("#clear-application-filters").addEventListener("click", clearFilters);
  document.querySelector("#empty-clear-application-filters").addEventListener("click", clearFilters);
  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("[data-application-id]");
    if (!button) return;
    const record = records[Number(button.dataset.recordIndex)];
    if (!record) return;
    const applicationId = record.applicationId;
    if (applicationId) {
      window.location.href = `student-application-details.html?applicationId=${encodeURIComponent(applicationId)}`;
      return;
    }
    showDetails(record);
  });
  document.querySelector("#application-details-done").addEventListener("click", () => document.querySelector("#application-details-dialog").close());
  render();
})();
