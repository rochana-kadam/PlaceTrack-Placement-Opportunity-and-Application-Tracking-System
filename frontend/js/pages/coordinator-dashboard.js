(() => {
  const app = document.querySelector('.tpo-app[data-page="dashboard"]');
  const api = window.CoordinatorAPI;
  if (!app || !api) return;

  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  const fmtDate = (value) =>
    value
      ? new Date(String(value).includes("T") ? value : `${value}T00:00:00`).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";
  const fmtTime = (value) => {
    if (!value) return "";
    const [h, m] = value.split(":").map(Number);
    return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };
  const table = (heads, body) =>
    `<div class="tpo-table-wrap"><table class="tpo-table"><thead><tr>${heads
      .map((h) => `<th>${h}</th>`)
      .join("")}</tr></thead><tbody>${
      body || `<tr><td colspan="${heads.length}">No records to display.</td></tr>`
    }</tbody></table></div>`;

  const navIcons = {
    Dashboard: "dashboard.svg",
    "Assigned Opportunities": "opportunities.svg",
    Applications: "applications.svg",
    Applicants: "my-profile.svg",
    "Interview Coordination": "applications.svg",
    "Student Support": "support.svg",
    Notifications: "notifications.svg",
    Settings: "settings.svg",
  };
  document.querySelectorAll("#nav .tpo-nav__link").forEach((link) => {
    const label = link.textContent.trim();
    const icon = navIcons[label];
    if (icon) link.innerHTML = `<img src="../assets/icons/${icon}" alt="" width="20" height="20"><span>${esc(label)}</span>`;
  });

  const content = document.querySelector("#content");
  content.innerHTML = '<p style="padding:24px;color:#64748b;">Loading dashboard...</p>';

  api.dashboard()
    .then((data) => {
      const p = data.profile || {};
      const k = data.kpis || {};
      const firstName = (p.full_name || "Coordinator").split(/\s+/)[0];

      document.querySelector("#header").innerHTML = `
        <h1>Coordinator Dashboard</h1>
        <label class="coord-search"><img src="../assets/icons/dashboard.svg" alt="">
          <input id="coord-search" type="search" placeholder="Search opportunities, students..." aria-label="Search dashboard">
        </label>
        <a class="coord-bell" href="coordinator-notifications.html" aria-label="Notifications">
          <img src="../assets/icons/notification-bell.svg" alt="">
          ${data.unread_notifications ? "<i></i>" : ""}
        </a>
        <span class="coord-divider"></span>
        <img class="coord-photo" src="../assets/images/student-avatar-small.png" alt="${esc(p.full_name || "Coordinator")}">
        <span class="coord-user">
          <b>${esc(firstName)}</b>
          <small>${esc(p.designation || "Placement Coordinator")}</small>
        </span>`;

      const cards = [
        ["Assigned Opportunities", k.assigned_opportunities ?? 0, "Currently assigned", "opportunities.svg", "coordinator-opportunities.html"],
        ["Total Applications", k.total_applications ?? 0, "Across assigned opportunities", "applications.svg", "coordinator-applications.html"],
        ["Pending Reviews", k.pending_reviews ?? 0, "Require your attention", "applications-review.svg", "coordinator-applications.html"],
        ["Upcoming Interviews", k.upcoming_interviews ?? 0, "Scheduled interviews", "applications.svg", "coordinator-interviews.html"],
      ];

      const oppRows = (data.opportunities || [])
        .map(
          (o) => `
          <tr>
            <td>${esc(o.company)}</td>
            <td>${esc(o.role)}</td>
            <td>${o.applications_count} applications</td>
            <td>${fmtDate(o.deadline)}</td>
            <td><span class="coord-status ${o.status === "Active" ? "active" : "review"}">${esc(o.status)}</span></td>
            <td><a href="coordinator-opportunities.html?open=${o.id}">View</a></td>
          </tr>`
        )
        .join("");

      const appRows = (data.applications_requiring_attention || [])
        .map(
          (a) => `
          <tr>
            <td>${esc(a.student_name)}</td>
            <td>${esc(a.company)}</td>
            <td>${esc(a.role)}</td>
            <td>${fmtDate(a.applied_at)}</td>
            <td><span class="coord-status ${a.status === "Applied" ? "applied" : "review"}">${esc(a.status)}</span></td>
            <td><a href="coordinator-applicant-details.html?id=${a.id}">Review</a></td>
          </tr>`
        )
        .join("");

      const interviews = (data.upcoming_interviews || []).length
        ? (data.upcoming_interviews || [])
            .map((iv) => {
              const dt = new Date(`${iv.interview_date}T00:00:00`);
              const month = dt.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
              const day = dt.getDate();
              return `
                <article>
                  <time><small>${month}</small><b>${day}</b></time>
                  <div>
                    <b>${esc(iv.student_name)}</b>
                    <span>${esc(iv.company)}</span>
                    <small>${fmtDate(iv.interview_date)} · ${fmtTime(iv.interview_time)}</small>
                  </div>
                  <em class="${esc(iv.interview_mode).toLowerCase()}">${esc(iv.interview_mode)}</em>
                </article>`;
            })
            .join("")
        : '<p style="padding:16px;color:#64748b;font-size:13px;">No upcoming interviews scheduled.</p>';

      const activity = (data.recent_activity || []).length
        ? (data.recent_activity || [])
            .map((n) => {
              const icon =
                n.related_record_type === "opportunity"
                  ? "opportunities.svg"
                  : n.related_record_type === "support"
                    ? "support.svg"
                    : "applications.svg";
              return `<article><i><img src="../assets/icons/${icon}" alt=""></i><b>${esc(n.title)}</b><small>${fmtDate(n.created_at)}</small></article>`;
            })
            .join("")
        : '<p style="padding:16px;color:#64748b;font-size:13px;">No recent coordinator activity yet.</p>';

      content.innerHTML = `
        <section class="coord-welcome">
          <h2>Welcome back, ${esc(firstName)}!</h2>
          <p>Here’s an overview of your assigned placement activities.</p>
        </section>
        <section class="coord-kpis">
          ${cards
            .map(
              ([label, value, sub, icon, href], i) => `
              <a class="coord-kpi coord-kpi-${i}" href="${href}">
                <strong>${String(value).padStart(2, "0")}</strong>
                <span class="coord-kpi-icon"><img src="../assets/icons/${icon}" alt=""></span>
                <b>${label}</b>
                <small>${sub}</small>
              </a>`
            )
            .join("")}
        </section>
        <div class="coord-columns">
          <section class="coord-panel coord-op-panel">
            <header><h3>My Assigned Opportunities</h3><a href="coordinator-opportunities.html">View All Opportunities</a></header>
            ${table(["Company", "Job Role", "Applications", "Deadline", "Status", "Action"], oppRows)}
          </section>
          <section class="coord-panel coord-interview-panel">
            <header><h3>Upcoming Interviews</h3><a href="coordinator-interviews.html">View Schedule</a></header>
            <div class="coord-interview-list">${interviews}</div>
          </section>
          <section class="coord-panel coord-attention-panel">
            <header><h3>Applications Requiring Attention</h3><a href="coordinator-applications.html">View All Applications</a></header>
            ${table(["Student Name", "Company", "Job Role", "Applied Date", "Current Status", "Action"], appRows)}
          </section>
          <section class="coord-panel coord-activity-panel">
            <header><h3>Recent Activity</h3></header>
            <div class="coord-activity-list">${activity}</div>
          </section>
        </div>`;

      const input = document.querySelector("#coord-search");
      input?.addEventListener("input", () => {
        const q = input.value.trim().toLowerCase();
        content
          .querySelectorAll("tbody tr, .coord-interview-list article, .coord-activity-list article")
          .forEach((row) => {
            row.hidden = !row.textContent.toLowerCase().includes(q);
          });
      });
    })
    .catch((err) => {
      content.innerHTML = `<div class="tpo-alert-error">${esc(err.message || "Unable to load Coordinator Dashboard.")}</div>`;
    });
})();
