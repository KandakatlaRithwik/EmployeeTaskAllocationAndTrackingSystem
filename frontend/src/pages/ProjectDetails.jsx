// src/pages/ProjectDetails.jsx
import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar  from "../components/Navbar";
import { useAuth, useToast } from "../App";
import { projectsAPI, chatAPI, tasksAPI, usersAPI } from "../services/api";
import { STATUS_META, PRIORITY_META } from "../components/TaskCard";
import "../styles/dashboard.css";

const COLORS = ["#4f6ef7","#7c3aed","#10b981","#f59e0b","#06b6d4","#ef4444","#ec4899"];
const colorFor = name => COLORS[(name?.charCodeAt(0)||0) % COLORS.length];

function MemberAvatar({ name="?", size=30, title }) {
  const c = colorFor(name);
  const init = (name || "?").split(" ").map(n=>n[0]).join("").toUpperCase().slice(0,2);
  return (
    <div title={title||name} style={{ width:size, height:size, borderRadius:"50%", flexShrink:0, background:`linear-gradient(135deg,${c}cc,${c}44)`, border:`2px solid ${c}55`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:size*.34, fontWeight:800, color:c, fontFamily:"var(--syne)", marginLeft:-6, boxShadow:"0 0 0 2px var(--surface)" }}>
      {init}
    </div>
  );
}

function fmtTime(d) {
  const date = new Date(d);
  const diff  = Date.now() - date;
  if (diff < 60000) return "now";
  if (diff < 3600000) return `${Math.floor(diff/60000)}m`;
  return date.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"});
}

const STATUSES = ["Todo","In Progress","In Review","Done"];

export default function ProjectDetails() {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const { user }     = useAuth();
  const { addToast } = useToast();
  const [collapsed, setCollapsed] = useState(false);

  const isManager = user?.role === "admin" || user?.role === "manager";

  const [project,  setProject]  = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [taskFilter, setTaskFilter] = useState("All");  const [notifications, setNotifications] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [showMemberSelect, setShowMemberSelect] = useState(false);
  const [removingTaskIds, setRemovingTaskIds] = useState([]);
  const removalTimeouts = useRef([]);

  useEffect(() => () => {
    removalTimeouts.current.forEach(clearTimeout);
  }, []);

  // Chat
  const [messages,  setMessages] = useState([]);
  const [chatInput, setChatInput]= useState("");
  const [sending,   setSending]  = useState(false);
  const chatEndRef = useRef(null);
  const pollRef    = useRef(null);

  // Navigate to dedicated Create Task page with this project pre-selected

  useEffect(() => {
    loadProject();
    loadChat();
    pollRef.current = setInterval(loadChat, 5000);
    return () => clearInterval(pollRef.current);
  }, [id]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages]);

  async function loadProject() {
    setLoading(true);
    try {
      const data = await projectsAPI.getById(id);
      setProject(data);
      if (user?.role === "admin" || user?.role === "manager") {
        const uRes = await usersAPI.getAll();
        setAvailableUsers(Array.isArray(uRes) ? uRes : []);
      }
    } catch(err) { addToast("Error", err.message, "error"); }
    finally { setLoading(false); }
  }

  const handleDeleteProject = async () => {
    if (!window.confirm("Are you sure you want to delete this project? All tasks will be removed.")) return;
    try {
      await projectsAPI.delete(id);
      addToast("Project deleted", "", "success");
      navigate("/projects");
    } catch(err) { addToast("Error", err.message, "error"); }
  };

  const handleAddMember = async (employeeId) => {
    if (!employeeId) return;
    try {
      await projectsAPI.addMember(id, employeeId);
      addToast("Member added", "", "success");
      setShowMemberSelect(false);
      loadProject();
    } catch(err) { addToast("Error", err.message, "error"); }
  };

  async function loadChat() {
    try {
      const msgs = await chatAPI.getMessages(id);
      setMessages(Array.isArray(msgs) ? msgs : []);

      if (user && project) {
        const storageKey = `chat_notifications_${user._id}_${id}`;
        const seenIds = JSON.parse(localStorage.getItem(storageKey) || "[]");
        const newMsgs = (Array.isArray(msgs) ? msgs : [])
          .filter(m => !m.optimistic && m.senderName !== user?.name)
          .filter(m => !seenIds.includes(m._id));

        if (newMsgs.length > 0) {
          const notifItems = newMsgs.map(m => ({
            id: m._id,
            title: "Project Chat",
            message: `${m.senderName}: "${m.text?.substring(0, 50)}..."`,
            time: new Date(m.createdAt).toLocaleDateString(),
            unread: true,
          }));
          setNotifications(notifItems);
          localStorage.setItem(storageKey, JSON.stringify([...seenIds, ...newMsgs.map(m => m._id)]));
        }
      }
    } catch(_) {}
  }

  const sendChat = async () => {
    if (!chatInput.trim()) return;
    setSending(true);
    const optimistic = { _id: Date.now().toString(), senderName: user?.name||"You", senderInitials: (user?.name || "?").split(" ").map(n=>n[0]).join("").toUpperCase().slice(0,2), text: chatInput.trim(), createdAt: new Date().toISOString(), optimistic:true };
    setMessages(prev => [...prev, optimistic]);
    const text = chatInput.trim();
    setChatInput("");
    try {
      const real = await chatAPI.sendMessage(id, text);
      setMessages(prev => prev.map(m => m._id===optimistic._id ? real : m));
    } catch(err) {
      setMessages(prev => prev.filter(m => m._id !== optimistic._id));
      addToast("Send failed", err.message, "error");
    } finally { setSending(false); }
  };

  const handleAddTask = () => navigate(`/create-task?projectId=${id}`);

  const deleteTask = async (taskId) => {
    if (!window.confirm("Delete this task?")) return;
    setRemovingTaskIds(prev => [...prev, taskId]);
    try {
      await tasksAPI.delete(taskId);
      const timeout = setTimeout(() => {
        setProject(p => ({ ...p, tasks: p.tasks.filter(t => t._id !== taskId) }));
        setRemovingTaskIds(prev => prev.filter(id => id !== taskId));
      }, 280);
      removalTimeouts.current.push(timeout);
      addToast("Task deleted","","success");
    } catch(err) {
      setRemovingTaskIds(prev => prev.filter(id => id !== taskId));
      addToast("Error", err.message, "error");
    }
  };

  if (loading) return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c=>!c)} />
      <main className={`mainContent${collapsed?" collapsed":""}`}>
        <Navbar onToggleSidebar={() => setCollapsed(c=>!c)} notifications={notifications} />
        <div style={{ padding:40, color:"var(--muted)" }}>Loading project…</div>
      </main>
    </div>
  );

  if (!project) return null;

  const filteredTasks = (project.tasks||[]).filter(t => taskFilter==="All" || t.status===taskFilter);

  const taskCountByStatus = {};
  STATUSES.forEach(s => { taskCountByStatus[s] = (project.tasks||[]).filter(t=>t.status===s).length; });

  return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c=>!c)} />
      <main className={`mainContent${collapsed?" collapsed":""}`}>
        <Navbar onToggleSidebar={() => setCollapsed(c=>!c)} notifications={notifications} />
        <div className="pageBody">

          {/* Header */}
          <div className="pageHeader fadeUp">
            <button onClick={() => navigate("/projects")} style={{ fontSize:12, color:"var(--muted2)", marginBottom:10, display:"flex", alignItems:"center", gap:5, background:"none", border:"none", cursor:"pointer" }}>← Projects</button>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", flexWrap:"wrap", gap:12 }}>
              <div>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
                  <div style={{ width:12, height:12, borderRadius:"50%", background:project.color||"var(--accent)" }} />
                  <span style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".08em" }}>{project.status}</span>
                </div>
                <h1 style={{ fontFamily:"var(--syne)", fontSize:24, fontWeight:800, marginBottom:6 }}>{project.name}</h1>
                {project.description && <p style={{ fontSize:13, color:"var(--muted2)" }}>{project.description}</p>}
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                {/* Member avatars */}
                <div style={{ display:"flex", paddingLeft:6, position: "relative" }}>
                  {project.manager && <MemberAvatar name={project.manager.name} title={`Manager: ${project.manager.name}`} />}
                  {(project.members||[]).slice(0,5).map(m => <MemberAvatar key={m._id} name={m.name} />)}
                  {(project.members||[]).length > 5 && <div style={{ width:30, height:30, borderRadius:"50%", background:"var(--border)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:10, fontWeight:700, color:"var(--muted)", marginLeft:-6, border:"2px solid var(--surface)" }}>+{project.members.length-5}</div>}
                  
                  {isManager && (
                    <div style={{ marginLeft: 8, position: "relative" }}>
                      <button onClick={() => setShowMemberSelect(!showMemberSelect)} style={{ width:30, height:30, borderRadius:"50%", background:"var(--surface)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, fontWeight:700, color:"var(--muted2)", border:"2px dashed var(--border)", cursor:"pointer" }}>+</button>
                      {showMemberSelect && (
                        <div style={{ position: "absolute", top: 38, right: 0, width: 240, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.1)", zIndex: 10, padding: 8 }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 6, textTransform: "uppercase" }}>Add Member</div>
                          <select className="formControl" style={{ width: "100%", fontSize: 13 }} onChange={(e) => handleAddMember(e.target.value)} defaultValue="">
                            <option value="" disabled>Select Employee...</option>
                            {availableUsers.filter(u => !(project.members||[]).find(m => m.employeeId === u.employeeId)).map(u => (
                              <option key={u.employeeId} value={u.employeeId}>{u.name} ({u.employeeId})</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {isManager && (
                  <>
                    <button className="btn btnPrimary btnSm" onClick={handleAddTask}>+ Add Task</button>
                    <button className="btn btnSm" onClick={handleDeleteProject} style={{ border: "1px solid var(--red)", color: "var(--red)", background: "transparent" }}>🗑 Delete</button>
                  </>
                )}
              </div>
            </div>

            {/* Status bar */}
            <div style={{ display:"flex", gap:10, marginTop:18, flexWrap:"wrap" }}>
              {["All", ...STATUSES].map(s => {
                const count = s==="All" ? (project.tasks||[]).length : taskCountByStatus[s]||0;
                const sm = STATUS_META[s];
                return (
                  <button key={s} onClick={()=>setTaskFilter(s)}
                    style={{ fontSize:12, fontWeight:taskFilter===s?700:500, padding:"5px 14px", borderRadius:99, border:`1px solid ${taskFilter===s?(sm?.color||"var(--accent)"):"var(--border)"}`, background:taskFilter===s?(sm?.bg||"rgba(79,110,247,.1)"):"transparent", color:taskFilter===s?(sm?.color||"var(--accent)"):"var(--muted2)", transition:"all .15s", cursor:"pointer" }}>
                    {s} <span style={{ fontWeight:700 }}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main layout: tasks + chat */}
          <div className="fadeUp" style={{ display:"grid", gridTemplateColumns:"1fr 360px", gap:18, animationDelay:"60ms" }}>

            {/* Tasks list */}
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {filteredTasks.length===0 ? (
                <div style={{ textAlign:"center", padding:"60px 0", color:"var(--muted2)" }}>
                  <div style={{ fontSize:36, marginBottom:12 }}>📋</div>
                  <div style={{ fontSize:14, fontWeight:600, marginBottom:6 }}>No tasks {taskFilter!=="All"?`with status "${taskFilter}"`:"yet"}</div>
                  {isManager && taskFilter==="All" && <button className="btn btnPrimary btnSm" onClick={handleAddTask}>+ Add First Task</button>}
                </div>
              ) : filteredTasks.map(task => {
                const sm = STATUS_META[task.status] || STATUS_META["Todo"];
                const pm = PRIORITY_META[task.priority] || PRIORITY_META["Low"];
                const removing = removingTaskIds.includes(task._id);
                return (
                  <div key={task._id}
                    style={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderLeft: `3px solid ${pm.color}`,
                      borderRadius: 12,
                      padding: removing ? "0px 0px" : "14px 18px",
                      cursor: "pointer",
                      transition: "all .25s ease",
                      opacity: removing ? 0 : 1,
                      transform: removing ? "translateX(20px)" : "",
                      maxHeight: removing ? 0 : "1000px",
                      margin: removing ? "0" : undefined,
                      overflow: removing ? "hidden" : "visible",
                    }}
                    onMouseEnter={e => { if (!removing) { e.currentTarget.style.transform = "translateX(2px)"; e.currentTarget.style.borderColor = "var(--border2)"; } }}
                    onMouseLeave={e => { if (!removing) { e.currentTarget.style.transform = ""; e.currentTarget.style.borderColor = "var(--border)"; } }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:10 }}>
                      <div style={{ flex:1 }} onClick={()=>navigate(`/task/${task._id}`)}>
                        <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:6, flexWrap:"wrap" }}>
                          <span style={{ fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:99, background:sm.bg, color:sm.color, border:`1px solid ${sm.color}33` }}>
                            <span style={{ display:"inline-block", width:5, height:5, borderRadius:"50%", background:sm.color, marginRight:4, verticalAlign:"middle" }} />{task.status}
                          </span>
                          <span style={{ fontSize:10, fontWeight:700, color:pm.color }}>{pm.icon} {task.priority}</span>
                        </div>
                        <div style={{ fontWeight:700, fontSize:14, marginBottom:4 }}>{task.title}</div>
                        {task.desc && <div style={{ fontSize:12, color:"var(--muted2)", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden" }}>{task.desc}</div>}
                        <div style={{ display:"flex", gap:14, marginTop:8, fontSize:11, color:"var(--muted2)" }}>
                          {task.due && <span>📅 {new Date(task.due).toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span>}
                          {task.assigneeName && <span>👤 {task.assigneeName}</span>}
                          {typeof task.progress==="number" && <span>⬤ {task.progress}%</span>}
                        </div>
                      </div>
                      {isManager && (
                        <button onClick={()=>deleteTask(task._id)}
                          style={{ fontSize:12, color:"var(--muted)", background:"none", border:"none", cursor:"pointer", padding:"4px 6px", flexShrink:0, borderRadius:6 }}
                          onMouseEnter={e=>{e.currentTarget.style.color="var(--red)";e.currentTarget.style.background="rgba(239,68,68,.1)";}}
                          onMouseLeave={e=>{e.currentTarget.style.color="var(--muted)";e.currentTarget.style.background="none";}}>🗑</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Project Chat */}
            <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:14, display:"flex", flexDirection:"column", overflow:"hidden", height:"calc(100vh - 320px)", minHeight:400, position:"sticky", top:20 }}>
              {/* Chat Header */}
              <div style={{ padding:"14px 18px", borderBottom:"1px solid var(--border)", display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ width:8, height:8, borderRadius:"50%", background:"var(--green)", boxShadow:"0 0 6px var(--green)" }} />
                <div style={{ fontFamily:"var(--syne)", fontSize:14, fontWeight:700 }}>Project Chat</div>
                <span style={{ fontSize:11, color:"var(--muted2)", marginLeft:"auto" }}>{project.members?.length+1||1} members</span>
              </div>

              {/* Messages */}
              <div style={{ flex:1, overflowY:"auto", padding:"12px 14px", display:"flex", flexDirection:"column", gap:8 }}>
                {messages.length===0 && (
                  <div style={{ textAlign:"center", padding:"30px 0", color:"var(--muted2)", fontSize:12 }}>
                    No messages yet. Start the conversation! 👋
                  </div>
                )}
                {messages.map((m, i) => {
                  const isMine = m.senderId?.toString() === user?._id?.toString() || m.senderName === user?.name;
                  const c = colorFor(m.senderName);
                  const showName = i===0 || messages[i-1]?.senderName!==m.senderName;
                  return (
                    <div key={m._id} style={{ display:"flex", flexDirection:isMine?"row-reverse":"row", gap:8, alignItems:"flex-end" }}>
                      {!isMine && showName && (
                        <div title={m.senderName} style={{ width:26, height:26, borderRadius:"50%", background:`linear-gradient(135deg,${c}cc,${c}44)`, border:`1.5px solid ${c}55`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:9, fontWeight:800, color:c, flexShrink:0, marginBottom:2 }}>
                          {m.senderInitials||m.senderName?.slice(0,2).toUpperCase()}
                        </div>
                      )}
                      {!isMine && !showName && <div style={{ width:26, flexShrink:0 }} />}
                      <div style={{ maxWidth:"75%" }}>
                        {showName && !isMine && <div style={{ fontSize:10, color:"var(--muted2)", marginBottom:3, marginLeft:4 }}>{m.senderName}</div>}
                        <div style={{ padding:"8px 12px", borderRadius:isMine?"12px 12px 2px 12px":"12px 12px 12px 2px", background:isMine?"linear-gradient(135deg,var(--accent),var(--accent2))":"var(--card)", color:isMine?"#fff":"var(--text)", fontSize:13, lineHeight:1.5, border:isMine?"none":"1px solid var(--border)", opacity:m.optimistic ? 0.7 : 1, wordBreak:"break-word" }}>
                          {m.text}
                        </div>
                        <div style={{ fontSize:9, color:"var(--muted)", textAlign:isMine?"right":"left", marginTop:3, marginLeft:4 }}>{fmtTime(m.createdAt)}</div>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Input */}
              <div style={{ padding:"10px 14px", borderTop:"1px solid var(--border)", display:"flex", gap:8 }}>
                <input className="formControl" placeholder="Type a message…" value={chatInput} onChange={e=>setChatInput(e.target.value)}
                  onKeyDown={e=>{ if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendChat();} }}
                  style={{ flex:1, fontSize:13 }} />
                <button onClick={sendChat} disabled={sending||!chatInput.trim()} className="btn btnPrimary btnSm" style={{ flexShrink:0 }}>→</button>
              </div>
            </div>
          </div>
        </div>
      </main>

    </div>
  );
}
