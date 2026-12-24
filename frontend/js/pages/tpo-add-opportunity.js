(() => {
  const api = window.PlaceTrackTpoApi;
  if (!api) return;

  const editId = new URLSearchParams(window.location.search).get("id");
  const skills = [];
  const form = document.querySelector("#opp-editor-form");
  const errorBox = document.querySelector("#opp-form-error");
  const publishModal = document.querySelector("#confirm-publish-modal");

  function renderSkills() {
    const list = document.querySelector("#opp-skills-list");
    if (!list) return;
    list.innerHTML = skills.length
      ? skills
          .map(
            (skill, idx) => `
        <span class="tpo-chip">
          ${api.escapeHtml(skill)}
          <button type="button" data-remove-skill="${idx}" aria-label="Remove ${api.escapeHtml(skill)}">×</button>
        </span>`
          )
          .join("")
      : '<span style="color:#64748b;font-size:12px;">No required skills added yet.</span>';
  }

  function addSkill() {
    const input = document.querySelector("#new-skill-input");
    const val = input?.value.trim();
    if (!val) return;
    if (!skills.includes(val)) skills.push(val);
    input.value = "";
    renderSkills();
  }

  function collectPayload(statusOverride) {
    const courses = [...document.querySelectorAll('#opp-courses-box input[type="checkbox"]:checked')].map(
      (cb) => cb.value
    );
    return {
      company_name: document.querySelector("#opp-company").value.trim(),
      title: document.querySelector("#opp-title").value.trim(),
      job_type: document.querySelector("#opp-type").value,
      work_mode: document.querySelector("#opp-work-mode").value || "On-site",
      location: document.querySelector("#opp-location").value.trim(),
      salary_package: document.querySelector("#opp-salary").value.trim(),
      deadline: document.querySelector("#opp-deadline").value,
      external_link: document.querySelector("#opp-link").value.trim(),
      description: document.querySelector("#opp-desc").value.trim(),
      instructions: document.querySelector("#opp-instructions").value.trim(),
      min_10th_pct: Number(document.querySelector("#opp-10th").value || 0),
      min_12th_pct: Number(document.querySelector("#opp-12th").value || 0),
      min_grad_pct: Number(document.querySelector("#opp-grad").value || 0),
      eligible_courses: courses,
      required_skills: [...skills],
      status: statusOverride,
    };
  }

  function validate(payload) {
    if (!payload.company_name || !payload.title || !payload.job_type || !payload.location || !payload.deadline) {
      return "Please complete all required company, job title, type, location, and deadline fields.";
    }
    if (!payload.external_link.startsWith("https://")) {
      return "External application URL must begin with https://.";
    }
    for (const [label, num] of [
      ["10th %", payload.min_10th_pct],
      ["12th %", payload.min_12th_pct],
      ["Graduation %", payload.min_grad_pct],
    ]) {
      if (Number.isNaN(num) || num < 0 || num > 100) return `${label} must be between 0 and 100.`;
    }
    return "";
  }

  async function submitOpportunity(statusValue) {
    const payload = collectPayload(statusValue);
    const err = validate(payload);
    if (err) {
      errorBox.textContent = err;
      errorBox.hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    errorBox.hidden = true;
    try {
      if (editId) {
        await api.updateOpportunity(editId, payload);
        api.showToast("Opportunity updated successfully.");
      } else {
        await api.createOpportunity(payload);
        api.showToast(`Opportunity saved as ${statusValue}.`);
      }
      window.location.href = "tpo-opportunities.html";
    } catch (apiErr) {
      errorBox.textContent = apiErr.message || "Unable to save opportunity.";
      errorBox.hidden = false;
    }
  }

  document.querySelector("#add-skill-btn")?.addEventListener("click", addSkill);
  document.querySelector("#new-skill-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addSkill();
    }
  });

  document.querySelector("#opp-skills-list")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-remove-skill]");
    if (!btn) return;
    skills.splice(Number(btn.dataset.removeSkill), 1);
    renderSkills();
  });

  document.querySelector("#save-draft-btn")?.addEventListener("click", () => {
    submitOpportunity("Draft");
  });

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = validate(collectPayload("Active"));
    if (err) {
      errorBox.textContent = err;
      errorBox.hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (publishModal) publishModal.hidden = false;
  });

  document.querySelector("#cancel-publish-btn")?.addEventListener("click", () => {
    if (publishModal) publishModal.hidden = true;
  });

  document.querySelector("#confirm-publish-btn")?.addEventListener("click", async () => {
    if (publishModal) publishModal.hidden = true;
    await submitOpportunity("Active");
  });

  form?.addEventListener("input", () => {
    if (errorBox && !errorBox.hidden) errorBox.hidden = true;
  });

  // Load companies autocomplete, dynamic courses, and edit data if editing
  api.listCompanies()
    .then((companies) => {
      const dl = document.querySelector("#partner-companies-datalist");
      if (dl && Array.isArray(companies)) {
        dl.innerHTML = companies.map((c) => `<option value="${api.escapeHtml(c.name)}"></option>`).join("");
      }
    })
    .catch(() => {});

  function syncCourseCheckboxes(extraCourses = []) {
    const box = document.querySelector("#opp-courses-box");
    if (!box || !Array.isArray(extraCourses)) return;
    const existing = new Set(
      [...box.querySelectorAll('input[type="checkbox"]')].map((cb) => cb.value)
    );
    extraCourses.forEach((course) => {
      if (course && !existing.has(course)) {
        box.insertAdjacentHTML(
          "beforeend",
          `<label><input type="checkbox" value="${api.escapeHtml(course)}" /> ${api.escapeHtml(course)}</label>`
        );
      }
    });
  }

  const coursesReady = api
    .listStudents({ page_size: 1 })
    .then((res) => syncCourseCheckboxes(res.courses || []))
    .catch(() => {});

  if (editId) {
    document.querySelector("#opp-form-heading").textContent = "Edit Opportunity";
    Promise.all([coursesReady, api.getOpportunity(editId)])
      .then(([, opp]) => {
        document.querySelector("#opp-company").value = opp.company_name || "";
        document.querySelector("#opp-title").value = opp.title || "";
        document.querySelector("#opp-type").value = opp.job_type || "";
        document.querySelector("#opp-work-mode").value = opp.work_mode || "On-site";
        document.querySelector("#opp-location").value = opp.location || "";
        document.querySelector("#opp-salary").value = opp.salary_package || "";
        document.querySelector("#opp-deadline").value = opp.deadline || "";
        document.querySelector("#opp-link").value = opp.external_link || "";
        document.querySelector("#opp-desc").value = opp.description || "";
        document.querySelector("#opp-instructions").value = opp.instructions || "";
        document.querySelector("#opp-10th").value = opp.min_10th_pct ?? 60;
        document.querySelector("#opp-12th").value = opp.min_12th_pct ?? 60;
        document.querySelector("#opp-grad").value = opp.min_grad_pct ?? 65;

        syncCourseCheckboxes(opp.eligible_courses || []);
        const eligibleSet = new Set(opp.eligible_courses || []);
        document.querySelectorAll('#opp-courses-box input[type="checkbox"]').forEach((cb) => {
          cb.checked = eligibleSet.has(cb.value);
        });
        skills.splice(0, skills.length, ...(opp.required_skills || []));
        renderSkills();
      })
      .catch((err) => {
        errorBox.textContent = err.message || "Unable to load opportunity details.";
        errorBox.hidden = false;
      });
  }

  renderSkills();
})();
