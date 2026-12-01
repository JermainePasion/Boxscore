"""
standings.py: current NBA standings, split by conference.

    python standings.py [season]      e.g. 2026-27 (default: the current season)

One NBA request (LeagueStandingsV3). Prints:
    {"season": "2026-27",
     "east": [{"teamId": ..., "rank": 1, "wins": 14, "losses": 3, ...}, ...],
     "west": [...]}
Each conference list is sorted by playoff rank (1-15).
"""
import json
import re
import sys
import time
from datetime import datetime
from zoneinfo import ZoneInfo

import nba_guard  # noqa: F401  throttle + proxy + block protection for every nba_api call
from nba_guard import NBABlockedError
from nba_api.stats.endpoints import leaguestandingsv3


def current_season():
    """Season containing today's US Eastern date: Oct-Dec starts a new one."""
    d = datetime.now(ZoneInfo("America/New_York")).date()
    start = d.year if d.month >= 10 else d.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


def num(v):
    try:
        return float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def fetch(season):
    d = leaguestandingsv3.LeagueStandingsV3(
        league_id="00", season=season, season_type="Regular Season", timeout=60
    ).get_dict()
    rs = d["resultSets"][0]
    idx = {h: i for i, h in enumerate(rs["headers"])}
    col = lambda r, name: r[idx[name]] if name in idx else None  # noqa: E731

    out = {"season": season, "east": [], "west": []}
    for r in rs["rowSet"]:
        conf = (col(r, "Conference") or "").strip().lower()
        if conf not in ("east", "west"):
            continue
        clinch = (col(r, "ClinchIndicator") or "").replace("-", "").strip().lower() or None
        out[conf].append({
            "teamId": col(r, "TeamID"),
            "city": col(r, "TeamCity"),
            "name": col(r, "TeamName"),
            "rank": col(r, "PlayoffRank"),
            "wins": col(r, "WINS"),
            "losses": col(r, "LOSSES"),
            "pct": num(col(r, "WinPCT")),
            "gamesBack": num(col(r, "ConferenceGamesBack")),
            "home": col(r, "HOME"),
            "road": col(r, "ROAD"),
            "last10": (col(r, "L10") or "").strip() or None,
            "streak": (col(r, "strCurrentStreak") or "").strip() or None,
            "clinch": clinch,
            "ppg": num(col(r, "PointsPG")),
            "oppPpg": num(col(r, "OppPointsPG")),
            "diff": num(col(r, "DiffPointsPG")),
        })

    for conf in ("east", "west"):
        out[conf].sort(key=lambda t: (t["rank"] is None, t["rank"] or 0))
    return out


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else ""
    season = arg if re.fullmatch(r"\d{4}-\d{2}", arg) else current_season()
    for attempt in range(2):
        try:
            return fetch(season)
        except NBABlockedError as e:
            return {"error": str(e), "blocked": True}
        except Exception as e:  # noqa: BLE001
            print(f"standings attempt {attempt + 1} failed: {e}", file=sys.stderr)
            time.sleep(2)
    return {"error": "standings fetch failed"}


if __name__ == "__main__":
    print(json.dumps(main()))
