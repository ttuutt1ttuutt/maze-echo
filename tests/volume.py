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
    assert ev("result().missing===147 && level===0 && pz===.5")
    assert ev("document.querySelector('#world').getContext('webgl').getError()") == 0
    page.keyboard.press("e")
    assert ev("!climb")
    for dest in [1, 2]:
        page.keyboard.down("w")
        page.wait_for_function("connections(atPlayer())==='↑'")
        page.keyboard.up("w")
        page.keyboard.press("e")
        page.wait_for_function("z=>pz>z-.5&&pz<z+.5", arg=dest)
        page.wait_for_function("z=>level===z&&sheet===z", arg=dest)
        assert ev("pz===level+.5 && !climb")
    page.click('[data-key="q"]')
    page.wait_for_function("level===1")
    page.keyboard.down("s")
    page.wait_for_function("connector(atPlayer()-n*n)==='Stairs' && connections(atPlayer())==='↓'")
    page.keyboard.up("s")
    page.keyboard.press("q")
    page.wait_for_function("level===0")
    assert ev("route.some(tile=>storey(tile)===2)")
    rect = page.locator("#view").bounding_box()
    cx, cy = rect["x"]+rect["width"]/2, rect["y"]+rect["height"]/2
    page.mouse.move(cx, cy)
    page.mouse.down()
    page.mouse.move(cx+80, cy-80)
    page.mouse.up()
    page.wait_for_function("pitch>0 && angle>0")
    for z in range(3):
        page.select_option("#floor", str(z))
        page.locator("#map").click(position={"x": 50, "y": 75})
    assert ev("marks.size===3 && new Set([...marks].map(floorOfEdge)).size===3")
    ev("marks=new Set([...walls].filter(id=>interior(id)&&floorOfEdge(id)===0))")
    assert ev("result().missing") == 98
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
    assert not errors, errors
    print("3D movement and mapping passed")
