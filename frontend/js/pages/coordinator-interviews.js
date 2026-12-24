(() => {
  const root = document.querySelector('.tpo-app[data-page="interviews"]');
  const api = window.CoordinatorAPI;
  if (!root || !api) return;

  const content = document.querySelector("#content");
  const sessionUser = window.PlaceTrackAuth?.read?.()?.user || {};
  const VALID_STATUSES = ["Scheduled", "Completed", "Rescheduled", "Cancelled", "No Show"];
  const ACTIVE = ["Scheduled", "Rescheduled"];

  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
    );
  const dateLabel = (value) =>
    value
      ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";
  const timeLabel = (value) => {
    if (!value) return "";
    const [h, m] = value.split(":").map(Number);
    return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };
  const notice = (message) => {
    let node = document.querySelector(".interview-toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "interview-toast";
      node.setAttribute("role", "status");
      document.body.append(node);
    }
    node.textContent = message;
    node.classList.add("is-visible");
    clearTimeout(notice.timer);
    notice.timer = setTimeout(() => node.classList.remove("is-visible"), 2800);
  };
  const showError = (err) => notice(err?.message || "Something went wrong. Please try again.");

  const firstName = (sessionUser.name || "Coordinator").split(/\s+/)[0];
  document.querySelector("#header").innerHTML = `
    <h1>Interview Coordination</h1>
    <label class="coord-detail-search">
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"></circle><path d="m13.2 13.2 4 4"></path></svg>
      <input type="search" placeholder="Search opportunities, students..." aria-label="Search opportunities and students">
    </label>
    <a class="coord-detail-notification" href="coordinator-notifications.html" aria-label="Notifications">
      <img src="../assets/icons/notification-bell.svg" alt=""><i aria-hidden="true" hidden></i>
    </a>
    <span class="coord-detail-divider" aria-hidden="true"></span>
    <img class="coord-detail-avatar" src="../assets/images/student-avatar-small.png" alt="${esc(sessionUser.name || "Coordinator")}">
    <span class="coord-detail-profile"><b>${esc(firstName)}</b><small>Placement Coordinator</small></span>`;

  const statusBadge = (status) =>
    `<span class="interview-status interview-status--${status.toLowerCase().replaceAll(" ", "-")}">${esc(status)}</span>`;

  const modal = (title, body, className = "") => {
    document.querySelector(".interview-modal-backdrop")?.remove();
    const backdrop = document.createElement("div");
    backdrop.className = "interview-modal-backdrop";
    backdrop.innerHTML = `<section class="interview-modal ${className}" role="dialog" aria-modal="true" aria-labelledby="interview-modal-title"><header><h2 id="interview-modal-title">${esc(
      title
    )}</h2><button type="button" class="interview-modal-close" aria-label="Close dialog">×</button></header>${body}</section>`;
    document.body.append(backdrop);
    const closeModal = () => {
      document.removeEventListener("keydown", onEsc);
      backdrop.remove();
    };
    const onEsc = (e) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", onEsc);
    backdrop.querySelector(".interview-modal-close").onclick = closeModal;
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) closeModal();
    });
    backdrop.querySelector("input,select,textarea,button:not(.interview-modal-close)")?.focus();
    return backdrop;
  };
  const info = (label, value) => `<div><small>${esc(label)}</small><b>${esc(value || "—")}</b></div>`;

  let workspace = { overview: {}, interviews: [], pending_scheduling: [] };

  const scheduleModal = (contextItem, existing = null) => {
    const appId = existing ? existing.application_id : contextItem.application_id;
    const studentName = existing ? existing.student_name : contextItem.student_name;
    const studentCode = existing ? existing.student_code : contextItem.student_code;
    const company = existing ? existing.company : contextItem.company;
    const role = existing ? existing.role : contextItem.role;

    const body = `
      <div class="interview-readonly">
        ${info("Student", studentName)}${info("Student ID", studentCode)}
        ${info("Company", company)}${info("Job role", role)}${info("Application ID", appId)}
      </div>
      <form class="interview-form" id="schedule-form">
        <div class="interview-form-grid">
          <label>Interview round
            <select name="interview_round" required>
              ${["Aptitude Test", "Technical Interview", "HR Interview", "Group Discussion", "Other"]
                .map((item) => `<option ${existing?.interview_round === item ? "selected" : ""}>${item}</option>`)
                .join("")}
            </select>
          </label>
          <label>Interview date
            <input name="interview_date" type="date" min="${new Date().toISOString().slice(0, 10)}" value="${esc(existing?.interview_date || "")}" required>
          </label>
          <label>Interview time
            <input name="interview_time" type="time" value="${esc(existing?.interview_time || "")}" required>
          </label>
          <label>Interview mode
            <select name="interview_mode" required>
              <option value="Online" ${existing?.interview_mode === "Online" ? "selected" : ""}>Online</option>
              <option value="Offline" ${existing?.interview_mode === "Offline" ? "selected" : ""}>Offline</option>
            </select>
          </label>
          <label class="interview-online-field">Meeting link
            <input name="meeting_link" type="url" placeholder="https://..." value="${esc(existing?.meeting_link || "")}">
          </label>
          <label class="interview-offline-field">Venue
            <input name="venue" value="${esc(existing?.venue || "")}" placeholder="Building and room">
          </label>
          <label class="interview-form-full">Additional instructions
            <textarea name="additional_instructions" rows="3">${esc(existing?.additional_instructions || "")}</textarea>
          </label>
        </div>
        <p class="interview-form-error" role="alert"></p>
        <footer>
          <button type="button" class="interview-secondary interview-modal-close-action">
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            <span>Cancel</span>
          </button>
          <button class="interview-primary" type="submit">${existing ? "Save Reschedule" : "Schedule Interview"}</button>
        </footer>
      </form>`;

    const dialog = modal(
      existing
        ? (existing.interview_status === "Cancelled" ? "Reschedule Cancelled Interview" : "Edit / Reschedule Interview")
        : "Schedule Interview",
      body,
      "interview-modal--wide"
    );
    const form = dialog.querySelector("#schedule-form");
    const mode = form.elements.interview_mode;
    const syncMode = () => {
      dialog.querySelector(".interview-online-field").hidden = mode.value !== "Online";
      dialog.querySelector(".interview-offline-field").hidden = mode.value !== "Offline";
      form.elements.meeting_link.required = mode.value === "Online";
      form.elements.venue.required = mode.value === "Offline";
    };
    mode.addEventListener("change", syncMode);
    syncMode();
    dialog.querySelector(".interview-modal-close-action").onclick = () => dialog.remove();

    form.onsubmit = async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        if (existing) {
          await api.rescheduleInterview(existing.interview_id, values);
          notice("Interview rescheduled.");
        } else {
          await api.scheduleInterview({ ...values, application_id: Number(appId) });
          notice("Interview scheduled.");
        }
        dialog.remove();
        await loadWorkspace();
      } catch (error) {
        form.querySelector(".interview-form-error").textContent = error.message;
      } finally {
        btn.disabled = false;
      }
    };
  };

  const detailModal = (interview) => {
    const history = interview.history || [];
    modal(
      "Interview Details",
      `<div class="interview-detail-grid">
        ${info("Student", interview.student_name)}${info("Student ID", interview.student_code)}
        ${info("Company", interview.company)}${info("Job role", interview.role)}
        ${info("Application ID", interview.application_code)}${info("Interview round", interview.interview_round)}
        ${info("Date", dateLabel(interview.interview_date))}${info("Time", timeLabel(interview.interview_time))}
        ${info("Mode", interview.interview_mode)}
        ${info(interview.interview_mode === "Online" ? "Meeting link" : "Venue", interview.meeting_link || interview.venue)}
        ${info("Interview status", interview.interview_status)}${info("Attendance", interview.attendance)}
        ${info("Result", interview.interview_result)}
        <div class="interview-detail-full">
          ${info("Additional instructions", interview.additional_instructions)}
          ${info("Remarks", interview.remarks)}
        </div>
        <section class="interview-audit">
          <h3>Schedule and result history</h3>
          ${
            history.length
              ? history
                  .slice()
                  .reverse()
                  .map(
                    (item) => `<article><b>${esc(item.event)}</b><span>${esc(item.details)}</span><small>${esc(
                      item.updated_by
                    )} · ${new Date(item.updated_at).toLocaleString()}</small></article>`
                  )
                  .join("")
              : "<p>No history entries.</p>"
          }
        </section>
      </div>`,
      "interview-modal--wide"
    );
  };

  const resultModal = (interview) => {
    const dialog = modal(
      "Update Interview Result",
      `<p class="interview-modal-context">${esc(interview.student_name)} · ${esc(interview.interview_round)} · ${dateLabel(
        interview.interview_date
      )}</p>
      <form class="interview-form" id="result-form">
        <div class="interview-form-grid">
          <label>Attendance
            <select name="attendance" required><option>Attended</option><option>Absent</option></select>
          </label>
          <label>Interview result
            <select name="interview_result" required>
              <option>Pending</option><option>Selected for Next Round</option><option>Rejected</option><option>On Hold</option>
            </select>
          </label>
          <label class="interview-form-full">Remarks (optional)<textarea name="remarks" rows="3"></textarea></label>
        </div>
        <p class="interview-form-error" role="alert"></p>
        <footer>
          <button type="button" class="interview-secondary interview-modal-close-action">
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            <span>Cancel</span>
          </button>
          <button class="interview-primary" type="submit">
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
            <span>Save Result</span>
          </button>
        </footer>
      </form>`
    );
    const form = dialog.querySelector("#result-form");
    dialog.querySelector(".interview-modal-close-action").onclick = () => dialog.remove();
    form.onsubmit = async (event) => {
      event.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const label = btn?.querySelector("span");
      if (btn) btn.disabled = true;
      if (label) label.textContent = "Saving…";
      try {
        await api.updateInterviewResult(
          interview.interview_id,
          Object.fromEntries(new FormData(form).entries())
        );
        dialog.remove();
        await loadWorkspace();
        notice("Interview result saved.");
      } catch (error) {
        form.querySelector(".interview-form-error").textContent = error.message;
      } finally {
        if (btn) btn.disabled = false;
        if (label) label.textContent = "Save Result";
      }
    };
  };

  const rowFor = (interview) => `
    <tr>
      <td><b>${esc(interview.student_name)}</b><small>${esc(interview.student_code)}</small></td>
      <td>${esc(interview.company)}</td>
      <td>${esc(interview.role)}</td>
      <td>${esc(interview.interview_round)}</td>
      <td>${dateLabel(interview.interview_date)}</td>
      <td>${timeLabel(interview.interview_time)}</td>
      <td>${esc(interview.interview_mode)}</td>
      <td>${statusBadge(interview.interview_status)}</td>
      <td>
        <div class="interview-row-actions">
          <button data-action="view" data-id="${esc(interview.interview_id)}">View Details</button>
          ${
            ACTIVE.includes(interview.interview_status)
              ? `<button data-action="edit" data-id="${esc(interview.interview_id)}">Edit / Reschedule</button>
                 <button data-action="cancel" data-id="${esc(interview.interview_id)}">Cancel</button>
                 <button data-action="result" data-id="${esc(interview.interview_id)}">Update Result</button>`
              : interview.interview_status === "Cancelled"
                ? `<button data-action="edit" data-id="${esc(interview.interview_id)}">Reschedule</button>`
                : ""
          }
        </div>
      </td>
    </tr>`;

  function render() {
    const overview = workspace.overview || {};
    const interviews = workspace.interviews || [];
    const pending = workspace.pending_scheduling || [];

    content.innerHTML = `
      <section class="interview-page-heading">
        <h2>Interview Coordination</h2>
        <p>Schedule and manage interviews for shortlisted students.</p>
      </section>
      <section class="interview-kpis">
        <article><span>Total Interviews</span><b>${overview.total ?? 0}</b></article>
        <article><span>Upcoming Interviews</span><b>${overview.upcoming ?? 0}</b></article>
        <article><span>Completed Interviews</span><b>${overview.completed ?? 0}</b></article>
        <article><span>Pending Scheduling</span><b>${overview.pending ?? 0}</b></article>
      </section>
      <section class="interview-panel">
        <header><div><h3>Interview Schedule</h3><p>Review upcoming and active interview schedules.</p></div></header>
        <div class="interview-filters">
          <label>Search student<input id="interview-search" type="search" placeholder="Search by student name"></label>
          <label>Company
            <select id="interview-company">
              <option value="">All companies</option>
              ${[...new Set(interviews.map((item) => item.company))].sort().map((n) => `<option>${esc(n)}</option>`).join("")}
            </select>
          </label>
          <label>Status
            <select id="interview-status">
              <option value="">All statuses</option>
              ${VALID_STATUSES.map((item) => `<option>${esc(item)}</option>`).join("")}
            </select>
          </label>
          <label>Round
            <select id="interview-round">
              <option value="">All rounds</option>
              ${[...new Set(interviews.map((item) => item.interview_round))].sort().map((r) => `<option>${esc(r)}</option>`).join("")}
            </select>
          </label>
          <label>Date<input id="interview-date-filter" type="date"></label>
        </div>
        <div class="interview-table-wrap">
          <table class="interview-table">
            <thead>
              <tr><th>Student Name</th><th>Company</th><th>Job Role</th><th>Interview Round</th><th>Interview Date</th><th>Interview Time</th><th>Interview Mode</th><th>Interview Status</th><th>Action</th></tr>
            </thead>
            <tbody id="interview-rows"></tbody>
          </table>
        </div>
      </section>
      <section class="interview-panel">
        <header><div><h3>Pending Scheduling</h3><p>Shortlisted applications without an active interview schedule.</p></div><span class="interview-count">${pending.length} pending</span></header>
        ${
          pending.length
            ? `<div class="interview-pending-list">${pending
                .map(
                  (item) => `
                  <article>
                    <div><b>${esc(item.student_name)}</b><small>${esc(item.student_code)} · Applied ${dateLabel(
                    String(item.applied_at).slice(0, 10)
                  )}</small></div>
                    <div><b>${esc(item.company)}</b><small>${esc(item.role)}</small></div>
                    ${statusBadge(item.status)}
                    <button class="interview-primary" data-schedule="${item.application_id}">Schedule Interview</button>
                  </article>`
                )
                .join("")}</div>`
            : '<p class="interview-empty">No shortlisted applications are waiting for an interview schedule.</p>'
        }
      </section>
      <section class="interview-panel">
        <header><div><h3>Interview History</h3><p>Conducted interviews, attendance and results.</p></div></header>
        ${
          interviews.some((item) => ["Completed", "No Show"].includes(item.interview_status))
            ? `<div class="interview-table-wrap">
                <table class="interview-table">
                  <thead><tr><th>Student Name</th><th>Company</th><th>Job Role</th><th>Round</th><th>Interview Date</th><th>Attendance</th><th>Interview Result</th><th>Updated Date</th><th>Action</th></tr></thead>
                  <tbody>
                    ${interviews
                      .filter((item) => ["Completed", "No Show"].includes(item.interview_status))
                      .map(
                        (item) => `
                        <tr>
                          <td>${esc(item.student_name)}</td><td>${esc(item.company)}</td><td>${esc(item.role)}</td>
                          <td>${esc(item.interview_round)}</td><td>${dateLabel(item.interview_date)}</td>
                          <td>${esc(item.attendance)}</td><td>${esc(item.interview_result)}</td>
                          <td>${new Date(item.updated_at).toLocaleDateString()}</td>
                          <td><button data-action="view" data-id="${esc(item.interview_id)}">View Details</button></td>
                        </tr>`
                      )
                      .join("")}
                  </tbody>
                </table>
              </div>`
            : '<p class="interview-empty">No conducted interviews yet.</p>'
        }
      </section>`;

    const rows = document.querySelector("#interview-rows");
    const updateRows = () => {
      const q = document.querySelector("#interview-search").value.trim().toLowerCase();
      const company = document.querySelector("#interview-company").value;
      const status = document.querySelector("#interview-status").value;
      const round = document.querySelector("#interview-round").value;
      const pickedDate = document.querySelector("#interview-date-filter").value;
      const filtered = interviews.filter(
        (item) =>
          item.student_name.toLowerCase().includes(q) &&
          (!company || item.company === company) &&
          (!status || item.interview_status === status) &&
          (!round || item.interview_round === round) &&
          (!pickedDate || item.interview_date === pickedDate)
      );
      rows.innerHTML = filtered.length
        ? filtered.map(rowFor).join("")
        : '<tr><td colspan="9" class="interview-empty">No interviews match these filters.</td></tr>';
    };

    ["interview-search", "interview-company", "interview-status", "interview-round", "interview-date-filter"].forEach(
      (id) => document.querySelector(`#${id}`).addEventListener("input", updateRows)
    );
    updateRows();

    content.querySelectorAll("[data-schedule]").forEach((button) => {
      button.onclick = () => {
        const ctx = pending.find((p) => String(p.application_id) === String(button.dataset.schedule));
        if (ctx) scheduleModal(ctx);
      };
    });

    content.querySelectorAll("[data-action]").forEach((button) => {
      button.onclick = async () => {
        const record = interviews.find(
          (item) => item.interview_id === button.dataset.id || String(item.id) === String(button.dataset.id)
        );
        if (!record) return;
        if (button.dataset.action === "view") detailModal(record);
        else if (button.dataset.action === "edit") scheduleModal(null, record);
        else if (button.dataset.action === "result") resultModal(record);
        else if (button.dataset.action === "cancel") {
          const dialog = document.querySelector("#coord-cancel-interview-dialog");
          const studentEl = document.querySelector("#coord-cancel-interview-student");
          const metaEl = document.querySelector("#coord-cancel-interview-meta");
          const errEl = document.querySelector("#coord-cancel-interview-error");
          const keepBtn = document.querySelector("#coord-cancel-interview-keep");
          const confirmBtn = document.querySelector("#coord-cancel-interview-confirm");
          if (!dialog) return;

          studentEl.textContent = `${record.student_name} (${record.company})`;
          metaEl.textContent = `${record.interview_round || "Interview"} · ${record.interview_date || ""} ${record.interview_time || ""}`.trim();
          errEl.textContent = "";
          errEl.hidden = true;
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Cancel Interview";
          dialog.showModal();

          keepBtn.onclick = () => dialog.close();
          dialog.onclick = (event) => {
            if (event.target === dialog) dialog.close();
          };
          confirmBtn.onclick = async () => {
            confirmBtn.disabled = true;
            confirmBtn.textContent = "Cancelling…";
            errEl.hidden = true;
            try {
              await api.cancelInterview(record.interview_id);
              dialog.close();
              await loadWorkspace();
              notice("Interview cancelled.");
            } catch (error) {
              errEl.textContent = error.message || "Unable to cancel this interview.";
              errEl.hidden = false;
              confirmBtn.disabled = false;
              confirmBtn.textContent = "Cancel Interview";
            }
          };
        }
      };
    });
  }

  async function loadWorkspace() {
    try {
      workspace = await api.interviews();
      render();
      const requestedId = new URLSearchParams(window.location.search).get("interviewId");
      if (requestedId) {
        const found = (workspace.interviews || []).find(
          (item) => item.interview_id === requestedId || String(item.id) === String(requestedId)
        );
        if (found) detailModal(found);
      }
    } catch (err) {
      content.innerHTML = `<div class="tpo-alert-error">${esc(err.message || "Unable to load interviews.")}</div>`;
    }
  }

  content.innerHTML = '<p style="padding:24px;color:#64748b;">Loading interviews...</p>';
  loadWorkspace();
})();
