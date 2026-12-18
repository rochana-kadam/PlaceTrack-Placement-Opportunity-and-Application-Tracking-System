(() => {
  if (!window.PlaceTrackAuth.read().authenticated) return;

  const activity = window.PlaceTrackProfile.read().opportunityActivity || {};
  const records = Array.isArray(activity.applicationRecords) ? activity.applicationRecords : [];
  const latestApplication = records.find((record) => record.applicationId === activity.lastApplicationId)
    || records[records.length - 1];
  const validApplication = latestApplication
    && typeof latestApplication.applicationId === "string"
    && typeof latestApplication.companyName === "string"
    && typeof latestApplication.jobTitle === "string"
    && latestApplication.companyName.trim()
    && latestApplication.jobTitle.trim()
    && latestApplication.applicationStatus === "Applied"
    && Number.isFinite(Date.parse(latestApplication.submissionDate));

  const successSection = document.querySelector("#application-success");
  const unavailableSection = document.querySelector("#application-unavailable");
  if (!validApplication) {
    unavailableSection.hidden = false;
    return;
  }

  const submissionDate = new Intl.DateTimeFormat("en-GB", {
    day:"numeric",
    month:"long",
    year:"numeric",
  }).format(new Date(latestApplication.submissionDate));

  document.querySelector("#summary-company").textContent = latestApplication.companyName;
  document.querySelector("#summary-title").textContent = latestApplication.jobTitle;
  document.querySelector("#summary-id").textContent = latestApplication.applicationId;
  document.querySelector("#summary-date").textContent = submissionDate;
  document.querySelector("#success-status-badge").textContent = latestApplication.applicationStatus;
  document.querySelector("#summary-status").textContent = latestApplication.applicationStatus;
  successSection.hidden = false;
})();
