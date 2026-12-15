import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Calendar,
  CalendarPlus,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { tpoApi } from "../../api/tpoApi";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import TpoLayout from "../../components/TpoLayout";
import { useToast } from "../../context/ToastContext";

export default function DrivesAndCompanies() {
  const { showToast } = useToast();

  const [tab, setTab] = useState("drives");
  const [companies, setCompanies] = useState([]);
  const [drives, setDrives] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [companyModal, setCompanyModal] = useState(null);
  const [companyForm, setCompanyForm] = useState({ name: "", industry: "", website: "" });
  const [companyError, setCompanyError] = useState("");

  const [driveModal, setDriveModal] = useState(null);
  const [driveForm, setDriveForm] = useState({
    company_name: "",
    title: "",
    drive_date: "",
    time_label: "10:00 AM",
    location: "Placement cell",
    activity_type: "Drive",
  });
  const [driveError, setDriveError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([tpoApi.listCompanies(), tpoApi.listDrives()])
      .then(([compList, driveList]) => {
        setCompanies(compList || []);
        setDrives(driveList || []);
      })
      .catch(() => showToast("Unable to load companies and drives.", "error"))
      .finally(() => setLoading(false));
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCompanyCreate = () => {
    setCompanyForm({ name: "", industry: "Information Technology", website: "" });
    setCompanyError("");
    setCompanyModal({ mode: "create" });
  };

  const openCompanyEdit = (comp) => {
    setCompanyForm({
      name: comp.name,
      industry: comp.industry || "Information Technology",
      website: comp.website || "",
    });
    setCompanyError("");
    setCompanyModal({ mode: "edit", id: comp.id });
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setCompanyError("");
    if (!companyForm.name.trim()) {
      setCompanyError("Company name is required.");
      return;
    }
    setSaving(true);
    try {
      if (companyModal.mode === "edit") {
        await tpoApi.updateCompany(companyModal.id, companyForm);
        showToast("Company updated successfully.");
      } else {
        await tpoApi.createCompany(companyForm);
        showToast("Partner company added.");
      }
      setCompanyModal(null);
      loadData();
    } catch (err) {
      setCompanyError(err.response?.data?.detail || "Unable to save company.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCompany = async (comp) => {
    try {
      await tpoApi.deleteCompany(comp.id);
      showToast(`Removed ${comp.name}.`);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.detail || "Unable to remove company.", "error");
    }
  };

  const openDriveCreate = () => {
    setDriveForm({
      company_name: companies[0]?.name || "",
      title: "",
      drive_date: "",
      time_label: "10:00 AM",
      location: "Placement cell",
      activity_type: "Drive",
    });
    setDriveError("");
    setDriveModal({ mode: "create" });
  };

  const openDriveEdit = (drive) => {
    setDriveForm({
      company_name: drive.company_name || "",
      title: drive.title,
      drive_date: drive.drive_date,
      time_label: drive.time_label,
      location: drive.location,
      activity_type: drive.activity_type,
    });
    setDriveError("");
    setDriveModal({ mode: "edit", id: drive.id });
  };

  const handleSaveDrive = async (e) => {
    e.preventDefault();
    setDriveError("");
    if (!driveForm.company_name.trim() || !driveForm.title.trim() || !driveForm.drive_date) {
      setDriveError("Company, title, and date are required.");
      return;
    }
    setSaving(true);
    try {
      if (driveModal.mode === "edit") {
        await tpoApi.updateDrive(driveModal.id, driveForm);
        showToast("Campus drive updated.");
      } else {
        await tpoApi.createDrive(driveForm);
        showToast("Campus drive scheduled.");
      }
      setDriveModal(null);
      loadData();
    } catch (err) {
      setDriveError(err.response?.data?.detail || "Unable to save drive.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDrive = async (drive) => {
    try {
      await tpoApi.deleteDrive(drive.id);
      showToast(`Cancelled "${drive.title}".`);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.detail || "Unable to delete drive.", "error");
    }
  };

  const term = search.trim().toLowerCase();
  const filteredCompanies = companies.filter(
    (c) =>
      !term ||
      c.name.toLowerCase().includes(term) ||
      c.industry.toLowerCase().includes(term)
  );
  const filteredDrives = drives.filter(
    (d) =>
      !term ||
      d.title.toLowerCase().includes(term) ||
      (d.company_name || "").toLowerCase().includes(term) ||
      d.location.toLowerCase().includes(term)
  );

  const totalSelected = companies.reduce((acc, c) => acc + c.selected_students_count, 0);

  return (
    <TpoLayout title="Companies & Drives">
      <div className="mx-auto flex max-w-[1136px] flex-col gap-[24px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-poppins text-[28px] font-semibold leading-[40px] text-[#172d4b]">
              Companies &amp; Campus Drives
            </h2>
            <p className="mt-1 text-[15px] text-[#64748b]">
              Manage recruiting partner companies and schedule campus placement drives.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openCompanyCreate}
              className="inline-flex h-[44px] items-center gap-2 rounded-[8px] border border-[#dce5f0] bg-white px-4 text-[13px] font-medium text-[#315e91] hover:bg-[#f7f9fc]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Company</span>
            </button>
            <button
              type="button"
              onClick={openDriveCreate}
              className="inline-flex h-[44px] items-center gap-2 rounded-[8px] bg-[#315e91] px-4 text-[13px] font-medium text-white hover:bg-[#274d78]"
            >
              <CalendarPlus className="h-4 w-4" />
              <span>Schedule Drive</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-3">
          <KpiCard
            label="Partner Companies"
            value={companies.length}
            icon={Building2}
            iconBg="bg-[#edf3fa]"
            iconColor="text-[#315e91]"
            loading={loading}
          />
          <KpiCard
            label="Scheduled Drives"
            value={drives.length}
            icon={Calendar}
            iconBg="bg-[#f2edfa]"
            iconColor="text-[#7455a8]"
            loading={loading}
          />
          <KpiCard
            label="Total Selections"
            value={totalSelected}
            icon={Users}
            iconBg="bg-[#e8f5ee]"
            iconColor="text-[#28795f]"
            loading={loading}
          />
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dfe7f2]">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setTab("drives")}
              className={`flex h-[44px] items-center gap-2 border-b-[3px] px-3 text-[14px] ${
                tab === "drives"
                  ? "border-[#315e91] font-medium text-[#315e91]"
                  : "border-transparent text-[#64748b] hover:text-[#172d4b]"
              }`}
            >
              <span>Campus Drives</span>
              <span className="rounded bg-[#e6eef8] px-2 py-0.5 text-[11px] font-medium text-[#315e91]">
                {drives.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab("companies")}
              className={`flex h-[44px] items-center gap-2 border-b-[3px] px-3 text-[14px] ${
                tab === "companies"
                  ? "border-[#315e91] font-medium text-[#315e91]"
                  : "border-transparent text-[#64748b] hover:text-[#172d4b]"
              }`}
            >
              <span>Partner Companies</span>
              <span className="rounded bg-[#e6eef8] px-2 py-0.5 text-[11px] font-medium text-[#315e91]">
                {companies.length}
              </span>
            </button>
          </div>

          <div className="pb-2">
            <div className="flex h-[38px] w-[280px] items-center gap-2 rounded-[8px] border border-[#e5eaf1] bg-white px-3">
              <Search className="h-4 w-4 text-[#64748b]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter drives or companies..."
                className="w-full text-[13px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {tab === "drives" ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredDrives.map((drive) => {
              const dt = new Date(`${drive.drive_date}T00:00:00`);
              const month = dt.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
              const day = dt.getDate();
              return (
                <div
                  key={drive.id}
                  className="flex flex-col justify-between rounded-[12px] border border-[#e2e8f0] bg-white p-5 shadow-[0px_2px_6px_0px_#172d4b08]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-[48px] w-[46px] shrink-0 flex-col items-center justify-center rounded-[8px] bg-[#edf3fa]">
                          <span className="text-[10px] font-semibold text-[#315e91]">{month}</span>
                          <span className="font-poppins text-[18px] font-semibold leading-[22px] text-[#172d4b]">
                            {day}
                          </span>
                        </div>
                        <div>
                          <span className="inline-block rounded bg-[#f1f5fa] px-2 py-0.5 text-[11px] font-medium text-[#315e91]">
                            {drive.activity_type}
                          </span>
                          <p className="mt-1 text-[12px] text-[#64748b]">
                            {drive.company_name || "Placement Cell"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDriveEdit(drive)}
                          className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#f3f6fa] hover:text-[#172d4b]"
                          title="Edit drive"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDrive(drive)}
                          className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#fbeff2] hover:text-[#a54356]"
                          title="Cancel drive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <h4 className="mt-3 font-poppins text-[16px] font-semibold text-[#172d4b]">
                      {drive.title}
                    </h4>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#eef2f7] pt-3 text-[12px] text-[#64748b]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {drive.time_label} · {drive.location}
                    </span>
                  </div>
                </div>
              );
            })}
            {!loading && filteredDrives.length === 0 && (
              <div className="col-span-full rounded-[12px] border border-[#e2e8f0] bg-white p-12 text-center text-[13px] text-[#64748b]">
                No campus drives match your filter.
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-[12px] border border-[#e2e8f0] bg-white shadow-[0px_2px_6px_0px_#172d4b08]">
            <table className="w-full text-left">
              <thead>
                <tr className="h-[46px] bg-[#f7f9fc] text-[12px] font-medium text-[#64748b]">
                  <th className="px-[20px]">Company Name</th>
                  <th className="px-4">Industry</th>
                  <th className="px-4">Active / Total Jobs</th>
                  <th className="px-4">Drives</th>
                  <th className="px-4">Selections</th>
                  <th className="px-[20px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8eef5] text-[13px]">
                {filteredCompanies.map((comp) => (
                  <tr key={comp.id} className="h-[60px] hover:bg-[#f8fbff]">
                    <td className="px-[20px]">
                      <p className="font-medium text-[#172d4b]">{comp.name}</p>
                      {comp.website && (
                        <a
                          href={comp.website}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#315e91] hover:underline"
                        >
                          <span>{comp.website}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                    <td className="px-4 text-[#64748b]">{comp.industry}</td>
                    <td className="px-4 text-[#172d4b]">
                      {comp.active_opportunities} active / {comp.total_opportunities} total
                    </td>
                    <td className="px-4 text-[#64748b]">{comp.drives_count}</td>
                    <td className="px-4 font-medium text-[#28795f]">
                      {comp.selected_students_count}
                    </td>
                    <td className="px-[20px]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openCompanyEdit(comp)}
                          className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#edf3fa] hover:text-[#315e91]"
                          title="Edit company"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCompany(comp)}
                          className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#fbeff2] hover:text-[#a54356]"
                          title="Delete company"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Company Modal */}
      <Modal open={Boolean(companyModal)} onClose={() => setCompanyModal(null)} showClose>
        <h3 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
          {companyModal?.mode === "edit" ? "Edit Company" : "Add Partner Company"}
        </h3>
        <form onSubmit={handleSaveCompany} className="mt-4 flex flex-col gap-4">
          <div>
            <label className="text-[13px] font-medium text-[#172d4b]">Company Name *</label>
            <input
              type="text"
              value={companyForm.name}
              onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
              className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[13px] font-medium text-[#172d4b]">Industry</label>
            <input
              type="text"
              value={companyForm.industry}
              onChange={(e) => setCompanyForm({ ...companyForm, industry: e.target.value })}
              className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[13px] font-medium text-[#172d4b]">Website</label>
            <input
              type="text"
              value={companyForm.website}
              onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
              placeholder="https://company.com"
              className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
            />
          </div>
          {companyError && <p className="text-[12px] text-[#a54356]">{companyError}</p>}
          <div className="mt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCompanyModal(null)}
              className="h-[42px] rounded-[6px] border border-[#dce5f0] px-5 text-[13px] font-medium text-[#315e91]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-[42px] rounded-[6px] bg-[#315e91] px-5 text-[13px] font-medium text-white"
            >
              {saving ? "Saving..." : "Save Company"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add/Edit Drive Modal */}
      <Modal open={Boolean(driveModal)} onClose={() => setDriveModal(null)} showClose>
        <h3 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
          {driveModal?.mode === "edit" ? "Edit Campus Drive" : "Schedule Campus Drive"}
        </h3>
        <form onSubmit={handleSaveDrive} className="mt-4 flex flex-col gap-4">
          <div>
            <label className="text-[13px] font-medium text-[#172d4b]">Company Name *</label>
            <input
              type="text"
              list="drive-companies-list"
              value={driveForm.company_name}
              onChange={(e) => setDriveForm({ ...driveForm, company_name: e.target.value })}
              className="mt-1 h-[42px] w-full rounded-[8px] border border-[#e5eaf1] px-3 text-[13px] focus:border-[#315e91] focus:outline-none"
            />
            <datalist id="drive-companies-list">
              {companies.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="text-[13px] font-medium text-[#172d4b]">Drive / Event Title *</label>
            <input
              type="text"
              value={driveForm.title}
              onChange={(e) => setDriveForm({ ...driveForm, title: e.target.value })}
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
              <label className="text-[13px] font-medium text-[#172d4b]">Venue / Location</label>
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
                <option value="Drive">Campus Drive</option>
                <option value="Interview">Interview</option>
                <option value="Assessment">Assessment</option>
                <option value="Workshop">Workshop</option>
              </select>
            </div>
          </div>
          {driveError && <p className="text-[12px] text-[#a54356]">{driveError}</p>}
          <div className="mt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDriveModal(null)}
              className="h-[42px] rounded-[6px] border border-[#dce5f0] px-5 text-[13px] font-medium text-[#315e91]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-[42px] rounded-[6px] bg-[#315e91] px-5 text-[13px] font-medium text-white"
            >
              {saving ? "Saving..." : "Save Drive"}
            </button>
          </div>
        </form>
      </Modal>
    </TpoLayout>
  );
}
