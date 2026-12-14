import axios from "axios";

export const TOKEN_KEY = "campus_foodies_token";
export const USER_KEY = "campus_foodies_user";

const api = axios.create({
  baseURL: "/api",
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isAuthCall = error.config?.url?.includes("/auth/");

    // Clear an expired/invalid session, but never on a failed login attempt.
    if (status === 401 && !isAuthCall) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      if (!window.location.pathname.startsWith("/login")) {
        window.location.assign("/login?expired=1");
      }
    }

    const payload = error.response?.data;
    const message =
      payload?.message ||
      (error.code === "ECONNABORTED"
        ? "The server took too long to respond. Please try again."
        : "Something went wrong. Please try again.");

    return Promise.reject(
      Object.assign(new Error(message), {
        status,
        details: payload?.details,
      }),
    );
  },
);

/** Builds a multipart body only when a File is actually present. */
export function toFormData(fields) {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    form.append(key, value);
  });
  return form;
}

/** Resolves an uploaded path to a URL the browser can load. */
export function assetUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return path.startsWith("/") ? path : `/${path}`;
}

export default api;