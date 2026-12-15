import {
  Award,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileEdit,
  Send,
  Sparkles,
  XCircle,
} from "lucide-react";

const STATUS_CONFIG = {
  Active: { cls: "bg-[#e8f5ee] text-[#28795f]", Icon: CheckCircle2 },
  Draft: { cls: "bg-[#f1f3f6] text-[#64748b]", Icon: FileEdit },
  Closed: { cls: "bg-[#fbeff2] text-[#a54356]", Icon: XCircle },

  Applied: { cls: "bg-[#edf3fa] text-[#315e91]", Icon: Send },
  "Under Review": { cls: "bg-[#f1f3f6] text-[#64748b]", Icon: Clock },
  Shortlisted: { cls: "bg-[#f2edfa] text-[#7455a8]", Icon: Sparkles },
  Assessment: { cls: "bg-[#edf3fa] text-[#315e91]", Icon: ClipboardCheck },
  Interview: { cls: "bg-[#fff8d9] text-[#927114]", Icon: CalendarClock },
  Selected: { cls: "bg-[#e8f5ee] text-[#28795f]", Icon: Award },
  Rejected: { cls: "bg-[#fbeff2] text-[#a54356]", Icon: XCircle },
  Withdrawn: { cls: "bg-[#f1f3f6] text-[#64748b]", Icon: XCircle },

  Placed: { cls: "bg-[#e7f4ee] text-[#28795f]", Icon: Award },
  "Not Placed": { cls: "bg-[#fff8db] text-[#8a6b13]", Icon: Clock },
};

export default function StatusBadge({ status, className = "" }) {
  if (!status || status === "—") {
    return <span className="text-[13px] text-[#64748b]">—</span>;
  }
  const cfg = STATUS_CONFIG[status] || { cls: "bg-[#f1f3f6] text-[#64748b]", Icon: Clock };
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex h-[28px] min-w-[100px] items-center justify-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-medium leading-[20px] ${cfg.cls} ${className}`}
    >
      <Icon className="h-[13px] w-[13px] shrink-0 stroke-[2]" />
      <span>{status}</span>
    </span>
  );
}
