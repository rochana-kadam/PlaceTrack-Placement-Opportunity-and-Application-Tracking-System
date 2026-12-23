(() => {
  const root = document.querySelector('.tpo-app[data-page="opportunities"]');
  const api = window.CoordinatorAPI;
  if (!root || !api) return;

  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  const fmtDate = (value) =>
    value
      ? new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";

  const content = document.querySelector("#content");
  const sessionUser = window.PlaceTrackAuth?.read?.()?.user || {};
  const header = document.querySelector("#header");
  const firstName = (sessionUser.name || "Coordinator").split(/\s+/)[0];

  header.innerHTML = `
    <h1>Assigned Opportunities</h1>
    <label class="coord-search"><img src="../assets/icons/dashboard.svg" alt="">
      <input id="op-search" type="search" placeholder="Search opportunities, students..." aria-label="Search opportunities">
    </label>
    <a class="coord-bell" href="coordinator-notifications.html" aria-label="Notifications">
      <img src="../assets/icons/notification-bell.svg" alt=""><i aria-hidden="true" hidden></i>
    </a>
    <span class="coord-divider"></span>
    <img class="coord-photo" src="../assets/images/student-avatar-small.png" alt="${esc(sessionUser.name || "Coordinator")}">
    <span class="coord-user"><b>${esc(firstName)}</b><small>Placement Coordinator</small></span>`;

  content.innerHTML = '<p style="padding:24px;color:#64748b;">Loading assigned opportunities...</p>';

  api.opportunities()
    .then((data) => {
      const rows = data || [];
      content.innerHTML = `
        <section class="assigned-heading">
          <a href="coordinator-dashboard.html"><span aria-hidden="true">‹</span> Back to dashboard</a>
          <h2>Assigned Opportunities</h2>
          <p>Track the opportunities assigned to you by the placement office.</p>
        </section>
        <section class="assigned-card">
          <header><h3>My Assigned Opportunities</h3><span>${rows.length} assigned</span></header>
          <div class="assigned-table-wrap">
            <table class="assigned-table">
              <colgroup><col><col><col><col><col><col></colgroup>
              <thead><tr><th>Company</th><th>Job Role</th><th>Applications</th><th>Deadline</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${
                  rows.length
                    ? rows
                        .map(
                          (o) => `
                        <tr>
                          <td>${esc(o.company)}</td>
                          <td>${esc(o.role)}</td>
                          <td>${o.applications_count} applications</td>
                          <td>${fmtDate(o.deadline)}</td>
                          <td><span class="assigned-status">${esc(o.status)}</span></td>
                          <td><button type="button" class="assigned-view" data-view="${o.id}">View</button></td>
                        </tr>`
                        )
                        .join("")
                    : '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:24px;">No opportunities assigned yet.</td></tr>'
                }
              </tbody>
            </table>
          </div>
        </section>
        <dialog class="assigned-dialog" id="op-detail">
          <button type="button" class="assigned-close" aria-label="Close">×</button>
          <div id="op-detail-body"></div>
        </dialog>`;

      const input = document.querySelector("#op-search");
      input?.addEventListener("input", () => {
        const q = input.value.toLowerCase().trim();
        content.querySelectorAll("tbody tr").forEach((tr) => {
          tr.hidden = !tr.textContent.toLowerCase().includes(q);
        });
      });

      const dialog = document.querySelector("#op-detail");
      document.querySelectorAll("[data-view]").forEach((button) => {
        button.addEventListener("click", () => {
          const o = rows.find((x) => String(x.id) === String(button.dataset.view));
          if (!o) return;
          document.querySelector("#op-detail-body").innerHTML = `
            <h2>${esc(o.company)}</h2>
            <p><b>Job role:</b> ${esc(o.role)} (${esc(o.job_type)})</p>
            <p><b>Location:</b> ${esc(o.location || "—")} (${esc(o.work_mode || "On-site")}) · <b>Package:</b> ${esc(o.salary_package || "—")}</p>
            <p><b>Applications:</b> ${o.applications_count}</p>
            <p><b>Deadline:</b> ${fmtDate(o.deadline)}</p>
            <p><b>Status:</b> ${esc(o.status)}</p>
            <p><b>Eligible Courses:</b> ${esc((o.eligible_courses || []).join(", ") || "All")}</p>
            <p><b>Skills:</b> ${esc((o.required_skills || []).join(", ") || "—")}</p>
            <p style="color:#475569;margin-top:10px;">${esc(o.description)}</p>`;
          dialog.showModal();
        });
      });

      dialog.querySelector(".assigned-close").addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (e) => {
        if (e.target === dialog) dialog.close();
      });

      const requestedId = new URLSearchParams(window.location.search).get("open");
      if (requestedId) {
        document.querySelector(`[data-view="${CSS.escape(requestedId)}"]`)?.click();
      }
    })
    .catch((err) => {
      content.innerHTML = `<div class="tpo-alert-error">${esc(err.message || "Unable to load opportunities.")}</div>`;
    });
})();
