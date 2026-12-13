import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Login from "./pages/auth/Login";
import ProtectedRoute from "./routes/ProtectedRoute";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute role="tpo" />}>
            <Route
              path="/tpo/dashboard"
              element={
                <div className="flex min-h-screen items-center justify-center bg-[#f3f6fa] p-6">
                  <div className="rounded-[12px] border border-[#e2e8f0] bg-white p-8 text-center shadow-sm">
                    <h1 className="font-poppins text-[22px] font-semibold text-[#172d4b]">
                      PlaceTrack TPO Workspace
                    </h1>
                    <p className="mt-2 text-[14px] text-[#64748b]">
                      Authentication verified. Dashboard and TPO modules will be added next.
                    </p>
                  </div>
                </div>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
