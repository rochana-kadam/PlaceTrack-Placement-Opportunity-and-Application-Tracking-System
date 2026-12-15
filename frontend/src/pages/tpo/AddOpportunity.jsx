import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, Plus, X } from "lucide-react";
import { tpoApi } from "../../api/tpoApi";
import Modal from "../../components/Modal";
import TpoLayout from "../../components/TpoLayout";
import { useToast } from "../../context/ToastContext";

const COURSE_OPTIONS = ["MCA", "BCA", "BBA(CA)", "B.Tech", "M.Sc CS"];

export default function AddOpportunity() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [companies, setCompanies] = useState([]);
  const [form, setForm] = useState({
    company_name: "",
    title: "",
    description: "",
    job_type: "",
    location: "",
    salary_package: "",
    deadline: "",
    external_link: "",
    instructions: "",
    min_10th_pct: "",
    min_12th_pct: "",
    min_grad_pct: "",
    eligible_courses: [],
    required_skills: ["Python", "SQL"],
    additional_requirements: "",
    status: "Draft",
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [skillInputOpen, setSkillInputOpen] = useState(false);
  const [newSkill, setNewSkill] = useState("");
  const [coursesOpen, setCoursesOpen] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    tpoApi
      .listCompanies()
      .then((res) => setCompanies(res || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    tpoApi
      .getOpportunity(id)
      .then((opp) => {
        setForm({
          company_name: opp.company_name || "",
          title: opp.title || "",
          description: opp.description || "",
          job_type: opp.job_type || "Full-time",
          location: opp.location || "",
          salary_package: opp.salary_package || "",
          deadline: opp.deadline || "",
          external_link: opp.external_link || "",
          instructions: opp.instructions || "",
          min_10th_pct: opp.min_10th_pct ?? "",
          min_12th_pct: opp.min_12th_pct ?? "",
          min_grad_pct: opp.min_grad_pct ?? "",
          eligible_courses: opp.eligible_courses || [],
          required_skills: opp.required_skills || [],
          additional_requirements: opp.additional_requirements || "",
          status: opp.status || "Draft",
        });
      })
      .catch((err) => {
        setServerError(err.response?.data?.detail || "Unable to load opportunity details.");
      });
  }, [id, isEdit]);

  const validate = () => {
    const nextErrors = {};
    if (!form.company_name.trim()) {
      nextErrors.company_name = "Company name is required.";
    }
    if (!form.title.trim()) {
      nextErrors.title = "Job title is required.";
    }
    if (!form.deadline) {
      nextErrors.deadline = "Select an application deadline.";
    }
    if (form.external_link.trim() && !form.external_link.trim().startsWith("https://")) {
      nextErrors.external_link = "Enter a valid URL starting with https://.";
    }

    const checkPct = (val, key) => {
      if (val === "" || val === null || val === undefined) return;
      const num = Number(val);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        nextErrors[key] = "Enter a value between 0 and 100.";
      }
    };
    checkPct(form.min_10th_pct, "min_10th_pct");
    checkPct(form.min_12th_pct, "min_12th_pct");
    checkPct(form.min_grad_pct, "min_grad_pct");

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const buildPayload = (targetStatus) => ({
    company_name: form.company_name.trim(),
    title: form.title.trim(),
    description: form.description.trim(),
    job_type: form.job_type || "Full-time",
    location: form.location.trim(),
    salary_package: form.salary_package.trim(),
    deadline: form.deadline,
    external_link: form.external_link.trim() || null,
    instructions: form.instructions.trim(),
    status: targetStatus,
    min_10th_pct: form.min_10th_pct === "" ? null : Number(form.min_10th_pct),
    min_12th_pct: form.min_12th_pct === "" ? null : Number(form.min_12th_pct),
    min_grad_pct: form.min_grad_pct === "" ? null : Number(form.min_grad_pct),
    eligible_courses: form.eligible_courses,
    required_skills: form.required_skills,
    additional_requirements: form.additional_requirements.trim(),
  });

  const submitForm = async (targetStatus) => {
    setSubmitting(true);
    setServerError("");
    try {
      const payload = buildPayload(targetStatus);
      if (isEdit) {
        await tpoApi.updateOpportunity(id, payload);
        showToast("Opportunity updated successfully.");
      } else {
        await tpoApi.createOpportunity(payload);
        showToast(
          targetStatus === "Active"
            ? "Opportunity published to students."
            : "Opportunity saved as Draft."
        );
      }
      navigate("/tpo/opportunities");
    } catch (err) {
      setServerError(err.response?.data?.detail || "Unable to save opportunity.");
    } finally {
      setSubmitting(false);
      setConfirmPublishOpen(false);
    }
  };

  const handleSaveDraft = () => {
    if (!validate()) return;
    submitForm("Draft");
  };

  const handlePublishClick = () => {
    if (!validate()) return;
    setConfirmPublishOpen(true);
  };

  const toggleCourse = (course) => {
    setForm((prev) => ({
      ...prev,
      eligible_courses: prev.eligible_courses.includes(course)
        ? prev.eligible_courses.filter((c) => c !== course)
        : [...prev.eligible_courses, course],
    }));
  };

  const handleAddSkill = () => {
    const cleaned = newSkill.trim();
    if (cleaned && !form.required_skills.includes(cleaned)) {
      setForm((prev) => ({ ...prev, required_skills: [...prev.required_skills, cleaned] }));
    }
    setNewSkill("");
    setSkillInputOpen(false);
  };

  const removeSkill = (skill) => {
    setForm((prev) => ({
      ...prev,
      required_skills: prev.required_skills.filter((s) => s !== skill),
    }));
  };

  return (
    <TpoLayout title={isEdit ? "Edit Opportunity" : "Add New Opportunity"}>
      <div className="mx-auto flex max-w-[1136px] flex-col gap-[20px]">
        <div>
          <button
            type="button"
            onClick={() => navigate("/tpo/opportunities")}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#315e91] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Manage Opportunities</span>
          </button>
          <h2 className="mt-[8px] font-poppins text-[28px] font-semibold leading-[40px] text-[#172d4b]">
            {isEdit ? "Edit Opportunity" : "Add New Opportunity"}
          </h2>
          <p className="mt-[2px] text-[15px] font-normal leading-[22px] text-[#64748b]">
            Enter the placement details to create a new opportunity.
          </p>
        </div>

        {serverError && (
          <div className="rounded-[10px] border border-[#e9b9c4] bg-[#fbeff2] px-4 py-3 text-[13px] text-[#a54356]">
            {serverError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-[24px] lg:grid-cols-12">
          {/* Left 8 cols */}
          <div className="flex flex-col gap-[20px] lg:col-span-8">
            <section className="rounded-[12px] border border-[#e2e8f0] bg-white p-[23px] shadow-[0px_2px_6px_0px_#172d4b08]">
              <h3 className="font-poppins text-[18px] font-semibold leading-[26px] text-[#172d4b]">
                Company &amp; Job Information
              </h3>

              <div className="mt-[16px] grid grid-cols-1 gap-[16px] sm:grid-cols-2">
                <div>
                  <label className="text-[13px] font-medium text-[#172d4b]">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    list="placetrack-companies-list"
                    value={form.company_name}
                    onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                    placeholder="Search or enter company name"
                    className={`mt-[8px] h-[44px] w-full rounded-[10px] border px-[13px] text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none ${
                      errors.company_name
                        ? "border-[#c66d7c]"
                        : "border-[#e5eaf1] focus:border-[#315e91]"
                    }`}
                  />
                  <datalist id="placetrack-companies-list">
                    {companies.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                  {errors.company_name && (
                    <p className="mt-[6px] text-[12px] text-[#a54356]">{errors.company_name}</p>
                  )}
                </div>

                <div>
                  <label className="text-[13px] font-medium text-[#172d4b]">Job Title *</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Junior Software Developer"
                    className={`mt-[8px] h-[44px] w-full rounded-[10px] border px-[13px] text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none ${
                      errors.title ? "border-[#c66d7c]" : "border-[#e5eaf1] focus:border-[#315e91]"
                    }`}
                  />
                  {errors.title && (
                    <p className="mt-[6px] text-[12px] text-[#a54356]">{errors.title}</p>
                  )}
                </div>
              </div>

              <div className="mt-[16px]">
                <label className="text-[14px] font-medium text-[#172d4b]">Job Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the role, key responsibilities, and what the ideal candidate will bring."
                  className="mt-[6px] w-full rounded-[8px] border border-[#dce5f0] px-[13px] py-[10px] text-[13px] text-[#172d4b] placeholder:text-[#64748b] focus:border-[#315e91] focus:outline-none"
                />
              </div>

              <div className="mt-[16px] grid grid-cols-1 gap-[16px] sm:grid-cols-2">
                <div>
                  <label className="text-[13px] font-medium text-[#172d4b]">Job Type</label>
                  <div className="relative mt-[8px]">
                    <select
                      value={form.job_type}
                      onChange={(e) => setForm({ ...form, job_type: e.target.value })}
                      className="h-[44px] w-full appearance-none rounded-[10px] border border-[#e5eaf1] bg-white px-[13px] pr-[36px] text-[14px] text-[#172d4b] focus:border-[#315e91] focus:outline-none"
                    >
                      <option value="">Select job type</option>
                      <option value="Full-time">Full-time</option>
                      <option value="Internship">Internship</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-[13px] top-[13px] h-[18px] w-[18px] text-[#64748b]" />
                  </div>
                </div>

                <div>
                  <label className="text-[13px] font-medium text-[#172d4b]">Job Location</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g. Pune, Maharashtra"
                    className="mt-[8px] h-[44px] w-full rounded-[10px] border border-[#e5eaf1] px-[13px] text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:border-[#315e91] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-[16px]">
                <label className="text-[13px] font-medium text-[#172d4b]">
                  Salary Package / Stipend
                </label>
                <input
                  type="text"
                  value={form.salary_package}
                  onChange={(e) => setForm({ ...form, salary_package: e.target.value })}
                  placeholder="e.g. 6 LPA or ₹15,000/month"
                  className="mt-[8px] h-[44px] w-full rounded-[10px] border border-[#e5eaf1] px-[13px] text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:border-[#315e91] focus:outline-none"
                />
              </div>
            </section>

            <section className="rounded-[12px] border border-[#e2e8f0] bg-white p-[23px] shadow-[0px_2px_6px_0px_#172d4b08]">
              <h3 className="font-poppins text-[18px] font-semibold leading-[26px] text-[#172d4b]">
                Application Details
              </h3>

              <div className="mt-[16px] grid grid-cols-1 gap-[16px] sm:grid-cols-2">
                <div>
                  <label className="text-[13px] font-medium text-[#172d4b]">
                    Application Deadline *
                  </label>
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className={`mt-[8px] h-[44px] w-full rounded-[10px] border px-[13px] text-[14px] text-[#172d4b] focus:outline-none ${
                      errors.deadline
                        ? "border-[#c66d7c]"
                        : "border-[#e5eaf1] focus:border-[#315e91]"
                    }`}
                  />
                  {errors.deadline && (
                    <p className="mt-[6px] text-[12px] text-[#a54356]">{errors.deadline}</p>
                  )}
                </div>

                <div>
                  <label className="text-[13px] font-medium text-[#172d4b]">
                    External Application Link (optional)
                  </label>
                  <input
                    type="text"
                    value={form.external_link}
                    onChange={(e) => setForm({ ...form, external_link: e.target.value })}
                    placeholder="https://company.com/careers/job"
                    className={`mt-[8px] h-[44px] w-full rounded-[10px] border px-[13px] text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none ${
                      errors.external_link
                        ? "border-[#c66d7c]"
                        : "border-[#e5eaf1] focus:border-[#315e91]"
                    }`}
                  />
                  {errors.external_link && (
                    <p className="mt-[6px] text-[12px] text-[#a54356]">{errors.external_link}</p>
                  )}
                </div>
              </div>

              <div className="mt-[16px]">
                <label className="text-[14px] font-medium text-[#172d4b]">
                  Application Instructions
                </label>
                <textarea
                  rows={2}
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  placeholder="e.g. Upload an updated resume and follow the application instructions."
                  className="mt-[6px] w-full rounded-[8px] border border-[#dce5f0] px-[13px] py-[10px] text-[13px] text-[#172d4b] placeholder:text-[#64748b] focus:border-[#315e91] focus:outline-none"
                />
              </div>
            </section>
          </div>

          {/* Right 4 cols */}
          <div className="flex flex-col gap-[20px] lg:col-span-4">
            <section className="rounded-[12px] border border-[#e2e8f0] bg-white p-[23px] shadow-[0px_2px_6px_0px_#172d4b08]">
              <h3 className="font-poppins text-[18px] font-semibold leading-[26px] text-[#172d4b]">
                Eligibility Criteria
              </h3>

              <div className="mt-[16px] grid grid-cols-2 gap-[16px]">
                <div>
                  <label className="block text-[14px] font-medium leading-[20px] text-[#172d4b]">
                    Minimum 10th
                    <br />
                    Percentage
                  </label>
                  <div
                    className={`mt-[8px] flex h-[44px] items-center rounded-[8px] border px-[13px] ${
                      errors.min_10th_pct ? "border-[#c66d7c]" : "border-[#dce5f0]"
                    }`}
                  >
                    <input
                      type="number"
                      step="0.1"
                      value={form.min_10th_pct}
                      onChange={(e) => setForm({ ...form, min_10th_pct: e.target.value })}
                      placeholder="0–100"
                      className="w-full text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none"
                    />
                    <span className="text-[13px] text-[#64748b]">%</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[14px] font-medium leading-[20px] text-[#172d4b]">
                    Minimum 12th
                    <br />
                    Percentage
                  </label>
                  <div
                    className={`mt-[8px] flex h-[44px] items-center rounded-[8px] border px-[13px] ${
                      errors.min_12th_pct ? "border-[#c66d7c]" : "border-[#dce5f0]"
                    }`}
                  >
                    <input
                      type="number"
                      step="0.1"
                      value={form.min_12th_pct}
                      onChange={(e) => setForm({ ...form, min_12th_pct: e.target.value })}
                      placeholder="0–100"
                      className="w-full text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none"
                    />
                    <span className="text-[13px] text-[#64748b]">%</span>
                  </div>
                </div>
              </div>
              {(errors.min_10th_pct || errors.min_12th_pct) && (
                <p className="mt-[6px] text-[12px] text-[#a54356]">
                  {errors.min_10th_pct || errors.min_12th_pct}
                </p>
              )}

              <div className="mt-[14px]">
                <label className="text-[13px] font-medium text-[#172d4b]">
                  Minimum Graduation Percentage
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={form.min_grad_pct}
                  onChange={(e) => setForm({ ...form, min_grad_pct: e.target.value })}
                  placeholder="0–100%"
                  className={`mt-[8px] h-[44px] w-full rounded-[10px] border px-[13px] text-[14px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none ${
                    errors.min_grad_pct
                      ? "border-[#c66d7c]"
                      : "border-[#e5eaf1] focus:border-[#315e91]"
                  }`}
                />
                {errors.min_grad_pct && (
                  <p className="mt-[6px] text-[12px] text-[#a54356]">{errors.min_grad_pct}</p>
                )}
              </div>

              <div className="relative mt-[14px]">
                <label className="text-[14px] font-medium text-[#172d4b]">Eligible Courses</label>
                <button
                  type="button"
                  onClick={() => setCoursesOpen((v) => !v)}
                  className="mt-[6px] flex h-[44px] w-full items-center justify-between rounded-[8px] border border-[#dce5f0] bg-white px-[13px] text-left text-[14px]"
                >
                  <span
                    className={
                      form.eligible_courses.length ? "text-[#172d4b]" : "text-[#64748b]"
                    }
                  >
                    {form.eligible_courses.length
                      ? form.eligible_courses.join(", ")
                      : "Select eligible courses"}
                  </span>
                  <ChevronDown className="h-[18px] w-[18px] text-[#64748b]" />
                </button>
                {coursesOpen && (
                  <div className="absolute z-20 mt-1 w-full rounded-[8px] border border-[#dce5f0] bg-white p-2 shadow-lg">
                    {COURSE_OPTIONS.map((course) => (
                      <label
                        key={course}
                        className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[13px] text-[#172d4b] hover:bg-[#f7f9fc]"
                      >
                        <input
                          type="checkbox"
                          checked={form.eligible_courses.includes(course)}
                          onChange={() => toggleCourse(course)}
                          className="accent-[#315e91]"
                        />
                        {course}
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-[14px]">
                <label className="text-[14px] font-medium text-[#172d4b]">Required Skills</label>
                <div className="mt-[6px] flex min-h-[44px] flex-wrap items-center gap-[8px] rounded-[8px] border border-[#dce5f0] bg-white p-[6px]">
                  {form.required_skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex h-[32px] items-center gap-[6px] rounded-[7px] border border-[#dde7f3] bg-[#edf3fa] pl-[10px] pr-[8px] text-[12px] font-medium text-[#315e91]"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() => removeSkill(skill)}
                        aria-label={`Remove ${skill}`}
                        className="text-[#315e91] hover:text-[#172d4b]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}

                  {skillInputOpen ? (
                    <input
                      type="text"
                      value={newSkill}
                      onChange={(e) => setNewSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSkill();
                        }
                      }}
                      onBlur={handleAddSkill}
                      placeholder="Skill name"
                      autoFocus
                      className="h-[28px] w-[96px] rounded border border-[#dce5f0] px-2 text-[12px] focus:border-[#315e91] focus:outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSkillInputOpen(true)}
                      className="inline-flex items-center gap-1 px-2 text-[12px] font-medium text-[#315e91] hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add skill</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-[14px]">
                <label className="text-[14px] font-medium text-[#172d4b]">
                  Additional Eligibility Requirements (optional)
                </label>
                <input
                  type="text"
                  value={form.additional_requirements}
                  onChange={(e) =>
                    setForm({ ...form, additional_requirements: e.target.value })
                  }
                  placeholder="e.g. No active backlogs"
                  className="mt-[6px] h-[44px] w-full rounded-[8px] border border-[#dce5f0] px-[13px] text-[13px] text-[#172d4b] placeholder:text-[#64748b] focus:border-[#315e91] focus:outline-none"
                />
              </div>
            </section>

            <section className="rounded-[12px] border border-[#e2e8f0] bg-white p-[23px] shadow-[0px_2px_6px_0px_#172d4b08]">
              <h3 className="font-poppins text-[18px] font-semibold leading-[26px] text-[#172d4b]">
                Publishing Status
              </h3>

              <div className="mt-[12px] grid grid-cols-2 gap-[8px]">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, status: "Draft" })}
                  className={`h-[36px] rounded-[6px] text-[13px] font-medium transition-colors ${
                    form.status === "Draft"
                      ? "bg-[#315e91] text-white"
                      : "border border-[#dce5f0] bg-white text-[#64748b]"
                  }`}
                >
                  Draft
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, status: "Active" })}
                  className={`h-[36px] rounded-[6px] text-[13px] font-medium transition-colors ${
                    form.status === "Active"
                      ? "bg-[#315e91] text-white"
                      : "border border-[#dce5f0] bg-white text-[#64748b]"
                  }`}
                >
                  Active
                </button>
              </div>

              <p className="mt-[12px] text-[12px] leading-[18px] text-[#64748b]">
                Draft: Save the opportunity without showing it to students.
              </p>
              <p className="mt-[8px] text-[12px] leading-[18px] text-[#64748b]">
                Active: Publish the opportunity so eligible students can view and apply.
              </p>
            </section>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <span className="text-[12px] text-[#64748b]">* Required fields</span>
          <div className="flex flex-wrap items-center gap-[16px]">
            <button
              type="button"
              onClick={() => navigate("/tpo/opportunities")}
              className="h-[48px] w-[108px] rounded-[6px] border border-[#dce5f0] bg-white text-[14px] font-medium text-[#315e91] hover:bg-[#f7f9fc]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSaveDraft}
              className="h-[48px] w-[176px] rounded-[6px] border border-[#dce5f0] bg-white text-[14px] font-medium text-[#315e91] hover:bg-[#f7f9fc] disabled:opacity-60"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handlePublishClick}
              className="h-[48px] w-[224px] rounded-[6px] bg-[#315e91] text-[14px] font-medium text-white hover:bg-[#274d78] disabled:opacity-60"
            >
              Publish Opportunity
            </button>
          </div>
        </div>
      </div>

      <Modal open={confirmPublishOpen} onClose={() => setConfirmPublishOpen(false)} showClose>
        <h3 className="font-poppins text-[24px] font-semibold leading-[34px] text-[#172d4b]">
          Publish opportunity?
        </h3>
        <p className="mt-[16px] text-[14px] leading-[24px] text-[#64748b]">
          Are you sure you want to publish this opportunity? Eligible students will be able to view and apply.
        </p>
        <div className="mt-[36px] flex justify-end gap-[16px]">
          <button
            type="button"
            onClick={() => setConfirmPublishOpen(false)}
            className="h-[48px] w-[112px] rounded-[6px] border border-[#dce5f0] bg-white text-[14px] font-medium text-[#315e91]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => submitForm("Active")}
            className="h-[48px] w-[168px] rounded-[6px] bg-[#315e91] text-[14px] font-medium text-white disabled:opacity-60"
          >
            {submitting ? "Publishing..." : "Confirm Publish"}
          </button>
        </div>
      </Modal>
    </TpoLayout>
  );
}
