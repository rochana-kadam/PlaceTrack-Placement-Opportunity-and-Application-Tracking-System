(() => {
  const api = window.PlaceTrackTpoApi;
  const shell = window.PlaceTrackTpoShell;
  if (!api || !shell) return;

  const qs = new URLSearchParams(window.location.search);
  const state = {
    search: qs.get("search") || "",
    course: "All",
    academic_year: "All Years",
    placement_status: qs.get("placement_status") || "All",
    eligibility: "All",
    sort_by: "recent",
    page: 1,
    page_size: 5,
    items: [],
    editingId: null,
  };

  const searchInput = document.querySelector("#stu-search");
  const sortSelect = document.querySelector("#stu-sort");
  const courseSelect = document.querySelector("#stu-course");
  const yearSelect = document.querySelector("#stu-year");
  const placementSelect = document.querySelector("#stu-placement");
  const eligibilitySelect = document.querySelector("#stu-eligibility");
  const errorBox = document.querySelector("#students-error");
  const profileModal = document.querySelector("#stu-profile-modal");
  const formModal = document.querySelector("#stu-form-modal");

  if (searchInput) searchInput.value = state.search;
  if (placementSelect) placementSelect.value = state.placement_status;

  function syncSelectOptions(selectEl, allValue, values, currentVal) {
    if (!selectEl || !Array.isArray(values) || !values.length) return;
    const opts = allValue ? [allValue, ...values] : values;
    const unique = Array.from(new Set(opts));
    selectEl.innerHTML = unique
      .map((val) => `<option value="${api.escapeHtml(val)}">${api.escapeHtml(val)}</option>`)
      .join("");
    selectEl.value = unique.includes(currentVal) ? currentVal : unique[0];
  }

  async function fetchStudents() {
    try {
      const res = await api.listStudents({
        search: state.search,
        course: state.course,
        academic_year: state.academic_year,
        placement_status: state.placement_status,
        eligibility: state.eligibility,
        sort_by: state.sort_by,
        page: state.page,
        page_size: state.page_size,
      });
      if (errorBox) errorBox.hidden = true;
      syncSelectOptions(courseSelect, "All", res.courses, state.course);
      syncSelectOptions(yearSelect, "All Years", res.academic_years, state.academic_year);
      syncSelectOptions(document.querySelector("#sf-course"), null, res.courses, document.querySelector("#sf-course")?.value || "MCA");
      syncSelectOptions(document.querySelector("#sf-year"), null, res.academic_years, document.querySelector("#sf-year")?.value || "2026–2027");
      state.items = res.items || [];
      const stats = res.stats || {};
      document.querySelector("#kpi-stu-total").textContent = (stats.total ?? 0).toLocaleString();
      document.querySelector("#kpi-stu-eligible").textContent = (stats.eligible ?? 0).toLocaleString();
      document.querySelector("#kpi-stu-placed").textContent = (stats.placed ?? 0).toLocaleString();
      document.querySelector("#kpi-stu-not-placed").textContent = (stats.not_placed ?? 0).toLocaleString();
      document.querySelector("#stu-total-label").textContent = `${(res.total ?? 0).toLocaleString()} students`;

      renderTable(state.items);
      shell.renderPagination(
        document.querySelector("#stu-pagination"),
        {
          total: res.total || 0,
          page: res.page || state.page,
          page_size: res.page_size || state.page_size,
          total_pages: res.total_pages || 1,
          label: "students",
        },
        (next) => {
          state.page = next;
          fetchStudents();
        },
        (size) => {
          state.page_size = size;
          state.page = 1;
          fetchStudents();
        }
      );
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Failed to load student records.";
        errorBox.hidden = false;
      }
    }
  }

  function renderTable(items) {
    const tbody = document.querySelector("#stu-tbody");
    if (!tbody) return;
    if (!items.length) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="tpo-empty-box">No students found matching your filters.</td></tr>';
      return;
    }

    tbody.innerHTML = items
      .map(
        (st) => `
      <tr>
        <td>
          <strong>${api.escapeHtml(st.name)}</strong><br>
          <small style="color:#64748b;">${api.escapeHtml(st.student_code)} · ${api.escapeHtml(st.email)}</small>
        </td>
        <td>${api.escapeHtml(st.course)}<br><small style="color:#64748b;">${api.escapeHtml(st.academic_year)}</small></td>
        <td><strong>${st.grad_pct}%</strong></td>
        <td>
          <button class="tpo-elig-btn ${st.is_eligible ? "is-yes" : "is-no"}" type="button" data-toggle-elig="${st.id}" data-cur="${st.is_eligible}">
            ${st.is_eligible ? "Eligible" : "Not Eligible"}
          </button>
        </td>
        <td><span class="${api.pillClass(st.placement_status)}">${api.escapeHtml(st.placement_status)}</span></td>
        <td>${st.placed_company ? api.escapeHtml(st.placed_company) : "—"}</td>
        <td style="text-align:right;">
          <div class="tpo-row-actions">
            <button
              class="tpo-stu-act-btn is-view"
              type="button"
              data-view-stu="${st.id}"
              aria-label="View ${api.escapeHtml(st.name)}"
              title="View profile &amp; applications"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
              <span>View</span>
            </button>
            <button
              class="tpo-stu-act-btn is-edit"
              type="button"
              data-edit-stu="${st.id}"
              aria-label="Edit ${api.escapeHtml(st.name)}"
              title="Edit student details"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 20h9"/>
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>
              </svg>
              <span>Edit</span>
            </button>
          </div>
        </td>
      </tr>`
      )
      .join("");
  }

  async function openProfileModal(student) {
    document.querySelector("#prof-name").textContent = student.name;
    document.querySelector("#prof-meta").textContent =
      `${student.student_code} · ${student.course} (${student.academic_year})`;
    const pill = document.querySelector("#prof-status-pill");
    pill.className = api.pillClass(student.placement_status);
    pill.textContent = student.placement_status;
    document.querySelector("#prof-10th").textContent = `${student.tenth_pct}%`;
    document.querySelector("#prof-12th").textContent = `${student.twelfth_pct}%`;
    document.querySelector("#prof-grad").textContent = `${student.grad_pct}%`;
    document.querySelector("#prof-contact-line").textContent =
      `${student.email} · ${student.contact_number || "—"} · Backlogs: ${student.backlogs}`;
    document.querySelector("#prof-skills").innerHTML = (student.skills || [])
      .map((s) => `<span class="tpo-chip">${api.escapeHtml(s)}</span>`)
      .join("");

    document.querySelectorAll("[data-stu-tab]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.stuTab === "overview");
    });
    document.querySelector("#prof-overview-panel").hidden = false;
    const appsPanel = document.querySelector("#prof-apps-panel");
    appsPanel.hidden = true;
    appsPanel.innerHTML = '<p style="color:#64748b;font-size:13px;">Loading applications...</p>';
    profileModal.hidden = false;

    try {
      const apps = await api.getStudentApplications(student.id);
      document.querySelector("#prof-apps-count").textContent = (apps || []).length;
      appsPanel.innerHTML = apps?.length
        ? apps
            .map(
              (a) => `
            <a class="tpo-prof-app-row" href="tpo-applicant-details.html?id=${a.id}">
              <div>
                <strong>${api.escapeHtml(a.company_name)} — ${api.escapeHtml(a.job_title)}</strong><br>
                <small style="color:#64748b;">${api.formatDate(a.applied_at)} · ${api.escapeHtml(a.application_code)}</small>
              </div>
              <span class="${api.pillClass(a.status)}">${api.escapeHtml(a.status)}</span>
            </a>`
            )
            .join("")
        : '<p class="tpo-empty-box">No applications submitted yet.</p>';
    } catch {
      appsPanel.innerHTML = '<p class="tpo-empty-box">Unable to load applications.</p>';
    }
  }

  function openStudentForm(student) {
    state.editingId = student ? student.id : null;
    document.querySelector("#stu-form-heading").textContent = student
      ? `Edit Student — ${student.name}`
      : "Add Student Record";
    document.querySelector("#sf-name").value = student?.name || "";
    document.querySelector("#sf-email").value = student?.email || "";
    document.querySelector("#sf-email").disabled = Boolean(student);
    document.querySelector("#sf-code").value = student?.student_code || "";
    document.querySelector("#sf-code").disabled = Boolean(student);
    document.querySelector("#sf-phone").value = student?.contact_number || "";
    document.querySelector("#sf-course").value = student?.course || document.querySelector("#sf-course").options[0]?.value || "MCA";
    document.querySelector("#sf-year").value = student?.academic_year || document.querySelector("#sf-year").options[0]?.value || "2026–2027";
    document.querySelector("#sf-grad").value = student?.grad_pct ?? "";
    document.querySelector("#sf-backlogs").value = student?.backlogs ?? 0;
    document.querySelector("#sf-10th").value = student?.tenth_pct ?? "";
    document.querySelector("#sf-12th").value = student?.twelfth_pct ?? "";
    document.querySelector("#sf-placement").value = student?.placement_status || "Not Placed";
    document.querySelector("#sf-company").value = student?.placed_company || "";
    document.querySelector("#sf-skills").value = (student?.skills || []).join(", ");
    document.querySelector("#sf-eligible").checked = student ? Boolean(student.is_eligible) : true;
    formModal.hidden = false;
  }

  document.querySelectorAll("[data-stu-kpi]").forEach((card) => {
    card.addEventListener("click", () => {
      const k = card.dataset.stuKpi;
      state.eligibility = k === "eligible" ? "Eligible" : "All";
      state.placement_status = k === "placed" ? "Placed" : k === "not-placed" ? "Not Placed" : "All";
      state.page = 1;
      if (eligibilitySelect) eligibilitySelect.value = state.eligibility;
      if (placementSelect) placementSelect.value = state.placement_status;
      fetchStudents();
    });
  });

  [searchInput, sortSelect, courseSelect, yearSelect, placementSelect, eligibilitySelect].forEach((el) => {
    el?.addEventListener(el === searchInput ? "input" : "change", () => {
      state.search = searchInput.value;
      state.sort_by = sortSelect.value;
      state.course = courseSelect.value;
      state.academic_year = yearSelect.value;
      state.placement_status = placementSelect.value;
      state.eligibility = eligibilitySelect.value;
      state.page = 1;
      fetchStudents();
    });
  });

  document.querySelector("#add-student-btn")?.addEventListener("click", () => openStudentForm(null));
  document.querySelector("#close-stu-profile")?.addEventListener("click", () => (profileModal.hidden = true));
  document.querySelector("#close-stu-form")?.addEventListener("click", () => (formModal.hidden = true));
  document.querySelector("#cancel-stu-form")?.addEventListener("click", () => (formModal.hidden = true));

  document.querySelectorAll("[data-stu-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.stuTab;
      document.querySelectorAll("[data-stu-tab]").forEach((t) => {
        t.classList.toggle("is-active", t.dataset.stuTab === tab);
      });
      document.querySelector("#prof-overview-panel").hidden = tab !== "overview";
      document.querySelector("#prof-apps-panel").hidden = tab !== "apps";
    });
  });

  document.querySelector("#stu-crud-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const skills = document
      .querySelector("#sf-skills")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const placementStatus = document.querySelector("#sf-placement").value;
    const payload = {
      name: document.querySelector("#sf-name").value.trim(),
      contact_number: document.querySelector("#sf-phone").value.trim(),
      course: document.querySelector("#sf-course").value,
      academic_year: document.querySelector("#sf-year").value,
      grad_pct: Number(document.querySelector("#sf-grad").value || 0),
      backlogs: Number(document.querySelector("#sf-backlogs").value || 0),
      tenth_pct: Number(document.querySelector("#sf-10th").value || 0),
      twelfth_pct: Number(document.querySelector("#sf-12th").value || 0),
      placement_status: placementStatus,
      placed_company: placementStatus === "Placed" ? document.querySelector("#sf-company").value.trim() || null : null,
      skills,
      is_eligible: document.querySelector("#sf-eligible").checked,
    };

    try {
      if (state.editingId) {
        await api.updateStudent(state.editingId, payload);
        api.showToast("Student profile updated.");
      } else {
        await api.createStudent({
          ...payload,
          email: document.querySelector("#sf-email").value.trim(),
          student_code: document.querySelector("#sf-code").value.trim(),
          current_semester: "Semester 1",
        });
        api.showToast("Student record created.");
      }
      formModal.hidden = true;
      fetchStudents();
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.addEventListener("click", async (event) => {
    const viewBtn = event.target.closest("[data-view-stu]");
    if (viewBtn) {
      const st = state.items.find((item) => item.id === Number(viewBtn.dataset.viewStu));
      if (st) openProfileModal(st);
      return;
    }

    const editBtn = event.target.closest("[data-edit-stu]");
    if (editBtn) {
      const st = state.items.find((item) => item.id === Number(editBtn.dataset.editStu));
      if (st) openStudentForm(st);
      return;
    }

    const eligBtn = event.target.closest("[data-toggle-elig]");
    if (eligBtn) {
      const next = eligBtn.dataset.cur !== "true";
      try {
        await api.updateStudent(eligBtn.dataset.toggleElig, { is_eligible: next });
        api.showToast(`Student marked as ${next ? "Eligible" : "Not Eligible"}.`);
        fetchStudents();
      } catch (err) {
        api.showToast(err.message, "error");
      }
    }
  });

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const importModal = document.querySelector("#stu-import-modal");
  const csvFileInput = document.querySelector("#stu-csv-file");
  const csvResultBox = document.querySelector("#stu-csv-result");
  const csvErrorsBox = document.querySelector("#stu-csv-errors");

  document.querySelector("#import-csv-btn")?.addEventListener("click", () => {
    if (csvResultBox) csvResultBox.hidden = true;
    if (csvErrorsBox) csvErrorsBox.hidden = true;
    if (csvFileInput) csvFileInput.value = "";
    if (importModal) importModal.hidden = false;
  });

  document.querySelector("#close-stu-import")?.addEventListener("click", () => {
    if (importModal) importModal.hidden = true;
  });

  document.querySelector("#download-csv-template-btn")?.addEventListener("click", async () => {
    try {
      const blob = await api.downloadStudentImportTemplate();
      triggerBlobDownload(blob, "placetrack_students_template.csv");
    } catch (err) {
      api.showToast(err.message || "Unable to download template.", "error");
    }
  });

  const importBtn = document.querySelector("#run-csv-import-btn");
  importBtn?.addEventListener("click", async () => {
    const file = csvFileInput?.files?.[0];
    if (!file) {
      api.showToast("Select a CSV file before uploading.", "error");
      return;
    }
    importBtn.disabled = true;
    const prevLabel = importBtn.textContent;
    importBtn.textContent = "Uploading…";
    try {
      const csvText = await file.text();
      if (!csvText.trim()) {
        api.showToast("Selected CSV file is empty.", "error");
        return;
      }
      const result = await api.importStudentsCsv({ csv_text: csvText });
      if (csvResultBox) {
        csvResultBox.textContent = `Processed ${result.total_rows} rows: ${result.created_count} created, ${result.error_count} skipped.`;
        csvResultBox.hidden = false;
      }
      if (csvErrorsBox) {
        if (result.errors?.length) {
          csvErrorsBox.innerHTML = result.errors
            .map((e) => `<div>Row ${e.row_number}: ${api.escapeHtml(e.reason)}</div>`)
            .join("");
          csvErrorsBox.hidden = false;
        } else {
          csvErrorsBox.hidden = true;
        }
      }
      api.showToast(`Imported ${result.created_count} student record(s).`);
      fetchStudents();
    } catch (err) {
      api.showToast(err.message || "CSV import failed.", "error");
    } finally {
      importBtn.disabled = false;
      importBtn.textContent = prevLabel;
    }
  });

  document.querySelector("#export-students-btn")?.addEventListener("click", async () => {
    try {
      const blob = await api.exportStudentsCsv({
        search: state.search,
        course: state.course,
        academic_year: state.academic_year,
        placement_status: state.placement_status,
        eligibility: state.eligibility,
      });
      triggerBlobDownload(blob, "tpo_students_export.csv");
      api.showToast("Exported student records CSV.");
    } catch (err) {
      api.showToast(err.message || "Failed to export students CSV.", "error");
    }
  });

  document.querySelector("#recalc-elig-btn")?.addEventListener("click", async () => {
    try {
      const res = await api.recalculateStudentEligibility();
      api.showToast(`Synced ${res.evaluated_students} students (${res.updated_count} updated).`);
      fetchStudents();
    } catch (err) {
      api.showToast(err.message || "Eligibility sync failed.", "error");
    }
  });

  api.getSettings()
    .then((settings) => {
      const preferredSize = settings?.admin_preferences?.records_per_page;
      if (preferredSize) state.page_size = Number(preferredSize);
    })
    .catch(() => {})
    .finally(() => fetchStudents());
})();
