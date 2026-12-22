(() => {
  const KEY = "placetrack.coordinator.store";
  const seed = {
    profiles: { "coordinator@placetrack.edu": { id: "CO-01", name: "Nisha Patil", email: "coordinator@placetrack.edu", phone: "+91 98765 43210", role: "Placement Coordinator" } },
    opportunities: [
      { id: 1, coordinator: "coordinator@placetrack.edu", company: "TCS", role: "Software Engineer", type: "Full-time", location: "Pune", deadline: "2026-12-30", status: "Active", logo: "T" },
      { id: 2, coordinator: "coordinator@placetrack.edu", company: "Infosys", role: "Systems Engineer", type: "Full-time", location: "Pune / Bengaluru", deadline: "2026-12-28", status: "Active", logo: "I" },
    ],
    applications: [
      { id: 1, studentId: 1, opportunityId: 1, date: "2026-12-01", status: "Shortlisted", history: [{ previous: "Applied", status: "Shortlisted", remarks: "Profile meets role criteria", by: "Nisha Patil", date: "2026-12-04" }] },
      { id: 2, studentId: 2, opportunityId: 1, date: "2026-12-03", status: "Interview", history: [{ previous: "Applied", status: "Interview", remarks: "Technical interview scheduled", by: "Nisha Patil", date: "2026-12-09" }] },
      { id: 3, studentId: 3, opportunityId: 2, date: "2026-12-05", status: "Under Review", history: [] },
      { id: 4, studentId: 2, opportunityId: 2, date: "2026-12-11", status: "Applied", history: [] },
    ],
    interviews: [{ id: 1, applicationId: 2, date: "2026-12-24", time: "11:30", type: "Offline", status: "Scheduled", venue: "Placement Cell Lab 1" }],
    queries: [{ id: 1, studentId: 2, subject: "Interview preparation", description: "Could you share the interview format and topics?", date: "2026-12-12", status: "Open", response: "" }],
    notifications: [{ id: 1, title: "Interview schedule needs review", message: "Aarav Kulkarni has an upcoming Infosys interview.", date: "2026-12-12T08:30:00", read: false, href: "coordinator-interviews.html" }],
    activity: [{ text: "Reviewed Aarav Kulkarni’s application for TCS", date: "2026-12-12" }],
    settings: { email: "coordinator@placetrack.edu", name: "Nisha Patil", phone: "+91 98765 43210", emailAlerts: true, interviewAlerts: true }
  };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || JSON.parse(JSON.stringify(seed)); } catch { return JSON.parse(JSON.stringify(seed)); } };
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  function scoped() {
    const d = read(), email = (window.PlaceTrackAuth?.read()?.email || "coordinator@placetrack.edu").toLowerCase();
    const op = d.opportunities.filter(x => x.coordinator === email);
    return { d, op, apps: d.applications.filter(a => op.some(o => o.id === a.opportunityId)), students: [
      { id: 1, name: "Rochana Kadam", email: "rochana.kadam@imcc.edu", phone: "9876543210", course: "MCA", year: "2026–2027", grade: "85.4%", skills: "JavaScript, SQL, Python" },
      { id: 2, name: "Aarav Kulkarni", email: "aarav.k@imcc.edu", phone: "9822011223", course: "MCA", year: "2026–2027", grade: "81.2%", skills: "Python, FastAPI, SQL" },
      { id: 3, name: "Sneha Joshi", email: "sneha.j@imcc.edu", phone: "9890112233", course: "BCA", year: "2026–2027", grade: "79.5%", skills: "Java, SQL, HTML" }
    ] };
  }
  window.CoordinatorData = { read, save, scoped };
  if (!localStorage.getItem(KEY)) save(seed);
})();
