 (async () => {
  if (!window.PlaceTrackAuth.read().authenticated) return;

  const records = await window.PlaceTrackAPI.applications();
  const params = new URLSearchParams(window.location.search);
  const applicationId = params.get("applicationId") || "";
  const raw = records.find(item => item.application_id === applicationId || String(item.id) === applicationId);
  const record = raw && {...raw,applicationId:raw.application_id,companyName:raw.company,jobTitle:raw.job_title,jobType:raw.job_type,submissionDate:raw.applied_at,applicationStatus:raw.status};
  const unavailable = document.querySelector("#application-details-unavailable");
  const content = document.querySelector(".application-details-intro");
  const overview = document.querySelector(".application-overview-card");
  const columns = document.querySelector(".application-details-columns");

  if (!record) {
    content.hidden = true;
    overview.hidden = true;
    columns.hidden = true;
    unavailable.hidden = false;
    return;
  }

  const company = record.companyName || "Company";
  const jobTitle = record.jobTitle || "Position";
  const jobType = record.jobType || "";
  const location = record.location || "";
  const salary = record.salary || "";
  const submittedAt = record.submissionDate || record.appliedAt || record.dateApplied || "";
  const rawHistory = record.statusHistory || record.applicationStatusHistory || record.history || [];
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[character]);

  const toTime = (value) => {
    if (typeof value === "number") return value;
    const parsed = Date.parse(value || "");
    return Number.isNaN(parsed) ? 0 : parsed;
  };
  const firstValue = (...values) => values.find((value) => value !== undefined && value !== null && String(value).trim() !== "");
  const formatDate = (value, options = { day:"numeric", month:"long", year:"numeric" }) => {
    const timestamp = toTime(value);
    if (!timestamp) return value ? String(value) : "\u2014";
    return new Intl.DateTimeFormat("en-GB", options).format(new Date(timestamp));
  };
  const history = (Array.isArray(rawHistory) ? rawHistory : []).map((entry, index) => {
    const updatedAt = firstValue(entry.updatedAt, entry.updated_at, entry.changedAt, entry.timestamp, entry.dateTime, entry.date, entry.createdAt, entry.created_at);
    return {
      previousStatus:firstValue(entry.previousStatus, entry.previous_status, entry.fromStatus, entry.from, ""),
      newStatus:firstValue(entry.newStatus, entry.new_status, entry.toStatus, entry.to, entry.status, entry.applicationStatus, ""),
      updatedAt,
      remarks:firstValue(entry.remarks, entry.remark, entry.note, entry.comment, ""),
      updatedBy:firstValue(entry.updatedBy, entry.changedBy, entry.actorName, ""),
      index,
    };
  }).filter((entry) => entry.newStatus).sort((a,b) => toTime(a.updatedAt) - toTime(b.updatedAt) || a.index - b.index);
  const latestHistory = history[history.length - 1];
  const currentStatus = latestHistory?.newStatus || record.applicationStatus || record.status || "Applied";
  const latestDate = latestHistory?.updatedAt || submittedAt;
  const initials = String(company).trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

  document.querySelector("#details-company-mark").textContent = initials || "\u2014";
  document.querySelector("#details-company").textContent = company;
  document.querySelector("#details-job-title").textContent = jobTitle;
  document.querySelector("#details-job-type").textContent = jobType || "Job type unavailable";
  document.querySelector("#details-location").textContent = location;
  document.querySelector("#details-location").hidden = !location;
  const statusBadge = document.querySelector("#details-current-status");
  statusBadge.textContent = currentStatus;
  statusBadge.dataset.status = currentStatus.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const actionPanel = document.querySelector("#application-actions");
  const withdrawButton = document.querySelector("#application-withdraw");
  const reapplyButton = document.querySelector("#application-reapply");
  const actionStatus = document.querySelector("#application-action-status");
  const withdrawDialog = document.querySelector("#withdraw-dialog");
  const withdrawDialogRole = document.querySelector("#withdraw-dialog-role");
  const withdrawDialogError = document.querySelector("#withdraw-dialog-error");
  const cancelWithdrawButton = document.querySelector("#cancel-withdraw");
  const confirmWithdrawButton = document.querySelector("#confirm-withdraw");
  const isWithdrawn = (record.source_status || currentStatus) === "Withdrawn";
  const canWithdraw = ["Applied", "Assessment", "Under Review"].includes(record.source_status || currentStatus);
  actionPanel.hidden = !canWithdraw && !isWithdrawn;
  withdrawButton.hidden = !canWithdraw;
  if (reapplyButton) {
    reapplyButton.hidden = !isWithdrawn || !record.opportunity_id;
    reapplyButton.addEventListener("click", () => {
      if (!record.opportunity_id) return;
      window.PlaceTrackProfile?.save?.("opportunityActivity", { pendingOpportunityId: String(record.opportunity_id) });
      window.location.href = `student-application-confirmation.html?opportunityId=${encodeURIComponent(record.opportunity_id)}&reapply=1`;
    });
  }
  if (withdrawDialogRole) withdrawDialogRole.textContent = `${jobTitle} at ${company}`;
  if (params.get("withdrawn") === "1") {
    actionPanel.hidden = false;
    withdrawButton.hidden = true;
    actionStatus.textContent = "Application withdrawn. You can re-apply anytime before the deadline.";
    params.delete("withdrawn");
    const cleanQuery = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}`);
  }
  withdrawButton.addEventListener("click", () => {
    withdrawDialogError.textContent = "";
    withdrawDialogError.hidden = true;
    confirmWithdrawButton.disabled = false;
    confirmWithdrawButton.textContent = "Confirm Withdrawal";
    withdrawDialog.showModal();
  });
  cancelWithdrawButton.addEventListener("click", () => withdrawDialog.close());
  withdrawDialog.addEventListener("click", (event) => {
    if (event.target === withdrawDialog) withdrawDialog.close();
  });
  confirmWithdrawButton.addEventListener("click", async () => {
    confirmWithdrawButton.disabled = true;
    confirmWithdrawButton.textContent = "Withdrawing…";
    withdrawButton.disabled = true;
    withdrawDialogError.hidden = true;
    try {
      await window.PlaceTrackAPI.request(`/student/applications/${record.id}/withdraw`, { method: "PATCH" });
      withdrawDialog.close();
      const nextParams = new URLSearchParams(window.location.search);
      nextParams.set("withdrawn", "1");
      window.location.href = `${window.location.pathname}?${nextParams.toString()}`;
    } catch (error) {
      withdrawDialogError.textContent = error.message || "Could not withdraw this application.";
      withdrawDialogError.hidden = false;
      confirmWithdrawButton.disabled = false;
      confirmWithdrawButton.textContent = "Confirm Withdrawal";
      withdrawButton.disabled = false;
    }
  });
  document.querySelector("#details-application-id").textContent = record.applicationId || "\u2014";
  document.querySelector("#details-applied-date").textContent = formatDate(submittedAt);
  document.querySelector("#info-application-id").textContent = record.applicationId || "\u2014";
  document.querySelector("#info-job-title").textContent = jobTitle;
  document.querySelector("#info-company").textContent = company;
  document.querySelector("#info-applied-date").textContent = formatDate(submittedAt);
  document.querySelector("#info-updated-date").textContent = formatDate(latestDate);
  if (location) {
    document.querySelector("#info-location").textContent = location;
    document.querySelector("#info-location-row").hidden = false;
  }
  if (salary) {
    document.querySelector("#info-salary").textContent = salary;
    document.querySelector("#info-salary-row").hidden = false;
  }

  const timeline = document.querySelector("#status-timeline");
  const historyEmpty = document.querySelector("#status-history-empty");
  const toneFor = (status) => {
    const value = status.toLocaleLowerCase();
    if (value.includes("reject") || value.includes("declin")) return "rejected";
    if (value.includes("withdraw")) return "withdrawn";
    if (["offer", "selected", "shortlisted"].some((name) => value.includes(name))) return "success";
    if (value.includes("assessment") || value.includes("review")) return "review";
    if (value.includes("interview")) return "warning";
    return "applied";
  };
  document.querySelector("#status-history-count").textContent = `${history.length} ${history.length === 1 ? "update" : "updates"}`;
  historyEmpty.hidden = history.length > 0;
  timeline.hidden = history.length === 0;
  if (history.length) {
    timeline.innerHTML = history.map((entry, index) => {
      const isLatest = index === history.length - 1;
      const transition = entry.previousStatus ? `<p class="status-timeline__transition">${escapeHtml(entry.previousStatus)} \u2192 ${escapeHtml(entry.newStatus)}</p>` : "";
      const remarks = entry.remarks ? `<p class="status-timeline__remarks">${escapeHtml(entry.remarks)}</p>` : "";
      const updatedBy = entry.updatedBy ? `<p class="status-timeline__updated-by">Updated by ${escapeHtml(entry.updatedBy)}</p>` : "";
      const dateTime = entry.updatedAt ? formatDate(entry.updatedAt, { day:"numeric", month:"long", year:"numeric", hour:"2-digit", minute:"2-digit" }) : "Date unavailable";
      const dateTimeAttribute = entry.updatedAt && typeof entry.updatedAt !== "number" ? escapeHtml(entry.updatedAt) : "";
      return `<li class="status-timeline__item${isLatest ? " is-latest" : ""}" data-tone="${toneFor(String(entry.newStatus))}">
        <span class="status-timeline__marker" aria-hidden="true"></span>
        <div class="status-timeline__body"><div class="status-timeline__topline"><span class="status-timeline__status">${escapeHtml(entry.newStatus)}${isLatest ? '<span class="status-timeline__latest">Latest</span>' : ""}</span><time class="status-timeline__date" datetime="${dateTimeAttribute}">${escapeHtml(dateTime)}</time></div>${transition}${remarks}${updatedBy}</div>
      </li>`;
    }).join("");
  }
})();
