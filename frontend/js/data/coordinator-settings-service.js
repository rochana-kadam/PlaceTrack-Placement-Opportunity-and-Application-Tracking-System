(() => {
  const PREFERENCE_DEFAULTS = Object.freeze({
    newStudentApplications:true,
    studentShortlistedUpdates:true,
    interviewScheduling:true,
    interviewRescheduling:true,
    interviewResults:true,
    assignedOpportunities:true,
    studentSupportRequests:true,
  });
  const dataApi = () => window.CoordinatorData;
  const activeProfileKey = store => {
    const email = (window.PlaceTrackAuth?.read()?.email || '').trim().toLowerCase();
    const keys = Object.keys(store.profiles || {});
    return keys.find(key => key.toLowerCase() === email) || keys[0] || null;
  };
  const getCoordinatorProfile = () => {
    const store = dataApi().read(), key = activeProfileKey(store), account = key ? store.profiles[key] : {};
    return {
      coordinator_id:account.id || 'CO-01',
      full_name:account.name || store.settings?.name || 'Coordinator',
      email:account.email || store.settings?.email || key || '',
      contact_number:account.phone || store.settings?.phone || '',
      designation:account.role || 'Placement Coordinator',
      department:account.department || store.settings?.department || 'Placement Office',
      profile_photo:account.profile_photo || store.settings?.profile_photo || '../assets/images/student-avatar-small.png',
    };
  };
  const updateCoordinatorProfile = input => {
    const fullName = String(input.full_name || '').trim(), department = String(input.department || '').trim();
    const phone = String(input.contact_number || '').replace(/[\s()-]/g, '').replace(/^\+91/, '');
    if (!fullName) throw new Error('Enter the coordinator’s full name.');
    if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Enter a valid 10-digit Indian mobile number.');
    if (!department) throw new Error('Enter the department or college name.');
    const store = dataApi().read(), key = activeProfileKey(store);
    if (!key || !store.profiles[key]) throw new Error('The Coordinator profile is not available.');
    const account = store.profiles[key];
    account.name = fullName; account.phone = `+91 ${phone}`; account.department = department;
    store.settings = { ...(store.settings || {}), name:fullName, phone:account.phone, department, email:account.email || key, designation:account.role || 'Placement Coordinator' };
    dataApi().save(store);
    window.dispatchEvent(new CustomEvent('placetrack:coordinator-profile-changed', { detail:{ ...account } }));
    return getCoordinatorProfile();
  };
  const getNotificationPreferences = () => {
    const store = dataApi().read(), current = store.settings?.notificationPreferences || {};
    const preferences = { ...PREFERENCE_DEFAULTS, ...current };
    if (Object.keys(PREFERENCE_DEFAULTS).some(key => typeof current[key] !== 'boolean')) {
      store.settings = { ...(store.settings || {}), notificationPreferences:preferences };
      dataApi().save(store);
    }
    return preferences;
  };
  const updateNotificationPreferences = changes => {
    const next = { ...getNotificationPreferences() };
    for (const key of Object.keys(PREFERENCE_DEFAULTS)) if (Object.hasOwn(changes, key)) {
      if (typeof changes[key] !== 'boolean') throw new Error('Notification preferences must be enabled or disabled.');
      next[key] = changes[key];
    }
    const store = dataApi().read(); store.settings = { ...(store.settings || {}), notificationPreferences:next }; dataApi().save(store);
    window.dispatchEvent(new CustomEvent('placetrack:coordinator-preferences-changed', { detail:{ ...next } }));
    return next;
  };
  const updateCoordinatorPassword = () => {
    throw new Error('Password verification is unavailable in this frontend demo. Login does not verify or retain a password, so no password was changed. Connect the secure password API to enable this action.');
  };
  const logoutCoordinator = () => { window.PlaceTrackAuth?.signOut(); };
  const simulateAccountDeletion = () => ({ deleted:false, message:'This is a simulated deletion flow. No account or shared mock data was deleted.' });
  // Replace these operations with GET/PATCH /api/coordinator/profile,
  // PATCH /api/coordinator/password, GET/PATCH /api/coordinator/notification-preferences,
  // and POST /api/auth/logout when the FastAPI service is available.
  window.CoordinatorSettingsService = { getCoordinatorProfile, updateCoordinatorProfile, getNotificationPreferences, updateNotificationPreferences, updateCoordinatorPassword, logoutCoordinator, simulateAccountDeletion, preferenceDefaults:PREFERENCE_DEFAULTS };
})();
