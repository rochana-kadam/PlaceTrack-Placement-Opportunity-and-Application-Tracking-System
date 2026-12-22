(() => {
  const samples = [
    { notification_id:'CN-20261212-01', notification_type:'opportunity_assigned', title:'New opportunity assigned by TPO.', message:'Capgemini Analyst has been assigned to your placement workspace.', related_record_type:'opportunity', related_record_id:'OP-CAP-04', related_record_label:'Capgemini · Analyst', created_at:'2026-12-12T09:15:00+05:30', is_read:false, read_at:null },
    { notification_id:'CN-20261212-02', notification_type:'application_submitted', title:'Application submitted by a student.', message:'Sneha Kulkarni submitted an application for Wipro.', related_record_type:'application', related_record_id:'APP-2403', related_record_label:'Sneha Kulkarni · Wipro', created_at:'2026-12-12T08:40:00+05:30', is_read:false, read_at:null },
    { notification_id:'CN-20261211-01', notification_type:'interview_rescheduled', title:'Interview schedule updated.', message:'The interview schedule for Priya Patil at TCS was updated.', related_record_type:'interview', related_record_id:'INT-PRIYA-TCS-01', related_record_label:'Priya Patil · TCS', created_at:'2026-12-11T16:30:00+05:30', is_read:true, read_at:'2026-12-11T16:45:00+05:30' },
    { notification_id:'CN-20261211-02', notification_type:'application_status', title:'Student application moved to Under Review.', message:'Priya Patil’s TCS application is now Under Review.', related_record_type:'application', related_record_id:'APP-2402', related_record_label:'Priya Patil · TCS', created_at:'2026-12-11T14:10:00+05:30', is_read:true, read_at:'2026-12-11T14:20:00+05:30' },
    { notification_id:'CN-20261211-03', notification_type:'application_shortlisted', title:'A student has been shortlisted.', message:'Arjun Mehta was shortlisted for Capgemini Analyst.', related_record_type:'application', related_record_id:'APP-2404', related_record_label:'Arjun Mehta · Capgemini', created_at:'2026-12-11T12:15:00+05:30', is_read:true, read_at:'2026-12-11T13:00:00+05:30' },
    { notification_id:'CN-20261211-04', notification_type:'interview_result', title:'An interview result has been recorded.', message:'A result was added for Priya Patil’s TCS interview.', related_record_type:'interview', related_record_id:'INT-PRIYA-TCS-01', related_record_label:'Priya Patil · TCS', created_at:'2026-12-11T17:10:00+05:30', is_read:true, read_at:'2026-12-11T17:30:00+05:30' },
    { notification_id:'CN-20261210-01', notification_type:'support_request', title:'A student support request was received.', message:'A student submitted a placement support request.', related_record_type:'support', related_record_id:'1', related_record_label:'Aarav Kulkarni · Interview preparation', created_at:'2026-12-10T10:30:00+05:30', is_read:true, read_at:'2026-12-10T11:00:00+05:30' },
  ];
  const dataStore = () => window.CoordinatorData;
  const recipientFor = store => {
    const email = (window.PlaceTrackAuth?.read()?.email || 'coordinator@placetrack.edu').toLowerCase();
    const key = Object.keys(store.profiles || {}).find(item => item.toLowerCase() === email);
    return key ? store.profiles[key].id : 'CO-01';
  };
  const normalize = (record, recipientId) => {
    if (record.notification_id) return { ...record, recipient_id:record.recipient_id || recipientId, is_read:Boolean(record.is_read), read_at:record.read_at || null };
    const id = String(record.id ?? 'legacy');
    return { notification_id:`CN-LEGACY-${id}`, recipient_id:recipientId, notification_type:'interview_schedule', title:record.title || 'Coordinator notification', message:record.message || '', related_record_type:'interview', related_record_id:String(record.related_record_id || id), related_record_label:record.related_record_label || 'Interview schedule', created_at:record.date || new Date().toISOString(), is_read:Boolean(record.read), read_at:record.read ? record.read_at || record.date || new Date().toISOString() : null };
  };
  const ensure = () => {
    const store = dataStore().read(), recipientId = recipientFor(store);
    const old = Array.isArray(store.notifications) ? store.notifications : [];
    const records = old.map(item => normalize(item, recipientId));
    const known = new Set(records.map(item => item.notification_id));
    samples.forEach(item => { if (!known.has(item.notification_id)) records.push({ ...item, recipient_id:recipientId }); });
    if (records.length !== old.length || old.some(item => !item.notification_id)) { store.notifications = records; dataStore().save(store); }
    return { store, recipientId };
  };
  const getNotifications = () => {
    const { store, recipientId } = ensure();
    const priority = new Map(samples.map((item,index) => [item.notification_id,index]));
    return store.notifications.filter(item => item.recipient_id === recipientId).slice().sort((a,b) => {
      const left = priority.has(a.notification_id) ? priority.get(a.notification_id) : Number.MAX_SAFE_INTEGER;
      const right = priority.has(b.notification_id) ? priority.get(b.notification_id) : Number.MAX_SAFE_INTEGER;
      return left !== right ? left - right : new Date(b.created_at) - new Date(a.created_at);
    });
  };
  const getNotificationById = id => getNotifications().find(item => item.notification_id === String(id)) || null;
  const saveNotification = (id, edit) => {
    const { store, recipientId } = ensure();
    const record = store.notifications.find(item => item.notification_id === String(id) && item.recipient_id === recipientId);
    if (!record) throw new Error('Notification not found for this Coordinator.');
    edit(record); dataStore().save(store); return { ...record };
  };
  const markNotificationAsRead = id => saveNotification(id, item => {
    if (!item.is_read) { item.is_read = true; item.read_at = new Date().toISOString(); }
  });
  const markAllNotificationsAsRead = () => {
    const { store, recipientId } = ensure(), stamp = new Date().toISOString();
    store.notifications.forEach(item => { if (item.recipient_id === recipientId && !item.is_read) { item.is_read = true; item.read_at = stamp; } });
    dataStore().save(store); return getUnreadNotificationCount();
  };
  const getUnreadNotificationCount = () => getNotifications().filter(item => !item.is_read).length;
  const getNotificationsByStatus = status => getNotifications().filter(item => status === 'unread' ? !item.is_read : status === 'read' ? item.is_read : true);
  const createNotification = input => {
    const preferenceByType = { application_submitted:'newStudentApplications', application_shortlisted:'studentShortlistedUpdates', interview_scheduled:'interviewScheduling', interview_rescheduled:'interviewRescheduling', interview_result:'interviewResults', opportunity_assigned:'assignedOpportunities', support_request:'studentSupportRequests' };
    const preferenceKey = preferenceByType[input.notification_type];
    const { store, recipientId } = ensure();
    if (preferenceKey && store.settings?.notificationPreferences?.[preferenceKey] === false) return null;
    const id = `CN-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
    const record = { ...input, notification_id:id, recipient_id:recipientId, created_at:input.created_at || new Date().toISOString(), is_read:false, read_at:null };
    store.notifications.push(record); dataStore().save(store); return { ...record };
  };
  const getRelatedTarget = item => {
    const id = String(item.related_record_id || '');
    if (item.related_record_type === 'opportunity') {
      return (window.CoordinatorOpportunityMock || []).some(value => String(value.id) === id) ? `coordinator-opportunities.html?open=${encodeURIComponent(id)}` : null;
    }
    if (item.related_record_type === 'application') {
      const app = window.CoordinatorApplicationService?.getApplicationById(id);
      return app ? `coordinator-applicant-details.html?id=${encodeURIComponent(app.id)}` : null;
    }
    if (item.related_record_type === 'interview') {
      const interview = window.CoordinatorInterviewService?.getInterviewById(id);
      return interview ? `coordinator-interviews.html?interviewId=${encodeURIComponent(interview.interview_id)}` : null;
    }
    if (item.related_record_type === 'support') {
      const exists = dataStore().read().queries.some(query => String(query.id) === id || String(query.ticket_id) === id);
      return exists ? `coordinator-support.html?queryId=${encodeURIComponent(id)}` : null;
    }
    return null;
  };
  // API-ready service boundary: GET /api/coordinator/notifications,
  // GET /api/coordinator/notifications/unread-count,
  // PATCH /api/coordinator/notifications/{id}/read, and PATCH /api/coordinator/notifications/read-all.
  window.CoordinatorNotificationService = { getNotifications, getNotificationById, getUnreadNotificationCount, markNotificationAsRead, markAllNotificationsAsRead, getNotificationsByStatus, createNotification, getRelatedTarget };
})();
