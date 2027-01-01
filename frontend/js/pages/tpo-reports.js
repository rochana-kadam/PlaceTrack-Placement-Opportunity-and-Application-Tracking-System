(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const STAGE_COLORS = {
    Applied: "#315e91",
    "Under Review": "#64748b",
    Shortlisted: "#7455a8",
    Assessment: "#63a28a",
    Interview: "#c8a94d",
    Selected: "#28795f",
    Rejected: "#c46c80",
    Withdrawn: "#94a3b8",
  };
  const COURSE_COLORS = ["#315e91", "#4b7bb0", "#769ec7"];

  const yearSelect = document.querySelector("#rep-year");
  const placementSelect = document.querySelector("#rep-placement-status");
  const errorBox = document.querySelector("#reports-error");
  const placedCard = document.querySelector("#rep-placed-card");

  function renderDonut(dist, totalApps) {
    const svg = document.querySelector("#rep-donut-svg");
    const legend = document.querySelector("#rep-donut-legend");
    const centerVal = document.querySelector("#rep-donut-val");
    const centerLbl = document.querySelector("#rep-donut-lbl");
    if (!svg || !legend) return;

    const r = 58;
    const c = 2 * Math.PI * r;
    let offset = 0;

    centerVal.textContent = totalApps.toLocaleString();
    centerLbl.textContent = "Applications";

    const segs = dist.map((item) => {
      const frac = totalApps > 0 ? item.count / totalApps : 0;
      const dash = frac * c;
      const seg = {
        ...item,
        pct: totalApps > 0 ? Math.round(frac * 100) : 0,
        dash,
        offset: -offset,
        color: STAGE_COLORS[item.stage] || "#315e91",
      };
      offset += dash;
      return seg;
    });

    svg.innerHTML = `
      <circle cx="72" cy="72" r="${r}" fill="none" stroke="#eef2f6" stroke-width="16"></circle>
      ${segs
        .filter((s) => s.dash > 0)
        .map(
          (s) =>
            `<circle cx="72" cy="72" r="${r}" fill="none" stroke="${s.color}" stroke-width="16" stroke-dasharray="${s.dash} ${c}" stroke-dashoffset="${s.offset}" data-stage-seg="${api.escapeHtml(s.stage)}" style="cursor:pointer;"></circle>`
        )
        .join("")}`;

    legend.innerHTML = segs
      .map(
        (s) => `
      <button class="tpo-legend-btn" type="button" data-stage-seg="${api.escapeHtml(s.stage)}">
        <span><i class="tpo-legend-dot" style="background:${s.color};"></i>${api.escapeHtml(s.stage)}</span>
        <strong>${s.count} (${s.pct}%)</strong>
      </button>`
      )
      .join("");

    document.querySelectorAll("[data-stage-seg]").forEach((el) => {
      const seg = segs.find((s) => s.stage === el.dataset.stageSeg);
      el.addEventListener("mouseenter", () => {
        if (!seg) return;
        centerVal.textContent = seg.count;
        centerLbl.textContent = `${seg.stage} (${seg.pct}%)`;
      });
      el.addEventListener("mouseleave", () => {
        centerVal.textContent = totalApps.toLocaleString();
        centerLbl.textContent = "Applications";
      });
      el.addEventListener("click", () => {
        window.location.href = `tpo-applications.html?status=${encodeURIComponent(el.dataset.stageSeg)}`;
      });
    });
  }

  function renderCourses(courseWise) {
    const box = document.querySelector("#rep-course-bars");
    if (!box) return;
    const maxVal = Math.max(4, ...courseWise.map((c) => c.placed_count || 0));
    box.innerHTML = courseWise
      .map((item, idx) => {
        const h = Math.max(item.placed_count > 0 ? 14 : 4, Math.round((item.placed_count / maxVal) * 108));
        return `
        <div class="tpo-course-col">
          <strong style="font-size:12px;">${item.placed_count}</strong>
          <div class="tpo-course-fill" style="height:${h}px;background:${COURSE_COLORS[idx % COURSE_COLORS.length]};"></div>
          <small style="font-size:12px;color:#475569;">${api.escapeHtml(item.course)}</small>
        </div>`;
      })
      .join("");
  }

  function renderCompanies(companyWise) {
    const box = document.querySelector("#rep-company-bars");
    if (!box) return;
    if (!companyWise.length) {
      box.innerHTML = '<p class="tpo-empty-box">No company selections recorded yet.</p>';
      return;
    }
    const maxVal = Math.max(4, ...companyWise.map((c) => c.selected_count || 0));
    box.innerHTML = companyWise
      .map((item, idx) => {
        const pct = Math.max(8, Math.round((item.selected_count / maxVal) * 100));
        return `
        <div class="tpo-comp-row">
          <span>${api.escapeHtml(item.company_name)}</span>
          <div class="tpo-comp-track">
            <div class="tpo-comp-fill" style="width:${pct}%;background:${idx === 0 ? "#315e91" : "#638aae"};"></div>
            <strong>${item.selected_count}</strong>
          </div>
        </div>`;
      })
      .join("");
  }

  function renderTrends(trends) {
    const box = document.querySelector("#rep-trend-chart");
    if (!box) return;
    const maxVal = Math.max(4, ...trends.map((t) => t.placed_count || 0));
    const w = 440;
    const h = 104;
    const pts = trends.map((t, i) => ({
      ...t,
      x: trends.length > 1 ? (i / (trends.length - 1)) * w : w / 2,
      y: h - (t.placed_count / maxVal) * (h - 16) - 8,
    }));
    const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");
    const area = pts.length > 1 ? `0,${h} ${poly} ${pts[pts.length - 1].x},${h}` : "";

    box.innerHTML = `
      <svg viewBox="-18 -14 ${w + 36} ${h + 24}" style="width:100%;height:130px;">
        ${[0, 0.25, 0.5, 0.75, 1]
          .map((r) => `<line x1="0" y1="${r * h}" x2="${w}" y2="${r * h}" stroke="#e8eef5" stroke-width="1"/>`)
          .join("")}
        ${area ? `<polygon fill="#315e9114" points="${area}"/>` : ""}
        ${pts.length > 1 ? `<polyline fill="none" stroke="#315e91" stroke-width="2.5" points="${poly}"/>` : ""}
        ${pts
          .map(
            (p) => `
          <g data-trend-month="${api.escapeHtml(p.month)}" data-trend-val="${p.placed_count}" style="cursor:pointer;">
            <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#315e91" stroke="#fff" stroke-width="1.5"/>
            <text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="11" font-weight="600" fill="#315e91">${p.placed_count}</text>
          </g>`
          )
          .join("")}
      </svg>
      <div style="display:flex;justify-content:space-between;padding:0 8px;font-size:11px;color:#64748b;">
        ${trends.map((t) => `<span>${api.escapeHtml(t.month)}</span>`).join("")}
      </div>`;

    const hoverLabel = document.querySelector("#rep-trend-hover");
    box.querySelectorAll("[data-trend-month]").forEach((g) => {
      g.addEventListener("mouseenter", () => {
        if (hoverLabel) hoverLabel.textContent = `${g.dataset.trendMonth}: ${g.dataset.trendVal} placed`;
      });
      g.addEventListener("mouseleave", () => {
        if (hoverLabel) hoverLabel.textContent = "Placed students by month";
      });
    });
  }

  function renderAnalyticsSummary(ana) {
    const host = document.querySelector("#rep-analytics-meta");
    if (!host || !ana) return;
    const modeChips = (ana.work_mode_breakdown || []).map(
      (m) => `<span class="tpo-analytics-chip"><strong>${api.escapeHtml(m.work_mode)}:</strong> ${m.opportunities_count} roles / ${m.applications_count} apps</span>`
    );
    const courseChips = (ana.course_conversion || []).map(
      (c) => `<span class="tpo-analytics-chip"><strong>${api.escapeHtml(c.course)}:</strong> ${c.placed_students}/${c.eligible_students} placed (${c.conversion_rate}%)</span>`
    );
    host.innerHTML = [
      `<span class="tpo-analytics-chip"><strong>Role Mix:</strong> ${ana.full_time_count ?? 0} Full-time · ${ana.internship_count ?? 0} Internship</span>`,
      ...modeChips,
      ...courseChips,
    ].join("");
  }

  document.querySelector("#print-reports-btn")?.addEventListener("click", () => window.print());

  function syncYearOptions(years, current) {
    if (!yearSelect || !Array.isArray(years) || !years.length) return;
    const merged = Array.from(new Set(years.filter((yr) => yr && yr !== "All Years")));
    yearSelect.innerHTML = merged
      .map((yr) => `<option value="${api.escapeHtml(yr)}">${api.escapeHtml(yr)}</option>`)
      .join("");
    yearSelect.value = merged.includes(current) ? current : merged[0];
  }

  function renderYearSummary(rows, activeYear) {
    const tbody = document.querySelector("#rep-year-summary-body");
    if (!tbody) return;
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="tpo-empty-box">No academic year records found.</td></tr>';
      return;
    }
    tbody.innerHTML = rows
      .map(
        (item) => `
      <tr class="tpo-year-row ${item.academic_year === activeYear ? "is-active" : ""}" data-year-pick="${api.escapeHtml(item.academic_year)}">
        <td><strong>${api.escapeHtml(item.academic_year)}</strong></td>
        <td>${item.total_students}</td>
        <td>${item.eligible_students}</td>
        <td><span class="tpo-pill tpo-pill--placed">${item.placed_students}</span></td>
        <td>${item.not_placed_students}</td>
        <td><strong>${item.placement_rate}%</strong></td>
      </tr>`
      )
      .join("");

    tbody.querySelectorAll("[data-year-pick]").forEach((row) => {
      row.addEventListener("click", () => {
        if (!yearSelect) return;
        const yr = row.dataset.yearPick;
        if (![...yearSelect.options].some((o) => o.value === yr)) {
          yearSelect.insertAdjacentHTML("afterbegin", `<option value="${api.escapeHtml(yr)}">${api.escapeHtml(yr)}</option>`);
        }
        yearSelect.value = yr;
        loadReports();
      });
    });
  }

  function renderPlacedStudentsList(rows, selectedStatus, selectedYear) {
    const tbody = document.querySelector("#rep-students-body");
    const titleEl = document.querySelector("#rep-students-title");
    const countEl = document.querySelector("#rep-students-count");
    if (!tbody) return;
    const labelMap = {
      Placed: "Placed Students List",
      "Not Placed": "Not Placed Students List",
      All: "All Students Placement List",
    };
    if (titleEl) titleEl.textContent = labelMap[selectedStatus] || "Placed Students List";
    if (countEl) {
      countEl.textContent = `${rows.length} student${rows.length === 1 ? "" : "s"} (${selectedStatus} · ${selectedYear})`;
    }
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="tpo-empty-box">No students match the selected Academic Year and Placement filter.</td></tr>';
      return;
    }
    tbody.innerHTML = rows
      .map(
        (s) => `
      <tr>
        <td><code>${api.escapeHtml(s.student_code)}</code></td>
        <td>
          <strong>${api.escapeHtml(s.name)}</strong>
          <div style="font-size:11px;color:#64748b;">${api.escapeHtml(s.email)}</div>
        </td>
        <td>${api.escapeHtml(s.course)}</td>
        <td>${api.escapeHtml(s.academic_year)}</td>
        <td>${Number(s.grad_pct || 0).toFixed(1)}%</td>
        <td><span class="${api.pillClass(s.placement_status === "Placed" ? "Placed" : "Pending")}">${api.escapeHtml(s.placement_status)}</span></td>
        <td>${api.escapeHtml(s.placed_company || "—")}</td>
        <td>${api.escapeHtml(s.placed_month || "—")}</td>
      </tr>`
      )
      .join("");
  }

  async function loadReports() {
    try {
      const selectedYear = yearSelect?.value || "2026–2027";
      const selectedPlacement = placementSelect?.value || "Placed";
      const res = await api.getReports(selectedYear, selectedPlacement);
      if (errorBox) errorBox.hidden = true;
      syncYearOptions(res.available_academic_years, res.academic_year || selectedYear);
      const kpis = res.kpis || {};
      document.querySelector("#rep-total-stu").textContent = (kpis.total_registered_students ?? 0).toLocaleString();
      document.querySelector("#rep-elig-stu").textContent = (kpis.eligible_students ?? 0).toLocaleString();
      document.querySelector("#rep-placed-stu").textContent = (kpis.students_placed ?? 0).toLocaleString();
      document.querySelector("#rep-rate").textContent = `${kpis.placement_rate ?? 0}%`;

      renderDonut(res.status_distribution || [], res.total_applications || 0);
      renderCourses(res.course_wise || []);
      renderCompanies(res.company_wise || []);
      renderTrends(res.monthly_trends || []);
      renderYearSummary(res.academic_year_wise || [], res.academic_year || selectedYear);
      renderPlacedStudentsList(
        res.placed_students_list || [],
        res.placement_status || selectedPlacement,
        res.academic_year || selectedYear
      );
      api.getReportAnalytics?.(selectedYear)
        .then((ana) => renderAnalyticsSummary(ana))
        .catch(() => {});
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message || "Unable to load placement reports.";
        errorBox.hidden = false;
      }
    }
  }

  yearSelect?.addEventListener("change", loadReports);
  placementSelect?.addEventListener("change", loadReports);

  const jumpToPlacedList = () => {
    if (placementSelect && placementSelect.value !== "Placed") {
      placementSelect.value = "Placed";
      loadReports();
    }
    document.querySelector("#rep-students-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  placedCard?.addEventListener("click", jumpToPlacedList);
  placedCard?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      jumpToPlacedList();
    }
  });

  async function triggerExport(type, btn, placementFilter) {
    if (btn) btn.disabled = true;
    try {
      const yr = yearSelect?.value || "2026–2027";
      const blob = await api.exportReportCsv(type, yr, placementFilter);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${type}_placement_report.csv`;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      api.showToast(`Exported ${type} CSV report.`);
    } catch {
      api.showToast("Unable to export report CSV.", "error");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.querySelector("#rep-export-filtered-btn")?.addEventListener("click", (e) => {
    triggerExport("students", e.currentTarget, placementSelect?.value || "Placed");
  });

  document.querySelectorAll("[data-export]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const type = btn.dataset.export;
      const pStatus = type === "students" ? (placementSelect?.value || "All") : "All";
      triggerExport(type, btn, pStatus);
    });
  });

  api.getSettings()
    .then((settings) => {
      const defYear = settings?.admin_preferences?.default_academic_year;
      if (defYear && yearSelect) {
        if (![...yearSelect.options].some((opt) => opt.value === defYear)) {
          yearSelect.insertAdjacentHTML(
            "afterbegin",
            `<option value="${api.escapeHtml(defYear)}">${api.escapeHtml(defYear)}</option>`
          );
        }
        yearSelect.value = defYear;
      }
    })
    .catch(() => {})
    .finally(() => loadReports());
})();
