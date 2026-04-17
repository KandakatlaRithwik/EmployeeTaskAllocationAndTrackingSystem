// src/components/Navbar.jsx
import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth, useTheme } from "../App";
import ThemeToggle from "./ThemeToggle";

const CRUMBS = {
  "/admin":       ["Dashboard"],
  "/create-task": ["Dashboard", "Create Task"],
  "/employee":    ["My Dashboard"],
  "/projects":    ["Projects"],
  "/messages":    ["Messages"],
  "/profile":     ["Profile"],
};

export default function Navbar({ onToggleSidebar, notifications = [] }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate         = useNavigate();
  const location         = useLocation();

  const [search,      setSearch]      = useState("");
  const [searchFocus, setFocus]       = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen,   setNotifOpen]   = useState(false);
  const [readNotifications, setReadNotifications] = useState([]);

  const profileRef = useRef(null);
  const notifRef   = useRef(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const crumbs  = CRUMBS[location.pathname] || ["Page"];
  const dateStr = new Date().toLocaleDateString("en-IN", { weekday:"short", month:"short", day:"numeric" });
  const initials = user?.name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0,2) || "AU";
  const avatar   = user?.avatar || null;
  const unreadCount = notifications.filter(n => n.unread && !readNotifications.includes(n.id)).length;

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate("/");
  };

  return (
    <header style={{
      height: "var(--nav-h)", padding: "0 28px",
      background: "var(--surface)", borderBottom: "1px solid var(--border)",
      display: "flex", alignItems: "center", justifyContent: "space-between",
      gap: 16, position: "sticky", top: 0, zIndex: 100, flexShrink: 0,
    }}>

      {/* ── Left: toggle + breadcrumbs ── */}
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
        <button className="btnIcon" onClick={onToggleSidebar} title="Toggle sidebar">☰</button>
        <div style={{ display:"flex", alignItems:"center", gap:7 }}>
          {crumbs.map((c, i) => (
            <span key={i} style={{ display:"flex", alignItems:"center", gap:7 }}>
              {i > 0 && <span style={{ color:"var(--border2)", fontSize:13 }}>›</span>}
              <span style={{
                fontSize: 13,
                color:    i === crumbs.length - 1 ? "var(--text)" : "var(--muted)",
                fontWeight: i === crumbs.length - 1 ? 700 : 400,
              }}>{c}</span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Center: search ── */}
      <div style={{ flex:1, maxWidth:380, position:"relative" }}>
        <span style={{
          position:"absolute", left:12, top:"50%", transform:"translateY(-50%)",
          fontSize:14, color:"var(--muted)", pointerEvents:"none",
        }}>🔍</span>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 200)}
          placeholder="Search tasks, employees…"
          className="formControl"
          style={{
            paddingLeft: 36,
            background: searchFocus ? "var(--card)" : "var(--bg)",
            border: `1px solid ${searchFocus ? "var(--accent)" : "var(--border)"}`,
            borderRadius: 10, height: 36, fontSize: 12,
            boxShadow: searchFocus ? "0 0 0 3px rgba(79,110,247,.12)" : "none",
          }}
        />
        {searchFocus && search && (
          <div style={{
            position:"absolute", top:"calc(100% + 8px)", left:0, right:0,
            background:"var(--card)", border:"1px solid var(--border)",
            borderRadius:10, padding:"8px 14px", boxShadow:"var(--shadow)", zIndex:200,
          }}>
            <div style={{ fontSize:12, color:"var(--muted2)" }}>
              Results for <strong style={{ color:"var(--text)" }}>"{search}"</strong>…
            </div>
          </div>
        )}
      </div>

      {/* ── Right: actions ── */}
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>


        <ThemeToggle />

        {/* Date chip */}
        <div style={{
          fontSize:11, color:"var(--muted2)", background:"var(--bg)",
          border:"1px solid var(--border)", padding:"5px 11px", borderRadius:99,
          display:"flex", alignItems:"center", gap:5, whiteSpace:"nowrap",
        }}>
          <span style={{ animation:"blink 1.8s infinite", color:"var(--green)", fontSize:7 }}>●</span>
          {dateStr}
        </div>

        <div ref={notifRef} style={{ position:"relative" }}>
          <button className="btnIcon" title="Notifications" style={{ position:"relative" }} onClick={() => setNotifOpen(o => !o)}>
            🔔
            {unreadCount > 0 && (
              <span style={{
                position:"absolute", top:6, right:6, minWidth:16, height:16,
                borderRadius:99, background:"var(--red)", color:"#fff",
                display:"flex", alignItems:"center", justifyContent:"center",
                fontSize:10, fontWeight:700, padding:"0 5px"
              }}>{unreadCount}</span>
            )}
          </button>
          {notifOpen && (
            <div className="notifPanel">
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 16px", borderBottom:"1px solid var(--border)", fontWeight:700, color:"var(--text)" }}>
                <span>Notifications</span>
                {unreadCount > 0 && (
                  <button onClick={() => setReadNotifications(notifications.map(n => n.id))}
                    style={{ fontSize:11, color:"var(--muted)", background:"transparent", border:"none", cursor:"pointer" }}>
                    Mark all read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div style={{ padding:16, fontSize:13, color:"var(--muted2)" }}>No new notifications.</div>
              ) : (
                notifications.map((note) => {
                  const isUnread = note.unread && !readNotifications.includes(note.id);
                  return (
                    <div key={note.id} className={`notifItem${isUnread ? " unread" : ""}`}>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:13, fontWeight:700, marginBottom:4 }}>{note.title}</div>
                        <div style={{ fontSize:12, color:"var(--muted2)", lineHeight:1.5 }}>{note.message}</div>
                        {note.time && <div style={{ fontSize:11, color:"var(--muted)", marginTop:8 }}>{note.time}</div>}
                      </div>
                      {isUnread && (
                        <button onClick={() => setReadNotifications(prev => [...prev, note.id])}
                          style={{
                            marginLeft:12, fontSize:11, color:"var(--accent)", background:"transparent",
                            border:"none", cursor:"pointer", alignSelf:"flex-start"
                          }}>
                          Mark as read
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* ── Profile avatar dropdown ── */}
        <div ref={profileRef} style={{ position:"relative" }}>
          <button
            onClick={() => setProfileOpen(o => !o)}
            title={user?.name}
            style={{
              width:34, height:34, borderRadius:"50%", flexShrink:0,
              background:"linear-gradient(135deg,var(--accent),var(--accent2))",
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:12, fontWeight:800, color:"#fff", fontFamily:"var(--syne)",
              cursor:"pointer", border: profileOpen ? "2px solid var(--accent)" : "2px solid transparent",
              transition:"border-color .15s", padding:0, overflow:"hidden",
            }}>
            {avatar
              ? <img src={avatar} alt="avatar" style={{ width:"100%", height:"100%", objectFit:"cover", borderRadius:"50%" }} />
              : initials
            }
          </button>

          {profileOpen && (
            <div className="scaleIn" style={{
              position:"absolute", top:"calc(100% + 10px)", right:0,
              width:220, background:"var(--surface)", border:"1px solid var(--border)",
              borderRadius:12, boxShadow:"0 8px 32px rgba(0,0,0,.35)", zIndex:300,
              overflow:"hidden",
            }}>
              {/* User info header */}
              <div style={{
                padding:"14px 16px", borderBottom:"1px solid var(--border)",
                background:"linear-gradient(135deg,rgba(79,110,247,.08),rgba(124,58,237,.04))",
              }}>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <div style={{
                    width:38, height:38, borderRadius:"50%", flexShrink:0, overflow:"hidden",
                    background:"linear-gradient(135deg,var(--accent),var(--accent2))",
                    display:"flex", alignItems:"center", justifyContent:"center",
                    fontSize:13, fontWeight:800, color:"#fff", fontFamily:"var(--syne)",
                  }}>
                    {avatar
                      ? <img src={avatar} alt="avatar" style={{ width:"100%", height:"100%", objectFit:"cover" }} />
                      : initials
                    }
                  </div>
                  <div style={{ minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:700, color:"var(--text)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{user?.name}</div>
                    <div style={{ fontSize:11, color:"var(--muted2)", textTransform:"capitalize" }}>{user?.role}</div>
                  </div>
                </div>
              </div>

              {/* Menu items */}
              <div style={{ padding:"6px 0" }}>
                {[
                  { icon:"👤", label:"View Profile", action: () => { setProfileOpen(false); navigate("/profile"); } },
                  { icon:"✏️", label:"Edit Profile",  action: () => { setProfileOpen(false); navigate("/profile?edit=1"); } },
                ].map(({ icon, label, action }) => (
                  <button key={label} onClick={action}
                    style={{
                      display:"flex", alignItems:"center", gap:10, width:"100%",
                      padding:"10px 16px", fontSize:13, fontWeight:500,
                      color:"var(--text2)", background:"transparent", border:"none", cursor:"pointer",
                      transition:"background .15s",
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "var(--bg)"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                    <span style={{ fontSize:15 }}>{icon}</span>
                    {label}
                  </button>
                ))}

                <div style={{ height:1, background:"var(--border)", margin:"4px 12px" }} />

                <button onClick={handleLogout}
                  style={{
                    display:"flex", alignItems:"center", gap:10, width:"100%",
                    padding:"10px 16px", fontSize:13, fontWeight:600,
                    color:"var(--red)", background:"transparent", border:"none", cursor:"pointer",
                    transition:"background .15s",
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = "rgba(239,68,68,.08)"}
                  onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                  <span style={{ fontSize:15 }}>⎋</span>
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
