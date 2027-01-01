(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const sharedSession = window.PlaceTrackAuth?.read?.() || {};
  if (sharedSession.authenticated && sharedSession.role && sharedSession.role !== "tpo") {
    const target = sharedSession.role === "admin"
      ? "admin-dashboard.html"
      : sharedSession.role === "coordinator"
        ? "coordinator-dashboard.html"
        : sharedSession.role === "student"
          ? "student-dashboard.html"
          : "../index.html";
    window.location.replace(target);
    return;
  }
  const demoProfile = !api.getToken() ? window.PlaceTrackTpoStore?.getSettings?.() : null;
  const user = api.getUser() || {
    name: demoProfile?.name || "TPO Officer",
    institution: demoProfile?.institution || "Training & Placement Cell",
    role: "tpo",
  };
  if (api.getToken() && user.role && user.role !== "tpo") {
    const target = user.role === "admin"
      ? "admin-dashboard.html"
      : user.role === "coordinator"
        ? "coordinator-dashboard.html"
        : user.role === "student"
          ? "student-dashboard.html"
          : "../index.html";
    window.location.replace(target);
    return;
  }

  const appRoot = document.querySelector(".tpo-app");
  const activePage = appRoot?.dataset.page || "dashboard";
  const pageTitle = appRoot?.dataset.title || "PlaceTrack TPO";

  const NAV_ITEMS = [
    { key: "dashboard", href: "tpo-dashboard.html", label: "Dashboard", icon: "dashboard.svg" },
    { key: "opportunities", href: "tpo-opportunities.html", label: "Manage Opportunities", icon: "opportunities.svg" },
    { key: "drives", href: "tpo-drives.html", label: "Companies & Drives", icon: "opportunities.svg" },
    { key: "applications", href: "tpo-applications.html", label: "Applications", icon: "applications.svg" },
    { key: "students", href: "tpo-students.html", label: "Students", icon: "my-profile.svg" },
    { key: "reports", href: "tpo-reports.html", label: "Placement Reports", icon: "applications.svg" },
    { key: "audit-logs", href: "tpo-audit-logs.html", label: "Audit Log", icon: "step-check.svg" },
    { key: "notifications", href: "tpo-notifications.html", label: "Notifications", icon: "notifications.svg", badge: true },
    { key: "settings", href: "tpo-settings.html", label: "Settings", icon: "settings.svg" },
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
        <img src="../assets/icons/profile-graduation-cap.svg" alt="PlaceTrack">
        <span>PlaceTrack</span>
      </a>
      <p class="tpo-sidebar__caption">TPO Workspace</p>
      <nav class="tpo-nav">
        ${NAV_ITEMS.map(
          (item) => `
          <a class="tpo-nav__link ${activePage === item.key ? "is-active" : ""}" href="${item.href}">
            <img src="../assets/icons/${item.icon}" alt="" width="20" height="20">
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
            <a href="tpo-settings.html">Profile &amp; Settings</a>
            <a href="tpo-notifications.html">Notifications</a>
            <a href="tpo-audit-logs.html">Audit Log</a>
            <button type="button" id="tpo-menu-logout">Logout</button>
          </div>
        </div>
      </div>`;
  }

  async function doLogout() {
    await api.logout();
    api.clearSession();
    sessionStorage.removeItem("tpo_demo_dismissed");
    window.location.href = "../index.html";
  }

  function renderProfileMeta(profile) {
    const btn = document.querySelector("#tpo-profile-btn");
    if (!btn || !profile) return;
    const avatar = btn.querySelector(".tpo-avatar");
    const strong = btn.querySelector(".tpo-profile__meta strong");
    const small = btn.querySelector(".tpo-profile__meta small");
    if (avatar) avatar.textContent = getInitials(profile.name);
    if (strong) strong.textContent = profile.name || "TPO Officer";
    if (small) small.textContent = profile.institution || "Placement Officer";
  }

  window.addEventListener("placetrack:profile-updated", (event) => {
    renderProfileMeta(event.detail);
  });

  if (api.getToken()) {
    api.me()
      .then((me) => {
        api.saveSession(api.getToken(), me);
        renderProfileMeta(me);
      })
      .catch(() => {});
  }

  // Show the offline warning banner only when not connected to the live backend.
  const mainWrap = document.querySelector(".tpo-main");
  const isLive = Boolean(api.getToken());
  if (mainWrap && header && !isLive) {
    const connBar = document.createElement("div");
    connBar.className = "tpo-conn-bar is-demo";
    connBar.id = "tpo-conn-bar";
    connBar.innerHTML = `<span><strong>Demo Mode (Browser Only):</strong> Changes are NOT saving to MySQL yet.</span>
         <button class="tpo-conn-btn" id="tpo-open-login-btn" type="button">Sign In to Save to MySQL</button>`;
    header.insertAdjacentElement("afterend", connBar);
  }

  const loginModal = document.createElement("div");
  loginModal.className = "tpo-modal-backdrop";
  loginModal.id = "tpo-backend-login-modal";
  loginModal.hidden = true;
  loginModal.innerHTML = `
    <div class="tpo-modal" role="dialog" aria-modal="true" aria-labelledby="tpo-login-modal-title">
      <button class="tpo-modal__close" id="tpo-close-login-modal" type="button" aria-label="Close">×</button>
      <h3 id="tpo-login-modal-title" style="margin:0 0 8px;font-family:'Poppins',sans-serif;font-size:18px;font-weight:600;color:var(--navy);">Sign In to PlaceTrack MySQL</h3>
      <p style="margin:0 0 16px;font-size:13px;color:#475569;line-height:1.5;">
        Sign in with your TPO officer account so every new job, drive, and update saves directly into your MySQL database.
      </p>
      <div class="tpo-alert-error" id="tpo-login-error" hidden></div>
      <form id="tpo-backend-login-form" class="tpo-form-grid">
        <div class="tpo-filter-field is-full">
          <label for="tpo-login-email">TPO Email</label>
          <input class="tpo-control" id="tpo-login-email" type="email" placeholder="Enter your TPO email" autocomplete="email" required />
        </div>
        <div class="tpo-filter-field is-full">
          <label for="tpo-login-password">Password</label>
          <input class="tpo-control" id="tpo-login-password" type="password" placeholder="Enter your password" autocomplete="current-password" required />
        </div>
        <div class="is-full" style="display:flex;justify-content:flex-end;gap:10px;margin-top:6px;">
          <button class="tpo-btn tpo-btn--secondary" id="tpo-demo-only-btn" type="button">Use Demo Mode</button>
          <button class="tpo-btn tpo-btn--primary" id="tpo-login-submit-btn" type="submit">Sign In &amp; Connect</button>
        </div>
      </form>
    </div>`;
  document.body.appendChild(loginModal);

  function openLoginModal() {
    loginModal.hidden = false;
  }

  function closeLoginModal() {
    loginModal.hidden = true;
    sessionStorage.setItem("tpo_demo_dismissed", "1");
  }

  document.querySelector("#tpo-open-login-btn")?.addEventListener("click", openLoginModal);
  document.querySelector("#tpo-close-login-modal")?.addEventListener("click", closeLoginModal);
  document.querySelector("#tpo-demo-only-btn")?.addEventListener("click", closeLoginModal);

  window.addEventListener("placetrack:auth-required", () => {
    openLoginModal();
  });

  document.querySelector("#tpo-backend-login-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const errEl = document.querySelector("#tpo-login-error");
    const submitBtn = document.querySelector("#tpo-login-submit-btn");
    const email = document.querySelector("#tpo-login-email").value.trim();
    const password = document.querySelector("#tpo-login-password").value;
    if (errEl) errEl.hidden = true;
    submitBtn.disabled = true;
    try {
      const res = await api.login(email, password);
      if (res?.user?.role !== "tpo") {
        throw new Error("Please sign in with a TPO officer account.");
      }
      api.saveSession(res.access_token, res.user);
      sessionStorage.removeItem("tpo_demo_dismissed");
      window.location.reload();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "Unable to connect to FastAPI on port 8000.";
        errEl.hidden = false;
      }
    } finally {
      submitBtn.disabled = false;
    }
  });

  if (!isLive && !sessionStorage.getItem("tpo_demo_dismissed")) {
    api.checkHealth().then((online) => {
      if (online) openLoginModal();
    });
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

  function applyUnreadBadge(count) {
    const unread = Number(count) || 0;
    const badge = document.querySelector("#tpo-nav-unread");
    const dot = document.querySelector("#tpo-header-unread");
    if (badge) {
      badge.textContent = String(unread);
      badge.hidden = unread <= 0;
    }
    if (dot) dot.hidden = unread <= 0;
  }

  window.addEventListener("placetrack:notifications-updated", (event) => {
    applyUnreadBadge(event.detail?.unread ?? 0);
  });

  // Live unread badge count
  api.listNotifications({ tab: "unread", page_size: 1 })
    .then((res) => applyUnreadBadge(res?.counts?.unread || 0))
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

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (searchResults) searchResults.hidden = true;
      if (profileMenu) profileMenu.hidden = true;
      document.querySelectorAll(".tpo-modal-backdrop").forEach((el) => {
        if (!el.hidden) el.hidden = true;
      });
    } else if (
      event.key === "/" &&
      !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "")
    ) {
      const searchBox = document.querySelector("#tpo-global-search");
      if (searchBox) {
        event.preventDefault();
        searchBox.focus();
      }
    }
  });

  window.PlaceTrackTpoShell = { renderPagination };
})();
