// Demo-only dashboard content. Replace this module's values with API data when a backend is added.
window.PlaceTrackDashboardSample = {
  student: { name: "Rochana", profileCompletion: 75 },
  opportunities: [
    { id: "microsoft-intern", company: "Microsoft", monogram: "M", type: "Internship", location: "Bengaluru", role: "Software Engineer Intern", skills: ["Python", "DSA", "Problem-solving"], deadline: "24 Aug 2026" },
    { id: "tcs-engineer", company: "TCS", monogram: "tcs", type: "Full-time", location: "Pune", role: "Graduate Software Engineer", skills: ["Java", "SQL", "Communication"], deadline: "28 Aug 2026" },
  ],
  applications: [
    { company: "Infosys", position: "Systems Engineer", date: "14 Aug 2026", status: "Applied" },
    { company: "Deloitte", position: "Analyst Trainee", date: "12 Aug 2026", status: "Shortlisted" },
    { company: "TCS", position: "Software Engineer", date: "10 Aug 2026", status: "Interview" },
    { company: "Accenture", position: "Associate Software Engineer", date: "08 Aug 2026", status: "Selected" },
    { company: "Wipro", position: "Project Engineer", date: "06 Aug 2026", status: "Rejected" },
  ],
  events: [
    { day: "18", month: "AUG", title: "TCS technical interview", type: "Interview", time: "10:00 AM", place: "Online" },
    { day: "19", month: "AUG", title: "Deloitte aptitude test", type: "Assessment", time: "11:00 AM", place: "Computer Lab 2" },
    { day: "20", month: "AUG", title: "Placement prep workshop", type: "Career session", time: "2:00 PM", place: "Seminar Hall" },
    { day: "21", month: "AUG", title: "Deloitte technical interview", type: "Interview", time: "10:30 AM", place: "Online" },
  ],
  announcement: { title: "PLACEMENT ANNOUNCEMENT", message: "Infosys campus drive is open.", detail: "Applications close 24 Aug. View details →" },
  stats: [
    { value: "12", label: "Available Opportunities", icon: "briefcase", tone: "blue", target: "#opportunities" },
    { value: "5", label: "Applications Submitted", icon: "document", tone: "blue", target: "#applications" },
    { value: "2", label: "Upcoming Interviews", icon: "calendar", tone: "purple", target: "#events" },
    { value: "1", label: "Offer Received", icon: "award", tone: "green", target: "#applications" },
  ],
};
