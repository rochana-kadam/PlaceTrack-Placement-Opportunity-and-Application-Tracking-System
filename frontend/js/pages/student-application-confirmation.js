(() => {
  if (!window.PlaceTrackAuth.read().authenticated) return;

  const profileStore = window.PlaceTrackProfile;
  const profile = profileStore.read();
  const activity = profile.opportunityActivity || {};
  const opportunity = window.PlaceTrackOpportunitiesSample.find((item) => item.id === activity.pendingOpportunityId);
  if (!opportunity || opportunity.status !== "Open") {
    window.location.replace("student-opportunities.html");
    return;
  }

  const appliedIds = activity.appliedOpportunityIds || [];
  if (appliedIds.includes(opportunity.id)) {
    profileStore.save("opportunityActivity", { pendingOpportunityId:"" });
    window.location.replace("student-opportunities.html");
    return;
  }

  const registration = window.PlaceTrackRegistration.read();
  const personal = profile.personalDetails || {};
  const registered = registration.personalDetails || {};
  const education = profile.educationalDetails || {};
  const studentName = personal.fullName || registered.fullName || "Aarav Sharma";
  const studentEmail = personal.email || registered.collegeEmail || "aarav.sharma@college.edu";
  const studentPhone = personal.phone || registered.contactNumber || "+91 98765 43210";
  const course = education.currentCourse || education.graduationCourse || "MCA";
  const academicYear = education.currentYear || education.graduationYear || "2026";
  const resume = profile.resume || {};
  const checkbox = document.querySelector("#application-confirmation-checkbox");
  const validationMessage = document.querySelector("#application-validation-message");
  const confirmButton = document.querySelector("#application-confirm");

  document.querySelector("#application-company-mark").textContent = opportunity.monogram;
  document.querySelector("#application-company").textContent = opportunity.company;
  document.querySelector("#application-role").textContent = opportunity.role;
  document.querySelector("#application-type").textContent = opportunity.type;
  document.querySelector("#application-location").textContent = opportunity.location;
  document.querySelector("#application-deadline").textContent = `Apply by ${opportunity.deadline}`;
  document.querySelector("#applicant-name").textContent = studentName;
  document.querySelector("#applicant-email").textContent = studentEmail;
  document.querySelector("#applicant-phone").textContent = studentPhone;
  document.querySelector("#applicant-course").textContent = `${course} · ${academicYear} graduating batch`;
  document.querySelector("#attached-resume-name").textContent = resume.fileName || "No resume uploaded";
  document.querySelector("#attached-resume-status").textContent = resume.fileName ? "Uploaded" : "Not attached";
  document.querySelector("#attached-resume-status").classList.toggle("is-missing", !resume.fileName);

  checkbox.addEventListener("change", () => {
    validationMessage.hidden = true;
    checkbox.removeAttribute("aria-invalid");
  });

  document.querySelector("#application-cancel").addEventListener("click", () => {
    profileStore.save("opportunityActivity", { pendingOpportunityId:"" });
    window.location.href = "student-opportunities.html";
  });

  document.querySelector("#application-confirmation-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!checkbox.checked) {
      validationMessage.textContent = "Please confirm that your information is accurate before continuing.";
      validationMessage.hidden = false;
      checkbox.setAttribute("aria-invalid", "true");
      checkbox.focus();
      return;
    }

    const currentActivity = profileStore.read().opportunityActivity || {};
    const existingApplications = currentActivity.appliedOpportunityIds || [];
    if (existingApplications.includes(opportunity.id)) {
      validationMessage.textContent = "You have already applied for this opportunity.";
      validationMessage.hidden = false;
      return;
    }

    confirmButton.disabled = true;
    confirmButton.textContent = "Submitting…";
    const existingRecords = Array.isArray(currentActivity.applicationRecords) ? currentActivity.applicationRecords : [];
    let applicationId;
    do {
      const randomPart = globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()
        : Math.random().toString(36).slice(2, 10).toUpperCase();
      applicationId = `APP-${Date.now().toString(36).toUpperCase()}-${randomPart}`;
    } while (existingRecords.some((record) => record.applicationId === applicationId));
    const submittedAt = new Date().toISOString();
    const applicationRecord = {
      applicationId,
      opportunityId: opportunity.id,
      companyName: opportunity.company,
      jobTitle: opportunity.role,
      submissionDate: submittedAt,
      applicationStatus: "Applied",
    };
    profileStore.save("opportunityActivity", {
      appliedOpportunityIds: [...existingApplications, opportunity.id],
      applicationRecords: [...existingRecords, applicationRecord],
      lastApplicationId: applicationId,
      pendingOpportunityId: "",
    });
    window.location.href = "student-application-success.html";
  });
})();
