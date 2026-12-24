(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const BAR_COLORS = {
    Applied: "#315e91",
    Shortlisted: "#63a28a",
    Interview: "#c8a94d",
    Selected: "#28795f",
    Rejected: "#c46c80",
  };

  function formatDateShort(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function pillClass(status) {
    const key = String(status || "").toLowerCase().replace(/\s+/g, "-");
    return `tpo-pill tpo-pill--${key}`;
  }

  function renderStageChart(stages) {
    const chartRoot = document.querySelector("#stage-chart");
    const hoverChip = document.querySelector("#stage-hover-chip");
    if (!chartRoot) return;

    const rawMax = Math.max(4, ...stages.map((s) => s.count || 0));
    const yMax = Math.ceil(rawMax / 4) * 4;

    chartRoot.innerHTML = `
      <div class="tpo-bars-area">
        ${stages
          .map((item) => {
            const h = Math.max(item.count > 0 ? 12 : 4, Math.round((item.count / yMax) * 124));
            const color = BAR_COLORS[item.stage] || "#315e91";
            return `
              <button class="tpo-bar-col" type="button" data-stage="${api.escapeHtml(item.stage)}" data-count="${item.count}">
                <span class="tpo-bar-count">${item.count}</span>
                <span class="tpo-bar-fill" style="height:${h}px;background:${color};"></span>
              </button>`;
          })
          .join("")}
      </div>
      <div class="tpo-bars-labels">
        ${stages.map((s) => `<span>${api.escapeHtml(s.stage)}</span>`).join("")}
      </div>`;

    chartRoot.querySelectorAll("[data-stage]").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        if (!hoverChip) return;
        hoverChip.textContent = `${btn.dataset.stage}: ${btn.dataset.count}`;
        hoverChip.hidden = false;
      });
      btn.addEventListener("mouseleave", () => {
        if (hoverChip) hoverChip.hidden = true;
      });
      btn.addEventListener("click", () => {
        window.location.href = `tpo-applications.html?status=${encodeURIComponent(btn.dataset.stage)}`;
      });
    });
  }

  function renderUpcoming(activities) {
    const list = document.querySelector("#upcoming-activities");
    if (!list) return;
    if (!activities.length) {
      list.innerHTML = '<p style="padding:24px 0;text-align:center;color:#64748b;font-size:13px;">No upcoming drives scheduled.</p>';
      return;
    }
    list.innerHTML = activities
      .slice(0, 4)
      .map((act) => {
        const dt = new Date(`${act.drive_date}T00:00:00`);
        const month = dt.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
        const day = dt.getDate();
        return `
          <div class="tpo-activity-row">
            <div class="tpo-date-box"><small>${month}</small><strong>${day}</strong></div>
            <div class="tpo-activity-copy">
              <strong>${api.escapeHtml(act.title)}</strong>
              <span>${api.escapeHtml(act.time_label)} · ${api.escapeHtml(act.location)}</span>
            </div>
          </div>`;
      })
      .join("");
  }

  function renderApplications(apps) {
    const tbody = document.querySelector("#recent-applications-body");
    if (!tbody) return;
    if (!apps.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:28px;">No student applications submitted yet.</td></tr>';
      return;
    }
    tbody.innerHTML = apps
      .map(
        (app) => `
        <tr>
          <td><strong>${api.escapeHtml(app.student_name)}</strong></td>
          <td>${api.escapeHtml(app.company_name)}</td>
          <td>${api.escapeHtml(app.job_title)}</td>
          <td style="color:#64748b;">${formatDateShort(app.applied_at)}</td>
          <td><span class="${pillClass(app.status)}">${api.escapeHtml(app.status)}</span></td>
          <td><a class="tpo-link" href="tpo-applicant-details.html?id=${app.id}">View Details</a></td>
        </tr>`
      )
      .join("");
  }

  async function loadDashboard() {
    const errBox = document.querySelector("#dashboard-error");
    try {
      const data = await api.getDashboard();
      if (errBox) errBox.hidden = true;
      const welcome = document.querySelector("#tpo-welcome-heading");
      if (welcome) welcome.textContent = `Welcome back, ${data.tpo_first_name || "Officer"}!`;

      document.querySelector("#kpi-students").textContent = (data.kpis?.total_students ?? 0).toLocaleString();
      document.querySelector("#kpi-opportunities").textContent = (data.kpis?.active_opportunities ?? 0).toLocaleString();
      document.querySelector("#kpi-applications").textContent = (data.kpis?.total_applications ?? 0).toLocaleString();
      document.querySelector("#kpi-placed").textContent = (data.kpis?.students_placed ?? 0).toLocaleString();

      renderStageChart(data.stage_overview || []);
      renderUpcoming(data.upcoming_activities || []);
      renderApplications(data.recent_applications || []);
    } catch (err) {
      if (errBox) {
        errBox.textContent = err.message || "Unable to connect to PlaceTrack backend.";
        errBox.hidden = false;
      }
    }
  }

  document.querySelectorAll("[data-nav]").forEach((card) => {
    card.addEventListener("click", () => {
      window.location.href = card.dataset.nav;
    });
  });

  // Schedule Drive Modal controls
  const driveModal = document.querySelector("#drive-modal");
  const driveForm = document.querySelector("#schedule-drive-form");
  const driveErr = document.querySelector("#drive-form-error");

  function closeModal() {
    if (driveModal) driveModal.hidden = true;
    if (driveErr) driveErr.hidden = true;
  }

  document.querySelector("#open-drive-modal")?.addEventListener("click", () => {
    if (driveModal) driveModal.hidden = false;
  });
  document.querySelector("#close-drive-modal")?.addEventListener("click", closeModal);
  document.querySelector("#cancel-drive-modal")?.addEventListener("click", closeModal);

  driveForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (driveErr) driveErr.hidden = true;

    const payload = {
      company_name: document.querySelector("#drive-company").value.trim(),
      title: document.querySelector("#drive-title").value.trim(),
      drive_date: document.querySelector("#drive-date").value,
      time_label: document.querySelector("#drive-time").value.trim(),
      location: document.querySelector("#drive-location").value.trim(),
      activity_type: document.querySelector("#drive-type").value,
    };

    if (!payload.company_name || !payload.title || !payload.drive_date) {
      if (driveErr) {
        driveErr.textContent = "Company, drive title, and date are required.";
        driveErr.hidden = false;
      }
      return;
    }

    const saveBtn = document.querySelector("#save-drive-btn");
    saveBtn.disabled = true;
    try {
      await api.createDrive(payload);
      driveForm.reset();
      closeModal();
      api.showToast("Campus drive scheduled successfully.");
      await loadDashboard();
    } catch (err) {
      if (driveErr) {
        driveErr.textContent = err.message || "Unable to schedule drive.";
        driveErr.hidden = false;
      }
    } finally {
      saveBtn.disabled = false;
    }
  });

  document.querySelector("#refresh-dashboard-btn")?.addEventListener("click", async () => {
    await loadDashboard();
    api.showToast("Dashboard metrics refreshed.");
  });

  loadDashboard();
})();
