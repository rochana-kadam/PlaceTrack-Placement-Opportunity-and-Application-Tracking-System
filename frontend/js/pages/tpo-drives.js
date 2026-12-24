(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const state = {
    tab: "drives",
    search: "",
    activityType: "All",
    drives: [],
    companies: [],
    editingDriveId: null,
    editingCompanyId: null,
  };

  const errorBox = document.querySelector("#drives-error");
  const drivesPanel = document.querySelector("#drives-panel");
  const companiesPanel = document.querySelector("#companies-panel");
  const driveModal = document.querySelector("#drive-crud-modal");
  const companyModal = document.querySelector("#company-crud-modal");

  async function loadAll() {
    try {
      const [drives, companies] = await Promise.all([api.listDrives(), api.listCompanies()]);
      state.drives = drives || [];
      state.companies = companies || [];
      if (errorBox) errorBox.hidden = true;
      document.querySelector("#kpi-drives-total").textContent = state.drives.length.toLocaleString();
      document.querySelector("#kpi-companies-total").textContent = state.companies.length.toLocaleString();
      document.querySelector("#tab-drives-count").textContent = state.drives.length;
      document.querySelector("#tab-companies-count").textContent = state.companies.length;
      const dl = document.querySelector("#drives-companies-datalist");
      if (dl) {
        dl.innerHTML = state.companies
          .map((c) => `<option value="${api.escapeHtml(c.name)}"></option>`)
          .join("");
      }
      renderActiveView();
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Failed to load drives and companies.";
        errorBox.hidden = false;
      }
    }
  }

  function renderActiveView() {
    const q = state.search.trim().toLowerCase();
    drivesPanel.hidden = state.tab !== "drives";
    companiesPanel.hidden = state.tab !== "companies";

    const filteredDrives = state.drives.filter((d) => {
      const matchesType = state.activityType === "All" || d.activity_type === state.activityType;
      const matchesText = `${d.title} ${d.company_name || ""} ${d.location} ${d.activity_type}`
        .toLowerCase()
        .includes(q);
      return matchesType && matchesText;
    });
    const drivesBody = document.querySelector("#drives-tbody");
    drivesBody.innerHTML = filteredDrives.length
      ? filteredDrives
          .map(
            (d) => `
          <tr>
            <td><strong>${api.formatDate(d.drive_date)}</strong><br><small style="color:#64748b;">${api.escapeHtml(d.time_label)}</small></td>
            <td><strong>${api.escapeHtml(d.title)}</strong><br><small style="color:#64748b;">${api.escapeHtml(d.company_name || "Partner Company")}</small></td>
            <td><span class="tpo-pill tpo-pill--applied">${api.escapeHtml(d.activity_type)}</span></td>
            <td style="color:#64748b;">${api.escapeHtml(d.location)}</td>
            <td>
              <div class="tpo-row-actions">
                <button class="tpo-icon-act" type="button" data-edit-drive="${d.id}">Edit</button>
                <button class="tpo-icon-act is-danger" type="button" data-del-drive="${d.id}">Delete</button>
              </div>
            </td>
          </tr>`
          )
          .join("")
      : '<tr><td colspan="5" class="tpo-empty-box">No scheduled drives match your search.</td></tr>';

    const filteredCompanies = state.companies.filter((c) =>
      `${c.name} ${c.industry || ""}`.toLowerCase().includes(q)
    );
    const compBody = document.querySelector("#companies-tbody");
    compBody.innerHTML = filteredCompanies.length
      ? filteredCompanies
          .map(
            (c) => `
          <tr>
            <td><strong>${api.escapeHtml(c.name)}</strong></td>
            <td style="color:#64748b;">${api.escapeHtml(c.industry || "Technology")}</td>
            <td>${
              c.website
                ? `<a class="tpo-link" href="${api.escapeHtml(c.website)}" target="_blank" rel="noreferrer">Visit Site</a>`
                : "—"
            }</td>
            <td>${c.total_opportunities ?? c.opportunities_count ?? 0} postings</td>
            <td>
              <div class="tpo-row-actions">
                <button class="tpo-icon-act" type="button" data-edit-comp="${c.id}">Edit</button>
                <button class="tpo-icon-act is-danger" type="button" data-del-comp="${c.id}">Delete</button>
              </div>
            </td>
          </tr>`
          )
          .join("")
      : '<tr><td colspan="5" class="tpo-empty-box">No partner companies found.</td></tr>';
  }

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tab = btn.dataset.tab;
      document.querySelectorAll("[data-tab]").forEach((t) => {
        t.classList.toggle("is-active", t.dataset.tab === state.tab);
      });
      renderActiveView();
    });
  });

  document.querySelector("#drives-search")?.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderActiveView();
  });

  document.querySelector("#drives-type-filter")?.addEventListener("change", (e) => {
    state.activityType = e.target.value;
    renderActiveView();
  });

  document.querySelector("#add-drive-btn")?.addEventListener("click", () => {
    state.editingDriveId = null;
    document.querySelector("#drive-crud-heading").textContent = "Schedule Campus Drive";
    document.querySelector("#drive-crud-form").reset();
    document.querySelector("#d-company").disabled = false;
    driveModal.hidden = false;
  });

  document.querySelector("#add-company-btn")?.addEventListener("click", () => {
    state.editingCompanyId = null;
    document.querySelector("#company-crud-heading").textContent = "Add Partner Company";
    document.querySelector("#company-crud-form").reset();
    companyModal.hidden = false;
  });

  document.querySelector("#close-drive-crud")?.addEventListener("click", () => (driveModal.hidden = true));
  document.querySelector("#cancel-drive-crud")?.addEventListener("click", () => (driveModal.hidden = true));
  document.querySelector("#close-company-crud")?.addEventListener("click", () => (companyModal.hidden = true));
  document.querySelector("#cancel-company-crud")?.addEventListener("click", () => (companyModal.hidden = true));

  document.querySelector("#drive-crud-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      company_name: document.querySelector("#d-company").value.trim(),
      title: document.querySelector("#d-title").value.trim(),
      drive_date: document.querySelector("#d-date").value,
      time_label: document.querySelector("#d-time").value.trim(),
      location: document.querySelector("#d-location").value.trim(),
      activity_type: document.querySelector("#d-type").value,
    };
    try {
      if (state.editingDriveId) {
        await api.updateDrive(state.editingDriveId, payload);
        api.showToast("Campus drive updated.");
      } else {
        await api.createDrive(payload);
        api.showToast("Campus drive scheduled.");
      }
      driveModal.hidden = true;
      await loadAll();
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#company-crud-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      name: document.querySelector("#c-name").value.trim(),
      industry: document.querySelector("#c-industry").value.trim(),
      website: document.querySelector("#c-website").value.trim(),
    };
    try {
      if (state.editingCompanyId) {
        await api.updateCompany(state.editingCompanyId, payload);
        api.showToast("Company profile updated.");
      } else {
        await api.createCompany(payload);
        api.showToast("Partner company added.");
      }
      companyModal.hidden = true;
      await loadAll();
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.addEventListener("click", async (event) => {
    const editDrive = event.target.closest("[data-edit-drive]");
    if (editDrive) {
      const d = state.drives.find((item) => item.id === Number(editDrive.dataset.editDrive));
      if (!d) return;
      state.editingDriveId = d.id;
      document.querySelector("#drive-crud-heading").textContent = "Edit Campus Drive";
      const matchComp = state.companies.find((c) => c.id === d.company_id);
      document.querySelector("#d-company").value = d.company_name || matchComp?.name || "";
      document.querySelector("#d-company").disabled = false;
      document.querySelector("#d-title").value = d.title;
      document.querySelector("#d-date").value = d.drive_date;
      document.querySelector("#d-time").value = d.time_label;
      document.querySelector("#d-location").value = d.location;
      document.querySelector("#d-type").value = d.activity_type;
      driveModal.hidden = false;
      return;
    }

    const delDrive = event.target.closest("[data-del-drive]");
    if (delDrive) {
      try {
        await api.deleteDrive(delDrive.dataset.delDrive);
        api.showToast("Drive removed.");
        loadAll();
      } catch (err) {
        api.showToast(err.message, "error");
      }
      return;
    }

    const editComp = event.target.closest("[data-edit-comp]");
    if (editComp) {
      const c = state.companies.find((item) => item.id === Number(editComp.dataset.editComp));
      if (!c) return;
      state.editingCompanyId = c.id;
      document.querySelector("#company-crud-heading").textContent = "Edit Partner Company";
      document.querySelector("#c-name").value = c.name;
      document.querySelector("#c-industry").value = c.industry || "";
      document.querySelector("#c-website").value = c.website || "";
      companyModal.hidden = false;
      return;
    }

    const delComp = event.target.closest("[data-del-comp]");
    if (delComp) {
      try {
        await api.deleteCompany(delComp.dataset.delComp);
        api.showToast("Partner company removed.");
        loadAll();
      } catch (err) {
        api.showToast(err.message, "error");
      }
    }
  });

  document.querySelector("#export-drives-csv-btn")?.addEventListener("click", async () => {
    try {
      const blob = await api.exportDrivesCsv();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tpo_campus_drives_export.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      api.showToast("Exported campus drives CSV.");
    } catch (err) {
      api.showToast(err.message || "Unable to export campus drives.", "error");
    }
  });

  loadAll();
})();
