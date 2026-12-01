import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET

/*
 * Requires a valid login token. Every failure is a 401 with a `code`, so the
 * site can tell the user to sign in again:
 *   NO_TOKEN       no token sent
 *   TOKEN_EXPIRED  the token is older than its 7-day lifetime
 *   TOKEN_INVALID  anything else (tampered, wrong secret, malformed)
 */
export const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Please sign in to do that.", code: "NO_TOKEN" })
  }

  try {
    req.user = jwt.verify(authHeader.slice(7), JWT_SECRET) // { userId, iat, exp }
    next()
  } catch (err) {
    // Expired tokens are routine, so they're not logged.
    if (err.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ error: "Your session has expired. Please sign in again.", code: "TOKEN_EXPIRED" })
    }
    console.warn("Rejected login token:", err.message)
    return res.status(401).json({ error: "Please sign in again.", code: "TOKEN_INVALID" })
  }
}
