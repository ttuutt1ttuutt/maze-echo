"""Smoke test Memory, Treasure Hunt and the persistent standalone leaderboard."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.set_default_timeout(4000)
    html = (Path(__file__).resolve().parents[1] / "index.html").read_text()
    page.route("http://localhost/**", lambda route: route.fulfill(body=html, content_type="text/html"))
    page.goto("http://localhost/")
    ev = page.evaluate
    page.click("#sound")
    page.click("#fresh")
    page.select_option("#kind", "Memory")
    page.select_option("#shape", "Loops and rooms")
    page.click("#launch")
    assert ev("walls.size-4*n<49")
    assert page.is_hidden("#map")
    ev("started-=181000")
    page.wait_for_selector("#map")
    page.keyboard.press("m")
    assert page.is_hidden("#view")
    page.click("#check")
    page.click("#fresh")
    page.select_option("#kind", "Treasure Hunt")
    page.click("#launch")
    page.click("#pin")
    rect = page.locator("#map").bounding_box()
    for tile in ev("[...treasures]"):
        page.mouse.click(rect["x"]+rect["width"]*(.02+.96*(tile%8+.5)/8),
                         rect["y"]+rect["height"]*(.02+.96*(tile//8+.5)/8))
    assert ev("pins.size===3")
    page.click("#undo")
    assert ev("pins.size===2")
    page.click("#redo")
    ev("treasures.forEach(collect);marks=new Set([...walls].filter(interior))")
    page.click("#check")
    assert "3/3 collected · 3/3 placed" in page.inner_text("#summary")
    for size, delay in [(5, 50000), (12, 0)]:
        page.click("#fresh")
        page.select_option("#kind", "Ranked")
        page.select_option("#size", str(size))
        page.fill("#code", "<test>")
        page.click("#launch")
        page.keyboard.press("m")
        ev("marks=new Set([...walls].filter(interior)); started-="+str(delay))
        page.click("#check")
    page.reload()
    page.click("#leader")
    assert page.locator("#times td:last-child").all_text_contents() == ["12×12 · <test>", "5×5 · <test>"]
    assert not errors, errors
    print("Modes and local rankings passed")
