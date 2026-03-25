const API_BASE = import.meta.env.VITE_API_URL ?? "/api";
const TOKEN_KEY = "creg_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export type UserType = "lead" | "agent" | "admin";

export interface AuthUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  userType: UserType;
}

async function apiFetch(path: string, options?: RequestInit) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  return res;
}

export async function checkEmail(email: string): Promise<{ exists: boolean; isTeamMember: boolean }> {
  const res = await apiFetch("/auth/check-email", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  return res.json();
}

export async function requestCode(data: {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  selectedAgentFubUserId?: number | null;
}): Promise<{ success: boolean; isTeamMember: boolean; isReturning: boolean; needsDisclaimers?: boolean; error?: string }> {
  const res = await apiFetch("/auth/request-code", {
    method: "POST",
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) return { success: false, isTeamMember: false, isReturning: false, error: json.error };
  return json;
}

export async function verifyCode(data: {
  email: string;
  code: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  selectedAgentFubUserId?: number | null;
  acceptDisclaimers?: boolean;
}): Promise<{ success: boolean; token?: string; user?: AuthUser; error?: string }> {
  const res = await apiFetch("/auth/verify-code", {
    method: "POST",
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) return { success: false, error: json.error };
  return json;
}

export async function checkDisclaimers(email: string): Promise<{ hasDisclaimers: boolean }> {
  const res = await apiFetch("/auth/check-disclaimers", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
  if (!res.ok) return { hasDisclaimers: true }; // fail open — don't block sign-in on API errors
  return res.json();
}

export async function acceptDisclaimers(email: string): Promise<void> {
  await apiFetch("/auth/accept-disclaimers", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function logout(): Promise<void> {
  await apiFetch("/auth/logout", { method: "POST" });
  clearToken();
}

export async function getMe(): Promise<AuthUser | null> {
  const token = getToken();
  if (!token) return null;
  const res = await apiFetch("/auth/me");
  if (!res.ok) {
    clearToken();
    return null;
  }
  const json = await res.json();
  return json.user ?? null;
}
