// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useState, useEffect, createContext, useContext } from "react";
import "./styles/App.css";

import Login           from "./pages/Login";
import Register        from "./pages/Register";
import AdminDashboard  from "./pages/AdminDashboard";
import EmployeeDashboard from "./pages/EmployeeDashboard";
import CreateTask      from "./pages/CreateTask";
import TaskDetails     from "./pages/TaskDetails";
import Projects        from "./pages/Projects";
import ProjectDetails  from "./pages/ProjectDetails";
import Messages        from "./pages/Messages";
import Profile        from "./pages/Profile";
import ForgotPassword  from "./pages/ForgotPassword";
import ResetPassword   from "./pages/ResetPassword";

export const AuthContext  = createContext(null);
export const useAuth      = () => useContext(AuthContext);
export const ThemeContext = createContext(null);
export const useTheme     = () => useContext(ThemeContext);
export const ToastContext = createContext(null);
export const useToast     = () => useContext(ToastContext);

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role))
    return <Navigate to={user.role === "admin" || user.role === "manager" ? "/admin" : "/employee"} replace />;
  return children;
}

function ToastManager({ toasts, removeToast }) {
  const ICON  = { success: "✓", error: "✕", info: "◈", warning: "⚠" };
  const COLOR = { success: "var(--green)", error: "var(--red)", info: "var(--accent)", warning: "var(--amber)" };
  return (
    <div className="toastStack">
      {toasts.map(t => (
        <div key={t.id} className="toast" style={{ borderLeft: `3px solid ${COLOR[t.type]}` }}>
          <span style={{ fontSize: 16, color: COLOR[t.type], flexShrink: 0, marginTop: 1 }}>{ICON[t.type]}</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text)", marginBottom: 2 }}>{t.title}</div>
            {t.msg && <div style={{ fontSize: 12, color: "var(--muted2)" }}>{t.msg}</div>}
          </div>
          <button onClick={() => removeToast(t.id)} style={{ color: "var(--muted)", fontSize: 18, lineHeight: 1, padding: "2px 4px" }}>×</button>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("tf_user")); } catch { return null; }
  });

  const login  = (userData, token) => {
    localStorage.setItem("tf_token", token);
    localStorage.setItem("tf_user", JSON.stringify(userData));
    setUser(userData);
  };
  const logout = () => {
    localStorage.removeItem("tf_token");
    localStorage.removeItem("tf_user");
    setUser(null);
  };

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("tf_theme") || "dark";
  });

  const toggleTheme = () => setTheme(current => current === "dark" ? "light" : "dark");

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    localStorage.setItem("tf_theme", theme);
  }, [theme]);

  const [toasts, setToasts] = useState([]);
  const addToast = (title, msg = "", type = "success") => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, title, msg, type }]);
    setTimeout(() => removeToast(id), 4500);
  };
  const removeToast = id => setToasts(prev => prev.filter(t => t.id !== id));

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <ToastContext.Provider value={{ addToast }}>
          <BrowserRouter>
            <Routes>
              {/* Public */}
              <Route path="/"                element={<Login />} />
              <Route path="/register"        element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password"  element={<ResetPassword />} />

              {/* Manager / Admin */}
              <Route path="/admin" element={
                <ProtectedRoute roles={["admin","manager"]}><AdminDashboard /></ProtectedRoute>
              }/>
              <Route path="/create-task" element={
                <ProtectedRoute roles={["admin","manager"]}><CreateTask /></ProtectedRoute>
              }/>

              {/* Employee */}
              <Route path="/employee" element={
                <ProtectedRoute roles={["employee"]}><EmployeeDashboard /></ProtectedRoute>
              }/>

              {/* Shared (all authenticated) */}
              <Route path="/task/:id" element={
                <ProtectedRoute><TaskDetails /></ProtectedRoute>
              }/>
              <Route path="/projects" element={
                <ProtectedRoute><Projects /></ProtectedRoute>
              }/>
              <Route path="/projects/:id" element={
                <ProtectedRoute><ProjectDetails /></ProtectedRoute>
              }/>
              <Route path="/messages" element={
                <ProtectedRoute><Messages /></ProtectedRoute>
              }/>
              <Route path="/profile" element={
                <ProtectedRoute><Profile /></ProtectedRoute>
              }/>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
          <ToastManager toasts={toasts} removeToast={removeToast} />
        </ToastContext.Provider>
      </ThemeContext.Provider>
    </AuthContext.Provider>
  );
}