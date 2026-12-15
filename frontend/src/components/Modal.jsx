import { useEffect } from "react";
import { X } from "lucide-react";

export default function Modal({
  open,
  onClose,
  widthClass = "max-w-[520px]",
  showClose = false,
  children,
}) {
  useEffect(() => {
    if (!open || !onClose) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172d4b5c] p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) {
          onClose();
        }
      }}
    >
      <div
        className={`relative max-h-[90vh] w-full overflow-y-auto ${widthClass} rounded-[14px] border border-[#e2e8f0] bg-white p-[28px] shadow-[0px_16px_48px_0px_#172d4b29]`}
      >
        {showClose && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-[#64748b] hover:bg-[#f3f6fa] hover:text-[#172d4b]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
