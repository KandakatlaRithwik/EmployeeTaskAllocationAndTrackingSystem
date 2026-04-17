// src/pages/TaskDetails.jsx
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { STATUS_META, PRIORITY_META, Avatar, daysLeft } from "../components/TaskCard";
import { useAuth, useToast } from "../App";
import "../styles/dashboard.css";
import { tasksAPI, usersAPI } from "../services/api";

export default function TaskDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [task, setTask] = useState(null);
  const [tab, setTab] = useState("details");
  const [comment, setComment] = useState("");
  const [editProg, setEditProg] = useState(false);
  const [newProg, setNewProg] = useState(0);
  const fileInputRef = useRef(null);
  const [pendingStatus, setPendingStatus] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  useEffect(() => {
    async function fetchTask() {
      try {
        const fetched = await tasksAPI.getById(id);

        // ✅ FIX: safely get employee list (employees only get 403, so catch it)
        let colorEmps = [];
        try {
          const users = await usersAPI.getAll();
          const emps = Array.isArray(users) ? users : [];
          const COLORS = ["#4f6ef7", "#7c3aed", "#10b981", "#f59e0b", "#06b6d4", "#ef4444", "#ec4899"];
          colorEmps = emps.map((e, i) => ({ ...e, color: COLORS[i % COLORS.length] }));
        } catch (_) { }

        // Assignee — compare both _id as string AND employeeId
        const foundAssignee = colorEmps.find(u => 
          u._id.toString() === fetched.assigneeId || 
          u.employeeId === fetched.assigneeId ||
          u._id === fetched.assigneeId
        );

        fetched.assignee = foundAssignee || (fetched.assigneeName ? {
          name: fetched.assigneeName,
          color: "#4f6ef7",
        } : {
          name: "Unassigned",
          color: "var(--border)",
        });

        // ✅ FIX: createdBy is { name, email } from populate — no color field
        // Wrap it safely so Avatar doesn't crash
        if (fetched.createdBy && typeof fetched.createdBy === "object" && fetched.createdBy.name) {
          fetched.createdBy = {
            ...fetched.createdBy,
            color: "#6b7280",
          };
        } else {
          // If no createdBy from backend, set as Unknown
          fetched.createdBy = { name: "Unknown", color: "#6b7280" };
        }

        if (!fetched.comments) fetched.comments = [];
        if (!fetched.history) fetched.history = [];
        setTask(fetched);
        setNewProg(fetched.progress || 0);
      } catch (err) {
        addToast("Error", "Could not load task", "error");
      }
    }
    fetchTask();
  }, [id]);

  if (!task) return (
    <div style={{ padding: 40, color: "var(--muted)", minHeight: "100vh", background: "var(--bg)" }}>
      Loading task details...
    </div>
  );

  const sm = STATUS_META[task.status] || STATUS_META["Todo"];
  const pm = PRIORITY_META[task.priority] || PRIORITY_META["Low"];
  const dl = daysLeft(task.due);
  const dueMeta = dl < 0
    ? { text: `${Math.abs(dl)} days overdue`, color: "var(--red)" }
    : dl === 0
      ? { text: "Due today", color: "var(--amber)" }
      : dl <= 2
        ? { text: `${dl} days left`, color: "var(--amber)" }
        : { text: `${dl} days remaining`, color: "var(--green)" };

  const initials = user?.name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "AU";

  const handleBack = () => {
    navigate(user?.role === "employee" ? "/employee" : "/admin");
  };

  const postComment = () => {
    if (!comment.trim()) return;
    setTask(t => ({
      ...t,
      comments: [...t.comments, {
        _id: Date.now().toString(),
        author: { name: user?.name || "You", color: "#4f6ef7" },
        text: comment.trim(),
        createdAt: "Just now",
      }],
    }));
    setComment("");
    addToast("Comment posted", "", "success");
  };

  const saveProg = async () => {
    if (newProg === 100 && task.status !== "Done") {
      if (user?.role === "employee") {
        addToast("Upload Required", "Use the Done button and upload a completion file.", "warning");
      } else {
        addToast("Not allowed", "Only employees can mark tasks as Done.", "error");
      }
      return;
    }

    try {
      await tasksAPI.update(id, { progress: newProg, status: newProg === 100 ? "Done" : task.status });
      setTask(t => ({ ...t, progress: newProg, status: newProg === 100 ? "Done" : t.status }));
      setEditProg(false);
      addToast("Progress updated", `${newProg}%`, "success");
    } catch (err) {
      addToast("Error", err.message, "error");
    }
  };

  const changeStatus = async (s) => {
    try {
      const updatedTask = await tasksAPI.updateStatus(id, s);
      setTask(t => ({
        ...t,
        ...updatedTask,
        comments: t.comments || [],
        history: t.history || [],
        assignee: t.assignee,
        createdBy: t.createdBy,
        files: updatedTask.files || t.files || [],
      }));
      addToast("Status updated", `→ ${s}`, "success");
    } catch (err) {
      addToast("Error", err.message, "error");
    }
  };

  const completeWithFile = async (file) => {
    if (!file) return;
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const upload = await tasksAPI.upload(formData);
      const files = [...(task.files || []), upload];
      const updatedTask = await tasksAPI.update(id, { status: "Done", progress: 100, files });
      setTask(t => ({
        ...t,
        ...updatedTask,
        comments: t.comments || [],
        history: t.history || [],
        assignee: t.assignee,
        createdBy: t.createdBy,
        files: updatedTask.files || t.files || [],
      }));
      addToast("Task completed", `Uploaded ${upload.name}`, "success");
    } catch (err) {
      addToast("Upload failed", err.message || "Could not upload file", "error");
    } finally {
      setUploadingFile(false);
      setPendingStatus(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleStatusClick = (s) => {
    if (user?.role !== "employee") {
      addToast("Not allowed", "Only employees can change task status.", "error");
      return;
    }

    if (s === "Done") {
      setPendingStatus("Done");
      return;
    }

    changeStatus(s);
  };

  const onFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file || pendingStatus !== "Done") return;
    await completeWithFile(file);
  };

  const TABS = ["details", "comments", "history"];

  return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />

      <main className={`mainContent${collapsed ? " collapsed" : ""}`}>
        <Navbar onToggleSidebar={() => setCollapsed(c => !c)} />

        <div className="pageBody">

          <div className="pageHeader fadeUp" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
            <div style={{ flex: 1 }}>
              <button onClick={handleBack} style={{ fontSize: 12, color: "var(--muted2)", marginBottom: 10, display: "flex", alignItems: "center", gap: 5, background: "none", border: "none", cursor: "pointer" }}>
                ← Back
              </button>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                <span className="statusBadge" style={{ color: sm.color, background: sm.bg, borderColor: `${sm.color}33`, padding: "3px 11px" }}>
                  <span className="dot" style={{ background: sm.color }} />{task.status}
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, color: pm.color, display: "flex", alignItems: "center", gap: 3 }}>
                  <span style={{ fontSize: 9 }}>{pm.icon}</span>{task.priority} Priority
                </span>
                {task.tags.map(t => <span key={t} className="tag">{t}</span>)}
              </div>
              <h1 style={{ fontFamily: "var(--syne)", fontSize: 21, fontWeight: 800, lineHeight: 1.2, maxWidth: 600 }}>
                {task.title}
              </h1>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {user?.role === "employee" && ["In Progress", "In Review", "Done"].filter(s => s !== task.status).map(s => (
                <button key={s} onClick={() => handleStatusClick(s)} style={{
                  fontSize: 12, fontWeight: 700, padding: "7px 14px", borderRadius: 8, cursor: "pointer",
                  border: `1px solid ${STATUS_META[s]?.color}44`,
                  color: STATUS_META[s]?.color, background: STATUS_META[s]?.bg,
                  transition: "all .15s",
                }}>→ {s}</button>
              ))}
              <input
                ref={fileInputRef}
                type="file"
                accept=".png,.jpg,.jpeg,.pdf"
                style={{ display: "none" }}
                onChange={onFileChange}
              />
            </div>
            {pendingStatus === "Done" && (
              <div style={{ marginTop: 12, padding: 16, borderRadius: 12, background: "rgba(79,110,247,.06)", border: "1px solid rgba(79,110,247,.18)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Upload completion file</div>
                    <div style={{ fontSize: 12, color: "var(--muted2)" }}>Select a file to finish this task and mark it Done.</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button onClick={() => fileInputRef.current?.click()} className="btn btnPrimary btnSm" style={{ minWidth: 120 }}>
                      {uploadingFile ? "Uploading..." : "Choose file"}
                    </button>
                    <button onClick={() => setPendingStatus(null)} className="btn btnSecondary btnSm" style={{ minWidth: 100, background: "transparent", borderColor: "var(--border)" }}>
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 24 }}>

            <div>
              <div className="ulTabBar fadeUp" style={{ animationDelay: "60ms" }}>
                {TABS.map(t => (
                  <button key={t} className={`ulTabBtn${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>
                    {t}{t === "comments" && ` (${task.comments.length})`}
                  </button>
                ))}
              </div>

              {tab === "details" && (
                <div className="fadeIn" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  <div className="card" style={{ padding: 24 }}>
                    <div style={{ fontFamily: "var(--syne)", fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Description</div>
                    <div style={{ fontSize: 13, color: "var(--text2)", lineHeight: 1.75, whiteSpace: "pre-wrap" }}>
                      {task.desc || "No description provided."}
                    </div>

                    {task.files && task.files.length > 0 && (
                      <div style={{ marginTop: 24, paddingTop: 20, borderTop: "1px solid var(--border)" }}>
                        <div style={{ fontFamily: "var(--syne)", fontSize: 13, fontWeight: 700, marginBottom: 10, color: "var(--muted)" }}>Attachments</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {task.files.map((f, i) => (
                            <a key={i} href={`http://localhost:5000${f.url}`} target="_blank" rel="noopener noreferrer"
                              style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", border: "1px solid var(--border)", borderRadius: 8, color: "var(--accent)", textDecoration: "none", fontSize: 13, fontWeight: 600, background: "rgba(79,110,247,.05)" }}>
                              📎 Download {f.name}
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="card" style={{ padding: 24 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                      <div style={{ fontFamily: "var(--syne)", fontSize: 14, fontWeight: 700 }}>Progress</div>
                    {user?.role === "employee" && (
                      <button onClick={() => setEditProg(p => !p)} style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}>
                        {editProg ? "Cancel" : "✏️ Update"}
                      </button>
                    )}
                  </div>

                    {editProg ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <input type="range" min={0} max={100} step={5} value={newProg}
                            onChange={e => setNewProg(Number(e.target.value))}
                            style={{ flex: 1, accentColor: "var(--accent)" }}
                          />
                          <span style={{ fontFamily: "var(--syne)", fontSize: 20, fontWeight: 800, color: "var(--accent)", minWidth: 46, textAlign: "right" }}>{newProg}%</span>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          {[0, 25, 50, 75, 100].map(v => (
                            <button key={v} onClick={() => setNewProg(v)} style={{
                              flex: 1, fontSize: 11, fontWeight: 600, padding: "5px 0", borderRadius: 7, cursor: "pointer",
                              border: `1px solid ${newProg === v ? "var(--accent)" : "var(--border)"}`,
                              background: newProg === v ? "var(--accent)" : "transparent",
                              color: newProg === v ? "#fff" : "var(--muted2)", transition: "all .15s",
                            }}>{v}%</button>
                          ))}
                        </div>
                        <button onClick={saveProg} className="btn btnPrimary btnSm" style={{ alignSelf: "flex-end" }}>
                          Save
                        </button>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                          <span style={{ fontSize: 12, color: "var(--muted2)" }}>Completion</span>
                          <span style={{ fontFamily: "var(--syne)", fontSize: 22, fontWeight: 800, color: task.progress === 100 ? "var(--green)" : "var(--accent)" }}>
                            {task.progress}%
                          </span>
                        </div>
                        <div className="progressTrack" style={{ height: 10 }}>
                          <div className="progressFill" style={{ width: `${task.progress}%`, background: task.progress === 100 ? "var(--green)" : "linear-gradient(90deg,var(--accent),var(--accent2))" }} />
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
                          <span style={{ fontSize: 11, color: "var(--muted)" }}>⏱ {task.estimatedHours || 0}h estimated</span>
                          {task.progress === 100 && <span style={{ fontSize: 11, color: "var(--green)", fontWeight: 700 }}>✓ Complete</span>}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {tab === "comments" && (
                <div className="fadeIn" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {task.comments.map(c => (
                    <div key={c._id} className="comment">
                      <Avatar name={c.author.name} color={c.author.color} size={34} />
                      <div className="commentBubble">
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                          <span className="commentAuthor" style={{ color: c.author.color }}>{c.author.name}</span>
                          <span className="commentTime">{c.createdAt}</span>
                        </div>
                        <p className="commentText">{c.text}</p>
                      </div>
                    </div>
                  ))}

                  <div className="comment" style={{ marginTop: 8 }}>
                    <div style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, background: "linear-gradient(135deg,var(--accent),var(--accent2))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "#fff", fontFamily: "var(--syne)" }}>
                      {initials}
                    </div>
                    <div style={{ flex: 1 }}>
                      <textarea className="formControl" rows={3} placeholder="Add a comment…"
                        value={comment} onChange={e => setComment(e.target.value)}
                      />
                      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                        <button onClick={postComment} disabled={!comment.trim()} className="btn btnPrimary btnSm">
                          Post Comment
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === "history" && (
                <div className="fadeIn">
                  {task.history.length === 0 ? (
                    <div style={{ fontSize: 13, color: "var(--muted2)", textAlign: "center", padding: "40px 0" }}>No history yet.</div>
                  ) : task.history.map((h, i) => (
                    <div key={i} className="histItem">
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <div className="histDot" />
                        {i < task.history.length - 1 && <div className="histLine" />}
                      </div>
                      <div style={{ paddingBottom: i < task.history.length - 1 ? 10 : 0 }}>
                        <div className="histAction">{h.action}</div>
                        <div className="histMeta">by <strong>{h.actor}</strong> · {h.time}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="card fadeUp" style={{ padding: 20 }}>
                <div style={{ fontFamily: "var(--syne)", fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Task Info</div>
                {/* ✅ FIX: safe rendering for assignee and createdBy */}
                {[["Assignee", task.assignee], ["Created by", task.createdBy]].map(([l, p]) => (
                  p ? (
                    <div key={l} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                      <Avatar name={p.name || "?"} color={p.color || "#6b7280"} size={28} />
                      <div>
                        <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".05em", fontWeight: 700 }}>{l}</div>
                        <div style={{ fontSize: 12, fontWeight: 600 }}>{p.name || "Unknown"}</div>
                      </div>
                    </div>
                  ) : null
                ))}
                <div style={{ height: 1, background: "var(--border)", margin: "12px 0" }} />
                {[
                  ["Due Date", `📅 ${new Date(task.due).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`, dueMeta.color],
                  ["Created", `🗓 ${new Date(task.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`, "var(--muted2)"],
                  ["Estimated", `⏱ ${task.estimatedHours || 0}h`, "var(--muted2)"],
                ].map(([l, v, c]) => (
                  <div key={l} style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".05em", fontWeight: 700, marginBottom: 2 }}>{l}</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: c }}>{v}</div>
                  </div>
                ))}
              </div>

              {(dl <= 2 || task.status === "Overdue") && (
                <div className="fadeUp" style={{ background: `${dueMeta.color}10`, border: `1px solid ${dueMeta.color}30`, borderRadius: "var(--r)", padding: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: dueMeta.color, marginBottom: 4 }}>
                    {dl < 0 ? "⚠ Task Overdue" : "🔥 Due Soon"}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--muted2)" }}>{dueMeta.text}</div>
                </div>
              )}

              <div className="card fadeUp" style={{ padding: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted2)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 10 }}>Tags</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {task.tags.map(t => (
                    <span key={t} style={{ fontSize: 11, fontWeight: 600, color: "var(--accent)", background: "rgba(79,110,247,.1)", border: "1px solid rgba(79,110,247,.2)", padding: "3px 10px", borderRadius: 99 }}>{t}</span>
                  ))}
                </div>
              </div>

              {(user?.role === "admin" || user?.role === "manager") && (
                <div className="card fadeUp" style={{ padding: 16, borderColor: "rgba(239,68,68,.2)" }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: "var(--red)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 10 }}>Danger Zone</div>
                  <button className="btn btnDanger btnSm" style={{ width: "100%", justifyContent: "center" }}
                    onClick={async () => {
                      if (window.confirm("Delete this task? This cannot be undone.")) {
                        try {
                          await tasksAPI.delete(id);
                          addToast("Task deleted", "", "success");
                          handleBack();
                        } catch (err) { addToast("Error", err.message, "error"); }
                      }
                    }}
                  >
                    🗑 Delete Task
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}