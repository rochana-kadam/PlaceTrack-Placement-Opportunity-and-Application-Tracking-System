(async () => {
  if (!window.PlaceTrackAuth.requireStudentSession()) return;
  const form = document.querySelector(".skills-form");
  const status = document.querySelector(".skills-status");
  const show = (message, error = false) => {
    status.textContent = message;
    status.classList.add("is-visible");
    status.classList.toggle("is-error", error);
  };
  window.PlaceTrackAPI.profile().then(profile => {
    const name = document.querySelector(".account-button__text strong");
    if (name) name.textContent = profile.full_name;
  }).catch(() => {});
  window.PlaceTrackAPI.asset("/student/profile/photo").then(url => {
    const avatar = document.querySelector(".top-avatar");
    if (avatar) avatar.src = url;
  }).catch(() => {});

  const groups = {
    technicalSkills: document.querySelector("#technical-skills-tags"),
    programmingLanguages: document.querySelector("#programming-languages-tags"),
    softSkills: document.querySelector("#soft-skills-tags"),
  };
  const [skills, certifications, projects] = await Promise.all([
    PlaceTrackAPI.skills(), PlaceTrackAPI.certifications(), PlaceTrackAPI.projects(),
  ]);
  const values = {
    technicalSkills: skills.filter(x => x.category === "technicalSkills").map(x => x.name),
    programmingLanguages: skills.filter(x => x.category === "programmingLanguages").map(x => x.name),
    softSkills: skills.filter(x => x.category === "softSkills").map(x => x.name),
    certifications: certifications.map(x => ({ ...x, detail: x.issuer, url: x.credential_url })),
    projects: projects.map(x => ({ ...x, detail: x.technologies || x.description, url: x.project_url })),
  };
  const saveGroup = async (category) => PlaceTrackAPI.setSkills(category, values[category]);
  const saveGroups = async () => {
    for (const category of Object.keys(groups)) {
      await saveGroup(category);
    }
  };
  const completion = () => {
    if (window.PlaceTrackProfileCompletion) {
      return window.PlaceTrackProfileCompletion.refresh();
    }
    const count = Math.min(4, (PlaceTrackProfile.read().savedSections || []).length);
    const percent = Math.round(count / 4 * 100);
    document.querySelector("#completion-percent").textContent = `${percent}%`;
    document.querySelector("#completion-sections").textContent = `${count} of 4 sections saved`;
    document.querySelector("#completion-fill").style.width = `${percent}%`;
    document.querySelector(".completion-track").setAttribute("aria-valuenow", String(percent));
    return Promise.resolve();
  };
  function renderSkills() {
    Object.entries(groups).forEach(([category, host]) => {
      host.replaceChildren();
      values[category].forEach((name, index) => {
        const tag = document.createElement("span"), text = document.createElement("span"), remove = document.createElement("button");
        tag.className = "skill-tag"; text.textContent = name; remove.type = "button"; remove.textContent = "×";
        remove.setAttribute("aria-label", `Remove ${name}`);
        remove.addEventListener("click", async () => {
          const old = values[category].splice(index, 1)[0];
          try { await saveGroup(category); renderSkills(); } catch (error) { values[category].splice(index, 0, old); show(error.message, true); }
        });
        tag.append(text, remove); host.append(tag);
      });
    });
  }
  function clearGroupError(category) {
    const error = document.querySelector(`[data-error-for="${category}"]`);
    if (error) {
      error.textContent = "";
      error.classList.remove("is-visible");
    }
  }

  function showGroupError(category, message) {
    const error = document.querySelector(`[data-error-for="${category}"]`);
    if (error) {
      error.textContent = message;
      error.classList.add("is-visible");
    }
  }

  async function addSkill(category, button) {
    const wrap = button.closest(".tag-input");
    const existingInput = wrap.querySelector(".skill-entry-input");
    if (existingInput) {
      existingInput.focus();
      return;
    }
    clearGroupError(category);
    const input = document.createElement("input");
    input.type = "text";
    input.className = "skill-entry-input";
    input.maxLength = 100;
    const labels = {
      technicalSkills: "Add technical skill",
      programmingLanguages: "Add programming language",
      softSkills: "Add soft skill",
    };
    input.placeholder = "Type and press Enter";
    input.setAttribute("aria-label", labels[category] || "Add skill");
    button.before(input);
    input.focus();

    let done = false;
    let reopenAfterSave = false;

    const cleanup = () => {
      done = true;
      input.remove();
    };

    const commit = async (reopen = false) => {
      if (done) return;
      const name = input.value.trim();
      if (!name) {
        clearGroupError(category);
        cleanup();
        return;
      }
      if (values[category].some((value) => value.toLowerCase() === name.toLowerCase())) {
        showGroupError(category, "That entry is already in this list.");
        input.focus();
        input.select();
        return;
      }
      done = true;
      reopenAfterSave = reopen;
      clearGroupError(category);
      input.disabled = true;
      values[category].push(name);
      try {
        await saveGroup(category);
        renderSkills();
        cleanup();
        if (reopenAfterSave) addSkill(category, button);
      } catch (error) {
        values[category].pop();
        done = false;
        reopenAfterSave = false;
        input.disabled = false;
        show(error.message, true);
        input.focus();
      }
    };

    input.addEventListener("input", () => clearGroupError(category));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commit(true);
      } else if (event.key === "Escape") {
        event.preventDefault();
        clearGroupError(category);
        cleanup();
        button.focus();
      }
    });
    input.addEventListener("blur", () => {
      if (!done && !reopenAfterSave) commit(false);
    });
  }
  Object.keys(groups).forEach((key) => {
    const button = document.querySelector(`[data-add-skill="${key}"]`);
    button.addEventListener("click", (event) => addSkill(key, event.currentTarget));
    button.closest(".tag-input")?.addEventListener("click", (event) => {
      if (event.target === event.currentTarget) addSkill(key, button);
    });
  });

  const dialog = document.querySelector("#entry-dialog"), editor = document.querySelector("#entry-editor-form");
  const dialogStatus = document.querySelector("#entry-dialog-status"), saveButton = document.querySelector("#entry-editor-save");
  const field = name => document.querySelector(`#entry-${name}`);
  const credentialFile = field("credential-file"), credentialFileNote = document.querySelector("#entry-credential-file-note");
  let editing = { type: "", id: null };
  function closeEditor() { dialog.close(); editor.reset(); dialogStatus.hidden = true; dialogStatus.textContent = ""; }
  function openEditor(type, item = null) {
    const cert = type === "certifications";
    editing = { type, id: item?.id ?? null };
    document.querySelector("#entry-dialog-title").textContent = `${item ? "Edit" : "Add"} ${cert ? "certification" : "project"}`;
    document.querySelectorAll("[data-entry-field]").forEach(el => { el.hidden = el.dataset.entryField !== type; });
    field("name").value = item?.name || "";
    field("issuer").value = item?.issuer || ""; field("issue-date").value = item?.issue_date || "";
    field("expiry-date").value = item?.expiry_date || "";
    editing.credentialFileUrl = item?.credential_url?.startsWith("/student/certifications/") ? item.credential_url : "";
    field("credential-url").value = editing.credentialFileUrl ? "" : (item?.credential_url || "");
    credentialFile.value = "";
    credentialFileNote.textContent = editing.credentialFileUrl ? "A certificate PDF is attached. Choose another PDF to replace it, or enter a URL." : "Choose a PDF up to 10 MB. Uploading a file replaces the URL.";
    field("description").value = item?.description || ""; field("technologies").value = item?.technologies || "";
    field("project-url").value = item?.project_url || "";
    saveButton.textContent = item ? "Save changes" : `Add ${cert ? "certification" : "project"}`;
    dialogStatus.hidden = true; dialog.showModal(); field("name").focus();
  }
  function renderEntries(type) {
    const host = document.querySelector(`#${type}-list`); host.replaceChildren();
    values[type].forEach((item, index) => {
      const row = document.createElement("article"), copy = document.createElement("span"), name = document.createElement("strong");
      const detail = document.createElement("small"), actions = document.createElement("span"), edit = document.createElement("button"), remove = document.createElement("button");
      row.className = "profile-entry"; copy.className = "entry-copy"; actions.className = "entry-actions";
      name.textContent = item.name; detail.textContent = item.detail || "";
      edit.type = "button"; edit.className = "entry-edit"; edit.textContent = "Edit"; edit.setAttribute("aria-label", `Edit ${item.name}`);
      edit.addEventListener("click", () => openEditor(type, item));
      remove.type = "button"; remove.className = "entry-remove"; remove.textContent = "×"; remove.setAttribute("aria-label", `Remove ${item.name}`);
      remove.addEventListener("click", async () => {
        try { await PlaceTrackAPI.request(`/student/${type}/${item.id}`, { method: "DELETE" }); values[type].splice(index, 1); renderEntries(type); }
        catch (error) { show(error.message, true); }
      });
      copy.append(name, detail); actions.append(edit, remove);
      if (item.url) {
        const isPdf = item.url.startsWith("/student/certifications/");
        const link = document.createElement("a"); link.className = "entry-link"; link.href = isPdf ? "#" : item.url;
        if (!isPdf) { link.target = "_blank"; link.rel = "noopener noreferrer"; }
        link.textContent = isPdf ? "PDF" : "↗"; link.setAttribute("aria-label", `${isPdf ? "Download" : "Open"} ${item.name}${isPdf ? " certificate PDF" : ""}`);
        if (isPdf) link.addEventListener("click", async event => { event.preventDefault(); try { const url = await PlaceTrackAPI.asset(item.url); const download = document.createElement("a"); download.href = url; download.download = `${item.name}.pdf`; download.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); } catch (error) { show(error.message, true); } });
        actions.append(link);
      }
      row.append(copy, actions); host.append(row);
    });
  }
  editor.addEventListener("submit", async event => {
    event.preventDefault();
    const cert = editing.type === "certifications", url = field(cert ? "credential-url" : "project-url").value.trim(), file = cert ? credentialFile.files?.[0] : null;
    if (url && !/^https?:\/\//i.test(url)) { dialogStatus.textContent = "Enter a valid HTTP or HTTPS URL."; dialogStatus.hidden = false; return; }
    const data = cert
      ? { name: field("name").value.trim(), issuer: field("issuer").value.trim(), issue_date: field("issue-date").value || null, expiry_date: field("expiry-date").value || null, credential_url: file ? "" : (url || editing.credentialFileUrl || "") }
      : { name: field("name").value.trim(), description: field("description").value.trim(), technologies: field("technologies").value.trim(), project_url: url };
    if (!data.name) { field("name").focus(); return; }
    if (file && ((file.type && file.type !== "application/pdf") || !file.name.toLowerCase().endsWith(".pdf"))) { dialogStatus.textContent = "Choose a PDF certificate file."; dialogStatus.hidden = false; return; }
    if (file && file.size > 10 * 1024 * 1024) { dialogStatus.textContent = "Certificate PDFs must be 10 MB or smaller."; dialogStatus.hidden = false; return; }
    saveButton.disabled = true; dialogStatus.hidden = true;
    try {
      const endpoint = `/student/${editing.type}${editing.id ? `/${editing.id}` : ""}`;
      let item = await PlaceTrackAPI.request(endpoint, { method: editing.id ? "PUT" : "POST", body: JSON.stringify(data) });
      const wasCreate = !editing.id;
      const upsert = (entry) => {
        const normalizedEntry = { ...entry, detail: cert ? entry.issuer : (entry.technologies || entry.description), url: cert ? entry.credential_url : entry.project_url };
        const existingIndex = values[editing.type].findIndex(x => x.id === entry.id);
        if (existingIndex >= 0) values[editing.type][existingIndex] = normalizedEntry;
        else values[editing.type].push(normalizedEntry);
        renderEntries(editing.type);
      };
      if (wasCreate) {
        editing.id = item.id;
        upsert(item);
      }
      if (file) {
        const upload = new FormData(); upload.append("file", file);
        await PlaceTrackAPI.request(`/student/certifications/${item.id}/file`, { method: "POST", body: upload });
        item = { ...item, credential_url: `/student/certifications/${item.id}/file` };
      }
      upsert(item);
      closeEditor();
    } catch (error) { dialogStatus.textContent = error.message || "Could not save this entry."; dialogStatus.hidden = false; }
    finally { saveButton.disabled = false; }
  });
  document.querySelector("#entry-editor-close").addEventListener("click", closeEditor);
  document.querySelector("#entry-editor-cancel").addEventListener("click", closeEditor);
  dialog.addEventListener("click", event => { if (event.target === dialog) closeEditor(); });
  document.querySelectorAll("[data-add-entry]").forEach(button => button.addEventListener("click", () => openEditor(button.dataset.addEntry)));

  const noticeButton = document.querySelector(".notification-button"), noticePopover = document.querySelector(".notification-popover");
  const accountButton = document.querySelector(".account-button"), accountPopover = document.querySelector(".account-popover");
  accountPopover?.querySelector('a[href="../index.html"]')?.addEventListener("click", event => { event.preventDefault(); window.PlaceTrackAuth.signOut(); window.location.href = "../index.html"; });
  noticeButton.addEventListener("click", () => { noticePopover.hidden = !noticePopover.hidden; accountPopover.hidden = true; noticeButton.setAttribute("aria-expanded", String(!noticePopover.hidden)); accountButton.setAttribute("aria-expanded", "false"); });
  accountButton.addEventListener("click", () => { accountPopover.hidden = !accountPopover.hidden; noticePopover.hidden = true; accountButton.setAttribute("aria-expanded", String(!accountPopover.hidden)); noticeButton.setAttribute("aria-expanded", "false"); });
  document.addEventListener("click", event => { if (!event.target.closest(".notification-control")) { noticePopover.hidden = true; noticeButton.setAttribute("aria-expanded", "false"); } if (!event.target.closest(".account-button") && !event.target.closest(".account-popover")) { accountPopover.hidden = true; accountButton.setAttribute("aria-expanded", "false"); } });
  document.querySelector(".profile-back-button").addEventListener("click", () => { location.href = "student-profile-education.html"; });
  document.querySelector(".skip-button").addEventListener("click", () => { location.href = "student-profile-resume.html"; });
  document.querySelector(".draft-button").addEventListener("click", async () => { try { await saveGroups(); PlaceTrackProfile.markSectionSaved("skillsCertifications"); await completion(); show("Skills and profile entries saved."); } catch (error) { show(error.message, true); } });
  form.addEventListener("submit", async event => { event.preventDefault(); try { await saveGroups(); PlaceTrackProfile.markSectionSaved("skillsCertifications"); await completion(); location.href = "student-profile-resume.html"; } catch (error) { show(error.message, true); } });
  renderSkills(); renderEntries("certifications"); renderEntries("projects"); completion();
})().catch(error => { const status = document.querySelector(".skills-status"); status.textContent = error.message; status.classList.add("is-visible", "is-error"); });
