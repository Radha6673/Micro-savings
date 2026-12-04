const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

const ADMIN_TOKEN_KEY = "microsave_admin_token";
const ADMIN_USER_KEY = "microsave_admin_user";
const ADMIN_LAST_ACTIVE_KEY = "microsave_admin_last_active";

export function getAdminSession() {
  if (typeof window === "undefined") {
    return { token: null, admin: null, lastActive: 0 };
  }
  const token = window.localStorage.getItem(ADMIN_TOKEN_KEY);
  const rawAdmin = window.localStorage.getItem(ADMIN_USER_KEY);
  const lastActive = Number(window.localStorage.getItem(ADMIN_LAST_ACTIVE_KEY) || 0);
  let admin = null;
  if (rawAdmin) {
    try {
      admin = JSON.parse(rawAdmin);
    } catch {
      admin = null;
    }
  }
  return { token, admin, lastActive };
}

export function setAdminSession({ token, admin }) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
  if (admin) window.localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(admin));
  window.localStorage.setItem(ADMIN_LAST_ACTIVE_KEY, String(Date.now()));
}

export function touchAdminActivity() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ADMIN_LAST_ACTIVE_KEY, String(Date.now()));
}

export function clearAdminSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ADMIN_TOKEN_KEY);
  window.localStorage.removeItem(ADMIN_USER_KEY);
  window.localStorage.removeItem(ADMIN_LAST_ACTIVE_KEY);
}

export async function adminFetch(path, options = {}, { auth = true } = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (auth) {
    const { token } = getAdminSession();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let res;
  try {
    res = await fetch(`${API_BASE}/admin${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      `Cannot connect to backend API (${API_BASE}). Make sure the backend server is running on port 5000.`
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth && typeof window !== "undefined") {
      clearAdminSession();
      window.location.replace("/admin/login?reason=expired");
    }
    const err = new Error(data?.error?.message || "Admin request failed");
    err.status = res.status;
    err.code = data?.error?.code || "ADMIN_API_ERROR";
    throw err;
  }

  return data;
}
