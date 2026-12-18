(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const user = api.getUser() || {
    name: "Abhilasha Dhokade",
    institution: "Training & Placement Cell",
    role: "tpo",
  };
  if (api.getToken() && user.role && user.role !== "tpo") {
    window.location.href = "../index.html";
    return;
  }

  const appRoot = document.querySelector(".tpo-app");
  const activePage = appRoot?.dataset.page || "dashboard";
  const pageTitle = appRoot?.dataset.title || "PlaceTrack TPO";

  const NAV_ITEMS = [
    {
      key: "dashboard",
      href: "tpo-dashboard.html",
      label: "Dashboard",
      icon: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    },
    {
      key: "opportunities",
      href: "tpo-opportunities.html",
      label: "Manage Opportunities",
      icon: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
    },
    {
      key: "drives",
      href: "tpo-drives.html",
      label: "Companies & Drives",
      icon: '<path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/>',
    },
    {
      key: "applications",
      href: "tpo-applications.html",
      label: "Applications",
      icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
    },
    {
      key: "students",
      href: "tpo-students.html",
      label: "Students",
      icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/>',
    },
    {
      key: "reports",
      href: "tpo-reports.html",
      label: "Placement Reports",
      icon: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    },
    {
      key: "audit-logs",
      href: "tpo-audit-logs.html",
      label: "Audit Log",
      icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    },
    {
      key: "notifications",
      href: "tpo-notifications.html",
      label: "Notifications",
      badge: true,
      icon: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    },
    {
      key: "settings",
      href: "tpo-settings.html",
      label: "Settings",
      icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4"/>',
    },
  ];

  function getInitials(name) {
    if (!name) return "TP";
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : parts[0].slice(0, 2).toUpperCase();
  }

  const sidebar = document.querySelector("#tpo-sidebar");
  if (sidebar) {
    sidebar.innerHTML = `
      <a class="tpo-brand" href="tpo-dashboard.html">
        <img src="../assets/icons/graduation-cap.svg" alt="PlaceTrack">
        <span>PlaceTrack</span>
      </a>
      <p class="tpo-sidebar__caption">TPO Workspace</p>
      <nav class="tpo-nav">
        ${NAV_ITEMS.map(
          (item) => `
          <a class="tpo-nav__link ${activePage === item.key ? "is-active" : ""}" href="${item.href}">
            <svg viewBox="0 0 24 24">${item.icon}</svg>
            <span>${item.label}</span>
            ${item.badge ? '<span class="tpo-nav__badge" id="tpo-nav-unread" hidden>0</span>' : ""}
          </a>`
        ).join("")}
      </nav>
      <div class="tpo-sidebar__bottom">
        <button class="tpo-logout-btn" id="tpo-logout-btn" type="button">
          <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          <span>Logout</span>
        </button>
      </div>`;
  }

  const header = document.querySelector("#tpo-header");
  if (header) {
    header.innerHTML = `
      <div class="tpo-header__left">
        <button class="tpo-menu-btn" id="tpo-menu-btn" type="button" aria-label="Open menu">☰</button>
        <h1>${api.escapeHtml(pageTitle)}</h1>
      </div>
      <div class="tpo-header__right">
        <div class="tpo-search-wrap" id="tpo-search-wrap">
          <div class="tpo-search-box">
            <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input id="tpo-global-search" type="text" placeholder="Search students, jobs, IDs...">
          </div>
          <div class="tpo-search-results" id="tpo-search-results" hidden></div>
        </div>
        <button class="tpo-icon-btn" id="tpo-bell-btn" type="button" title="Notifications">
          <img src="../assets/icons/notification-bell.svg" alt="Notifications" width="20" height="20">
          <span class="tpo-unread-dot" id="tpo-header-unread" hidden></span>
        </button>
        <div class="tpo-divider"></div>
        <div class="tpo-profile">
          <button class="tpo-profile__btn" id="tpo-profile-btn" type="button">
            <span class="tpo-avatar">${api.escapeHtml(getInitials(user.name))}</span>
            <span class="tpo-profile__meta">
              <strong>${api.escapeHtml(user.name || "TPO Officer")}</strong>
              <small>${api.escapeHtml(user.institution || "Placement Officer")}</small>
            </span>
          </button>
          <div class="tpo-profile__menu" id="tpo-profile-menu" hidden>
            <a href="tpo-settings.html">Account Settings</a>
            <a href="tpo-audit-logs.html">Audit Log</a>
            <button type="button" id="tpo-menu-logout">Logout</button>
          </div>
        </div>
      </div>`;
  }

  async function doLogout() {
    await api.logout();
    api.clearSession();
    window.location.href = "../index.html";
  }

  document.querySelector("#tpo-logout-btn")?.addEventListener("click", doLogout);
  document.querySelector("#tpo-menu-logout")?.addEventListener("click", doLogout);
  document.querySelector("#tpo-bell-btn")?.addEventListener("click", () => {
    window.location.href = "tpo-notifications.html";
  });
  document.querySelector("#tpo-menu-btn")?.addEventListener("click", () => {
    sidebar?.classList.toggle("is-open");
  });

  const profileBtn = document.querySelector("#tpo-profile-btn");
  const profileMenu = document.querySelector("#tpo-profile-menu");
  profileBtn?.addEventListener("click", () => {
    if (profileMenu) profileMenu.hidden = !profileMenu.hidden;
  });

  // Live unread badge count
  api.listNotifications({ tab: "unread", page_size: 1 })
    .then((res) => {
      const count = res?.counts?.unread || 0;
      const badge = document.querySelector("#tpo-nav-unread");
      const dot = document.querySelector("#tpo-header-unread");
      if (badge && count > 0) {
        badge.textContent = String(count);
        badge.hidden = false;
      }
      if (dot && count > 0) dot.hidden = false;
    })
    .catch(() => {});

  // Live global search dropdown
  const searchInput = document.querySelector("#tpo-global-search");
  const searchResults = document.querySelector("#tpo-search-results");
  let searchTimer = null;

  searchInput?.addEventListener("input", () => {
    const q = searchInput.value.trim();
    clearTimeout(searchTimer);
    if (!q) {
      if (searchResults) searchResults.hidden = true;
      return;
    }
    searchTimer = setTimeout(async () => {
      try {
        const res = await api.globalSearch(q);
        const groups = [
          { title: "Students", items: res.students || [] },
          { title: "Opportunities", items: res.opportunities || [] },
          { title: "Applications", items: res.applications || [] },
        ].filter((g) => g.items.length > 0);

        if (!searchResults) return;
        searchResults.innerHTML = groups.length
          ? groups
              .map(
                (g) => `
              <div class="tpo-search-group">
                <p class="tpo-search-group__title">${g.title}</p>
                ${g.items
                  .map(
                    (hit) => `
                  <button class="tpo-search-hit" type="button" data-search-target="${api.escapeHtml(hit.target)}">
                    <span>
                      <strong>${api.escapeHtml(hit.title)}</strong>
                      <small>${api.escapeHtml(hit.subtitle)}</small>
                    </span>
                  </button>`
                  )
                  .join("")}
              </div>`
              )
              .join("")
          : `<p style="padding:14px;margin:0;text-align:center;color:#64748b;font-size:13px;">No matches found</p>`;
        searchResults.hidden = false;
      } catch {
        // Backend may be offline during static preview
      }
    }, 240);
  });

  document.addEventListener("click", (event) => {
    const hitBtn = event.target.closest("[data-search-target]");
    if (hitBtn) {
      const target = hitBtn.dataset.searchTarget || "";
      if (target.includes("/students")) window.location.href = "tpo-students.html";
      else if (target.includes("/opportunities")) window.location.href = "tpo-opportunities.html";
      else if (target.includes("/applications")) window.location.href = "tpo-applications.html";
      return;
    }
    if (!event.target.closest("#tpo-search-wrap") && searchResults) searchResults.hidden = true;
    if (!event.target.closest(".tpo-profile") && profileMenu) profileMenu.hidden = true;
  });

  function renderPagination(container, meta, onPageChange, onPageSizeChange) {
    if (!container) return;
    const total = meta.total || 0;
    const page = meta.page || 1;
    const pageSize = meta.page_size || 5;
    const totalPages = Math.max(1, meta.total_pages || 1);
    const label = meta.label || "items";
    const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const end = Math.min(total, page * pageSize);

    const nums = [];
    for (let p = 1; p <= totalPages; p += 1) {
      if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) nums.push(p);
      else if (nums[nums.length - 1] !== "...") nums.push("...");
    }

    container.innerHTML = `
      <div class="tpo-pagination__info">
        <span>Showing <strong>${start}–${end}</strong> of <strong>${total}</strong> ${api.escapeHtml(label)}</span>
        <label class="tpo-rows-label">
          Rows
          <select class="tpo-rows-select">
            ${[5, 10, 25]
              .map((opt) => `<option value="${opt}" ${opt === pageSize ? "selected" : ""}>${opt}</option>`)
              .join("")}
          </select>
        </label>
      </div>
      <div class="tpo-pagination__controls">
        <button class="tpo-page-btn" type="button" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>Prev</button>
        ${nums
          .map((n) =>
            n === "..."
              ? '<span style="padding:0 4px;">…</span>'
              : `<button class="tpo-page-btn ${n === page ? "is-active" : ""}" type="button" data-page="${n}">${n}</button>`
          )
          .join("")}
        <button class="tpo-page-btn" type="button" data-page="${page + 1}" ${page >= totalPages ? "disabled" : ""}>Next</button>
      </div>`;

    container.querySelector(".tpo-rows-select")?.addEventListener("change", (e) => {
      onPageSizeChange?.(Number(e.target.value));
    });
    container.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = Number(btn.dataset.page);
        if (next >= 1 && next <= totalPages && next !== page) onPageChange?.(next);
      });
    });
  }

  window.PlaceTrackTpoShell = { renderPagination };
})();
