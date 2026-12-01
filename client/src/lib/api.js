import axios from "axios"

export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:5000"

export const api = axios.create({
  baseURL: `${API_URL}/api`,
})

// attach token automatically when present
api.interceptors.request.use(config => {
  const token = localStorage.getItem("token")
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// A 401 on a request that carried a token means the login expired or is no
// longer valid. AuthContext listens for this event and logs the user out.
export const AUTH_EXPIRED_EVENT = "boxscore:auth-expired"

api.interceptors.response.use(
  response => response,
  error => {
    const headers = error.config?.headers
    const sentToken = !!(headers?.Authorization ?? headers?.get?.("Authorization"))
    if (error.response?.status === 401 && sentToken) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
    }
    return Promise.reject(error)
  }
)