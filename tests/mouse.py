"""Exercise native pointer lock and saved sensitivity in Chromium."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    page.set_default_timeout(3000)
    html = (Path(__file__).resolve().parents[1] / "index.html").read_text()
    page.route("http://localhost/**", lambda route: route.fulfill(body=html, content_type="text/html"))
    page.goto("http://localhost/")
    page.locator("#sensitivity").press("End")
    page.reload()
    assert page.inner_text("#amount") == "3.00×"
    page.click("#lock")
    page.wait_for_function("locked()")
    page.mouse.move(650, 350)
    page.wait_for_function("angle !== 0")
    page.keyboard.press("Escape")
    page.wait_for_function("!locked()")
    page.keyboard.press("l")
    page.wait_for_function("locked()")
    page.keyboard.press("m")
    page.wait_for_function("!locked()")
    page.keyboard.press("m")
    rect = page.locator("#view").bounding_box()
    before = page.evaluate("angle")
    page.mouse.move(rect["x"]+20, rect["y"]+50)
    page.mouse.down()
    page.mouse.move(rect["x"]+70, rect["y"]+50)
    page.mouse.up()
    page.wait_for_function("a => Math.abs(angle-a-150*Math.PI/view.clientWidth)<0.001", arg=before)
    print("Mouse controls passed")
