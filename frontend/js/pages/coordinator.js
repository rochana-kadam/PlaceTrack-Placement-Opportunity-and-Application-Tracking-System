(() => {
  const root = document.querySelector(".tpo-app");
  if (!root) return;
  const auth = window.PlaceTrackAuth;
  const api = window.CoordinatorAPI;
  const session = auth?.read?.() || {};
  const isCoordinator = session.role === "coordinator";

  if (!session.authenticated || !session.token || !isCoordinator) {
    if (session.authenticated && session.role === "admin") {
      window.location.replace("admin-dashboard.html");
    } else if (session.authenticated && session.role === "tpo") {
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
            }"><img src="../assets/icons/${icon}" alt="" width="20" height="20"><span>${l}</span>${
              k === "notifications" ? '<span class="tpo-nav__badge" id="coord-nav-unread" hidden>0</span>' : ""
            }</a>`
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

  async function handleCoordinatorLogout() {
    await api?.logout?.();
    auth?.signOut?.();
    window.location.href = "../index.html";
  }

  document.querySelector("#logout")?.addEventListener("click", handleCoordinatorLogout);

  function enhanceHeaderProfileMenu() {
    const header = document.querySelector("#header");
    if (!header || header.querySelector(".coord-profile-wrap")) return;
    const avatar = header.querySelector(
      ".coord-photo, .coord-avatar, .coord-detail-avatar, .settings-header-avatar"
    );
    const meta = header.querySelector(
      ".coord-user, .coord-detail-profile, .settings-header-user"
    );
    if (!avatar || !meta) return;

    const wrap = document.createElement("div");
    wrap.className = "tpo-profile coord-profile-wrap";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "coord-profile-trigger";
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");

    const caret = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    caret.setAttribute("viewBox", "0 0 20 20");
    caret.setAttribute("class", "coord-profile-caret");
    caret.setAttribute("aria-hidden", "true");
    caret.innerHTML = '<path d="m6 8 4 4 4-4"/>';

    const menu = document.createElement("div");
    menu.className = "tpo-profile__menu";
    menu.id = "coord-profile-menu";
    menu.hidden = true;
    menu.setAttribute("role", "menu");
    menu.innerHTML = `
      <a href="coordinator-settings.html" role="menuitem">Profile &amp; Settings</a>
      <a href="coordinator-notifications.html" role="menuitem">Notifications</a>
      <button type="button" id="coord-menu-logout" role="menuitem">Logout</button>`;

    header.insertBefore(wrap, avatar);
    trigger.append(avatar, meta, caret);
    wrap.append(trigger, menu);

    trigger.addEventListener("click", (event) => {
      event.stopPropagation();
      const willOpen = menu.hidden;
      menu.hidden = !willOpen;
      trigger.setAttribute("aria-expanded", String(willOpen));
    });

    menu.querySelector("#coord-menu-logout")?.addEventListener("click", handleCoordinatorLogout);
  }

  const headerEl = document.querySelector("#header");
  enhanceHeaderProfileMenu();
  if (headerEl) {
    new MutationObserver(() => enhanceHeaderProfileMenu()).observe(headerEl, {
      childList: true,
    });
  }

  document.addEventListener("click", (event) => {
    const menu = document.querySelector("#coord-profile-menu");
    const trigger = document.querySelector(".coord-profile-trigger");
    if (menu && !menu.hidden && !event.target.closest(".coord-profile-wrap")) {
      menu.hidden = true;
      trigger?.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const menu = document.querySelector("#coord-profile-menu");
      const trigger = document.querySelector(".coord-profile-trigger");
      if (menu && !menu.hidden) {
        menu.hidden = true;
        trigger?.setAttribute("aria-expanded", "false");
      }
    }
  });

  function applyUnreadBadge(count) {
    const unread = Number(count) || 0;
    const badge = document.querySelector("#coord-nav-unread");
    if (badge) {
      badge.textContent = String(unread);
      badge.hidden = unread <= 0;
    }
    const dot = document.querySelector("#header .coord-detail-notification i, #header .coord-bell i");
    if (dot) dot.hidden = unread <= 0;
  }

  window.addEventListener("placetrack:coordinator-notifications-changed", (event) => {
    applyUnreadBadge(event.detail?.unread ?? 0);
  });

  // Sync live unread notification badge and bell indicator across all coordinator pages
  api?.unreadCount?.()
    .then((res) => applyUnreadBadge(res?.unread_count ?? 0))
    .catch(() => {});

  window.addEventListener("placetrack:coordinator-profile-changed", (event) => {
    const updatedName = event.detail?.full_name || event.detail?.name;
    const target = document.querySelector("#header .coord-detail-profile b, #header .coord-user b");
    if (target && updatedName) target.textContent = updatedName.split(/\s+/)[0];
  });
})();
