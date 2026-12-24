(() => {
  const root = document.querySelector('.tpo-app[data-page="applicant-details"]');
  const api = window.CoordinatorAPI;
  if (!root || !api) return;

  const content = document.querySelector("#content");
  const id = new URLSearchParams(window.location.search).get("id");
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  const badgeClass = (s) =>
    s === "Applied"
      ? "applied"
      : s === "Under Review"
        ? "review"
        : ["Shortlisted", "Offer", "Selected", "Offer Accepted"].includes(s)
          ? "shortlisted"
          : ["Rejected", "Offer Declined"].includes(s)
            ? "rejected"
            : s === "Withdrawn"
              ? "withdrawn"
              : "interview";
  const dateLabel = (value) =>
    value
      ? new Date(value).toLocaleString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";
  const shortDate = (value) =>
    value
      ? new Date(String(value).includes("T") ? value : `${value}T00:00:00`).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "—";

  function renderDetail(app, feedbackMessage = "") {
    const history = (app.history || []).slice().reverse();
    const allowed = app.allowed_statuses || [app.status];
    const statusOptions = allowed
      .map((s) => `<option value="${esc(s)}" ${s === app.status ? "selected" : ""}>${esc(s)}</option>`)
      .join("");

    content.innerHTML = `
      <a class="review-back" href="coordinator-applications.html">‹ Back to Applications</a>
      <div class="review-page-heading">
        <h2>Student Application Details</h2>
        <p>Review the application and record a placement decision.</p>
      </div>
      <div class="review-layout">
        <div class="review-main">
          <section class="review-card review-student">
            <header>
              <h3>Student Overview</h3>
              <span class="review-status ${badgeClass(app.status)}">${esc(app.status)}</span>
            </header>
            <div class="review-student-body">
              <img src="../assets/images/student-avatar-profile.png" alt="" class="review-photo">
              <div class="review-student-name">
                <h4>${esc(app.student_name)}</h4>
                <p>${esc(app.student_code)}</p>
              </div>
              <dl class="review-info">
                <div><dt>College email</dt><dd>${esc(app.email)}</dd></div>
                <div><dt>Contact number</dt><dd>${esc(app.contact_number || "—")}</dd></div>
                <div><dt>Course / Department</dt><dd>${esc(app.course)}</dd></div>
                <div><dt>Academic year</dt><dd>${esc(app.academic_year)}</dd></div>
              </dl>
            </div>
          </section>

          <section class="review-card">
            <header><h3>Opportunity Information</h3></header>
            <div class="review-details-grid">
              <div><small>Company</small><b>${esc(app.company)}</b></div>
              <div><small>Job role</small><b>${esc(app.role)}</b></div>
              <div><small>Job type</small><b>${esc(app.job_type)}</b></div>
              <div><small>Location</small><b>${esc(app.location || "—")}</b></div>
              <div><small>Applied date</small><b>${shortDate(app.applied_at)}</b></div>
              <div><small>Application deadline</small><b>${shortDate(app.deadline)}</b></div>
              <p class="review-description">${esc(app.description)}</p>
            </div>
          </section>

          <section class="review-card">
            <header><h3>Academic Information</h3></header>
            <div class="review-metrics">
              <div><small>10th percentage</small><b>${app.tenth_pct}%</b></div>
              <div><small>12th percentage</small><b>${app.twelfth_pct}%</b></div>
              <div><small>Graduation</small><b>${app.grad_pct}%</b></div>
              <div><small>Backlogs</small><b>${app.backlogs}</b></div>
            </div>
          </section>

          <section class="review-card">
            <header><h3>Skills and Certifications</h3></header>
            <h4 class="review-subheading">Skills</h4>
            <div class="review-tags">
              ${(app.skills || []).length ? app.skills.map((x) => `<span>${esc(x)}</span>`).join("") : '<p class="review-muted">No skills listed.</p>'}
            </div>
            <h4 class="review-subheading">Certifications</h4>
            ${
              (app.certifications || []).length
                ? `<ul class="review-cert-list">${app.certifications
                    .map((x) => `<li><b>${esc(x.name)}</b><span>${esc(x.issuer)}</span></li>`)
                    .join("")}</ul>`
                : '<p class="review-muted">No certifications listed.</p>'
            }
          </section>

          <section class="review-card">
            <header><h3>Resume</h3></header>
            <div class="review-resume">
              <span>${esc(app.resume_filename)}</span>
              <button type="button" class="review-save" id="coord-view-resume">View Resume</button>
              <button type="button" class="review-reject" style="background:#f8fafc;color:#172d4b;border-color:#cbd5e1;" id="coord-dl-resume">Download Resume</button>
            </div>
          </section>

          <section class="review-card review-form-card">
            <header><h3>Review Application</h3></header>
            <form id="review-form" novalidate>
              <label class="review-field">Application status
                <select name="status" required>${statusOptions}</select>
              </label>
              <label class="review-field">Review remarks
                <textarea name="remarks" rows="4" required minlength="3" placeholder="Add your review remarks..."></textarea>
                <small class="review-validation" data-error="remarks"></small>
              </label>
              <div class="review-form-actions">
                <button class="review-save" type="submit">Save Review</button>
                <button class="review-reject" type="button" id="reject-app" ${allowed.includes("Rejected") ? "" : "disabled"}>Reject Application</button>
              </div>
              <p class="review-feedback ${feedbackMessage ? "is-success" : ""}" id="review-feedback" role="status" aria-live="polite">${esc(feedbackMessage)}</p>
            </form>
          </section>
        </div>

        <section class="review-card review-history">
          <header><h3>Application Status History</h3></header>
          ${
            history.length
              ? `<ol>${history
                  .map(
                    (h) => `
                  <li>
                    <span class="review-history-dot ${badgeClass(h.new_status)}"></span>
                    <div>
                      <div class="review-history-title">
                        <b>${esc(h.previous_status || "New application")}</b>
                        <span aria-hidden="true">→</span>
                        <b class="review-status ${badgeClass(h.new_status)}">${esc(h.new_status)}</b>
                      </div>
                      <p>${esc(h.remarks || "Application submitted")}</p>
                      <small>${esc(h.updated_by)} · ${dateLabel(h.updated_at)}</small>
                    </div>
                  </li>`
                  )
                  .join("")}</ol>`
              : '<p class="review-muted">No status changes have been recorded.</p>'
          }
        </section>
      </div>`;

    document.querySelector("#coord-view-resume")?.addEventListener("click", async () => {
      try {
        const blob = await api.resumeBlob(app.id, false);
        window.open(URL.createObjectURL(blob), "_blank", "noopener,noreferrer");
      } catch (err) {
        const fb = document.querySelector("#review-feedback");
        if (fb) { fb.className = "review-feedback is-error"; fb.textContent = err.message || "Unable to open resume PDF."; }
      }
    });

    document.querySelector("#coord-dl-resume")?.addEventListener("click", async () => {
      try {
        const blob = await api.resumeBlob(app.id, true);
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = app.resume_filename || "Resume.pdf";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (err) {
        const fb = document.querySelector("#review-feedback");
        if (fb) { fb.className = "review-feedback is-error"; fb.textContent = err.message || "Unable to download resume PDF."; }
      }
    });

    const form = document.querySelector("#review-form");
    const feedback = document.querySelector("#review-feedback");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const status = form.elements.status.value;
      const remarks = form.elements.remarks.value.trim();
      if (remarks.length < 3) {
        form.querySelector('[data-error="remarks"]').textContent =
          "Please enter at least 3 characters of review remarks.";
        form.elements.remarks.focus();
        return;
      }
      form.querySelector('[data-error="remarks"]').textContent = "";
      try {
        const updated = await api.reviewApplication(app.id, { status, remarks });
        renderDetail(updated, "Review saved successfully.");
      } catch (err) {
        feedback.className = "review-feedback is-error";
        feedback.textContent = err.message;
      }
    });

    document.querySelector("#reject-app")?.addEventListener("click", () => {
      const reason = form.elements.remarks.value.trim();
      if (reason.length < 3) {
        form.querySelector('[data-error="remarks"]').textContent =
          "Enter a rejection reason before rejecting this application.";
        form.elements.remarks.focus();
        return;
      }
      form.querySelector('[data-error="remarks"]').textContent = "";
      const dialog = document.querySelector("#coord-reject-dialog");
      const applicantEl = document.querySelector("#coord-reject-applicant");
      const reasonEl = document.querySelector("#coord-reject-reason");
      const errEl = document.querySelector("#coord-reject-error");
      const cancelBtn = document.querySelector("#coord-reject-cancel");
      const confirmBtn = document.querySelector("#coord-reject-confirm");
      if (!dialog) return;

      applicantEl.textContent = `${app.student_name} (${app.role} at ${app.company})`;
      reasonEl.textContent = reason;
      errEl.textContent = "";
      errEl.hidden = true;
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Confirm Rejection";
      dialog.showModal();

      const closeDialog = () => dialog.close();
      cancelBtn.onclick = closeDialog;
      dialog.onclick = (event) => {
        if (event.target === dialog) closeDialog();
      };
      confirmBtn.onclick = async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Rejecting…";
        errEl.hidden = true;
        try {
          const updated = await api.reviewApplication(app.id, { status: "Rejected", remarks: reason });
          dialog.close();
          renderDetail(updated, "Application rejected and review history saved.");
        } catch (err) {
          errEl.textContent = err.message || "Unable to reject this application.";
          errEl.hidden = false;
          confirmBtn.disabled = false;
          confirmBtn.textContent = "Confirm Rejection";
        }
      };
    });
  }

  if (!id) {
    content.innerHTML =
      '<section class="review-error"><h2>Application not found</h2><p>No application ID was provided.</p><a href="coordinator-applications.html">Back to Applications</a></section>';
    return;
  }

  content.innerHTML = '<p style="padding:24px;color:#64748b;">Loading applicant details...</p>';
  api.applicationDetail(id)
    .then((app) => renderDetail(app))
    .catch((err) => {
      content.innerHTML = `<section class="review-error"><h2>Application not available</h2><p>${esc(
        err.message
      )}</p><a href="coordinator-applications.html">Back to Applications</a></section>`;
    });
})();
