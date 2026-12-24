(() => {
  const api = window.PlaceTrackTpoApi;
  const shell = window.PlaceTrackTpoShell;
  if (!api || !shell) return;

  const state = {
    search: new URLSearchParams(window.location.search).get("search") || "",
    status: "All",
    job_type: "All",
    work_mode: "All",
    sort_by: "newest",
    page: 1,
    page_size: 5,
    deleteTarget: null,
    assignTarget: null,
    openMenuId: null,
  };

  const searchInput = document.querySelector("#opp-search");
  const statusSelect = document.querySelector("#opp-status-filter");
  const typeSelect = document.querySelector("#opp-type-filter");
  const workModeSelect = document.querySelector("#opp-workmode-filter");
  const sortSelect = document.querySelector("#opp-sort");
  const tbody = document.querySelector("#opp-table-body");
  const errorBox = document.querySelector("#opp-error");
  const paginationRoot = document.querySelector("#opp-pagination");

  if (searchInput) searchInput.value = state.search;

  async function fetchList() {
    try {
      const res = await api.listOpportunities({
        search: state.search,
        status: state.status,
        job_type: state.job_type,
        work_mode: state.work_mode,
        sort_by: state.sort_by,
        page: state.page,
        page_size: state.page_size,
      });
      if (errorBox) errorBox.hidden = true;
      renderStats(res.stats || {});
      renderTable(res.items || []);
      document.querySelector("#opp-total-label").textContent = `${res.total ?? 0} opportunities`;
      shell.renderPagination(
        paginationRoot,
        {
          total: res.total || 0,
          page: res.page || state.page,
          page_size: res.page_size || state.page_size,
          total_pages: res.total_pages || 1,
          label: "opportunities",
        },
        (nextPage) => {
          state.page = nextPage;
          fetchList();
        },
        (nextSize) => {
          state.page_size = nextSize;
          state.page = 1;
          fetchList();
        }
      );
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Failed to load opportunities.";
        errorBox.hidden = false;
      }
    }
  }

  function renderStats(stats) {
    document.querySelector("#kpi-opp-total").textContent = (stats.total ?? 0).toLocaleString();
    document.querySelector("#kpi-opp-active").textContent = (stats.active ?? 0).toLocaleString();
    document.querySelector("#kpi-opp-draft").textContent = (stats.draft ?? 0).toLocaleString();
    document.querySelector("#kpi-opp-closed").textContent = (stats.closed ?? 0).toLocaleString();
  }

  function renderTable(items) {
    if (!tbody) return;
    if (!items.length) {
      tbody.innerHTML =
        '<tr><td colspan="8" style="text-align:center;color:#64748b;padding:32px;">No opportunities match the selected filters.</td></tr>';
      return;
    }

    tbody.innerHTML = items
      .map((opp) => {
        const verifyBadge = opp.is_verified
          ? '<span class="tpo-badge-verified">Verified</span>'
          : '<span class="tpo-badge-pending">Pending</span>';
        const nextStatus = opp.status === "Active" ? "Closed" : "Active";
        return `
        <tr>
          <td>
            <div class="tpo-opp-title">
              <strong>${api.escapeHtml(opp.title)}</strong>
              <small>${api.escapeHtml(opp.location || "Remote / Campus")} · ${api.escapeHtml(opp.work_mode || "On-site")}</small>
            </div>
          </td>
          <td>${api.escapeHtml(opp.company_name)}</td>
          <td style="color:#64748b;">${api.escapeHtml(opp.job_type)}</td>
          <td style="color:#64748b;">${api.formatDate(opp.deadline)}</td>
          <td>${verifyBadge}</td>
          <td><span class="${api.pillClass(opp.status)}">${api.escapeHtml(opp.status)}</span></td>
          <td>
            <div class="tpo-metric-links">
              <button class="tpo-mini-btn" type="button" data-eligible-id="${opp.id}" data-eligible-title="${api.escapeHtml(opp.title)}">
                ${opp.eligible_count ?? 0} Eligible
              </button>
              <a class="tpo-mini-btn" href="tpo-applications.html?opportunity_id=${opp.id}">
                ${opp.applicant_count ?? opp.applications_count ?? 0} Apps
              </a>
            </div>
          </td>
          <td>
            <div class="tpo-menu-wrap">
              <button class="tpo-dots-btn" type="button" data-menu-btn="${opp.id}" aria-label="Actions">⋯</button>
              <div class="tpo-dropdown-menu" id="opp-menu-${opp.id}" ${state.openMenuId === opp.id ? "" : "hidden"}>
                <button type="button" data-action="edit" data-id="${opp.id}">Edit Opportunity</button>
                <button type="button" data-action="assign" data-id="${opp.id}" data-title="${api.escapeHtml(opp.title)}">
                  Assign Coordinator${opp.assigned_coordinator_ids?.length ? ` (${opp.assigned_coordinator_ids.length})` : ""}
                </button>
                <button type="button" data-action="verify" data-id="${opp.id}" data-next="${!opp.is_verified}">
                  ${opp.is_verified ? "Unverify Listing" : "Verify Listing"}
                </button>
                <button type="button" data-action="status" data-id="${opp.id}" data-next="${nextStatus}">
                  Mark as ${nextStatus}
                </button>
                <button type="button" class="is-danger" data-action="delete" data-id="${opp.id}" data-title="${api.escapeHtml(opp.title)}">
                  Delete Opportunity
                </button>
              </div>
            </div>
          </td>
        </tr>`;
      })
      .join("");
  }

  async function openEligibleModal(id, title) {
    const modal = document.querySelector("#eligible-modal");
    const list = document.querySelector("#eligible-students-list");
    document.querySelector("#eligible-modal-subtitle").textContent = title;
    list.innerHTML = '<p style="color:#64748b;font-size:13px;">Loading eligible students...</p>';
    modal.hidden = false;
    try {
      const students = await api.getEligibleStudents(id);
      list.innerHTML = students.length
        ? students
            .map(
              (st) => `
            <div class="tpo-eligible-row">
              <div>
                <strong>${api.escapeHtml(st.name)} (${api.escapeHtml(st.student_code)})</strong>
                <small>${api.escapeHtml(st.course)} · Grad ${st.grad_pct}% · Backlogs ${st.backlogs}</small>
              </div>
              <span class="${api.pillClass(st.placement_status)}">${api.escapeHtml(st.placement_status)}</span>
            </div>`
            )
            .join("")
        : '<p style="color:#64748b;font-size:13px;text-align:center;padding:18px;">No students currently meet all eligibility rules.</p>';
    } catch (err) {
      list.innerHTML = `<p style="color:#a54356;font-size:13px;">${api.escapeHtml(err.message)}</p>`;
    }
  }

  async function openAssignCoordModal(id, title) {
    state.assignTarget = { id: Number(id), title };
    const modal = document.querySelector("#assign-coord-modal");
    const list = document.querySelector("#assign-coord-list");
    const errEl = document.querySelector("#assign-coord-error");
    const saveBtn = document.querySelector("#save-assign-coord-btn");
    document.querySelector("#assign-coord-subtitle").textContent = title;
    errEl.hidden = true;
    saveBtn.disabled = true;
    list.innerHTML = '<p style="color:#64748b;font-size:13px;">Loading coordinators...</p>';
    modal.hidden = false;
    try {
      const [coordinators, assigned] = await Promise.all([
        api.listCoordinators(),
        api.getOpportunityCoordinators(id),
      ]);
      const assignedIds = new Set((assigned || []).map((c) => Number(c.id)));
      if (!coordinators?.length) {
        list.innerHTML = '<p style="color:#64748b;font-size:13px;text-align:center;padding:18px;">No active coordinator accounts found.</p>';
        return;
      }
      list.innerHTML = coordinators
        .map(
          (c) => `
          <label class="tpo-coord-option">
            <input type="checkbox" value="${c.id}" ${assignedIds.has(Number(c.id)) ? "checked" : ""} />
            <div>
              <strong>${api.escapeHtml(c.name)}</strong>
              <small>${api.escapeHtml(c.email)}${c.institution ? ` · ${api.escapeHtml(c.institution)}` : ""}</small>
            </div>
          </label>`
        )
        .join("");
      saveBtn.disabled = false;
    } catch (err) {
      list.innerHTML = "";
      errEl.textContent = err.message || "Could not load coordinators.";
      errEl.hidden = false;
    }
  }

  function openDeleteModal(id, title) {
    state.deleteTarget = { id, title };
    document.querySelector("#delete-opp-message").textContent =
      `Are you sure you want to permanently remove "${title}"?`;
    document.querySelector("#delete-conflict-box").hidden = true;
    document.querySelector("#delete-opp-modal").hidden = false;
  }

  document.querySelectorAll("[data-status-filter]").forEach((card) => {
    card.addEventListener("click", () => {
      state.status = card.dataset.statusFilter;
      state.page = 1;
      if (statusSelect) statusSelect.value = state.status;
      fetchList();
    });
  });

  searchInput?.addEventListener("input", () => {
    state.search = searchInput.value;
    state.page = 1;
    fetchList();
  });
  statusSelect?.addEventListener("change", () => {
    state.status = statusSelect.value;
    state.page = 1;
    fetchList();
  });
  typeSelect?.addEventListener("change", () => {
    state.job_type = typeSelect.value;
    state.page = 1;
    fetchList();
  });
  workModeSelect?.addEventListener("change", () => {
    state.work_mode = workModeSelect.value;
    state.page = 1;
    fetchList();
  });
  sortSelect?.addEventListener("change", () => {
    state.sort_by = sortSelect.value;
    state.page = 1;
    fetchList();
  });

  document.addEventListener("click", async (event) => {
    const eligBtn = event.target.closest("[data-eligible-id]");
    if (eligBtn) {
      openEligibleModal(eligBtn.dataset.eligibleId, eligBtn.dataset.eligibleTitle);
      return;
    }

    const menuBtn = event.target.closest("[data-menu-btn]");
    if (menuBtn) {
      const id = Number(menuBtn.dataset.menuBtn);
      state.openMenuId = state.openMenuId === id ? null : id;
      document.querySelectorAll(".tpo-dropdown-menu").forEach((m) => {
        m.hidden = m.id !== `opp-menu-${id}` || state.openMenuId === null;
      });
      return;
    }

    const actionBtn = event.target.closest("[data-action]");
    if (actionBtn) {
      const { action, id, next, title } = actionBtn.dataset;
      state.openMenuId = null;
      if (action === "edit") {
        window.location.href = `tpo-add-opportunity.html?id=${id}`;
      } else if (action === "assign") {
        openAssignCoordModal(id, title);
      } else if (action === "verify") {
        try {
          const isVerified = next === "true";
          await api.verifyOpportunity(id, isVerified);
          api.showToast(isVerified ? "Opportunity marked as verified." : "Verification removed.");
          fetchList();
        } catch (err) {
          api.showToast(err.message, "error");
        }
      } else if (action === "status") {
        try {
          await api.changeOpportunityStatus(id, next);
          api.showToast(`Opportunity status updated to ${next}.`);
          fetchList();
        } catch (err) {
          api.showToast(err.message, "error");
        }
      } else if (action === "delete") {
        openDeleteModal(id, title);
      }
      return;
    }

    if (!event.target.closest(".tpo-menu-wrap") && state.openMenuId !== null) {
      state.openMenuId = null;
      document.querySelectorAll(".tpo-dropdown-menu").forEach((m) => {
        m.hidden = true;
      });
    }
  });

  document.querySelector("#close-eligible-modal")?.addEventListener("click", () => {
    document.querySelector("#eligible-modal").hidden = true;
  });
  document.querySelector("#close-assign-coord-modal")?.addEventListener("click", () => {
    document.querySelector("#assign-coord-modal").hidden = true;
  });
  document.querySelector("#cancel-assign-coord-btn")?.addEventListener("click", () => {
    document.querySelector("#assign-coord-modal").hidden = true;
  });
  document.querySelector("#save-assign-coord-btn")?.addEventListener("click", async () => {
    if (!state.assignTarget) return;
    const errEl = document.querySelector("#assign-coord-error");
    const saveBtn = document.querySelector("#save-assign-coord-btn");
    const checkedIds = [
      ...document.querySelectorAll('#assign-coord-list input[type="checkbox"]:checked'),
    ].map((input) => Number(input.value));
    errEl.hidden = true;
    saveBtn.disabled = true;
    try {
      await api.assignOpportunityCoordinators(state.assignTarget.id, checkedIds);
      document.querySelector("#assign-coord-modal").hidden = true;
      api.showToast(
        checkedIds.length
          ? `Assigned ${checkedIds.length} coordinator(s) to "${state.assignTarget.title}".`
          : `Cleared coordinator assignments for "${state.assignTarget.title}".`
      );
      fetchList();
    } catch (err) {
      errEl.textContent = err.message || "Could not save coordinator assignments.";
      errEl.hidden = false;
    } finally {
      saveBtn.disabled = false;
    }
  });
  document.querySelector("#close-delete-modal")?.addEventListener("click", () => {
    document.querySelector("#delete-opp-modal").hidden = true;
  });
  document.querySelector("#cancel-delete-btn")?.addEventListener("click", () => {
    document.querySelector("#delete-opp-modal").hidden = true;
  });

  document.querySelector("#confirm-delete-btn")?.addEventListener("click", async () => {
    if (!state.deleteTarget) return;
    try {
      await api.deleteOpportunity(state.deleteTarget.id);
      document.querySelector("#delete-opp-modal").hidden = true;
      api.showToast(`Deleted "${state.deleteTarget.title}".`);
      fetchList();
    } catch (err) {
      if (err.status === 409) {
        document.querySelector("#delete-conflict-text").textContent = err.message;
        document.querySelector("#delete-conflict-box").hidden = false;
      } else {
        api.showToast(err.message, "error");
      }
    }
  });

  document.querySelector("#close-instead-btn")?.addEventListener("click", async () => {
    if (!state.deleteTarget) return;
    try {
      await api.changeOpportunityStatus(state.deleteTarget.id, "Closed");
      document.querySelector("#delete-opp-modal").hidden = true;
      api.showToast("Opportunity closed safely instead of deleting.");
      fetchList();
    } catch (err) {
      api.showToast(err.message, "error");
    }
  });

  document.querySelector("#close-expired-opps-btn")?.addEventListener("click", async () => {
    try {
      const res = await api.closeExpiredOpportunities();
      api.showToast(`Closed ${res.closed_count ?? 0} expired opportunity(ies).`);
      fetchList();
    } catch (err) {
      api.showToast(err.message || "Unable to close expired opportunities.", "error");
    }
  });

  document.querySelector("#export-opps-csv-btn")?.addEventListener("click", async () => {
    try {
      const blob = await api.exportOpportunitiesCsv({ status: state.status });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tpo_opportunities_export.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      api.showToast("Exported opportunities CSV.");
    } catch (err) {
      api.showToast(err.message || "Unable to export opportunities.", "error");
    }
  });

  api.getSettings()
    .then((settings) => {
      const preferredSize = settings?.admin_preferences?.records_per_page;
      if (preferredSize) state.page_size = Number(preferredSize);
    })
    .catch(() => {})
    .finally(() => fetchList());
})();
