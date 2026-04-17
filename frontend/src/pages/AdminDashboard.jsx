// src/pages/AdminDashboard.jsx
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import TaskCard, { STATUS_META, PRIORITY_META, Avatar, daysLeft, fmtDate } from "../components/TaskCard";
import "../styles/dashboard.css";
import { tasksAPI, usersAPI } from "../services/api";
import { useAuth, useToast } from "../App";

function StatCard({ label, value, sub, icon, accent, delay = 0 }) {
  return (
    <div className="statCard fadeUp" style={{ animationDelay: `${delay}ms`, borderColor: `${accent}22` }}
      onMouseEnter={e => e.currentTarget.style.borderColor = accent + "44"}
      onMouseLeave={e => e.currentTarget.style.borderColor = accent + "22"}
    >
      <div className="glowBlob" style={{ background: accent }} />
      <div className="statIcon" style={{ background: `${accent}15`, border: `1px solid ${accent}25` }}>{icon}</div>
      <div className="statLabel">{label}</div>
      <div className="statValue" style={{ color: accent }}>{value}</div>
      <div className="statSub">{sub}</div>
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const hash = location.hash.replace("#", "") || "overview";
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("grid");
  const { user: currentUser } = useAuth();
  const { addToast } = useToast();

  useEffect(() => {
    async function fetchData() {
      try {
        const [fetchedTasks, fetchedUsers] = await Promise.all([
          tasksAPI.getAll(),
          usersAPI.getAll()
        ]);
        setTasks(fetchedTasks);

        const emps = fetchedUsers.filter(u => u.role === "employee");
        const COLORS = ["#4f6ef7", "#7c3aed", "#10b981", "#f59e0b", "#06b6d4", "#ef4444", "#ec4899"];
        setEmployees(emps.map((e, i) => ({ ...e, color: COLORS[i % COLORS.length] })));

        if (currentUser) {
          const storageKey = `admin_task_done_notifications_${currentUser._id}`;
          const seenIds = JSON.parse(localStorage.getItem(storageKey) || "[]");
          const completedTasks = fetchedTasks.filter(t => t.status === "Done" && !seenIds.includes(t._id));

          if (completedTasks.length > 0) {
            const notifItems = completedTasks.map(t => ({
              id: t._id,
              title: "Task Completed",
              message: `"${t.title}" completed by ${t.assigneeName || emps.find(e => e._id === t.assigneeId)?.name || "Employee"}`,
              time: new Date(t.updatedAt || t.createdAt).toLocaleDateString(),
              unread: true,
            }));

            setNotifications(notifItems);
            addToast(
              "Task Completed",
              `${completedTasks.length} completed task${completedTasks.length > 1 ? "s" : ""} ready for review.`,
              "info"
            );
            localStorage.setItem(storageKey, JSON.stringify([...seenIds, ...completedTasks.map(t => t._id)]));
          }
        }
      } catch (err) {
        console.error("Failed to fetch dashboard data:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [currentUser, addToast]);

  const total = tasks.length;
  const done = tasks.filter(t => t.status === "Done").length;
  const inprog = tasks.filter(t => t.status === "In Progress").length;
  const overdue = tasks.filter(t => t.status === "Overdue").length;
  // ✅ FIX: guard against division by zero
  const avgProg = total > 0 ? Math.round(tasks.reduce((s, t) => s + (Number(t.progress) || 0), 0) / total) : 0;

  const byStatus = ["Todo", "In Progress", "In Review", "Done", "Overdue"].map(s => ({
    label: s, count: tasks.filter(t => t.status === s).length, color: STATUS_META[s]?.color,
  }));
  const maxCnt = Math.max(...byStatus.map(b => b.count), 1);

  const emp = id => employees.find(e => e.employeeId === id || e._id === id);

  const recentActivity = [...tasks]
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    .slice(0, 5)
    .map(t => ({
      text: <>{emp(t.assigneeId)?.name || 'User'} updated <strong>"{t.title}"</strong> to {t.status}</>,
      time: new Date(t.updatedAt || t.createdAt).toLocaleDateString(),
      dot: STATUS_META[t.status]?.color || "var(--accent)"
    }));

  const filtered = tasks
    .filter(t => filter === "All" || t.status === filter)
    .filter(t => t.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} overdueCount={overdue} />

      <main className={`mainContent${collapsed ? " collapsed" : ""}`}>
        <Navbar onToggleSidebar={() => setCollapsed(c => !c)} notifications={notifications} />

        <div className="pageBody">

          <div className="pageHeader fadeUp" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div className="pageEyebrow">{currentUser?.role === "admin" ? "Admin" : "Manager"}</div>
              <h1 className="pageTitle">Command <span className="grad">Center</span></h1>
            </div>
            <button onClick={() => navigate("/create-task")} className="btn btnPrimary" style={{ animation: "pulseglow 2.5s infinite" }}>
              <span style={{ fontSize: 18, lineHeight: 1 }}>+</span> Create Task
            </button>
          </div>

          {hash === "overview" && (
            <div className="statsGrid">
              <StatCard label="Total Tasks" value={total} sub={`${tasks.filter(t => t.priority === "High").length} high priority`} icon="◈" accent="var(--accent)" delay={0} />
              <StatCard label="Completed" value={done} sub={`${total > 0 ? Math.round(done / total * 100) : 0}% completion rate`} icon="✓" accent="var(--green)" delay={60} />
              <StatCard label="In Progress" value={inprog} sub="Active right now" icon="▶" accent="var(--accent2)" delay={120} />
              <StatCard label="Overdue" value={overdue} sub="Needs attention" icon="⚠" accent="var(--red)" delay={180} />
              <StatCard label="Avg Progress" value={`${avgProg}%`} sub="Across all tasks" icon="◎" accent="var(--cyan)" delay={240} />
            </div>
          )}

          {hash === "charts" && (
            <div className="dashGrid">
              <div className="chartCard fadeUp" style={{ animationDelay: "300ms" }}>
                <h3>Task Distribution</h3>
                {byStatus.map(({ label, count, color }) => (
                  <div key={label} className="barRow">
                    <span className="barLabel">{label}</span>
                    <div className="barTrack">
                      <div className="barFill" style={{ width: `${(count / maxCnt) * 100}%`, background: color }} />
                    </div>
                    <span className="barCount" style={{ color }}>{count}</span>
                  </div>
                ))}
              </div>

              <div className="chartCard fadeUp" style={{ animationDelay: "360ms" }}>
                <h3>Recent Activity</h3>
                {recentActivity.length > 0 ? recentActivity.map((a, i) => (
                  <div key={i} className="actItem">
                    <div className="actDot" style={{ background: a.dot }} />
                    <div>
                      <div className="actText">{a.text}</div>
                      <div className="actTime">{a.time}</div>
                    </div>
                  </div>
                )) : (
                  <div style={{ fontSize: 13, color: "var(--muted2)", textAlign: "center", padding: "30px 0" }}>No recent activity.</div>
                )}
              </div>

              <div className="chartCard fadeUp" style={{ animationDelay: "420ms" }}>
                <h3>Priority Breakdown</h3>
                <div className="priorityRingWrap">
                  {["High", "Medium", "Low"].map(p => {
                    const cnt = tasks.filter(t => t.priority === p).length;
                    const deg = total > 0 ? Math.round((cnt / total) * 360) : 0;
                    const color = PRIORITY_META[p].color;
                    return (
                      <div key={p} className="priorityRing">
                        <div className="ringCircle" style={{ background: `conic-gradient(${color} ${deg}deg,var(--border) 0deg)` }}>
                          <div className="ringInner" style={{ color }}>{cnt}</div>
                        </div>
                        <div className="ringLabel">{p}</div>
                      </div>
                    );
                  })}
                </div>
                {["High", "Medium", "Low"].map(p => {
                  const cnt = tasks.filter(t => t.priority === p).length;
                  return (
                    <div key={p} className="barRow">
                      <span className="barLabel">{p}</span>
                      <div className="barTrack">
                        <div className="barFill" style={{ width: total > 0 ? `${(cnt / total) * 100}%` : 0, background: PRIORITY_META[p].color }} />
                      </div>
                      <span className="barCount">{cnt}</span>
                    </div>
                  );
                })}
              </div>

              <div className="chartCard fadeUp" style={{ animationDelay: "480ms" }}>
                <h3>Team Workload</h3>
                {employees.map(e => {
                  const assigned = tasks.filter(t => t.assigneeId === e._id || t.assigneeId === e.employeeId);
                  const doneC = assigned.filter(t => t.status === "Done").length;
                  const pct = assigned.length ? Math.round(doneC / assigned.length * 100) : 0;
                  return (
                    <div key={e._id} className="teamRow">
                      <Avatar name={e.name} color={e.color} size={32} />
                      <div className="teamInfo">
                        <div className="teamName">{e.name}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
                          <div className="progressTrack" style={{ flex: 1 }}>
                            <div className="progressFill" style={{ width: `${pct}%`, background: e.color }} />
                          </div>
                          <span style={{ fontSize: 10, color: "var(--muted2)", width: 36 }}>{doneC}/{assigned.length}</span>
                        </div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: e.color }}>{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {hash === "tasks" && (
            <div className="fadeUp">
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 20 }}>
                <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
                  <span style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", fontSize: 13 }}>🔍</span>
                  <input className="formControl" placeholder="Search tasks…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 34 }} />
                </div>
                <div style={{ display: "flex", gap: 4 }}>
                  {["All", "Todo", "In Progress", "In Review", "Done", "Overdue"].map(s => (
                    <button key={s} onClick={() => setFilter(s)} style={{
                      fontSize: 11, fontWeight: 600, padding: "6px 13px", borderRadius: 99, cursor: "pointer",
                      border: `1px solid ${filter === s ? "var(--accent)" : "var(--border)"}`,
                      background: filter === s ? "var(--accent)" : "transparent",
                      color: filter === s ? "#fff" : "var(--muted2)", transition: "all .15s",
                    }}>
                      {s}{s !== "All" && <span style={{ opacity: .7, marginLeft: 3 }}>{tasks.filter(t => t.status === s).length}</span>}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 9, overflow: "hidden" }}>
                  {[["grid", "⊞"], ["list", "☰"]].map(([v, ic]) => (
                    <button key={v} onClick={() => setViewMode(v)} style={{ padding: "7px 13px", fontSize: 16, background: viewMode === v ? "var(--accent)" : "transparent", color: viewMode === v ? "#fff" : "var(--muted)", border: "none", cursor: "pointer", transition: "all .15s" }}>{ic}</button>
                  ))}
                </div>
              </div>

              {filtered.length === 0
                ? <div style={{ textAlign: "center", padding: "60px 0", color: "var(--muted)" }}>
                  <div style={{ fontSize: 36, marginBottom: 10 }}>◌</div>
                  <div style={{ fontSize: 14 }}>No tasks match your filters</div>
                </div>
                : viewMode === "grid"
                  ? (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: 16 }}>
                      {filtered.map((t, i) => (
                        <div key={t._id} className="fadeUp" style={{ animationDelay: `${i * 35}ms` }}>
                          <TaskCard task={{ ...t, assigneeName: emp(t.assigneeId)?.name, assigneeColor: emp(t.assigneeId)?.color }} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {filtered.map((t, i) => {
                        const dl = daysLeft(t.due);
                        const e = emp(t.assigneeId);
                        return (
                          <div key={t._id} className="taskListItem fadeUp" style={{ animationDelay: `${i * 25}ms`, borderLeft: `3px solid ${PRIORITY_META[t.priority]?.color}` }}>
                            <div style={{ flex: 2, minWidth: 180 }}>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text)", marginBottom: 4 }}>{t.title}</div>
                              <div style={{ display: "flex", gap: 5 }}>
                                {t.tags.slice(0, 3).map(tg => <span key={tg} className="tag">{tg}</span>)}
                              </div>
                            </div>
                            <span className="statusBadge" style={{ color: STATUS_META[t.status]?.color, background: STATUS_META[t.status]?.bg, borderColor: `${STATUS_META[t.status]?.color}33` }}>
                              <span className="dot" style={{ background: STATUS_META[t.status]?.color }} />{t.status}
                            </span>
                            <span style={{ fontSize: 11, color: dl < 0 ? "var(--red)" : dl <= 2 ? "var(--amber)" : "var(--muted2)", minWidth: 80 }}>
                              📅 {fmtDate(t.due)}
                            </span>
                            {e && <Avatar name={e.name} color={e.color} size={28} />}
                            <div style={{ minWidth: 100, flex: 1 }}>
                              <div className="progressTrack"><div className="progressFill" style={{ width: `${t.progress}%`, background: "linear-gradient(90deg,var(--accent),var(--accent2))" }} /></div>
                              <span style={{ fontSize: 10, color: "var(--muted)" }}>{t.progress}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
              }
            </div>
          )}

          {hash === "team" && (
            <div className="fadeUp">
              <h2 style={{ fontFamily: "var(--syne)", fontSize: 18, fontWeight: 800, marginBottom: 20 }}>Team Members</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: 20 }}>
                {employees.map((e, i) => {
                  const assigned = tasks.filter(t => t.assigneeId === e._id || t.assigneeId === e.employeeId);
                  const doneC = assigned.filter(t => t.status === "Done").length;
                  const comp = assigned.length ? Math.round(doneC / assigned.length * 100) : 0;
                  return (
                    <div key={e._id} className="empCard fadeUp" style={{ animationDelay: `${i * 55}ms`, borderColor: `${e.color}22` }}
                      onMouseEnter={ev => ev.currentTarget.style.borderColor = e.color + "44"}
                      onMouseLeave={ev => ev.currentTarget.style.borderColor = e.color + "22"}
                    >
                      <div className="empCardGlow" style={{ background: e.color }} />
                      <Avatar name={e.name} color={e.color} size={52} style={{ margin: "0 auto 14px" }} />
                      <div style={{ fontFamily: "var(--syne)", fontSize: 16, fontWeight: 700, marginBottom: 3 }}>{e.name}</div>
                      <div style={{ fontSize: 12, color: "var(--muted2)", marginBottom: 18 }}>{e.role}</div>
                      <div className="empStats">
                        <div><div className="empStatVal" style={{ color: e.color }}>{assigned.length}</div><div className="empStatLbl">Tasks</div></div>
                        <div><div className="empStatVal" style={{ color: "var(--green)" }}>{doneC}</div><div className="empStatLbl">Done</div></div>
                        <div><div className="empStatVal" style={{ color: "var(--amber)" }}>{comp}%</div><div className="empStatLbl">Rate</div></div>
                      </div>
                      <div className="progressTrack">
                        <div className="progressFill" style={{ width: `${comp}%`, background: e.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}