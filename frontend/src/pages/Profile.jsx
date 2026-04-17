// src/pages/Profile.jsx
import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar  from "../components/Navbar";
import { useAuth, useToast } from "../App";
import { profileAPI } from "../services/api";
import "../styles/dashboard.css";

const COLORS = ["#4f6ef7","#7c3aed","#10b981","#f59e0b","#06b6d4","#ef4444","#ec4899","#8b5cf6"];

function getInitials(name = "") {
  return name.split(" ").filter(Boolean).map(n => n[0]).join("").toUpperCase().slice(0, 2) || "??";
}

function colorFor(name = "") {
  return COLORS[(name?.charCodeAt(0) || 0) % COLORS.length];
}

export default function Profile() {
  const { user, login }  = useAuth();
  const { addToast }     = useToast();
  const navigate         = useNavigate();
  const [searchParams]   = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const fileRef = useRef(null);

  // Profile data from server
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Edit form — auto-open edit mode if ?edit=1
  const [editing,    setEditing]    = useState(searchParams.get("edit") === "1");
  const [saving,     setSaving]     = useState(false);
  const [showPwForm, setShowPwForm] = useState(false);

  const [form, setForm] = useState({
    name: "", email: "", department: "",
  });
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [avatar, setAvatar] = useState(null); // base64 string or null

  // ── Load profile ────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await profileAPI.getMe();
        setProfile(data);
        setForm({ name: data.name || "", email: data.email || "", department: data.department || "" });
        setAvatar(data.avatar || null);
      } catch (err) {
        addToast("Error loading profile", err.message, "error");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ── Avatar file picker ──────────────────────────────────────────
  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { addToast("Image too large", "Max 2 MB", "error"); return; }
    const reader = new FileReader();
    reader.onload = ev => setAvatar(ev.target.result);
    reader.readAsDataURL(file);
  };

  // ── Save profile ────────────────────────────────────────────────
  const saveProfile = async () => {
    if (!form.name.trim())  { addToast("Name required", "", "error"); return; }
    if (!form.email.trim()) { addToast("Email required", "", "error"); return; }
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), email: form.email.trim(), department: form.department, avatar };
      const updated = await profileAPI.update(profile._id, payload);
      setProfile(updated);
      // Keep auth context in sync
      login({ ...user, name: updated.name, email: updated.email, avatar: updated.avatar }, localStorage.getItem("tf_token"));
      setEditing(false);
      addToast("Profile updated!", "", "success");
    } catch (err) {
      addToast("Update failed", err.message, "error");
    } finally { setSaving(false); }
  };

  // ── Change password ─────────────────────────────────────────────
  const changePassword = async () => {
    if (!pwForm.current)  { addToast("Enter current password", "", "error"); return; }
    if (!pwForm.next)     { addToast("Enter new password", "", "error"); return; }
    if (pwForm.next.length < 6) { addToast("Password too short", "Min 6 characters", "error"); return; }
    if (pwForm.next !== pwForm.confirm) { addToast("Passwords don't match", "", "error"); return; }
    setSaving(true);
    try {
      await profileAPI.update(profile._id, { currentPassword: pwForm.current, newPassword: pwForm.next });
      setPwForm({ current: "", next: "", confirm: "" });
      setShowPwForm(false);
      addToast("Password changed!", "", "success");
    } catch (err) {
      addToast("Failed", err.message, "error");
    } finally { setSaving(false); }
  };

  // ── Derived UI ──────────────────────────────────────────────────
  const displayName  = profile?.name  || user?.name  || "User";
  const displayEmail = profile?.email || user?.email || "";
  const accentColor  = colorFor(displayName);
  const initials     = getInitials(displayName);

  const ROLE_BADGE = {
    manager: { bg: "rgba(79,110,247,.15)", color: "#4f6ef7", label: "Manager" },
    admin:   { bg: "rgba(124,58,237,.15)", color: "#7c3aed", label: "Admin"   },
    employee:{ bg: "rgba(16,185,129,.15)", color: "#10b981", label: "Employee" },
  };
  const badge = ROLE_BADGE[profile?.role] || ROLE_BADGE.employee;

  const INFO_ROW = ({ label, value }) => (
    <div style={{ display:"flex", flexDirection:"column", gap:3, padding:"12px 0", borderBottom:"1px solid var(--border)" }}>
      <span style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em" }}>{label}</span>
      <span style={{ fontSize:14, color: value ? "var(--text)" : "var(--muted2)", fontWeight:value?500:400 }}>{value || "—"}</span>
    </div>
  );

  return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <main className={`mainContent${collapsed ? " collapsed" : ""}`}>
        <Navbar onToggleSidebar={() => setCollapsed(c => !c)} />
        <div className="pageBody">

          {/* Header */}
          <div className="pageHeader fadeUp" style={{ marginBottom:24 }}>
            <div style={{ fontSize:11, fontWeight:700, color:"var(--accent)", textTransform:"uppercase", letterSpacing:".1em", marginBottom:4 }}>Account</div>
            <h1 style={{ fontFamily:"var(--syne)", fontSize:26, fontWeight:800 }}>My Profile</h1>
            <p style={{ fontSize:13, color:"var(--muted2)", marginTop:4 }}>View and manage your personal information.</p>
          </div>

          {loading ? (
            <div style={{ textAlign:"center", padding:"80px 0", color:"var(--muted)" }}>Loading profile…</div>
          ) : (
            <div className="fadeUp" style={{ display:"grid", gridTemplateColumns:"300px 1fr", gap:20, alignItems:"start" }}>

              {/* ── Left Card: Avatar + summary ── */}
              <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:18, overflow:"hidden" }}>
                {/* Gradient banner */}
                <div style={{ height:80, background:`linear-gradient(135deg,${accentColor}33,${accentColor}11)` }} />

                {/* Avatar */}
                <div style={{ display:"flex", flexDirection:"column", alignItems:"center", padding:"0 24px 28px", marginTop:-44 }}>
                  <div style={{ position:"relative" }}>
                    {avatar ? (
                      <img src={avatar} alt="avatar" style={{ width:80, height:80, borderRadius:"50%", border:"3px solid var(--surface)", objectFit:"cover", boxShadow:"0 4px 16px rgba(0,0,0,.3)" }} />
                    ) : (
                      <div style={{ width:80, height:80, borderRadius:"50%", border:"3px solid var(--surface)", background:`linear-gradient(135deg,${accentColor}cc,${accentColor}44)`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:28, fontWeight:800, color:accentColor, fontFamily:"var(--syne)", boxShadow:"0 4px 16px rgba(0,0,0,.3)" }}>
                        {initials}
                      </div>
                    )}
                    {editing && (
                      <>
                        <button onClick={() => fileRef.current?.click()}
                          style={{ position:"absolute", bottom:0, right:0, width:24, height:24, borderRadius:"50%", background:"var(--accent)", border:"2px solid var(--surface)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, cursor:"pointer", color:"#fff" }}>
                          ✏
                        </button>
                        <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} style={{ display:"none" }} />
                      </>
                    )}
                  </div>

                  <div style={{ fontFamily:"var(--syne)", fontSize:17, fontWeight:800, marginTop:12, textAlign:"center" }}>{displayName}</div>
                  <div style={{ fontSize:12, color:"var(--muted2)", marginBottom:10, textAlign:"center" }}>{displayEmail}</div>
                  <span style={{ fontSize:11, fontWeight:700, padding:"3px 12px", borderRadius:99, background:badge.bg, color:badge.color }}>{badge.label}</span>

                  {profile?.employeeId && (
                    <div style={{ marginTop:12, fontSize:11, color:"var(--muted2)", background:"var(--bg)", border:"1px solid var(--border)", borderRadius:8, padding:"6px 14px", fontFamily:"monospace" }}>
                      ID: {profile.employeeId}
                    </div>
                  )}

                  <div style={{ marginTop:18, width:"100%", display:"flex", flexDirection:"column", gap:8 }}>
                    {!editing ? (
                      <button className="btn btnPrimary" style={{ width:"100%", justifyContent:"center" }} onClick={() => setEditing(true)}>
                        ✏ Edit Profile
                      </button>
                    ) : (
                      <>
                        <button className="btn btnPrimary" style={{ width:"100%", justifyContent:"center" }} onClick={saveProfile} disabled={saving}>
                          {saving ? "Saving…" : "✓ Save Changes"}
                        </button>
                        <button className="btn" style={{ width:"100%", justifyContent:"center", border:"1px solid var(--border)" }} onClick={() => { setEditing(false); setForm({ name: profile.name, email: profile.email, department: profile.department||"" }); setAvatar(profile.avatar||null); }}>
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* ── Right Card: Details + Edit form ── */}
              <div style={{ display:"flex", flexDirection:"column", gap:16 }}>

                {/* Info / Edit card */}
                <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:18, padding:"24px 28px" }}>
                  <div style={{ fontFamily:"var(--syne)", fontSize:15, fontWeight:800, marginBottom:16 }}>
                    {editing ? "Edit Information" : "Account Information"}
                  </div>

                  {editing ? (
                    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
                      <div className="formGroup">
                        <label className="formLabel">Full Name *</label>
                        <input className="formControl" value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="Your full name" />
                      </div>
                      <div className="formGroup">
                        <label className="formLabel">Email Address *</label>
                        <input className="formControl" type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} placeholder="you@company.com" />
                      </div>
                      <div className="formGroup">
                        <label className="formLabel">Department</label>
                        <input className="formControl" value={form.department} onChange={e => setForm(f => ({...f, department: e.target.value}))} placeholder="e.g. Engineering" />
                      </div>
                      {avatar && (
                        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                          <img src={avatar} alt="preview" style={{ width:48, height:48, borderRadius:"50%", objectFit:"cover", border:"2px solid var(--border)" }} />
                          <div>
                            <div style={{ fontSize:12, fontWeight:600 }}>Profile picture preview</div>
                            <button style={{ fontSize:11, color:"var(--red)", background:"none", border:"none", cursor:"pointer", padding:0 }} onClick={() => setAvatar(null)}>Remove</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      <INFO_ROW label="Full Name"   value={profile?.name} />
                      <INFO_ROW label="Email"       value={profile?.email} />
                      <INFO_ROW label="Department"  value={profile?.department} />
                      <INFO_ROW label="Company"     value={profile?.companyName} />
                      <INFO_ROW label="Role"        value={badge.label} />
                      {profile?.employeeId && <INFO_ROW label="Employee ID" value={profile.employeeId} />}
                      {profile?.managerId   && <INFO_ROW label="Manager ID"  value={profile.managerId} />}
                      <INFO_ROW label="Member since" value={profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"}) : null} />
                    </div>
                  )}
                </div>

                {/* Password Change card */}
                <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:18, padding:"24px 28px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom: showPwForm ? 16 : 0 }}>
                    <div>
                      <div style={{ fontFamily:"var(--syne)", fontSize:15, fontWeight:800 }}>Password</div>
                      {!showPwForm && <div style={{ fontSize:12, color:"var(--muted2)", marginTop:2 }}>Change your account password</div>}
                    </div>
                    <button className="btn btnSm" style={{ border:"1px solid var(--border)" }} onClick={() => { setShowPwForm(s => !s); setPwForm({ current:"", next:"", confirm:"" }); }}>
                      {showPwForm ? "Cancel" : "Change Password"}
                    </button>
                  </div>

                  {showPwForm && (
                    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
                      <div className="formGroup">
                        <label className="formLabel">Current Password</label>
                        <input className="formControl" type="password" value={pwForm.current} onChange={e => setPwForm(f => ({...f, current: e.target.value}))} placeholder="Enter current password" />
                      </div>
                      <div className="formGroup">
                        <label className="formLabel">New Password</label>
                        <input className="formControl" type="password" value={pwForm.next} onChange={e => setPwForm(f => ({...f, next: e.target.value}))} placeholder="Min 6 characters" />
                      </div>
                      <div className="formGroup">
                        <label className="formLabel">Confirm New Password</label>
                        <input className="formControl" type="password" value={pwForm.confirm} onChange={e => setPwForm(f => ({...f, confirm: e.target.value}))} placeholder="Repeat new password" />
                        {pwForm.next && pwForm.confirm && pwForm.next === pwForm.confirm && (
                          <span style={{ fontSize:11, color:"var(--green)", marginTop:4, display:"block" }}>✓ Passwords match</span>
                        )}
                      </div>
                      <div style={{ display:"flex", justifyContent:"flex-end" }}>
                        <button className="btn btnPrimary btnSm" onClick={changePassword} disabled={saving}>
                          {saving ? "Saving…" : "Update Password →"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
