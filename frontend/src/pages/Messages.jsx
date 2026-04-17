// src/pages/Messages.jsx
import { useState, useEffect, useRef } from "react";
import Sidebar from "../components/Sidebar";
import Navbar  from "../components/Navbar";
import { useAuth, useToast } from "../App";
import { messagesAPI } from "../services/api";
import "../styles/dashboard.css";

const COLORS = ["#4f6ef7","#7c3aed","#10b981","#f59e0b","#06b6d4","#ef4444","#ec4899"];
const colorFor = str => COLORS[(str?.charCodeAt(0) || 0) % COLORS.length];

function Avatar({ name="?", size=30 }) {
  const initials = name.split(" ").map(n=>n[0]).join("").toUpperCase().slice(0,2);
  const c = colorFor(name);
  return (
    <div style={{ width:size, height:size, borderRadius:"50%", flexShrink:0, background:`linear-gradient(135deg,${c}cc,${c}44)`, border:`1.5px solid ${c}55`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:size*.34, fontWeight:800, color:c, fontFamily:"var(--syne)" }}>
      {initials}
    </div>
  );
}

function fmtTime(d) {
  const date = new Date(d);
  const now   = new Date();
  const diff  = now - date;
  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
  if (diff < 86400000) return date.toLocaleTimeString("en-US",{hour:"2-digit",minute:"2-digit"});
  return date.toLocaleDateString("en-US",{month:"short",day:"numeric"});
}

export default function Messages() {
  const { user }     = useAuth();
  const { addToast } = useToast();
  const [collapsed, setCollapsed] = useState(false);
  const [tab,       setTab]       = useState("inbox");  // inbox | sent | compose
  const [inbox,     setInbox]     = useState([]);
  const [sent,      setSent]      = useState([]);
  const [recipients,setRecipients]= useState([]);
  const [loading,   setLoading]   = useState(true);
  const [selected,  setSelected]  = useState(null);  // opened message
  const [compose, setCompose] = useState({ to:"", subject:"", body:"" });
  const [sending,   setSending]   = useState(false);
  const [notifications, setNotifications] = useState([]);
  
  const [recipientSearch, setRecipientSearch] = useState("");
  const [showRecipients, setShowRecipients] = useState(false);
  const filteredRecipients = recipients.filter(r => 
    (r.name || "").toLowerCase().includes(recipientSearch.toLowerCase()) ||
    (r.email || "").toLowerCase().includes(recipientSearch.toLowerCase()) ||
    (r.employeeId || "").toLowerCase().includes(recipientSearch.toLowerCase())
  );
  const selectedRecipientData = recipients.find(r => r._id === compose.to);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const [i, s, r] = await Promise.all([messagesAPI.inbox(), messagesAPI.sent(), messagesAPI.recipients()]);
      setInbox(Array.isArray(i) ? i : []);
      setSent(Array.isArray(s) ? s : []);
      setRecipients(Array.isArray(r) ? r : []);

      if (user) {
        const storageKey = `message_notifications_${user._id}`;
        const seenIds = JSON.parse(localStorage.getItem(storageKey) || "[]");
        const unreadMsgs = (Array.isArray(i) ? i : []).filter(m => !m.read && !seenIds.includes(m._id));

        if (unreadMsgs.length > 0) {
          const notifItems = unreadMsgs.map(m => ({
            id: m._id,
            title: "New Message",
            message: `From ${m.senderName || m.sender}: "${m.body?.substring(0, 50)}..."`,
            time: new Date(m.createdAt).toLocaleDateString(),
            unread: true,
          }));
          setNotifications(notifItems);
          localStorage.setItem(storageKey, JSON.stringify([...seenIds, ...unreadMsgs.map(m => m._id)]));
        }
      }
    } catch (err) { addToast("Error", err.message, "error"); }
    finally { setLoading(false); }
  }

  const openMessage = async msg => {
    setSelected(msg);
    // Mark as read if in inbox and unread
    if (!msg.read && tab === "inbox") {
      try {
        await messagesAPI.markRead(msg._id);
        setInbox(prev => prev.map(m => m._id===msg._id ? {...m,read:true} : m));
      } catch(_) {}
    }
  };

  const deleteMsg = async (id, e) => {
    e.stopPropagation();
    try {
      await messagesAPI.delete(id);
      if (tab==="inbox") setInbox(p=>p.filter(m=>m._id!==id));
      else setSent(p=>p.filter(m=>m._id!==id));
      if (selected?._id===id) setSelected(null);
      addToast("Deleted","","success");
    } catch(err) { addToast("Error",err.message,"error"); }
  };

  const send = async () => {
    if (!compose.to || !compose.body.trim()) { addToast("Fill in recipient and body","","error"); return; }
    setSending(true);
    try {
      const msg = await messagesAPI.send({ recipientId: compose.to, subject: compose.subject, body: compose.body });
      setSent(p=>[msg,...p]);
      setCompose({ to:"", subject:"", body:"" });
      setTab("sent");
      addToast("Message sent!","","success");
    } catch(err) { addToast("Error",err.message,"error"); }
    finally { setSending(false); }
  };

  const list = tab==="inbox" ? inbox : sent;
  const unreadCount = inbox.filter(m=>!m.read).length;

  const TABS = [
    { id:"inbox",   label:"Inbox",    count: unreadCount },
    { id:"sent",    label:"Sent",     count: 0 },
    { id:"compose", label:"✏ Compose", count: 0 },
  ];

  return (
    <div className="appShell">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c=>!c)} />
      <main className={`mainContent${collapsed?" collapsed":""}`}>
        <Navbar onToggleSidebar={() => setCollapsed(c=>!c)} notifications={notifications} />
        <div className="pageBody">

          <div className="pageHeader fadeUp" style={{ marginBottom:20 }}>
            <div style={{ fontSize:11, fontWeight:700, color:"var(--accent)", textTransform:"uppercase", letterSpacing:".1em", marginBottom:4 }}>Communication</div>
            <h1 style={{ fontFamily:"var(--syne)", fontSize:26, fontWeight:800 }}>Messages</h1>
            <p style={{ fontSize:13, color:"var(--muted2)", marginTop:4 }}>Communicate with your project team members.</p>
          </div>

          <div className="fadeUp" style={{ display:"grid", gridTemplateColumns:"280px 1fr", gap:16, minHeight:560 }}>

            {/* ── Left Panel ── */}
            <div style={{ display:"flex", flexDirection:"column", gap:0, background:"var(--surface)", border:"1px solid var(--border)", borderRadius:14, overflow:"hidden" }}>
              {/* Tabs */}
              <div style={{ borderBottom:"1px solid var(--border)" }}>
                {TABS.map(t => (
                  <button key={t.id} onClick={() => { setTab(t.id); setSelected(null); }}
                    style={{ width:"100%", padding:"12px 18px", textAlign:"left", fontSize:13, fontWeight:tab===t.id?700:500, color:tab===t.id?"var(--accent)":"var(--muted2)", background:tab===t.id?"rgba(79,110,247,.06)":"transparent", borderBottom:"1px solid var(--border)", display:"flex", justifyContent:"space-between", alignItems:"center", transition:"all .15s" }}>
                    {t.label}
                    {t.count>0 && <span style={{ fontSize:10, fontWeight:800, background:"var(--accent)", color:"#fff", borderRadius:99, padding:"1px 7px" }}>{t.count}</span>}
                  </button>
                ))}
              </div>

              {/* Message list */}
              <div style={{ flex:1, overflowY:"auto" }}>
                {loading ? (
                  <div style={{ padding:20, color:"var(--muted)", fontSize:13, textAlign:"center" }}>Loading…</div>
                ) : tab==="compose" ? (
                  <div style={{ padding:16, fontSize:12, color:"var(--muted2)", textAlign:"center", paddingTop:40 }}>
                    Fill in the form on the right →
                  </div>
                ) : list.length===0 ? (
                  <div style={{ padding:"40px 16px", textAlign:"center" }}>
                    <div style={{ fontSize:32, marginBottom:10 }}>{tab==="inbox"?"📭":"📤"}</div>
                    <div style={{ fontSize:13, color:"var(--muted2)" }}>{tab==="inbox"?"No messages yet":"Nothing sent yet"}</div>
                  </div>
                ) : list.map(m => {
                  const person = tab==="inbox" ? m.senderId : m.recipientId;
                  const name   = typeof person==="object" ? person?.name : "Unknown";
                  const isRead = tab==="sent" || m.read;
                  return (
                    <div key={m._id} onClick={() => openMessage(m)}
                      style={{ padding:"12px 16px", borderBottom:"1px solid var(--border)", cursor:"pointer", background:selected?._id===m._id?"rgba(79,110,247,.07)":!isRead?"rgba(79,110,247,.03)":"transparent", transition:"background .15s" }}
                      onMouseEnter={e=>e.currentTarget.style.background="var(--surface-hover)"}
                      onMouseLeave={e=>e.currentTarget.style.background=selected?._id===m._id?"rgba(79,110,247,.07)":!isRead?"rgba(79,110,247,.03)":"transparent"}>
                      <div style={{ display:"flex", gap:10, alignItems:"flex-start" }}>
                        {!isRead && <div style={{ width:6, height:6, borderRadius:"50%", background:"var(--accent)", flexShrink:0, marginTop:5 }} />}
                        <Avatar name={name} size={28} />
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:2 }}>
                            <span style={{ fontSize:12, fontWeight:isRead?500:700, color:"var(--text)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{name}</span>
                            <div style={{ display:"flex", gap:4, alignItems:"center", flexShrink:0 }}>
                              <span style={{ fontSize:10, color:"var(--muted)" }}>{fmtTime(m.createdAt)}</span>
                              <button onClick={e=>deleteMsg(m._id,e)} style={{ fontSize:11, color:"var(--muted)", background:"none", border:"none", cursor:"pointer", padding:"0 2px" }}
                                onMouseEnter={e=>{e.currentTarget.style.color="var(--red)"}}
                                onMouseLeave={e=>{e.currentTarget.style.color="var(--muted)"}}>×</button>
                            </div>
                          </div>
                          <div style={{ fontSize:11, fontWeight:600, color:"var(--text2)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{m.subject||"(no subject)"}</div>
                          <div style={{ fontSize:11, color:"var(--muted2)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{m.body?.slice(0,60)}…</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Right Panel ── */}
            <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:14, overflow:"hidden", display:"flex", flexDirection:"column" }}>
              {tab==="compose" ? (
                <div style={{ padding:28, display:"flex", flexDirection:"column", gap:16, flex:1 }}>
                  <div style={{ fontFamily:"var(--syne)", fontSize:16, fontWeight:800, marginBottom:4 }}>New Message</div>

                  <div style={{ position: "relative" }}>
                    <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:6 }}>To</label>
                    {!compose.to ? (
                      <div>
                        <input className="formControl" placeholder="Search by name, email, or ID..." value={recipientSearch} onFocus={() => setShowRecipients(true)} onBlur={() => setTimeout(()=>setShowRecipients(false), 200)} onChange={e => {setRecipientSearch(e.target.value); setShowRecipients(true)}} style={{ width: "100%", fontSize: 13 }} />
                        {showRecipients && (
                          <div style={{ position: "absolute", top: 62, width: "100%", maxHeight: 200, overflowY: "auto", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, zIndex: 10, boxShadow: "0 4px 12px rgba(0,0,0,0.15)" }}>
                            {filteredRecipients.length === 0 ? <div style={{ padding: "8px 12px", fontSize: 13, color: "var(--muted2)" }}>No users found</div> : filteredRecipients.map(r => (
                              <div key={r._id}
                                onMouseDown={e => { e.preventDefault(); setCompose(c => ({...c, to: r._id})); setShowRecipients(false); setRecipientSearch(""); }}
                                style={{ padding: "8px 12px", fontSize: 13, cursor: "pointer", borderBottom: "1px solid var(--border)" }}
                                onMouseEnter={e=>e.currentTarget.style.background="var(--bg)"}
                                onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                                <div style={{ fontWeight: 600 }}>{r.name}</div>
                                <div style={{ fontSize: 11, color: "var(--muted2)" }}>{r.email}{r.employeeId ? ` • ID: ${r.employeeId}` : ""}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", border: "1px solid var(--border)", borderRadius: 8, background: "rgba(79,110,247,.08)" }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{selectedRecipientData?.name}</div>
                        <div style={{ fontSize: 11, color: "var(--muted2)" }}>({selectedRecipientData?.email})</div>
                        <button onClick={() => setCompose(c => ({...c, to: ""}))} style={{ marginLeft: "auto", background: "none", border: "none", color: "var(--muted)", cursor: "pointer" }}>✕</button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:6 }}>Subject</label>
                    <input className="formControl" placeholder="Message subject (optional)" value={compose.subject} onChange={e=>setCompose(c=>({...c,subject:e.target.value}))} />
                  </div>

                  <div style={{ flex:1 }}>
                    <label style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".06em", display:"block", marginBottom:6 }}>Message *</label>
                    <textarea className="formControl" rows={10} placeholder="Type your message here…" value={compose.body} onChange={e=>setCompose(c=>({...c,body:e.target.value}))}
                      style={{ resize:"vertical", minHeight:180 }} />
                  </div>

                  <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
                    <button className="btn" onClick={()=>setCompose({to:"",subject:"",body:""})} style={{ border:"1px solid var(--border)" }}>Clear</button>
                    <button className="btn btnPrimary" onClick={send} disabled={sending}>
                      {sending ? "Sending…" : "Send Message →"}
                    </button>
                  </div>
                </div>
              ) : selected ? (
                <div style={{ padding:28, flex:1, overflowY:"auto" }}>
                  <button onClick={()=>setSelected(null)} style={{ fontSize:12, color:"var(--muted2)", marginBottom:20, display:"flex", alignItems:"center", gap:5, background:"none", border:"none", cursor:"pointer" }}>← Back</button>

                  <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:20 }}>
                    <Avatar name={tab==="inbox" ? selected.senderId?.name : selected.recipientId?.name} size={40} />
                    <div>
                      <div style={{ fontFamily:"var(--syne)", fontSize:15, fontWeight:700 }}>
                        {tab==="inbox" ? selected.senderId?.name : selected.recipientId?.name}
                      </div>
                      <div style={{ fontSize:11, color:"var(--muted2)" }}>
                        {tab==="inbox" ? selected.senderId?.email : selected.recipientId?.email} · {fmtTime(selected.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div style={{ fontFamily:"var(--syne)", fontSize:18, fontWeight:800, marginBottom:16 }}>{selected.subject||"(no subject)"}</div>
                  <div style={{ fontSize:14, color:"var(--text2)", lineHeight:1.8, whiteSpace:"pre-wrap", background:"var(--card)", border:"1px solid var(--border)", borderRadius:10, padding:"18px 20px" }}>{selected.body}</div>

                  {selected.projectId && (
                    <div style={{ marginTop:16, fontSize:12, color:"var(--muted2)", padding:"8px 14px", background:"rgba(79,110,247,.06)", border:"1px solid rgba(79,110,247,.15)", borderRadius:8 }}>
                      📁 Related project: <strong style={{ color:"var(--accent)" }}>{selected.projectId?.name}</strong>
                    </div>
                  )}

                  {tab==="inbox" && (
                    <div style={{ marginTop:20 }}>
                      <button className="btn btnPrimary btnSm" onClick={() => { setCompose({ to: selected.senderId?._id, subject:`Re: ${selected.subject||""}`, body:"" }); setTab("compose"); setSelected(null); }}>
                        ↩ Reply
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", color:"var(--muted2)", gap:12 }}>
                  <div style={{ fontSize:48 }}>✉</div>
                  <div style={{ fontSize:14, fontWeight:600 }}>Select a message to read</div>
                  <div style={{ fontSize:12 }}>or <button onClick={()=>setTab("compose")} style={{ color:"var(--accent)", fontWeight:700, background:"none", border:"none", cursor:"pointer" }}>compose a new one</button></div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
