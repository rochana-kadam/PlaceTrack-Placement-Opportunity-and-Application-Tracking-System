(() => {
  if (!window.PlaceTrackAuth.requireStudentSession()) return;

  const app = document.querySelector(".dashboard-app");
  const page = app.dataset.page || "dashboard";
  const pageTitle = page === "opportunities" ? "Opportunities" : page === "applications" ? "My Applications" : page === "application-details" ? "Application Details" : page === "interviews" ? "My Interviews" : page === "support" ? "Placement Support" : page === "notifications" ? "Notifications" : page === "settings" ? "Settings" : page === "application-confirmation" ? "Application Confirmation" : page === "application-success" ? "Application Success" : "Student Dashboard";
  const activePage = page === "application-details" ? "applications" : page === "application-confirmation" || page === "application-success" ? "opportunities" : page;
  const activeLink = (name) => name === activePage ? ' is-active" aria-current="page' : "";
  const sidebar = document.querySelector("#student-sidebar");
  const header = document.querySelector("#student-header");

  sidebar.innerHTML = `
    <a class="dashboard-brand" href="../index.html" aria-label="PlaceTrack home"><img src="../assets/icons/profile-graduation-cap.svg" alt=""><span>PlaceTrack</span></a>
    <p class="dashboard-sidebar__caption">STUDENT WORKSPACE</p>
    <nav class="dashboard-nav" aria-label="Student workspace">
      <a class="dashboard-nav__link${activeLink("dashboard")}" href="student-dashboard.html"><img src="../assets/icons/dashboard.svg" alt=""><span>Dashboard</span></a>
      <a class="dashboard-nav__link" href="student-profile-personal.html"><img src="../assets/icons/my-profile.svg" alt=""><span>My Profile</span></a>
      <a class="dashboard-nav__link${activeLink("opportunities")}" href="student-opportunities.html"><img src="../assets/icons/opportunities.svg" alt=""><span>Opportunities</span></a>
      <a class="dashboard-nav__link${activeLink("applications")}" href="student-applications.html"><img src="../assets/icons/applications.svg" alt=""><span>My Applications</span></a>
      <a class="dashboard-nav__link${activeLink("interviews")}" href="student-interviews.html"><img src="../assets/icons/applications.svg" alt=""><span>Interviews</span></a>
      <a class="dashboard-nav__link${activeLink("support")}" href="student-support.html"><img src="../assets/icons/support.svg" alt=""><span>Support</span></a>
      <a class="dashboard-nav__link${activeLink("notifications")}" href="student-notifications.html"><img src="../assets/icons/notifications.svg" alt=""><span>Notifications</span><span class="nav-unread" id="sidebar-unread" hidden>0</span></a>
      <a class="dashboard-nav__link${activeLink("settings")}" href="student-settings.html" id="settings-link"><img src="../assets/icons/settings.svg" alt=""><span>Settings</span></a>
    </nav>
    <div class="dashboard-sidebar__bottom"><button type="button" class="dashboard-logout" id="logout-button"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4H4v12h4M11 6l4 4-4 4m4-4H7"/></svg><span>Logout</span></button></div>`;

  header.innerHTML = `
    <h1>${pageTitle}</h1>
    <label class="dashboard-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.5"/><path d="m13 13 4 4"/></svg><input id="opportunity-search" type="search" placeholder="Search opportunities, companies..." aria-label="Search opportunities and companies"></label>
    <div class="dashboard-header__actions">
      <div class="dashboard-notifications"><button class="dashboard-icon-button" id="notifications-button" type="button" aria-label="Notifications" aria-expanded="false" aria-controls="notifications-popover"><img src="../assets/icons/notification-bell.svg" alt=""><span class="dashboard-unread-dot is-hidden" id="header-unread-dot"></span></button>
        <section class="dashboard-popover notifications-popover" id="notifications-popover" aria-label="Notifications" hidden><div class="popover-heading"><h2>Notifications</h2><button type="button" id="mark-notifications-read" disabled>Mark all read</button></div><div id="notifications-list"></div></section>
      </div>
      <span class="dashboard-header__divider" aria-hidden="true"></span><img class="dashboard-avatar" id="student-avatar" src="../assets/images/student-avatar-small.png" alt="">
      <div class="dashboard-account"><button class="dashboard-account__button" id="account-button" type="button" aria-expanded="false" aria-controls="account-popover"><span><strong id="student-name">Student</strong><small>Student</small></span><img src="../assets/icons/account-chevron.svg" alt=""></button><div class="dashboard-popover account-popover" id="account-popover" hidden><a href="student-profile-personal.html">My Profile</a><button type="button" data-logout>Logout</button></div></div>
    </div>`;

  const session = window.PlaceTrackAuth.read();
  const displayName = session.user?.name || "Student";
  document.querySelector("#student-name").textContent = displayName;
  window.PlaceTrackAPI.profile().then(profile=>{document.querySelector("#student-name").textContent=profile.full_name;}).catch(()=>{});
  window.PlaceTrackAPI.asset("/student/profile/photo").then(url=>{const avatar=document.querySelector("#student-avatar");if(avatar)avatar.src=url;}).catch(()=>{});

  let notificationItems = [];
  const getNotifications = () => notificationItems;
  const notificationsButton = document.querySelector("#notifications-button");
  const notificationsPopover = document.querySelector("#notifications-popover");
  const accountButton = document.querySelector("#account-button");
  const accountPopover = document.querySelector("#account-popover");
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[character]);
  const safeHref = (value) => {
    const raw = String(value ?? "").trim();
    if (!raw) return "student-notifications.html";
    if (/^https?:\/\//i.test(raw) || /^[a-z0-9_/-]+\.html(?:\?[^#\s]*)?(?:#[^\s]*)?$/i.test(raw)) return raw;
    return "student-notifications.html";
  };
  const updateUnread = () => {
    const items = getNotifications();
    const unread = items.filter((item) => !item.isRead).length;
    const sidebarUnread = document.querySelector("#sidebar-unread");
    sidebarUnread.textContent = String(unread);
    sidebarUnread.hidden = unread === 0;
    document.querySelector("#header-unread-dot").classList.toggle("is-hidden", unread === 0);
    notificationsButton.setAttribute("aria-label", `Notifications, ${unread} unread`);
    const preview = items.slice(0, 3);
    const previewHtml = preview.length
      ? preview.map((item) => {
          const destination = safeHref(item.actionTarget || (item.applicationId ? `student-application-details.html?applicationId=${encodeURIComponent(item.applicationId)}` : item.relatedOpportunityId ? `student-opportunities.html?opportunityId=${encodeURIComponent(item.relatedOpportunityId)}` : "student-notifications.html"));
          return `<a class="notification-item${item.isRead ? "" : " notification-item--unread"}" href="${escapeHtml(destination)}" data-notification-preview="${escapeHtml(item.id || "")}"><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.description || item.detail || "")}</p></a>`;
        }).join("")
      : '<p class="notification-empty">No notifications yet.</p>';
    document.querySelector("#notifications-list").innerHTML = previewHtml + '<a class="notification-preview-all" href="student-notifications.html">View all notifications</a>';
    document.querySelector("#mark-notifications-read").disabled = unread === 0;
  };
  const refreshNotifications = async () => { try { notificationItems=(await window.PlaceTrackAPI.notifications()).map(item=>({id:item.id,title:item.title,description:item.message,isRead:item.is_read,createdAt:item.created_at,category:item.category,actionTarget:item.action_target}));updateUnread(); } catch {} };
  refreshNotifications();

  const toggle = (popover, button) => {
    const willOpen = popover.hidden;
    notificationsPopover.hidden = true;
    accountPopover.hidden = true;
    notificationsButton.setAttribute("aria-expanded", "false");
    accountButton.setAttribute("aria-expanded", "false");
    popover.hidden = !willOpen;
    button.setAttribute("aria-expanded", String(willOpen));
  };
  notificationsButton.addEventListener("click", () => toggle(notificationsPopover, notificationsButton));
  accountButton.addEventListener("click", () => toggle(accountPopover, accountButton));
  document.querySelector("#mark-notifications-read").addEventListener("click", async () => {
    try {
      await window.PlaceTrackAPI.request("/student/notifications/read-all",{method:"POST"});
      await refreshNotifications();
      window.dispatchEvent(new CustomEvent("placetrack:notice", { detail:"All notifications marked as read." }));
    } catch (error) {
      window.dispatchEvent(new CustomEvent("placetrack:notice", { detail:error.message || "Could not mark notifications as read." }));
    }
  });
  document.querySelector("#notifications-list").addEventListener("click", (event) => {
    const preview = event.target.closest("[data-notification-preview]");
    if (preview && preview.dataset.notificationPreview) window.PlaceTrackAPI.request(`/student/notifications/${preview.dataset.notificationPreview}/read`,{method:"PATCH"}).then(refreshNotifications).catch(()=>{});
  });
  window.addEventListener("placetrack:notifications-changed", refreshNotifications);
  document.querySelectorAll("#logout-button, [data-logout]").forEach((button) => button.addEventListener("click", () => {
    window.PlaceTrackAuth.signOut();
    window.location.href = "../index.html";
  }));
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".dashboard-notifications")) { notificationsPopover.hidden = true; notificationsButton.setAttribute("aria-expanded", "false"); }
    if (!event.target.closest(".dashboard-account")) { accountPopover.hidden = true; accountButton.setAttribute("aria-expanded", "false"); }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      notificationsPopover.hidden = true;
      accountPopover.hidden = true;
      notificationsButton.setAttribute("aria-expanded", "false");
      accountButton.setAttribute("aria-expanded", "false");
    }
  });

  if (!document.querySelector("#dashboard-toast")) {
    const notice = document.createElement("p");
    notice.className = "dashboard-toast";
    notice.id = "dashboard-toast";
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");
    notice.hidden = true;
    document.body.append(notice);
  }
  let noticeTimer;
  window.addEventListener("placetrack:notice", (event) => {
    const notice = document.querySelector("#dashboard-toast");
    notice.textContent = event.detail;
    notice.hidden = false;
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => { notice.hidden = true; }, 3200);
  });
  const globalSearchInput = document.querySelector("#opportunity-search");
  if (globalSearchInput && !["dashboard", "opportunities", "applications"].includes(page)) {
    globalSearchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        const query = globalSearchInput.value.trim();
        window.location.href = query ? `student-opportunities.html?search=${encodeURIComponent(query)}` : "student-opportunities.html";
      }
    });
  }
  const applicationNotice = sessionStorage.getItem("placetrack.application.notice");
  if (applicationNotice) {
    sessionStorage.removeItem("placetrack.application.notice");
    window.dispatchEvent(new CustomEvent("placetrack:notice", { detail:applicationNotice }));
  }
})();
