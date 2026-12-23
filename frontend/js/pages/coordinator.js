(() => {
  const root = document.querySelector(".tpo-app");
  if (!root) return;
  const auth = window.PlaceTrackAuth;
  const api = window.CoordinatorAPI;
  const session = auth?.read?.() || {};
  const isCoordinator = session.role === "coordinator";

  if (!session.authenticated || !session.token || !isCoordinator) {
    if (session.authenticated && session.role === "tpo") {
      window.location.replace("tpo-dashboard.html");
    } else if (session.authenticated && session.role === "student") {
      window.location.replace("student-dashboard.html");
    } else {
      auth?.signOut?.();
      window.location.replace("../index.html");
    }
    return;
  }

  const nav = [
    ["dashboard", "Dashboard", "dashboard.svg"],
    ["opportunities", "Assigned Opportunities", "opportunities.svg"],
    ["applications", "Applications", "applications.svg"],
    ["applicants", "Applicants", "my-profile.svg"],
    ["interviews", "Interview Coordination", "applications.svg"],
    ["support", "Student Support", "support.svg"],
    ["notifications", "Notifications", "notifications.svg"],
    ["settings", "Settings", "settings.svg"],
  ];

  const current =
    new URLSearchParams(window.location.search).get("view") ||
    (root.dataset.page === "applicant-details" ? "applicants" : root.dataset.page);
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );

  document.querySelector("#nav").innerHTML = `
    <a class="tpo-brand" href="coordinator-dashboard.html">
      <img src="../assets/icons/profile-graduation-cap.svg" alt="" width="30" height="30">
      <span>PlaceTrack</span>
    </a>
    <p class="tpo-sidebar__caption">Coordinator Workspace</p>
    <nav class="tpo-nav">
      ${nav
        .map(
          ([k, l, icon]) =>
            `<a class="tpo-nav__link ${current === k ? "is-active" : ""}" href="${
              k === "applicants" ? "coordinator-applications.html?view=applicants" : `coordinator-${k}.html`
            }"><img src="../assets/icons/${icon}" alt="" width="20" height="20"><span>${l}</span></a>`
        )
        .join("")}
    </nav>
    <button class="tpo-logout-btn" id="logout" type="button"><span>Logout</span></button>`;

  const user = session.user || {};
  const profileName = user.name || "Coordinator";
  const designation = "Placement Coordinator";

  document.querySelector("#header").innerHTML = `
    <h1>${esc(root.dataset.title || "Coordinator")}</h1>
    <label class="coord-detail-search">
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"></circle><path d="m13.2 13.2 4 4"></path></svg>
      <input id="search" type="search" placeholder="Search opportunities, students..." aria-label="Search opportunities and students">
    </label>
    <a class="coord-detail-notification" href="coordinator-notifications.html" aria-label="Notifications">
      <img src="../assets/icons/notification-bell.svg" alt=""><i aria-hidden="true" hidden></i>
    </a>
    <span class="coord-detail-divider" aria-hidden="true"></span>
    <img class="coord-detail-avatar" src="../assets/images/student-avatar-small.png" alt="${esc(profileName)}">
    <span class="coord-detail-profile">
      <b>${esc(profileName.split(/\s+/)[0])}</b>
      <small>${esc(designation)}</small>
    </span>`;

  document.querySelector("#logout")?.addEventListener("click", async () => {
    await api?.logout?.();
    auth?.signOut?.();
    window.location.href = "../index.html";
  });

  // Sync live unread notification indicator across all coordinator pages
  api?.unreadCount?.()
    .then((res) => {
      const dot = document.querySelector("#header .coord-detail-notification i, #header .coord-bell i");
      if (dot) dot.hidden = !(res?.unread_count > 0);
    })
    .catch(() => {});

  window.addEventListener("placetrack:coordinator-profile-changed", (event) => {
    const updatedName = event.detail?.full_name || event.detail?.name;
    const target = document.querySelector("#header .coord-detail-profile b, #header .coord-user b");
    if (target && updatedName) target.textContent = updatedName.split(/\s+/)[0];
  });
})();
