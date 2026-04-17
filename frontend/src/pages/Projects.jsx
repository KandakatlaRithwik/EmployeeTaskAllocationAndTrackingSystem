// src/pages/Projects.jsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar  from "../components/Navbar";
import { useAuth, useToast } from "../App";
import { projectsAPI, usersAPI } from "../services/api";
import "../styles/dashboard.css";

const STATUS_COLOR = {
  "Active":    { bg:"rgba(16,185,129,.12)",  color:"#10b981" },
  "On Hold":   { bg:"rgba(245,158,11,.12)",  color:"#f59e0b" },
  "Completed": { bg:"rgba(79,110,247,.12)",  color:"#4f6ef7" },
};

const PALETTE = ["#4f6ef7","#7c3aed","#10b981","#f59e0b","#06b6d4","#ef4444","#ec4899","#8b5cf6"];

export default function Projects() {
  const { user }     = useAuth();
  const { addToast } = useToast();
  const navigate     = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  const isManager = user?.role === "admin" || user?.role === "manager";

  const [projects,  setProjects]  = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving,    setSaving]    = useState(false);

  const [form, setForm] = useState({
    name:"", description:"", memberEmployeeIds:[], color: PALETTE[0],
  });

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const data = await projectsAPI.getAll();
      setProjects(data);
      if (isManager) {
        try { const emps = await usersAPI.getAll(); setEmployees(Array.isArray(emps) ? emps : []); }
        catch (_) {}
      }
    } catch (err) { addToast("Error", err.message, "error"); }
    finally { setLoading(false); }
  }

  const toggleMember = id => {
    setForm(f => ({
      ...f,
      memberEmployeeIds: f.memberEmployeeIds.includes(id)
        ? f.memberEmployeeIds.filter(x => x !== id)
        : [...f.memberEmployeeIds, id],
    }));
  };

  const createProject = async () => {
    if (!form.name.trim()) { addToast("Name required","","error"); return; }
    setSaving(true);
    try {
      const p = await projectsAPI.create(form);
      setProjects(prev => [p, ...prev]);
      setShowModal(false);
      setForm({ name:"", description:"", memberEmployeeIds:[], color: PALETTE[0] });
      addToast("Project created!", form.name, "success");
    } catch (err) { addToast("Error", err.message, "error"); }
    finally { setSaving(false); }
  };

  const deleteProject = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm("Delete this project and all its tasks? This cannot be undone.")) return;
    try {
      await projectsAPI.delete(id);
      setProjects(prev => prev.filter(p => p._id !== id));
      addToast("Project deleted","","success");
    } catch (err) { addToast("Error", err.message, "error"); }
  };

  return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <main className={`mainContent${collapsed?" collapsed":""}`}>
        <Navbar onToggleSidebar={() => setCollapsed(c => !c)} />
        <div className="pageBody">

          {/* Header */}
          <div className="pageHeader fadeUp" style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:16 }}>
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:"var(--accent)", textTransform:"uppercase", letterSpacing:".1em", marginBottom:4 }}>
                {isManager ? "Manager" : "Employee"}
              </div>
              <h1 style={{ fontFamily:"var(--syne)", fontSize:26, fontWeight:800 }}>Projects</h1>
              <p style={{ fontSize:13, color:"var(--muted2)", marginTop:4 }}>
                {isManager ? "Manage your projects and assign tasks to your team." : "Projects you're contributing to."}
              </p>
            </div>
            {isManager && (
              <button className="btn btnPrimary" onClick={() => setShowModal(true)}>
                + New Project
              </button>
            )}
          </div>

          {/* Project Grid */}
          {loading ? (
            <div style={{ textAlign:"center", padding:"60px 0", color:"var(--muted)" }}>Loading projects…</div>
          ) : projects.length === 0 ? (
            <div style={{ textAlign:"center", padding:"80px 0" }}>
              <div style={{ fontSize:48, marginBottom:16 }}>▦</div>
              <div style={{ fontFamily:"var(--syne)", fontSize:18, fontWeight:700, marginBottom:8 }}>No projects yet</div>
              <div style={{ fontSize:13, color:"var(--muted2)", marginBottom:24 }}>
                {isManager ? "Create your first project to start assigning tasks." : "You haven't been added to any projects yet."}
              </div>
              {isManager && <button className="btn btnPrimary" onClick={() => setShowModal(true)}>+ Create Project</button>}
            </div>
          ) : (
            <div className="fadeUp" style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))", gap:18 }}>
              {projects.map((p, i) => {
                const sc = STATUS_COLOR[p.status] || STATUS_COLOR["Active"];
                const col = p.color || PALETTE[i % PALETTE.length];
                return (
                  <div key={p._id} onClick={() => navigate(`/projects/${p._id}`)}
                    style={{ background:"var(--card)", border:"1px solid var(--border)", borderTop:`3px solid ${col}`, borderRadius:14, padding:22, cursor:"pointer", transition:"all .2s", position:"relative" }}
                    onMouseEnter={e => { e.currentTarget.style.transform="translateY(-3px)"; e.currentTarget.style.boxShadow="0 12px 36px rgba(0,0,0,.3)"; e.currentTarget.style.borderColor="var(--border2)"; }}
                    onMouseLeave={e => { e.currentTarget.style.transform=""; e.currentTarget.style.boxShadow=""; e.currentTarget.style.borderColor="var(--border)"; }}>

                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:14 }}>
                      <div style={{ width:40, height:40, borderRadius:10, background:`${col}22`, border:`1px solid ${col}44`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18 }}>▦</div>
                      <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                        <span style={{ fontSize:10, fontWeight:700, padding:"2px 9px", borderRadius:99, background:sc.bg, color:sc.color }}>{p.status}</span>
                        {isManager && (
                          <button onClick={e => deleteProject(p._id, e)}
                            style={{ fontSize:12, color:"var(--muted)", background:"none", border:"none", cursor:"pointer", padding:"2px 6px", borderRadius:6 }}
                            onMouseEnter={e => { e.currentTarget.style.color="var(--red)"; e.currentTarget.style.background="rgba(239,68,68,.1)"; }}
                            onMouseLeave={e => { e.currentTarget.style.color="var(--muted)"; e.currentTarget.style.background="none"; }}>🗑</button>
                        )}
                      </div>
                    </div>

                    <div style={{ fontFamily:"var(--syne)", fontSize:15, fontWeight:800, marginBottom:6, lineHeight:1.3 }}>{p.name}</div>
                    {p.description && <div style={{ fontSize:12, color:"var(--muted2)", lineHeight:1.6, marginBottom:14, display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" }}>{p.description}</div>}

                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:14, paddingTop:14, borderTop:"1px solid var(--border)" }}>
                      <span style={{ fontSize:12, color:"var(--muted2)" }}>
                        <span style={{ fontWeight:700, color:"var(--text)" }}>{p.taskCount ?? 0}</span> tasks
                      </span>
                      <span style={{ fontSize:12, color:"var(--muted2)" }}>
                        <span style={{ fontWeight:700, color:"var(--text)" }}>{p.memberIds?.length ?? 0}</span> members
                      </span>
                      <span style={{ fontSize:11, color:"var(--muted)" }}>{new Date(p.createdAt).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Create Project Modal */}
      {showModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.65)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000, padding:24 }}
          onClick={e => { if(e.target===e.currentTarget) setShowModal(false); }}>
          <div className="scaleIn" style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:18, padding:"32px 30px", width:"100%", maxWidth:520 }}>
            <div style={{ fontFamily:"var(--syne)", fontSize:18, fontWeight:800, marginBottom:22 }}>Create New Project</div>

            <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:6 }}>Project Name *</label>
                <input className="formControl" placeholder="e.g. Website Redesign" value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))} />
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:6 }}>Description</label>
                <textarea className="formControl" rows={3} placeholder="What is this project about?" value={form.description} onChange={e => setForm(f=>({...f,description:e.target.value}))} />
              </div>

              {/* Color picker */}
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:8 }}>Project Color</label>
                <div style={{ display:"flex", gap:8 }}>
                  {PALETTE.map(c => (
                    <button key={c} onClick={() => setForm(f=>({...f,color:c}))}
                      style={{ width:24, height:24, borderRadius:"50%", background:c, border:form.color===c?"3px solid #fff":"2px solid transparent", transition:"all .15s", cursor:"pointer" }} />
                  ))}
                </div>
              </div>

              {/* Member selector */}
              {employees.length > 0 && (
                <div>
                  <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:8 }}>Add Members</label>
                  <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:180, overflowY:"auto" }}>
                    {employees.map(emp => {
                      const selected = form.memberEmployeeIds.includes(emp.employeeId || emp._id);
                      return (
                        <label key={emp._id} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 12px", borderRadius:8, background:selected?"rgba(79,110,247,.08)":"transparent", border:`1px solid ${selected?"rgba(79,110,247,.3)":"var(--border)"}`, cursor:"pointer", transition:"all .15s" }}>
                          <input type="checkbox" checked={selected} onChange={() => toggleMember(emp.employeeId || emp._id)} style={{ accentColor:"var(--accent)" }} />
                          <div style={{ width:28, height:28, borderRadius:"50%", background:"linear-gradient(135deg,var(--accent),var(--accent2))", display:"flex", alignItems:"center", justifyContent:"center", fontSize:10, fontWeight:800, color:"#fff", fontFamily:"var(--syne)", flexShrink:0 }}>
                            {emp.name.split(" ").map(n=>n[0]).join("").toUpperCase().slice(0,2)}
                          </div>
                          <div>
                            <div style={{ fontSize:12, fontWeight:600 }}>{emp.name}</div>
                            <div style={{ fontSize:10, color:"var(--muted2)" }}>{emp.email}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ display:"flex", gap:10, justifyContent:"flex-end", marginTop:8 }}>
                <button className="btn" onClick={() => setShowModal(false)} style={{ border:"1px solid var(--border)" }}>Cancel</button>
                <button className="btn btnPrimary" onClick={createProject} disabled={saving}>
                  {saving ? "Creating…" : "Create Project →"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
