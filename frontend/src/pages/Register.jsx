// src/pages/Register.jsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth, useToast } from "../App";
import ThemeToggle from "../components/ThemeToggle";
import { authAPI } from "../services/api";

export default function Register() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [managerValidating, setManagerValidating] = useState(false);
  const [form, setForm] = useState({
    name: "", email: "", department: "", role: "manager",
    employeeId: "", companyName: "", managerId: "",
    password: "", confirm: "",
  });

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setErrors(e => ({ ...e, [k]: "" })); };

  const isEmployee = form.role === "employee";
  const isManager  = form.role === "manager";

  // Validate manager ID exists in the system
  const validateManagerId = async (mid) => {
    if (!mid.trim()) return "Manager ID is required for employees";
    setManagerValidating(true);
    try {
      const res = await fetch(`http://localhost:5000/api/auth/check-manager?managerId=${encodeURIComponent(mid.trim())}`);
      const data = await res.json();
      if (!data.exists) return "No manager found with this ID. Please check and try again.";
      return null;
    } catch {
      return "Could not verify Manager ID. Please try again.";
    } finally {
      setManagerValidating(false);
    }
  };

  const v1 = async () => {
    const e = {};
    if (!form.name.trim()) e.name = "Full name required";
    if (!form.email.trim()) e.email = "Email required";
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = "Invalid email address";
    if (!form.companyName.trim()) e.companyName = "Company name is required";

    if (isEmployee) {
      const managerErr = await validateManagerId(form.managerId);
      if (managerErr) e.managerId = managerErr;
    }

    setErrors(e); return !Object.keys(e).length;
  };

  const v2 = () => {
    const e = {};
    if (!form.password) e.password = "Password required";
    else if (form.password.length < 6) e.password = "Minimum 6 characters";
    if (form.password !== form.confirm) e.confirm = "Passwords don't match";
    setErrors(e); return !Object.keys(e).length;
  };

  const strength = (() => {
    const p = form.password; let s = 0;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  })();
  const strLabel = ["", "Weak", "Fair", "Good", "Strong"][strength];
  const strColor = ["", "var(--red)", "var(--amber)", "var(--cyan)", "var(--green)"][strength];

  const handleContinue = async () => {
    const valid = await v1();
    if (valid) setStep(2);
  };

  const handleRegister = async () => {
    if (!v2()) return;
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        department: form.department || undefined,
        companyName: form.companyName || undefined,
        // Only include employeeId for managers (auto or provided); employees don't set their own ID
        employeeId: isManager ? (form.employeeId || undefined) : undefined,
        // Only include managerId for employees
        managerId: isEmployee ? form.managerId : undefined,
      };
      const { token, ...rest } = await authAPI.register(payload);
      login(rest, token);
      addToast("Account created!", `Welcome, ${form.name}!`, "success");
      navigate(rest.role === "manager" ? "/admin" : "/employee");
    } catch (err) {
      addToast("Registration failed", err.message, "error");
    } finally { setLoading(false); }
  };

  return (
    <div style={{
      minHeight: "100vh", background: "var(--bg)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: 20, position: "relative", overflow: "hidden",
    }}>
      <ThemeToggle style={{ position: "absolute", top: 18, right: 18, zIndex: 20 }} />
      <div style={{ position: "absolute", top: "5%", left: "5%", width: 420, height: 420, background: "var(--accent2)", filter: "blur(160px)", opacity: .05, borderRadius: "50%", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "5%", right: "8%", width: 360, height: 360, background: "var(--cyan)", filter: "blur(140px)", opacity: .05, borderRadius: "50%", pointerEvents: "none" }} />

      <div className="scaleIn" style={{ width: "100%", maxWidth: 500 }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 20, overflow: "hidden", boxShadow: "var(--shadow-lg)" }}>

          <div style={{ background: "linear-gradient(135deg,rgba(79,110,247,.12),rgba(124,58,237,.07))", borderBottom: "1px solid var(--border)", padding: "26px 36px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div style={{ width: 36, height: 36, borderRadius: 9, background: "linear-gradient(135deg,var(--accent),var(--accent2))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 900, color: "#fff", fontFamily: "var(--syne)" }}>TF</div>
              <span style={{ fontFamily: "var(--syne)", fontSize: 15, fontWeight: 800 }}>TaskFlow</span>
            </div>
            <h2 style={{ fontFamily: "var(--syne)", fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Create account</h2>
            <p style={{ fontSize: 13, color: "var(--muted2)" }}>
              Already have one?{" "}
              <Link to="/" style={{ color: "var(--accent)", fontWeight: 700 }}>Sign in</Link>
            </p>
          </div>

          {/* Step indicator */}
          <div style={{ padding: "20px 36px 0", display: "flex", alignItems: "center", gap: 8 }}>
            {[1, 2].map(s => (
              <div key={s} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: "50%",
                  background: step >= s ? "var(--accent)" : "var(--border)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 11, fontWeight: 800,
                  color: step >= s ? "#fff" : "var(--muted)",
                  transition: "all .3s", border: "none",
                }}>{step > s ? "✓" : s}</div>
                <span style={{ fontSize: 12, color: step === s ? "var(--text)" : "var(--muted)", fontWeight: step === s ? 600 : 400 }}>
                  {s === 1 ? "Basic Info" : "Security"}
                </span>
                {s < 2 && <div style={{ width: 40, height: 2, background: step > s ? "var(--accent)" : "var(--border)", borderRadius: 99, transition: "background .3s" }} />}
              </div>
            ))}
          </div>

          <div style={{ padding: "22px 36px 36px" }}>
            {step === 1 && (
              <div className="fadeUp" style={{ display: "flex", flexDirection: "column", gap: 14 }}>

                {/* Role selector — only 2 options */}
                <div className="formGroup">
                  <label className="formLabel">I am registering as</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    {[
                      ["manager", "🗂", "Manager", "Create & manage tasks"],
                      ["employee", "👤", "Employee", "View & update my tasks"],
                    ].map(([r, icon, lbl, sub]) => (
                      <button key={r} onClick={() => set("role", r)} style={{
                        padding: "14px 12px", borderRadius: 12, textAlign: "left", cursor: "pointer",
                        border: `2px solid ${form.role === r ? "var(--accent)" : "var(--border)"}`,
                        background: form.role === r ? "rgba(79,110,247,.1)" : "var(--bg)",
                        transition: "all .15s",
                      }}>
                        <div style={{ fontSize: 22, marginBottom: 6 }}>{icon}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: form.role === r ? "var(--accent)" : "var(--text)" }}>{lbl}</div>
                        <div style={{ fontSize: 11, color: "var(--muted)" }}>{sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="formGroup">
                  <label className="formLabel">Full Name</label>
                  <input className="formControl" placeholder="e.g. Aisha Patel" value={form.name} onChange={e => set("name", e.target.value)} style={errors.name ? { borderColor: "var(--red)" } : {}} />
                  {errors.name && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.name}</span>}
                </div>

                <div className="formGroup">
                  <label className="formLabel">Email Address</label>
                  <input className="formControl" type="email" placeholder="you@company.com" value={form.email} onChange={e => set("email", e.target.value)} style={errors.email ? { borderColor: "var(--red)" } : {}} />
                  {errors.email && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.email}</span>}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                  <div className="formGroup">
                    <label className="formLabel">Company Name *</label>
                    <input className="formControl" placeholder="e.g. Acme Corp" value={form.companyName} onChange={e => set("companyName", e.target.value)} style={errors.companyName ? { borderColor: "var(--red)" } : {}} />
                    {errors.companyName && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.companyName}</span>}
                  </div>
                  <div className="formGroup">
                    <label className="formLabel">Department (optional)</label>
                    <input className="formControl" placeholder="Engineering, Design…" value={form.department} onChange={e => set("department", e.target.value)} />
                  </div>
                </div>

                {/* Manager: show Employee ID field (their own unique ID) */}
                {isManager && (
                  <div className="formGroup">
                    <label className="formLabel">Your Manager ID (unique identifier)</label>
                    <input
                      className="formControl"
                      placeholder="e.g. MGR001 — employees will use this to join your team"
                      value={form.employeeId}
                      onChange={e => set("employeeId", e.target.value)}
                    />
                    <span style={{ fontSize: 11, color: "var(--muted2)" }}>
                      💡 Employees will enter this ID when they register to link to your team.
                    </span>
                  </div>
                )}

                {/* Employee: show Manager ID field (to link to a manager) */}
                {isEmployee && (
                  <div className="formGroup">
                    <label className="formLabel">Manager ID *</label>
                    <input
                      className="formControl"
                      placeholder="Enter your manager's ID (e.g. MGR001)"
                      value={form.managerId}
                      onChange={e => set("managerId", e.target.value)}
                      style={errors.managerId ? { borderColor: "var(--red)" } : {}}
                    />
                    {errors.managerId && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.managerId}</span>}
                    <span style={{ fontSize: 11, color: "var(--muted2)" }}>
                      Ask your manager for their Manager ID to link your account.
                    </span>
                  </div>
                )}

                <button
                  onClick={handleContinue}
                  disabled={managerValidating}
                  className="btn btnPrimary"
                  style={{ width: "100%", justifyContent: "center", marginTop: 4 }}
                >
                  {managerValidating
                    ? <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ width: 14, height: 14, border: "2px solid var(--spinner-border)", borderTopColor: "var(--spinner-top)", borderRadius: "50%", animation: "spin .7s linear infinite" }} />
                        Verifying Manager ID…
                      </span>
                    : "Continue →"}
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="fadeUp" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="formGroup">
                  <label className="formLabel">Password</label>
                  <div style={{ position: "relative" }}>
                    <input className="formControl" type={showPw ? "text" : "password"} placeholder="Min 6 characters" value={form.password} onChange={e => set("password", e.target.value)} style={{ paddingRight: 42, ...(errors.password ? { borderColor: "var(--red)" } : {}) }} />
                    <button onClick={() => setShowPw(s => !s)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", fontSize: 14 }}>{showPw ? "🙈" : "👁"}</button>
                  </div>
                  {form.password && (
                    <div style={{ display: "flex", gap: 4, marginTop: 4, alignItems: "center" }}>
                      {[1, 2, 3, 4].map(i => (
                        <div key={i} style={{ flex: 1, height: 3, borderRadius: 99, background: i <= strength ? strColor : "var(--border)", transition: "background .3s" }} />
                      ))}
                      <span style={{ fontSize: 10, color: strColor, marginLeft: 5, fontWeight: 700, whiteSpace: "nowrap" }}>{strLabel}</span>
                    </div>
                  )}
                  {errors.password && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.password}</span>}
                </div>

                <div className="formGroup">
                  <label className="formLabel">Confirm Password</label>
                  <input className="formControl" type="password" placeholder="Repeat password" value={form.confirm} onChange={e => set("confirm", e.target.value)} style={errors.confirm ? { borderColor: "var(--red)" } : {}} />
                  {form.confirm && form.confirm === form.password && <span style={{ fontSize: 11, color: "var(--green)" }}>✓ Passwords match</span>}
                  {errors.confirm && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.confirm}</span>}
                </div>

                {/* Summary */}
                <div style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".06em", fontWeight: 700, marginBottom: 8 }}>Summary</div>
                  {[
                    ["Name", form.name],
                    ["Email", form.email],
                    ["Role", isManager ? "Manager / Admin" : "Employee"],
                    form.companyName && ["Company", form.companyName],
                    isManager && form.employeeId && ["Manager ID", form.employeeId],
                    isEmployee && form.managerId && ["Reports to (Manager ID)", form.managerId],
                    form.department && ["Dept", form.department],
                  ].filter(Boolean).map(([l, v]) => (
                    <div key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
                      <span style={{ color: "var(--muted2)" }}>{l}</span>
                      <span style={{ color: "var(--text)", fontWeight: 700, textTransform: "capitalize" }}>{v}</span>
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={() => setStep(1)} className="btn btnGhost" style={{ flex: 1, justifyContent: "center" }}>← Back</button>
                  <button onClick={handleRegister} disabled={loading} className="btn btnPrimary" style={{ flex: 2, justifyContent: "center" }}>
                    {loading
                      ? <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ width: 14, height: 14, border: "2px solid var(--spinner-border)", borderTopColor: "var(--spinner-top)", borderRadius: "50%", animation: "spin .7s linear infinite" }} />
                          Creating…
                        </span>
                      : "Create Account ✓"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}