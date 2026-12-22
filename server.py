"""Run with python server.py for the shared Maze Echo leaderboard."""
import json
import os
import secrets
import sqlite3
import time
from threading import Lock
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB = os.getenv("MAZE_DB", str(ROOT / "scores.sqlite3"))
runs = {}
lock = Lock()


def solution(size, code, floor=None):
    """Reproduce the browser's seeded DFS, returning only interior edges."""
    state = 1
    for char in code:
        point = ord(char)
        unit = point if point < 65536 else 0xd800 + ((point - 65536) >> 10)
        state = (state * 31 + unit) % 2**32
    walls = {f"{x},{y},{v}" for x in range(size) for y in range(size)
             for v in (0, 1) if (x if v else y)}
    divider = (size - 1) // 2
    split = floor is not None and floor % 2 == 0
    stack = [(divider, size - 1)]
    seen = set(stack)
    while len(seen) < size * size:
        if not stack:
            stack.append((0, 0))
            seen.add((0, 0))
        x, y = stack[-1]
        options = [(a, b) for a, b in ((x, y-1), (x+1, y), (x, y+1), (x-1, y))
                   if 0 <= a < size and 0 <= b < size and (a, b) not in seen
                   and (not split or (a < divider) == (x < divider))]
        if not options:
            stack.pop()
            continue
        if len(seen) <= 3:
            a, b = x, y-1
        else:
            state = (state * 1664525 + 1013904223) % 2**32
            a, b = options[state * len(options) // 2**32]
        walls.remove(f"{max(x,a)},{max(y,b)},{int(a!=x)}")
        stack.append((a, b))
        seen.add((a, b))
    if floor is not None:
        walls.difference_update({"0,1,0", "1,1,0", "1,0,1", "1,1,1"})
    return walls


def clean(value, length):
    if not isinstance(value, str) or not 1 <= len(value.strip()) <= length or not value.isprintable():
        raise ValueError
    return value.strip()


# Ephemeral two-player rooms. Calls are serialized under the same lock as races.
rooms = {}


def explore(path, data, now):
    for key, room in list(rooms.items()):
        for token, player in list(room["players"].items()):
            if now - player["last"] > 90:
                del room["players"][token]
        if not room["players"]:
            del rooms[key]

    if path == "/api/room/create":
        size, levels = data["size"], data["levels"]
        if type(size) is not int or size not in (5, 8, 12, 16) or len(rooms) >= 500:
            raise ValueError
        if type(levels) is not int or levels not in (1, size):
            raise ValueError
        if data["mode"] not in ("Practice", "Treasure Hunt", "Capture the Treasure"):
            raise ValueError
        settings = dict(size=size, levels=levels, code=clean(data["code"], 24),
                        mode=data["mode"], loops=False)
        key = secrets.token_hex(4).upper()
        while key in rooms:
            key = secrets.token_hex(4).upper()
        rooms[key] = dict(settings=settings, players={}, collected=set(), round=0)
    else:
        key = clean(data["key"], 8).upper()
    room = rooms.get(key)
    if not room:
        return {"error": "Room not found or expired."}
    players = room["players"]
    if path in ("/api/room/create", "/api/room/join"):
        if len(players) >= 2:
            return {"error": "Both places are taken."}
        token = secrets.token_urlsafe()
        guest = any(not p["guest"] for p in players.values())
        players[token] = dict(guest=guest, name=clean(data["name"], 20), last=now, position=None)
        return dict(key=key, token=token, guest=guest, round=room["round"], **room["settings"])
    player = players.get(data["token"])
    if not player:
        return {"error": "Session expired. Join again."}
    if path == "/api/room/leave":
        del players[data["token"]]
        return {}
    if path != "/api/room/update":
        raise ValueError
    team = data.get("team") or {}
    revision = team.get("round", 0)
    if type(revision) is not int:
        raise ValueError
    if not player["guest"] and revision > room["round"]:
        maze = team["maze"]
        size, levels = maze["size"], maze["levels"]
        if type(size) is not int or size not in (5, 8, 12, 16) or type(levels) is not int or levels not in (1, size):
            raise ValueError
        if maze["mode"] not in ("Practice", "Treasure Hunt", "Capture the Treasure"):
            raise ValueError
        room["settings"] = dict(size=size, levels=levels, mode=maze["mode"], code=clean(maze["code"], 24), loops=False)
        room["round"] = revision
        room["collected"].clear()
    if revision != room["round"]:
        return dict(round=room["round"], maze=room["settings"], waiting=True)
    size, levels = room["settings"]["size"], room["settings"]["levels"]
    x, y, z, angle = data["position"]
    if not (0 <= x < size and 0 <= y < size and 0 <= z < levels and -7 < angle < 7):
        raise ValueError
    player.update(round=revision, team=team, position=[x, y, z, angle], last=now)
    if room["settings"]["mode"] in ("Capture the Treasure", "Treasure Hunt"):
        for tile in data["found"]:
            if type(tile) is not int or not 0 <= tile < size*size*levels:
                raise ValueError
            room["collected"].add(tile)
    other = next((p for p in players.values() if p is not player and p["position"] and p.get("round")==revision), None)
    return dict(round=revision, waiting=other is None and len(players)>1,
                peer=other, found=sorted(room["collected"]))


def action(path, data):
    now = time.monotonic()
    if path.startswith("/api/room/"):
        return explore(path, data, now)
    for token in list(runs):
        if now - runs[token]["last"] > 3600:
            del runs[token]
    if path == "/api/start":
        size = data["size"]
        if type(size) is not int or size not in (5, 8, 12, 16) or len(runs) >= 2000:
            raise ValueError
        levels = data.get('levels', 1)
        if type(levels) is not int or levels not in (1, size):
            raise ValueError
        token = secrets.token_urlsafe()
        runs[token] = dict(name=clean(data["name"], 20), code=clean(data["code"], 24),
                           size=size, levels=levels, last=now, start=now, count=0)
        return {"token": token}
    token = data["token"]
    run = runs[token]
    size = run["size"]
    levels = run["levels"]
    if path == "/api/progress":
        run.update(last=now, count=max(0, min(int(data["count"]), levels*(size-1)**2)))
        return [dict(name=r["name"], count=r["count"]) for r in runs.values()
                if r is not run and r["levels"] == levels and now-r["last"] < 10 and
                (r["size"], r["code"]) == (size, run["code"])]
    if path != "/api/finish":
        raise ValueError
    del runs[token]
    ms = max(1, round((now-run["start"])*1000))
    if levels == 1:
        expected = solution(size, run["code"])
    else:
        expected = {f"{edge},{z}" for z in range(levels)
                    for edge in solution(size, run["code"] + (f"#{z}" if z else ""), z)}
    if set(data["marks"]) != expected:
        return {"qualified": False}
    route = data.get("route", [])
    if not isinstance(route, list) or any(type(i) is not int or not 0 <= i < size*size*levels for i in route):
        raise ValueError
    with db:
        db.execute("INSERT INTO times(name,ms,size,code,route,levels) VALUES(?,?,?,?,?,?)",
                   (run["name"], ms, size, run["code"], json.dumps(route), levels))
    return {"qualified": True, "ms": ms}


class Handler(BaseHTTPRequestHandler):
    def send(self, value, status=200, html=False):
        payload = (value if html else json.dumps(value)).encode()
        self.send_response(status)
        self.send_header("Content-Type", ("text/html" if html else "application/json")+"; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        path = self.path.split("?")[0].lstrip("/") or "index.html"
        if path == "classic.html":
            html = (ROOT / "classic.html").read_text(encoding="utf8")
            self.send(html.replace('<html lang="en">', '<html lang="en" data-shared>'), html=True)
        elif path in {"index.html", "multiplayer.html", "hospital.html", "style.css", "maze.js", "vendor/mqtt.min.js", "vendor/three.js"} or (path.startswith("ward/") and path.count("/")==1 and path.endswith((".js",".jpg",".svg"))):
            import mimetypes
            file = ROOT / path
            if not file.is_file():
                return self.send({}, 404)
            payload = file.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", mimetypes.guess_type(path)[0] or "application/octet-stream")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        elif self.path == "/api/times":
            with lock:
                rows = [dict(row) for row in db.execute(
                    "SELECT rowid AS id,name,ms,size,code,levels FROM times ORDER BY ms,rowid")]
            self.send(rows)
        elif self.path.startswith("/api/route/") and self.path[11:].isdigit():
            with lock:
                row = db.execute("SELECT route FROM times WHERE rowid=?", (self.path[11:],)).fetchone()
            self.send(json.loads(row[0]) if row else [])
        else:
            self.send({}, 404)

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 131072 or self.headers.get_content_type() != "application/json":
                raise ValueError
            data = json.loads(self.rfile.read(length))
            with lock:
                result = action(self.path, data)
            self.send(result)
        except (ValueError, KeyError, TypeError, OverflowError):
            self.send({"error": "Invalid run or request"}, 400)


if __name__ == "__main__":
    db = sqlite3.connect(DB, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("CREATE TABLE IF NOT EXISTS times(name TEXT, ms INTEGER, size INTEGER, code TEXT, route TEXT)")
    if "levels" not in {row["name"] for row in db.execute("PRAGMA table_info(times)")}:
        db.execute("ALTER TABLE times ADD COLUMN levels INTEGER NOT NULL DEFAULT 1")
    ThreadingHTTPServer((os.getenv("HOST", "127.0.0.1"), int(os.getenv("PORT", "8000"))), Handler).serve_forever()
