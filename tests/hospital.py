"""Static site smoke test. Pass --relay for a local MQTT broker on port 18764."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
import sys

root = Path(__file__).resolve().parents[1]
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = p.chromium.launch(executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"])
    context = browser.new_context(viewport={"width": 700, "height": 500})
    if "--relay" in sys.argv:
        context.add_init_script("""window.WebSocket = class extends WebSocket {
            constructor(url, protocols){super("ws://127.0.0.1:18764",protocols)}
        }""")
    pages = [context.new_page()]
    errors = []
    context.on("page", lambda t: t.on("pageerror",lambda error:errors.append(str(error))))
    a=pages[0]
    a.on("pageerror", lambda error:errors.append(str(error)))
    url=f"http://127.0.0.1:{server.server_port}/"
    a.goto(url)
    a.click(".classic")
    a.wait_for_selector("#map")
    a.goto(url)
    a.evaluate("localStorage.setItem('maze-player','Alex')")
    a.click(".ward")
    a.wait_for_load_state()
    assert a.input_value("#nickname")=="Alex"
    if "--relay" in sys.argv:
        a.fill("#nickname","Sam")
        a.select_option("#shirt","#65a4ff")
        a.select_option("#outfit","Lab coat")
        a.select_option("#accessory","Glasses")
        a.click("#host")
        a.wait_for_function("document.querySelector('#status').textContent.includes('Room open')")
        b=context.new_page()
        pages.append(b)
        b.goto(url+"hospital.html#"+a.inner_text("#roomID"))
        b.fill("#nickname","Jo")
        b.select_option("#shirt","#edaa44")
        b.click("#join")
        a.click("#enter")
    else:
        a.click("#solo")
    for t in pages:
        t.wait_for_function("document.querySelector('#hp').textContent.includes('HP')")
        t.wait_for_selector("#paper")
        assert t.locator("#zoom").count()==0
        assert "Recover books" in t.inner_text("#task")
        width=t.locator("#paper").bounding_box()["width"]
        t.keyboard.press("=")
        assert t.locator("#paper").bounding_box()["width"]>width
        t.keyboard.press("m")
        assert t.is_hidden("#paper")
        t.keyboard.press("m")
        assert t.is_visible("#paper")
        t.keyboard.press("h")
        t.wait_for_selector("#guide")
        t.keyboard.press("h")
        t.wait_for_function("document.querySelector('#timer').textContent > '00:00:00'")
    a.bring_to_front()
    a.keyboard.press("l")
    a.wait_for_function("!!document.pointerLockElement && document.getElementById('lock').textContent.includes('ON')")
    a.mouse.click(350,250)
    a.wait_for_function("document.getElementById('message').textContent.includes('Equip')")
    a.bring_to_front()
    a.keyboard.press("l")
    a.wait_for_function("!document.pointerLockElement && document.getElementById('lock').textContent.includes('OFF')")
    if len(pages)==2:
        assert "Jo" in a.inner_text("#partner")
        assert "Sam" in b.inner_text("#partner")
        b.keyboard.press("Enter")
        b.keyboard.type("Meet by the ladder")
        b.keyboard.press("Enter")
        a.wait_for_function("document.getElementById('log').textContent.includes('Jo · Meet by the ladder')")
    assert not errors,errors
    print("Hospital browser checks passed")
    server.shutdown()
