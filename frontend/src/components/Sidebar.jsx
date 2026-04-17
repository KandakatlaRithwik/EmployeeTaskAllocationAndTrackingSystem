// src/components/Sidebar.jsx
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../App";
import { messagesAPI } from "../services/api";

const ADMIN_NAV = [
  { path: "/admin",       icon: "⬡", label: "Dashboard",   badge: null },
  { path: "/admin#tasks", icon: "◈", label: "All Tasks",   badge: "overdue" },
  { path: "/admin#team",  icon: "◉", label: "Team",        badge: null },
  { path: "/projects",    icon: "▦", label: "Projects",    badge: null },
  { path: "/messages",    icon: "✉", label: "Messages",    badge: "unread" },
  { path: "/create-task", icon: "＋", label: "Create Task", badge: null },
];

const EMP_NAV = [
  { path: "/employee",            icon: "⬡", label: "Dashboard",  badge: null },
  { path: "/employee#tasks",      icon: "◈", label: "My Tasks",   badge: "overdue" },
  { path: "/employee#inprogress", icon: "◎", label: "In Progress",badge: null },
  { path: "/projects",            icon: "▦", label: "Projects",   badge: null },
  { path: "/messages",            icon: "✉", label: "Messages",   badge: "unread" },
];

export default function Sidebar({ collapsed, onToggle, overdueCount = 0 }) {
  const { user }  = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();
  const [hovered, setHovered] = useState(null);
  const [unread,  setUnread]  = useState(0);

  const nav = (user?.role === "admin" || user?.role === "manager") ? ADMIN_NAV : EMP_NAV;
  const W   = collapsed ? 68 : 240;

  // Poll unread message count every 30 s
  useEffect(() => {
    let alive = true;
    const fetch = async () => {
      try { const { count } = await messagesAPI.unreadCount(); if (alive) setUnread(count); }
      catch (_) {}
    };
    fetch();
    const t = setInterval(fetch, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const isActive = path => {
    if (path.includes("#")) return location.pathname + location.hash === path;
    return location.pathname === path && (!location.hash || location.hash === "#overview" || location.hash === "#dashboard");
  };

  const go = path => navigate(path);

  return (
    <aside style={{
      position:"fixed", top:0, left:0, bottom:0,
      width:W, zIndex:200,
      background:"var(--surface)", borderRight:"1px solid var(--border)",
      display:"flex", flexDirection:"column",
      transition:"width .3s cubic-bezier(.4,0,.2,1)", overflow:"hidden",
    }}>

      {/* Logo */}
      <div style={{ minHeight:68, padding:collapsed?"0":"0 18px", borderBottom:"1px solid var(--border)", display:"flex", alignItems:"center", justifyContent:collapsed?"center":"space-between", gap:10 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:34, height:34, borderRadius:9, flexShrink:0, background:"linear-gradient(135deg,var(--accent),var(--accent2))", display:"flex", alignItems:"center", justifyContent:"center", fontSize:14, fontWeight:900, color:"#fff", fontFamily:"var(--syne)", boxShadow:"0 4px 14px rgba(79,110,247,.35)" }}>TF</div>
          {!collapsed && (
            <div>
              <div style={{ fontFamily:"var(--syne)", fontSize:15, fontWeight:800, lineHeight:1.1 }}>TaskFlow</div>
              <div style={{ fontSize:10, color:"var(--muted)", letterSpacing:".06em", textTransform:"uppercase" }}>
                {user?.role === "admin" ? "Admin Panel" : user?.role === "manager" ? "Manager Panel" : "Employee"}
              </div>
            </div>
          )}
        </div>
        {!collapsed && <button className="btnIcon" onClick={onToggle} title="Collapse">◂</button>}
      </div>

      {collapsed && (
        <div style={{ display:"flex", justifyContent:"center", padding:"8px 0" }}>
          <button className="btnIcon" onClick={onToggle} title="Expand">▸</button>
        </div>
      )}

      {/* Nav */}
      <nav style={{ flex:1, padding:"10px 8px", display:"flex", flexDirection:"column", gap:2, overflowY:"auto", overflowX:"hidden" }}>
        {!collapsed && <div style={{ fontSize:10, fontWeight:700, color:"var(--muted)", letterSpacing:".1em", textTransform:"uppercase", padding:"4px 12px 10px" }}>Menu</div>}

        {nav.map(({ path, icon, label, badge }) => {
          const active = isActive(path);
          const hover  = hovered === path;
          const showBadge = badge === "overdue" ? overdueCount : badge === "unread" ? unread : 0;
          return (
            <button key={path} onClick={() => go(path)}
              onMouseEnter={() => setHovered(path)} onMouseLeave={() => setHovered(null)}
              title={collapsed ? label : undefined}
              style={{
                display:"flex", alignItems:"center", gap:collapsed?0:11,
                padding:collapsed?"11px 0":"10px 13px", justifyContent:collapsed?"center":"flex-start",
                borderRadius:10, width:"100%",
                border:`1px solid ${active?"rgba(79,110,247,.28)":"transparent"}`,
                background:active?"linear-gradient(135deg,rgba(79,110,247,.18),rgba(124,58,237,.09))":hover?"var(--border)":"transparent",
                color:active?"var(--accent)":hover?"var(--text)":"var(--muted2)",
                transition:"all .15s", position:"relative", overflow:"hidden",
              }}>
              {active && <span style={{ position:"absolute", left:0, top:"18%", bottom:"18%", width:2.5, background:"var(--accent)", borderRadius:99 }} />}
              <span style={{ fontSize:17, flexShrink:0, lineHeight:1 }}>{icon}</span>
              {!collapsed && (
                <>
                  <span style={{ fontSize:13, fontWeight:active?700:500, flex:1, textAlign:"left" }}>{label}</span>
                  {showBadge > 0 && (
                    <span style={{ fontSize:10, fontWeight:800, background: badge==="unread"?"var(--accent)":"var(--red)", color:"#fff", borderRadius:99, padding:"1px 7px", minWidth:18, textAlign:"center" }}>{showBadge}</span>
                  )}
                </>
              )}
              {collapsed && showBadge > 0 && (
                <div style={{ position:"absolute", top:7, right:7, width:7, height:7, borderRadius:"50%", background: badge==="unread"?"var(--accent)":"var(--red)", border:"1.5px solid var(--surface)" }} />
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

