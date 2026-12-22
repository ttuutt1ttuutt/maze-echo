"""Browser coverage for 3D camera, floor traversal, map layers and switching back."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_content((Path(__file__).resolve().parents[1] / "index.html").read_text())
    ev = page.evaluate
    page.click("#fresh")
    page.select_option("#dimension", "3")
    page.select_option("#kind", "Practice")
    page.fill("#code", "test")
    page.click("#launch")
    assert page.is_visible("#world")
    assert ev("levels===8 && level===0 && pz===.5")
    assert ev("document.querySelector('#world').getContext('webgl').getError()") == 0
    page.keyboard.press("e")
    assert ev("!climb")
    # From the first landing, face the ladder. Neither walking flat nor
    # looking up without moving should climb.
    ev("py=n-1.5; angle=-Math.PI/2;render()")
    page.keyboard.down("w")
    page.wait_for_timeout(200)
    page.keyboard.up("w")
    assert ev("!climb && level===0")
    page.keyboard.down("PageUp")
    page.wait_for_function("pitch>.55")
    page.keyboard.up("PageUp")
    assert ev("!climb")
    ev("angle=Math.PI/2")
    page.keyboard.down("w")
    page.wait_for_timeout(150)
    page.keyboard.up("w")
    assert ev("!climb && level===0")
    ev("angle=-Math.PI/2")
    for dest in [1, 0]:
        if dest == 0:
            page.keyboard.down("PageDown")
            page.wait_for_function("pitch<-.55")
            page.keyboard.up("PageDown")
        before = ev("[px,py,angle]")
        page.keyboard.down("w")
        page.wait_for_function("climb!==null")
        page.keyboard.up("w")
        page.wait_for_function("z=>level===z&&sheet===z", arg=dest)
        assert ev("pz===level+.5 && !climb")
        assert ev("[px,py,angle]") == before
    assert ev("route.some(tile=>storey(tile)===1)")
    ev("angle=pitch=0")
    rect = page.locator("#view").bounding_box()
    cx, cy = rect["x"]+rect["width"]/2, rect["y"]+rect["height"]/2
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx+80, cy-80)
    page.mouse.up()
    page.wait_for_function("pitch>0 && angle>0")
    for z in range(8):
        page.select_option("#floor", str(z))
        page.locator("#map").click(position={"x": 50, "y": 75})
    assert ev("marks.size===8 && new Set([...marks].map(floorOfEdge)).size===8")
    ev("marks=new Set([...walls].filter(id=>interior(id)&&floorOfEdge(id)===0))")
    assert ev("result().missing === layerWalls.slice(1).flat().length")
    ev("marks=new Set([...walls].filter(interior))")
    page.click("#check")
    assert "100.0%" in page.inner_text("#summary")
    page.select_option("#floor", "1")
    assert ev("sheet===1")
    page.click("#fresh")
    page.select_option("#dimension", "1")
    page.click("#launch")
    assert page.is_hidden("#world") and page.is_hidden("#floor")
    assert ev("pitch===0 && levels===1 && result().missing===49")
    for size in [1, 5, 8, 12, 16]:
        page.click("#fresh")
        page.select_option("#dimension", "1" if size == 1 else "3")
        page.select_option("#size", str(max(5, size)))
        page.select_option("#shape", "Loops and rooms")
        page.select_option("#kind", "Capture the Treasure")
        page.click("#launch")
        assert page.is_hidden("#check")
        assert ev("treasures.size===Math.max(3,levels) && !found.size")
        assert ev("levels") == size
        # Traverse the actual wall and ladder graph, first flat, then in 3D.
        assert ev("""()=>{
          function reachable(vertical){
            const visited=new Set([atPlayer()])
            for(const tile of visited){
              const x=tile%n,y=Math.floor(tile/n)%n,z=storey(tile)
              for(let k=0;k<4;k++)if(!walls.has(edge(x,y,k,z))){
                visited.add(tileAt(x+dirs[k][0],y+dirs[k][1],z))
              }
              if(vertical&&shafts.has(tile))visited.add(tile+n*n)
              if(vertical&&shafts.has(tile-n*n))visited.add(tile-n*n)
            }
            return visited
          }
          return reachable(true).size===n*n*levels &&
            (levels===1 || !reachable(false).has([...treasures][0]))
        }""")
        if size in (1, 5):
            for i, tile in enumerate(ev("[...treasures]"), 1):
                ev("""t=>{
                  level=storey(t);selectFloor(level);pz=level+.5
                  px=t%n+.5;py=Math.floor(t/n)%n+.5
                }""", tile)
                page.keyboard.down("w")
                page.wait_for_function("i=>found.size===i", arg=i)
                page.keyboard.up("w")
            assert ev("finished && marks.size===0")
            assert "All treasures captured" in page.inner_text("#summary")
    assert not errors, errors
    print("3D movement and mapping passed")
