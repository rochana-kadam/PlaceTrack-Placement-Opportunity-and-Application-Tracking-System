(() => {
  const api = window.AdminAPI;
  if (!api) return;

  const tbody = document.querySelector("#staff-table-body");
  const noticeEl = document.querySelector("#staff-notice");
  const dialog = document.querySelector("#staff-status-dialog");
  const msgEl = document.querySelector("#staff-status-message");
  const confirmBtn = document.querySelector("#staff-confirm-btn");
  let pending = null;

  function showNotice(msg, isError = false) {
    noticeEl.textContent = msg;
    noticeEl.classList.toggle("is-error", isError);
    noticeEl.hidden = false;
  }

  async function loadStaff() {
    try {
      const members = await api.listStaff();
      tbody.innerHTML = members.length
        ? members
            .map(
              (m) => `
            <tr>
              <td>${api.escapeHtml(m.staff_code || "—")}</td>
              <td><strong>${api.escapeHtml(m.name)}</strong></td>
              <td>${api.escapeHtml(m.email)}</td>
              <td><span class="admin-role-chip">${api.escapeHtml(m.role === "tpo" ? "TPO" : "Placement Coordinator")}</span></td>
              <td>${api.escapeHtml(m.department || m.institution || "—")}</td>
              <td><span class="admin-status-badge admin-status-badge--${m.is_active ? "active" : "inactive"}">${m.is_active ? "Active" : "Inactive"}</span></td>
              <td>
                <button class="admin-mini-btn ${m.is_active ? "admin-mini-btn--danger" : ""}" type="button" data-staff-id="${m.id}" data-staff-name="${api.escapeHtml(m.name)}" data-next-active="${!m.is_active}">
                  ${m.is_active ? "Deactivate" : "Reactivate"}
                </button>
              </td>
            </tr>`
            )
            .join("")
        : '<tr><td colspan="7" style="text-align:center;color:#64748b;padding:28px;">No staff accounts found.</td></tr>';
    } catch (err) {
      showNotice(err.message || "Failed to load staff members.", true);
    }
  }

  tbody.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-staff-id]");
    if (!btn) return;
    const nextActive = btn.dataset.nextActive === "true";
    pending = { id: Number(btn.dataset.staffId), is_active: nextActive };
    msgEl.textContent = `${nextActive ? "Reactivate" : "Deactivate"} ${btn.dataset.staffName}'s account?`;
    confirmBtn.textContent = nextActive ? "Reactivate" : "Deactivate";
    dialog.showModal();
  });

  document.querySelector("#staff-cancel-btn")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  confirmBtn.addEventListener("click", async () => {
    if (!pending) return;
    confirmBtn.disabled = true;
    try {
      await api.updateStaffStatus(pending.id, pending.is_active);
      dialog.close();
      showNotice(`Staff account ${pending.is_active ? "reactivated" : "deactivated"}.`);
      await loadStaff();
    } catch (err) {
      dialog.close();
      showNotice(err.message || "Unable to update staff status.", true);
    } finally {
      confirmBtn.disabled = false;
      pending = null;
    }
  });

  loadStaff();
})();
