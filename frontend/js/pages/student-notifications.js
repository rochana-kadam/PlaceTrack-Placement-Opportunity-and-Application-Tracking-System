(() => {
  if (!window.PlaceTrackAuth.read().authenticated) return;

  const profile = window.PlaceTrackProfile.read();
  const records = profile.opportunityActivity?.applicationRecords || [];
  const notificationStore = window.PlaceTrackNotifications;
  const list = document.querySelector("#notification-list");
  const empty = document.querySelector("#notifications-empty");
  const markAllButton = document.querySelector("#notifications-mark-all");
  const tabs = [...document.querySelectorAll("[data-filter]")];
  let activeFilter = "all";

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[character]);
  const allNotifications = () => notificationStore.getAll(records);
  const formatDate = (value) => {
    const parsed = Date.parse(value || "");
    if (!parsed) return "Date unavailable";
    return new Intl.DateTimeFormat("en-GB", { day:"numeric", month:"long", year:"numeric" }).format(new Date(parsed));
  };
  const typeFor = (item) => item.type === "application" && item.category === "Interview" ? "application-interview" : item.type;
  const iconFor = (type) => {
    if (type === "interview" || type === "application-interview") return '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M6.5 2.5v3M13.5 2.5v3M3 8h14M6.5 11h2m3 0h2m-7 3h2"/></svg>';
    if (type === "opportunity" || type === "announcement") return '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="6" width="15" height="11" rx="1.8"/><path d="M7 6V3h6v3m-10 4.5c4 2.5 10 2.5 14 0M10 10v3"/></svg>';
    if (type === "deadline") return '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 6v4l2.5 1.5"/></svg>';
    return '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.8h7l3 3V17H5zM12 3v3h3M7.5 10h5m-5 3h5"/></svg>';
  };
  const destinationFor = (item) => {
    if (item.applicationId) return `student-application-details.html?applicationId=${encodeURIComponent(item.applicationId)}`;
    if (item.relatedOpportunityId) return `student-opportunities.html?opportunityId=${encodeURIComponent(item.relatedOpportunityId)}`;
    return "";
  };

  function render() {
    const items = allNotifications();
    const unreadCount = items.filter((item) => !item.isRead).length;
    const readCount = items.length - unreadCount;
    document.querySelector("#notifications-unread-summary").textContent = `${unreadCount} unread`;
    document.querySelector("#notification-count-all").textContent = String(items.length);
    document.querySelector("#notification-count-unread").textContent = String(unreadCount);
    document.querySelector("#notification-count-read").textContent = String(readCount);
    markAllButton.disabled = unreadCount === 0;

    tabs.forEach((tab) => {
      const active = tab.dataset.filter === activeFilter;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    const shown = items.filter((item) => activeFilter === "all" || (activeFilter === "unread" ? !item.isRead : item.isRead));
    empty.hidden = shown.length > 0;
    list.hidden = shown.length === 0;
    list.innerHTML = shown.map((item) => {
      const type = typeFor(item);
      const destination = destinationFor(item);
      const actionLabel = item.applicationId ? "View Application" : item.relatedOpportunityId ? "View Opportunity" : "";
      const action = destination ? `<a class="notification-card__link" data-notification-action="${escapeHtml(item.id)}" href="${destination}">${actionLabel}</a>` : "";
      const dateTimeAttribute = item.createdAt ? escapeHtml(item.createdAt) : "";
      return `<article class="notification-card${item.isRead ? "" : " is-unread"}" data-notification-id="${escapeHtml(item.id)}" data-type="${escapeHtml(type)}" tabindex="0" aria-label="${escapeHtml(item.title)}${item.isRead ? ", read" : ", unread"}">
        <span class="notification-card__icon" aria-hidden="true">${iconFor(type)}</span>
        <div class="notification-card__content"><div class="notification-card__top"><h3 class="notification-card__title">${escapeHtml(item.title)}</h3><time class="notification-card__date" datetime="${dateTimeAttribute}">${escapeHtml(formatDate(item.createdAt))}</time></div>
          <p class="notification-card__description">${escapeHtml(item.description)}</p><div class="notification-card__actions"><span class="notification-card__badge">${escapeHtml(item.category)}</span>${action}</div></div>
        <span class="notification-card__unread-dot" aria-label="Unread" ${item.isRead ? "hidden" : ""}></span>
      </article>`;
    }).join("");
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => {
    activeFilter = tab.dataset.filter;
    render();
  }));
  markAllButton.addEventListener("click", () => {
    notificationStore.markAllRead(allNotifications());
    render();
    window.dispatchEvent(new CustomEvent("placetrack:notifications-changed"));
  });
  list.addEventListener("click", (event) => {
    const link = event.target.closest("[data-notification-action]");
    if (link) {
      notificationStore.markRead(link.dataset.notificationAction);
      window.dispatchEvent(new CustomEvent("placetrack:notifications-changed"));
      return;
    }
    const card = event.target.closest("[data-notification-id]");
    if (!card) return;
    notificationStore.markRead(card.dataset.notificationId);
    render();
    window.dispatchEvent(new CustomEvent("placetrack:notifications-changed"));
  });
  list.addEventListener("keydown", (event) => {
    if (!(["Enter", " "].includes(event.key))) return;
    const card = event.target.closest("[data-notification-id]");
    if (!card || event.target.closest("a")) return;
    event.preventDefault();
    notificationStore.markRead(card.dataset.notificationId);
    render();
    window.dispatchEvent(new CustomEvent("placetrack:notifications-changed"));
  });
  render();
})();
