(() => {
  const api = window.PlaceTrackTpoApi;
  const shell = window.PlaceTrackTpoShell;
  if (!api || !shell) return;

  const state = {
    tab: "all",
    category: "All Categories",
    page: 1,
    page_size: 6,
  };

  const feed = document.querySelector("#notif-feed");
  const emptyBox = document.querySelector("#notif-empty");
  const errorBox = document.querySelector("#notif-error");
  const catSelect = document.querySelector("#notif-category");

  function resolveNotifTarget(target) {
    if (!target) return "tpo-dashboard.html";
    if (target.includes("/opportunities")) return "tpo-opportunities.html";
    if (target.includes("/applications/")) {
      const id = target.split("/").pop();
      return `tpo-applicant-details.html?id=${encodeURIComponent(id)}`;
    }
    if (target.includes("/applications")) return "tpo-applications.html";
    if (target.includes("/students")) return "tpo-students.html";
    return "tpo-dashboard.html";
  }

  async function fetchNotifications() {
    try {
      const res = await api.listNotifications(state);
      if (errorBox) errorBox.hidden = true;

      const counts = res.counts || { all: 0, unread: 0, read: 0 };
      document.querySelector("#notif-unread-pill").textContent = `${counts.unread} unread`;
      document.querySelector("#ntab-all").textContent = counts.all;
      document.querySelector("#ntab-unread").textContent = counts.unread;
      document.querySelector("#ntab-read").textContent = counts.read;
      document.querySelector("#mark-all-read-btn").disabled = counts.unread === 0;
      window.dispatchEvent(new CustomEvent("placetrack:notifications-updated", { detail: { unread: counts.unread } }));

      const items = res.items || [];
      if (!items.length) {
        feed.innerHTML = "";
        emptyBox.hidden = false;
      } else {
        emptyBox.hidden = true;
        feed.innerHTML = items
          .map(
            (n) => `
          <article class="tpo-notif-card ${n.is_read ? "" : "is-unread"}">
            <div class="tpo-notif-icon">!</div>
            <div class="tpo-notif-body">
              <div class="tpo-notif-head">
                <h4>${api.escapeHtml(n.title)}</h4>
                <time>${api.formatDate(n.created_at)}</time>
              </div>
              <p>${api.escapeHtml(n.message)}</p>
              <div class="tpo-notif-foot">
                <div style="display:flex;align-items:center;gap:12px;">
                  <span class="tpo-cat-badge">${api.escapeHtml(n.category)}</span>
                  ${
                    n.action_label && n.action_target
                      ? `<a class="tpo-link" href="${resolveNotifTarget(n.action_target)}">${api.escapeHtml(n.action_label)}</a>`
                      : ""
                  }
                </div>
                <div class="tpo-notif-actions">
                  ${
                    !n.is_read
                      ? `<button class="tpo-reset-btn" type="button" data-read-id="${n.id}" style="color:var(--blue);border:0;background:transparent;cursor:pointer;font-weight:500;">Mark as Read</button>`
                      : ""
                  }
                  <button class="tpo-notif-del" type="button" data-del-notif="${n.id}">Delete</button>
                </div>
              </div>
            </div>
          </article>`
          )
          .join("");
      }

      shell.renderPagination(
        document.querySelector("#notif-pagination"),
        {
          total: res.total || 0,
          page: res.page || state.page,
          page_size: state.page_size,
          total_pages: res.total_pages || 1,
          label: "notifications",
        },
        (next) => {
          state.page = next;
          fetchNotifications();
        }
      );
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Unable to load notifications.";
        errorBox.hidden = false;
      }
    }
  }

  document.querySelectorAll("[data-notif-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = btn.dataset.notifTab;
      state.page = 1;
      document.querySelectorAll("[data-notif-tab]").forEach((t) => {
        t.classList.toggle("is-active", t.dataset.notifTab === state.tab);
      });
      fetchNotifications();
    });
  });

  catSelect?.addEventListener("change", () => {
    state.category = catSelect.value;
    state.page = 1;
    fetchNotifications();
  });

  document.querySelector("#notif-clear-btn")?.addEventListener("click", () => {
    state.tab = "all";
    state.category = "All Categories";
    state.page = 1;
    if (catSelect) catSelect.value = "All Categories";
    document.querySelectorAll("[data-notif-tab]").forEach((t) => {
      t.classList.toggle("is-active", t.dataset.notifTab === "all");
    });
    fetchNotifications();
  });

  document.querySelector("#mark-all-read-btn")?.addEventListener("click", async () => {
    try {
      await api.markAllNotificationsRead();
      api.showToast("All notifications marked as read.");
      fetchNotifications();
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#scan-deadlines-btn")?.addEventListener("click", async () => {
    try {
      const res = await api.scanUpcomingDeadlines(7);
      api.showToast(`Scanned ${res.checked_active} closing drive(s); added ${res.alerts_created} reminder(s).`);
      fetchNotifications();
    } catch (err) {
      api.showToast(err.message || "Unable to scan deadlines.", "error");
    }
  });

  document.addEventListener("click", async (event) => {
    const readBtn = event.target.closest("[data-read-id]");
    if (readBtn) {
      try {
        await api.markNotificationRead(readBtn.dataset.readId);
        api.showToast("Marked as read.");
        fetchNotifications();
      } catch (err) {
        api.showToast(err.message, "error");
      }
      return;
    }

    const delBtn = event.target.closest("[data-del-notif]");
    if (delBtn) {
      try {
        await api.deleteNotification(delBtn.dataset.delNotif);
        api.showToast("Notification deleted.");
        fetchNotifications();
      } catch (err) {
        api.showToast(err.message, "error");
      }
    }
  });

  fetchNotifications();
})();
