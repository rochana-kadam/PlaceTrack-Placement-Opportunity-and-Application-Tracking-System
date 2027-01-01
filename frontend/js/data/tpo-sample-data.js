(() => {
  const KEY = "placetrack.tpo.store";

  const INITIAL = {
    companies: [
      { id: 1, name: "TCS", industry: "IT Services", website: "https://www.tcs.com" },
      { id: 2, name: "Infosys", industry: "IT Consulting", website: "https://www.infosys.com" },
      { id: 3, name: "BrowserStack", industry: "Cloud & Testing", website: "https://www.browserstack.com" },
      { id: 4, name: "Deloitte", industry: "Analytics & Advisory", website: "https://www2.deloitte.com" },
    ],
    opportunities: [
      {
        id: 1,
        company_name: "TCS",
        title: "Software Engineer",
        job_type: "Full-time",
        location: "Pune",
        salary_package: "7.0 LPA",
        deadline: "2026-12-30",
        external_link: "https://www.tcs.com/careers",
        description: "Build enterprise web applications with Java, Python, and SQL.",
        min_10th_pct: 60,
        min_12th_pct: 60,
        min_grad_pct: 65,
        eligible_courses: ["MCA", "BCA"],
        required_skills: ["Java", "SQL", "Problem Solving"],
        status: "Active",
        is_verified: true,
      },
      {
        id: 2,
        company_name: "Infosys",
        title: "Systems Engineer",
        job_type: "Full-time",
        location: "Pune / Bengaluru",
        salary_package: "5.2 LPA",
        deadline: "2026-12-28",
        external_link: "https://www.infosys.com/careers",
        description: "Join enterprise cloud engineering and automation delivery teams.",
        min_10th_pct: 60,
        min_12th_pct: 60,
        min_grad_pct: 60,
        eligible_courses: ["MCA", "BCA", "BBA(CA)"],
        required_skills: ["Python", "SQL", "Git"],
        status: "Active",
        is_verified: true,
      },
      {
        id: 3,
        company_name: "BrowserStack",
        title: "Frontend Engineering Intern",
        job_type: "Internship",
        location: "Mumbai",
        salary_package: "35,000 / month",
        deadline: "2026-12-25",
        external_link: "https://www.browserstack.com/careers",
        description: "Develop responsive browser UI modules with JavaScript and CSS.",
        min_10th_pct: 65,
        min_12th_pct: 65,
        min_grad_pct: 70,
        eligible_courses: ["MCA", "B.Tech"],
        required_skills: ["JavaScript", "HTML", "CSS"],
        status: "Draft",
        is_verified: false,
      },
    ],
    drives: [
      { id: 1, company_id: 1, title: "TCS Ninja Campus Drive", drive_date: "2026-12-22", time_label: "10:00 AM", location: "IMCC Auditorium", activity_type: "Drive" },
      { id: 2, company_id: 2, title: "Infosys Technical Interview", drive_date: "2026-12-24", time_label: "11:30 AM", location: "Placement Cell Lab 1", activity_type: "Interview" },
      { id: 3, company_id: 3, title: "Resume & Mock Test Workshop", drive_date: "2026-12-27", time_label: "02:00 PM", location: "Seminar Hall B", activity_type: "Workshop" },
    ],
    students: [
      { id: 1, student_code: "STU2026001", name: "Rochana Kadam", email: "rochana.kadam@imcc.edu", contact_number: "9876543210", course: "MCA", academic_year: "2026–2027", current_semester: "Semester 2", tenth_pct: 86, twelfth_pct: 84, grad_pct: 85.4, tenth_school: "Modern High School", twelfth_college: "Fergusson Junior College", grad_college: "MES IMCC Pune", backlogs: 0, skills: ["JavaScript", "SQL", "Python"], is_eligible: true, placement_status: "Placed", placed_company: "TCS", placed_month: "Nov" },
      { id: 2, student_code: "STU2026002", name: "Aarav Kulkarni", email: "aarav.k@imcc.edu", contact_number: "9822011223", course: "MCA", academic_year: "2026–2027", current_semester: "Semester 2", tenth_pct: 82, twelfth_pct: 79, grad_pct: 81.2, tenth_school: "S.P. School", twelfth_college: "S.P. College", grad_college: "MES IMCC Pune", backlogs: 0, skills: ["Python", "FastAPI", "SQL"], is_eligible: true, placement_status: "Not Placed", placed_company: null, placed_month: null },
      { id: 3, student_code: "STU2026003", name: "Sneha Joshi", email: "sneha.j@imcc.edu", contact_number: "9890112233", course: "BCA", academic_year: "2026–2027", current_semester: "Semester 4", tenth_pct: 78, twelfth_pct: 80, grad_pct: 79.5, tenth_school: "Abhinav Vidyalaya", twelfth_college: "Garware College", grad_college: "MES IMCC Pune", backlogs: 0, skills: ["Java", "SQL", "HTML"], is_eligible: true, placement_status: "Placed", placed_company: "Infosys", placed_month: "Dec" },
      { id: 4, student_code: "STU2026004", name: "Rohan Deshmukh", email: "rohan.d@imcc.edu", contact_number: "9765443322", course: "BBA(CA)", academic_year: "2025–2026", current_semester: "Semester 6", tenth_pct: 72, twelfth_pct: 70, grad_pct: 71.0, tenth_school: "New English School", twelfth_college: "BMCC", grad_college: "MES IMCC Pune", backlogs: 1, skills: ["SQL", "Excel"], is_eligible: false, placement_status: "Not Placed", placed_company: null, placed_month: null },
      { id: 5, student_code: "STU2025001", name: "Siddharth Kale", email: "siddharth.kale@imcc.edu", contact_number: "9811223344", course: "MCA", academic_year: "2025–2026", current_semester: "Semester 4", tenth_pct: 87, twelfth_pct: 83, grad_pct: 86.0, tenth_school: "Modern School", twelfth_college: "Fergusson College", grad_college: "MES IMCC Pune", backlogs: 0, skills: ["Java", "Spring Boot"], is_eligible: true, placement_status: "Placed", placed_company: "Infosys", placed_month: "Dec" },
      { id: 6, student_code: "STU2024001", name: "Tanvi Gokhale", email: "tanvi.gokhale@imcc.edu", contact_number: "9822334455", course: "MCA", academic_year: "2024–2025", current_semester: "Semester 4", tenth_pct: 89, twelfth_pct: 85, grad_pct: 87.0, tenth_school: "Abhinav School", twelfth_college: "SP College", grad_college: "MES IMCC Pune", backlogs: 0, skills: ["Python", "Django"], is_eligible: true, placement_status: "Placed", placed_company: "CloudWorks", placed_month: "Oct" },
      { id: 7, student_code: "STU2023001", name: "Riya Chavan", email: "riya.chavan@imcc.edu", contact_number: "9833445566", course: "BCA", academic_year: "2023–2024", current_semester: "Semester 6", tenth_pct: 84, twelfth_pct: 81, grad_pct: 82.0, tenth_school: "City High School", twelfth_college: "Garware College", grad_college: "MES IMCC Pune", backlogs: 0, skills: ["Python", "SQL"], is_eligible: true, placement_status: "Placed", placed_company: "FinEdge Systems", placed_month: "Sep" },
    ],
    applications: [
      { id: 1, application_code: "APP-1001", student_id: 1, job_id: 1, status: "Selected", applied_at: "2026-12-01T10:15:00Z", resume_filename: "Rochana_Kadam_Resume.pdf", history: [{ id: 1, status: "Applied", remarks: "Application submitted", created_at: "2026-12-01T10:15:00Z" }, { id: 2, status: "Shortlisted", remarks: "Cleared aptitude test", created_at: "2026-12-04T14:00:00Z" }, { id: 3, status: "Selected", remarks: "Offer letter released", created_at: "2026-12-08T16:30:00Z" }] },
      { id: 2, application_code: "APP-1002", student_id: 2, job_id: 1, status: "Interview", applied_at: "2026-12-03T11:20:00Z", resume_filename: "Aarav_Kulkarni_Resume.pdf", history: [{ id: 4, status: "Applied", remarks: "Submitted resume", created_at: "2026-12-03T11:20:00Z" }, { id: 5, status: "Interview", remarks: "Technical round scheduled", created_at: "2026-12-09T09:00:00Z" }] },
      { id: 3, application_code: "APP-1003", student_id: 3, job_id: 2, status: "Selected", applied_at: "2026-12-05T13:10:00Z", resume_filename: "Sneha_Joshi_Resume.pdf", history: [{ id: 6, status: "Applied", remarks: "Applied online", created_at: "2026-12-05T13:10:00Z" }, { id: 7, status: "Selected", remarks: "Final HR selection", created_at: "2026-12-10T17:00:00Z" }] },
      { id: 4, application_code: "APP-1004", student_id: 2, job_id: 2, status: "Applied", applied_at: "2026-12-11T09:45:00Z", resume_filename: "Aarav_Kulkarni_Resume.pdf", history: [{ id: 8, status: "Applied", remarks: "Application submitted", created_at: "2026-12-11T09:45:00Z" }] },
    ],
    notifications: [
      { id: 1, category: "New Applications", title: "New application from Aarav Kulkarni", message: "Aarav Kulkarni applied for Systems Engineer at Infosys.", is_read: false, action_label: "View Applicant", action_target: "/tpo/applications/4", created_at: "2026-12-11T09:46:00Z" },
      { id: 2, category: "Deadlines & Reminders", title: "BrowserStack deadline approaching", message: "Frontend Engineering Intern applications close on 25 Dec 2026.", is_read: false, action_label: "Manage Opportunity", action_target: "/tpo/opportunities", created_at: "2026-12-12T08:30:00Z" },
      { id: 3, category: "Coordinator Updates", title: "TCS Ninja Drive Scheduled", message: "IMCC Auditorium reserved for 22 Dec 2026 at 10:00 AM.", is_read: true, action_label: "Open Drives", action_target: "/tpo/dashboard", created_at: "2026-12-10T12:00:00Z" },
    ],
    auditLogs: [
      { id: 1, actor_name: "Abhilasha Dhokade", actor_email: "abhilasha@placetrack.edu", action: "VERIFY_OPPORTUNITY", entity_type: "job_opportunity", entity_id: 1, details: "Verified TCS — Software Engineer listing", created_at: "2026-12-10T10:00:00Z" },
      { id: 2, actor_name: "Abhilasha Dhokade", actor_email: "abhilasha@placetrack.edu", action: "UPDATE_STATUS", entity_type: "application", entity_id: 1, details: "Moved Rochana Kadam to Selected", created_at: "2026-12-08T16:30:00Z" },
      { id: 3, actor_name: "Abhilasha Dhokade", actor_email: "abhilasha@placetrack.edu", action: "CREATE_DRIVE", entity_type: "campus_drive", entity_id: 1, details: "Scheduled TCS Ninja Campus Drive on 2026-12-22", created_at: "2026-12-07T14:20:00Z" },
    ],
    settings: {
      name: "Abhilasha Dhokade",
      email: "abhilasha@placetrack.edu",
      contact_number: "+91 98765 43210",
      role_display: "Training & Placement Officer",
      institution: "MES IMCC Pune",
      deletion_requested: false,
      notification_preferences: {
        new_student_applications: true,
        coordinator_status_updates: true,
        new_opportunity_activity: true,
        upcoming_deadlines: true,
        student_account_restrictions: true,
        important_announcements: true,
      },
      admin_preferences: {
        default_academic_year: "2026–2027",
        default_application_view: "All Applications",
        records_per_page: 5,
      },
    },
  };

  function readStore() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Fallback to in-memory seed clone
    }
    const copy = JSON.parse(JSON.stringify(INITIAL));
    saveStore(copy);
    return copy;
  }

  function saveStore(store) {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
  }

  function nextId(arr) {
    return arr.reduce((m, item) => Math.max(m, Number(item.id) || 0), 0) + 1;
  }

  function addAudit(store, action, entity_type, entity_id, details) {
    store.auditLogs.unshift({
      id: nextId(store.auditLogs),
      actor_name: store.settings.name,
      actor_email: store.settings.email,
      action,
      entity_type,
      entity_id,
      details,
      created_at: new Date().toISOString(),
    });
  }

  function paginate(items, page = 1, page_size = 5) {
    const p = Math.max(1, Number(page) || 1);
    const s = Math.max(1, Number(page_size) || 5);
    const total = items.length;
    return {
      items: items.slice((p - 1) * s, p * s),
      total,
      page: p,
      page_size: s,
      total_pages: Math.max(1, Math.ceil(total / s)),
    };
  }

  function isStudentEligible(st, opp) {
    return (
      st.is_eligible &&
      st.backlogs === 0 &&
      st.tenth_pct >= (opp.min_10th_pct || 0) &&
      st.twelfth_pct >= (opp.min_12th_pct || 0) &&
      st.grad_pct >= (opp.min_grad_pct || 0) &&
      (!(opp.eligible_courses || []).length || opp.eligible_courses.includes(st.course))
    );
  }

  function enrichApplication(store, app) {
    const st = store.students.find((s) => s.id === app.student_id) || {};
    const job = store.opportunities.find((o) => o.id === app.job_id) || {};
    return {
      ...app,
      student_code: st.student_code || "",
      student_name: st.name || "Student",
      course: st.course || "MCA",
      email: st.email || "",
      contact_number: st.contact_number || "",
      tenth_school: st.tenth_school || "High School",
      tenth_pct: st.tenth_pct || 0,
      twelfth_college: st.twelfth_college || "Junior College",
      twelfth_pct: st.twelfth_pct || 0,
      grad_college: st.grad_college || "MES IMCC Pune",
      grad_pct: st.grad_pct || 0,
      current_semester: st.current_semester || "Semester 2",
      backlogs: st.backlogs || 0,
      skills: st.skills || [],
      company_name: job.company_name || "Partner",
      job_title: job.title || "Role",
      job_type: job.job_type || "Full-time",
      location: job.location || "Pune",
      salary_package: job.salary_package || "—",
      deadline: job.deadline || "",
    };
  }

  window.PlaceTrackTpoStore = {
    getDashboard() {
      const store = readStore();
      const stages = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"].map((stage) => ({
        stage,
        count: store.applications.filter((a) => a.status === stage).length,
      }));
      return {
        tpo_first_name: (store.settings.name || "Officer").split(" ")[0],
        kpis: {
          total_students: store.students.length,
          active_opportunities: store.opportunities.filter((o) => o.status === "Active").length,
          total_applications: store.applications.length,
          students_placed: store.students.filter((s) => s.placement_status === "Placed").length,
        },
        stage_overview: stages,
        upcoming_activities: store.drives,
        recent_applications: store.applications.slice(0, 5).map((a) => enrichApplication(store, a)),
      };
    },

    globalSearch(q = "") {
      const store = readStore();
      const term = q.trim().toLowerCase();
      return {
        query: q,
        students: store.students
          .filter((s) => `${s.name} ${s.student_code} ${s.course}`.toLowerCase().includes(term))
          .slice(0, 5)
          .map((s) => ({ id: s.id, title: s.name, subtitle: `${s.student_code} · ${s.course}`, target: `/tpo/students?search=${encodeURIComponent(s.name)}` })),
        opportunities: store.opportunities
          .filter((o) => `${o.title} ${o.company_name}`.toLowerCase().includes(term))
          .slice(0, 5)
          .map((o) => ({ id: o.id, title: o.title, subtitle: `${o.company_name} · ${o.status}`, target: `/tpo/opportunities?search=${encodeURIComponent(o.title)}` })),
        applications: store.applications
          .map((a) => enrichApplication(store, a))
          .filter((a) => `${a.student_name} ${a.company_name} ${a.application_code}`.toLowerCase().includes(term))
          .slice(0, 5)
          .map((a) => ({ id: a.id, title: a.student_name, subtitle: `${a.company_name} · ${a.status}`, target: `/tpo/applications/${a.id}` })),
      };
    },

    listCompanies(params = {}) {
      const store = readStore();
      const q = (params.search || "").toLowerCase();
      return store.companies
        .filter((c) => `${c.name} ${c.industry || ""}`.toLowerCase().includes(q))
        .map((c) => {
          const count = store.opportunities.filter((o) => o.company_name.toLowerCase() === c.name.toLowerCase()).length;
          return {
            ...c,
            total_opportunities: count,
            opportunities_count: count,
          };
        });
    },

    createCompany(payload) {
      const store = readStore();
      if (store.companies.some((c) => c.name.toLowerCase() === payload.name.trim().toLowerCase())) {
        throw new Error("A company with that name already exists.");
      }
      const item = { id: nextId(store.companies), ...payload };
      store.companies.push(item);
      addAudit(store, "CREATE_COMPANY", "company", item.id, `Added ${item.name}`);
      saveStore(store);
      return item;
    },

    updateCompany(id, payload) {
      const store = readStore();
      const comp = store.companies.find((c) => c.id === Number(id));
      if (!comp) throw new Error("Company not found.");
      const prevName = comp.name;
      Object.assign(comp, payload);
      store.opportunities.forEach((o) => {
        if (o.company_name === prevName && payload.name) o.company_name = payload.name;
      });
      addAudit(store, "UPDATE_COMPANY", "company", comp.id, `Updated ${comp.name}`);
      saveStore(store);
      return comp;
    },

    deleteCompany(id) {
      const store = readStore();
      const comp = store.companies.find((c) => c.id === Number(id));
      if (!comp) throw new Error("Company not found.");
      if (store.opportunities.some((o) => o.company_name.toLowerCase() === comp.name.toLowerCase())) {
        const err = new Error("Cannot delete company with active or historical opportunities.");
        err.status = 409;
        throw err;
      }
      store.companies = store.companies.filter((c) => c.id !== Number(id));
      addAudit(store, "DELETE_COMPANY", "company", Number(id), `Removed ${comp.name}`);
      saveStore(store);
      return { ok: true };
    },

    listOpportunities(params = {}) {
      const store = readStore();
      const q = (params.search || "").toLowerCase();
      let list = store.opportunities.map((o) => {
        const appCount = store.applications.filter((a) => a.job_id === o.id).length;
        return {
          ...o,
          eligible_count: store.students.filter((st) => isStudentEligible(st, o)).length,
          applicant_count: appCount,
          applications_count: appCount,
        };
      });
      if (q) list = list.filter((o) => `${o.title} ${o.company_name} ${o.location}`.toLowerCase().includes(q));
      if (params.status && params.status !== "All") list = list.filter((o) => o.status === params.status);
      if (params.job_type && params.job_type !== "All") list = list.filter((o) => o.job_type === params.job_type);
      if (params.sort_by === "company" || params.sort_by === "company_asc") list.sort((a, b) => a.company_name.localeCompare(b.company_name));
      else if (params.sort_by === "deadline" || params.sort_by === "deadline_asc") list.sort((a, b) => (a.deadline || "").localeCompare(b.deadline || ""));
      else if (params.sort_by === "oldest") list.sort((a, b) => a.id - b.id);
      else list.sort((a, b) => b.id - a.id);

      const stats = {
        total: store.opportunities.length,
        active: store.opportunities.filter((o) => o.status === "Active").length,
        draft: store.opportunities.filter((o) => o.status === "Draft").length,
        closed: store.opportunities.filter((o) => o.status === "Closed").length,
      };
      return { stats, ...paginate(list, params.page, params.page_size) };
    },

    getOpportunity(id) {
      const store = readStore();
      const opp = store.opportunities.find((o) => o.id === Number(id));
      if (!opp) throw new Error("Opportunity not found.");
      return opp;
    },

    createOpportunity(payload) {
      const store = readStore();
      const item = { id: nextId(store.opportunities), is_verified: false, ...payload };
      store.opportunities.push(item);
      addAudit(store, "CREATE_OPPORTUNITY", "opportunity", item.id, `Created ${item.company_name} — ${item.title}`);
      saveStore(store);
      return item;
    },

    updateOpportunity(id, payload) {
      const store = readStore();
      const opp = store.opportunities.find((o) => o.id === Number(id));
      if (!opp) throw new Error("Opportunity not found.");
      Object.assign(opp, payload);
      addAudit(store, "UPDATE_OPPORTUNITY", "opportunity", opp.id, `Updated ${opp.company_name} — ${opp.title}`);
      saveStore(store);
      return opp;
    },

    changeOpportunityStatus(id, status) {
      return this.updateOpportunity(id, { status });
    },

    verifyOpportunity(id, is_verified) {
      const store = readStore();
      const opp = store.opportunities.find((o) => o.id === Number(id));
      if (!opp) throw new Error("Opportunity not found.");
      opp.is_verified = Boolean(is_verified);
      addAudit(store, "VERIFY_OPPORTUNITY", "opportunity", opp.id, `${opp.is_verified ? "Verified" : "Unverified"} ${opp.title}`);
      saveStore(store);
      return opp;
    },

    getEligibleStudents(id) {
      const store = readStore();
      const opp = store.opportunities.find((o) => o.id === Number(id));
      if (!opp) throw new Error("Opportunity not found.");
      return store.students.filter((st) => isStudentEligible(st, opp));
    },

    deleteOpportunity(id) {
      const store = readStore();
      if (store.applications.some((a) => a.job_id === Number(id))) {
        const err = new Error("Cannot delete opportunity because student applications exist.");
        err.status = 409;
        throw err;
      }
      store.opportunities = store.opportunities.filter((o) => o.id !== Number(id));
      addAudit(store, "DELETE_OPPORTUNITY", "opportunity", Number(id), "Deleted opportunity");
      saveStore(store);
      return { ok: true };
    },

    listDrives() {
      const store = readStore();
      return store.drives.map((d) => ({
        ...d,
        company_name: store.companies.find((c) => c.id === d.company_id)?.name || d.company_name || null,
      }));
    },

    createDrive(payload) {
      const store = readStore();
      let comp = store.companies.find((c) => c.name.toLowerCase() === payload.company_name.trim().toLowerCase());
      if (!comp) {
        comp = { id: nextId(store.companies), name: payload.company_name.trim(), industry: "Partner", website: "" };
        store.companies.push(comp);
      }
      const item = { id: nextId(store.drives), company_id: comp.id, ...payload };
      store.drives.push(item);
      addAudit(store, "CREATE_DRIVE", "drive", item.id, `Scheduled ${item.title}`);
      saveStore(store);
      return item;
    },

    updateDrive(id, payload) {
      const store = readStore();
      const d = store.drives.find((x) => x.id === Number(id));
      if (!d) throw new Error("Drive not found.");
      Object.assign(d, payload);
      addAudit(store, "UPDATE_DRIVE", "drive", d.id, `Updated ${d.title}`);
      saveStore(store);
      return d;
    },

    deleteDrive(id) {
      const store = readStore();
      store.drives = store.drives.filter((x) => x.id !== Number(id));
      addAudit(store, "DELETE_DRIVE", "drive", Number(id), "Deleted drive");
      saveStore(store);
      return { ok: true };
    },

    listApplications(params = {}) {
      const store = readStore();
      const q = (params.search || "").toLowerCase();
      let list = store.applications.map((a) => enrichApplication(store, a));
      if (q) list = list.filter((a) => `${a.student_name} ${a.company_name} ${a.job_title}`.toLowerCase().includes(q));
      if (params.opportunity_id) list = list.filter((a) => a.job_id === Number(params.opportunity_id));
      if (params.status === "Pending Review") list = list.filter((a) => a.status === "Applied" || a.status === "Under Review");
      else if (params.status && params.status !== "All") list = list.filter((a) => a.status === params.status);
      if (params.course && params.course !== "All") list = list.filter((a) => a.course === params.course);
      if (params.sort_by === "oldest") list.sort((a, b) => a.applied_at.localeCompare(b.applied_at));
      else if (params.sort_by === "student_asc") list.sort((a, b) => a.student_name.localeCompare(b.student_name));
      else list.sort((a, b) => b.applied_at.localeCompare(a.applied_at));

      const stats = {
        total: store.applications.length,
        applied: store.applications.filter((a) => a.status === "Applied").length,
        shortlisted: store.applications.filter((a) => a.status === "Shortlisted").length,
        selected: store.applications.filter((a) => a.status === "Selected").length,
      };
      return { stats, ...paginate(list, params.page, params.page_size) };
    },

    getApplicationDetail(id) {
      const store = readStore();
      const app = store.applications.find((a) => a.id === Number(id));
      if (!app) throw new Error("Application not found.");
      return enrichApplication(store, app);
    },

    updateApplicationStatus(id, { status, remarks }) {
      const store = readStore();
      const app = store.applications.find((a) => a.id === Number(id));
      if (!app) throw new Error("Application not found.");
      app.status = status;
      app.history.push({
        id: Date.now(),
        status,
        remarks: remarks || `Moved to ${status}`,
        created_at: new Date().toISOString(),
      });
      const st = store.students.find((s) => s.id === app.student_id);
      if (st) {
        const selectedOther = store.applications.find((a) => a.student_id === st.id && a.status === "Selected");
        if (selectedOther) {
          const job = store.opportunities.find((o) => o.id === selectedOther.job_id);
          st.placement_status = "Placed";
          st.placed_company = job?.company_name || st.placed_company;
        } else {
          st.placement_status = "Not Placed";
          st.placed_company = null;
        }
      }
      addAudit(store, "UPDATE_APPLICATION_STATUS", "application", app.id, `Updated #${app.id} to ${status}`);
      saveStore(store);
      return enrichApplication(store, app);
    },

    listStudents(params = {}) {
      const store = readStore();
      const q = (params.search || "").toLowerCase();
      let list = [...store.students];
      if (q) list = list.filter((s) => `${s.name} ${s.student_code} ${s.email}`.toLowerCase().includes(q));
      if (params.course && params.course !== "All") list = list.filter((s) => s.course === params.course);
      if (params.academic_year && params.academic_year !== "All Years") list = list.filter((s) => s.academic_year === params.academic_year);
      if (params.placement_status && params.placement_status !== "All") list = list.filter((s) => s.placement_status === params.placement_status);
      if (params.eligibility === "Eligible") list = list.filter((s) => s.is_eligible);
      if (params.eligibility === "Not Eligible") list = list.filter((s) => !s.is_eligible);
      if (params.sort_by === "name_asc") list.sort((a, b) => a.name.localeCompare(b.name));
      else if (params.sort_by === "grad_desc") list.sort((a, b) => b.grad_pct - a.grad_pct);
      else list.sort((a, b) => b.id - a.id);

      const stats = {
        total: store.students.length,
        eligible: store.students.filter((s) => s.is_eligible).length,
        placed: store.students.filter((s) => s.placement_status === "Placed").length,
        not_placed: store.students.filter((s) => s.placement_status !== "Placed").length,
      };
      const courses = Array.from(new Set(store.students.map((s) => s.course).filter(Boolean))).sort();
      const academic_years = Array.from(new Set(store.students.map((s) => s.academic_year).filter(Boolean))).sort().reverse();
      return { stats, courses, academic_years, ...paginate(list, params.page, params.page_size) };
    },

    createStudent(payload) {
      const store = readStore();
      if (store.students.some((s) => s.email === payload.email || s.student_code === payload.student_code)) {
        throw new Error("A student with this email or code already exists.");
      }
      const item = { id: nextId(store.students), tenth_school: "High School", twelfth_college: "Jr College", grad_college: "MES IMCC Pune", ...payload };
      store.students.push(item);
      addAudit(store, "CREATE_STUDENT", "student", item.id, `Added ${item.name}`);
      saveStore(store);
      return item;
    },

    updateStudent(id, payload) {
      const store = readStore();
      const st = store.students.find((s) => s.id === Number(id));
      if (!st) throw new Error("Student not found.");
      Object.assign(st, payload);
      addAudit(store, "UPDATE_STUDENT", "student", st.id, `Updated ${st.name}`);
      saveStore(store);
      return st;
    },

    getStudentApplications(id) {
      const store = readStore();
      return store.applications.filter((a) => a.student_id === Number(id)).map((a) => enrichApplication(store, a));
    },

    getReports(academic_year, placement_status = "Placed") {
      const store = readStore();
      const students =
        academic_year && academic_year !== "All Years"
          ? store.students.filter((s) => s.academic_year === academic_year)
          : store.students;
      const eligible = students.filter((s) => s.is_eligible).length;
      const placed = students.filter((s) => s.placement_status === "Placed").length;
      const stages = ["Applied", "Under Review", "Shortlisted", "Assessment", "Interview", "Selected", "Rejected"];
      const courses = Array.from(new Set(store.students.map((s) => s.course).filter(Boolean))).sort();
      const available_academic_years = Array.from(
        new Set(["2026–2027", "2025–2026", "2024–2025", "2023–2024", ...store.students.map((s) => s.academic_year).filter(Boolean)])
      ).sort().reverse();
      const byCompany = {};
      students
        .filter((s) => s.placement_status === "Placed" && s.placed_company)
        .forEach((s) => {
          byCompany[s.placed_company] = (byCompany[s.placed_company] || 0) + 1;
        });

      const filteredList = students.filter((s) => {
        if (placement_status === "Placed") return s.placement_status === "Placed";
        if (placement_status === "Not Placed") return s.placement_status !== "Placed";
        return true;
      });
      const yearBuckets = {};
      store.students.forEach((s) => {
        const yr = s.academic_year || "Unspecified";
        if (!yearBuckets[yr]) yearBuckets[yr] = [];
        yearBuckets[yr].push(s);
      });

      return {
        academic_year,
        placement_status,
        available_academic_years,
        kpis: {
          total_registered_students: students.length,
          eligible_students: eligible,
          students_placed: placed,
          placement_rate: eligible > 0 ? Math.round((placed / eligible) * 100) : 0,
        },
        total_applications: store.applications.length,
        status_distribution: stages.map((stage) => ({
          stage,
          count: store.applications.filter((a) => a.status === stage).length,
        })),
        course_wise: courses.map((course) => ({
          course,
          placed_count: students.filter((s) => s.course === course && s.placement_status === "Placed").length,
        })),
        company_wise: Object.entries(byCompany).map(([company_name, selected_count]) => ({ company_name, selected_count })),
        monthly_trends: ["Aug", "Sep", "Oct", "Nov", "Dec"].map((month) => ({
          month,
          placed_count: students.filter((s) => s.placed_month === month).length,
        })),
        placed_students_list: filteredList.map((s) => ({
          id: s.id,
          student_code: s.student_code,
          name: s.name,
          email: s.email,
          course: s.course,
          academic_year: s.academic_year || "2026–2027",
          grad_pct: s.grad_pct || 0,
          placement_status: s.placement_status,
          placed_company: s.placed_company || "—",
          placed_month: s.placed_month || "—",
        })),
        academic_year_wise: Object.keys(yearBuckets)
          .sort()
          .reverse()
          .map((yr) => {
            const list = yearBuckets[yr];
            const yrElig = list.filter((x) => x.is_eligible).length;
            const yrPlaced = list.filter((x) => x.placement_status === "Placed").length;
            return {
              academic_year: yr,
              total_students: list.length,
              eligible_students: yrElig,
              placed_students: yrPlaced,
              not_placed_students: list.length - yrPlaced,
              placement_rate: yrElig > 0 ? Math.round((yrPlaced / yrElig) * 1000) / 10 : 0,
            };
          }),
      };
    },

    listNotifications(params = {}) {
      const store = readStore();
      let list = [...store.notifications];
      const counts = {
        all: list.length,
        unread: list.filter((n) => !n.is_read).length,
        read: list.filter((n) => n.is_read).length,
      };
      if (params.tab === "unread") list = list.filter((n) => !n.is_read);
      if (params.tab === "read") list = list.filter((n) => n.is_read);
      if (params.category && params.category !== "All Categories") list = list.filter((n) => n.category === params.category);
      return { counts, ...paginate(list, params.page, params.page_size || 6) };
    },

    markNotificationRead(id) {
      const store = readStore();
      const n = store.notifications.find((x) => x.id === Number(id));
      if (n) n.is_read = true;
      saveStore(store);
      return n;
    },

    markAllNotificationsRead() {
      const store = readStore();
      store.notifications.forEach((n) => {
        n.is_read = true;
      });
      saveStore(store);
      return { ok: true };
    },

    deleteNotification(id) {
      const store = readStore();
      store.notifications = store.notifications.filter((x) => x.id !== Number(id));
      saveStore(store);
      return { ok: true };
    },

    listAuditLogs(params = {}) {
      const store = readStore();
      const q = (params.search || "").toLowerCase();
      const aliases = { opportunity: "job_opportunity", student: "student_profile", drive: "campus_drive", settings: "user" };
      const targetEntity = aliases[params.entity_type] || params.entity_type;
      let list = [...store.auditLogs];
      if (q) list = list.filter((l) => `${l.actor_name} ${l.action} ${l.entity_type} ${l.details}`.toLowerCase().includes(q));
      if (targetEntity) list = list.filter((l) => (aliases[l.entity_type] || l.entity_type) === targetEntity);
      return paginate(list, params.page, params.page_size || 10);
    },

    getSettings: () => readStore().settings,

    updateProfile(payload) {
      const store = readStore();
      Object.assign(store.settings, payload);
      addAudit(store, "UPDATE_PROFILE", "settings", 1, "Updated TPO profile details");
      saveStore(store);
      return store.settings;
    },

    updatePreferences(payload) {
      const store = readStore();
      store.settings.notification_preferences = payload.notification_preferences;
      store.settings.admin_preferences = payload.admin_preferences;
      addAudit(store, "UPDATE_PREFERENCES", "settings", 1, "Updated TPO preferences");
      saveStore(store);
      return store.settings;
    },

    requestAccountDeletion() {
      const store = readStore();
      store.settings.deletion_requested = true;
      addAudit(store, "REQUEST_DELETION", "settings", 1, "Submitted institutional deletion request");
      saveStore(store);
      return store.settings;
    },
  };
})();
