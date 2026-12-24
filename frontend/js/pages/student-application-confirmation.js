 (async () => {
  if (!window.PlaceTrackAuth.read().authenticated) return;

  const profileStore = window.PlaceTrackProfile;
  const activity = profileStore.read().opportunityActivity || {};
  const opportunityId = new URLSearchParams(window.location.search).get("opportunityId") || activity.pendingOpportunityId;
  if (opportunityId && activity.pendingOpportunityId !== opportunityId) {
    profileStore.save("opportunityActivity", { pendingOpportunityId: opportunityId });
  }
  const [opportunity,student,academics,resume,applications] = opportunityId ? await Promise.all([window.PlaceTrackAPI.request(`/student/opportunities/${encodeURIComponent(opportunityId)}`).catch(()=>null),window.PlaceTrackAPI.profile(),window.PlaceTrackAPI.academics(),window.PlaceTrackAPI.request("/student/resume"),window.PlaceTrackAPI.applications()]) : [null,null,null,null,[]];
  if (!opportunity || !opportunity.eligible) {
    window.location.replace("student-opportunities.html");
    return;
  }

  const isReapplyMode = new URLSearchParams(window.location.search).get("reapply") === "1";
  const existingApp = applications.find(item => String(item.opportunity_id) === String(opportunity.id));
  const isWithdrawnExisting = Boolean(existingApp && String(existingApp.source_status || existingApp.status || "").toLowerCase() === "withdrawn");
  if (existingApp && !isWithdrawnExisting) {
    profileStore.save("opportunityActivity", { pendingOpportunityId:"" });
    window.location.replace("student-opportunities.html");
    return;
  }

  const studentName=student.full_name,studentEmail=student.email,studentPhone=student.contact_number,course=academics.details.currentCourse||student.course,academicYear=academics.details.currentYear||student.academic_year;
  const checkbox = document.querySelector("#application-confirmation-checkbox");
  const validationMessage = document.querySelector("#application-validation-message");
  const confirmButton = document.querySelector("#application-confirm");
  const isReapplying = isWithdrawnExisting || isReapplyMode;
  if (isReapplying && confirmButton) confirmButton.textContent = "Re-submit Application";

  document.querySelector("#application-company-mark").textContent = opportunity.company.slice(0,3).toUpperCase();
  document.querySelector("#application-company").textContent = opportunity.company;
  document.querySelector("#application-role").textContent = opportunity.role;
  document.querySelector("#application-type").textContent = opportunity.type;
  document.querySelector("#application-location").textContent = opportunity.location;
  document.querySelector("#application-deadline").textContent = `Apply by ${opportunity.deadline}`;
  document.querySelector("#applicant-name").textContent = studentName;
  document.querySelector("#applicant-email").textContent = studentEmail;
  document.querySelector("#applicant-phone").textContent = studentPhone;
  document.querySelector("#applicant-course").textContent = `${course} · ${academicYear} graduating batch`;
  document.querySelector("#attached-resume-name").textContent = resume?.file_name || "No resume uploaded";
  document.querySelector("#attached-resume-status").textContent = resume ? "Uploaded" : "Not attached";
  document.querySelector("#attached-resume-status").classList.toggle("is-missing", !resume);

  checkbox.addEventListener("change", () => {
    validationMessage.hidden = true;
    checkbox.removeAttribute("aria-invalid");
  });

  document.querySelector("#application-cancel").addEventListener("click", () => {
    profileStore.save("opportunityActivity", { pendingOpportunityId:"" });
    window.location.href = "student-opportunities.html";
  });

  document.querySelector("#application-confirmation-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!checkbox.checked) {
      validationMessage.textContent = "Please confirm that your information is accurate before continuing.";
      validationMessage.hidden = false;
      checkbox.setAttribute("aria-invalid", "true");
      checkbox.focus();
      return;
    }

    const currentApplications = await window.PlaceTrackAPI.applications();
    const blockingApp = currentApplications.find(item =>
      String(item.opportunity_id) === String(opportunity.id)
      && String(item.source_status || item.status || "").toLowerCase() !== "withdrawn"
    );
    if (blockingApp) {
      validationMessage.textContent = "You have already applied for this opportunity.";
      validationMessage.hidden = false;
      return;
    }

    confirmButton.disabled = true;
    confirmButton.textContent = isReapplying ? "Re-submitting…" : "Submitting…";
    try {
    const result = await window.PlaceTrackAPI.request("/student/applications", { method:"POST", body:JSON.stringify({ opportunity_id:opportunity.id }) });
    const applicationId = result.application_id;
    profileStore.save("opportunityActivity", {lastApplicationId:applicationId,pendingOpportunityId:""});
    window.location.href = "student-application-success.html";
    } catch (error) { validationMessage.textContent = error.message; validationMessage.hidden = false; confirmButton.disabled = false; confirmButton.textContent = isReapplying ? "Re-submit Application" : "Submit Application"; }
  });
})();
