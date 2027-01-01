(() => {
  const api = window.AdminAPI;
  if (!api) return;

  const tbody = document.querySelector("#invites-table-body");
  const noticeEl = document.querySelector("#invites-notice");
  const noticeTextEl = document.querySelector("#invites-notice-text");
  const noticeCloseBtn = document.querySelector("#invites-notice-close");
  const resultCountEl = document.querySelector("#invites-result-count");
  const searchInput = document.querySelector("#invite-search");
  const roleFilter = document.querySelector("#invite-role-filter");
  const statusFilter = document.querySelector("#invite-status-filter");
  const clearBtn = document.querySelector("#invites-clear-filters");
  const statusTabs = Array.from(document.querySelectorAll("[data-status-tab]"));

  const createDialog = document.querySelector("#invite-create-dialog");
  const createForm = document.querySelector("#invite-create-form");
  const formError = document.querySelector("#invite-form-error");
  const submitBtn = document.querySelector("#invite-submit-btn");

  const revokeDialog = document.querySelector("#invite-revoke-dialog");
  const revokeEmailEl = document.querySelector("#revoke-target-email");
  const revokeConfirmBtn = document.querySelector("#revoke-confirm-btn");

  let revokeTargetId = null;
  let searchTimer = null;

  function showNotice(message, isError = false) {
    if (!noticeEl) return;
    if (noticeTextEl) {
      noticeTextEl.textContent = message;
    } else {
      noticeEl.textContent = message;
    }
    noticeEl.classList.toggle("is-error", isError);
    noticeEl.hidden = false;
  }

  function hideNotice() {
    if (noticeEl) noticeEl.hidden = true;
  }

  function syncClearButton() {
    const hasFilter =
      Boolean(searchInput.value.trim()) ||
      roleFilter.value !== "ALL" ||
      statusFilter.value !== "ALL";
    if (clearBtn) clearBtn.hidden = !hasFilter;
  }

  function syncStatusTabs() {
    const active = statusFilter.value || "ALL";
    statusTabs.forEach((tab) => {
      const selected = tab.dataset.statusTab === active;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", selected ? "true" : "false");
    });
  }

  function updateSummaryCounts(allItems) {
    const counts = { ALL: allItems.length, PENDING: 0, ACCEPTED: 0, EXPIRED: 0, REVOKED: 0 };
    allItems.forEach((inv) => {
      if (counts[inv.status] !== undefined) counts[inv.status] += 1;
    });
    const set = (id, value) => {
      const el = document.querySelector(id);
      if (el) el.textContent = String(value);
    };
    set("#count-all", counts.ALL);
    set("#count-pending", counts.PENDING);
    set("#count-accepted", counts.ACCEPTED);
    set("#count-expired", counts.EXPIRED);
    set("#count-revoked", counts.REVOKED);
  }

  function renderRows(items) {
    if (resultCountEl) {
      const label = items.length === 1 ? "invitation" : "invitations";
      resultCountEl.textContent = `Showing ${items.length} ${label}`;
    }

    if (!items.length) {
      const hasFilter =
        Boolean(searchInput.value.trim()) ||
        roleFilter.value !== "ALL" ||
        statusFilter.value !== "ALL";
      tbody.innerHTML = `
        <tr>
          <td colspan="8">
            <div class="admin-empty-state">
              <strong>${hasFilter ? "No matching invitations" : "No staff invitations yet"}</strong>
              <span>${
                hasFilter
                  ? "Try clearing your search or adjusting the role and status filters."
                  : "Click \"+ Send Invitation\" to invite your first TPO or Placement Coordinator."
              }</span>
            </div>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = items
      .map((inv) => {
        const actions = [];
        if (inv.status !== "ACCEPTED") {
          actions.push(
            `<button class="admin-mini-btn" type="button" data-resend-id="${inv.id}">Resend</button>`
          );
        }
        if (inv.status === "PENDING") {
          actions.push(
            `<button class="admin-mini-btn admin-mini-btn--danger" type="button" data-revoke-id="${inv.id}" data-revoke-email="${api.escapeHtml(inv.email)}">Revoke</button>`
          );
        }
        return `
          <tr>
            <td class="col-id"><span class="admin-invite-id">#${inv.id}</span></td>
            <td><span class="admin-invite-email">${api.escapeHtml(inv.email)}</span></td>
            <td><span class="admin-role-chip">${api.escapeHtml(inv.target_role.replaceAll("_", " "))}</span></td>
            <td><span class="admin-invite-dept">${api.escapeHtml(inv.department || "—")}</span></td>
            <td class="col-date"><span class="admin-invite-date">${api.escapeHtml(api.formatDateTime(inv.created_at))}</span></td>
            <td class="col-date"><span class="admin-invite-date">${api.escapeHtml(api.formatDateTime(inv.expires_at))}</span></td>
            <td class="col-status"><span class="admin-status-badge admin-status-badge--${inv.status.toLowerCase()}">${api.escapeHtml(inv.status)}</span></td>
            <td class="col-actions"><div class="admin-row-actions">${actions.join("") || '<span class="admin-invite-id">—</span>'}</div></td>
          </tr>`;
      })
      .join("");
  }

  async function refreshCounts() {
    try {
      const all = await api.listInvites({}, { silent: true });
      updateSummaryCounts(all);
    } catch {
      // Non-fatal; main table call handles errors.
    }
  }

  async function loadInvites({ silent = false, updateCounts = true } = {}) {
    syncClearButton();
    syncStatusTabs();
    try {
      const hasFilter =
        Boolean(searchInput.value.trim()) ||
        roleFilter.value !== "ALL" ||
        statusFilter.value !== "ALL";
      const items = await api.listInvites(
        {
          search: searchInput.value.trim(),
          role: roleFilter.value,
          status: statusFilter.value,
        },
        { silent }
      );
      renderRows(items);
      if (!hasFilter) {
        updateSummaryCounts(items);
      } else if (updateCounts) {
        refreshCounts();
      }
    } catch (err) {
      showNotice(err.message || "Failed to load invitations.", true);
      if (resultCountEl) resultCountEl.textContent = "Unable to load invitations";
    }
  }

  noticeCloseBtn?.addEventListener("click", hideNotice);

  statusTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      statusFilter.value = tab.dataset.statusTab || "ALL";
      loadInvites({ silent: true, updateCounts: false });
    });
  });

  clearBtn?.addEventListener("click", () => {
    searchInput.value = "";
    roleFilter.value = "ALL";
    statusFilter.value = "ALL";
    loadInvites({ silent: true });
  });

  document.querySelector("#open-invite-modal-btn")?.addEventListener("click", () => {
    formError.hidden = true;
    createForm.reset();
    createDialog.showModal();
    document.querySelector("#invite-email")?.focus();
  });

  document.querySelector("#invite-cancel-btn")?.addEventListener("click", () => createDialog.close());
  document.querySelector("#invite-close-btn")?.addEventListener("click", () => createDialog.close());
  createDialog.addEventListener("click", (e) => {
    if (e.target === createDialog) createDialog.close();
  });

  createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
    try {
      const res = await api.createInvite({
        email: document.querySelector("#invite-email").value.trim(),
        target_role: document.querySelector("#invite-role").value,
        department: document.querySelector("#invite-department").value.trim(),
      });
      createDialog.close();
      showNotice(res.message || "Invitation email sent.");
      await loadInvites({ silent: true });
    } catch (err) {
      formError.textContent = err.message || "Unable to send invitation.";
      formError.hidden = false;
      await loadInvites({ silent: true });
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Invitation";
    }
  });

  document.querySelector("#revoke-cancel-btn")?.addEventListener("click", () => revokeDialog.close());
  document.querySelector("#revoke-close-btn")?.addEventListener("click", () => revokeDialog.close());
  revokeDialog.addEventListener("click", (e) => {
    if (e.target === revokeDialog) revokeDialog.close();
  });

  revokeConfirmBtn.addEventListener("click", async () => {
    if (!revokeTargetId) return;
    const originalLabel = revokeConfirmBtn.textContent;
    revokeConfirmBtn.disabled = true;
    revokeConfirmBtn.textContent = "Revoking…";
    try {
      await api.revokeInvite(revokeTargetId);
      revokeDialog.close();
      showNotice("Invitation revoked successfully.");
      await loadInvites({ silent: true });
    } catch (err) {
      revokeDialog.close();
      showNotice(err.message || "Failed to revoke invitation.", true);
    } finally {
      revokeConfirmBtn.disabled = false;
      revokeConfirmBtn.textContent = originalLabel;
      revokeTargetId = null;
    }
  });

  tbody.addEventListener("click", async (event) => {
    const revokeBtn = event.target.closest("[data-revoke-id]");
    if (revokeBtn) {
      revokeTargetId = Number(revokeBtn.dataset.revokeId);
      revokeEmailEl.textContent = revokeBtn.dataset.revokeEmail || "";
      revokeDialog.showModal();
      return;
    }
    const resendBtn = event.target.closest("[data-resend-id]");
    if (resendBtn) {
      resendBtn.disabled = true;
      resendBtn.textContent = "Sending…";
      try {
        const res = await api.resendInvite(Number(resendBtn.dataset.resendId));
        showNotice(res.message || "Invitation resent.");
        await loadInvites({ silent: true });
      } catch (err) {
        showNotice(err.message || "Failed to resend invitation.", true);
        await loadInvites({ silent: true });
      } finally {
        resendBtn.disabled = false;
        resendBtn.textContent = "Resend";
      }
    }
  });

  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      loadInvites({ silent: true, updateCounts: false });
    }, 250);
  });
  roleFilter.addEventListener("change", () => loadInvites({ silent: true, updateCounts: false }));
  statusFilter.addEventListener("change", () => loadInvites({ silent: true, updateCounts: false }));

  loadInvites();
})();
