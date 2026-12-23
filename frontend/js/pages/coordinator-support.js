(() => {
  const root = document.querySelector('.tpo-app[data-page="support"]');
  const api = window.CoordinatorAPI;
  if (!root || !api) return;

  const content = document.querySelector("#content");
  const STATUSES = ["Open", "In Progress", "Waiting for Student", "Escalated", "Resolved", "Closed"];
  const CATEGORIES = [
    "Application Issues",
    "Profile Issues",
    "Opportunity Issues",
    "Interview Issues",
    "Technical Issues",
    "General Queries",
  ];
  const PRIORITIES = ["Low", "Medium", "High"];

  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
    );
  const fmtDate = (value) =>
    value
      ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(
          new Date(value)
        )
      : "—";
  const fmtDateTime = (value) =>
    value
      ? new Intl.DateTimeFormat("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(value))
      : "—";
  const statusClass = (value) => value.toLowerCase().replaceAll(" ", "-");
  const priorityClass = (value) => String(value || "medium").toLowerCase();

  const toast = (message) => {
    let node = document.querySelector(".support-toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "support-toast";
      node.setAttribute("role", "status");
      node.setAttribute("aria-live", "polite");
      document.body.append(node);
    }
    node.textContent = message;
    node.classList.add("is-visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove("is-visible"), 3000);
  };

  let summary = { total: 0, open: 0, in_progress: 0, resolved: 0 };
  let tickets = [];

  const renderConversation = (ticket) =>
    (ticket.messages || [])
      .map(
        (m) => `
      <article class="support-message ${m.sender_role === "coordinator" ? "coordinator" : "student"}">
        <div>
          <b>${esc(m.sender_name || (m.sender_role === "coordinator" ? "Coordinator" : ticket.student_name))}</b>
          <time>${fmtDateTime(m.created_at)}</time>
        </div>
        <p>${esc(m.message)}</p>
      </article>`
      )
      .join("");

  const renderHistory = (ticket) =>
    (ticket.history || [])
      .map(
        (item) => `
      <li>
        <i aria-hidden="true"></i>
        <div>
          <b>${esc(item.description)}</b>
          <small>${esc(item.performed_by_name || item.performed_by_role)} · ${fmtDateTime(item.created_at)}</small>
        </div>
      </li>`
      )
      .join("");

  const openDetails = (ticketId) => {
    const ticket = tickets.find(
      (t) => t.ticket_id === String(ticketId) || String(t.id) === String(ticketId)
    );
    if (!ticket) {
      toast("Support request was not found.");
      return;
    }

    const dialog = document.querySelector("#support-detail-dialog");
    const body = document.querySelector("#support-detail-body");
    const messages = ticket.messages || [];

    body.innerHTML = `
      <header class="support-detail-header">
        <div>
          <span class="support-ticket-id">${esc(ticket.ticket_id)}</span>
          <h2>${esc(ticket.subject)}</h2>
          <p>Submitted ${fmtDateTime(ticket.created_at)}</p>
        </div>
        <button type="button" class="support-close" data-close="support-detail-dialog" aria-label="Close dialog">×</button>
      </header>
      <div class="support-detail-grid">
        <section class="support-detail-card">
          <h3>Student Information</h3>
          <dl>
            <div><dt>Name</dt><dd>${esc(ticket.student_name)}</dd></div>
            <div><dt>Student ID</dt><dd>${esc(ticket.student_code || ticket.student_id)}</dd></div>
            <div><dt>College email</dt><dd>${esc(ticket.student_email || "—")}</dd></div>
            <div><dt>Contact number</dt><dd>${esc(ticket.student_phone || "—")}</dd></div>
          </dl>
        </section>
        <section class="support-detail-card">
          <h3>Request Information</h3>
          <dl>
            <div><dt>Category</dt><dd>${esc(ticket.category)}</dd></div>
            <div><dt>Priority</dt><dd><span class="support-priority ${priorityClass(ticket.priority)}">${esc(ticket.priority)}</span></dd></div>
            <div><dt>Status</dt><dd><span class="support-status ${statusClass(ticket.status)}">${esc(ticket.status)}</span></dd></div>
            <div class="support-description"><dt>Description</dt><dd>${esc(ticket.description)}</dd></div>
          </dl>
        </section>
        ${
          ticket.related_application_id || ticket.related_company
            ? `<section class="support-detail-card support-related">
                <h3>Related Record</h3>
                <dl>
                  ${ticket.related_application_id ? `<div><dt>Application ID</dt><dd>${esc(ticket.related_application_id)}</dd></div>` : ""}
                  ${ticket.related_company ? `<div><dt>Company</dt><dd>${esc(ticket.related_company)}</dd></div>` : ""}
                  ${ticket.related_role ? `<div><dt>Job role</dt><dd>${esc(ticket.related_role)}</dd></div>` : ""}
                </dl>
              </section>`
            : ""
        }
      </div>
      <section class="support-conversation">
        <header><h3>Conversation</h3><span>${messages.length} ${messages.length === 1 ? "message" : "messages"}</span></header>
        <div class="support-message-list">${renderConversation(ticket) || '<p class="support-empty-inline">No messages yet.</p>'}</div>
        <form class="support-response-form" id="support-response-form">
          <label for="support-response">Your response</label>
          <textarea id="support-response" name="message" rows="3" maxlength="2000" placeholder="Write a helpful response to the student…" required></textarea>
          <footer><small data-error="message"></small><button class="support-button primary" type="submit">Send Response</button></footer>
        </form>
      </section>
      <section class="support-management">
        <div class="support-status-editor">
          <label for="support-status-select">Update ticket status</label>
          <div>
            <select id="support-status-select">
              ${STATUSES.map((value) => `<option ${ticket.status === value ? "selected" : ""}>${esc(value)}</option>`).join("")}
            </select>
            <button type="button" class="support-button primary" id="save-support-status">Update Status</button>
          </div>
        </div>
        <button type="button" class="support-button escalate" id="open-escalation" ${["Resolved", "Closed"].includes(ticket.status) ? "disabled" : ""}>Escalate to TPO</button>
      </section>
      <section class="support-history">
        <header><h3>Ticket History</h3></header>
        <ol>${renderHistory(ticket)}</ol>
      </section>`;

    dialog.showModal();
    body.querySelectorAll("[data-close]").forEach((button) => (button.onclick = () => dialog.close()));

    body.querySelector("#support-response-form").onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const value = form.elements.message.value.trim();
      if (!value) {
        form.querySelector('[data-error="message"]').textContent = "Enter a response before sending.";
        return;
      }
      try {
        await api.addSupportResponse(ticket.ticket_id, value);
        await loadTickets();
        openDetails(ticket.ticket_id);
        toast("Response added to the conversation.");
      } catch (error) {
        form.querySelector('[data-error="message"]').textContent = error.message;
      }
    };

    body.querySelector("#save-support-status").onclick = async () => {
      try {
        const nextStatus = body.querySelector("#support-status-select").value;
        await api.updateSupportStatus(ticket.ticket_id, nextStatus);
        dialog.close();
        await loadTickets();
        toast(`Status updated to ${nextStatus}.`);
      } catch (error) {
        toast(error.message);
      }
    };

    body.querySelector("#open-escalation").onclick = () => {
      document.querySelector("#support-escalation-context").innerHTML = `<b>${esc(
        ticket.ticket_id
      )} · ${esc(ticket.student_name)}</b><span>${esc(ticket.subject)}</span>`;
      const escForm = document.querySelector("#support-escalation-form");
      escForm.reset();
      escForm.querySelector(".support-form-message").textContent = "";
      escForm.querySelector('[data-error="reason"]').textContent = "";
      dialog.close();
      const escDialog = document.querySelector("#support-escalation-dialog");
      escDialog.dataset.ticketId = ticket.ticket_id;
      escDialog.showModal();
    };
  };

  function renderRows() {
    const query = document.querySelector("#support-search").value.trim().toLowerCase();
    const category = document.querySelector("#support-category").value;
    const priority = document.querySelector("#support-priority").value;
    const status = document.querySelector("#support-status").value;
    const submitted = document.querySelector("#support-date").value;

    const visible = tickets.filter(
      (ticket) =>
        (!query ||
          ticket.ticket_id.toLowerCase().includes(query) ||
          ticket.student_name.toLowerCase().includes(query)) &&
        (!category || ticket.category === category) &&
        (!priority || ticket.priority === priority) &&
        (!status || ticket.status === status) &&
        (!submitted || String(ticket.created_at).slice(0, 10) === submitted)
    );

    document.querySelector("#support-count").textContent = `${visible.length} ${
      visible.length === 1 ? "request" : "requests"
    }`;
    document.querySelector("#support-tbody").innerHTML = visible
      .map(
        (ticket) => `
      <tr>
        <td><b class="support-ticket-id">${esc(ticket.ticket_id)}</b></td>
        <td>${esc(ticket.student_name)}</td>
        <td class="support-subject-cell">${esc(ticket.subject)}</td>
        <td>${esc(ticket.category)}</td>
        <td><span class="support-priority ${priorityClass(ticket.priority)}">${esc(ticket.priority)}</span></td>
        <td>${fmtDate(ticket.created_at)}</td>
        <td><span class="support-status ${statusClass(ticket.status)}">${esc(ticket.status)}</span></td>
        <td><button type="button" class="support-view" data-open-ticket="${esc(ticket.ticket_id)}">View</button></td>
      </tr>`
      )
      .join("");
    document.querySelector("#support-empty").hidden = visible.length > 0;
    document.querySelectorAll("[data-open-ticket]").forEach((button) => {
      button.onclick = () => openDetails(button.dataset.openTicket);
    });
  }

  function renderPage() {
    content.innerHTML = `
      <section class="support-page-heading">
        <h2>Student Support</h2>
        <p>Manage student queries, resolve placement-related issues and track support requests.</p>
      </section>
      <section class="support-kpis" aria-label="Support request summary">
        <article><span class="support-kpi-mark all"><img src="../assets/icons/support.svg" alt=""></span><div><b>${summary.total ?? 0}</b><small>Total Requests</small></div></article>
        <article><span class="support-kpi-mark open"><img src="../assets/icons/notification-unread.svg" alt=""></span><div><b>${summary.open ?? 0}</b><small>Open</small></div></article>
        <article><span class="support-kpi-mark progress"><img src="../assets/icons/applications-review.svg" alt=""></span><div><b>${summary.in_progress ?? 0}</b><small>In Progress</small></div></article>
        <article><span class="support-kpi-mark resolved"><img src="../assets/icons/step-check.svg" alt=""></span><div><b>${summary.resolved ?? 0}</b><small>Resolved</small></div></article>
      </section>
      <section class="support-card">
        <header class="support-card-heading">
          <div><h3>Support Requests</h3><p>Closed requests are included in the Resolved summary.</p></div>
          <span id="support-count">${tickets.length} requests</span>
        </header>
        <div class="support-filters">
          <label class="support-search">
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"></circle><path d="m13.2 13.2 4 4"></path></svg>
            <input id="support-search" type="search" placeholder="Search student or ticket ID" aria-label="Search student or ticket ID">
          </label>
          <select id="support-category" aria-label="Filter by category"><option value="">All categories</option>${CATEGORIES.map((i) => `<option>${esc(i)}</option>`).join("")}</select>
          <select id="support-priority" aria-label="Filter by priority"><option value="">All priorities</option>${PRIORITIES.map((i) => `<option>${esc(i)}</option>`).join("")}</select>
          <select id="support-status" aria-label="Filter by status"><option value="">All statuses</option>${STATUSES.map((i) => `<option>${esc(i)}</option>`).join("")}</select>
          <input id="support-date" type="date" aria-label="Filter by submission date">
        </div>
        <div class="support-table-wrap">
          <table class="support-table">
            <thead><tr><th>Ticket ID</th><th>Student Name</th><th>Subject</th><th>Category</th><th>Priority</th><th>Submitted Date</th><th>Status</th><th>Action</th></tr></thead>
            <tbody id="support-tbody"></tbody>
          </table>
          <div class="support-empty" id="support-empty" hidden><span aria-hidden="true">⌕</span><b>No support requests match these filters</b><small>Try adjusting the search or filter values.</small></div>
        </div>
      </section>
      <dialog class="support-dialog support-detail-dialog" id="support-detail-dialog"><div class="support-dialog-shell" id="support-detail-body"></div></dialog>
      <dialog class="support-dialog support-escalation-dialog" id="support-escalation-dialog">
        <div class="support-dialog-shell">
          <header>
            <div><h2>Escalate to TPO</h2><p>Record the reason and remarks so the TPO cell is notified.</p></div>
            <button type="button" class="support-close" data-close="support-escalation-dialog" aria-label="Close dialog">×</button>
          </header>
          <div class="support-escalation-context" id="support-escalation-context"></div>
          <form id="support-escalation-form" novalidate>
            <label>Escalation reason <textarea name="reason" rows="3" maxlength="800" required></textarea><small data-error="reason"></small></label>
            <label>Additional remarks <textarea name="remarks" rows="3" maxlength="1200"></textarea></label>
            <p class="support-form-message" role="status"></p>
            <footer><button type="button" class="support-button secondary" data-close="support-escalation-dialog">Cancel</button><button type="submit" class="support-button primary">Confirm Escalation</button></footer>
          </form>
        </div>
      </dialog>`;

    ["support-search", "support-category", "support-priority", "support-status", "support-date"].forEach((id) =>
      document.querySelector(`#${id}`).addEventListener(id === "support-search" ? "input" : "change", renderRows)
    );
    document.querySelectorAll('[data-close="support-escalation-dialog"]').forEach((btn) => {
      btn.onclick = () => document.querySelector("#support-escalation-dialog").close();
    });
    document.querySelector("#support-escalation-form").onsubmit = async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const reason = form.elements.reason.value.trim();
      const remarks = form.elements.remarks.value.trim();
      form.querySelector('[data-error="reason"]').textContent = "";
      if (!reason) {
        form.querySelector('[data-error="reason"]').textContent = "An escalation reason is required.";
        return;
      }
      try {
        const ticketId = document.querySelector("#support-escalation-dialog").dataset.ticketId;
        await api.escalateSupportTicket(ticketId, reason, remarks);
        document.querySelector("#support-escalation-dialog").close();
        await loadTickets();
        toast("Escalation recorded and TPO notified.");
      } catch (error) {
        form.querySelector(".support-form-message").textContent = error.message;
      }
    };
    renderRows();
  }

  async function loadTickets() {
    try {
      const res = await api.supportTickets();
      summary = res.summary || {};
      tickets = res.items || [];
      renderPage();
      const queryId = new URLSearchParams(window.location.search).get("queryId");
      if (queryId && !document.querySelector("#support-detail-dialog")?.open) {
        const match = tickets.find(
          (t) => t.ticket_id === queryId || String(t.id) === String(queryId)
        );
        if (match) openDetails(match.ticket_id);
      }
    } catch (err) {
      content.innerHTML = `<div class="tpo-alert-error">${esc(err.message || "Unable to load support tickets.")}</div>`;
    }
  }

  content.innerHTML = '<p style="padding:24px;color:#64748b;">Loading support requests...</p>';
  loadTickets();
})();
