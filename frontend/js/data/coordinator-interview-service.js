(() => {
  const STORAGE_KEY = 'placetrack.coordinator.interviews.v1';
  const VALID_STATUSES = ['Scheduled', 'Completed', 'Rescheduled', 'Cancelled', 'No Show'];
  const ACTIVE_STATUSES = ['Scheduled', 'Rescheduled'];
  const appService = () => window.CoordinatorApplicationService;
  const now = () => new Date().toISOString();
  const copy = value => JSON.parse(JSON.stringify(value));
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  };
  const write = records => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); return true; }
    catch { throw new Error('Interview changes could not be saved in browser storage.'); }
  };
  const getInterviews = () => read().slice().sort((a, b) => `${a.interview_date} ${a.interview_time}`.localeCompare(`${b.interview_date} ${b.interview_time}`));
  const getInterviewById = id => read().find(item => item.interview_id === String(id)) || null;
  const getInterviewsByApplicationId = id => getInterviews().filter(item => item.application_id === String(id));
  const getApplicationContext = id => {
    const app = appService()?.getApplicationById(id);
    if (!app) throw new Error('The selected application could not be found.');
    return { app, student: appService().getStudentById(app.studentId), opportunity: appService().getOpportunityById(app.opportunityId) };
  };
  const getPendingSchedulingApplications = () => {
    const data = appService()?.listApplications();
    if (!data) return [];
    return data.records.filter(app => app.status === 'Shortlisted' && !getInterviewsByApplicationId(app.id).some(item => ACTIVE_STATUSES.includes(item.interview_status)))
      .map(app => ({ application: app, student: appService().getStudentById(app.studentId), opportunity: appService().getOpportunityById(app.opportunityId) }))
      .filter(item => item.student && item.opportunity);
  };
  const getInterviewHistory = id => getInterviewById(id)?.history?.slice().sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)) || [];
  // Overview rule: cancelled records are excluded from Total, while Completed remains
  // included. Upcoming counts only future Scheduled/Rescheduled records; Pending is
  // derived from shortlisted applications without an active Scheduled/Rescheduled record.
  const getOverview = () => {
    const records = getInterviews(), today = new Date(); today.setHours(0, 0, 0, 0);
    const upcoming = records.filter(item => ACTIVE_STATUSES.includes(item.interview_status) && new Date(`${item.interview_date}T${item.interview_time || '00:00'}`) >= today);
    return { total: records.filter(item => item.interview_status !== 'Cancelled').length, upcoming: upcoming.length, completed: records.filter(item => item.interview_status === 'Completed').length, pending: getPendingSchedulingApplications().length };
  };
  const normalizedSchedule = input => {
    const round = String(input.interview_round || '').trim(), date = String(input.interview_date || ''), time = String(input.interview_time || ''), mode = input.interview_mode;
    if (!['Aptitude Test', 'Technical Interview', 'HR Interview', 'Group Discussion', 'Other'].includes(round)) throw new Error('Select a valid interview round.');
    if (!date || !time) throw new Error('Interview date and time are required.');
    if (new Date(`${date}T${time}`) < new Date()) throw new Error('Interview date and time must be in the future.');
    if (!['Online', 'Offline'].includes(mode)) throw new Error('Select Online or Offline mode.');
    if (mode === 'Online' && !/^https?:\/\//i.test(String(input.meeting_link || '').trim())) throw new Error('Enter a valid meeting link starting with http:// or https://.');
    if (mode === 'Offline' && !String(input.venue || '').trim()) throw new Error('Enter the interview venue.');
    return { interview_round: round, interview_date: date, interview_time: time, interview_mode: mode, meeting_link: mode === 'Online' ? String(input.meeting_link).trim() : '', venue: mode === 'Offline' ? String(input.venue).trim() : '', additional_instructions: String(input.additional_instructions || '').trim() };
  };
  const createInterview = input => {
    const { app } = getApplicationContext(input.application_id);
    if (app.status !== 'Shortlisted') throw new Error('Only shortlisted applications can be scheduled.');
    const values = normalizedSchedule(input), records = read();
    if (records.some(item => item.application_id === app.id && item.interview_round === values.interview_round && item.interview_status !== 'Cancelled')) throw new Error('An interview for this application and round already exists. Reschedule it or cancel it before creating another.');
    const stamp = now(), interview = { interview_id: `INT-${Date.now()}`, application_id: app.id, ...values, interview_status: 'Scheduled', attendance: 'Pending', interview_result: 'Pending', remarks: '', created_by: String(input.created_by || 'Placement Coordinator'), created_at: stamp, updated_at: stamp, history: [{ event: 'Scheduled', updated_by: String(input.created_by || 'Placement Coordinator'), details: `${values.interview_round} scheduled`, snapshot: copy(values), updated_at: stamp }] };
    write([...records, interview]); return interview;
  };
  const updateInterview = (id, input, actor) => {
    const records = read(), index = records.findIndex(item => item.interview_id === String(id));
    if (index < 0) throw new Error('Interview not found.');
    const old = records[index];
    if (!ACTIVE_STATUSES.includes(old.interview_status)) throw new Error('Only a scheduled interview can be edited or rescheduled.');
    const values = normalizedSchedule({ ...old, ...input });
    if (records.some(item => item.interview_id !== old.interview_id && item.application_id === old.application_id && item.interview_round === values.interview_round && item.interview_status !== 'Cancelled')) throw new Error('Another active interview already exists for this application and round.');
    const stamp = now(), updated = { ...old, ...values, interview_status: 'Rescheduled', updated_at: stamp, history: [...(old.history || []), { event: 'Rescheduled', updated_by: actor || 'Placement Coordinator', details: `Schedule changed from ${old.interview_date} ${old.interview_time} to ${values.interview_date} ${values.interview_time}`, snapshot: copy(values), updated_at: stamp }] };
    records[index] = updated; write(records); return updated;
  };
  const updateInterviewResult = (id, result, actor) => {
    const records = read(), index = records.findIndex(item => item.interview_id === String(id));
    if (index < 0) throw new Error('Interview not found.');
    const interview = records[index], starts = new Date(`${interview.interview_date}T${interview.interview_time || '00:00'}`);
    if (starts > new Date()) throw new Error('Attendance and results can only be recorded after the interview time.');
    if (!['Attended', 'Absent'].includes(result.attendance) || !['Pending', 'Selected for Next Round', 'Rejected', 'On Hold'].includes(result.interview_result)) throw new Error('Choose a valid attendance and interview result.');
    if (result.attendance === 'Absent' && result.interview_result === 'Selected for Next Round') throw new Error('An absent student cannot be selected for the next round.');
    const stamp = now(), app = appService().getApplicationById(interview.application_id);
    if (!app) throw new Error('The linked application could not be found.');
    let nextStatus = null;
    if (result.attendance === 'Attended' && result.interview_result === 'Selected for Next Round' && ['Shortlisted', 'Assessment'].includes(app.status)) nextStatus = 'Interview';
    if (result.interview_result === 'Rejected' && ['Shortlisted', 'Assessment', 'Interview'].includes(app.status)) nextStatus = 'Rejected';
    if (nextStatus) appService().updateApplicationStatus(app.id, nextStatus, String(result.remarks || '').trim() || `Interview result: ${result.interview_result}`, actor || 'Placement Coordinator');
    const updated = { ...interview, interview_status: result.attendance === 'Absent' ? 'No Show' : 'Completed', attendance: result.attendance, interview_result: result.interview_result, remarks: String(result.remarks || '').trim(), updated_at: stamp, history: [...(interview.history || []), { event: 'Result Recorded', updated_by: actor || 'Placement Coordinator', details: `${result.attendance} · ${result.interview_result}`, attendance: result.attendance, interview_result: result.interview_result, remarks: String(result.remarks || '').trim(), updated_at: stamp }] };
    records[index] = updated; write(records); return updated;
  };
  const cancelInterview = (id, actor) => {
    const records = read(), index = records.findIndex(item => item.interview_id === String(id));
    if (index < 0) throw new Error('Interview not found.');
    if (!ACTIVE_STATUSES.includes(records[index].interview_status)) throw new Error('Only a scheduled interview can be cancelled.');
    const stamp = now(), updated = { ...records[index], interview_status: 'Cancelled', updated_at: stamp, history: [...(records[index].history || []), { event: 'Cancelled', updated_by: actor || 'Placement Coordinator', details: 'Interview cancelled', updated_at: stamp }] };
    records[index] = updated; write(records); return updated;
  };
  // API replacement points: these service methods map to GET /interviews,
  // GET /interviews/{id}, GET /applications/pending-scheduling, POST /interviews,
  // PATCH /interviews/{id}, POST /interviews/{id}/reschedule, and
  // PATCH /interviews/{id}/result. These are proposed endpoints, not live routes.
  window.CoordinatorInterviewService = { getInterviews, getInterviewById, getInterviewsByApplicationId, getPendingSchedulingApplications, createInterview, updateInterview, rescheduleInterview: updateInterview, updateInterviewResult, cancelInterview, getInterviewHistory, getOverview, getApplicationContext, validStatuses: VALID_STATUSES };
})();
