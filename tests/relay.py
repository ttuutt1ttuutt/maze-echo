"""Run against a local MQTT WebSocket broker on port 18764."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
handler = partial(SimpleHTTPRequestHandler, directory=str(root))
with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = p.chromium.launch(executable_path=which("chromium"))
    context = browser.new_context()
    context.add_init_script("""window.WebSocket = class extends WebSocket {
        constructor(url, protocols){super("ws://127.0.0.1:18764",protocols)}
    }""")
    a, b = context.new_page(), context.new_page()
    for page in [a, b]:
        page.on("pageerror", lambda error: print(error))
        page.set_default_timeout(15000)
    a.goto(f"http://127.0.0.1:{server.server_port}/#multiplayer")
    a.click("#backRoom")
    a.select_option("#playMode", "Capture the Treasure")
    a.click("#launch")
    a.click("#roomButton")
    a.fill("#onlineName", "Host")
    a.click("#onlineHost")
    a.wait_for_selector("#shortLink")
    link = a.input_value("#shortLink")
    code = a.inner_text("#shareCode")
    assert link.endswith("#r="+code)
    a.click("#backRoom")
    b.goto(link)
    assert b.input_value("#onlineCode") == code
    b.click("#onlineJoin")
    for page in [a, b]:
        page.wait_for_function("!!peer")
    assert b.evaluate("peer.name") == "Host"
    assert a.evaluate("[...walls]") == b.evaluate("[...walls]")
    a.keyboard.down("w")
    a.wait_for_function("distance>.1")
    a.keyboard.up("w")
    b.wait_for_function("y=>peer.position[1]===y", arg=a.evaluate("py"))
    b.evaluate("collect([...treasures][0])")
    a.wait_for_function("found.size===1")
    a.wait_for_function("document.querySelector('#log').textContent.includes('captured one treasure')")
    a.evaluate("for(let i=0;i<6;i++)chatLine('test'+i)")
    assert a.locator("#notice div").all_text_contents()==["test2","test3","test4","test5"]
    c = context.new_page()
    c.goto(link.split("#")[0]+"#multiplayer")
    c.fill("#onlineCode",code.lower())
    c.click("#onlineJoin")
    c.wait_for_function("document.querySelector('#roomError').textContent.includes('two players')")
    b.click("#roomButton")
    b.click("#leaveRoom")
    a.wait_for_function("!peer", timeout=5000)
    c.click("#onlineJoin")
    c.wait_for_function("!!peer && found.size===1")
    assert "left the room" in a.inner_text("#log")
    a.on("dialog", lambda d: d.accept())
    a.select_option("#playMode", "Treasure Hunt")
    a.select_option("#dimension","3")
    a.select_option("#size","5")
    a.click("#launch")
    b = c
    assert a.evaluate("room.key") == code
    assert b.is_disabled("#fresh")
    b.wait_for_function("document.querySelector('#log').textContent.includes('Host (host) is selecting')")
    b.wait_for_function("!!peer && hunt")
    assert b.evaluate("[...treasures].map(storey)") == [0,2,4]
    assert a.evaluate("myColor()") == b.evaluate("otherColor()")
    a.keyboard.press("Enter")
    a.keyboard.type("Meet at floor 3")
    a.keyboard.press("Enter")
    b.wait_for_function("document.querySelector('#log').textContent.includes('Meet at floor 3')")
    a.evaluate("marks.add(edge(1,1,0,3));pins.add(28);seen.add(28);started-=10000")
    b.wait_for_function("partnerMarks.has(edge(1,1,0,3)) && partnerPins.has(28) && partnerTrail.has(28)")
    assert abs(a.evaluate("performance.now()-started")-b.evaluate("performance.now()-started")) < 800
    a.evaluate("marks.clear();pins.clear()")
    b.wait_for_function("!partnerMarks.size && !partnerPins.size")
    b.evaluate("finish()")
    a.wait_for_function("finished")
    assert a.evaluate("finalTime")==b.evaluate("finalTime")
    server.shutdown()
    print("Room code multiplayer passed")
