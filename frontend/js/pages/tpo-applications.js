(() => {
  const api = window.PlaceTrackTpoApi;
  const shell = window.PlaceTrackTpoShell;
  if (!api || !shell) return;

  const qs = new URLSearchParams(window.location.search);
  const state = {
    search: "",
    opportunity_id: qs.get("opportunity_id") || "",
    status: qs.get("status") || "All",
    course: "All",
    sort_by: "newest",
    page: 1,
    page_size: 5,
    openMenuId: null,
    targetApp: null,
    selectedIds: new Set(),
  };

  const searchInput = document.querySelector("#app-search");
  const oppSelect = document.querySelector("#app-opp-filter");
  const statusSelect = document.querySelector("#app-status-filter");
  const courseSelect = document.querySelector("#app-course-filter");
  const sortSelect = document.querySelector("#app-sort");
  const resetRow = document.querySelector("#apps-reset-row");
  const errorBox = document.querySelector("#apps-error");
  const statusModal = document.querySelector("#app-status-modal");

  if (statusSelect) statusSelect.value = state.status;

  function updateResetVisibility() {
    const filtered =
      Boolean(state.search) ||
      Boolean(state.opportunity_id) ||
      state.status !== "All" ||
      state.course !== "All";
    if (resetRow) resetRow.hidden = !filtered;
  }

  async function fetchApplications() {
    updateResetVisibility();
    try {
      const res = await api.listApplications({
        search: state.search,
        opportunity_id: state.opportunity_id || undefined,
        status: state.status,
        course: state.course,
        sort_by: state.sort_by,
        page: state.page,
        page_size: state.page_size,
      });
      if (errorBox) errorBox.hidden = true;
      const stats = res.stats || {};
      document.querySelector("#kpi-app-total").textContent = (stats.total ?? 0).toLocaleString();
      document.querySelector("#kpi-app-applied").textContent = (stats.applied ?? 0).toLocaleString();
      document.querySelector("#kpi-app-shortlisted").textContent = (stats.shortlisted ?? 0).toLocaleString();
      document.querySelector("#kpi-app-selected").textContent = (stats.selected ?? 0).toLocaleString();
      document.querySelector("#apps-total-label").textContent = `${res.total ?? 0} applications`;
      renderTable(res.items || []);
      shell.renderPagination(
        document.querySelector("#apps-pagination"),
        {
          total: res.total || 0,
          page: res.page || state.page,
          page_size: res.page_size || state.page_size,
          total_pages: res.total_pages || 1,
          label: "applications",
        },
        (next) => {
          state.page = next;
          fetchApplications();
        },
        (size) => {
          state.page_size = size;
          state.page = 1;
          fetchApplications();
        }
      );
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Failed to load applications.";
        errorBox.hidden = false;
      }
    }
  }

  function renderTable(items) {
    const tbody = document.querySelector("#apps-tbody");
    if (!tbody) return;
    if (!items.length) {
      tbody.innerHTML =
        '<tr><td colspan="8" class="tpo-empty-box">No applications match the selected filters.</td></tr>';
      return;
    }

    tbody.innerHTML = items
      .map(
        (app) => `
      <tr class="${state.selectedIds.has(app.id) ? "is-selected" : ""}">
        <td><input class="tpo-app-chk" type="checkbox" data-app-select="${app.id}" ${state.selectedIds.has(app.id) ? "checked" : ""} aria-label="Select application ${api.escapeHtml(app.student_name)}" /></td>
        <td>
          <a class="tpo-link" href="tpo-applicant-details.html?id=${app.id}">
            ${api.escapeHtml(app.student_name)}
          </a>
        </td>
        <td style="color:#64748b;">${api.escapeHtml(app.course)}</td>
        <td>${api.escapeHtml(app.company_name)}</td>
        <td>${api.escapeHtml(app.job_title)}</td>
        <td style="color:#64748b;">${api.formatDate(app.applied_at)}</td>
        <td><span class="${api.pillClass(app.status)}">${api.escapeHtml(app.status)}</span></td>
        <td>
          <div class="tpo-menu-wrap">
            <button class="tpo-dots-btn" type="button" data-app-menu="${app.id}">⋯</button>
            <div class="tpo-dropdown-menu" id="app-menu-${app.id}" ${state.openMenuId === app.id ? "" : "hidden"}>
              <button type="button" data-app-act="details" data-id="${app.id}">View Applicant Details</button>
              <button type="button" data-app-act="resume" data-id="${app.id}">Open Resume PDF</button>
              <button type="button" data-app-act="status" data-id="${app.id}" data-name="${api.escapeHtml(app.student_name)}" data-meta="${api.escapeHtml(`${app.company_name} — ${app.job_title}`)}" data-current="${api.escapeHtml(app.status)}">
                Update Status
              </button>
            </div>
          </div>
        </td>
      </tr>`
      )
      .join("");
  }

  document.querySelectorAll("[data-app-status]").forEach((card) => {
    card.addEventListener("click", () => {
      state.status = card.dataset.appStatus;
      state.page = 1;
      if (statusSelect) statusSelect.value = state.status;
      fetchApplications();
    });
  });

  searchInput?.addEventListener("input", () => {
    state.search = searchInput.value;
    state.page = 1;
    fetchApplications();
  });
  oppSelect?.addEventListener("change", () => {
    state.opportunity_id = oppSelect.value;
    state.page = 1;
    fetchApplications();
  });
  statusSelect?.addEventListener("change", () => {
    state.status = statusSelect.value;
    state.page = 1;
    fetchApplications();
  });
  courseSelect?.addEventListener("change", () => {
    state.course = courseSelect.value;
    state.page = 1;
    fetchApplications();
  });
  sortSelect?.addEventListener("change", () => {
    state.sort_by = sortSelect.value;
    state.page = 1;
    fetchApplications();
  });

  document.querySelector("#apps-reset-btn")?.addEventListener("click", () => {
    state.search = "";
    state.opportunity_id = "";
    state.status = "All";
    state.course = "All";
    state.sort_by = "newest";
    state.page = 1;
    if (searchInput) searchInput.value = "";
    if (oppSelect) oppSelect.value = "";
    if (statusSelect) statusSelect.value = "All";
    if (courseSelect) courseSelect.value = "All";
    if (sortSelect) sortSelect.value = "newest";
    fetchApplications();
  });

  document.addEventListener("click", async (event) => {
    const menuBtn = event.target.closest("[data-app-menu]");
    if (menuBtn) {
      const id = Number(menuBtn.dataset.appMenu);
      state.openMenuId = state.openMenuId === id ? null : id;
      document.querySelectorAll(".tpo-dropdown-menu").forEach((m) => {
        m.hidden = m.id !== `app-menu-${id}` || state.openMenuId === null;
      });
      return;
    }

    const actBtn = event.target.closest("[data-app-act]");
    if (actBtn) {
      const { appAct, id, name, meta, current } = actBtn.dataset;
      state.openMenuId = null;
      document.querySelectorAll(".tpo-dropdown-menu").forEach((m) => (m.hidden = true));

      if (appAct === "details") {
        window.location.href = `tpo-applicant-details.html?id=${id}`;
      } else if (appAct === "resume") {
        try {
          const blob = await api.fetchResumeBlob(id, false);
          window.open(URL.createObjectURL(blob), "_blank", "noopener,noreferrer");
        } catch (err) {
          api.showToast(err.message || "Unable to open resume PDF.", "error");
        }
      } else if (appAct === "status") {
        state.targetApp = { id, name };
        document.querySelector("#app-status-target-copy").textContent = `${name} — ${meta}`;
        document.querySelector("#app-new-status").value =
          current === "Applied" ? "Under Review" : current;
        document.querySelector("#app-status-remarks").value = "";
        statusModal.hidden = false;
      }
      return;
    }

    if (!event.target.closest(".tpo-menu-wrap") && state.openMenuId !== null) {
      state.openMenuId = null;
      document.querySelectorAll(".tpo-dropdown-menu").forEach((m) => (m.hidden = true));
    }
  });

  document.querySelector("#close-app-status")?.addEventListener("click", () => (statusModal.hidden = true));
  document.querySelector("#cancel-app-status")?.addEventListener("click", () => (statusModal.hidden = true));

  document.querySelector("#app-status-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.targetApp) return;
    const status = document.querySelector("#app-new-status").value;
    const remarks = document.querySelector("#app-status-remarks").value.trim();
    try {
      await api.updateApplicationStatus(state.targetApp.id, { status, remarks });
      statusModal.hidden = true;
      api.showToast(`${state.targetApp.name}'s status updated to ${status}.`);
      fetchApplications();
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  api.listOpportunities({ page_size: 100 })
    .then((res) => {
      if (!oppSelect) return;
      const opts = (res.items || [])
        .map(
          (o) =>
            `<option value="${o.id}">${api.escapeHtml(o.company_name)} — ${api.escapeHtml(o.title)}</option>`
        )
        .join("");
      oppSelect.insertAdjacentHTML("beforeend", opts);
      if (state.opportunity_id) oppSelect.value = state.opportunity_id;
    })
    .catch(() => {});

  api.listStudents({ page_size: 1 })
    .then((res) => {
      if (!courseSelect || !Array.isArray(res.courses) || !res.courses.length) return;
      const current = state.course;
      courseSelect.innerHTML = [
        '<option value="All">All Courses</option>',
        ...res.courses.map((c) => `<option value="${api.escapeHtml(c)}">${api.escapeHtml(c)}</option>`),
      ].join("");
      courseSelect.value = res.courses.includes(current) ? current : "All";
    })
    .catch(() => {});

  api.getSettings()
    .then((settings) => {
      const prefs = settings?.admin_preferences || {};
      if (prefs.records_per_page) state.page_size = Number(prefs.records_per_page);
      if (!qs.get("status") && prefs.default_application_view) {
        if (prefs.default_application_view === "Shortlisted Only") state.status = "Shortlisted";
        else if (prefs.default_application_view === "Pending Review") state.status = "Pending Review";
        if (statusSelect) statusSelect.value = state.status;
      }
    })
    .catch(() => {})
    .finally(() => fetchApplications());

  function refreshBulkBar() {
    const bulkBar = document.querySelector("#apps-bulk-bar");
    const countEl = document.querySelector("#apps-bulk-count");
    const count = state.selectedIds.size;
    if (bulkBar) bulkBar.hidden = count === 0;
    if (countEl) countEl.textContent = `${count} application(s) selected`;
  }

  document.querySelector("#apps-select-all")?.addEventListener("change", (event) => {
    const checked = event.target.checked;
    document.querySelectorAll("[data-app-select]").forEach((chk) => {
      chk.checked = checked;
      chk.closest("tr")?.classList.toggle("is-selected", checked);
      const id = Number(chk.dataset.appSelect);
      if (checked) state.selectedIds.add(id);
      else state.selectedIds.delete(id);
    });
    refreshBulkBar();
  });

  document.addEventListener("change", (event) => {
    const chk = event.target.closest("[data-app-select]");
    if (!chk) return;
    chk.closest("tr")?.classList.toggle("is-selected", chk.checked);
    const id = Number(chk.dataset.appSelect);
    if (chk.checked) state.selectedIds.add(id);
    else state.selectedIds.delete(id);
    refreshBulkBar();
  });

  document.querySelector("#apps-bulk-clear-btn")?.addEventListener("click", () => {
    state.selectedIds.clear();
    const selAll = document.querySelector("#apps-select-all");
    if (selAll) selAll.checked = false;
    document.querySelectorAll("[data-app-select]").forEach((c) => {
      c.checked = false;
      c.closest("tr")?.classList.remove("is-selected");
    });
    refreshBulkBar();
  });

  document.querySelector("#apps-bulk-apply-btn")?.addEventListener("click", async () => {
    const ids = Array.from(state.selectedIds);
    if (!ids.length) return;
    const targetStatus = document.querySelector("#apps-bulk-status")?.value || "Under Review";
    try {
      const res = await api.bulkUpdateApplicationStatus({
        application_ids: ids,
        status: targetStatus,
      });
      state.selectedIds.clear();
      refreshBulkBar();
      api.showToast(`Updated ${res.updated_count} application(s) to ${targetStatus}.`);
      fetchApplications();
    } catch (err) {
      api.showToast(err.message || "Bulk update failed.", "error");
    }
  });

  document.querySelector("#export-apps-csv-btn")?.addEventListener("click", async () => {
    try {
      const blob = await api.exportApplicationsCsv({
        search: state.search,
        opportunity_id: state.opportunity_id || undefined,
        status: state.status,
        course: state.course,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tpo_applications_export.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      api.showToast("Exported applications CSV.");
    } catch (err) {
      api.showToast(err.message || "Export failed.", "error");
    }
  });
})();
