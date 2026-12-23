(async () => {
  if (!window.PlaceTrackAuth.read().authenticated) return;
  const list = document.querySelector("#interviews-list");
  const empty = document.querySelector("#interviews-empty");
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const badgeClass = (status) => {
    const s = String(status || "").toLowerCase();
    if (s.includes("complete")) return "student-extra-badge--completed";
    if (s.includes("cancel")) return "student-extra-badge--cancelled";
    return "";
  };
  const safeUrl = (v) => {
    const raw = String(v || "").trim();
    return /^https?:\/\//i.test(raw) ? raw : "";
  };
  const fmtDate = (v) => {
    const d = new Date(`${v}T00:00:00`);
    return Number.isNaN(d.getTime()) ? esc(v) : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(d);
  };

  try {
    const rows = await window.PlaceTrackAPI.request("/student/interviews");
    if (!rows.length) {
      empty.hidden = false;
      list.innerHTML = "";
      return;
    }
    empty.hidden = true;
    list.innerHTML = rows.map((iv) => {
      const link = safeUrl(iv.meeting_link);
      const locationText = iv.interview_mode === "Online" ? (link ? "Online meeting" : "Online (link pending)") : (iv.venue || "Venue TBD");
      return `<article class="student-extra-card">
        <div class="student-extra-card__top">
          <div>
            <h3>${esc(iv.interview_round)}</h3>
            <p class="student-extra-card__company">${esc(iv.company)} · ${esc(iv.role)}</p>
          </div>
          <span class="student-extra-badge ${badgeClass(iv.interview_status)}">${esc(iv.interview_status)}</span>
        </div>
        <dl class="student-extra-meta">
          <div><dt>Date &amp; Time</dt><dd>${esc(fmtDate(iv.interview_date))} at ${esc(iv.interview_time)}</dd></div>
          <div><dt>Mode</dt><dd>${esc(iv.interview_mode)}</dd></div>
          <div><dt>Location / Link</dt><dd>${esc(locationText)}</dd></div>
          <div><dt>Result</dt><dd>${esc(iv.interview_result || "Pending")}</dd></div>
        </dl>
        ${iv.additional_instructions ? `<p class="student-extra-note"><strong>Instructions:</strong> ${esc(iv.additional_instructions)}</p>` : ""}
        ${iv.remarks ? `<p class="student-extra-note"><strong>Remarks:</strong> ${esc(iv.remarks)}</p>` : ""}
        ${link ? `<a class="student-extra-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Join Interview</a>` : ""}
      </article>`;
    }).join("");
  } catch (err) {
    empty.hidden = false;
    empty.textContent = err.message || "Could not load interviews.";
  }
})();
