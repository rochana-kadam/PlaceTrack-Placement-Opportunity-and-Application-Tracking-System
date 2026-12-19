(() => {
  const storageKey = "placetrack.notifications.state";
  const sampleNotifications = [
    { id:"sample-opportunity-microsoft-20261210", type:"opportunity", category:"New Opportunity", title:"New Placement Opportunity", description:"A Software Developer Intern opportunity at Microsoft is now available.", createdAt:"2026-12-10T09:30:00+05:30", relatedOpportunityId:"microsoft-sde-intern", defaultRead:false },
    { id:"sample-deadline-20261209", type:"deadline", category:"Reminder", title:"Application Deadline Reminder", description:"A placement application deadline is approaching. Review open opportunities before applying.", createdAt:"2026-12-09T12:00:00+05:30", defaultRead:false },
    { id:"sample-assessment-20261208", type:"general", category:"Placement Update", title:"Placement Assessment Reminder", description:"Check your placement portal for upcoming assessment details and instructions.", createdAt:"2026-12-08T15:15:00+05:30", defaultRead:false },
    { id:"sample-placement-notice-20261207", type:"announcement", category:"Announcement", title:"Placement Cell Update", description:"The placement cell has shared new preparation resources for this season.", createdAt:"2026-12-07T10:00:00+05:30", defaultRead:true },
    { id:"sample-profile-tip-20261206", type:"general", category:"General", title:"Keep Your Profile Up to Date", description:"A complete profile helps placement teams review your application information.", createdAt:"2026-12-06T11:45:00+05:30", defaultRead:true },
  ];

  function readState() {
    try {
      const state = JSON.parse(localStorage.getItem(storageKey) || "{}");
      return { readIds:Array.isArray(state.readIds) ? state.readIds : [], dismissedIds:Array.isArray(state.dismissedIds) ? state.dismissedIds : [] };
    } catch {
      return { readIds:[], dismissedIds:[] };
    }
  }

  function writeState(state) {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Keep notifications usable when storage is unavailable. */ }
  }

  function applicationNotifications(records = []) {
    return records.flatMap((record) => {
      if (!record.applicationId) return [];
      const history = record.statusHistory || record.applicationStatusHistory || record.history || [];
      const events = Array.isArray(history) && history.length
        ? history.map((entry, index) => ({
          status:entry.newStatus || entry.new_status || entry.toStatus || entry.to || entry.status || entry.applicationStatus,
          previousStatus:entry.previousStatus || entry.previous_status || entry.fromStatus || entry.from,
          createdAt:entry.updatedAt || entry.changedAt || entry.timestamp || entry.dateTime || entry.date || entry.createdAt || "",
          index,
        })).filter((entry) => entry.status)
        : [{ status:record.applicationStatus || record.status || "Applied", createdAt:record.submissionDate || record.appliedAt || record.dateApplied || "", index:0 }];

      return events.map((entry) => {
        const eventStamp = entry.createdAt || entry.index;
        const status = String(entry.status);
        const statusKey = status.toLocaleLowerCase();
        const title = statusKey.includes("interview") ? "Interview Scheduled"
          : statusKey.includes("shortlist") ? "Application Shortlisted"
            : statusKey.includes("reject") ? "Application Update"
              : statusKey.includes("withdraw") ? "Application Withdrawn"
                : statusKey.includes("offer") || statusKey.includes("select") ? "Application Update"
                  : statusKey === "applied" ? "Application Submitted" : `Application ${status}`;
        const description = entry.previousStatus
          ? `Your application status changed from ${entry.previousStatus} to ${status}.`
          : status.toLocaleLowerCase() === "applied"
            ? `Your application for ${record.jobTitle || "this position"} at ${record.companyName || "the company"} was submitted.`
            : `Your application for ${record.jobTitle || "this position"} at ${record.companyName || "the company"} is now ${status}.`;
        return {
          id:`application:${record.applicationId}:${status}:${eventStamp}:${entry.index}`,
          type:"application",
          category:statusKey.includes("interview") ? "Interview" : "Application Update",
          title,
          description,
          createdAt:entry.createdAt,
          applicationId:record.applicationId,
          defaultRead:false,
        };
      });
    });
  }

  function getAll(records = []) {
    const state = readState();
    const dismissed = new Set(state.dismissedIds);
    const readIds = new Set(state.readIds);
    const unique = new Map([...sampleNotifications, ...applicationNotifications(Array.isArray(records) ? records : [])].map((item) => [item.id, item]));
    return [...unique.values()]
      .filter((item) => !dismissed.has(item.id))
      .map((item) => ({ ...item, isRead:readIds.has(item.id) || (item.defaultRead && !state.readIds.includes(item.id)) }))
      .sort((a,b) => (Date.parse(b.createdAt || "") || 0) - (Date.parse(a.createdAt || "") || 0));
  }

  function markRead(id) {
    const state = readState();
    if (!state.readIds.includes(id)) state.readIds.push(id);
    writeState(state);
  }

  function markAllRead(items) {
    const state = readState();
    const readIds = new Set(state.readIds);
    items.forEach((item) => readIds.add(item.id));
    writeState({ ...state, readIds:[...readIds] });
  }

  function dismiss(id) {
    const state = readState();
    if (!state.dismissedIds.includes(id)) state.dismissedIds.push(id);
    writeState(state);
  }

  window.PlaceTrackNotifications = { getAll, markRead, markAllRead, dismiss };
})();
