import {
  NbaUnavailableError,
  runNbaScript,
  resilient,
  readJsonCache,
  writeJsonCache,
} from "../../lib/nba.js"

const MIN = 60 * 1000

/*
 * GET /api/standings
 *
 * Standings only change when games finish, so they're fetched from the NBA at
 * most once an hour (one request, through the laptop relay). The last good copy
 * is also saved to disk, so standings still show when the NBA or the relay is
 * unavailable, including right after a server restart. That copy is marked
 * `stale: true` so the page can say it may be out of date.
 */
export const getStandings = async (req, res) => {
  try {
    const data = await resilient("standings", { ttl: 60 * MIN, failTtl: 5 * MIN }, async () => {
      const fresh = await runNbaScript("standings.py", [], { timeout: 90000 })
      fresh.updatedAt = new Date().toISOString()
      if (fresh.east?.length || fresh.west?.length) {
        writeJsonCache("standings", fresh).catch((e) => console.error("standings cache write:", e.message))
      }
      return fresh
    })
    res.set("Cache-Control", "public, max-age=300")
    return res.json(data)
  } catch (err) {
    const saved = await readJsonCache("standings")
    if (saved) return res.json({ ...saved, stale: true })

    if (err instanceof NbaUnavailableError) {
      return res.status(503).json({
        error: "Standings are temporarily unavailable. Try again in a few minutes.",
        retryable: true,
      })
    }
    console.error("getStandings error:", err)
    return res.status(500).json({ error: "Failed to load standings" })
  }
}
