import { createContext, useContext, useEffect, useState } from "react";
import { authApi, tpoApi } from "../api/tpoApi";

const AuthContext = createContext(null);

const DEFAULT_ADMIN_PREFS = {
  default_academic_year: "2026–2027",
  default_application_view: "All Applications",
  records_per_page: 5,
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("placetrack_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [adminPrefs, setAdminPrefs] = useState(DEFAULT_ADMIN_PREFS);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("placetrack_token")));

  const loadPreferences = () => {
    tpoApi
      .getSettings()
      .then((res) => {
        if (res?.admin_preferences) {
          setAdminPrefs(res.admin_preferences);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    const token = localStorage.getItem("placetrack_token");
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then((currentUser) => {
        setUser(currentUser);
        localStorage.setItem("placetrack_user", JSON.stringify(currentUser));
        if (currentUser.role === "tpo") {
          loadPreferences();
        }
      })
      .catch(() => {
        localStorage.removeItem("placetrack_token");
        localStorage.removeItem("placetrack_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await authApi.login({ email, password });
    localStorage.setItem("placetrack_token", res.access_token);
    localStorage.setItem("placetrack_user", JSON.stringify(res.user));
    setUser(res.user);
    if (res.user.role === "tpo") {
      loadPreferences();
    }
    return res.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local session regardless of network response
    }
    localStorage.removeItem("placetrack_token");
    localStorage.removeItem("placetrack_user");
    setUser(null);
  };

  const refreshUser = (nextUser) => {
    setUser((prev) => {
      const merged = { ...prev, ...nextUser };
      localStorage.setItem("placetrack_user", JSON.stringify(merged));
      return merged;
    });
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, adminPrefs, setAdminPrefs, login, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
