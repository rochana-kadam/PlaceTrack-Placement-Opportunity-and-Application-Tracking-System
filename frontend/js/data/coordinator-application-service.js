(() => {
  const KEY='placetrack.coordinator.applications.v1';
  const statuses=['Applied','Under Review','Shortlisted','Assessment','Interview','Offer','Rejected','Withdrawn'];
  const transitions={
    Applied:['Under Review','Shortlisted','Assessment','Interview','Offer','Rejected','Withdrawn'],
    'Under Review':['Shortlisted','Assessment','Interview','Offer','Rejected','Withdrawn'],
    Shortlisted:['Assessment','Interview','Offer','Rejected','Withdrawn'],Assessment:['Interview','Offer','Rejected','Withdrawn'],
    Interview:['Offer','Rejected','Withdrawn'],Offer:['Withdrawn'],Rejected:[],Withdrawn:[]
  };
  const seed=()=>JSON.parse(JSON.stringify(window.CoordinatorApplicationMock));
  const read=()=>{try{const saved=localStorage.getItem(KEY);if(saved)return JSON.parse(saved)}catch{}return seed()};
  const write=data=>{try{localStorage.setItem(KEY,JSON.stringify(data));return true}catch{return false}};
  const getApplicationById=id=>read().records.find(x=>x.id===String(id))||null;
  const getStudentById=id=>{const a=read().records.find(x=>x.studentId===String(id));return a?{id:a.studentId,name:a.student,studentCode:a.studentCode,email:a.email,phone:a.phone,course:a.course,year:a.year,tenth:a.tenth,twelfth:a.twelfth,graduation:a.graduation,skills:a.skills,certifications:a.certifications}:null};
  const getOpportunityById=id=>{const a=read().records.find(x=>x.opportunityId===String(id));return a?{id:a.opportunityId,company:a.company,role:a.role,jobType:a.jobType,location:a.location,deadline:a.deadline,description:a.description}:null};
  const getApplicationHistory=id=>getApplicationById(id)?.history.slice().sort((a,b)=>new Date(b.updated_at)-new Date(a.updated_at))||[];
  const listApplications=()=>read();
  const saveUpdate=(applicationId,newStatus,remarks,updatedBy)=>{
    const data=read(),app=data.records.find(x=>x.id===String(applicationId));
    if(!app)throw new Error('Application not found.');
    if(!statuses.includes(newStatus))throw new Error('Choose a valid application status.');
    if(newStatus!==app.status&&!transitions[app.status]?.includes(newStatus))throw new Error(`An application in ${app.status} cannot move to ${newStatus}.`);
    if(!String(remarks||'').trim())throw new Error(newStatus==='Rejected'?'A rejection reason is required.':'Please add review remarks.');
    const previous=app.status,updatedAt=new Date().toISOString();
    app.status=newStatus;
    app.history.unshift({history_id:`H-${Date.now()}`,application_id:app.id,updated_by:updatedBy,previous_status:previous,new_status:newStatus,remarks:String(remarks).trim(),updated_at:updatedAt});
    if(!write(data))throw new Error('Could not save the review. Check browser storage availability.');
    return app;
  };
  window.CoordinatorApplicationService={listApplications,getApplicationById,getStudentById,getOpportunityById,getApplicationHistory,updateApplicationStatus:saveUpdate,addReviewRemark:(id,remarks,by)=>{const a=getApplicationById(id);if(!a)throw new Error('Application not found.');return saveUpdate(id,a.status,remarks,by);},getAllowedStatuses:current=>[current,...(transitions[current]||[])],statuses};
})();
