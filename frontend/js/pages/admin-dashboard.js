(async () => {
  const api = window.AdminAPI;
  if (!api || !document.querySelector("#kpi-students")) return;
  const errBox = document.querySelector("#admin-dash-error");
  const tbody = document.querySelector("#recent-invites-body");

  try {
    const data = await api.dashboard();
    const k = data.kpis || {};
    document.querySelector("#kpi-students").textContent = String(k.total_students ?? 0);
    document.querySelector("#kpi-tpos").textContent = String(k.total_tpos ?? 0);
    document.querySelector("#kpi-coordinators").textContent = String(k.total_coordinators ?? 0);
    document.querySelector("#kpi-invites-total").textContent = String(k.total_invites ?? 0);
    document.querySelector("#kpi-invites-pending").textContent = String(k.pending_invites ?? 0);
    document.querySelector("#kpi-invites-accepted").textContent = String(k.accepted_invites ?? 0);
    document.querySelector("#kpi-invites-expired").textContent = String(k.expired_invites ?? 0);
    document.querySelector("#kpi-invites-revoked").textContent = String(k.revoked_invites ?? 0);

    window.dispatchEvent(
      new CustomEvent("placetrack:admin-notifications-changed", {
        detail: { unread: data.unread_notifications ?? 0 },
      })
    );

    const recent = data.recent_invites || [];
    tbody.innerHTML = recent.length
      ? recent
          .map(
            (inv) => `
          <tr>
            <td>${api.escapeHtml(inv.email)}</td>
            <td><span class="admin-role-chip">${api.escapeHtml(inv.target_role.replaceAll("_", " "))}</span></td>
            <td>${api.escapeHtml(inv.department || "—")}</td>
            <td>${api.escapeHtml(api.formatDateTime(inv.created_at))}</td>
            <td>${api.escapeHtml(api.formatDateTime(inv.expires_at))}</td>
            <td><span class="admin-status-badge admin-status-badge--${inv.status.toLowerCase()}">${api.escapeHtml(inv.status)}</span></td>
          </tr>`
          )
          .join("")
      : '<tr><td colspan="6" style="text-align:center;color:#64748b;padding:28px;">No staff invitations sent yet.</td></tr>';
  } catch (err) {
    errBox.textContent = err.message || "Failed to load Admin dashboard.";
    errBox.hidden = false;
  }
})();
