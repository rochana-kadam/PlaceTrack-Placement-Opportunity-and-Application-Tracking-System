(() => {
  const api = window.PlaceTrackTpoApi;
  const shell = window.PlaceTrackTpoShell;
  if (!api || !shell) return;

  const state = {
    search: "",
    entity_type: "",
    page: 1,
    page_size: 10,
  };

  const searchInput = document.querySelector("#audit-search");
  const entitySelect = document.querySelector("#audit-entity");
  const errorBox = document.querySelector("#audit-error");

  function actionClass(action = "") {
    const up = action.toUpperCase();
    if (up.includes("DELETE")) return "tpo-action-badge is-delete";
    if (up.includes("CREATE") || up.includes("ADD")) return "tpo-action-badge is-create";
    if (up.includes("VERIFY")) return "tpo-action-badge is-verify";
    return "tpo-action-badge";
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  async function fetchLogs() {
    try {
      const res = await api.listAuditLogs(state);
      if (errorBox) errorBox.hidden = true;
      document.querySelector("#audit-total-chip").textContent = `${res.total ?? 0} events logged`;

      const items = res.items || [];
      const tbody = document.querySelector("#audit-tbody");
      tbody.innerHTML = items.length
        ? items
            .map(
              (log) => `
            <tr>
              <td style="white-space:nowrap;color:#64748b;font-size:12px;">${formatDateTime(log.created_at)}</td>
              <td>
                <strong>${api.escapeHtml(log.actor_name)}</strong><br>
                <small style="color:#64748b;">${api.escapeHtml(log.actor_email || "")}</small>
              </td>
              <td><span class="${actionClass(log.action)}">${api.escapeHtml(log.action)}</span></td>
              <td><span class="tpo-entity-tag">${api.escapeHtml(log.entity_type)}#${log.entity_id ?? "—"}</span></td>
              <td style="color:#475569;">${api.escapeHtml(log.details)}</td>
            </tr>`
            )
            .join("")
        : '<tr><td colspan="5" class="tpo-empty-box">No audit log entries match your filter.</td></tr>';

      shell.renderPagination(
        document.querySelector("#audit-pagination"),
        {
          total: res.total || 0,
          page: res.page || state.page,
          page_size: res.page_size || state.page_size,
          total_pages: res.total_pages || 1,
          label: "events",
        },
        (next) => {
          state.page = next;
          fetchLogs();
        },
        (size) => {
          state.page_size = size;
          state.page = 1;
          fetchLogs();
        }
      );
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Unable to load audit logs.";
        errorBox.hidden = false;
      }
    }
  }

  searchInput?.addEventListener("input", () => {
    state.search = searchInput.value;
    state.page = 1;
    fetchLogs();
  });

  entitySelect?.addEventListener("change", () => {
    state.entity_type = entitySelect.value;
    state.page = 1;
    fetchLogs();
  });

  document.querySelector("#export-audit-csv-btn")?.addEventListener("click", async () => {
    try {
      const blob = await api.exportAuditLogsCsv({
        search: state.search,
        entity_type: state.entity_type || "All",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "tpo_audit_logs.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      api.showToast("Exported audit log CSV.");
    } catch (err) {
      api.showToast(err.message || "Unable to export audit logs.", "error");
    }
  });

  fetchLogs();
})();
