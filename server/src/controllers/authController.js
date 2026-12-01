import { prisma } from "../../lib/prisma.js"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET

// 12 is still strong, and about 8x faster than 15 on a small server.
// Existing passwords keep working: the cost is stored inside each hash.
const BCRYPT_COST = 12

const USERNAME_RE = /^[A-Za-z0-9_.]{3,30}$/ // used in profile URLs, so keep it URL-safe
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PASSWORD_MIN = 8
const PASSWORD_MAX = 100

const issueToken = (user) => jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" })

const publicUser = (user) => ({ id: user.id, username: user.username, email: user.email })

export const register = async (req, res) => {
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : ""
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : ""
  const password = typeof req.body?.password === "string" ? req.body.password : ""

  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({
      error: "Username must be 3–30 characters: letters, numbers, underscores or periods.",
    })
  }
  if (!EMAIL_RE.test(email) || email.length > 100) {
    return res.status(400).json({ error: "Please enter a valid email address." })
  }
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return res.status(400).json({ error: `Password must be ${PASSWORD_MIN}–${PASSWORD_MAX} characters.` })
  }

  try {
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
      select: { id: true },
    })
    if (existingUser) {
      return res.status(400).json({ error: "User already exists." })
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST)
    const user = await prisma.user.create({ data: { username, email, passwordHash } })

    return res.json({ token: issueToken(user), user: publicUser(user) })
  } catch (err) {
    if (err?.code === "P2002") return res.status(400).json({ error: "User already exists." })
    console.error(err)
    return res.status(500).json({ error: "Register failed." })
  }
}

export const login = async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : ""
  const password = typeof req.body?.password === "string" ? req.body.password : ""

  // Same message for every failure, so it doesn't reveal which emails have accounts.
  if (!email || !password) return res.status(400).json({ error: "Invalid input" })

  try {
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) return res.status(400).json({ error: "Invalid input" })

    const isMatch = await bcrypt.compare(password, user.passwordHash)
    if (!isMatch) return res.status(400).json({ error: "Invalid input" })

    return res.json({ token: issueToken(user), user: publicUser(user) })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: "Login failed." })
  }
}

// The old resetPassword handler was removed: it changed any account's password
// given only an email address. A safe reset needs a one-time link sent by email
// (or a "change password" form for logged-in users that asks for the current
// password).
