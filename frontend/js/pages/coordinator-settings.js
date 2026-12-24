(() => {
  const root = document.querySelector('.tpo-app[data-page="settings"]');
  const api = window.CoordinatorAPI;
  if (!root || !api) return;

  const content = document.querySelector("#content");
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
    );

  let profile = {
    coordinator_id: "CO-01",
    full_name: "Coordinator",
    email: "",
    contact_number: "",
    designation: "Placement Coordinator",
    department: "Placement Office",
    profile_photo: "../assets/images/student-avatar-small.png",
  };
  let preferences = {};

  const toast = (message) => {
    let node = document.querySelector("#settings-toast");
    if (!node) {
      node = document.createElement("div");
      node.className = "settings-toast";
      node.id = "settings-toast";
      node.setAttribute("role", "status");
      node.setAttribute("aria-live", "polite");
      document.body.append(node);
    }
    node.textContent = message;
    node.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => {
      node.hidden = true;
    }, 3200);
  };

  const firstName = () => profile.full_name.trim().split(/\s+/)[0] || "Coordinator";
  const renderHeader = () => {
    document.querySelector("#header").innerHTML = `
      <h1>Settings</h1>
      <label class="settings-header-search">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"></circle><path d="m13.2 13.2 4 4"></path></svg>
        <input type="search" placeholder="Search opportunities, students..." aria-label="Search opportunities and students">
      </label>
      <a class="settings-header-bell" href="coordinator-notifications.html" aria-label="Notifications">
        <img src="../assets/icons/notification-bell.svg" alt=""><i aria-hidden="true" hidden></i>
      </a>
      <span class="settings-header-divider" aria-hidden="true"></span>
      <img class="settings-header-avatar" src="${esc(profile.profile_photo)}" alt="${esc(profile.full_name)}">
      <span class="settings-header-user"><b>${esc(firstName())}</b><small>${esc(profile.designation)}</small></span>`;
  };
  const detail = (label, value) =>
    `<div class="settings-profile-detail"><span>${esc(label)}</span><b>${esc(value || "—")}</b></div>`;

  const preferencesData = [
    ["newStudentApplications", "New Student Applications", "Updates when a student submits an application."],
    ["studentShortlistedUpdates", "Student Shortlisted Updates", "Updates when an application is shortlisted."],
    ["interviewScheduling", "Interview Scheduling", "Notices when a new interview is scheduled."],
    ["interviewRescheduling", "Interview Rescheduling", "Notices when an interview schedule changes."],
    ["interviewResults", "Interview Results", "Updates when attendance or results are recorded."],
    ["assignedOpportunities", "Newly Assigned Opportunities", "Notices when the TPO assigns an opportunity."],
    ["studentSupportRequests", "Student Support Requests", "Updates when a student submits a placement query."],
  ];

  function render() {
    renderHeader();
    content.innerHTML = `
      <section class="settings-heading">
        <h2>Settings</h2>
        <p>Manage your account information, security and preferences.</p>
      </section>
      <div class="settings-layout">
        <section class="settings-card settings-profile-card">
          <header>
            <div><h3>Profile Information</h3><p>Your Placement Coordinator account details.</p></div>
            <button class="settings-primary" id="edit-profile" type="button">Edit Profile</button>
          </header>
          <div class="settings-profile-body">
            <img class="settings-profile-photo" src="${esc(profile.profile_photo)}" alt="${esc(profile.full_name)}">
            <div class="settings-profile-grid">
              ${detail("Full name", profile.full_name)}
              ${detail("Email address", profile.email)}
              ${detail("Contact number", profile.contact_number)}
              ${detail("Designation", profile.designation)}
              ${detail("Department / College", profile.department)}
            </div>
          </div>
        </section>

        <section class="settings-card">
          <header><div><h3>Account Security</h3><p>Keep your account access up to date.</p></div></header>
          <div class="settings-action-row">
            <div><b>Password</b><small>Update your password with current-password verification.</small></div>
            <button class="settings-secondary" id="change-password" type="button">Change Password</button>
          </div>
        </section>

        <section class="settings-card settings-preferences-card">
          <header><div><h3>Notification Preferences</h3><p>Choose which Coordinator alerts you receive.</p></div></header>
          <form id="preferences-form">
            <div class="settings-preference-list">
              ${preferencesData
                .map(
                  ([key, label, description]) => `
                <label class="settings-preference">
                  <span><b>${label}</b><small>${description}</small></span>
                  <input type="checkbox" name="${key}" ${preferences[key] ? "checked" : ""} aria-label="${label}">
                  <i aria-hidden="true"></i>
                </label>`
                )
                .join("")}
            </div>
            <footer><button class="settings-primary" type="submit">Save Preferences</button></footer>
          </form>
        </section>

        <section class="settings-card settings-account-card">
          <header><div><h3>Account Actions</h3><p>Manage your current session or request institutional account review.</p></div></header>
          <div class="settings-account-actions">
            <button class="settings-secondary" id="settings-logout" type="button">Logout</button>
            <button class="settings-danger" id="settings-delete" type="button">Delete Account</button>
          </div>
        </section>
      </div>

      <dialog class="settings-dialog" id="profile-dialog">
        <div class="settings-dialog-shell">
          <header>
            <div><h2>Edit Profile</h2><p>Update your saved Coordinator profile information.</p></div>
            <button class="settings-dialog-close" type="button" data-close="profile-dialog" aria-label="Close dialog">×</button>
          </header>
          <form id="profile-form" novalidate>
            <div class="settings-dialog-fields">
              <label>Full name<input name="full_name" required maxlength="100" value="${esc(profile.full_name)}"><small data-error="full_name"></small></label>
              <label>Email address<input type="email" value="${esc(profile.email)}" readonly><small>Contact the TPO administrator to change this email.</small></label>
              <label>Contact number<input name="contact_number" inputmode="numeric" autocomplete="tel" required value="${esc(profile.contact_number)}"><small data-error="contact_number"></small></label>
              <label>Designation<input value="${esc(profile.designation)}" readonly></label>
              <label class="settings-dialog-full">Department / College<input name="department" required maxlength="120" value="${esc(profile.department)}"><small data-error="department"></small></label>
            </div>
            <p class="settings-dialog-message" role="status"></p>
            <footer><button class="settings-secondary" type="button" data-close="profile-dialog">Cancel</button><button class="settings-primary" type="submit">Save Changes</button></footer>
          </form>
        </div>
      </dialog>

      <dialog class="settings-dialog" id="password-dialog">
        <div class="settings-dialog-shell">
          <header>
            <div><h2>Change Password</h2><p>Verify your current password to set a new password.</p></div>
            <button class="settings-dialog-close" type="button" data-close="password-dialog" aria-label="Close dialog">×</button>
          </header>
          <form id="password-form" novalidate>
            <div class="settings-dialog-fields">
              <label class="settings-dialog-full">Current Password
                <span class="settings-password-wrap"><input type="password" name="current_password" autocomplete="current-password" required><button type="button" data-password-toggle="current_password" aria-label="Show current password"><img src="../assets/icons/security-eye.svg" alt=""></button></span>
                <small data-error="current_password"></small>
              </label>
              <label>New Password
                <span class="settings-password-wrap"><input type="password" name="new_password" autocomplete="new-password" required><button type="button" data-password-toggle="new_password" aria-label="Show new password"><img src="../assets/icons/security-eye.svg" alt=""></button></span>
                <small data-error="new_password"></small>
              </label>
              <label>Confirm New Password
                <span class="settings-password-wrap"><input type="password" name="confirm_password" autocomplete="new-password" required><button type="button" data-password-toggle="confirm_password" aria-label="Show confirmation password"><img src="../assets/icons/security-eye.svg" alt=""></button></span>
                <small data-error="confirm_password"></small>
              </label>
            </div>
            <p class="settings-dialog-message" role="status"></p>
            <footer><button class="settings-secondary" type="button" data-close="password-dialog">Close</button><button class="settings-primary" type="submit">Update Password</button></footer>
          </form>
        </div>
      </dialog>

      <dialog class="settings-dialog settings-delete-dialog" id="delete-dialog">
        <div class="settings-dialog-shell">
          <header>
            <div><h2>Request Account Deletion</h2><p>Institutional TPO review is required.</p></div>
            <button class="settings-dialog-close" type="button" data-close="delete-dialog" aria-label="Close dialog">×</button>
          </header>
          <p class="settings-delete-warning">Submitting this request logs an institutional authorization request for TPO review without deleting shared placement records.</p>
          <label class="settings-delete-confirm"><input type="checkbox" id="delete-confirmed"> I want to submit an account removal authorization request.</label>
          <p class="settings-dialog-message" role="status"></p>
          <footer><button class="settings-secondary" type="button" data-close="delete-dialog">Cancel</button><button class="settings-danger" id="confirm-delete" type="button" disabled>Submit Deletion Request</button></footer>
        </div>
      </dialog>`;
    bindPageActions();
  }

  const setError = (form, key, message) => {
    const field = form.elements[key];
    const target = form.querySelector(`[data-error="${key}"]`);
    if (field) field.setAttribute("aria-invalid", message ? "true" : "false");
    if (target) target.textContent = message;
  };

  function bindPageActions() {
    const profileDialog = document.querySelector("#profile-dialog");
    const profileForm = document.querySelector("#profile-form");
    document.querySelector("#edit-profile").onclick = () => {
      profileForm.reset();
      profileForm.elements.full_name.value = profile.full_name;
      profileForm.elements.contact_number.value = profile.contact_number;
      profileForm.elements.department.value = profile.department;
      profileDialog.showModal();
    };
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.onclick = () => document.getElementById(btn.dataset.close).close();
    });

    profileForm.onsubmit = async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(profileForm).entries());
      let invalid = false;
      for (const key of ["full_name", "contact_number", "department"]) setError(profileForm, key, "");
      if (!values.full_name.trim()) {
        setError(profileForm, "full_name", "Full name is required.");
        invalid = true;
      }
      const phone = values.contact_number.replace(/[\s()-]/g, "").replace(/^\+91/, "");
      if (!/^[6-9]\d{9}$/.test(phone)) {
        setError(profileForm, "contact_number", "Enter a valid 10-digit Indian mobile number.");
        invalid = true;
      }
      if (!values.department.trim()) {
        setError(profileForm, "department", "Department / College name is required.");
        invalid = true;
      }
      if (invalid) return;

      try {
        profile = await api.updateProfile(values);
        const session = window.PlaceTrackAuth?.read?.() || {};
        if (session.token) {
          window.PlaceTrackAuth.signIn(profile.email, "coordinator", session.token, {
            ...(session.user || {}),
            name: profile.full_name,
            institution: profile.department,
          });
        }
        window.dispatchEvent(new CustomEvent("placetrack:coordinator-profile-changed", { detail: profile }));
        profileDialog.close();
        render();
        toast("Profile information saved.");
      } catch (error) {
        profileForm.querySelector(".settings-dialog-message").textContent = error.message;
      }
    };

    const passwordDialog = document.querySelector("#password-dialog");
    const passwordForm = document.querySelector("#password-form");
    document.querySelector("#change-password").onclick = () => {
      passwordForm.reset();
      passwordForm.querySelector(".settings-dialog-message").textContent = "";
      passwordForm.querySelectorAll("[data-error]").forEach((node) => (node.textContent = ""));
      passwordDialog.showModal();
    };
    document.querySelectorAll("[data-password-toggle]").forEach((btn) => {
      btn.onclick = () => {
        const input = passwordForm.elements[btn.dataset.passwordToggle];
        const visible = input.type === "password";
        input.type = visible ? "text" : "password";
        btn.setAttribute("aria-label", `${visible ? "Hide" : "Show"} ${btn.dataset.passwordToggle.replaceAll("_", " ")}`);
      };
    });

    passwordForm.onsubmit = async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(passwordForm).entries());
      let invalid = false;
      for (const key of ["current_password", "new_password", "confirm_password"]) setError(passwordForm, key, "");
      if (!values.current_password) {
        setError(passwordForm, "current_password", "Current password is required.");
        invalid = true;
      }
      if (!values.new_password) {
        setError(passwordForm, "new_password", "New password is required.");
        invalid = true;
      } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/.test(values.new_password)) {
        setError(passwordForm, "new_password", "Use 8–128 characters with upper and lower case letters and a number.");
        invalid = true;
      }
      if (!values.confirm_password) {
        setError(passwordForm, "confirm_password", "Confirm the new password.");
        invalid = true;
      } else if (values.confirm_password !== values.new_password) {
        setError(passwordForm, "confirm_password", "The passwords do not match.");
        invalid = true;
      }
      if (values.current_password && values.new_password && values.current_password === values.new_password) {
        setError(passwordForm, "new_password", "Choose a password different from the current password.");
        invalid = true;
      }
      if (invalid) return;

      try {
        const res = await api.changePassword(values);
        passwordDialog.close();
        passwordForm.reset();
        toast(res?.message || "Password updated successfully.");
      } catch (error) {
        passwordForm.querySelector(".settings-dialog-message").textContent = error.message;
      }
    };

    const preferenceForm = document.querySelector("#preferences-form");
    preferenceForm.onsubmit = async (event) => {
      event.preventDefault();
      const changes = Object.fromEntries(
        preferencesData.map(([key]) => [key, preferenceForm.elements[key].checked])
      );
      try {
        const res = await api.updatePreferences(changes);
        preferences = res.preferences || changes;
        toast("Notification preferences saved.");
      } catch (error) {
        toast(error.message);
      }
    };

    document.querySelector("#settings-logout").onclick = () => {
      const dialog = document.querySelector("#coord-logout-dialog");
      const cancelBtn = document.querySelector("#coord-logout-cancel");
      const confirmBtn = document.querySelector("#coord-logout-confirm");
      if (!dialog) return;
      dialog.showModal();
      cancelBtn.onclick = () => dialog.close();
      dialog.onclick = (event) => {
        if (event.target === dialog) dialog.close();
      };
      confirmBtn.onclick = async () => {
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Logging out…";
        await api.logout();
        window.PlaceTrackAuth?.signOut?.();
        window.location.href = "../index.html";
      };
    };

    const deleteDialog = document.querySelector("#delete-dialog");
    const confirmation = document.querySelector("#delete-confirmed");
    const confirmButton = document.querySelector("#confirm-delete");
    document.querySelector("#settings-delete").onclick = () => {
      confirmation.checked = false;
      confirmButton.disabled = true;
      deleteDialog.showModal();
    };
    confirmation.onchange = () => {
      confirmButton.disabled = !confirmation.checked;
    };
    confirmButton.onclick = async () => {
      if (!confirmation.checked) return;
      try {
        const res = await api.requestDeletion();
        deleteDialog.close();
        toast(res.message || "Deletion request recorded.");
      } catch (err) {
        deleteDialog.querySelector(".settings-dialog-message").textContent = err.message;
      }
    };
  }

  content.innerHTML = '<p style="padding:24px;color:#64748b;">Loading settings...</p>';
  Promise.all([api.profile(), api.preferences()])
    .then(([prof, prefRes]) => {
      profile = { ...profile, ...prof };
      preferences = prefRes?.preferences || {};
      render();
    })
    .catch((err) => {
      content.innerHTML = `<div class="tpo-alert-error">${esc(err.message || "Unable to load settings.")}</div>`;
    });
})();
