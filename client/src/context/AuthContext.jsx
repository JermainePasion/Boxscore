import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import { AUTH_EXPIRED_EVENT } from "../lib/api"

const AuthContext = createContext(null)

/*
 * Login tokens (JWTs) expire after 7 days. The server rejects expired ones, so
 * the site has to notice too, or it keeps showing someone as logged in while
 * every action they take fails. Three things catch it:
 *   1. on page load, an already-expired saved token is discarded;
 *   2. a timer logs the user out at the exact moment the token expires;
 *   3. any 401 from the API (lib/api.js fires AUTH_EXPIRED_EVENT) logs them out.
 * Cases 2 and 3 set `sessionExpired`, which makes the navbar open the sign-in
 * box with a "session expired" note.
 */

// When the token expires (ms), read from its payload. This doesn't verify the
// token; it only lets the site log out on time. The server still checks every request.
function tokenExpiresAt(token) {
  try {
    let payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    payload += "=".repeat((4 - (payload.length % 4)) % 4)
    const { exp } = JSON.parse(atob(payload))
    return typeof exp === "number" ? exp * 1000 : null
  } catch {
    return null
  }
}

const isExpired = (token) => {
  const at = tokenExpiresAt(token)
  return at !== null && at <= Date.now()
}

function clearStoredSession() {
  try {
    localStorage.removeItem("token")
    localStorage.removeItem("user")
  } catch {
    /* storage unavailable */
  }
}

// Read synchronously on first render, so a logged-in user never flashes as logged out.
function readStoredSession() {
  try {
    const token = localStorage.getItem("token")
    const user = JSON.parse(localStorage.getItem("user") ?? "null")
    if (!token || !user) return { token: null, user: null }
    if (isExpired(token)) {
      clearStoredSession()
      return { token: null, user: null }
    }
    return { token, user }
  } catch {
    return { token: null, user: null }
  }
}

// setTimeout can't wait longer than ~24.8 days
const MAX_TIMEOUT = 2 ** 31 - 1

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readStoredSession)
  const [sessionExpired, setSessionExpired] = useState(false)
  const { token, user } = session
  const tokenRef = useRef(token) // current token, readable from event handlers
  tokenRef.current = token

  const login = useCallback((newToken, newUser) => {
    localStorage.setItem("token", newToken)
    localStorage.setItem("user", JSON.stringify(newUser))
    setSession({ token: newToken, user: newUser })
    setSessionExpired(false)
  }, [])

  const logout = useCallback(() => {
    clearStoredSession()
    setSession({ token: null, user: null })
  }, [])

  // Logged out because the session ran out (not because the user clicked "Log out").
  const expire = useCallback(() => {
    if (!tokenRef.current) return // already logged out (e.g. several requests failed at once)
    clearStoredSession()
    setSession({ token: null, user: null })
    setSessionExpired(true)
  }, [])

  const dismissSessionExpired = useCallback(() => setSessionExpired(false), [])

  // 2. log out exactly when the token expires
  useEffect(() => {
    if (!token) return
    const at = tokenExpiresAt(token)
    if (at === null) return
    const ms = at - Date.now()
    if (ms <= 0) {
      expire()
      return
    }
    if (ms > MAX_TIMEOUT) return // re-checked on the next page load
    const id = setTimeout(expire, ms)
    return () => clearTimeout(id)
  }, [token, expire])

  // 3. the API said the token is no longer valid
  useEffect(() => {
    window.addEventListener(AUTH_EXPIRED_EVENT, expire)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, expire)
  }, [expire])

  // Keep tabs in sync: logging in or out in one tab updates the others.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "token" || e.key === "user" || e.key === null) setSession(readStoredSession())
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        isAuthed: !!token,
        sessionExpired,
        dismissSessionExpired,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
