import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  FileEdit,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { tpoApi } from "../../api/tpoApi";
import KpiCard from "../../components/KpiCard";
import Modal from "../../components/Modal";
import PaginationBar from "../../components/PaginationBar";
import StatusBadge from "../../components/StatusBadge";
import TpoLayout from "../../components/TpoLayout";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

function formatDateShort(dateStr) {
  if (!dateStr) return "";
  const dt = new Date(`${dateStr}T00:00:00`);
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function ManageOpportunities() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { adminPrefs } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState("All");
  const [jobType, setJobType] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(
    [5, 10, 25].includes(adminPrefs?.records_per_page) ? adminPrefs.records_per_page : 5
  );

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openMenuId, setOpenMenuId] = useState(null);

  const [detailModal, setDetailModal] = useState(null);
  const [eligibleStudents, setEligibleStudents] = useState([]);
  const [statusModal, setStatusModal] = useState(null);
  const [nextStatus, setNextStatus] = useState("Active");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const paramSearch = searchParams.get("search");
    if (paramSearch !== null) {
      setSearch(paramSearch);
      setPage(1);
    }
  }, [searchParams]);

  const fetchOpportunities = useCallback(() => {
    setLoading(true);
    tpoApi
      .listOpportunities({
        search,
        status: statusFilter,
        job_type: jobType,
        sort_by: sortBy,
        page,
        page_size: pageSize,
      })
      .then((res) => {
        setData(res);
        setError("");
      })
      .catch((err) => {
        setError(err.response?.data?.detail || "Failed to load placement opportunities.");
      })
      .finally(() => setLoading(false));
  }, [search, statusFilter, jobType, sortBy, page, pageSize]);

  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setJobType("All");
    setSortBy("newest");
    setPage(1);
  };

  const openDetails = async (item) => {
    setOpenMenuId(null);
    setDetailModal(item);
    setEligibleStudents([]);
    try {
      const students = await tpoApi.getEligibleStudents(item.id);
      setEligibleStudents(students);
    } catch {
      setEligibleStudents([]);
    }
  };

  const handleToggleVerify = async (opp) => {
    setOpenMenuId(null);
    try {
      const updated = await tpoApi.verifyOpportunity(opp.id, !opp.is_verified);
      showToast(
        updated.is_verified
          ? `${opp.title} marked as Verified.`
          : `${opp.title} marked as Unverified.`,
        "info"
      );
      fetchOpportunities();
    } catch (err) {
      showToast(err.response?.data?.detail || "Unable to update verification.", "error");
    }
  };

  const handleStatusUpdate = async () => {
    if (!statusModal) return;
    setActionError("");
    try {
      await tpoApi.changeOpportunityStatus(statusModal.id, nextStatus);
      showToast(`Status updated to ${nextStatus}.`);
      setStatusModal(null);
      fetchOpportunities();
    } catch (err) {
      setActionError(err.response?.data?.detail || "Failed to update status.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setActionError("");
    try {
      await tpoApi.deleteOpportunity(deleteTarget.id);
      showToast(`Deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
      fetchOpportunities();
    } catch (err) {
      setActionError(err.response?.data?.detail || "Unable to delete opportunity.");
    }
  };

  const handleCloseInsteadOfDelete = async () => {
    if (!deleteTarget) return;
    try {
      await tpoApi.changeOpportunityStatus(deleteTarget.id, "Closed");
      showToast(`Closed "${deleteTarget.title}" safely.`);
      setDeleteTarget(null);
      setActionError("");
      fetchOpportunities();
    } catch (err) {
      setActionError(err.response?.data?.detail || "Failed to close opportunity.");
    }
  };

  const stats = data?.stats || { total: 0, active: 0, draft: 0, closed: 0 };
  const isCompletelyEmpty = !loading && stats.total === 0;

  return (
    <TpoLayout title="Manage Opportunities">
      <div className="mx-auto flex max-w-[1136px] flex-col gap-[24px]">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-poppins text-[28px] font-semibold leading-[40px] text-[#172d4b]">
              Manage Opportunities
            </h2>
            <p className="mt-1 text-[15px] font-normal leading-[22px] text-[#64748b]">
              Create, verify, manage, and track placement opportunities.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/tpo/opportunities/new")}
            className="inline-flex h-[48px] w-[232px] items-center justify-center gap-2 rounded-[8px] bg-[#315e91] text-[14px] font-medium text-white shadow-sm transition-colors hover:bg-[#274d78]"
          >
            <Plus className="h-4 w-4 stroke-[2.2]" />
            <span>Add New Opportunity</span>
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-[16px] sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Total Opportunities"
            value={stats.total}
            icon={Briefcase}
            iconBg="bg-[#edf3fa]"
            iconColor="text-[#315e91]"
            loading={loading}
            onClick={() => {
              setStatusFilter("All");
              setPage(1);
            }}
          />
          <KpiCard
            label="Active"
            value={stats.active}
            icon={CheckCircle2}
            iconBg="bg-[#e8f5ee]"
            iconColor="text-[#28795f]"
            loading={loading}
            onClick={() => {
              setStatusFilter("Active");
              setPage(1);
            }}
          />
          <KpiCard
            label="Draft"
            value={stats.draft}
            icon={FileEdit}
            iconBg="bg-[#f1f3f6]"
            iconColor="text-[#64748b]"
            loading={loading}
            onClick={() => {
              setStatusFilter("Draft");
              setPage(1);
            }}
          />
          <KpiCard
            label="Closed"
            value={stats.closed}
            icon={XCircle}
            iconBg="bg-[#fbeff2]"
            iconColor="text-[#a54356]"
            loading={loading}
            onClick={() => {
              setStatusFilter("Closed");
              setPage(1);
            }}
          />
        </div>

        {error && (
          <div className="rounded-[10px] border border-[#e9b9c4] bg-[#fbeff2] px-4 py-3 text-[13px] text-[#a54356]">
            {error}
          </div>
        )}

        {/* Filter Bar */}
        {!isCompletelyEmpty && (
          <div className="flex flex-wrap items-center gap-[12px] rounded-[12px] border border-[#e2e8f0] bg-white p-[18px] shadow-[0px_2px_6px_0px_#172d4b08]">
            <div className="flex h-[40px] min-w-[240px] flex-1 items-center gap-[10px] rounded-[8px] border border-[#e5eaf1] bg-white px-[11px] focus-within:border-[#315e91]">
              <Search className="h-[17px] w-[17px] shrink-0 text-[#64748b]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by company, job title, or location..."
                className="w-full text-[13px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none"
              />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-[40px] w-[180px] appearance-none rounded-[8px] border border-[#e5eaf1] bg-white pl-[11px] pr-[30px] text-[13px] text-[#172d4b] focus:border-[#315e91] focus:outline-none"
              >
                <option value="All">Offering Status: All</option>
                <option value="Active">Offering Status: Active</option>
                <option value="Draft">Offering Status: Draft</option>
                <option value="Closed">Offering Status: Closed</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-[10px] top-[11px] h-[17px] w-[17px] text-[#64748b]" />
            </div>

            <div className="relative">
              <select
                value={jobType}
                onChange={(e) => {
                  setJobType(e.target.value);
                  setPage(1);
                }}
                className="h-[40px] w-[144px] appearance-none rounded-[8px] border border-[#e5eaf1] bg-white pl-[11px] pr-[30px] text-[13px] text-[#172d4b] focus:border-[#315e91] focus:outline-none"
              >
                <option value="All">Job Type: All</option>
                <option value="Full-time">Full-time</option>
                <option value="Internship">Internship</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-[10px] top-[11px] h-[17px] w-[17px] text-[#64748b]" />
            </div>

            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="h-[40px] w-[204px] appearance-none rounded-[8px] border border-[#e5eaf1] bg-white pl-[11px] pr-[30px] text-[13px] text-[#172d4b] focus:border-[#315e91] focus:outline-none"
              >
                <option value="newest">Sort By: Newest First</option>
                <option value="deadline_asc">Sort By: Earliest Deadline</option>
                <option value="company_asc">Sort By: Company A–Z</option>
                <option value="oldest">Sort By: Oldest First</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-[10px] top-[11px] h-[17px] w-[17px] text-[#64748b]" />
            </div>

            <button
              type="button"
              onClick={handleClearFilters}
              className="h-[40px] px-3 text-[12px] font-medium text-[#315e91] hover:underline"
            >
              Clear Filters
            </button>
          </div>
        )}

        {/* Table or Empty State */}
        <div className="overflow-visible rounded-[12px] border border-[#e2e8f0] bg-white shadow-[0px_2px_6px_0px_#172d4b08]">
          <div className="flex h-[64px] items-center justify-between px-[20px]">
            <h3 className="font-poppins text-[18px] font-semibold text-[#172d4b]">
              All Opportunities
            </h3>
            <span className="text-[12px] text-[#64748b]">
              {data?.total ?? 0} opportunities
            </span>
          </div>

          {isCompletelyEmpty ? (
            <div className="flex h-[400px] flex-col items-center justify-center px-6 text-center">
              <div className="flex h-[72px] w-[72px] items-center justify-center rounded-2xl bg-[#edf3fa] text-[#315e91]">
                <Briefcase className="h-9 w-9" />
              </div>
              <h4 className="mt-[20px] font-poppins text-[22px] font-semibold text-[#172d4b]">
                No opportunities yet
              </h4>
              <p className="mt-[8px] max-w-[520px] text-[14px] leading-[22px] text-[#64748b]">
                Create your first placement opportunity to connect students with their next career step.
              </p>
              <button
                type="button"
                onClick={() => navigate("/tpo/opportunities/new")}
                className="mt-[24px] inline-flex h-[46px] items-center gap-2 rounded-[8px] bg-[#315e91] px-6 text-[14px] font-medium text-white hover:bg-[#274d78]"
              >
                <Plus className="h-4 w-4" />
                <span>Add New Opportunity</span>
              </button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="h-[48px] bg-[#f7f9fc] text-[12px] font-medium text-[#64748b]">
                      <th className="px-[20px]">Company</th>
                      <th className="px-4">Job Title</th>
                      <th className="px-4">Job Type</th>
                      <th className="px-4">Location</th>
                      <th className="px-4">Deadline</th>
                      <th className="px-4">Verification</th>
                      <th className="px-4">Offering Status</th>
                      <th className="px-[20px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e8eef5] text-[13px]">
                    {(data?.items || []).map((opp) => (
                      <tr key={opp.id} className="h-[64px] transition-colors hover:bg-[#f8fbff]">
                        <td className="px-[20px] font-medium text-[#172d4b]">
                          {opp.company_name}
                        </td>
                        <td className="px-4 text-[#172d4b]">
                          <p>{opp.title}</p>
                          <p className="text-[11px] text-[#64748b]">
                            {opp.applicant_count} applicant(s)
                          </p>
                        </td>
                        <td className="px-4 text-[#64748b]">{opp.job_type}</td>
                        <td className="px-4 text-[#64748b]">{opp.location || "—"}</td>
                        <td className="px-4 text-[#64748b]">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-[#94a3b8]" />
                            {formatDateShort(opp.deadline)}
                          </span>
                        </td>
                        <td className="px-4">
                          {opp.is_verified ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#edf3fa] px-2.5 py-1 text-[11px] font-medium text-[#315e91]">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#fff8d9] px-2.5 py-1 text-[11px] font-medium text-[#927114]">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="px-4">
                          <StatusBadge status={opp.status} />
                        </td>
                        <td className="relative px-[20px]">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId((cur) => (cur === opp.id ? null : opp.id))
                            }
                            className="flex h-[32px] w-[32px] items-center justify-center rounded-[8px] border border-transparent text-[#64748b] hover:border-[#e2e8f0] hover:bg-[#edf3fa] hover:text-[#172d4b]"
                            aria-label="Opportunity actions"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {openMenuId === opp.id && (
                            <div
                              className="absolute right-[24px] top-[52px] z-30 w-[196px] rounded-[10px] border border-[#e2e8f0] bg-white py-[6px] shadow-[0px_8px_24px_0px_#172d4b1f]"
                              onMouseLeave={() => setOpenMenuId(null)}
                            >
                              <button
                                type="button"
                                onClick={() => openDetails(opp)}
                                className="flex w-full items-center gap-2.5 px-[14px] py-[8px] text-left text-[13px] text-[#172d4b] hover:bg-[#f7f9fc]"
                              >
                                <Eye className="h-3.5 w-3.5 text-[#64748b]" />
                                <span>View Details</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/tpo/opportunities/${opp.id}/edit`);
                                }}
                                className="flex w-full items-center gap-2.5 px-[14px] py-[8px] text-left text-[13px] text-[#172d4b] hover:bg-[#f7f9fc]"
                              >
                                <Pencil className="h-3.5 w-3.5 text-[#64748b]" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleVerify(opp)}
                                className="flex w-full items-center gap-2.5 px-[14px] py-[8px] text-left text-[13px] text-[#172d4b] hover:bg-[#f7f9fc]"
                              >
                                <ShieldCheck className="h-3.5 w-3.5 text-[#315e91]" />
                                <span>{opp.is_verified ? "Mark Pending" : "Verify Listing"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setNextStatus(opp.status);
                                  setActionError("");
                                  setStatusModal(opp);
                                }}
                                className="flex w-full items-center gap-2.5 px-[14px] py-[8px] text-left text-[13px] text-[#172d4b] hover:bg-[#f7f9fc]"
                              >
                                <RefreshCw className="h-3.5 w-3.5 text-[#64748b]" />
                                <span>Change Status</span>
                              </button>
                              <div className="mx-[11px] my-[4px] h-px bg-[#edf1f6]" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setActionError("");
                                  setDeleteTarget(opp);
                                }}
                                className="flex w-full items-center gap-2.5 px-[14px] py-[8px] text-left text-[13px] text-[#a54356] hover:bg-[#fbeff2]/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}

                    {!loading && data?.items?.length === 0 && (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-[13px] text-[#64748b]">
                          No opportunities match your current search or filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-[#e8eef5]">
                <PaginationBar
                  total={data?.total || 0}
                  page={data?.page || 1}
                  pageSize={pageSize}
                  totalPages={data?.total_pages || 1}
                  itemLabel="opportunities"
                  onPageChange={setPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* View Opportunity Details + Eligible Students Modal */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        widthClass="max-w-[660px]"
        showClose
      >
        {detailModal && (
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4 pr-8">
              <div>
                <p className="text-[12px] font-medium text-[#64748b]">
                  {detailModal.company_name}
                </p>
                <h3 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
                  {detailModal.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={detailModal.status} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-[10px] bg-[#f7f9fc] p-4 text-[13px] sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-[#64748b]">Job Type</p>
                <p className="font-medium text-[#172d4b]">{detailModal.job_type}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#64748b]">Location</p>
                <p className="font-medium text-[#172d4b]">{detailModal.location || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#64748b]">Compensation</p>
                <p className="font-medium text-[#172d4b]">
                  {detailModal.salary_package || "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#64748b]">Deadline</p>
                <p className="font-medium text-[#172d4b]">
                  {formatDateShort(detailModal.deadline)}
                </p>
              </div>
            </div>

            {detailModal.description && (
              <p className="mt-4 text-[13px] leading-[20px] text-[#172d4b]">
                {detailModal.description}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {(detailModal.required_skills || []).map((sk) => (
                <span
                  key={sk}
                  className="rounded-[6px] border border-[#dde7f3] bg-[#edf3fa] px-2.5 py-1 text-[12px] font-medium text-[#315e91]"
                >
                  {sk}
                </span>
              ))}
            </div>

            <div className="mt-5 border-t border-[#e8eef5] pt-4">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold text-[#172d4b]">
                  Eligible Students ({eligibleStudents.length})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const id = detailModal.id;
                    setDetailModal(null);
                    navigate(`/tpo/applications?opportunity_id=${id}`);
                  }}
                  className="text-[12px] font-medium text-[#315e91] hover:underline"
                >
                  View Applications ({detailModal.applicant_count})
                </button>
              </div>
              <div className="mt-2 max-h-[180px] overflow-y-auto rounded-[8px] border border-[#e5eaf1]">
                {eligibleStudents.length > 0 ? (
                  <ul className="divide-y divide-[#e8eef5] text-[12px]">
                    {eligibleStudents.map((st) => (
                      <li
                        key={st.id}
                        className="flex items-center justify-between px-3 py-2 hover:bg-[#f8fbff]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setDetailModal(null);
                            navigate(`/tpo/students?search=${encodeURIComponent(st.student_code)}`);
                          }}
                          className="font-medium text-[#315e91] hover:underline"
                        >
                          {st.name} ({st.student_code})
                        </button>
                        <span className="text-[#64748b]">
                          {st.course} · Grad {st.grad_pct}%
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="p-3 text-[12px] text-[#64748b]">
                    No registered students currently match all criteria.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="h-[42px] rounded-[6px] border border-[#dce5f0] px-5 text-[13px] font-medium text-[#315e91]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = detailModal.id;
                  setDetailModal(null);
                  navigate(`/tpo/opportunities/${id}/edit`);
                }}
                className="h-[42px] rounded-[6px] bg-[#315e91] px-5 text-[13px] font-medium text-white"
              >
                Edit Opportunity
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Change Offering Status Modal */}
      <Modal open={Boolean(statusModal)} onClose={() => setStatusModal(null)} showClose>
        <h3 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
          Change Offering Status
        </h3>
        <p className="mt-1 text-[13px] text-[#64748b]">
          {statusModal?.company_name} — {statusModal?.title}
        </p>

        <div className="mt-5">
          <label className="text-[13px] font-medium text-[#172d4b]">Offering Status</label>
          <select
            value={nextStatus}
            onChange={(e) => setNextStatus(e.target.value)}
            className="mt-2 h-[44px] w-full rounded-[8px] border border-[#dce5f0] px-3 text-[14px] text-[#172d4b] focus:border-[#315e91] focus:outline-none"
          >
            <option value="Active">Active</option>
            <option value="Draft">Draft</option>
            <option value="Closed">Closed</option>
          </select>
        </div>

        {actionError && <p className="mt-3 text-[12px] text-[#a54356]">{actionError}</p>}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setStatusModal(null)}
            className="h-[44px] rounded-[6px] border border-[#dce5f0] px-5 text-[13px] font-medium text-[#315e91]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleStatusUpdate}
            className="h-[44px] rounded-[6px] bg-[#315e91] px-5 text-[13px] font-medium text-white"
          >
            Save Changes
          </button>
        </div>
      </Modal>

      {/* Safe Delete Confirmation Modal */}
      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} showClose>
        <h3 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
          Delete opportunity?
        </h3>
        <p className="mt-2 text-[14px] leading-[22px] text-[#64748b]">
          Are you sure you want to delete{" "}
          <span className="font-medium text-[#172d4b]">{deleteTarget?.title}</span> at{" "}
          <span className="font-medium text-[#172d4b]">{deleteTarget?.company_name}</span>?
          Opportunities with active applications cannot be deleted.
        </p>

        {actionError && (
          <div className="mt-4 rounded-[8px] border border-[#e9b9c4] bg-[#fbeff2] p-3 text-[13px] text-[#a54356]">
            <p>{actionError}</p>
            <button
              type="button"
              onClick={handleCloseInsteadOfDelete}
              className="mt-2 inline-flex items-center rounded bg-[#315e91] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#274d78]"
            >
              Close Opportunity Instead
            </button>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="h-[44px] rounded-[6px] border border-[#dce5f0] px-5 text-[13px] font-medium text-[#315e91]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="h-[44px] rounded-[6px] bg-[#a54356] px-5 text-[13px] font-medium text-white"
          >
            Delete
          </button>
        </div>
      </Modal>
    </TpoLayout>
  );
}
