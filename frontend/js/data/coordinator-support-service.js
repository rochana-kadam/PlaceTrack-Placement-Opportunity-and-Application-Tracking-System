(() => {
  const STATUSES = ['Open','In Progress','Waiting for Student','Escalated','Resolved','Closed'];
  const CATEGORIES = ['Application Issues','Profile Issues','Opportunity Issues','Interview Issues','Technical Issues','General Queries'];
  const PRIORITIES = ['Low','Medium','High'];
  const samples = [
    { id:2, studentId:1, subject:'Unable to update profile details', category:'Profile Issues', priority:'Medium', description:'My contact information is not saving on the student profile. Could you help me update it before the next application deadline?', status:'In Progress', date:'2026-12-16', related_application_id:null, related_opportunity_id:null },
    { id:3, studentId:3, subject:'Clarification about application eligibility', category:'Application Issues', priority:'High', description:'I meet the listed academic requirements but the application page still shows me as ineligible. Please check my eligibility for this opportunity.', status:'Open', date:'2026-12-18', related_application_id:3, related_opportunity_id:2 },
    { id:4, studentId:2, subject:'Request for interview preparation guidance', category:'Interview Issues', priority:'Low', description:'Could you share the interview format and topics for the upcoming placement interview?', status:'Waiting for Student', date:'2026-12-19', related_application_id:2, related_opportunity_id:1 },
  ];
  const now = () => new Date().toISOString();
  const clone = value => JSON.parse(JSON.stringify(value));
  const storeApi = () => window.CoordinatorData;
  const actor = () => {
    const store=storeApi().read(), email=(window.PlaceTrackAuth?.read()?.email||'coordinator@placetrack.edu').toLowerCase();
    const key=Object.keys(store.profiles||{}).find(item=>item.toLowerCase()===email)||Object.keys(store.profiles||{})[0];
    const profile=key?store.profiles[key]:{};
    return { id:profile.id||'CO-01', name:profile.name||store.settings?.name||'Placement Coordinator' };
  };
  const eventHistory = (ticket, actionType, description, previousStatus=null, newStatus=null, who=actor()) => {
    ticket.history ||= [];
    ticket.history.push({ history_id:`H-${Date.now()}-${Math.random().toString(16).slice(2,8)}`, ticket_id:ticket.ticket_id, action_type:actionType, previous_status:previousStatus, new_status:newStatus, description, performed_by:who.id, performed_by_name:who.name, performed_by_role:'Placement Coordinator', created_at:now() });
  };
  const normalize = ticket => {
    const id=Number(ticket.id||String(ticket.ticket_id||'').replace(/\D/g,''))||Date.now();
    ticket.id=id; ticket.ticket_id ||= `SUP-${String(id).padStart(4,'0')}`;
    ticket.student_id ??= ticket.studentId; ticket.studentId ??= ticket.student_id;
    ticket.category ||= 'General Queries'; ticket.priority ||= 'Medium';
    if(!STATUSES.includes(ticket.status)) ticket.status='Open';
    ticket.description ||= ticket.message || ticket.subject || 'Student requested placement support.';
    ticket.assigned_coordinator_id ||= actor().id;
    ticket.created_at ||= ticket.date ? `${ticket.date}T09:00:00` : now();
    ticket.updated_at ||= ticket.created_at; ticket.date ||= ticket.created_at.slice(0,10);
    ticket.messages ||= [{ message_id:`M-${ticket.ticket_id}-STUDENT`, ticket_id:ticket.ticket_id, sender_id:String(ticket.student_id), sender_role:'student', sender_name:null, message:ticket.description, created_at:ticket.created_at }];
    ticket.history ||= [{ history_id:`H-${ticket.ticket_id}-OPEN`, ticket_id:ticket.ticket_id, action_type:'submitted', previous_status:null, new_status:ticket.status, description:'Support request submitted by student.', performed_by:String(ticket.student_id), performed_by_role:'Student', created_at:ticket.created_at }];
    ticket.escalations ||= [];
    return ticket;
  };
  const ensure = () => {
    const store=storeApi().read();
    if(!Array.isArray(store.queries)) store.queries=[];
    let changed=false;
    store.queries=store.queries.map(item=>{const before=JSON.stringify(item);const value=normalize(item);if(JSON.stringify(value)!==before)changed=true;return value;});
    for(const sample of samples){if(!store.queries.some(ticket=>ticket.id===sample.id||ticket.ticket_id===`SUP-${String(sample.id).padStart(4,'0')}`)){store.queries.push(normalize({...sample, created_at:`${sample.date}T09:00:00`}));changed=true;}}
    if(changed)storeApi().save(store);
    return store;
  };
  const getSupportTickets = () => {
    const store=ensure(), assigned=actor().id;
    return store.queries.filter(ticket=>ticket.assigned_coordinator_id===assigned).map(clone).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  };
  const getSupportTicketById = id => getSupportTickets().find(ticket=>ticket.ticket_id===String(id)||String(ticket.id)===String(id))||null;
  const getTicketsByStudentId = studentId => getSupportTickets().filter(ticket=>String(ticket.student_id)===String(studentId));
  const getTicketConversation = id => (getSupportTicketById(id)?.messages||[]).slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  const getTicketHistory = id => (getSupportTicketById(id)?.history||[]).slice().sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  const getStudent = studentId => storeApi().scoped().students.find(student=>String(student.id)===String(studentId))||null;
  const getRelatedRecords = ticket => {
    const scoped=storeApi().scoped(), application=ticket.related_application_id==null?null:scoped.apps.find(item=>String(item.id)===String(ticket.related_application_id))||null;
    const opportunityId=ticket.related_opportunity_id??application?.opportunityId;
    const opportunity=opportunityId==null?null:scoped.op.find(item=>String(item.id)===String(opportunityId))||null;
    return { application, opportunity };
  };
  const getTicketContext = id => { const ticket=getSupportTicketById(id);if(!ticket)return null;return { ticket, student:getStudent(ticket.student_id), ...getRelatedRecords(ticket) }; };
  const getSupportSummary = () => {const tickets=getSupportTickets();return { total:tickets.length, open:tickets.filter(t=>t.status==='Open').length, in_progress:tickets.filter(t=>t.status==='In Progress').length, resolved:tickets.filter(t=>['Resolved','Closed'].includes(t.status)).length, waiting:tickets.filter(t=>t.status==='Waiting for Student').length, escalated:tickets.filter(t=>t.status==='Escalated').length };};
  const saveTicket = ticket => {const store=ensure(), index=store.queries.findIndex(item=>item.ticket_id===ticket.ticket_id);if(index<0)throw new Error('Support request not found for this Coordinator.');store.queries[index]=ticket;storeApi().save(store);return clone(ticket);};
  const addCoordinatorResponse = (id, text) => {
    const message=String(text||'').trim();if(!message)throw new Error('Enter a response before sending.');
    const context=getTicketContext(id);if(!context)throw new Error('Support request not found.');
    const who=actor(), item={ message_id:`M-${Date.now()}-${Math.random().toString(16).slice(2,8)}`, ticket_id:context.ticket.ticket_id, sender_id:who.id, sender_role:'coordinator', sender_name:who.name, message, created_at:now() };
    context.ticket.messages.push(item);context.ticket.updated_at=item.created_at;eventHistory(context.ticket,'response_sent','Coordinator sent a response.');saveTicket(context.ticket);return clone(item);
  };
  const TRANSITIONS={ 'Open':['In Progress','Waiting for Student','Escalated','Resolved','Closed'], 'In Progress':['Open','Waiting for Student','Escalated','Resolved','Closed'], 'Waiting for Student':['Open','In Progress','Escalated','Resolved','Closed'], 'Escalated':['In Progress','Waiting for Student','Resolved','Closed'], 'Resolved':['In Progress','Closed'], 'Closed':[] };
  const updateTicketStatus = (id, status) => {
    if(!STATUSES.includes(status))throw new Error('Choose a valid ticket status.');
    const context=getTicketContext(id);if(!context)throw new Error('Support request not found.');
    const previous=context.ticket.status;if(previous===status)return clone(context.ticket);
    if(!TRANSITIONS[previous]?.includes(status))throw new Error(`A ${previous} request cannot move to ${status}.`);
    context.ticket.status=status;context.ticket.updated_at=now();if(status==='Resolved')context.ticket.resolved_at=context.ticket.updated_at;
    eventHistory(context.ticket,'status_changed',`Status changed from ${previous} to ${status}.`,previous,status);return saveTicket(context.ticket);
  };
  const escalateTicket = (id, reason, remarks='') => {
    const why=String(reason||'').trim();if(!why)throw new Error('Enter a reason for escalation.');
    const context=getTicketContext(id);if(!context)throw new Error('Support request not found.');
    if(context.ticket.status==='Closed'||context.ticket.status==='Resolved')throw new Error('Reopen the request as In Progress before escalating it.');
    const previous=context.ticket.status, stamp=now(), who=actor();
    context.ticket.status='Escalated';context.ticket.updated_at=stamp;context.ticket.escalations.push({ escalation_id:`E-${Date.now()}`, reason:why, remarks:String(remarks||'').trim(), escalated_by:who.id, escalated_by_name:who.name, escalated_at:stamp, recipient:'TPO (simulated)' });
    eventHistory(context.ticket,'escalated',`Escalated to TPO (simulated): ${why}${remarks?` — ${String(remarks).trim()}`:''}`,previous,'Escalated',who);return saveTicket(context.ticket);
  };
  const createSupportTicket = input => {
    const studentId=String(input.student_id??input.studentId??'');if(!getStudent(studentId))throw new Error('Choose an existing student.');
    const subject=String(input.subject||'').trim(),description=String(input.description||'').trim();if(!subject||!description)throw new Error('Subject and description are required.');
    const store=ensure(), id=Math.max(0,...store.queries.map(ticket=>Number(ticket.id)||0))+1, student=getStudent(studentId), who=actor(), stamp=now();
    const ticket=normalize({ id,studentId:Number(studentId),ticket_id:`SUP-${String(id).padStart(4,'0')}`,subject,category:CATEGORIES.includes(input.category)?input.category:'General Queries',priority:PRIORITIES.includes(input.priority)?input.priority:'Medium',description,status:'Open',assigned_coordinator_id:who.id,created_at:stamp,updated_at:stamp,related_application_id:input.related_application_id??null,related_opportunity_id:input.related_opportunity_id??null,messages:[],history:[],escalations:[] });
    ticket.messages=[{message_id:`M-${Date.now()}`,ticket_id:ticket.ticket_id,sender_id:String(student.id),sender_role:'student',sender_name:student.name,message:description,created_at:stamp}];
    ticket.history=[{history_id:`H-${Date.now()}`,ticket_id:ticket.ticket_id,action_type:'submitted',previous_status:null,new_status:'Open',description:'Support request submitted by student.',performed_by:String(student.id),performed_by_role:'Student',created_at:stamp}];
    store.queries.push(ticket);storeApi().save(store);
    window.CoordinatorNotificationService?.createNotification({notification_type:'support_request',title:'A new student support request was received.',message:`${student.name} submitted “${subject}”.`,related_record_type:'support',related_record_id:ticket.ticket_id,related_record_label:`${student.name} · ${subject}`});
    return clone(ticket);
  };
  // Replace service operations with GET/POST/PATCH requests to the proposed coordinator support-ticket endpoints.
  window.CoordinatorSupportService={getSupportTickets,getSupportTicketById,getTicketsByStudentId,getTicketConversation,getTicketHistory,getTicketContext,getSupportSummary,addCoordinatorResponse,updateTicketStatus,escalateTicket,createSupportTicket,statuses:STATUSES,categories:CATEGORIES,priorities:PRIORITIES};
})();
