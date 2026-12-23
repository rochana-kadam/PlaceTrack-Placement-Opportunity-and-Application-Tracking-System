(async()=>{
  if(!PlaceTrackAuth.read().authenticated)return;
  const last=PlaceTrackProfile.read().opportunityActivity?.lastApplicationId,applications=await PlaceTrackAPI.applications();
  const item=applications.find(a=>a.application_id===last)||applications[0];
  const success=document.querySelector("#application-success"),unavailable=document.querySelector("#application-unavailable");
  if(!item){unavailable.hidden=false;return;}
  document.querySelector("#summary-company").textContent=item.company;
  document.querySelector("#summary-title").textContent=item.job_title;
  document.querySelector("#summary-id").textContent=item.application_id;
  document.querySelector("#summary-date").textContent=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"long",year:"numeric"}).format(new Date(item.applied_at));
  document.querySelector("#success-status-badge").textContent=item.status;
  document.querySelector("#summary-status").textContent=item.status;
  success.hidden=false;
})().catch(()=>{document.querySelector("#application-unavailable").hidden=false;});
