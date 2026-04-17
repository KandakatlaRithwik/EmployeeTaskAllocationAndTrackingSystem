// src/components/TaskCard.jsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";

/* ═══════════════════════════════════════════════════════
   SHARED CONSTANTS  (imported by all pages)
═══════════════════════════════════════════════════════ */
export const STATUS_META = {
  "Todo":        { color:"#6b7280", bg:"rgba(107,114,128,.12)" },
  "In Progress": { color:"#4f6ef7", bg:"rgba(79,110,247,.12)"  },
  "In Review":   { color:"#f59e0b", bg:"rgba(245,158,11,.12)"  },
  "Done":        { color:"#10b981", bg:"rgba(16,185,129,.12)"  },
  "Overdue":     { color:"#ef4444", bg:"rgba(239,68,68,.12)"   },
};

export const PRIORITY_META = {
  "High":   { color:"#ef4444", icon:"▲" },
  "Medium": { color:"#f59e0b", icon:"◆" },
  "Low":    { color:"#10b981", icon:"▼" },
};

export const fmtDate  = d => new Date(d).toLocaleDateString("en-US",{month:"short",day:"numeric"});
export const daysLeft = d => Math.ceil((new Date(d) - Date.now()) / 86_400_000);

/* ── Shared Avatar ───────────────────────────────────── */
export function Avatar({ name="?", color="#4f6ef7", size=32, style:sx={} }) {
  const initials = name.split(" ").map(n=>n[0]).join("").toUpperCase().slice(0,2);
  return (
    <div style={{
      width:size, height:size, borderRadius:"50%", flexShrink:0,
      background:`linear-gradient(135deg,${color}cc,${color}44)`,
      border:`1.5px solid ${color}55`,
      display:"flex", alignItems:"center", justifyContent:"center",
      fontSize:size*.34, fontWeight:700, color, fontFamily:"var(--syne)",
      ...sx,
    }}>{initials}</div>
  );
}

/* ═══════════════════════════════════════════════════════
   TASK CARD
═══════════════════════════════════════════════════════ */
export default function TaskCard({ task, compact=false, onStatusChange, style:sx={} }) {
  const navigate = useNavigate();
  const [hov, setHov] = useState(false);

  const sm = STATUS_META[task.status]   || STATUS_META["Todo"];
  const pm = PRIORITY_META[task.priority] || PRIORITY_META["Low"];
  const dl = daysLeft(task.due);
  const dueMeta = dl < 0
    ? { text:`${Math.abs(dl)}d overdue`, color:"var(--red)" }
    : dl === 0
      ? { text:"Due today",    color:"var(--amber)" }
      : dl <= 2
        ? { text:`${dl}d left`, color:"var(--amber)" }
        : { text:fmtDate(task.due), color:"var(--muted)" };

  return (
    <div
      onClick={() => navigate(`/task/${task._id || task.id}`)}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background:"var(--card)",
        border:`1px solid ${hov ? "var(--border2)" : "var(--border)"}`,
        borderLeft:`3px solid ${pm.color}`,
        borderRadius:13, padding:compact ? "13px 16px" : "18px 20px",
        cursor:"pointer", position:"relative", overflow:"hidden",
        transform: hov ? "translateY(-2px)" : "translateY(0)",
        boxShadow: hov ? "0 10px 32px rgba(0,0,0,.3)" : "none",
        transition:"all .2s", ...sx,
      }}
    >
      {/* Overdue glow */}
      {task.status === "Overdue" && (
        <div style={{
          position:"absolute", top:-20, right:-20, width:80, height:80,
          background:"var(--red)", filter:"blur(40px)", opacity:.07, pointerEvents:"none",
        }} />
      )}

      {/* ── Row 1: Status + Priority ── */}
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:9, flexWrap:"wrap" }}>
        <span className="statusBadge" style={{ color:sm.color, background:sm.bg, borderColor:`${sm.color}33` }}>
          <span className="dot" style={{ background:sm.color }} />
          {task.status}
        </span>
        <span style={{ fontSize:10, fontWeight:700, color:pm.color, display:"flex", alignItems:"center", gap:3 }}>
          <span style={{ fontSize:8 }}>{pm.icon}</span>{task.priority}
        </span>
        {task._id && (
          <span style={{ fontSize:10, color:"var(--muted)", marginLeft:"auto" }}>
            #{String(task._id).slice(-5).toUpperCase()}
          </span>
        )}
      </div>

      {/* ── Row 2: Title + Avatar ── */}
      <div style={{ display:"flex", gap:10, alignItems:"flex-start", marginBottom:8 }}>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:13, fontWeight:700, lineHeight:1.4, marginBottom: compact ? 0 : 4 }}>
            {task.title}
          </div>
          {!compact && task.desc && (
            <div style={{
              fontSize:11, color:"var(--muted2)", lineHeight:1.55,
              display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden",
            }}>{task.desc}</div>
          )}
        </div>
        {task.assigneeName && (
          <Avatar name={task.assigneeName} color={task.assigneeColor||"#4f6ef7"} size={28} />
        )}
      </div>

      {/* ── Tags ── */}
      {task.tags?.length > 0 && (
        <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginBottom:10 }}>
          {task.tags.slice(0,4).map(t=>(
            <span key={t} className="tag">{t}</span>
          ))}
        </div>
      )}

      {/* ── Progress ── */}
      {typeof task.progress === "number" && (
        <div style={{ marginBottom:10 }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
            <span style={{ fontSize:10, color:"var(--muted)" }}>Progress</span>
            <span style={{ fontSize:10, fontWeight:700, color:"var(--text2)" }}>{task.progress}%</span>
          </div>
          <div className="progressTrack">
            <div className="progressFill" style={{
              width:`${task.progress}%`,
              background: task.progress===100 ? "var(--green)" : "linear-gradient(90deg,var(--accent),var(--accent2))",
            }} />
          </div>
        </div>
      )}

      {/* ── Footer ── */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, flexWrap:"wrap" }}>
        <span style={{ fontSize:11, color:dueMeta.color, display:"flex", alignItems:"center", gap:3 }}>
          📅 {dueMeta.text}
        </span>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          {task.comments > 0 && (
            <span style={{ fontSize:11, color:"var(--muted)" }}>💬 {task.comments}</span>
          )}
          {onStatusChange && (
            <button
              onClick={e => { e.stopPropagation(); }}
              style={{
                fontSize:10, fontWeight:600, color:"var(--accent)",
                background:"rgba(79,110,247,.1)", border:"1px solid rgba(79,110,247,.25)",
                padding:"3px 9px", borderRadius:99, transition:"all .15s",
              }}
              onMouseEnter={ev => { ev.stopPropagation(); ev.currentTarget.style.background="var(--accent)"; ev.currentTarget.style.color="#fff"; }}
              onMouseLeave={ev => { ev.currentTarget.style.background="rgba(79,110,247,.1)"; ev.currentTarget.style.color="var(--accent)"; }}
            >Update →</button>
          )}
        </div>
      </div>
    </div>
  );
}
