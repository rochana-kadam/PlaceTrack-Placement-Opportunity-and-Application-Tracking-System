(() => {
  const registration = window.PlaceTrackRegistration.read();
  const details = registration.personalDetails || {};
  const session = window.PlaceTrackAuth.read();
  const isCreatedStudent = registration.accountDetails?.role === "student"
    && Boolean(details.fullName && details.collegeEmail && details.contactNumber)
    && Boolean(session.authenticated && session.token);

  if (!isCreatedStudent) {
    window.location.replace(session.authenticated && session.token ? "student-dashboard.html" : "student-registration.html");
    return;
  }

  let navigated = false;
  const profileUrl = "student-profile-personal.html";
  const completeProfileLink = document.querySelector(".account-created-button");

  function navigateToProfile() {
    if (navigated) return;
    navigated = true;
    window.clearTimeout(redirectTimer);
    window.PlaceTrackRegistration.clear();
    window.location.replace(profileUrl);
  }

  completeProfileLink.addEventListener("click", (event) => {
    event.preventDefault();
    navigateToProfile();
  });

  const redirectTimer = window.setTimeout(navigateToProfile, 3000);
})();
