"""Exercise two independent players and server-side ranked validation."""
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
            page.click("#fresh")
            page.fill("#code", "race")
            page.fill("#player", name)
            page.click("#launch")
        b.wait_for_function("document.querySelector('#race').textContent.includes('Alpha')")
        for page in [b, a]:
            page.keyboard.press("m")
            page.evaluate("marks=new Set([...walls].filter(interior))")
            page.click("#check")
            page.wait_for_function("document.querySelector('#race').textContent.includes('Official')")
        a.click("#scores")
        a.wait_for_selector("#times tr:nth-child(2)")
        assert a.locator("#times td:nth-child(2)").all_text_contents() == ["Bravo", "Alpha"]
        a.click("#close")
        a.click("#fresh")
        a.select_option("#size", "5")
        a.fill("#code", "mini")
        a.click("#launch")
        a.keyboard.press("m")
        a.evaluate("marks=new Set([...walls].filter(interior))")
        a.click("#check")
        a.wait_for_function("document.querySelector('#race').textContent.includes('Official')")
        b.click("#scores")
        b.wait_for_selector("#times tr:nth-child(3)")
        assert b.locator("#times tr").count() == 3
        assert "5×5 · mini" in b.inner_text("#times")
        times = b.locator("#times td:nth-child(3)").all_text_contents()
        assert times == sorted(times)
        b.locator("#times button").first.click()
        b.wait_for_function("ghost>0")
        request = a.request
        token = request.post(url+"/api/start", data=dict(name="Test", size=5, code="test")).json()["token"]
        assert not request.post(url+"/api/finish", data=dict(token=token, marks=[])).json()["qualified"]
        assert len(request.get(url+"/api/times").json()) == 3
        a.click("#fresh")
        a.select_option("#dimension", "3")
        a.select_option("#size", "16")
        a.click("#launch")
        a.keyboard.press("m")
        a.evaluate("marks=new Set([...walls].filter(interior))")
        a.click("#check")
        a.wait_for_function("document.querySelector('#race').textContent.includes('Official')")
        a.click("#scores")
        a.wait_for_selector("#times tr:nth-child(4)")
        assert "16×16×16 · mini" in a.inner_text("#times")
        print("Shared leaderboard passed")
    finally:
        server.terminate()
        server.wait()
