// src/pages/ForgotPassword.jsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ThemeToggle from "../components/ThemeToggle";
import { authAPI } from "../services/api";

export default function ForgotPassword() {
  const navigate     = useNavigate();
  const [email,      setEmail]     = useState("");
  const [otp,        setOtp]       = useState("");
  const [password,   setPassword]  = useState("");
  const [password2,  setPassword2] = useState("");
  const [step,       setStep]      = useState("email");
  const [loading,    setLoading]   = useState(false);
  const [error,      setError]     = useState("");
  const [message,    setMessage]   = useState("");

  const sendOTP = async e => {
    e.preventDefault();
    setError(""); setMessage(""); setLoading(true);

    if (!email.trim()) {
      setError("Please enter your email address.");
      setLoading(false);
      return;
    }

    try {
      await authAPI.forgotPassword(email.trim());
      setStep("otp");
      setMessage("A 6-digit code was sent to your email. Enter it below with your new password.");
    } catch (err) {
      setError(err.message || "Unable to send OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async e => {
    e.preventDefault();
    setError(""); setMessage("");

    if (!otp.trim() || otp.trim().length !== 6) {
      setError("Please enter the 6-digit code sent to your email.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== password2) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await authAPI.resetPasswordOTP(email.trim(), otp.trim(), password);
      setStep("done");
    } catch (err) {
      setError(err.message || "Unable to reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight:"100vh", background:"var(--bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:24, position:"relative" }}>
      <div style={{ position: "absolute", top: 18, right: 18, zIndex: 20 }}><ThemeToggle /></div>
      <div style={{ width:"100%", maxWidth:440, background:"var(--surface)", border:"1px solid var(--border)", borderRadius:18, padding:"40px 36px", boxShadow:"0 24px 80px rgba(0,0,0,.4)" }}>

        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:32 }}>
          <div style={{ width:36, height:36, borderRadius:10, background:"linear-gradient(135deg,var(--accent),var(--accent2))", display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, fontWeight:900, color:"#fff", fontFamily:"var(--syne)" }}>TF</div>
          <span style={{ fontFamily:"var(--syne)", fontSize:17, fontWeight:800 }}>TaskFlow</span>
        </div>

        {step === "done" ? (
          <div style={{ textAlign:"center" }}>
            <div style={{ fontSize:48, marginBottom:16 }}>✅</div>
            <h2 style={{ fontFamily:"var(--syne)", fontSize:20, fontWeight:800, marginBottom:10 }}>Password Reset Complete</h2>
            <p style={{ fontSize:13, color:"var(--muted2)", lineHeight:1.7, marginBottom:24 }}>
              Your password has been updated successfully. You can now sign in with your new credentials.
            </p>
            <button onClick={() => navigate("/")} className="btn btnPrimary" style={{ width:"100%" }}>Back to Login</button>
          </div>
        ) : (
          <>
            <h1 style={{ fontFamily:"var(--syne)", fontSize:22, fontWeight:800, marginBottom:6 }}>Forgot Password</h1>
            <p style={{ fontSize:13, color:"var(--muted2)", marginBottom:28 }}>
              {step === "email"
                ? "Enter the email for your account to receive a 6-digit reset code."
                : "Enter the code sent to your email and choose a new password."
              }
            </p>

            <form onSubmit={step === "email" ? sendOTP : resetPassword} style={{ display:"flex", flexDirection:"column", gap:16 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:" .06em", display:"block", marginBottom:6 }}>Email Address</label>
                <input className="formControl" type="email" required placeholder="you@company.com"
                  value={email} onChange={e => setEmail(e.target.value)} disabled={step !== "email"} />
              </div>

              {step !== "email" && (
                <>
                  <div>
                    <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:" .06em", display:"block", marginBottom:6 }}>6-digit Code</label>
                    <input className="formControl" type="text" maxLength={6} placeholder="123456"
                      value={otp} onChange={e => setOtp(e.target.value.replace(/[^0-9]/g, ''))} />
                  </div>
                  <div>
                    <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:" .06em", display:"block", marginBottom:6 }}>New Password</label>
                    <input className="formControl" type="password" required minLength={6} placeholder="••••••••"
                      value={password} onChange={e => setPassword(e.target.value)} />
                  </div>
                  <div>
                    <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:" .06em", display:"block", marginBottom:6 }}>Confirm Password</label>
                    <input className="formControl" type="password" required placeholder="••••••••"
                      value={password2} onChange={e => setPassword2(e.target.value)} />
                  </div>
                </>
              )}

              {message && <div style={{ fontSize:12, color:"var(--accent)", background:"rgba(79,110,247,.08)", border:"1px solid rgba(79,110,247,.2)", borderRadius:8, padding:"8px 12px" }}>{message}</div>}
              {error && <div style={{ fontSize:12, color:"var(--red)", background:"rgba(239,68,68,.08)", border:"1px solid rgba(239,68,68,.2)", borderRadius:8, padding:"8px 12px" }}>{error}</div>}

              <button type="submit" disabled={loading} className="btn btnPrimary" style={{ width:"100%", justifyContent:"center", marginTop:4 }}>
                {loading ? (step === "email" ? "Sending…" : "Resetting…") : (step === "email" ? "Send OTP →" : "Reset Password ✓")}
              </button>
            </form>

            <div style={{ textAlign:"center", marginTop:20, fontSize:13, color:"var(--muted2)" }}>
              Remember it?{" "}
              <button onClick={() => navigate("/")} style={{ color:"var(--accent)", fontWeight:700, background:"none", border:"none", cursor:"pointer" }}>Sign in</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
