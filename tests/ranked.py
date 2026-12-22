"""Run with python tests/ranked.py after installing Playwright and Chromium."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=which('chromium'))
 page=b.new_page()
 page.set_default_timeout(2500)
 page.on('dialog',lambda d:d.accept())
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content((Path(__file__).resolve().parents[1] / 'index.html').read_text())
 ev=page.evaluate
 def game(size):
  page.click('#fresh')
  page.select_option('#size',str(size))
  page.fill('#code','abc')
  page.click('#launch')
  assert not page.is_visible('#map') and not page.is_visible('#heading')
  page.keyboard.press('m')
  assert page.is_visible('#map') and not page.is_visible('#view')
  assert ev('walls.size-4*n===(n-1)**2')
  return ev('[...walls]')
 for size in [5,8,12,16]:
  walls=game(size)
  page.click('#check')
  assert 'D · 0' in page.inner_text('#summary')
  assert walls==game(size)
  r=page.locator('#map').bounding_box()
  unit=r['width']*.96/size
  x=r['x']+r['width']*.02
  y=r['y']+r['height']*.02+unit
  page.mouse.move(x+.5*unit,y);page.mouse.down();page.mouse.move(x+3.5*unit,y);page.mouse.up()
  assert ev('marks.size===4')
  page.click('#undo');assert ev('marks.size===0')
  page.click('#redo');assert ev('marks.size===4')
  page.mouse.click(x+.5*unit,y,button='right')
  assert ev('marks.size===3')
  page.keyboard.down('w')
  page.wait_for_timeout(100)
  page.keyboard.up('w')
  assert ev('distance===0')
  ev('marks=new Set([...walls].filter(interior))')
  page.click('#check')
  assert 'S+' in page.inner_text('#summary')
 game(8)
 page.keyboard.press('m')
 ev('started-=3600000')
 page.wait_for_function("document.getElementById('clock').textContent.startsWith('60:')")
 assert not ev('finished')
 page.keyboard.press('m')
 page.click('#check')
 assert ev('finished')
 page.mouse.click(x+.5*unit,y)
 assert ev('marks.size===0')
 page.click('#fresh')
 page.select_option('#kind','Practice')
 page.click('#launch')
 assert page.is_visible('#heading') and page.is_visible('#map')
 page.click('#hint')
 assert ev('hints===1')
 assert not errors, errors
 print('passed')
