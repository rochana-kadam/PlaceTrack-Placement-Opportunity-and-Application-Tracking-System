export default function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  iconBg = "bg-[#edf3fa]",
  iconColor = "text-[#315e91]",
  loading = false,
  onClick,
}) {
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`group relative flex h-[108px] w-full flex-col justify-between rounded-[12px] border border-[#e5eaf1] bg-white p-[19px] text-left shadow-[0px_3px_10px_0px_#172d4b0a] transition-all ${
        onClick ? "cursor-pointer hover:-translate-y-0.5 hover:border-[#cbd8e8] hover:shadow-md" : ""
      }`}
    >
      <div className="pr-12">
        {loading ? (
          <div className="h-[34px] w-20 animate-pulse rounded bg-[#eef2f7]" />
        ) : (
          <p className="font-poppins text-[28px] font-semibold leading-[36px] text-[#172d4b]">
            {value}
          </p>
        )}
      </div>

      <div>
        <p className="text-[13px] font-normal leading-[20px] text-[#64748b]">{label}</p>
        {subtext && <p className="text-[10px] leading-[14px] text-[#64748b]">{subtext}</p>}
      </div>

      {Icon && (
        <div
          className={`absolute right-[19px] top-[19px] flex h-[40px] w-[40px] items-center justify-center rounded-[10px] transition-transform group-hover:scale-105 ${iconBg}`}
        >
          <Icon className={`h-[20px] w-[20px] stroke-[1.9] ${iconColor}`} />
        </div>
      )}
    </Tag>
  );
}
