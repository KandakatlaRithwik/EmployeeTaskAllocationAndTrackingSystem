// src/pages/Login.jsx
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth, useToast } from "../App";
import ThemeToggle from "../components/ThemeToggle";
import { authAPI } from "../services/api";

export default function Login() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setErrors(e => ({ ...e, [k]: "" })); };

  const validate = () => {
    const e = {};
    if (!form.email.trim()) e.email = "Email is required";
    if (!form.password) e.password = "Password is required";
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const { token, ...rest } = await authAPI.login(form);
      login(rest, token);
      addToast("Welcome back!", "Successfully logged in", "success");
      navigate(rest.role === "admin" || rest.role === "manager" ? "/admin" : "/employee");
    } catch (err) {
      addToast("Login failed", err.message, "error");
    } finally {
      setLoading(false);
    }
  };


  return (
    <div style={{
      minHeight: "100vh", background: "var(--bg)",
      display: "flex", position: "relative", overflow: "hidden",
    }}>
      {/* ── Background ── */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        {/* dot grid */}
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: "radial-gradient(circle,var(--border) 1px,transparent 1px)",
          backgroundSize: "32px 32px", opacity: .3,
        }} />
        <div style={{ position: "absolute", top: "8%", left: "15%", width: 480, height: 480, background: "var(--accent)", filter: "blur(160px)", opacity: .05, borderRadius: "50%" }} />
        <div style={{ position: "absolute", bottom: "8%", right: "10%", width: 380, height: 380, background: "var(--accent2)", filter: "blur(140px)", opacity: .06, borderRadius: "50%" }} />
        <div style={{ position: "absolute", top: "45%", right: "32%", width: 260, height: 260, background: "var(--cyan)", filter: "blur(120px)", opacity: .04, borderRadius: "50%" }} />
      </div>

      <ThemeToggle style={{ position: "absolute", top: 18, right: 18, zIndex: 20 }} />

      {/* ══════════ LEFT HERO PANEL ══════════ */}
      <div style={{
        flex: 1, display: "flex", flexDirection: "column",
        justifyContent: "center", padding: "60px 80px",
        position: "relative",
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 60 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0,
            background: "linear-gradient(135deg,var(--accent),var(--accent2))",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, fontWeight: 900, color: "#fff", fontFamily: "var(--syne)",
            boxShadow: "0 6px 22px rgba(79,110,247,.4)",
          }}>TF</div>
          <div>
            <div style={{ fontFamily: "var(--syne)", fontSize: 18, fontWeight: 800 }}>TaskFlow</div>
            <div style={{ fontSize: 10, color: "var(--muted)", letterSpacing: ".07em", textTransform: "uppercase" }}>MERN Task System</div>
          </div>
        </div>

        {/* Headline */}
        <div className="fadeUp">
          <h1 style={{ fontFamily: "var(--syne)", fontSize: 54, fontWeight: 800, lineHeight: 1.04, marginBottom: 20 }}>
            Track work,<br />
            <span style={{
              background: "linear-gradient(90deg,var(--accent),var(--cyan))",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text",
            }}>ship faster.</span>
          </h1>
          <p style={{ fontSize: 15, color: "var(--muted2)", lineHeight: 1.75, maxWidth: 420 }}>
            A centralized MERN-stack platform for assigning tasks, tracking progress,
            and keeping your entire team accountable — in real time.
          </p>
        </div>

        {/* Feature pills */}
        <div className="fadeUp" style={{ animationDelay: ".12s", display: "flex", gap: 10, flexWrap: "wrap", marginTop: 36 }}>
          {["Role-Based Access", "Live Progress Tracking", "Analytics Dashboard", "Comment Threads"].map(f => (
            <span key={f} style={{
              fontSize: 11, fontWeight: 600, color: "var(--muted2)",
              background: "var(--card)", border: "1px solid var(--border)",
              padding: "5px 13px", borderRadius: 99,
            }}>{f}</span>
          ))}
        </div>

        {/* Stats row */}
        <div className="fadeUp" style={{ animationDelay: ".22s", display: "flex", gap: 40, marginTop: 56 }}>
          {[["98%", "Uptime"], ["4.9★", "Rating"], ["5+", "Modules"]].map(([v, l]) => (
            <div key={l}>
              <div style={{ fontFamily: "var(--syne)", fontSize: 26, fontWeight: 800 }}>{v}</div>
              <div style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".06em" }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ══════════ RIGHT FORM PANEL ══════════ */}
      <div style={{
        width: 490, display: "flex", alignItems: "center", justifyContent: "center",
        padding: "40px 50px",
        background: "var(--surface-translucent)", borderLeft: "1px solid var(--border)",
        backdropFilter: "blur(20px)",
      }}>
        <div className="scaleIn" style={{ width: "100%", maxWidth: 390 }}>

          <div style={{ marginBottom: 30 }}>
            <h2 style={{ fontFamily: "var(--syne)", fontSize: 26, fontWeight: 800, marginBottom: 8 }}>Sign in</h2>
            <p style={{ fontSize: 13, color: "var(--muted2)" }}>
              New?{" "}
              <Link to="/register" style={{ color: "var(--accent)", fontWeight: 700 }}>Create an account</Link>
            </p>
          </div>


          {/* Form fields */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginBottom: 20 }}>
            <div className="formGroup">
              <label className="formLabel">Email Address</label>
              <input className="formControl" type="email" placeholder="you@example.com"
                autoComplete="email"
                value={form.email} onChange={e => set("email", e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") handleLogin(); }}
                style={errors.email ? { borderColor: "var(--red)" } : {}}
              />
              {errors.email && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.email}</span>}
            </div>

            <div className="formGroup">
              <label className="formLabel">Password</label>
              <div style={{ position: "relative" }}>
                <input className="formControl" type={showPw ? "text" : "password"} placeholder="••••••••"
                  autoComplete="current-password"
                  value={form.password} onChange={e => set("password", e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") handleLogin(); }}
                  style={{ paddingRight: 42, ...(errors.password ? { borderColor: "var(--red)" } : {}) }}
                />
                <button onClick={() => setShowPw(s => !s)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", fontSize: 14 }}>
                  {showPw ? "🙈" : "👁"}
                </button>
              </div>
              {errors.password && <span style={{ fontSize: 11, color: "var(--red)" }}>{errors.password}</span>}
            </div>

            <div style={{ textAlign: "right" }}>
              <Link to="/forgot-password" style={{ fontSize: 12, color: "var(--accent)", fontWeight: 600 }}>Forgot password?</Link>
            </div>
          </div>

          <button onClick={handleLogin} disabled={loading} className="btn btnPrimary btnLg"
            style={{ width: "100%", justifyContent: "center" }}>
            {loading
              ? <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ width: 16, height: 16, border: "2px solid var(--spinner-border)", borderTopColor: "var(--spinner-top)", borderRadius: "50%", animation: "spin .7s linear infinite" }} />
                Signing in…
              </span>
              : "Sign In →"}
          </button>
        </div>
      </div>
    </div>
  );
}
