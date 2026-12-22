(() => {
  const root = document.querySelector('.tpo-app[data-page="notifications"]');
  if (!root) return;
  const service = window.CoordinatorNotificationService;
  const content = document.querySelector('#content');
  const profile = window.CoordinatorData.read().settings || {};
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const firstName = String(profile.name || 'Coordinator').trim().split(/\s+/)[0];
  const dateLabel = value => new Intl.DateTimeFormat('en-GB', { day:'2-digit', month:'short', year:'numeric', timeZone:'Asia/Kolkata' }).format(new Date(value));
  const timeLabel = value => new Intl.DateTimeFormat('en-US', { hour:'numeric', minute:'2-digit', hour12:true, timeZone:'Asia/Kolkata' }).format(new Date(value));
  const toast = message => {
    let node = document.querySelector('.notification-toast');
    if (!node) { node = document.createElement('div'); node.className = 'notification-toast'; node.setAttribute('role','status'); document.body.append(node); }
    node.textContent = message; node.classList.add('is-visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('is-visible'), 2800);
  };
  const relatedLabel = item => {
    const id = String(item.related_record_id || '');
    if (item.related_record_type === 'opportunity') {
      const opportunity = (window.CoordinatorOpportunityMock || []).find(value => String(value.id) === id);
      if (opportunity) return `${opportunity.company} · ${opportunity.role}`;
    }
    if (item.related_record_type === 'application') {
      const app = window.CoordinatorApplicationService?.getApplicationById(id);
      if (app) return `${app.student} · ${app.company}`;
    }
    if (item.related_record_type === 'interview') {
      const interview = window.CoordinatorInterviewService?.getInterviewById(id);
      if (interview) { const context = window.CoordinatorInterviewService.getApplicationContext(interview.application_id); return `${context.student.name} · ${context.opportunity.company}`; }
    }
    return item.related_record_label || 'Related record';
  };
  const drawHeader = () => {
    const unread = service.getUnreadNotificationCount();
    document.querySelector('#header').innerHTML = `<h1>Notifications</h1><label class="coord-detail-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"></circle><path d="m13.2 13.2 4 4"></path></svg><input id="notification-search" type="search" placeholder="Search opportunities, students..." aria-label="Search notifications"></label><a class="coord-detail-notification" href="coordinator-notifications.html" aria-label="Notifications"><img src="../assets/icons/notification-bell.svg" alt="">${unread ? '<i aria-hidden="true"></i>' : ''}</a><span class="coord-detail-divider" aria-hidden="true"></span><img class="coord-detail-avatar" src="../assets/images/student-avatar-small.png" alt="${esc(profile.name || 'Coordinator')}"><span class="coord-detail-profile"><b>${esc(firstName)}</b><small>${esc(profile.designation||'Placement Coordinator')}</small></span>`;
  };
  const renderRows = query => {
    const term = String(query || '').trim().toLowerCase();
    const rows = service.getNotifications().filter(item => `${item.title} ${item.message} ${relatedLabel(item)}`.toLowerCase().includes(term));
    document.querySelector('#notification-rows').innerHTML = rows.length ? rows.map(item => `<tr class="notification-row ${item.is_read ? 'is-read' : 'is-unread'}"><td><button class="notification-open" type="button" data-notification="${esc(item.notification_id)}"><span class="notification-copy"><b>${esc(item.title)}</b><small>${esc(item.message)}</small></span></button></td><td><button class="notification-related" type="button" data-notification="${esc(item.notification_id)}">${esc(relatedLabel(item))}</button></td><td>${dateLabel(item.created_at)}</td><td>${timeLabel(item.created_at)}</td><td><span class="notification-state ${item.is_read ? 'is-read' : 'is-unread'}">${item.is_read ? 'Read' : 'Unread'}</span></td></tr>`).join('') : '<tr><td colspan="5" class="notification-empty">No notifications found.</td></tr>';
    document.querySelector('#unread-count').textContent = `${service.getUnreadNotificationCount()} unread`;
    document.querySelectorAll('[data-notification]').forEach(button => button.onclick = () => openNotification(button.dataset.notification));
  };
  const openNotification = id => {
    const item = service.getNotificationById(id);
    if (!item) { toast('This notification is no longer available.'); return; }
    try { if (!item.is_read) service.markNotificationAsRead(id); }
    catch (error) { toast(error.message); return; }
    const target = service.getRelatedTarget(item);
    if (!target) { drawHeader(); renderRows(document.querySelector('#notification-search')?.value); toast('The related record is not available in this Coordinator demo data.'); return; }
    location.href = target;
  };
  content.innerHTML = `<section class="notifications-heading"><a href="coordinator-dashboard.html" class="notifications-back"><span aria-hidden="true">‹</span> Back to dashboard</a><h2>Notifications</h2><p>Updates about your assigned opportunities, applications, and interviews.</p></section><section class="notifications-card" aria-labelledby="notifications-title"><header><h3 id="notifications-title">Recent Notifications</h3><span id="unread-count"></span></header><div class="notifications-table-wrap"><table class="notifications-table"><colgroup><col class="notification-col-main"><col class="notification-col-related"><col class="notification-col-date"><col class="notification-col-time"><col class="notification-col-status"></colgroup><thead><tr><th>Notification</th><th>Related Record</th><th>Date</th><th>Time</th><th>Status</th></tr></thead><tbody id="notification-rows"></tbody></table></div></section>`;
  drawHeader();
  renderRows('');
  document.querySelector('#notification-search').addEventListener('input', event => renderRows(event.currentTarget.value));
})();
