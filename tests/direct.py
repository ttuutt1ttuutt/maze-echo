"""Test static WebRTC play. Use --simulate for browsers without ICE candidates."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import sys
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
    # Restricted CI browsers may expose no ICE candidates. Exercise the same
    # UI and game messages over a test-only channel when explicitly requested.
    if "--simulate" in sys.argv:
        context.add_init_script("""window.RTCPeerConnection = class {
          iceGatheringState = 'complete'
          createDataChannel(label){
            const bus = new BroadcastChannel('test')
            const channel = this.channel = {label, readyState:'open',
              send: data=>bus.postMessage(data)}
            bus.onmessage = e=>{
              if(e.data===null)channel.onclose()
              else channel.onmessage(e)
            }
            this.bus=bus
            return channel
          }
          close(){this.bus?.postMessage(null);this.bus?.close()}
          createOffer(){return 'offer'}
          createAnswer(){return 'answer'}
          setLocalDescription(type){
            this.localDescription={sdp:'v=0 '+type+' m=application a=candidate:test'}
          }
          setRemoteDescription({type}){
            if(type==='offer')this.ondatachannel({channel:this.createDataChannel('maze')})
            else setTimeout(()=>this.channel.onopen(),10)
          }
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
    a.click("#fallback summary")
    a.fill("#directName", "Host")
    a.click("#hostDirect")
    a.wait_for_selector("#outgoing")
    b.goto(a.input_value("#outgoing"))
    b.click("#acceptDirect")
    b.wait_for_selector("#outgoing")
    a.fill("#incoming", b.input_value("#outgoing"))
    a.click("#replyForm button")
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
    a.on("dialog", lambda dialog: dialog.accept())
    a.select_option("#playMode", "Practice")
    a.click("#launch")
    b.wait_for_function("mode==='Practice' && !!room && !found.size")
    assert a.evaluate("run.code") == b.evaluate("run.code")
    b.click("#roomButton")
    b.click("#leaveRoom")
    a.wait_for_function("!room")
    server.shutdown()
    print("Static multiplayer passed", "simulated transport" if "--simulate" in sys.argv else "WebRTC")
