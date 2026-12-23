#!/usr/bin/env python3
"""Weekly roster check for Peak Who.

Reads the public Peakhill team page, then updates roster.json and faces.jpg:
new people are added, people who left are removed, and title, team or photo
changes are picked up. Today's answer and days already played never change.

  python tools/update_roster.py                 normal run
  python tools/update_roster.py --html FILE     use a saved copy of the page
"""
import argparse, datetime as dt, hashlib, io, json, pathlib, re, sys, time, urllib.request
from zoneinfo import ZoneInfo
import cv2, numpy as np
from bs4 import BeautifulSoup
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = "https://www.peakhillcapital.com/team/"
START = dt.date(2026, 12, 22)      # puzzle No. 1
AHEAD = 400                        # days scheduled in advance
MIN_PEOPLE, MAX_LEAVERS = 120, 25  # outside these, stop: the page probably broke
TILE, COLS = 200, 14
AGENT = "PeakWhoRosterCheck/1.0 (weekly; +https://github.com/peak-who-game/peak-who-game.github.io)"

TEAMS = {"Presidents and Managing Directors": "Presidents", "Peakhill Equity Partners": "Equity Partners",
         "Peakhill Project Advisory": "Project Advisory", "Peakhill Opportunity REIT": "Opportunity REIT",
         "Peakhill Commercial Realty": "Commercial Realty", "Marketing and Client Experience": "Marketing",
         "Loan Asset Management": "Loan Asset Mgmt", "Accounting and Finance": "Accounting & Finance",
         "People and Culture": "People & Culture", "Legal and Compliance": "Legal & Compliance"}

LEVELS = [(6, r"(associate|assistant) vice president|\bavp\b"), (8, r"(senior|executive) vice president|\b[se]vp\b"),
          (7, r"vice president|\bvp\b"), (9, r"president|chairman|partner\b|general counsel|\bchief (?!of staff)"),
          (5, r"director|chief of staff"), (1, r"administrat|coordinator|assistant|student|intern\b|front desk"),
          (4, r"senior|\blead\b|manager"), (2, r"analyst|junior"), (3, r".")]

# What they studied: the first specific subject in the bio, then a second if there is one
SUBJECTS = [("Real estate", r"Real Estate|Urban Land|Urban (Studies|Planning)|Land Economics"), ("Finance", r"Finance\b|Financial (Management|Engineering|Services|Planning)"),
            ("Accounting", r"Accounting|Accountancy"), ("Marketing", r"Marketing"), ("Economics", r"Economics?\b"),
            ("Law", r"\bJ\.?D\b|Juris Doctor|\bLL\.?B|Bachelor of Laws|Paralegal"), ("Politics", r"Politic|Public (Policy|Administration)|International Relations"),
            ("Computer science", r"Computer Science|Software Engineering|Information (Technology|Systems)|Data Science"),
            ("Architecture", r"Architectur"), ("Engineering", r"(?<!Software )(?<!Financial )Engineering"), ("Math", r"Mathematics|Statistics|Actuarial"),
            ("Psychology", r"Psychology|Behaviou?ral"), ("Education", r"Education\b"), ("Media & design", r"Design|Media|Communications?\b|Journalism|Film"),
            ("Science", r"Biolog|Biotech|Chemistry|Physics|Physiolog|Neuroscience|Health Stud|Medicine|Forensic|Environmental"),
            ("Arts", r"History|Philosophy|Literature|Sociolog|Criminolog|English\b|Languages?|Anthropolog")]
BROAD = [("Business", r"Commerce|B\.?Comm?\b|Business|\bBBA\b|\bHBA\b|\bMBA\b|Bachelor of Management|Management"),
         ("Arts", r"Bachelor of Arts|\bB\.?A\.?\b"), ("Science", r"Bachelor of Science|\bB\.?Sc")]

SCHOOLS = [("Western", r"Western University|University of Western Ontario|Ivey|Huron College"),
           ("U of Toronto", r"University of Toronto|Rotman"), ("McGill", r"McGill|Desautels"),
           ("York", r"(?<!New )York University|Schulich"), ("Laurier", r"Laurier"),
           ("TMU", r"Toronto Metropolitan|Ryerson|Ted Rogers School|\bTMU\b"), ("Queen’s", r"Queen['’]?s['’]? (University|Law)|Smith School"),
           ("Concordia", r"Concordia|John Molson"), ("UBC", r"University of British Columbia|\bUBC\b|Sauder"),
           ("George Brown", r"George Brown"), ("Guelph", r"Guelph"), ("Dalhousie", r"Dalhousie"), ("U of Alberta", r"University of Alberta"),
           ("Cornell", r"Cornell"), ("St. Thomas (MN)", r"University of St\. Thomas"), ("Simon Fraser", r"Simon Fraser"),
           ("Calgary", r"University of Calgary|Haskayne"), ("Waterloo", r"University of Waterloo"), ("Saint Mary’s", r"(Saint|St\.) Mary['’]s"),
           ("Lethbridge", r"Lethbridge"), ("Brock", r"Brock University|Goodman School"), ("Missouri", r"University of Missouri"),
           ("Sheridan", r"Sheridan College"), ("Algonquin", r"Algonquin"), ("McMaster", r"McMaster|DeGroote"), ("Carleton", r"Carleton"),
           ("Manitoba", r"University of Manitoba"), ("HEC Montréal", r"\bHEC\b"), ("Ottawa", r"University of Ottawa|Telfer"),
           ("Montréal", r"Universit[eé] de Montr[eé]al"), ("Bishop’s", r"Bishop['’]s"), ("Victoria", r"University of Victoria"),
           ("Windsor", r"University of Windsor"), ("Seneca", r"Seneca"), ("Humber", r"Humber"), ("NYU", r"New York University"),
           ("U of Minnesota", r"University of Minnesota"), ("BCIT", r"\bBCIT\b"), ("SAIT", r"Southern Alberta Institute")]
STUDY = r"bachelor|master|\bMBA\b|\bHBA\b|\bBBA\b|\bB\.?A\.?\b|\bB\.?Sc|B\.?Comm?|degree|diploma|graduate|graduated|studie[ds]|studying|attended|Ph\.?D|J\.?D\.?\b|certificate|completing|undergraduate"


def say(*a): print(*a, flush=True)
def pid(name): return hashlib.sha256(name.encode()).hexdigest()[:8]
def clean(s): return re.sub(r"\s+", " ", s or "").strip()
def tidy_name(s): return re.sub(r'"([^"]+)"', r"“\1”", clean(s)).replace("'", "’")


def fetch(url, binary=False):
    for n in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": AGENT, "Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=60) as r:
                b = r.read()
            return b if binary else b.decode("utf-8", "replace")
        except Exception as e:
            err = e
            time.sleep(5 * (n + 1))
    raise RuntimeError(f"could not read {url}: {err}")


def read_page(html):
    soup, out = BeautifulSoup(html, "html.parser"), {}
    panel = soup.select_one('[data-pkct-main-panel="fullteam"]')
    if not panel:
        raise RuntimeError("the Full Team section is missing, so the page layout has probably changed")
    bios = {tidy_name(b.get("data-pkct-name")): " ".join(clean(p.get_text(" ")) for p in b.find_all("p"))
            for b in soup.select("article.pkct-bio[data-pkct-name]")}
    for sec in panel.select("section.pkct-department"):
        dept = clean(sec.find("h2").get_text())
        team = TEAMS.get(dept, dept)
        for card in sec.select("article.pkct-card"):
            name = tidy_name(card.find("h3").get_text())
            img, title = card.find("img"), clean(card.find("p").get_text(" ") if card.find("p") else "")
            p = out.setdefault(name, {"name": name, "title": title, "teams": [], "photo": None, "bio": bios.get(name, "")})
            if team not in p["teams"]: p["teams"].append(team)
            if img and img.get("src", "").startswith("https://www.peakhillcapital.com/"): p["photo"] = img["src"]
    for p in out.values():  # a person's own team first, Presidents second
        p["teams"].sort(key=lambda t: t == "Presidents")
    return out


def level(title): return next(n for n, rx in LEVELS if re.search(rx, title, re.I))

def study_lines(bio):
    text = re.sub(r"\b(St|Dr|Mr|Ms|Mt)\. ", r"\1.~", bio)   # keep "St. Thomas" in one sentence
    lines = [s.replace("~", " ") for s in re.split(r"(?<=[a-z\)][.!?])\s+", text)]
    return [s for s in lines if re.search(STUDY, s, re.I) and not re.search(r"professor|teaches", s, re.I)]


def study(bio):
    found = []
    for s in study_lines(bio):
        if not re.search(r"Universit|College|School|Institute|Polytechnic|bachelor|master|degree|diploma|\bMBA\b|\bBBA\b", s, re.I): continue
        s = re.split(r",? (?:and |with )?(?:an? )?minor", s)[0]
        s = re.sub(r"(School|Faculty|College|Institute) of [A-Z]\w+( (and |& )?[A-Z]\w+)?|\w+ (Business )?School( of Business)?|Law Society", " ", s)
        hits = [(m.start(), n) for n, rx in SUBJECTS if (m := re.search(rx, s))]
        found += [n for _, n in sorted(hits)]
        if not found: found += [n for n, rx in BROAD if re.search(rx, s)][:1]
    return list(dict.fromkeys(found))[:2] or ["Unknown"]


def school(bio):
    found = []
    for s in study_lines(bio):
        hits = [(m.start(), m.end(), n) for n, rx in SCHOOLS for m in re.finditer(rx, s)]
        for m in re.finditer(r"University of (?:the )?((?:[A-Z][\w’'–-]+ ?){1,3})|((?:[A-Z][\w’'–-]+ ){1,3})(?:University|College|Polytechnic)\b", s):
            n = clean(m.group(1) or m.group(2)); n = re.sub(r"^The ?", "", n)
            if n and not any(a < m.end() and m.start() < b for a, b, _ in hits): hits.append((m.start(), m.end(), n))
        found += [n for _, _, n in sorted(hits)]
    return list(dict.fromkeys(found))[:3] or ["Unknown"]


# ---- Photos
def square(img):
    img = img.convert("RGB"); s = min(img.size); x, y = (img.width - s) // 2, (img.height - s) // 2
    return img.crop((x, y, x + s, y + s)).resize((TILE, TILE), Image.LANCZOS)


def outline(tile):
    """Cut the person out of the plain grey backdrop. Returns packed points, or None if it isn't clean."""
    N, a = TILE, cv2.GaussianBlur(np.asarray(tile), (3, 3), .8).astype(int)
    mx, mn = a.max(2), a.min(2)
    ok = (mx - mn < 20) & (mx > 112)
    for tol in (9, 6, 4):
        bg, st = np.zeros((N, N), bool), []
        seeds = [(2, x) for x in range(N)] + [(y, x) for y in range(int(N * .6)) for x in (1, N - 2)]
        for y, x in seeds:
            if ok[y, x] and not bg[y, x]: bg[y, x] = True; st.append((y, x))
        while st:
            y, x = st.pop()
            for Y, X in ((y, x + 1), (y, x - 1), (y + 1, x), (y - 1, x)):
                if 0 <= X < N and 0 <= Y < N and not bg[Y, X] and ok[Y, X] and abs(a[Y, X] - a[y, x]).sum() <= tol:
                    bg[Y, X] = True; st.append((Y, X))
        m = (~bg).astype(np.uint8); m[:3] = 0
        m = cv2.medianBlur(cv2.medianBlur(m * 255, 5), 5)
        n, lab, stat, _ = cv2.connectedComponentsWithStats(m)
        if n < 2: continue
        k = 1 + int(stat[1:, cv2.CC_STAT_AREA].argmax())
        cs, _ = cv2.findContours((lab == k).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea); area = cv2.contourArea(c)
        solid = area / max(1, cv2.contourArea(cv2.convexHull(c)))
        top_edge = (lab[:70] == k)[:, [0, 1, N - 2, N - 1]].any()
        if .33 < area / N / N < .75 and solid > .76 and not top_edge:
            q = c[:, 0, :].astype(float); q = sum(np.roll(q, s, 0) for s in range(-3, 4)) / 7
            q = cv2.approxPolyDP(q.astype(np.float32)[:, None], .55, True)[:, 0]
            return "".join(f"{int(round(min(200, max(0, v)))):02x}" for p in q for v in p)
    return None


# ---- Schedule: everyone gets a turn before anyone repeats
def schedule(days, people, known, today):
    done = days[:(today - START).days + 1]
    ids = {pid(p["name"]): p["name"] for p in people}
    count = {i: done.count(i) for i in ids}
    floor = min([count[i] for i in ids if i in known] or [0])
    count = {i: max(c, floor) for i, c in count.items()}
    out = list(done)
    while len(out) < (today - START).days + 1 + AHEAD:
        recent = set(out[-30:])
        i = min(ids, key=lambda i: (count[i], i in recent, hashlib.sha256(f"peak|{count[i]}|{ids[i]}".encode()).hexdigest()))
        out.append(i); count[i] += 1
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--html"); ap.add_argument("--today")
    a = ap.parse_args()
    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(ZoneInfo("America/Toronto")).date()
    data = json.loads((ROOT / "roster.json").read_text("utf-8"))
    old = {p["name"]: p for p in data["people"]}
    html = pathlib.Path(a.html).read_text("utf-8") if a.html else fetch(f"{URL}?roster-check={today}")
    page = read_page(html)
    added, gone = [n for n in page if n not in old], [n for n in old if n not in page]
    say(f"{len(page)} people on the page, {len(old)} in the game")
    if len(page) < MIN_PEOPLE or len(gone) > MAX_LEAVERS:
        raise RuntimeError(f"stopped without changes: {len(page)} people found and {len(gone)} missing looks wrong")

    k = (today - START).days
    playing = data["days"][k] if 0 <= k < len(data["days"]) else None
    held = [n for n in gone if pid(n) == playing]   # today's answer stays until the next check
    sheet = Image.open(ROOT / "faces.jpg").convert("RGB")
    people, changed, photos = [], [], False
    used = {p["face"] for n, p in old.items() if n in page and p["face"] is not None and p["photo"] == page[n]["photo"]}
    used |= {old[n]["face"] for n in held if old[n]["face"] is not None}

    def put(tile):
        nonlocal sheet, photos
        i = next(i for i in range(10**4) if i not in used); used.add(i)
        need = (i // COLS + 1) * TILE
        if sheet.height < need:
            s = Image.new("RGB", (COLS * TILE, need), "#a0a0a0"); s.paste(sheet, (0, 0)); sheet = s
        sheet.paste(tile, (i % COLS * TILE, i // COLS * TILE)); photos = True
        return i

    for n, new in page.items():
        p = dict(old.get(n) or {"name": n, "face": None, "outline": None, "photo": None, "title": None, "school": ["Unknown"], "study": ["Unknown"]})
        if p["title"] != new["title"] or p.get("teams") != new["teams"]:
            if n in old: changed.append(n)
            p.update(title=new["title"], teams=new["teams"], level=level(new["title"]))
        if p["school"] == ["Unknown"]: p["school"] = school(new["bio"])
        if p.get("study", ["Unknown"]) == ["Unknown"]: p["study"] = study(new["bio"])
        p.pop("focus", None)
        if p["photo"] != new["photo"]:
            p.update(face=None, outline=None, photo=None)
            if new["photo"]:
                try:
                    tile = square(Image.open(io.BytesIO(fetch(new["photo"], True))))
                    p.update(face=put(tile), outline=outline(tile), photo=new["photo"])
                except Exception as e: say(f"  photo skipped for {n}: {e}")   # tried again next week
            if n in old: changed.append(n + " (photo)")
        people.append(p)
    people += [old[n] for n in held]

    for n in gone:   # wipe the photos of people who left
        i = old[n]["face"]
        if n not in held and i is not None and i not in used:
            sheet.paste("#a0a0a0", (i % COLS * TILE, i // COLS * TILE, (i % COLS + 1) * TILE, (i // COLS + 1) * TILE)); photos = True
    if photos: sheet.save(ROOT / "faces.jpg", quality=86)

    known = {pid(n) for n in old}
    data.update(checked=str(today), people=people, days=schedule(data["days"], people, known, today),
                faces="faces.jpg?v=" + hashlib.sha256((ROOT / "faces.jpg").read_bytes()).hexdigest()[:10])
    (ROOT / "roster.json").write_text(json.dumps(data, ensure_ascii=False, indent=0) + "\n", "utf-8")
    left = [n for n in gone if n not in held]
    say("Added:", ", ".join(added) or "nobody"); say("Removed:", ", ".join(left) or "nobody")
    say("Changed:", ", ".join(changed) or "nobody")
    if held: say("Leaving at the next check, because they are today's answer: one person")
    msg = "Weekly roster check: " + (f"{len(added)} added, {len(left)} removed, {len(changed)} changed" if added or left or changed else "no changes")
    (ROOT / ".commit-message").write_text(msg)


if __name__ == "__main__":
    try: main()
    except RuntimeError as e: sys.exit(f"Roster check failed: {e}")
