// src/pages/CreateTask.jsx
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar  from "../components/Navbar";
import { PRIORITY_META } from "../components/TaskCard";
import { useToast } from "../App";
import { tasksAPI, projectsAPI } from "../services/api";

const TAG_PRESETS = [
  "Frontend","Backend","Design","DevOps","QA",
  "Auth","API","Mobile","Testing","Infra","Cache","Perf","UI","React","Node",
];

const PRIORITY_CARDS = [
  { value:"High",   icon:"▲", desc:"Critical — needs immediate attention", color:"#ef4444" },
  { value:"Medium", icon:"◆", desc:"Important but not urgent",             color:"#f59e0b" },
  { value:"Low",    icon:"▼", desc:"Nice to have, flexible deadline",      color:"#10b981" },
];

const COLORS = ["#4f6ef7","#7c3aed","#10b981","#f59e0b","#06b6d4","#ef4444","#ec4899"];

export default function CreateTask() {
  const navigate       = useNavigate();
  const { addToast }   = useToast();
  const [searchParams] = useSearchParams();

  const [collapsed,    setCollapsed]    = useState(false);
  const [loading,      setLoading]      = useState(false);
  const [errors,       setErrors]       = useState({});
  const [customTag,    setCustomTag]    = useState("");
  const [empSearch,    setEmpSearch]    = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  // Project state
  const [projects,          setProjects]          = useState([]);   // all projects for dropdown
  const [projectsLoading,   setProjectsLoading]   = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState("");   // chosen project id
  const [selectedProject,   setSelectedProject]   = useState(null); // full project object
  const [projectLocked,     setProjectLocked]     = useState(false);// true when came from project page
  const [membersLoading,    setMembersLoading]    = useState(false);

  // Members of selected project
  const [members, setMembers] = useState([]);

  const [form, setForm] = useState({
    title:"", desc:"", priority:"Medium", assignee:"", status:"Todo",
    due:"", estimatedHours:"", tags:[], files:[]
  });

  const set    = (k,v) => { setForm(f=>({...f,[k]:v})); setErrors(e=>({...e,[k]:""})); };
  const togTag = tag   => set("tags", form.tags.includes(tag) ? form.tags.filter(t=>t!==tag) : [...form.tags,tag]);

  const addCustomTag = () => {
    const t=customTag.trim();
    if(t && !form.tags.includes(t)) { set("tags",[...form.tags,t]); setCustomTag(""); }
  };

  // ── On mount: check URL params ──────────────────────────────────
  useEffect(() => {
    const paramProjectId = searchParams.get("projectId");

    if (paramProjectId) {
      // Came from a project page → lock the project
      setProjectLocked(true);
      setSelectedProjectId(paramProjectId);
      loadProjectById(paramProjectId, true);
    } else {
      // Global "Create Task" → load all projects for dropdown
      loadAllProjects();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadAllProjects() {
    setProjectsLoading(true);
    try {
      const data = await projectsAPI.getAll();
      setProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load projects:", err);
    } finally {
      setProjectsLoading(false);
    }
  }

  async function loadProjectById(id, locked = false) {
    setMembersLoading(true);
    try {
      const proj = await projectsAPI.getById(id);
      setSelectedProject(proj);
      if (locked) setProjectLocked(true);
      // Populate members list
      const mems = Array.isArray(proj.members) ? proj.members : [];
      setMembers(mems.map((m, i) => ({ ...m, color: COLORS[i % COLORS.length] })));
      // Clear any previous assignee selection
      set("assignee", "");
      setEmpSearch("");
    } catch (err) {
      addToast("Error", "Could not load project members", "error");
    } finally {
      setMembersLoading(false);
    }
  }

  // When user picks a project from the dropdown (global mode)
  const handleProjectChange = (e) => {
    const id = e.target.value;
    setSelectedProjectId(id);
    setErrors(er => ({...er, project:""}));
    if (id) {
      loadProjectById(id);
    } else {
      setSelectedProject(null);
      setMembers([]);
      set("assignee","");
    }
  };

  const filteredMembers = members.filter(e =>
    e.name.toLowerCase().includes(empSearch.toLowerCase()) ||
    (e.email && e.email.toLowerCase().includes(empSearch.toLowerCase()))
  );

  const validate = () => {
    const e={};
    if(!selectedProjectId)     e.project  = "Please select a project";
    if(!form.title.trim())     e.title    = "Title is required";
    if(!form.assignee)         e.assignee = "Please select an assignee";
    if(!form.due)              e.due      = "Due date is required";
    setErrors(e); return !Object.keys(e).length;
  };

  const handleSubmit = async () => {
    if(!validate()) return;
    setLoading(true);
    try {
      let finalFiles = [];
      if(selectedFile) {
        const formData = new FormData();
        formData.append('file', selectedFile);
        const uploadRes = await tasksAPI.upload(formData);
        finalFiles.push({ name: uploadRes.name, url: uploadRes.url });
      }

      const assigneeUser = members.find(m => m._id === form.assignee);
      await tasksAPI.create({
        ...form,
        assigneeId:   form.assignee,
        assigneeName: assigneeUser?.name || "",
        projectId:    selectedProjectId,
        files:        finalFiles,
      });
      addToast("Task created!", form.title, "success");

      // Navigate back — if we came from a project, go back there
      if (projectLocked && selectedProjectId) {
        navigate(`/projects/${selectedProjectId}`);
      } else {
        navigate("/admin");
      }
    } catch(err) {
      addToast("Failed", err.message, "error");
    } finally { setLoading(false); }
  };

  const selEmp  = members.find(e=>e._id===form.assignee);
  const minDate = new Date().toISOString().split("T")[0];
  const pm      = PRIORITY_META[form.priority]||PRIORITY_META["Medium"];

  return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={()=>setCollapsed(c=>!c)} />

      <main className={`mainContent${collapsed?" collapsed":""}`}>
        <Navbar onToggleSidebar={()=>setCollapsed(c=>!c)} />

        <div className="pageBody">

          {/* ── Header ── */}
          <div className="pageHeader fadeUp" style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-end",flexWrap:"wrap",gap:12 }}>
            <div>
              <div className="pageEyebrow">
                {projectLocked && selectedProject
                  ? `Projects › ${selectedProject.name}`
                  : "Admin › Tasks"}
              </div>
              <h1 className="pageTitle">Create <span className="grad">New Task</span></h1>
            </div>
            <button onClick={()=> projectLocked && selectedProjectId ? navigate(`/projects/${selectedProjectId}`) : navigate("/admin")} className="btn btnGhost">← Back</button>
          </div>

          {/* ── Form + Preview grid ── */}
          <div style={{ display:"grid",gridTemplateColumns:"1fr 340px",gap:22 }}>

            {/* ════ LEFT: Form ════ */}
            <div style={{ display:"flex",flexDirection:"column",gap:20 }}>

              {/* ── Project Selection ── */}
              <div className="card fadeUp" style={{ padding:26 }}>
                <SectionTitle label="Project" color="var(--accent2)" />
                {projectLocked ? (
                  /* Locked — came from project page */
                  <div style={{ display:"flex",alignItems:"center",gap:12,padding:"12px 16px",borderRadius:10,background:"rgba(79,110,247,.08)",border:"1.5px solid rgba(79,110,247,.3)" }}>
                    <div style={{ width:10,height:10,borderRadius:"50%",background:selectedProject?.color||"var(--accent)",flexShrink:0 }} />
                    <div>
                      <div style={{ fontSize:14,fontWeight:700,color:"var(--text)" }}>{selectedProject?.name || "Loading…"}</div>
                      <div style={{ fontSize:11,color:"var(--muted2)" }}>Project is fixed — task will be added to this project</div>
                    </div>
                    <span style={{ marginLeft:"auto",fontSize:10,fontWeight:700,color:"var(--accent)",background:"rgba(79,110,247,.12)",padding:"3px 10px",borderRadius:99 }}>Locked</span>
                  </div>
                ) : (
                  /* Free selection */
                  <div className="formGroup">
                    <label className="formLabel">Select Project *</label>
                    {projectsLoading ? (
                      <div style={{ fontSize:12,color:"var(--muted)",padding:"10px 0" }}>Loading projects…</div>
                    ) : (
                      <select className="formControl"
                        value={selectedProjectId}
                        onChange={handleProjectChange}
                        style={errors.project?{borderColor:"var(--red)"}:{}}
                      >
                        <option value="">— Select a project —</option>
                        {projects.map(p => (
                          <option key={p._id} value={p._id}>{p.name}</option>
                        ))}
                      </select>
                    )}
                    {errors.project && <ErrMsg text={errors.project} />}
                    {projects.length === 0 && !projectsLoading && (
                      <div style={{ fontSize:11,color:"var(--muted)",marginTop:6 }}>
                        No projects found. <a href="/projects" style={{ color:"var(--accent)" }}>Create a project first.</a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Basic info */}
              <div className="card fadeUp" style={{ padding:26,animationDelay:"40ms" }}>
                <SectionTitle label="Basic Information" color="var(--accent)" />
                <div style={{ display:"flex",flexDirection:"column",gap:14 }}>
                  <div className="formGroup">
                    <label className="formLabel">Task Title *</label>
                    <input className="formControl" placeholder="e.g. Redesign login page hero section"
                      value={form.title} onChange={e=>set("title",e.target.value)}
                      style={errors.title?{borderColor:"var(--red)"}:{}}
                    />
                    {errors.title && <ErrMsg text={errors.title} />}
                    <span style={{ fontSize:10,color:"var(--muted)" }}>{form.title.length}/100</span>
                  </div>

                  <div className="formGroup">
                    <label className="formLabel">Description</label>
                    <textarea className="formControl" rows={4}
                      placeholder="Detailed description, acceptance criteria, references…"
                      value={form.desc} onChange={e=>set("desc",e.target.value)}
                    />
                  </div>

                  <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:14 }}>
                    <div className="formGroup">
                      <label className="formLabel">Status</label>
                      <select className="formControl" value={form.status} onChange={e=>set("status",e.target.value)}>
                        {["Todo","In Progress","In Review"].map(s=><option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="formGroup">
                      <label className="formLabel">Estimated Hours</label>
                      <input className="formControl" type="number" min="0.5" step="0.5" placeholder="e.g. 8"
                        value={form.estimatedHours} onChange={e=>set("estimatedHours",e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="formGroup" style={{ marginTop: 6 }}>
                    <label className="formLabel">Attach File (Project Requirements)</label>
                    <input className="formControl" type="file" onChange={e=>setSelectedFile(e.target.files[0])} />
                  </div>
                </div>
              </div>

              {/* Priority */}
              <div className="card fadeUp" style={{ padding:26,animationDelay:"80ms" }}>
                <SectionTitle label="Priority Level" color="var(--red)" />
                <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12 }}>
                  {PRIORITY_CARDS.map(p=>(
                    <button key={p.value} onClick={()=>set("priority",p.value)} style={{
                      padding:"16px 12px",borderRadius:12,textAlign:"left",cursor:"pointer",
                      border:`2px solid ${form.priority===p.value?p.color:"var(--border)"}`,
                      background:form.priority===p.value?`${p.color}12`:"var(--bg)",
                      transition:"all .15s",
                    }}>
                      <div style={{ fontSize:20,marginBottom:8,color:p.color }}>{p.icon}</div>
                      <div style={{ fontSize:14,fontWeight:700,color:form.priority===p.value?p.color:"var(--text)",marginBottom:4 }}>{p.value}</div>
                      <div style={{ fontSize:11,color:"var(--muted)",lineHeight:1.4 }}>{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tags */}
              <div className="card fadeUp" style={{ padding:26,animationDelay:"120ms" }}>
                <SectionTitle label="Tags" color="var(--cyan)" />
                <div style={{ display:"flex",gap:7,flexWrap:"wrap",marginBottom:14 }}>
                  {TAG_PRESETS.map(t=>(
                    <button key={t} onClick={()=>togTag(t)} style={{
                      fontSize:11,fontWeight:600,padding:"5px 12px",borderRadius:99,cursor:"pointer",
                      border:`1px solid ${form.tags.includes(t)?"var(--accent)":"var(--border)"}`,
                      background:form.tags.includes(t)?"rgba(79,110,247,.14)":"transparent",
                      color:form.tags.includes(t)?"var(--accent)":"var(--muted2)",transition:"all .15s",
                    }}>{form.tags.includes(t)&&"✓ "}{t}</button>
                  ))}
                </div>
                <div style={{ display:"flex",gap:8 }}>
                  <input className="formControl" placeholder="Custom tag…" value={customTag}
                    onChange={e=>setCustomTag(e.target.value)}
                    onKeyDown={e=>{ if(e.key==="Enter"){e.preventDefault();addCustomTag();} }}
                    style={{ flex:1 }}
                  />
                  <button onClick={addCustomTag} className="btn btnSecondary btnSm">Add</button>
                </div>
                {form.tags.length>0 && (
                  <div style={{ marginTop:9,fontSize:11,color:"var(--muted)" }}>
                    Selected: {form.tags.join(", ")}
                  </div>
                )}
              </div>
            </div>

            {/* ════ RIGHT: Assign + Due + Preview + Submit ════ */}
            <div style={{ display:"flex",flexDirection:"column",gap:20 }}>

              {/* Assignment */}
              <div className="card fadeUp" style={{ padding:22,animationDelay:"60ms" }}>
                <SectionTitle label="Assignee & Due Date" color="var(--green)" />
                <div style={{ display:"flex",flexDirection:"column",gap:14 }}>

                  <div className="formGroup">
                    <label className="formLabel">Assign To *</label>

                    {/* No project selected yet */}
                    {!selectedProjectId && (
                      <div style={{ fontSize:12,color:"var(--muted)",padding:"20px 0",textAlign:"center",lineHeight:1.8 }}>
                        <div style={{ fontSize:26,marginBottom:6 }}>📂</div>
                        <div style={{ fontWeight:700,marginBottom:4 }}>Select a project first</div>
                        <div>Assignee list will load once you choose a project.</div>
                      </div>
                    )}

                    {/* Project selected, loading members */}
                    {selectedProjectId && membersLoading && (
                      <div style={{ fontSize:12,color:"var(--muted)",padding:"14px 0",textAlign:"center" }}>Loading members…</div>
                    )}

                    {/* Project selected, members loaded */}
                    {selectedProjectId && !membersLoading && (
                      <>
                        <div style={{ position:"relative",marginBottom:10 }}>
                          <span style={{ position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",color:"var(--muted)",fontSize:13 }}>🔍</span>
                          <input className="formControl" placeholder="Search by name or email…"
                            value={empSearch} onChange={e=>setEmpSearch(e.target.value)}
                            style={{ paddingLeft:34 }}
                          />
                        </div>
                        <div style={{ display:"flex",flexDirection:"column",gap:7,maxHeight:260,overflowY:"auto",paddingRight:4 }}>
                          {members.length === 0 ? (
                            <div style={{ fontSize:12,color:"var(--muted)",textAlign:"center",padding:"20px 0",lineHeight:1.6 }}>
                              <div style={{ fontSize:28,marginBottom:8 }}>👥</div>
                              <div style={{ fontWeight:700,marginBottom:4 }}>No members in this project</div>
                              <div>Add members to the project first.</div>
                            </div>
                          ) : filteredMembers.length === 0 ? (
                            <div style={{ fontSize:12,color:"var(--muted)",textAlign:"center",padding:"20px 0" }}>No members found matching "{empSearch}"</div>
                          ) : filteredMembers.map(e=>(
                            <button key={e._id} onClick={()=>set("assignee",e._id)} style={{
                              display:"flex",alignItems:"center",gap:10,padding:"9px 12px",
                              borderRadius:10,textAlign:"left",cursor:"pointer",
                              border:`1.5px solid ${form.assignee===e._id?e.color:"var(--border)"}`,
                              background:form.assignee===e._id?`${e.color}10`:"transparent",
                              transition:"all .15s",
                            }}>
                              <div style={{ width:30,height:30,borderRadius:"50%",flexShrink:0,background:`linear-gradient(135deg,${e.color}cc,${e.color}44)`,border:`1.5px solid ${e.color}55`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:800,color:e.color,fontFamily:"var(--syne)" }}>
                                {e.name.split(" ").map(n=>n[0]).join("")}
                              </div>
                              <div style={{ flex:1 }}>
                                <div style={{ fontSize:12,fontWeight:700,color:form.assignee===e._id?e.color:"var(--text)" }}>{e.name}</div>
                                <div style={{ fontSize:10,color:"var(--muted)" }}>{e.email || "Employee"}</div>
                              </div>
                              {form.assignee===e._id && <span style={{ fontSize:13,color:e.color }}>✓</span>}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {errors.assignee && <ErrMsg text={errors.assignee} />}
                  </div>

                  <div className="formGroup">
                    <label className="formLabel">Due Date *</label>
                    <input className="formControl" type="date" min={minDate}
                      value={form.due} onChange={e=>set("due",e.target.value)}
                      style={{ colorScheme:"dark",...(errors.due?{borderColor:"var(--red)"}:{}) }}
                    />
                    {errors.due && <ErrMsg text={errors.due} />}
                  </div>
                </div>
              </div>

              {/* Live preview */}
              <div className="fadeUp" style={{ animationDelay:"160ms" }}>
                <div style={{ fontSize:10,fontWeight:700,color:"var(--muted2)",letterSpacing:".07em",textTransform:"uppercase",marginBottom:10 }}>
                  Live Preview
                </div>
                <div style={{
                  background:"var(--card)",border:"1px solid var(--border)",
                  borderLeft:`3px solid ${pm.color}`,borderRadius:13,padding:"15px 17px",
                  opacity:.92,pointerEvents:"none",
                }}>
                  <div style={{ display:"flex",gap:8,marginBottom:8,flexWrap:"wrap" }}>
                    <span style={{ fontSize:10,fontWeight:700,color:"var(--muted2)",background:"var(--border)",padding:"2px 8px",borderRadius:99 }}>
                      {form.status||"Todo"}
                    </span>
                    <span style={{ fontSize:10,fontWeight:700,color:pm.color,display:"flex",alignItems:"center",gap:3 }}>
                      <span style={{ fontSize:8 }}>{pm.icon}</span>{form.priority}
                    </span>
                    {selectedProject && (
                      <span style={{ fontSize:10,fontWeight:700,color:"var(--accent)",background:"rgba(79,110,247,.12)",padding:"2px 8px",borderRadius:99 }}>
                        📂 {selectedProject.name}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize:13,fontWeight:700,lineHeight:1.3,marginBottom:7,color:form.title?"var(--text)":"var(--muted)" }}>
                    {form.title||"Task title will appear here…"}
                  </div>
                  {form.tags.length>0 && (
                    <div style={{ display:"flex",gap:5,flexWrap:"wrap",marginBottom:8 }}>
                      {form.tags.slice(0,3).map(t=><span key={t} className="tag">{t}</span>)}
                      {form.tags.length>3 && <span style={{ fontSize:10,color:"var(--muted)" }}>+{form.tags.length-3}</span>}
                    </div>
                  )}
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                    <span style={{ fontSize:11,color:"var(--muted)" }}>
                      📅 {form.due ? new Date(form.due).toLocaleDateString("en-US",{month:"short",day:"numeric"}) : "No date set"}
                    </span>
                    {selEmp && (
                      <div style={{ width:24,height:24,borderRadius:"50%",background:`linear-gradient(135deg,${selEmp.color}cc,${selEmp.color}44)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:8,fontWeight:800,color:selEmp.color,fontFamily:"var(--syne)" }}>
                        {selEmp.name.split(" ").map(n=>n[0]).join("")}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Submit */}
              <div className="fadeUp" style={{ animationDelay:"200ms",display:"flex",flexDirection:"column",gap:9 }}>
                <button onClick={handleSubmit} disabled={loading} className="btn btnPrimary btnLg"
                  style={{ width:"100%",justifyContent:"center" }}>
                  {loading
                    ? <span style={{ display:"flex",alignItems:"center",gap:10 }}>
                        <span style={{ width:16,height:16,border:"2px solid var(--spinner-border)",borderTopColor:"var(--spinner-top)",borderRadius:"50%",animation:"spin .7s linear infinite" }} />
                        Creating…
                      </span>
                    : "✓ Create Task"}
                </button>
                <button
                  onClick={()=> projectLocked && selectedProjectId ? navigate(`/projects/${selectedProjectId}`) : navigate("/admin")}
                  className="btn btnGhost"
                  style={{ width:"100%",justifyContent:"center" }}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ── Micro helpers ─────────────────────────────────────── */
function SectionTitle({ label, color }) {
  return (
    <div style={{ fontFamily:"var(--syne)",fontSize:14,fontWeight:700,marginBottom:18,display:"flex",alignItems:"center",gap:8 }}>
      <span style={{ width:3,height:16,background:color,borderRadius:99,display:"block",flexShrink:0 }} />
      {label}
    </div>
  );
}
function ErrMsg({ text }) {
  return <span style={{ fontSize:11,color:"var(--red)" }}>{text}</span>;
}
