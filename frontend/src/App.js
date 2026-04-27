import { useState, useEffect } from "react";
import axios from "axios";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const API = "https://smart-ngo.onrender.com";

const categoryIcons = {
  water: "💧",
  medical: "🏥",
  food: "🍱",
  electricity: "⚡",
  other: "📋"
};

const urgencyColors = {
  high: { border: "#e53935", bg: "#fdecea", badge: "#e53935" },
  medium: { border: "#fb8c00", bg: "#fff3e0", badge: "#fb8c00" },
  low: { border: "#43a047", bg: "#e8f5e9", badge: "#43a047" }
};

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [activePage, setActivePage] = useState("dashboard");
  const [taskText, setTaskText] = useState("");
  const [taskLocation, setTaskLocation] = useState("");
  const [taskSource, setTaskSource] = useState("NGO");
  const [volName, setVolName] = useState("");
  const [volLocation, setVolLocation] = useState("");
  const [volSkills, setVolSkills] = useState("");
  const [matches, setMatches] = useState({});
  const [toast, setToast] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: "assistant", text: "Hi! I'm your NGO assistant. Ask me anything about tasks, volunteers, or resources." }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    const [t, v] = await Promise.all([
      axios.get(`${API}/api/tasks`),
      axios.get(`${API}/api/volunteers`)
    ]);
    const order = { high: 0, medium: 1, low: 2 };
    setTasks(t.data.sort((a, b) => order[a.urgency] - order[b.urgency]));
    setVolunteers(v.data);
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  async function submitTask() {
    if (!taskText || !taskLocation) return showToast("Fill all task fields");
    await axios.post(`${API}/api/tasks`, { text: taskText, location: taskLocation, source: taskSource });
    setTaskText(""); setTaskLocation("");
    showToast("✅ Task submitted");
    loadData();
  }

  async function submitVolunteer() {
    if (!volName || !volLocation || !volSkills) return showToast("Fill all volunteer fields");
    const skills = volSkills.split(",").map(s => s.trim().toLowerCase());
    await axios.post(`${API}/api/volunteers`, { name: volName, location: volLocation, skills, availability: true });
    setVolName(""); setVolLocation(""); setVolSkills("");
    showToast("✅ Volunteer registered");
    loadData();
  }

  async function approveTask(id) {
    await axios.patch(`${API}/api/tasks/${id}/approve`);
    showToast("✅ Task approved");
    loadData();
  }

  async function rejectTask(id) {
    await axios.patch(`${API}/api/tasks/${id}/reject`);
    showToast("❌ Task rejected");
    loadData();
  }

  async function matchVolunteers(id) {
    const res = await axios.get(`${API}/api/tasks/${id}/match`);
    setMatches(prev => ({ ...prev, [id]: res.data.matches }));
  }

  async function assignVolunteer(taskId, volunteerId, volunteerName) {
    await axios.patch(`${API}/api/tasks/${taskId}/assign`, { volunteerId, volunteerName });
    showToast(`✅ Assigned to ${volunteerName}`);
    loadData();
  }

  function getRecommendedAction() {
    const urgentTask = tasks.find(t => t.status === "pending" || t.status === "approved");
    if (!urgentTask) return null;
    const availableVols = volunteers.filter(v => v.availability);
    if (availableVols.length === 0) return null;
    const skillMatch = availableVols.find(v => {
      const skills = typeof v.skills === "string" ? JSON.parse(v.skills) : v.skills;
      return skills.includes(urgentTask.category);
    });
    const recommended = skillMatch || availableVols[0];
    return { task: urgentTask, volunteer: recommended };
  }

  async function sendChat() {
    if (!chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setChatLoading(true);

    const context = `
You are an AI assistant for an NGO dashboard system.
Current data:
- Total tasks: ${tasks.length}
- Pending tasks: ${tasks.filter(t => t.status === "pending").length}
- Approved tasks: ${tasks.filter(t => t.status === "approved").length}
- Rejected tasks: ${tasks.filter(t => t.status === "rejected").length}
- High urgency tasks: ${tasks.filter(t => t.urgency === "high").length}
- Medium urgency tasks: ${tasks.filter(t => t.urgency === "medium").length}
- Low urgency tasks: ${tasks.filter(t => t.urgency === "low").length}
- Total volunteers: ${volunteers.length}
- Task categories: ${[...new Set(tasks.map(t => t.category))].join(", ")}
- Task locations: ${[...new Set(tasks.map(t => t.location))].join(", ")}
- Recent tasks: ${tasks.slice(0, 5).map(t => t.text).join("; ")}
Answer helpfully and concisely.
    `;

    try {
      const res = await axios.post(`${API}/api/chat`, { message: userMsg, context });
      setChatMessages(prev => [...prev, { role: "assistant", text: res.data.reply }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { role: "assistant", text: "Sorry, I could not process that." }]);
    }
    setChatLoading(false);
  }

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "Segoe UI, Arial, sans-serif", background: "#f0f4f8" }}>

      {/* Sidebar */}
      <div style={{ width: 220, background: "white", boxShadow: "2px 0 8px rgba(0,0,0,0.08)", display: "flex", flexDirection: "column", padding: "20px 0" }}>
        <div style={{ padding: "0 20px 20px", borderBottom: "1px solid #eee" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 40, height: 40, background: "#00897b", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>🏥</div>
            <div>
              <div style={{ fontWeight: "bold", fontSize: 14, color: "#00897b" }}>Smart Resource</div>
              <div style={{ fontSize: 12, color: "#888" }}>NGO Dashboard</div>
            </div>
          </div>
        </div>

        <div style={{ padding: "20px 0", flex: 1 }}>
          {[
            { id: "dashboard", icon: "🏠", label: "Dashboard" },
            { id: "tasks", icon: "📋", label: "Tasks" },
            { id: "volunteers", icon: "👥", label: "Volunteers" },
            { id: "reports", icon: "📊", label: "Reports" },
            { id: "map", icon: "🗺️", label: "Map View" },
          ].map(item => (
            <div key={item.id} onClick={() => setActivePage(item.id)}
              style={{
                padding: "12px 20px", display: "flex", alignItems: "center", gap: 12,
                cursor: "pointer", borderRadius: "0 24px 24px 0", marginRight: 16,
                background: activePage === item.id ? "#e0f2f1" : "transparent",
                color: activePage === item.id ? "#00897b" : "#555",
                fontWeight: activePage === item.id ? "bold" : "normal",
                fontSize: 14
              }}>
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>

        <div style={{ padding: 16, margin: "0 12px", background: "#e0f2f1", borderRadius: 12, textAlign: "center" }}>
          <div style={{ fontSize: 28 }}>🤝</div>
          <div style={{ fontSize: 12, color: "#00897b", fontWeight: "bold", marginTop: 4 }}>Together, we create</div>
          <div style={{ fontSize: 12, color: "#00897b" }}>a better tomorrow.</div>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, overflowY: "auto" }}>

        {/* Top Bar */}
        <div style={{ background: "white", padding: "12px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 4px rgba(0,0,0,0.06)" }}>
          <div style={{ fontWeight: "bold", color: "#333", fontSize: 16 }}>
            {activePage === "dashboard" && "Dashboard"}
            {activePage === "tasks" && "Tasks Management"}
            {activePage === "volunteers" && "Volunteers Management"}
            {activePage === "reports" && "Reports"}
            {activePage === "map" && "Map View"}
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button onClick={loadData} style={{ background: "#00897b", color: "white", border: "none", padding: "8px 16px", borderRadius: 8, cursor: "pointer", fontWeight: "bold", fontSize: 13 }}>
              🔄 Refresh
            </button>
            <div style={{ width: 36, height: 36, background: "#00897b", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: "bold" }}>A</div>
            <span style={{ fontSize: 14, color: "#555" }}>Admin User</span>
          </div>
        </div>

        <div style={{ padding: 24 }}>

          {/* Dashboard Page */}
          {activePage === "dashboard" && (
            <>
              {/* Hero Banner */}
              <div style={{ background: "linear-gradient(135deg, #e0f2f1 0%, #b2dfdb 100%)", borderRadius: 16, padding: "32px 40px", marginBottom: 24, position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", right: 40, top: 0, bottom: 0, display: "flex", alignItems: "center", fontSize: 80, opacity: 0.3 }}>🏥</div>
                <div style={{ fontSize: 28, fontWeight: "bold", color: "#004d40" }}>Smart Resource Allocation</div>
                <div style={{ fontSize: 18, color: "#00897b", fontWeight: "600", marginTop: 4 }}>NGO Dashboard</div>
                <div style={{ marginTop: 12, color: "#00695c", fontStyle: "italic", fontSize: 14 }}>
                  "Service is the greatest religion, and humanity is our identity."
                </div>
                <div style={{ marginTop: 4, color: "#00897b" }}>━━━ ❤️ ━━━</div>
              </div>

              {/* Recommended Action Banner */}
              {(() => {
                const rec = getRecommendedAction();
                if (!rec) return null;
                return (
                  <div style={{ background: "linear-gradient(135deg, #e53935, #c62828)", borderRadius: 12, padding: "16px 24px", marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 4px 12px rgba(229,57,53,0.3)" }}>
                    <div>
                      <div style={{ color: "white", fontWeight: "bold", fontSize: 13, opacity: 0.85, marginBottom: 4 }}>
                        🚨 RECOMMENDED ACTION — TOP PRIORITY
                      </div>
                      <div style={{ color: "white", fontWeight: "bold", fontSize: 16 }}>
                        Assign <span style={{ background: "rgba(255,255,255,0.2)", padding: "2px 10px", borderRadius: 8 }}>👤 {rec.volunteer.name}</span> to <span style={{ background: "rgba(255,255,255,0.2)", padding: "2px 10px", borderRadius: 8 }}>📋 {rec.task.text.slice(0, 40)}...</span> NOW
                      </div>
                      <div style={{ color: "rgba(255,255,255,0.8)", fontSize: 12, marginTop: 6 }}>
                        📍 {rec.task.location} &nbsp;|&nbsp; 🏷️ {rec.task.category} &nbsp;|&nbsp; ⚡ {rec.task.urgency.toUpperCase()} urgency
                      </div>
                    </div>
                    <button
                      onClick={() => assignVolunteer(rec.task.id, rec.volunteer.id, rec.volunteer.name)}
                      style={{ background: "white", color: "#e53935", border: "none", padding: "10px 20px", borderRadius: 10, fontWeight: "bold", cursor: "pointer", fontSize: 14, whiteSpace: "nowrap" }}>
                      🚀 Assign Now
                    </button>
                  </div>
                );
              })()}

              {/* Stats */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
                {[
                  { label: "Total Tasks", value: tasks.length, icon: "📋", color: "#00897b" },
                  { label: "Pending", value: tasks.filter(t => t.status === "pending").length, icon: "⏳", color: "#fb8c00" },
                  { label: "Approved", value: tasks.filter(t => t.status === "approved").length, icon: "✅", color: "#43a047" },
                  { label: "Volunteers", value: volunteers.length, icon: "👥", color: "#7b1fa2" }
                ].map((s, i) => (
                  <div key={i} style={{ background: "white", borderRadius: 12, padding: 20, textAlign: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
                    <div style={{ fontSize: 28 }}>{s.icon}</div>
                    <div style={{ fontSize: 32, fontWeight: "bold", color: s.color, marginTop: 4 }}>{s.value}</div>
                    <div style={{ fontSize: 13, color: "#888", marginTop: 2 }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Task List */}
              <div style={{ fontWeight: "bold", fontSize: 16, color: "#333", marginBottom: 16 }}>📋 All Tasks (sorted by urgency)</div>

              {tasks.map(task => (
                <div key={task.id} style={{ background: "white", borderRadius: 12, padding: 16, marginBottom: 12, boxShadow: "0 2px 8px rgba(0,0,0,0.06)", borderLeft: `5px solid ${urgencyColors[task.urgency].border}`, display: "flex", alignItems: "flex-start", gap: 16 }}>
                  <div style={{ width: 40, height: 40, background: urgencyColors[task.urgency].bg, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>
                    {categoryIcons[task.category]}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div style={{ fontWeight: "bold", fontSize: 14, color: "#333" }}>{task.text}</div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <span style={{ background: task.source === "NGO" ? "#00897b" : "#7b1fa2", color: "white", padding: "2px 10px", borderRadius: 12, fontSize: 11, fontWeight: "bold" }}>{task.source}</span>
                        <span style={{ background: urgencyColors[task.urgency].badge, color: "white", padding: "2px 10px", borderRadius: 12, fontSize: 11, fontWeight: "bold" }}>{task.urgency.toUpperCase()}</span>
                        <span style={{ background: task.status === "approved" ? "#43a047" : task.status === "rejected" ? "#e53935" : task.status === "assigned" ? "#1a73e8" : "#9e9e9e", color: "white", padding: "2px 10px", borderRadius: 12, fontSize: 11, fontWeight: "bold" }}>{task.status.toUpperCase()}</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                      📍 {task.location} &nbsp;|&nbsp; {categoryIcons[task.category]} {task.category} &nbsp;|&nbsp; 🛡️ Trust: {task.trust_score}
                      {task.assigned_to && <span style={{ color: "#1a73e8", marginLeft: 8 }}>👤 Assigned to: {task.assigned_to}</span>}
                    </div>
                    <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                      {task.source === "AI" && task.status === "pending" && (
                        <>
                          <button onClick={() => approveTask(task.id)} style={{ background: "#43a047", color: "white", border: "none", padding: "6px 14px", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: "bold" }}>✅ Approve</button>
                          <button onClick={() => rejectTask(task.id)} style={{ background: "#e53935", color: "white", border: "none", padding: "6px 14px", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: "bold" }}>❌ Reject</button>
                        </>
                      )}
                      {task.status !== "rejected" && task.status !== "assigned" && (
                        <button onClick={() => matchVolunteers(task.id)} style={{ background: "#00897b", color: "white", border: "none", padding: "6px 14px", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: "bold" }}>👥 Match Volunteers</button>
                      )}
                    </div>

                    {matches[task.id] && (
                      <div style={{ marginTop: 10, background: "#f5f5f5", borderRadius: 8, padding: 12 }}>
                        <div style={{ fontWeight: "bold", fontSize: 12, marginBottom: 8 }}>Top Volunteer Matches:</div>
                        {matches[task.id].map((m, i) => (
                          <div key={i} style={{ background: "#e0f2f1", borderRadius: 8, padding: 8, marginBottom: 6 }}>
                            <div style={{ fontSize: 12, fontWeight: "bold", color: "#00897b" }}>#{i + 1} {m.volunteer.name} — Score: {m.score}</div>
                            <div style={{ fontSize: 11, color: "#666" }}>📍 {m.volunteer.location} | Skills: {Array.isArray(m.volunteer.skills) ? m.volunteer.skills.join(", ") : m.volunteer.skills}</div>
                            <div style={{ fontSize: 11, color: "#666" }}>💡 {m.reasons.join(" · ")}</div>
                            <button onClick={() => assignVolunteer(task.id, m.volunteer.id, m.volunteer.name)}
                              style={{ marginTop: 6, background: "#00897b", color: "white", border: "none", padding: "4px 12px", borderRadius: 6, cursor: "pointer", fontSize: 11, fontWeight: "bold" }}>
                              🚀 Assign This Volunteer
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Tasks Page */}
          {activePage === "tasks" && (
            <div style={{ background: "white", borderRadius: 12, padding: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
              <div style={{ fontWeight: "bold", fontSize: 16, marginBottom: 16, color: "#333" }}>➕ Report New Task</div>
              <input value={taskText} onChange={e => setTaskText(e.target.value)} placeholder="Describe the issue..." style={inputStyle} />
              <input value={taskLocation} onChange={e => setTaskLocation(e.target.value)} placeholder="Location (e.g. Virar West)" style={inputStyle} />
              <select value={taskSource} onChange={e => setTaskSource(e.target.value)} style={inputStyle}>
                <option value="NGO">NGO Reported</option>
                <option value="AI">AI Detected</option>
              </select>
              <button onClick={submitTask} style={btnGreen}>Submit Task</button>
            </div>
          )}

          {/* Volunteers Page */}
          {activePage === "volunteers" && (
            <div>
              <div style={{ background: "white", borderRadius: 12, padding: 24, marginBottom: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                <div style={{ fontWeight: "bold", fontSize: 16, marginBottom: 16, color: "#333" }}>🙋 Register Volunteer</div>
                <input value={volName} onChange={e => setVolName(e.target.value)} placeholder="Volunteer name" style={inputStyle} />
                <input value={volLocation} onChange={e => setVolLocation(e.target.value)} placeholder="Location" style={inputStyle} />
                <input value={volSkills} onChange={e => setVolSkills(e.target.value)} placeholder="Skills (e.g. water, medical, food)" style={inputStyle} />
                <button onClick={submitVolunteer} style={btnGreen}>Register Volunteer</button>
              </div>

              <div style={{ background: "white", borderRadius: 12, padding: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                <div style={{ fontWeight: "bold", fontSize: 16, marginBottom: 16 }}>All Volunteers ({volunteers.length})</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                  {volunteers.map(v => (
                    <div key={v.id} style={{ background: "#f9f9f9", borderRadius: 10, padding: 14, border: "1px solid #eee" }}>
                      <div style={{ fontWeight: "bold", color: "#00897b" }}>👤 {v.name}</div>
                      <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>📍 {v.location}</div>
                      <div style={{ fontSize: 12, color: "#888", marginTop: 2 }}>🛠️ {typeof v.skills === "string" ? JSON.parse(v.skills).join(", ") : v.skills.join(", ")}</div>
                      <div style={{ marginTop: 6 }}>
                        <span style={{ background: v.availability ? "#43a047" : "#e53935", color: "white", padding: "2px 8px", borderRadius: 10, fontSize: 11 }}>
                          {v.availability ? "Available" : "Unavailable"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Reports Page */}
          {activePage === "reports" && (
            <div style={{ background: "white", borderRadius: 12, padding: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
              <div style={{ fontWeight: "bold", fontSize: 16, marginBottom: 20 }}>📊 System Reports</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16 }}>
                {[
                  { label: "Water Tasks", value: tasks.filter(t => t.category === "water").length, color: "#1a73e8" },
                  { label: "Medical Tasks", value: tasks.filter(t => t.category === "medical").length, color: "#e53935" },
                  { label: "Food Tasks", value: tasks.filter(t => t.category === "food").length, color: "#fb8c00" },
                  { label: "Electricity Tasks", value: tasks.filter(t => t.category === "electricity").length, color: "#fdd835" },
                  { label: "High Urgency", value: tasks.filter(t => t.urgency === "high").length, color: "#e53935" },
                  { label: "Medium Urgency", value: tasks.filter(t => t.urgency === "medium").length, color: "#fb8c00" },
                  { label: "Low Urgency", value: tasks.filter(t => t.urgency === "low").length, color: "#43a047" },
                  { label: "AI Detected Tasks", value: tasks.filter(t => t.source === "AI").length, color: "#9c27b0" },
                ].map((r, i) => (
                  <div key={i} style={{ background: "#f9f9f9", borderRadius: 10, padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontSize: 14, color: "#555" }}>{r.label}</div>
                    <div style={{ fontSize: 24, fontWeight: "bold", color: r.color }}>{r.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Map Page */}
          {activePage === "map" && (
            <div>
              <div style={{ fontWeight: "bold", fontSize: 16, marginBottom: 16, color: "#333" }}>🗺️ Task & Volunteer Map</div>

              <div style={{ display: "flex", gap: 16, marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <span style={{ background: "#e53935", width: 12, height: 12, borderRadius: "50%", display: "inline-block" }}></span> High Urgency Task
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <span style={{ background: "#fb8c00", width: 12, height: 12, borderRadius: "50%", display: "inline-block" }}></span> Medium Urgency Task
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <span style={{ background: "#43a047", width: 12, height: 12, borderRadius: "50%", display: "inline-block" }}></span> Low Urgency Task
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <span style={{ background: "#1a73e8", width: 12, height: 12, borderRadius: "50%", display: "inline-block" }}></span> Volunteer
                </div>
              </div>

              <div style={{ borderRadius: 12, overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.1)", height: 500 }}>
                <MapContainer center={[19.4256, 72.8200]} zoom={11} style={{ height: "100%", width: "100%" }}>
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OpenStreetMap contributors'
                  />

                  {tasks.filter(t => t.lat && t.lng).map(task => (
                    <Marker key={task.id} position={[task.lat, task.lng]}
                      icon={L.divIcon({
                        className: '',
                        html: `<div style="background:${task.urgency === 'high' ? '#e53935' : task.urgency === 'medium' ? '#fb8c00' : '#43a047'};width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)">${categoryIcons[task.category]}</div>`,
                        iconSize: [28, 28],
                        iconAnchor: [14, 14]
                      })}>
                      <Popup>
                        <div style={{ minWidth: 200 }}>
                          <div style={{ fontWeight: "bold", marginBottom: 4 }}>{task.text}</div>
                          <div style={{ fontSize: 12, color: "#666" }}>📍 {task.location}</div>
                          <div style={{ fontSize: 12, color: "#666" }}>🏷️ {task.category}</div>
                          <div style={{ fontSize: 12, marginTop: 4, display: "flex", gap: 4 }}>
                            <span style={{ background: task.urgency === "high" ? "#e53935" : task.urgency === "medium" ? "#fb8c00" : "#43a047", color: "white", padding: "2px 8px", borderRadius: 8, fontSize: 11 }}>{task.urgency.toUpperCase()}</span>
                            <span style={{ background: task.status === "approved" ? "#43a047" : task.status === "rejected" ? "#e53935" : "#9e9e9e", color: "white", padding: "2px 8px", borderRadius: 8, fontSize: 11 }}>{task.status.toUpperCase()}</span>
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}

                  {volunteers.filter(v => v.lat && v.lng).map(v => (
                    <Marker key={v.id} position={[v.lat, v.lng]}
                      icon={L.divIcon({
                        className: '',
                        html: `<div style="background:#1a73e8;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)">👤</div>`,
                        iconSize: [28, 28],
                        iconAnchor: [14, 14]
                      })}>
                      <Popup>
                        <div style={{ minWidth: 180 }}>
                          <div style={{ fontWeight: "bold", marginBottom: 4 }}>👤 {v.name}</div>
                          <div style={{ fontSize: 12, color: "#666" }}>📍 {v.location}</div>
                          <div style={{ fontSize: 12, color: "#666" }}>🛠️ {typeof v.skills === "string" ? JSON.parse(v.skills).join(", ") : v.skills.join(", ")}</div>
                          <div style={{ marginTop: 4 }}>
                            <span style={{ background: v.availability ? "#43a047" : "#e53935", color: "white", padding: "2px 8px", borderRadius: 8, fontSize: 11 }}>{v.availability ? "Available" : "Unavailable"}</span>
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}

                </MapContainer>
              </div>

              <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
                {[...new Set(tasks.map(t => t.location))].map(loc => (
                  <div key={loc} style={{ background: "white", borderRadius: 10, padding: 12, textAlign: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.06)" }}>
                    <div style={{ fontWeight: "bold", color: "#00897b", fontSize: 14 }}>📍 {loc}</div>
                    <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>{tasks.filter(t => t.location === loc).length} tasks</div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Chat Button */}
      <button onClick={() => setChatOpen(!chatOpen)} style={{ position: "fixed", bottom: 24, right: 24, width: 56, height: 56, borderRadius: "50%", background: "#00897b", color: "white", border: "none", fontSize: 24, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,0.2)", zIndex: 1000 }}>
        💬
      </button>

      {/* Chat Box */}
      {chatOpen && (
        <div style={{ position: "fixed", bottom: 90, right: 24, width: 360, height: 480, background: "white", borderRadius: 16, boxShadow: "0 8px 32px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", zIndex: 1000 }}>
          <div style={{ background: "#00897b", color: "white", padding: "14px 16px", borderRadius: "16px 16px 0 0", fontWeight: "bold" }}>
            🤖 NGO AI Assistant
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            {chatMessages.map((msg, i) => (
              <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{ maxWidth: "80%", padding: "10px 14px", borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px", background: msg.role === "user" ? "#00897b" : "#f0f4f8", color: msg.role === "user" ? "white" : "#333", fontSize: 13 }}>
                  {msg.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div style={{ background: "#f0f4f8", padding: "10px 14px", borderRadius: "16px 16px 16px 4px", fontSize: 13, color: "#888" }}>Thinking...</div>
              </div>
            )}
          </div>
          <div style={{ padding: 12, borderTop: "1px solid #eee", display: "flex", gap: 8 }}>
            <input value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => e.key === "Enter" && sendChat()} placeholder="Ask anything..." style={{ flex: 1, padding: "8px 12px", border: "1px solid #ddd", borderRadius: 8, fontSize: 13, outline: "none" }} />
            <button onClick={sendChat} style={{ background: "#00897b", color: "white", border: "none", padding: "8px 14px", borderRadius: 8, cursor: "pointer", fontWeight: "bold" }}>Send</button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", bottom: 24, left: "50%", transform: "translateX(-50%)", background: "#333", color: "white", padding: "12px 24px", borderRadius: 8, fontSize: 14, zIndex: 9999 }}>
          {toast}
        </div>
      )}

    </div>
  );
}

const inputStyle = {
  width: "100%", padding: "10px 12px", marginBottom: 12,
  border: "1px solid #ddd", borderRadius: 8, fontSize: 14,
  boxSizing: "border-box", outline: "none"
};

const btnGreen = {
  width: "100%", padding: 12, background: "#00897b",
  color: "white", border: "none", borderRadius: 8,
  fontSize: 14, fontWeight: "bold", cursor: "pointer"
};
