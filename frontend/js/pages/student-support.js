(async () => {
  if (!window.PlaceTrackAuth.read().authenticated) return;
  const listEl = document.querySelector("#support-tickets-list");
  const emptyEl = document.querySelector("#support-empty");
  const form = document.querySelector("#support-form");
  const statusEl = document.querySelector("#support-status");
  const appSelect = document.querySelector("#support-application");
  const submitBtn = document.querySelector("#support-submit");
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const badgeClass = (status) => {
    const s = String(status || "").toLowerCase();
    if (s.includes("resolv")) return "student-extra-badge--resolved";
    if (s.includes("wait")) return "student-extra-badge--waiting";
    if (s.includes("progress")) return "student-extra-badge--in-progress";
    if (s.includes("clos")) return "student-extra-badge--closed";
    return "";
  };
  const showStatus = (msg, isError = false) => {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", isError);
    statusEl.hidden = false;
  };

  async function loadApplications() {
    try {
      const apps = await window.PlaceTrackAPI.applications();
      apps.forEach((a) => {
        const opt = document.createElement("option");
        opt.value = String(a.id);
        opt.textContent = `${a.company} — ${a.job_title}`;
        appSelect.append(opt);
      });
    } catch {}
  }

  async function loadTickets() {
    try {
      const tickets = await window.PlaceTrackAPI.request("/student/support");
      emptyEl.hidden = tickets.length > 0;
      listEl.innerHTML = tickets.map((t) => `
        <article class="support-ticket" data-ticket-id="${esc(t.id)}">
          <div class="student-extra-card__top">
            <div>
              <h3>${esc(t.subject)}</h3>
              <p class="student-extra-card__company">${esc(t.ticket_code)} · ${esc(t.category)} · ${esc(t.priority)} priority</p>
            </div>
            <span class="student-extra-badge ${badgeClass(t.status)}">${esc(t.status)}</span>
          </div>
          <div class="support-ticket__thread">
            ${(t.messages || []).map((m) => `
              <div class="support-msg ${m.sender_role === "coordinator" ? "support-msg--coordinator" : ""}">
                <strong>${esc(m.sender_name)} (${esc(m.sender_role)})</strong>
                <p>${esc(m.message)}</p>
              </div>`).join("")}
          </div>
          <form class="support-reply-form" data-reply-form="${esc(t.id)}">
            <input type="text" name="message" placeholder="Write a reply..." maxlength="3000" required aria-label="Reply to ${esc(t.ticket_code)}">
            <button type="submit">Send</button>
          </form>
        </article>`).join("");
    } catch (err) {
      emptyEl.hidden = false;
      emptyEl.textContent = err.message || "Could not load support tickets.";
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submitBtn.disabled = true;
    statusEl.hidden = true;
    try {
      const relatedApp = appSelect.value ? Number(appSelect.value) : null;
      await window.PlaceTrackAPI.request("/student/support", {
        method: "POST",
        body: JSON.stringify({
          subject: document.querySelector("#support-subject").value.trim(),
          category: document.querySelector("#support-category").value,
          priority: document.querySelector("#support-priority").value,
          description: document.querySelector("#support-description").value.trim(),
          related_application_id: relatedApp,
        }),
      });
      form.reset();
      showStatus("Support ticket submitted.");
      await loadTickets();
    } catch (err) {
      showStatus(err.message || "Could not submit ticket.", true);
    } finally {
      submitBtn.disabled = false;
    }
  });

  listEl.addEventListener("submit", async (event) => {
    const replyForm = event.target.closest("[data-reply-form]");
    if (!replyForm) return;
    event.preventDefault();
    const input = replyForm.querySelector('input[name="message"]');
    const message = input.value.trim();
    if (!message) return;
    const btn = replyForm.querySelector("button");
    btn.disabled = true;
    try {
      await window.PlaceTrackAPI.request(`/student/support/${replyForm.dataset.replyForm}/messages`, {
        method: "POST",
        body: JSON.stringify({ message }),
      });
      input.value = "";
      await loadTickets();
    } catch (err) {
      showStatus(err.message || "Could not send reply.", true);
    } finally {
      btn.disabled = false;
    }
  });

  await Promise.all([loadApplications(), loadTickets()]);
})();
