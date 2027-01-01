(() => {
  const api = window.AdminAPI;
  const auth = window.PlaceTrackAuth;
  if (!api || !auth) return;

  const session = auth.read() || {};
  if (!session.authenticated || !session.token) {
    auth.signOut();
    window.location.replace("../index.html");
    return;
  }
  if (session.role !== "admin") {
    const target =
      session.role === "tpo"
        ? "tpo-dashboard.html"
        : session.role === "coordinator"
          ? "coordinator-dashboard.html"
          : session.role === "student"
            ? "student-dashboard.html"
            : "../index.html";
    window.location.replace(target);
    return;
  }

  const appRoot = document.querySelector(".tpo-app");
  const activePage = appRoot?.dataset.page || "dashboard";
  const pageTitle = appRoot?.dataset.title || "Admin Workspace";
  const user = session.user || { name: "Admin" };

  const NAV_ITEMS = [
    { key: "dashboard", href: "admin-dashboard.html", label: "Dashboard", icon: "dashboard.svg" },
    { key: "invites", href: "admin-invites.html", label: "Staff Invitations", icon: "opportunities.svg" },
    { key: "staff", href: "admin-staff.html", label: "Staff Management", icon: "my-profile.svg" },
    { key: "notifications", href: "admin-notifications.html", label: "Notifications", icon: "notifications.svg", badge: true },
    { key: "settings", href: "admin-settings.html", label: "Settings", icon: "settings.svg" },
  ];

  function initials(name) {
    const parts = String(name || "AD").trim().split(/\s+/);
    return parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : parts[0].slice(0, 2).toUpperCase();
  }

  const sidebar = document.querySelector("#admin-sidebar");
  if (sidebar) {
    sidebar.innerHTML = `
      <a class="tpo-brand" href="admin-dashboard.html">
        <img src="../assets/icons/profile-graduation-cap.svg" alt="PlaceTrack">
        <span>PlaceTrack</span>
      </a>
      <p class="tpo-sidebar__caption">Admin Workspace</p>
      <nav class="tpo-nav" aria-label="Admin navigation">
        ${NAV_ITEMS.map(
          (item) => `
          <a class="tpo-nav__link ${activePage === item.key ? "is-active" : ""}" href="${item.href}">
            <img src="../assets/icons/${item.icon}" alt="" width="20" height="20">
            <span>${item.label}</span>
            ${item.badge ? '<span class="tpo-nav__badge" id="admin-nav-unread" hidden>0</span>' : ""}
          </a>`
        ).join("")}
      </nav>
      <div class="tpo-sidebar__bottom">
        <button class="tpo-logout-btn" id="admin-logout-btn" type="button">
          <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          <span>Logout</span>
        </button>
      </div>`;
  }

  const header = document.querySelector("#admin-header");
  if (header) {
    header.innerHTML = `
      <div class="tpo-header__left">
        <button class="tpo-menu-btn" id="admin-menu-btn" type="button" aria-label="Open menu">☰</button>
        <h1>${api.escapeHtml(pageTitle)}</h1>
      </div>
      <div class="tpo-header__right">
        <button class="tpo-icon-btn" id="admin-bell-btn" type="button" title="Notifications">
          <img src="../assets/icons/notification-bell.svg" alt="Notifications" width="20" height="20">
          <span class="tpo-unread-dot" id="admin-header-unread" hidden></span>
        </button>
        <div class="tpo-divider"></div>
        <div class="tpo-profile">
          <button class="tpo-profile__btn" id="admin-profile-btn" type="button">
            <span class="tpo-avatar">${api.escapeHtml(initials(user.name))}</span>
            <span class="tpo-profile__meta">
              <strong id="admin-header-name">${api.escapeHtml(user.name || "Admin")}</strong>
              <small>System Administrator</small>
            </span>
          </button>
          <div class="tpo-profile__menu" id="admin-profile-menu" hidden>
            <a href="admin-settings.html">Profile &amp; Settings</a>
            <a href="admin-notifications.html">Notifications</a>
            <button type="button" id="admin-menu-logout">Logout</button>
          </div>
        </div>
      </div>`;
  }

  async function doLogout() {
    await api.logout();
    auth.signOut();
    window.location.href = "../index.html";
  }

  document.querySelector("#admin-logout-btn")?.addEventListener("click", doLogout);
  document.querySelector("#admin-menu-logout")?.addEventListener("click", doLogout);
  document.querySelector("#admin-bell-btn")?.addEventListener("click", () => {
    window.location.href = "admin-notifications.html";
  });
  document.querySelector("#admin-menu-btn")?.addEventListener("click", () => {
    sidebar?.classList.toggle("is-open");
  });

  const profileBtn = document.querySelector("#admin-profile-btn");
  const profileMenu = document.querySelector("#admin-profile-menu");
  profileBtn?.addEventListener("click", () => {
    if (profileMenu) profileMenu.hidden = !profileMenu.hidden;
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".tpo-profile") && profileMenu) profileMenu.hidden = true;
  });

  function applyUnreadBadge(count) {
    const unread = Number(count) || 0;
    const badge = document.querySelector("#admin-nav-unread");
    const dot = document.querySelector("#admin-header-unread");
    if (badge) {
      badge.textContent = String(unread);
      badge.hidden = unread <= 0;
    }
    if (dot) dot.hidden = unread <= 0;
  }

  window.addEventListener("placetrack:admin-notifications-changed", (event) => {
    applyUnreadBadge(event.detail?.unread ?? 0);
  });

  window.addEventListener("placetrack:admin-profile-updated", (event) => {
    const name = event.detail?.name;
    if (!name) return;
    const el = document.querySelector("#admin-header-name");
    const avatar = document.querySelector(".tpo-avatar");
    if (el) el.textContent = name;
    if (avatar) avatar.textContent = initials(name);
  });

  api.unreadCount().then(applyUnreadBadge).catch(() => {});
})();
