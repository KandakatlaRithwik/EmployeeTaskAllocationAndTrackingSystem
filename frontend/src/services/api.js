// src/services/api.js
const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const token   = () => localStorage.getItem("tf_token");
const headers = (extra = {}) => ({
  "Content-Type": "application/json",
  ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
  ...extra,
});

async function request(method, path, body = null, isFormData = false) {
  const opts = { method, headers: headers() };
  if (isFormData) {
    delete opts.headers["Content-Type"];
    opts.body = body;
  } else if (body) {
    opts.body = JSON.stringify(body);
  }
  const res  = await fetch(`${BASE}${path}`, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || "Request failed");
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ── Auth ─────────────────────────────────────────────── */
export const authAPI = {
  login:          creds   => request("POST", "/auth/login",          creds),
  register:       data    => request("POST", "/auth/register",       data),
  me:             ()      => request("GET",  "/auth/me"),
  forgotPassword: email   => request("POST", "/auth/forgot-password",{ email }),
  resetPasswordOTP: (email, otp, password) => request("POST", "/auth/reset-password-otp", { email, otp, password }),
  resetPassword:  (token, password) => request("POST", "/auth/reset-password", { token, password }),
  logout:         ()      => { localStorage.removeItem("tf_token"); localStorage.removeItem("tf_user"); },
};

/* ── Tasks ────────────────────────────────────────────── */
export const tasksAPI = {
  getAll:       (params = {}) => { const qs = new URLSearchParams(params).toString(); return request("GET", `/tasks${qs ? `?${qs}` : ""}`); },
  getById:      id            => request("GET",    `/tasks/${id}`),
  create:       data          => request("POST",   "/tasks",        data),
  update:       (id, updates) => request("PUT",    `/tasks/${id}`,  updates),
  delete:       id            => request("DELETE", `/tasks/${id}`),
  updateStatus: (id, status)  => request("PATCH",  `/tasks/${id}/status`, { status }),
  addComment:   (id, text)    => request("POST",   `/tasks/${id}/comments`, { text }),
  myTasks:      ()            => request("GET",    "/tasks/my"),
  upload:       formData      => request("POST",   "/upload",       formData, true),
};


/* ── Users ────────────────────────────────────────────── */
export const usersAPI = {
  getAll:  ()         => request("GET",    "/users"),
  getById: id         => request("GET",    `/users/${id}`),
  update:  (id, data) => request("PUT",    `/users/${id}`, data),
  delete:  id         => request("DELETE", `/users/${id}`),
  stats:   id         => request("GET",    `/users/${id}/stats`),
};

/* ── Profile ──────────────────────────────────────────── */
export const profileAPI = {
  getMe:  ()         => request("GET", "/users/me"),
  update: (id, data) => request("PUT", `/users/${id}`, data),
};

/* ── Projects ─────────────────────────────────────────── */
export const projectsAPI = {
  getAll:  ()         => request("GET",    "/projects"),
  getById: id         => request("GET",    `/projects/${id}`),
  create:  data       => request("POST",   "/projects",        data),
  update:  (id, data) => request("PUT",    `/projects/${id}`,  data),
  delete:  id         => request("DELETE", `/projects/${id}`),
  addMember: (id, employeeId) => request("POST", `/projects/${id}/members`, { employeeId }),
};

/* ── Chat ─────────────────────────────────────────────── */
export const chatAPI = {
  getMessages: projectId     => request("GET",  `/chats/${projectId}`),
  sendMessage: (projectId, text) => request("POST", `/chats/${projectId}`, { text }),
};

/* ── Messages ─────────────────────────────────────────── */
export const messagesAPI = {
  inbox:       ()        => request("GET",   "/messages/inbox"),
  sent:        ()        => request("GET",   "/messages/sent"),
  unreadCount: ()        => request("GET",   "/messages/unread-count"),
  recipients:  ()        => request("GET",   "/messages/recipients"),
  send:        data      => request("POST",  "/messages",        data),
  markRead:    id        => request("PATCH", `/messages/${id}/read`),
  delete:      id        => request("DELETE",`/messages/${id}`),
};

/* ── Dashboard ────────────────────────────────────────── */
export const dashboardAPI = {
  adminStats:    () => request("GET", "/dashboard/admin"),
  employeeStats: () => request("GET", "/dashboard/employee"),
};

export default { authAPI, tasksAPI, usersAPI, projectsAPI, messagesAPI, dashboardAPI, profileAPI };
