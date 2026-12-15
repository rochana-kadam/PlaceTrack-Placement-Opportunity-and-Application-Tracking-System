import { apiClient } from "./client";

export const authApi = {
  login: (payload) => apiClient.post("/auth/login", payload).then((r) => r.data),
  me: () => apiClient.get("/auth/me").then((r) => r.data),
  logout: () => apiClient.post("/auth/logout").then((r) => r.data),
};

export const tpoApi = {
  getDashboard: () => apiClient.get("/tpo/dashboard").then((r) => r.data),
  globalSearch: (q) => apiClient.get("/tpo/search", { params: { q } }).then((r) => r.data),

  // Companies
  listCompanies: () => apiClient.get("/tpo/companies").then((r) => r.data),
  createCompany: (payload) => apiClient.post("/tpo/companies", payload).then((r) => r.data),
  updateCompany: (id, payload) =>
    apiClient.put(`/tpo/companies/${id}`, payload).then((r) => r.data),
  deleteCompany: (id) => apiClient.delete(`/tpo/companies/${id}`).then((r) => r.data),

  // Opportunities
  listOpportunities: (params) =>
    apiClient.get("/tpo/opportunities", { params }).then((r) => r.data),
  getOpportunity: (id) =>
    apiClient.get(`/tpo/opportunities/${id}`).then((r) => r.data),
  createOpportunity: (payload) =>
    apiClient.post("/tpo/opportunities", payload).then((r) => r.data),
  updateOpportunity: (id, payload) =>
    apiClient.put(`/tpo/opportunities/${id}`, payload).then((r) => r.data),
  changeOpportunityStatus: (id, status) =>
    apiClient.patch(`/tpo/opportunities/${id}/status`, { status }).then((r) => r.data),
  verifyOpportunity: (id, is_verified) =>
    apiClient.patch(`/tpo/opportunities/${id}/verify`, { is_verified }).then((r) => r.data),
  getEligibleStudents: (id) =>
    apiClient.get(`/tpo/opportunities/${id}/eligible-students`).then((r) => r.data),
  deleteOpportunity: (id) =>
    apiClient.delete(`/tpo/opportunities/${id}`).then((r) => r.data),

  // Campus Drives
  listDrives: () => apiClient.get("/tpo/drives").then((r) => r.data),
  createDrive: (payload) => apiClient.post("/tpo/drives", payload).then((r) => r.data),
  updateDrive: (id, payload) => apiClient.put(`/tpo/drives/${id}`, payload).then((r) => r.data),
  deleteDrive: (id) => apiClient.delete(`/tpo/drives/${id}`).then((r) => r.data),

  // Notifications & Settings
  listNotifications: (params) =>
    apiClient.get("/tpo/notifications", { params }).then((r) => r.data),
  getSettings: () => apiClient.get("/tpo/settings").then((r) => r.data),
};
