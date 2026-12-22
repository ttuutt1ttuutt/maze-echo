"""Verify shared exploration and pickups with independent browsers."""
import os
from pathlib import Path
from shutil import which
import socket
import subprocess
import sys
import tempfile
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}"
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
    env = dict(os.environ, HOST="127.0.0.1", PORT=str(port), MAZE_DB=folder+"/db")
    server = subprocess.Popen([sys.executable, root/"server.py"], env=env)
    try:
        browser = p.chromium.launch(executable_path=which("chromium"))
        a, b = browser.new_page(), browser.new_page()
        for page, name in [(a, "Alpha"), (b, "Bravo")]:
            page.set_default_timeout(15000)
            page.on("dialog", lambda d: d.accept())
            page.goto(url+"/classic.html")
        a.select_option("#playMode", "Capture the Treasure")
        a.select_option("#dimension", "3")
        a.select_option("#size", "5")
        a.click("#launch")
        a.click("#roomButton")
        a.fill("#nickname", "Alpha")
        a.click("#createRoom")
        a.wait_for_function("!!room")
        key = a.evaluate("room.key")
        b.click("#roomButton")
        b.fill("#nickname", "Bravo")
        b.fill("#roomKey", key.lower())
        b.click("#joinRoom")
        for page in [a, b]:
            page.wait_for_function("!!peer")
        maze = "[mode,levels,n,[...walls],[...treasures]]"
        assert a.evaluate(maze) == b.evaluate(maze)
        assert b.evaluate("peer.name") == "Alpha"
        a.click("#overview")
        assert a.is_visible("#orbit") and a.is_hidden("#map")
        start = a.evaluate("py")
        a.keyboard.down("w")
        a.wait_for_function("y=>py<y-.1", arg=start)
        a.keyboard.up("w")
        b.wait_for_function("y=>peer.position[1]===y", arg=a.evaluate("py"))
        assert a.is_visible("#orbit")
        a.evaluate("collect([...treasures][0])")
        b.wait_for_function("found.size===1")
        b.click("#roomButton")
        b.click("#backRoom")
        a.select_option("#playMode","Practice")
        a.select_option("#dimension","1")
        a.click("#launch")
        b.wait_for_function("mode==='Practice' && levels===1 && !!peer && !found.size")
        assert a.evaluate(maze)==b.evaluate(maze)
        assert b.evaluate("room.key")==key
        b.click("#roomButton")
        b.click("#leaveRoom")
        a.wait_for_function("!peer")
        print("Live cube and two-player capture passed")
    finally:
        server.terminate()
        server.wait()
