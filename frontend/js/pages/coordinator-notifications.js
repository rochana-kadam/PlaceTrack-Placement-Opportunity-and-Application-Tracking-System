(() => {
  const root = document.querySelector('.tpo-app[data-page="notifications"]');
  const api = window.CoordinatorAPI;
  if (!root || !api) return;

  const content = document.querySelector("#content");
  const sessionUser = window.PlaceTrackAuth?.read?.()?.user || {};
  const firstName = (sessionUser.name || "Coordinator").trim().split(/\s+/)[0];

  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
    );
  const dateLabel = (value) =>
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(value));
  const timeLabel = (value) =>
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }).format(new Date(value));

  const toast = (message) => {
    let node = document.querySelector(".notification-toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "notification-toast";
      node.setAttribute("role", "status");
      document.body.append(node);
    }
    node.textContent = message;
    node.classList.add("is-visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove("is-visible"), 2800);
  };

  let items = [];
  let unreadCount = 0;

  function drawHeader() {
    document.querySelector("#header").innerHTML = `
      <h1>Notifications</h1>
      <label class="coord-detail-search">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"></circle><path d="m13.2 13.2 4 4"></path></svg>
        <input id="notification-search" type="search" placeholder="Search opportunities, students..." aria-label="Search notifications">
      </label>
      <a class="coord-detail-notification" href="coordinator-notifications.html" aria-label="Notifications">
        <img src="../assets/icons/notification-bell.svg" alt="">
        ${unreadCount ? '<i aria-hidden="true"></i>' : ""}
      </a>
      <span class="coord-detail-divider" aria-hidden="true"></span>
      <img class="coord-detail-avatar" src="../assets/images/student-avatar-small.png" alt="${esc(sessionUser.name || "Coordinator")}">
      <span class="coord-detail-profile"><b>${esc(firstName)}</b><small>Placement Coordinator</small></span>`;
    document.querySelector("#notification-search")?.addEventListener("input", (e) => renderRows(e.currentTarget.value));
  }

  function relatedTarget(item) {
    const id = encodeURIComponent(item.related_record_id || "");
    if (!id) return null;
    if (item.related_record_type === "opportunity") return `coordinator-opportunities.html?open=${id}`;
    if (item.related_record_type === "application") return `coordinator-applicant-details.html?id=${id}`;
    if (item.related_record_type === "interview") return `coordinator-interviews.html?interviewId=${id}`;
    if (item.related_record_type === "support") return `coordinator-support.html?queryId=${id}`;
    return null;
  }

  function renderRows(query = "") {
    const term = String(query || "").trim().toLowerCase();
    const rows = items.filter((item) =>
      `${item.title} ${item.message} ${item.related_record_label}`.toLowerCase().includes(term)
    );
    document.querySelector("#notification-rows").innerHTML = rows.length
      ? rows
          .map(
            (item) => `
          <tr class="notification-row ${item.is_read ? "is-read" : "is-unread"}">
            <td>
              <button class="notification-open" type="button" data-notification="${esc(item.notification_id)}">
                <span class="notification-copy"><b>${esc(item.title)}</b><small>${esc(item.message)}</small></span>
              </button>
            </td>
            <td>
              <button class="notification-related" type="button" data-notification="${esc(item.notification_id)}">${esc(
              item.related_record_label
            )}</button>
            </td>
            <td>${dateLabel(item.created_at)}</td>
            <td>${timeLabel(item.created_at)}</td>
            <td><span class="notification-state ${item.is_read ? "is-read" : "is-unread"}">${
              item.is_read ? "Read" : "Unread"
            }</span></td>
          </tr>`
          )
          .join("")
      : '<tr><td colspan="5" class="notification-empty">No notifications found.</td></tr>';
    document.querySelector("#unread-count").textContent = `${unreadCount} unread`;
    document.querySelectorAll("[data-notification]").forEach((btn) => {
      btn.onclick = () => openNotification(btn.dataset.notification);
    });
  }

  async function openNotification(notificationId) {
    const item = items.find((x) => x.notification_id === String(notificationId));
    if (!item) return;
    try {
      if (!item.is_read) {
        await api.markNotificationRead(item.notification_id);
        item.is_read = true;
        unreadCount = Math.max(0, unreadCount - 1);
        window.dispatchEvent(new CustomEvent("placetrack:coordinator-notifications-changed", { detail: { unread: unreadCount } }));
      }
      const target = relatedTarget(item);
      if (target) {
        window.location.href = target;
      } else {
        drawHeader();
        renderRows(document.querySelector("#notification-search")?.value || "");
        toast("Notification marked as read.");
      }
    } catch (err) {
      toast(err.message || "Unable to update notification.");
    }
  }

  content.innerHTML = `
    <section class="notifications-heading">
      <a href="coordinator-dashboard.html" class="notifications-back"><span aria-hidden="true">‹</span> Back to dashboard</a>
      <h2>Notifications</h2>
      <p>Updates about your assigned opportunities, applications, and interviews.</p>
    </section>
    <section class="notifications-card" aria-labelledby="notifications-title">
      <header style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <h3 id="notifications-title">Recent Notifications</h3>
        <div style="display:flex;align-items:center;gap:12px;">
          <span id="unread-count">0 unread</span>
          <button type="button" id="mark-all-coord-read" class="notification-related">Mark All as Read</button>
        </div>
      </header>
      <div class="notifications-table-wrap">
        <table class="notifications-table">
          <colgroup><col class="notification-col-main"><col class="notification-col-related"><col class="notification-col-date"><col class="notification-col-time"><col class="notification-col-status"></colgroup>
          <thead><tr><th>Notification</th><th>Related Record</th><th>Date</th><th>Time</th><th>Status</th></tr></thead>
          <tbody id="notification-rows"><tr><td colspan="5" class="notification-empty">Loading notifications...</td></tr></tbody>
        </table>
      </div>
    </section>`;

  document.querySelector("#mark-all-coord-read")?.addEventListener("click", async () => {
    try {
      await api.markAllNotificationsRead();
      items.forEach((n) => (n.is_read = true));
      unreadCount = 0;
      window.dispatchEvent(new CustomEvent("placetrack:coordinator-notifications-changed", { detail: { unread: 0 } }));
      drawHeader();
      renderRows(document.querySelector("#notification-search")?.value || "");
      toast("All notifications marked as read.");
    } catch (err) {
      toast(err.message);
    }
  });

  api.notifications()
    .then((res) => {
      items = res.items || [];
      unreadCount = res.unread_count ?? 0;
      window.dispatchEvent(new CustomEvent("placetrack:coordinator-notifications-changed", { detail: { unread: unreadCount } }));
      drawHeader();
      renderRows("");
    })
    .catch((err) => {
      document.querySelector("#notification-rows").innerHTML =
        `<tr><td colspan="5" class="notification-empty">${esc(err.message)}</td></tr>`;
    });
})();
