"""Interactive cube, view independence, and competitive restrictions."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda d: d.accept())
    page.set_content((Path(__file__).resolve().parents[1] / "index.html").read_text())
    ev = page.evaluate
    assert page.is_hidden("#overview")

    def start(mode):
        page.click("#fresh")
        page.select_option("#dimension", "3")
        page.select_option("#kind", mode)
        page.fill("#code", "cube")
        page.click("#launch")

    start("Capture the Treasure")
    page.click("#overview")
    assert "14 ladders" in page.inner_text("#cubeStatus")
    assert "8 treasures left" in page.inner_text("#cubeStatus")
    state = ev("[px,py,pz,angle,pitch,sheet]")
    rect = page.locator("#orbit").bounding_box()
    before = page.locator("#orbit").screenshot()
    page.mouse.move(rect["x"]+80, rect["y"]+120)
    page.mouse.down()
    page.mouse.move(rect["x"]+200, rect["y"]+150, steps=4)
    page.mouse.up()
    assert page.locator("#orbit").screenshot() != before
    assert ev("yaw>0 && elevation>.42")
    page.mouse.wheel(0, -100)
    page.wait_for_function("document.querySelector('#zoom').value>100")
    page.select_option("#focusFloor", "6")
    page.check("#isolate")
    assert ev("elevation===Math.PI/2")
    page.click("#resetOrbit")
    assert ev("!$('isolate').checked && $('focusFloor').value==='0'")
    page.keyboard.press("c")
    assert page.is_hidden("#cube")
    assert state == ev("[px,py,pz,angle,pitch,sheet]")
    ev("collect([...treasures][0])")
    page.keyboard.press("c")
    assert "7 treasures left" in page.inner_text("#cubeStatus")
    page.keyboard.press("Escape")
    page.wait_for_selector("#cube", state="hidden")
    for mode in ["Ranked", "Memory"]:
        start(mode)
        page.keyboard.press("c")
        assert page.is_hidden("#overview") and page.is_hidden("#cube")
        page.keyboard.press("m")
        page.click("#check")
        page.click("#overview")
        assert page.is_visible("#cube")
        page.click("#closeCube")
    assert not errors, errors
    print("Cube overview passed")
