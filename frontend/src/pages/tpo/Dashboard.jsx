import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Award, Briefcase, CalendarPlus, FileText, MapPin, Users } from "lucide-react";
import { tpoApi } from "../../api/tpoApi";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import StatusBadge from "../../components/StatusBadge";
import TpoLayout from "../../components/TpoLayout";
import { useToast } from "../../context/ToastContext";

const BAR_COLORS = {
  Applied: "#315e91",
  Shortlisted: "#63a28a",
  Interview: "#c8a94d",
  Selected: "#28795f",
  Rejected: "#c46c80",
};

function formatDateShort(isoString) {
  if (!isoString) return "";
  const dt = new Date(isoString);
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function getMonthDay(dateStr) {
  const dt = new Date(`${dateStr}T00:00:00`);
  return {
    month: dt.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    day: dt.getDate(),
  };
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hoveredStage, setHoveredStage] = useState(null);

  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveForm, setDriveForm] = useState({
    company_name: "",
    title: "",
    drive_date: "",
    time_label: "10:00 AM",
    location: "Placement cell",
    activity_type: "Interview",
  });
  const [driveError, setDriveError] = useState("");
  const [savingDrive, setSavingDrive] = useState(false);

  const loadDashboard = () => {
    setLoading(true);
    tpoApi
      .getDashboard()
      .then((res) => {
        setData(res);
        setError("");
      })
      .catch((err) => {
        setError(err.response?.data?.detail || "Failed to load dashboard overview.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleCreateDrive = async (e) => {
    e.preventDefault();
    setDriveError("");
    if (!driveForm.company_name.trim() || !driveForm.title.trim() || !driveForm.drive_date) {
      setDriveError("Company, drive title, and date are required.");
      return;
    }
    setSavingDrive(true);
    try {
      await tpoApi.createDrive(driveForm);
      setDriveModalOpen(false);
      setDriveForm({
        company_name: "",
        title: "",
        drive_date: "",
        time_label: "10:00 AM",
        location: "Placement cell",
        activity_type: "Interview",
      });
      showToast("Campus drive scheduled successfully.");
      loadDashboard();
    } catch (err) {
      setDriveError(err.response?.data?.detail || "Unable to schedule drive.");
    } finally {
      setSavingDrive(false);
    }
  };

  const kpis = data?.kpis || {
    total_students: 0,
    active_opportunities: 0,
    total_applications: 0,
    students_placed: 0,
  };

  const stages = data?.stage_overview || [
    { stage: "Applied", count: 0 },
    { stage: "Shortlisted", count: 0 },
    { stage: "Interview", count: 0 },
    { stage: "Selected", count: 0 },
    { stage: "Rejected", count: 0 },
  ];
  const rawMax = Math.max(4, ...stages.map((s) => s.count));
  const yMax = Math.ceil(rawMax / 4) * 4;
  const ticks = [yMax, Math.round((yMax * 3) / 4), Math.round(yMax / 2), Math.round(yMax / 4), 0];

  return (
    <TpoLayout title="Dashboard">
      <div className="mx-auto flex max-w-[1136px] flex-col gap-[24px]">
        {/* Welcome Heading */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-poppins text-[28px] font-semibold leading-[40px] text-[#172d4b]">
              Welcome back, {data?.tpo_first_name || "Officer"}!
            </h2>
            <p className="mt-1 text-[15px] font-normal leading-[22px] text-[#64748b]">
              Here&apos;s an overview of your college placement activities.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDriveModalOpen(true)}
              className="inline-flex h-[42px] items-center gap-2 rounded-[8px] border border-[#dce5f0] bg-white px-4 text-[13px] font-medium text-[#315e91] shadow-sm transition-colors hover:bg-[#f7f9fc]"
            >
              <CalendarPlus className="h-4 w-4" />
              <span>Schedule Drive</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/tpo/opportunities/new")}
              className="inline-flex h-[42px] items-center gap-2 rounded-[8px] bg-[#315e91] px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-[#274d78]"
            >
              <span>+ New Opportunity</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-[10px] border border-[#e9b9c4] bg-[#fbeff2] px-4 py-3 text-[13px] text-[#a54356]">
            {error}
          </div>
        )}

        {/* Interactive KPI Cards */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Total Students"
            value={kpis.total_students.toLocaleString()}
            icon={Users}
            iconBg="bg-[#edf3fa]"
            iconColor="text-[#315e91]"
            loading={loading}
            onClick={() => navigate("/tpo/students")}
          />
          <KpiCard
            label="Active Opportunities"
            value={kpis.active_opportunities.toLocaleString()}
            icon={Briefcase}
            iconBg="bg-[#edf3fa]"
            iconColor="text-[#315e91]"
            loading={loading}
            onClick={() => navigate("/tpo/opportunities")}
          />
          <KpiCard
            label="Total Applications"
            value={kpis.total_applications.toLocaleString()}
            icon={FileText}
            iconBg="bg-[#f2edfa]"
            iconColor="text-[#7455a8]"
            loading={loading}
            onClick={() => navigate("/tpo/applications")}
          />
          <KpiCard
            label="Students Placed"
            value={kpis.students_placed.toLocaleString()}
            icon={Award}
            iconBg="bg-[#e8f5ee]"
            iconColor="text-[#28795f]"
            loading={loading}
            onClick={() => navigate("/tpo/students?placement_status=Placed")}
          />
        </div>

        {/* Chart + Upcoming Activities */}
        <div className="grid grid-cols-1 gap-[24px] lg:grid-cols-12">
          <div className="rounded-[12px] border border-[#e2e8f0] bg-white p-[23px] shadow-[0px_2px_6px_0px_#172d4b08] lg:col-span-8">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-poppins text-[18px] font-semibold leading-[26px] text-[#172d4b]">
                  Placement Overview
                </h3>
                <p className="mt-[2px] text-[12px] font-normal leading-[20px] text-[#64748b]">
                  Students by application stage · click any bar to filter applications
                </p>
              </div>
              {hoveredStage && (
                <span className="rounded-md bg-[#f1f5fa] px-2.5 py-1 text-[12px] font-medium text-[#172d4b]">
                  {hoveredStage.stage}: {hoveredStage.count}
                </span>
              )}
            </div>

            <div className="relative mt-[18px] h-[184px] pl-[44px]">
              <div className="relative h-[144px]">
                {ticks.map((tick, idx) => (
                  <div
                    key={`${tick}-${idx}`}
                    style={{ top: `${(idx / (ticks.length - 1)) * 100}%` }}
                    className="absolute inset-x-0 flex items-center"
                  >
                    <span className="absolute -left-[44px] w-[34px] text-right text-[10px] text-[#64748b]">
                      {tick}
                    </span>
                    <div className="h-px w-full bg-[#e8eef5]" />
                  </div>
                ))}

                <div className="relative z-10 grid h-full grid-cols-5 items-end gap-4 px-4">
                  {stages.map((item) => {
                    const heightPx = Math.max(
                      item.count > 0 ? 12 : 0,
                      Math.round((item.count / yMax) * 144)
                    );
                    return (
                      <button
                        key={item.stage}
                        type="button"
                        onMouseEnter={() => setHoveredStage(item)}
                        onMouseLeave={() => setHoveredStage(null)}
                        onClick={() =>
                          navigate(`/tpo/applications?status=${encodeURIComponent(item.stage)}`)
                        }
                        className="group flex flex-col items-center focus:outline-none"
                      >
                        <span className="mb-1 text-[12px] font-medium text-[#172d4b]">
                          {item.count}
                        </span>
                        <div
                          style={{
                            height: `${heightPx}px`,
                            backgroundColor: BAR_COLORS[item.stage] || "#315e91",
                          }}
                          className="w-[46px] rounded-[5px] transition-all group-hover:opacity-85 sm:w-[56px]"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-5 gap-4 px-4 text-center">
                {stages.map((item) => (
                  <span key={item.stage} className="text-[11px] font-medium text-[#64748b]">
                    {item.stage}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Upcoming Activities */}
          <div className="flex flex-col justify-between rounded-[12px] border border-[#e2e8f0] bg-white p-[19px] shadow-[0px_2px_6px_0px_#172d4b08] lg:col-span-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-poppins text-[18px] font-semibold leading-[26px] text-[#172d4b]">
                  Upcoming Activities
                </h3>
                <Link
                  to="/tpo/drives"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#315e91] hover:underline"
                >
                  <span>All</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-[14px] flex flex-col divide-y divide-[#e8eef5]">
                {(data?.upcoming_activities || []).slice(0, 3).map((act) => {
                  const { month, day } = getMonthDay(act.drive_date);
                  return (
                    <div
                      key={act.id}
                      className="flex items-center gap-[14px] py-[10px] first:pt-0 last:pb-0"
                    >
                      <div className="flex h-[46px] w-[42px] shrink-0 flex-col items-center justify-center rounded-[7px] bg-[#edf3fa] text-center">
                        <span className="text-[9px] font-semibold leading-[14px] text-[#315e91]">
                          {month}
                        </span>
                        <span className="font-poppins text-[17px] font-semibold leading-[22px] text-[#172d4b]">
                          {day}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium leading-[20px] text-[#172d4b]">
                          {act.title}
                        </p>
                        <p className="flex items-center gap-1 truncate text-[11px] font-normal leading-[18px] text-[#64748b]">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span>
                            {act.time_label} · {act.location}
                          </span>
                        </p>
                      </div>
                    </div>
                  );
                })}
                {!loading &&
                  (!data?.upcoming_activities || data.upcoming_activities.length === 0) && (
                    <p className="py-8 text-center text-[13px] text-[#64748b]">
                      No upcoming drives scheduled.
                    </p>
                  )}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Applications */}
        <div className="overflow-hidden rounded-[12px] border border-[#e2e8f0] bg-white shadow-[0px_2px_6px_0px_#172d4b08]">
          <div className="flex h-[64px] items-center justify-between px-[20px]">
            <h3 className="font-poppins text-[18px] font-semibold leading-[22px] text-[#172d4b]">
              Recent Applications
            </h3>
            <Link
              to="/tpo/applications"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#315e91] hover:underline"
            >
              <span>View All Applications</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="h-[40px] bg-[#f7f9fc] text-[12px] font-medium text-[#64748b]">
                  <th className="px-[20px]">Student Name</th>
                  <th className="px-4">Company</th>
                  <th className="px-4">Job Role</th>
                  <th className="px-4">Applied Date</th>
                  <th className="px-4">Current Status</th>
                  <th className="px-[20px]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8eef5] text-[13px]">
                {(data?.recent_applications || []).map((app) => (
                  <tr key={app.id} className="h-[54px] transition-colors hover:bg-[#f8fbff]">
                    <td className="px-[20px] font-medium text-[#172d4b]">{app.student_name}</td>
                    <td className="px-4 text-[#172d4b]">{app.company_name}</td>
                    <td className="px-4 text-[#172d4b]">{app.job_title}</td>
                    <td className="px-4 text-[#64748b]">{formatDateShort(app.applied_at)}</td>
                    <td className="px-4">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="px-[20px]">
                      <button
                        type="button"
                        onClick={() => navigate(`/tpo/applications/${app.id}`)}
                        className="font-medium text-[#315e91] hover:underline"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && (!data?.recent_applications || data.recent_applications.length === 0) && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[13px] text-[#64748b]">
                      No student applications submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Schedule Campus Drive Modal */}
      <Modal open={driveModalOpen} onClose={() => setDriveModalOpen(false)} showClose>
        <h3 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
          Schedule Campus Drive / Activity
        </h3>
        <p className="mt-1 text-[13px] text-[#64748b]">
          Add an upcoming placement round, drive, or campus workshop.
        </p>

        <form onSubmit={handleCreateDrive} className="mt-5 flex flex-col gap-4">
          <div>
            <label className="text-[13px] font-medium text-[#172d4b]">Company Name *</label>
            <input
              type="text"
              value={driveForm.company_name}
              onChange={(e) => setDriveForm({ ...driveForm, company_name: e.target.value })}
              placeholder="e.g. TechNova Solutions"
              className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[13px] font-medium text-[#172d4b]">Activity Title *</label>
            <input
              type="text"
              value={driveForm.title}
              onChange={(e) => setDriveForm({ ...driveForm, title: e.target.value })}
              placeholder="e.g. TechNova Technical Interview"
              className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[13px] font-medium text-[#172d4b]">Date *</label>
              <input
                type="date"
                value={driveForm.drive_date}
                onChange={(e) => setDriveForm({ ...driveForm, drive_date: e.target.value })}
                className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#172d4b]">Time</label>
              <input
                type="text"
                value={driveForm.time_label}
                onChange={(e) => setDriveForm({ ...driveForm, time_label: e.target.value })}
                className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[13px] font-medium text-[#172d4b]">Location</label>
              <input
                type="text"
                value={driveForm.location}
                onChange={(e) => setDriveForm({ ...driveForm, location: e.target.value })}
                className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[13px] font-medium text-[#172d4b]">Activity Type</label>
              <select
                value={driveForm.activity_type}
                onChange={(e) => setDriveForm({ ...driveForm, activity_type: e.target.value })}
                className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
              >
                <option value="Interview">Interview</option>
                <option value="Assessment">Assessment</option>
                <option value="Drive">Campus Drive</option>
                <option value="Workshop">Workshop</option>
              </select>
            </div>
          </div>
          {driveError && <p className="text-[12px] text-[#a54356]">{driveError}</p>}
          <div className="mt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDriveModalOpen(false)}
              className="h-[42px] rounded-[6px] border border-[#dce5f0] bg-white px-5 text-[13px] font-medium text-[#315e91]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingDrive}
              className="h-[42px] rounded-[6px] bg-[#315e91] px-5 text-[13px] font-medium text-white disabled:opacity-60"
            >
              {savingDrive ? "Saving..." : "Schedule Drive"}
            </button>
          </div>
        </form>
      </Modal>
    </TpoLayout>
  );
}
