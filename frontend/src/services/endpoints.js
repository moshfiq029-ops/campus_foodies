import api, { toFormData } from "./api";

/* ---------------------------------- auth --------------------------------- */
export const authApi = {
  login: (payload) => api.post("/auth/login", payload).then((res) => res.data.data),
  register: (payload) => api.post("/auth/register", payload).then((res) => res.data.data),
  me: () => api.get("/auth/me").then((res) => res.data.data.user),
  updateProfile: (payload) => api.patch("/auth/me", payload).then((res) => res.data.data.user),
  // Both return { user, token }: the API re-issues the session token.
  changePassword: (payload) => api.patch("/auth/password", payload).then((res) => res.data.data),
  changeEmail: (payload) => api.patch("/auth/email", payload).then((res) => res.data.data),
  deleteAccount: (payload) => api.delete("/auth/account", { data: payload }).then((res) => res.data),
  authorityCheck: (code) =>
    api.get("/auth/authority-check", { params: { code } }).then((res) => res.data.data.valid),
};

/* ------------------------------- dashboards ------------------------------ */
export const dashboardApi = {
  public: () => api.get("/dashboard/public").then((res) => res.data.data),
  student: () => api.get("/dashboard/student").then((res) => res.data.data),
  owner: () => api.get("/dashboard/owner").then((res) => res.data.data),
  monitoring: () => api.get("/dashboard/monitoring").then((res) => res.data.data),
};

/* ------------------------------ restaurants ------------------------------ */
export const restaurantApi = {
  list: (params) => api.get("/restaurants", { params }).then((res) => res.data.data),
  gates: () => api.get("/restaurants/gates").then((res) => res.data.data.gates),
  get: (id) => api.get(`/restaurants/${id}`).then((res) => res.data.data),
  create: (payload) =>
    api
      .post("/restaurants", toFormData(payload), { headers: { "Content-Type": "multipart/form-data" } })
      .then((res) => res.data.data.restaurant),
  update: (id, payload) =>
    api
      .patch(`/restaurants/${id}`, toFormData(payload), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data.data.restaurant),
  remove: (id) => api.delete(`/restaurants/${id}`).then((res) => res.data),
  updateLocation: (id, payload) =>
    api.patch(`/restaurants/${id}/location`, payload).then((res) => res.data.data.restaurant),
  safety: (id) => api.get(`/restaurants/${id}/safety`).then((res) => res.data.data),
  safetyRecords: (id) => api.get(`/restaurants/${id}/safety-records`).then((res) => res.data.data),
    /* Cover photo (slot "cover") or avatar (slot "profile"). */
    updateCoverPosition: (id, coverPosition) =>
      api
        .patch(`/restaurants/${id}/cover-position`, { cover_position: coverPosition })
        .then((res) => res.data.data.restaurant),
    updateMedia: (id, slot, { file, remove } = {}) => {
      if (remove) {
        return api
          .patch(`/restaurants/${id}/media/${slot}`, { remove: true })
          .then((res) => res.data.data.restaurant);
      }
      const form = new FormData();
      form.append("photo", file);
      return api
        .patch(`/restaurants/${id}/media/${slot}`, form, {
          headers: { "Content-Type": "multipart/form-data" },
        })
        .then((res) => res.data.data.restaurant);
    },
};

/* ---------------------------------- menu --------------------------------- */
export const menuApi = {
  list: (restaurantId, params) =>
    api.get(`/restaurants/${restaurantId}/menu`, { params }).then((res) => res.data.data),
  create: (restaurantId, payload) =>
    api
      .post(`/restaurants/${restaurantId}/menu`, toFormData(payload), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data.data.item),
  update: (id, payload) =>
    api
      .patch(`/menu/${id}`, toFormData(payload), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data.data.item),
  remove: (id) => api.delete(`/menu/${id}`).then((res) => res.data),
};

/* --------------------------------- reviews ------------------------------- */
export const reviewApi = {
  list: (restaurantId) =>
    api.get(`/restaurants/${restaurantId}/reviews`).then((res) => res.data.data.reviews),
  create: (restaurantId, payload) =>
    api.post(`/restaurants/${restaurantId}/reviews`, payload).then((res) => res.data.data),
  update: (id, payload) => api.patch(`/reviews/${id}`, payload).then((res) => res.data.data.review),
  remove: (id) => api.delete(`/reviews/${id}`).then((res) => res.data),
  reply: (id, owner_reply) =>
    api.patch(`/reviews/${id}/reply`, { owner_reply }).then((res) => res.data.data.review),
  moderate: (id, payload) => api.patch(`/reviews/${id}/moderation`, payload).then((res) => res.data),
};

/* -------------------------------- complaints ----------------------------- */
export const complaintApi = {
  list: (params) => api.get("/complaints", { params }).then((res) => res.data.data.complaints),
  stats: () => api.get("/complaints/stats").then((res) => res.data.data),
  get: (id) => api.get(`/complaints/${id}`).then((res) => res.data.data),
  track: (ticketCode) =>
    api.get(`/complaints/track/${encodeURIComponent(ticketCode)}`).then((res) => res.data.data.complaint),
  create: (payload) =>
    api
      .post("/complaints", toFormData(payload), { headers: { "Content-Type": "multipart/form-data" } })
      .then((res) => res.data.data.complaint),
  updateStatus: (id, payload) =>
    api.patch(`/complaints/${id}/status`, payload).then((res) => res.data.data.complaint),
  remove: (id) => api.delete(`/complaints/${id}`).then((res) => res.data),
  addEvidence: (complaintId, payload) =>
    api
      .post(`/complaints/${complaintId}/evidence`, toFormData(payload), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data.data.evidence),
};

/* -------------------------------- inspections ---------------------------- */
export const inspectionApi = {
  list: (params) => api.get("/inspections", { params }).then((res) => res.data.data.inspections),
  get: (id) => api.get(`/inspections/${id}`).then((res) => res.data.data.inspection),
  create: (payload) =>
    api
      .post("/inspections", toFormData(payload), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data.data.inspection),
};

/* --------------------------------- evidence ------------------------------ */
export const evidenceApi = {
  list: (params) => api.get("/evidence", { params }).then((res) => res.data.data.evidence),
  verify: (id, payload) => api.patch(`/evidence/${id}/verify`, payload).then((res) => res.data.data.evidence),
  remove: (id) => api.delete(`/evidence/${id}`).then((res) => res.data),
};

/* ---------------------------------- offers ------------------------------- */
export const offerApi = {
  live: () => api.get("/offers").then((res) => res.data.data.offers),
  listForRestaurant: (restaurantId, params) =>
    api.get(`/restaurants/${restaurantId}/offers`, { params }).then((res) => res.data.data.offers),
  create: (restaurantId, payload) =>
    api.post(`/restaurants/${restaurantId}/offers`, payload).then((res) => res.data.data.offer),
  update: (id, payload) => api.patch(`/offers/${id}`, payload).then((res) => res.data.data.offer),
  remove: (id) => api.delete(`/offers/${id}`).then((res) => res.data),
};

/* -------------------------------- suppliers ------------------------------ */
export const supplierApi = {
  listForRestaurant: (restaurantId) =>
    api.get(`/restaurants/${restaurantId}/suppliers`).then((res) => res.data.data.suppliers),
  listAll: (params) => api.get("/suppliers", { params }).then((res) => res.data.data.suppliers),
  create: (restaurantId, payload) =>
    api.post(`/restaurants/${restaurantId}/suppliers`, payload).then((res) => res.data.data.supplier),
  update: (id, payload) => api.patch(`/suppliers/${id}`, payload).then((res) => res.data.data.supplier),
  audit: (id, payload) => api.patch(`/suppliers/${id}/audit`, payload).then((res) => res.data.data.supplier),
  remove: (id) => api.delete(`/suppliers/${id}`).then((res) => res.data),
};

/* --------------------------------- photos -------------------------------- */
export const photoApi = {
  list: (restaurantId) => api.get(`/restaurants/${restaurantId}/photos`).then((res) => res.data.data.photos),
  upload: (restaurantId, payload) =>
    api
      .post(`/restaurants/${restaurantId}/photos`, toFormData(payload), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => res.data.data.photo),
  remove: (id) => api.delete(`/photos/${id}`).then((res) => res.data),
  moderate: (id, is_approved) => api.patch(`/photos/${id}/approval`, { is_approved }).then((res) => res.data),
};

/* --------------------------------- posts --------------------------------- */
/** Adapts axios upload events to a 0–100 callback. */
const progressHandler = (onProgress) =>
  onProgress
    ? (event) => {
        if (event.total) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    : undefined;

export const postApi = {
  listForRestaurant: (restaurantId, params) =>
    api.get(`/restaurants/${restaurantId}/posts`, { params }).then((res) => res.data.data),
  mine: (params) => api.get("/posts/mine", { params }).then((res) => res.data.data),
  get: (id) => api.get(`/posts/${id}`).then((res) => res.data.data.post),
  // `onProgress(percent)` reports upload progress for large photo/video posts.
  create: (restaurantId, { body, files = [], onProgress } = {}) => {
    const form = new FormData();
    if (body) form.append("body", body);
    files.forEach((file) => form.append("media", file));
    return api
      .post(`/restaurants/${restaurantId}/posts`, form, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: progressHandler(onProgress),
      })
      .then((res) => res.data.data.post);
  },
  update: (id, { body, files = [], removeMediaIds = [], onProgress } = {}) => {
    const form = new FormData();
    if (body !== undefined) form.append("body", body);
    if (removeMediaIds.length) form.append("remove_media", removeMediaIds.join(","));
    files.forEach((file) => form.append("media", file));
    return api
      .patch(`/posts/${id}`, form, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: progressHandler(onProgress),
      })
      .then((res) => res.data.data.post);
  },
  remove: (id) => api.delete(`/posts/${id}`).then((res) => res.data),
  removeMedia: (postId, mediaId) =>
    api.delete(`/posts/${postId}/media/${mediaId}`).then((res) => res.data.data.post),
};

/* ----------------------------- notifications ----------------------------- */
export const notificationApi = {
  list: (params) => api.get("/notifications", { params }).then((res) => res.data.data),
  unreadCount: () => api.get("/notifications/unread-count").then((res) => res.data.data.unread_count),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((res) => res.data.data),
  markAllRead: () => api.patch("/notifications/read-all").then((res) => res.data),
  remove: (id) => api.delete(`/notifications/${id}`).then((res) => res.data),
};

/* --------------------------------- admin --------------------------------- */
export const adminApi = {
  stats: () => api.get("/admin/stats").then((res) => res.data.data),
  reports: () => api.get("/admin/reports").then((res) => res.data.data),
  restaurants: (params) => api.get("/admin/restaurants", { params }).then((res) => res.data.data.restaurants),
  reviewRestaurant: (id, payload) =>
    api.patch(`/admin/restaurants/${id}/approval`, payload).then((res) => res.data.data.restaurant),
  overrideSafety: (id, payload) =>
    api.patch(`/admin/restaurants/${id}/safety`, payload).then((res) => res.data.data.restaurant),
  users: (params) => api.get("/admin/users", { params }).then((res) => res.data.data.users),
  createStaff: (payload) => api.post("/admin/users", payload).then((res) => res.data.data.user),
  assignRole: (id, payload) => api.patch(`/admin/users/${id}/role`, payload).then((res) => res.data.data.user),
  setStatus: (id, account_status) =>
    api.patch(`/admin/users/${id}/status`, { account_status }).then((res) => res.data.data.user),
  removeUser: (id) => api.delete(`/admin/users/${id}`).then((res) => res.data),
  settings: () => api.get("/admin/settings").then((res) => res.data.data.settings),
  saveSettings: (payload) => api.put("/admin/settings", payload).then((res) => res.data.data.settings),
};

/* -------------------------------- chatbot -------------------------------- */
export const chatbotApi = {
  status: () => api.get("/chatbot/status").then((res) => res.data.data),
  send: (message, session_key) =>
    api.post("/chatbot/message", { message, session_key }).then((res) => res.data.data),
  history: (session_key) => api.get("/chatbot/history", { params: { session_key } }).then((res) => res.data.data.messages),
  clear: (session_key) => api.delete("/chatbot/history", { params: { session_key } }).then((res) => res.data),
};