import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ChevronDown,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { tpoApi } from "../api/tpoApi";
import { FIGMA_ASSETS } from "../assets/figmaAssets";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/tpo/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { to: "/tpo/opportunities", label: "Manage Opportunities", Icon: Briefcase },
  { to: "/tpo/drives", label: "Companies & Drives", Icon: Building2 },
  { to: "/tpo/applications", label: "Applications", Icon: FileText },
  { to: "/tpo/students", label: "Students", Icon: Users },
  { to: "/tpo/reports", label: "Placement Reports", Icon: BarChart3 },
  { to: "/tpo/audit-logs", label: "Audit Log", Icon: ShieldCheck },
  { to: "/tpo/notifications", label: "Notifications", Icon: Bell, showBadge: true },
  { to: "/tpo/settings", label: "Settings", Icon: Settings },
];

function getInitials(name) {
  if (!name) return "TP";
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

export default function TpoLayout({ title, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const searchBoxRef = useRef(null);

  useEffect(() => {
    let active = true;
    tpoApi
      .listNotifications({ tab: "unread", page_size: 1 })
      .then((res) => {
        if (active) setUnreadCount(res.counts?.unread || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [title]);

  useEffect(() => {
    const term = searchQuery.trim();
    if (!term) {
      setSearchResults(null);
      setSearchOpen(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      tpoApi
        .globalSearch(term)
        .then((res) => {
          setSearchResults(res);
          setSearchOpen(true);
        })
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault();
    const term = searchQuery.trim();
    if (!term) return;
    setSearchOpen(false);
    navigate(`/tpo/students?search=${encodeURIComponent(term)}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const renderNavContent = (onItemClick) => (
    <>
      <div>
        <div className="flex items-center justify-between px-[24px] pt-[25px]">
          <div className="flex items-center gap-[10px]">
            <img src={FIGMA_ASSETS.sidebarLogo} alt="PlaceTrack" className="h-[30px] w-[30px]" />
            <span className="font-poppins text-[22px] font-semibold leading-[32px] text-white">
              PlaceTrack
            </span>
          </div>
          {onItemClick && (
            <button
              type="button"
              onClick={onItemClick}
              className="rounded-lg p-1 text-[#a9bdd6] hover:bg-white/10 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <p className="mt-[42px] px-[24px] text-[10px] font-semibold uppercase leading-[16px] tracking-widest text-[#8ea7c7]">
          TPO WORKSPACE
        </p>

        <nav className="mt-[16px] flex flex-col gap-[6px] px-[14px]">
          {NAV_ITEMS.map(({ to, label, Icon, showBadge }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onItemClick}
              className={({ isActive }) =>
                `flex h-[44px] items-center justify-between rounded-[10px] px-[14px] text-[14px] leading-[22px] transition-all ${
                  isActive
                    ? "bg-[#315e91] font-medium text-white shadow-sm"
                    : "font-normal text-[#d5dfeb] hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <span className="flex min-w-0 items-center gap-[12px]">
                <Icon className="h-[18px] w-[18px] shrink-0 stroke-[1.85]" />
                <span className="truncate">{label}</span>
              </span>
              {showBadge && unreadCount > 0 && (
                <span className="ml-2 inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[#e6eef8] px-1.5 text-[11px] font-semibold text-[#172d4b]">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="pb-[28px] pt-6">
        <div className="mx-[24px] mb-[20px] h-px bg-[#2c4360]" />
        <button
          type="button"
          onClick={handleLogout}
          className="mx-[14px] flex h-[44px] w-[212px] items-center gap-[12px] rounded-[10px] px-[14px] text-[14px] font-normal text-[#d5dfeb] transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px] stroke-[1.85]" />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  const hasAnySearchHit =
    searchResults &&
    (searchResults.students.length > 0 ||
      searchResults.opportunities.length > 0 ||
      searchResults.applications.length > 0);

  return (
    <div className="flex min-h-screen bg-[#f3f6fa]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[240px] shrink-0 flex-col justify-between bg-[#172d4b] text-white lg:flex">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172d4b80]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-[250px] flex-col justify-between bg-[#172d4b] text-white shadow-xl">
            {renderNavContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[76px] shrink-0 items-center justify-between border-b border-[#e5eaf1] bg-white/95 px-[24px] backdrop-blur lg:px-[32px]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#e5eaf1] p-2 text-[#172d4b] hover:bg-[#f3f6fa] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-poppins text-[20px] font-semibold leading-[28px] text-[#172d4b]">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-[18px] sm:gap-[24px]">
            {/* Live Global Search */}
            <div ref={searchBoxRef} className="relative hidden md:block">
              <form
                onSubmit={handleGlobalSearchSubmit}
                className="flex h-[40px] w-[320px] items-center gap-[9px] rounded-[10px] border border-[#e5eaf1] bg-[#f3f6fa] px-[12px] transition-colors focus-within:border-[#315e91] focus-within:bg-white"
              >
                <Search className="h-[17px] w-[17px] shrink-0 text-[#64748b]" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => searchResults && setSearchOpen(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search students, opportunities, IDs..."
                  className="w-full bg-transparent text-[13px] text-[#172d4b] placeholder:text-[#64748b] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSearchResults(null);
                      setSearchOpen(false);
                    }}
                    className="text-[#64748b] hover:text-[#172d4b]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>

              {searchOpen && searchResults && (
                <div className="absolute right-0 top-[46px] z-40 w-[380px] overflow-hidden rounded-[12px] border border-[#e2e8f0] bg-white shadow-[0px_12px_32px_0px_#172d4b24]">
                  {!hasAnySearchHit ? (
                    <p className="p-4 text-center text-[13px] text-[#64748b]">
                      No matches found for &ldquo;{searchResults.query}&rdquo;
                    </p>
                  ) : (
                    <div className="max-h-[380px] divide-y divide-[#eef2f7] overflow-y-auto">
                      {[
                        { key: "students", label: "Students", items: searchResults.students },
                        {
                          key: "opportunities",
                          label: "Opportunities",
                          items: searchResults.opportunities,
                        },
                        {
                          key: "applications",
                          label: "Applications",
                          items: searchResults.applications,
                        },
                      ]
                        .filter((group) => group.items.length > 0)
                        .map((group) => (
                          <div key={group.key} className="p-2">
                            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
                              {group.label}
                            </p>
                            {group.items.map((hit) => (
                              <button
                                key={`${group.key}-${hit.id}`}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setSearchQuery("");
                                  navigate(hit.target);
                                }}
                                className="flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left hover:bg-[#f3f6fa]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-[13px] font-medium text-[#172d4b]">
                                    {hit.title}
                                  </p>
                                  <p className="truncate text-[11px] text-[#64748b]">
                                    {hit.subtitle}
                                  </p>
                                </div>
                                {hit.badge && (
                                  <span className="shrink-0 rounded bg-[#edf3fa] px-2 py-0.5 text-[11px] font-medium text-[#315e91]">
                                    {hit.badge}
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate("/tpo/notifications")}
              className="relative flex h-[36px] w-[36px] items-center justify-center rounded-[10px] text-[#64748b] transition-colors hover:bg-[#f3f6fa] hover:text-[#172d4b]"
              title="Notifications"
            >
              <Bell className="h-[19px] w-[19px] stroke-[1.9]" />
              {unreadCount > 0 && (
                <span className="absolute right-[7px] top-[7px] h-[7px] w-[7px] rounded-full bg-[#315e91] ring-2 ring-white" />
              )}
            </button>

            <div className="h-[28px] w-px bg-[#e5eaf1]" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-[12px] rounded-[10px] py-1 pr-1 text-left transition-colors hover:bg-[#f8fafd]"
              >
                <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#315e91] to-[#172d4b] font-poppins text-[13px] font-semibold text-white shadow-sm">
                  {getInitials(user?.name)}
                </div>
                <div className="hidden sm:block">
                  <p className="text-[14px] font-medium leading-[20px] text-[#172d4b]">
                    {user?.name || "TPO Officer"}
                  </p>
                  <p className="text-[12px] font-normal leading-[16px] text-[#64748b]">
                    {user?.institution || "Training & Placement Officer"}
                  </p>
                </div>
                <ChevronDown className="h-[16px] w-[16px] text-[#64748b]" />
              </button>

              {profileMenuOpen && (
                <div
                  className="absolute right-0 top-[48px] z-30 w-[196px] rounded-[10px] border border-[#e2e8f0] bg-white py-1.5 shadow-[0px_8px_24px_0px_#172d4b1f]"
                  onMouseLeave={() => setProfileMenuOpen(false)}
                >
                  <div className="border-b border-[#eef2f7] px-4 py-2">
                    <p className="truncate text-[12px] font-medium text-[#172d4b]">{user?.name}</p>
                    <p className="truncate text-[11px] text-[#64748b]">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate("/tpo/settings");
                    }}
                    className="block w-full px-4 py-2 text-left text-[13px] text-[#172d4b] hover:bg-[#f7f9fc]"
                  >
                    Account Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate("/tpo/audit-logs");
                    }}
                    className="block w-full px-4 py-2 text-left text-[13px] text-[#172d4b] hover:bg-[#f7f9fc]"
                  >
                    Audit Log
                  </button>
                  <div className="my-1 h-px bg-[#edf1f6]" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="block w-full px-4 py-2 text-left text-[13px] text-[#a54356] hover:bg-[#fbeff2]/50"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-[24px] lg:p-[32px]">{children}</main>
      </div>
    </div>
  );
}
