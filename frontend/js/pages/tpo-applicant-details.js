(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const id = new URLSearchParams(window.location.search).get("id");
  const errorBox = document.querySelector("#applicant-error");
  const banner = document.querySelector("#applicant-banner");
  const grid = document.querySelector("#applicant-grid");
  const modal = document.querySelector("#detail-status-modal");
  let currentDetail = null;

  function renderDetail(detail) {
    currentDetail = detail;
    banner.hidden = false;
    grid.hidden = false;

    const initials = (detail.student_name || "ST")
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    document.querySelector("#app-initials").textContent = initials;
    document.querySelector("#app-student-name").textContent = detail.student_name;
    document.querySelector("#app-student-meta").textContent =
      `${detail.student_code} · ${detail.course} · ${detail.company_name} (${detail.job_title})`;
    document.querySelector("#app-email").textContent = detail.email;
    document.querySelector("#app-phone").textContent = detail.contact_number || "—";

    const pill = document.querySelector("#app-status-pill");
    pill.className = api.pillClass(detail.status);
    pill.textContent = detail.status;

    document.querySelector("#det-company").textContent = detail.company_name;
    document.querySelector("#det-title").textContent = detail.job_title;
    document.querySelector("#det-type").textContent = detail.job_type;
    document.querySelector("#det-location").textContent = detail.location || "—";
    document.querySelector("#det-salary").textContent = detail.salary_package || "—";
    document.querySelector("#det-applied").textContent = api.formatDate(detail.applied_at);
    document.querySelector("#det-deadline").textContent = api.formatDate(detail.deadline);
    document.querySelector("#det-resume-name").textContent = detail.resume_filename || "Resume.pdf";

    document.querySelector("#det-skills").innerHTML = (detail.skills || []).length
      ? detail.skills.map((s) => `<span class="tpo-chip">${api.escapeHtml(s)}</span>`).join("")
      : '<span style="color:#64748b;font-size:13px;">No skills listed.</span>';

    document.querySelector("#det-10th-school").textContent = detail.tenth_school || "—";
    document.querySelector("#det-10th-pct").textContent = `${detail.tenth_pct}%`;
    document.querySelector("#det-12th-school").textContent = detail.twelfth_college || "—";
    document.querySelector("#det-12th-pct").textContent = `${detail.twelfth_pct}%`;
    document.querySelector("#det-grad-school").textContent = detail.grad_college || "—";
    document.querySelector("#det-grad-pct").textContent = `${detail.grad_pct}%`;
    document.querySelector("#det-course").textContent = detail.course;
    document.querySelector("#det-semester").textContent = detail.current_semester;
    document.querySelector("#det-backlogs").textContent = detail.backlogs;

    const history = detail.history || [];
    const timelineHeading = document.querySelector("#det-history")?.closest("section")?.querySelector("h3");
    if (timelineHeading) timelineHeading.textContent = `Status History (${history.length})`;
    document.querySelector("#det-history").innerHTML = history
      .map((item, idx) => {
        const isLatest = idx === history.length - 1;
        return `
        <div class="tpo-timeline-item ${isLatest ? "is-latest" : ""}">
          <div class="tpo-timeline-head">
            <span>${api.escapeHtml(item.status)}</span>
            <small>${api.formatDate(item.created_at)}</small>
          </div>
          <p>${api.escapeHtml(item.remarks || "Status updated")}</p>
        </div>`;
      })
      .join("");
  }

  async function loadDetail() {
    if (!id) {
      errorBox.textContent = "No application ID provided.";
      errorBox.hidden = false;
      return;
    }
    try {
      const res = await api.getApplicationDetail(id);
      errorBox.hidden = true;
      renderDetail(res);
    } catch (err) {
      errorBox.textContent = err.message || "Unable to load applicant details.";
      errorBox.hidden = false;
    }
  }

  async function openResume(download) {
    try {
      const blob = await api.fetchResumeBlob(id, download);
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.download = currentDetail?.resume_filename || "Resume.pdf";
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        api.showToast("Downloading resume PDF...");
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch {
      api.showToast("Unable to open resume PDF.", "error");
    }
  }

  document.querySelector("#view-resume-btn")?.addEventListener("click", () => openResume(false));
  document.querySelector("#download-resume-btn")?.addEventListener("click", () => openResume(true));

  document.querySelector("#open-detail-status-modal")?.addEventListener("click", () => {
    if (currentDetail) {
      document.querySelector("#detail-new-status").value =
        currentDetail.status === "Shortlisted" ? "Interview" : currentDetail.status;
    }
    document.querySelector("#detail-remarks").value = "";
    modal.hidden = false;
  });

  document.querySelector("#close-detail-status")?.addEventListener("click", () => (modal.hidden = true));
  document.querySelector("#cancel-detail-status")?.addEventListener("click", () => (modal.hidden = true));

  document.querySelector("#detail-status-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = document.querySelector("#detail-new-status").value;
    const remarks = document.querySelector("#detail-remarks").value.trim();
    try {
      const updated = await api.updateApplicationStatus(id, { status, remarks });
      modal.hidden = true;
      renderDetail(updated);
      api.showToast(`Status updated to ${status}.`);
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#print-applicant-btn")?.addEventListener("click", () => window.print());

  loadDetail();
})();
