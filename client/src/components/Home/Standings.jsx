import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { api } from "../../lib/api"
import TeamLogoImg from "../TeamLogo"

/*
 * Home page standings: East and West.
 * Wide screens show both conferences side by side; phones switch with tabs.
 * Ranks 1-6 make the playoffs, 7-10 the play-in (marked with divider lines).
 */

const CONFERENCES = [
  { key: "east", label: "East" },
  { key: "west", label: "West" },
]

const CLINCH = {
  x: "Clinched playoff spot",
  y: "Clinched division",
  z: "Clinched conference",
  w: "Clinched best record",
  pi: "Clinched play-in spot",
  o: "Eliminated from playoffs",
  e: "Eliminated",
}

const pct = (v) => (v == null ? "—" : v.toFixed(3).replace(/^0/, ""))
const gb = (v) => (!v ? "—" : Number.isInteger(v) ? String(v) : v.toFixed(1))

function ConferenceTable({ label, teams }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <table className="w-full text-sm">
        <caption className="sr-only">{label} standings</caption>
        <thead>
          <tr className="bg-surface text-[11px] uppercase tracking-wider text-text-muted">
            <th scope="col" className="w-10 px-3 py-2.5 text-left font-semibold">#</th>
            <th scope="col" className="px-2 py-2.5 text-left font-semibold">{label}</th>
            <th scope="col" className="px-2 py-2.5 text-right font-semibold">W</th>
            <th scope="col" className="px-2 py-2.5 text-right font-semibold">L</th>
            <th scope="col" className="hidden px-2 py-2.5 text-right font-semibold sm:table-cell">PCT</th>
            <th scope="col" className="px-2 py-2.5 text-right font-semibold">GB</th>
            <th scope="col" className="hidden px-2 py-2.5 text-right font-semibold sm:table-cell">L10</th>
            <th scope="col" className="hidden px-3 py-2.5 text-right font-semibold sm:table-cell">Strk</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((t) => {
            // divider below the last playoff seed (6) and the last play-in seed (10)
            const divider =
              t.rank === 6 ? "border-b-2 border-b-gold/60" : t.rank === 10 ? "border-b-2 border-dashed border-b-line" : ""
            return (
              <tr key={t.teamId} className={`border-t border-line ${divider}`}>
                <td className={`px-3 py-2 tabular-nums ${t.rank <= 6 ? "text-gold" : "text-text-muted"}`}>
                  {t.rank}
                </td>
                <td className="px-2 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <TeamLogoImg teamId={t.teamId} alt="" className="h-6 w-6 shrink-0 object-contain" />
                    <span className="truncate text-white" title={`${t.city} ${t.name}`}>
                      {t.name}
                    </span>
                    {t.clinch && (
                      <span
                        className="shrink-0 text-[10px] font-semibold uppercase text-text-muted"
                        title={CLINCH[t.clinch] ?? t.clinch}
                      >
                        {t.clinch}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-white">{t.wins}</td>
                <td className="px-2 py-2 text-right tabular-nums text-white">{t.losses}</td>
                <td className="hidden px-2 py-2 text-right tabular-nums text-text-muted sm:table-cell">{pct(t.pct)}</td>
                <td className="px-2 py-2 text-right tabular-nums text-text-muted">{gb(t.gamesBack)}</td>
                <td className="hidden px-2 py-2 text-right tabular-nums text-text-muted sm:table-cell">{t.last10 ?? "—"}</td>
                <td
                  className={`hidden px-3 py-2 text-right tabular-nums sm:table-cell ${
                    t.streak?.startsWith("W") ? "text-gold" : "text-text-muted"
                  }`}
                >
                  {t.streak ?? "—"}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function Standings() {
  const [conf, setConf] = useState("east")

  const q = useQuery({
    queryKey: ["standings"],
    queryFn: () => api.get("/standings").then((r) => r.data),
    staleTime: 30 * 60 * 1000,
  })

  const data = q.data
  const hasTeams = data && (data.east?.length || data.west?.length)

  const updated = data?.updatedAt
    ? new Date(data.updatedAt).toLocaleString("en-US", {
        month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
      })
    : null

  return (
    <section className="mb-10">
      <div className="mb-4 flex items-center gap-4">
        <h2 className="min-w-0 text-sm font-semibold uppercase tracking-wider text-white sm:tracking-widest">
          Regular Season{data?.season ? <span className="ml-2 whitespace-nowrap text-text-muted">{data.season}</span> : null}
        </h2>
        <div className="h-px flex-1 bg-accent-red" />
        {/* tabs only on narrower screens; wide screens show both conferences */}
        <div role="tablist" aria-label="Conference" className="flex shrink-0 rounded-lg border border-line bg-surface p-0.5 lg:hidden">
          {CONFERENCES.map((c) => (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={conf === c.key}
              onClick={() => setConf(c.key)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                conf === c.key ? "bg-accent-orange text-on-accent" : "text-text-muted hover:text-white"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {q.isLoading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className={`h-96 rounded-xl bg-surface animate-pulse ${i === 1 ? "hidden lg:block" : ""}`} />
          ))}
        </div>
      ) : q.isError || !hasTeams ? (
        <p className="text-sm text-text-muted">
          {q.isError
            ? "Standings are unavailable right now. Try again in a few minutes."
            : "Standings will appear once the season starts."}
        </p>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {CONFERENCES.map((c) => (
              <div key={c.key} className={conf === c.key ? "block" : "hidden lg:block"}>
                <ConferenceTable label={c.label} teams={data[c.key] ?? []} />
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-gold/60" /> Playoffs (1–6)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-4 border-t-2 border-dashed border-line" /> Play-in (7–10)
              </span>
            </span>
            {updated && (
              <span>
                {data.stale ? "Last updated" : "Updated"} {updated}
                {data.stale ? " · NBA data unavailable right now" : ""}
              </span>
            )}
          </div>
        </>
      )}
    </section>
  )
}
