import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import Login from "./pages/auth/Login";
import AddOpportunity from "./pages/tpo/AddOpportunity";
import Dashboard from "./pages/tpo/Dashboard";
import DrivesAndCompanies from "./pages/tpo/DrivesAndCompanies";
import ManageOpportunities from "./pages/tpo/ManageOpportunities";
import ProtectedRoute from "./routes/ProtectedRoute";

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route element={<ProtectedRoute role="tpo" />}>
              <Route path="/tpo/dashboard" element={<Dashboard />} />
              <Route path="/tpo/opportunities" element={<ManageOpportunities />} />
              <Route path="/tpo/opportunities/new" element={<AddOpportunity />} />
              <Route path="/tpo/opportunities/:id/edit" element={<AddOpportunity />} />
              <Route path="/tpo/drives" element={<DrivesAndCompanies />} />
            </Route>

            <Route path="*" element={<Navigate to="/tpo/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
