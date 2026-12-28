"""Refresh the open-source section of index.html from GitHub's public search API.

Run by .github/workflows/update-prs.yml every Monday, or by hand:  python scripts/update_prs.py
Only public pull requests to repositories owned by other people are listed.
"""
import collections, datetime, html, json, os, pathlib, re, sys, urllib.request

USER = "blessedefe4real"
SKIP_OWNERS = {USER.lower(), "kingswithkings"}
ABOUT = {
    "RobotLocomotion/drake": ("Drake", "robot dynamics and model-based design"),
    "ros-navigation/navigation2": ("Nav2", "the ROS 2 navigation stack"),
    "acados/acados": ("acados", "fast solvers for optimal control"),
    "eclipse-sumo/sumo": ("Eclipse SUMO", "traffic simulation"),
    "Farama-Foundation/Gymnasium": ("Gymnasium", "reinforcement learning environments"),
    "ArduPilot/ardupilot": ("ArduPilot", "autopilot for drones, rovers and boats"),
    "Farama-Foundation/HighwayEnv": ("HighwayEnv", "driving environments for reinforcement learning"),
    "unit8co/darts": ("Darts", "time-series forecasting"),
    "isaac-sim/IsaacLab": ("Isaac Lab", "robot learning on NVIDIA Isaac Sim"),
    "open-edge-platform/anomalib": ("Anomalib", "visual anomaly detection"),
    "acados/qpOASES": ("qpOASES", "quadratic programming solver, acados fork"),
    "google-deepmind/mujoco": ("MuJoCo", "physics simulation"),
    "ray-project/ray": ("Ray", "distributed computing for AI"),
    "AtsushiSakai/PythonRobotics": ("PythonRobotics", "robotics algorithms in Python"),
    "do-mpc/do-mpc": ("do-mpc", "model predictive control in Python"),
}


def fetch():
    items, page = [], 1
    while True:
        url = f"https://api.github.com/search/issues?q=author:{USER}+type:pr+is:public&per_page=100&page={page}"
        req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json"})
        if os.environ.get("GITHUB_TOKEN"):
            req.add_header("Authorization", "Bearer " + os.environ["GITHUB_TOKEN"])
        batch = json.load(urllib.request.urlopen(req, timeout=30))
        if batch.get("incomplete_results"):
            sys.exit("GitHub returned incomplete results; leaving the page unchanged.")
        items += batch["items"]
        if len(batch["items"]) < 100:
            return items
        page += 1


def render(items):
    groups = collections.defaultdict(dict)
    for i in items:
        repo = i["repository_url"].split("/repos/")[1]
        if repo.split("/")[0].lower() in SKIP_OWNERS:
            continue
        merged = i["pull_request"].get("merged_at")
        state = "Merged" if merged else "Open" if i["state"] == "open" else "Closed"
        groups[repo][i["html_url"]] = (state, (merged or i["created_at"])[:10], i["title"])
    count = lambda g, s: sum(1 for p in g.values() if p[0] == s)
    order = sorted(groups, key=lambda r: (-count(groups[r], "Merged"), -count(groups[r], "Open"), r.lower()))
    rows, total = [], 0
    for repo in order:
        g = groups[repo]
        m, o = count(g, "Merged"), count(g, "Open")
        total += m
        if not m + o:
            continue
        name, about = ABOUT.get(repo, (repo.split("/")[1], repo))
        tally = ", ".join(t for t in (f"{m} merged" if m else "", f"{o} under review" if o else "") if t)
        lis = []
        for url, (state, date, title) in sorted(g.items(), key=lambda kv: (kv[1][0] == "Merged", kv[1][1]), reverse=True):
            if state == "Closed":
                continue
            title = re.sub(r"[^\x00-\u2fff]\s*", "", title).strip()
            when = datetime.date.fromisoformat(date).strftime("%-d %b %Y")
            tag = f"merged {when}" if state == "Merged" else "under review"
            lis.append(f'<li><a href="{html.escape(url)}">{html.escape(title)}</a> <span>{tag}</span></li>')
        rows.append(f'<details><summary><b>{html.escape(name)}</b><span class="about">{html.escape(about)}</span>'
                    f'<span class="tally">{tally}</span></summary><ul>{"".join(lis)}</ul></details>')
    projects = sum(1 for g in groups.values() if count(g, "Merged"))
    return "\n".join(rows), total, projects


def main():
    items = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else fetch()
    rows, total, projects = render(items)
    page = pathlib.Path(__file__).resolve().parents[1] / "index.html"
    text = page.read_text(encoding="utf-8")
    today = datetime.date.today().strftime("%-d %B %Y")
    for key, value in {"rows": "\n" + rows + "\n", "merged": str(total), "projects": str(projects), "date": today}.items():
        text, n = re.subn(rf"(<!--{key}-->).*?(<!--/{key}-->)", lambda m: m[1] + value + m[2], text, flags=re.S)
        assert n, f"marker {key} not found"
    page.write_text(text, encoding="utf-8")
    print(f"{total} merged pull requests in {projects} projects")


if __name__ == "__main__":
    main()
