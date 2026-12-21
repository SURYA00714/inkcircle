import { apiClient } from "../api/client.js";

const state = {
  user: null,
  loaded: false,
};

export async function loadSession(force = false) {
  if (state.loaded && !force) return state.user;
  try {
    const res = await apiClient.get("/auth/me");
    state.user = res.user;
  } catch {
    state.user = null;
  }
  state.loaded = true;
  return state.user;
}

export function getUser() {
  return state.user;
}

export function setUser(user, token = null) {
  state.user = user;
  state.loaded = true;
  if (token !== null) {
    apiClient.setToken(token);
  }
}

export async function logoutUser() {
  try {
    await apiClient.post("/auth/logout", {});
  } catch {
    // ignore network error on logout
  }
  apiClient.setToken(null);
  state.user = null;
  state.loaded = true;
}
