import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, role, requiredRole = "tpo" }) {
  const { user, loading } = useAuth();
  const targetRole = role || requiredRole;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f6fa] text-[14px] text-[#64748b]">
        Loading PlaceTrack workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (targetRole && user.role !== targetRole) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f3f6fa] p-6 text-center">
        <h2 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
          TPO Access Required
        </h2>
        <p className="max-w-md text-[14px] text-[#64748b]">
          You are signed in as a student account ({user.email}). Please sign in with a Training &amp; Placement Officer account to access the TPO workspace.
        </p>
      </div>
    );
  }

  return children || <Outlet />;
}
