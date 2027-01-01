(() => {
  const api = window.AdminAPI;
  if (!api) return;

  const listEl = document.querySelector("#admin-notif-list");
  const markAllBtn = document.querySelector("#admin-mark-all-btn");
  const noticeEl = document.querySelector("#admin-notif-notice");

  function showNotice(msg, isError = false) {
    noticeEl.textContent = msg;
    noticeEl.classList.toggle("is-error", isError);
    noticeEl.hidden = false;
  }

  async function loadNotifications() {
    try {
      const res = await api.notifications({ page: 1, page_size: 25 });
      const unread = res.counts?.unread ?? 0;
      markAllBtn.disabled = unread === 0;
      window.dispatchEvent(
        new CustomEvent("placetrack:admin-notifications-changed", { detail: { unread } })
      );
      const items = res.items || [];
      listEl.innerHTML = items.length
        ? items
            .map(
              (n) => `
            <article class="admin-notif-item ${n.is_read ? "" : "is-unread"}">
              <div>
                <h4>${api.escapeHtml(n.title)}</h4>
                <p>${api.escapeHtml(n.message)}</p>
                <small>${api.escapeHtml(api.formatDateTime(n.created_at))}</small>
              </div>
              ${
                n.is_read
                  ? ""
                  : `<button class="admin-mini-btn" type="button" data-read-id="${n.id}">Mark Read</button>`
              }
            </article>`
            )
            .join("")
        : '<p style="text-align:center;color:#64748b;padding:24px;margin:0;">No notifications yet.</p>';
    } catch (err) {
      showNotice(err.message || "Failed to load notifications.", true);
    }
  }

  listEl.addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-read-id]");
    if (!btn) return;
    try {
      await api.markNotificationRead(Number(btn.dataset.readId));
      await loadNotifications();
    } catch (err) {
      showNotice(err.message || "Could not mark notification as read.", true);
    }
  });

  markAllBtn.addEventListener("click", async () => {
    try {
      await api.markAllNotificationsRead();
      showNotice("All notifications marked as read.");
      await loadNotifications();
    } catch (err) {
      showNotice(err.message || "Could not update notifications.", true);
    }
  });

  loadNotifications();
})();
