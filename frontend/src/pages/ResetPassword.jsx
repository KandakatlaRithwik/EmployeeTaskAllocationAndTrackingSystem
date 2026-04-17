// src/pages/ResetPassword.jsx
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import ThemeToggle from "../components/ThemeToggle";
import { authAPI } from "../services/api";

export default function ResetPassword() {
  const navigate      = useNavigate();
  const [params]      = useSearchParams();
  const token         = params.get("token") || "";
  const [pw,    setPw]    = useState("");
  const [pw2,   setPw2]   = useState("");
  const [loading, setLoading] = useState(false);
  const [done,  setDone]  = useState(false);
  const [error, setError] = useState("");

  const handle = async e => {
    e.preventDefault();
    if (pw !== pw2) { setError("Passwords do not match"); return; }
    if (pw.length < 6) { setError("Password must be at least 6 characters"); return; }
    setError(""); setLoading(true);
    try {
      await authAPI.resetPassword(token, pw);
      setDone(true);
    } catch (err) {
      setError(err.message || "Invalid or expired token");
    } finally {
      setLoading(false);
    }
  };

  if (!token) return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ color:"var(--red)", fontSize:14 }}>Invalid reset link. Please request a new one.</div>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:24, position:"relative" }}>
      <div style={{ position: "absolute", top: 18, right: 18, zIndex: 20 }}><ThemeToggle /></div>
      <div style={{ width:"100%", maxWidth:440, background:"var(--surface)", border:"1px solid var(--border)", borderRadius:18, padding:"40px 36px", boxShadow:"0 24px 80px rgba(0,0,0,.4)" }}>

        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:32 }}>
          <div style={{ width:36, height:36, borderRadius:10, background:"linear-gradient(135deg,var(--accent),var(--accent2))", display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, fontWeight:900, color:"#fff", fontFamily:"var(--syne)" }}>TF</div>
          <span style={{ fontFamily:"var(--syne)", fontSize:17, fontWeight:800 }}>TaskFlow</span>
        </div>

        {done ? (
          <div style={{ textAlign:"center" }}>
            <div style={{ fontSize:48, marginBottom:16 }}>✅</div>
            <h2 style={{ fontFamily:"var(--syne)", fontSize:20, fontWeight:800, marginBottom:10 }}>Password Reset!</h2>
            <p style={{ fontSize:13, color:"var(--muted2)", marginBottom:24 }}>Your password has been updated. You can now log in with your new password.</p>
            <button onClick={() => navigate("/")} className="btn btnPrimary" style={{ width:"100%" }}>Go to Login</button>
          </div>
        ) : (
          <>
            <h1 style={{ fontFamily:"var(--syne)", fontSize:22, fontWeight:800, marginBottom:6 }}>Reset Password</h1>
            <p style={{ fontSize:13, color:"var(--muted2)", marginBottom:28 }}>Enter your new password below.</p>

            <form onSubmit={handle} style={{ display:"flex", flexDirection:"column", gap:16 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:6 }}>New Password</label>
                <input className="formControl" type="password" required minLength={6} placeholder="••••••••"
                  value={pw} onChange={e => setPw(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:6 }}>Confirm Password</label>
                <input className="formControl" type="password" required placeholder="••••••••"
                  value={pw2} onChange={e => setPw2(e.target.value)} />
              </div>

              {error && <div style={{ fontSize:12, color:"var(--red)", background:"rgba(239,68,68,.08)", border:"1px solid rgba(239,68,68,.2)", borderRadius:8, padding:"8px 12px" }}>{error}</div>}

              <button type="submit" disabled={loading} className="btn btnPrimary" style={{ width:"100%", justifyContent:"center", marginTop:4 }}>
                {loading ? "Resetting…" : "Reset Password ✓"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
