(() => {
  const root = document.querySelector('.tpo-app[data-page="applications"]');
  const api = window.CoordinatorAPI;
  if (!root || !api) return;

  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  const fmtDate = (value) =>
    value
      ? new Date(value).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";

  const content = document.querySelector("#content");
  const sessionUser = window.PlaceTrackAuth?.read?.()?.user || {};
  const firstName = (sessionUser.name || "Coordinator").split(/\s+/)[0];

  document.querySelector("#header").innerHTML = `
    <h1>Applications</h1>
    <label class="coord-search">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7.5" fill="none"></circle><path d="m16.5 16.5 4 4" fill="none"></path></svg>
      <input id="application-search" type="search" placeholder="Search opportunities, students..." aria-label="Search applications">
    </label>
    <a class="coord-bell" href="coordinator-notifications.html" aria-label="Notifications">
      <img src="../assets/icons/notification-bell.svg" alt=""><i aria-hidden="true" hidden></i>
    </a>
    <span class="coord-divider"></span>
    <img class="coord-photo" src="../assets/images/student-avatar-small.png" alt="${esc(sessionUser.name || "Coordinator")}">
    <span class="coord-user"><b>${esc(firstName)}</b><small>Placement Coordinator</small></span>`;

  const statusClass = (s) =>
    s === "Applied"
      ? "applied"
      : s === "Under Review"
        ? "review"
        : ["Rejected", "Offer Declined"].includes(s)
          ? "withdrawn"
          : "shortlisted";

  content.innerHTML = '<p style="padding:24px;color:#64748b;">Loading applications...</p>';

  api.applications()
    .then((records) => {
      const items = records || [];
      content.innerHTML = `
        <section class="applications-heading">
          <a href="coordinator-dashboard.html"><span aria-hidden="true">‹</span> Back to dashboard</a>
          <h2>Applications</h2>
          <p>Review applications for opportunities assigned to you.</p>
        </section>
        <section class="applications-card">
          <header><h3>All Applications</h3><span>${items.length} applications</span></header>
          <div class="applications-table-wrap">
            <table class="applications-table">
              <colgroup><col><col><col><col><col><col></colgroup>
              <thead><tr><th>Student Name</th><th>Company</th><th>Job Role</th><th>Applied Date</th><th>Current Status</th><th>Action</th></tr></thead>
              <tbody>
                ${
                  items.length
                    ? items
                        .map(
                          (a) => `
                        <tr>
                          <td>${esc(a.student_name)}</td>
                          <td>${esc(a.company)}</td>
                          <td>${esc(a.role)}</td>
                          <td>${fmtDate(a.applied_at)}</td>
                          <td><span class="application-status ${statusClass(a.status)}">${esc(a.status)}</span></td>
                          <td><a class="application-review" href="coordinator-applicant-details.html?id=${a.id}">Review</a></td>
                        </tr>`
                        )
                        .join("")
                    : '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:24px;">No student applications for your assigned opportunities yet.</td></tr>'
                }
              </tbody>
            </table>
          </div>
          <footer class="applications-footer" id="applications-footer">Showing ${items.length ? `1–${items.length}` : "0"} of ${items.length} applications</footer>
        </section>`;

      const search = document.querySelector("#application-search");
      const footer = document.querySelector("#applications-footer");
      search?.addEventListener("input", () => {
        const q = search.value.trim().toLowerCase();
        let visible = 0;
        content.querySelectorAll("tbody tr").forEach((row) => {
          const match = row.textContent.toLowerCase().includes(q);
          row.hidden = !match;
          if (match) visible += 1;
        });
        footer.textContent = q
          ? `Showing ${visible} matching applications`
          : `Showing ${items.length ? `1–${items.length}` : "0"} of ${items.length} applications`;
      });
    })
    .catch((err) => {
      content.innerHTML = `<div class="tpo-alert-error">${esc(err.message || "Unable to load applications.")}</div>`;
    });
})();
