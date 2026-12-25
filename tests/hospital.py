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
            constructor(url, protocols){
                super("ws://127.0.0.1:18764",protocols)
                this.addEventListener('message',e=>{if(window.blackout)e.stopImmediatePropagation()})
            }
            send(data){if(!window.blackout)super.send(data)}
        }""")
    pages = [context.new_page()]
    errors = []
    context.on("page", lambda t: t.on("pageerror",lambda error:errors.append(str(error))))
    a=pages[0]
    a.on("pageerror", lambda error:errors.append(str(error)))
    url=f"http://127.0.0.1:{server.server_port}/"
    # A cached pre-upgrade entry point used to bind a removed slider and
    # throw before registering Play Solo. Do not load unversioned modules.
    a.route("**/ward/main.js",lambda route:route.abort())
    if "--basic" in sys.argv:
        context.add_init_script("""window.AudioContext=class {constructor(){throw Error("audio denied")}}
            const original=HTMLCanvasElement.prototype.getContext
            HTMLCanvasElement.prototype.getContext=function(k,...args){
                return k.includes("webgl")?null:original.call(this,k,...args)
            }""")
    a.goto(url)
    assert a.is_visible(".version") and a.inner_text(".version")=="V1.12"
    a.click(".classic")
    a.wait_for_selector("#map")
    a.goto(url)
    a.evaluate("localStorage.setItem('maze-player','Alex')")
    a.click(".ward")
    a.wait_for_load_state()
    assert a.is_visible(".version") and a.inner_text(".version")=="V1.12"
    assert a.input_value("#nickname")=="Alex"
    size='16' if '--expert' in sys.argv else '8' if '--large' in sys.argv else '5'
    a.select_option('#size',size)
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
        assert t.is_hidden("#lobby")
        assert t.inner_text("#floor").endswith(size)
        assert t.locator("#game > canvas").count()==(3 if "--basic" in sys.argv else 2)
        before=t.evaluate("document.getElementById('plan').toDataURL()")
        t.keyboard.down("s")
        t.wait_for_function("before=>document.getElementById('plan').toDataURL()!==before",arg=before)
        t.keyboard.up("s")
        assert t.locator("#lock,#mapSize").count()==0
        assert "Recover books" in t.inner_text("#task")
        width=t.locator("#paper").bounding_box()["width"]
        t.click('#larger')
        assert t.locator("#paper").bounding_box()["width"]>width
        t.click('#smaller')
        assert t.is_hidden('#above')
        t.keyboard.press("c")
        t.keyboard.press("=")
        assert t.locator("#paper").bounding_box()["width"]>width
        t.keyboard.press("m")
        assert t.is_visible("#above") and t.is_visible("#closeMap")
        t.keyboard.press("m")
        assert t.is_visible("#paper")
        t.keyboard.press("h")
        t.wait_for_selector("#guide")
        t.keyboard.press("h")
        t.wait_for_function("document.querySelector('#timer').textContent > '00:00:00'")
    if '--basic' not in sys.argv:
        a.evaluate('''async()=>{
          const {loaded,actor,instance,surfaces}=await import('./ward/assets.js')
          const T=await import('./vendor/three.js')
          await loaded
          const root=new T.Group()
          for(const name of ['floor','wall','ceiling']){
            const m=surfaces[name]
            if(!m.map||!m.normalMap||!m.roughnessMap)throw Error(name)
          }
          for(const name of ['zombie_patient','witch','survivor','porter','matron','dwarf']){
            const rig=actor(root,name,.62)
            const bounds=new T.Box3().setFromObject(rig.body,true)
            if(Math.abs(bounds.min.y)>.001||Math.abs(bounds.max.y-.62)>.001)throw Error('Bad bind pose')
            for(const clip of name==='witch'?['Idle']:['Idle','Wake','Walk','Bite']){
              rig.play(clip,1)
              if(!rig.head||!rig.mixer.getRoot().animations.some(c=>c.name===clip))throw Error(clip)
            }
          }
          const {animatePatient,animateSurvivor,animateWitch}=await import('./ward/poses.js')
          for(const name of ['survivor','porter','matron','dwarf']){
            const rig=actor(root,name,.62)
            let face
            rig.model.traverse(o=>{if(o.material?.name==='Portrait')face=o})
            if(!face?.isSkinnedMesh||!face.material.map||!face.skeleton.bones.includes(rig.head))throw Error(name+' face')
            const p={x:0,y:0,a:0,pitch:0,shot:0}
            animateSurvivor(rig,p,0,-1,0)
            p.y=-.08;p.pitch=.8
            animateSurvivor(rig,p,.1,0,0)
            if(rig.head.rotation.x<.3||!rig.pose.weight)throw Error(name+' motion')
          }
          const patient=actor(root,'zombie_patient',.62)
          const e={x:0,y:0,a:0,awake:1,crawl:true}
          animatePatient(patient,e,4)
          const height=patient.pose.hips.position.y,arm=patient.arms[0].rotation.x
          e.y=-.06
          animatePatient(patient,e,4.12)
          if(!(height<.5&&Math.abs(arm-patient.arms[0].rotation.x)>.05))throw Error('Crawl stride')
          e.bite=5
          const wind=animatePatient(patient,e,4.85)
          e.bite=0;e.snap=5
          const hit=animatePatient(patient,e,5)
          if(!(wind<0&&hit>.1&&animatePatient(patient,e,5.6)===0))throw Error('Bite timing')
          patient.pose.reset()
          if(patient.pose.hips.position.y!==.92||patient.pose.spine.rotation.x!==0)throw Error('Ragdoll handoff')
          const partner=actor(root,'survivor',.62)
          animateSurvivor(partner,e,6,1,0)
          const raised=partner.arms[1].rotation.x
          animateSurvivor(partner,e,6.1,1,1)
          if(!(partner.arms[1].rotation.x<raised&&partner.pose.spine.rotation.y>.3))throw Error('Melee swing')
          const witch=actor(root,'witch',.62)
          animateWitch(witch,1,0,false)
          animateWitch(witch,1.1,1,true)
          if(!(witch.head.rotation.y>witch.pose.spine.rotation.y&&witch.pose.spine.rotation.y>0))throw Error('Witch turn')
          for(const key of ['revolver','medical_pipe','hand','crowbar','iv_stand','radar','book','crystal','eye','wheelchair','gurney','ward_clock','extinguisher','transport','transport_ox','med_cart','ward_leaf','ward_sash','ward_louvre','ward_bed']){
            if(instance(root,key,1).children[0] instanceof T.Box3Helper)throw Error(key)
          }
          if(!(instance(root,'missing',1).children[0] instanceof T.Box3Helper))throw Error('Missing fallback')
        }''')
    a.bring_to_front()
    a.keyboard.press("l")
    a.wait_for_function("!!document.pointerLockElement")
    a.mouse.click(350,250)
    a.wait_for_function("document.getElementById('log').textContent.includes('Equip')")
    a.bring_to_front()
    a.keyboard.press("l")
    a.wait_for_function("!document.pointerLockElement")
    if len(pages)==1:
        a.keyboard.press('Enter')
        assert a.is_visible('#log') and a.is_hidden('#say')
        a.keyboard.press('Enter')
        assert a.is_hidden('#chat')
    if len(pages)==2:
        assert "Jo" in a.inner_text("#partner")
        assert "Sam" in b.inner_text("#partner")
        if '--soak' in sys.argv:
            b.evaluate("window.blackout=true")
            a.wait_for_function("document.getElementById('log').textContent.includes('Connection interrupted')")
            b.evaluate("window.blackout=false")
            for t in pages:
                t.wait_for_function("document.getElementById('log').textContent.includes('Connection restored')")
            a.wait_for_timeout(65000)
            assert all(t.is_hidden('#lobby') for t in pages)
            b.reload()
            b.fill("#nickname","Jo")
            b.click("#join")
            b.wait_for_selector("#paper")
            b.wait_for_function("document.querySelector('#timer').textContent > '00:00:05'")
        b.keyboard.press("Enter")
        b.keyboard.type("Meet by the ladder")
        b.keyboard.press("Enter")
        a.wait_for_function("document.getElementById('log').textContent.includes('Jo · Meet by the ladder')")
    # Before finding the map, detect the test pickup at
    # two cells when the pulse crosses it, and persist its marker until pickup.
    a.goto(url+"hospital.html")
    a.evaluate("""async()=>{
      const {createWard}=await import('./ward/game.js'),{hud}=await import('./ward/hud.js')
      document.getElementById('game').hidden=false
      const game=createWard('scanner',5),s=game.state,p=s.players[0]
      p.color='#65a4ff'
      s.radar=true
      s.items=[{...p,id:'gold',kind:'Revolver',y:p.y-2},{...p,id:'witch',kind:'Witch',y:p.y-1}]
      const draw=hud(game,0,false,t=>window.marked=t),plan=document.getElementById('plan')
      const ctx=document.getElementById('radar').getContext('2d')
      const echo=()=>ctx.getImageData(62,34,1,1).data[0]
      draw(p,3,'')
      const before=plan.toDataURL()
      s.time=.4;draw(p,3,'')
      if(echo()>120)throw Error('Early radar return')
      s.time=1.2;draw(p,3,'')
      if(echo()<120||before===plan.toDataURL())throw Error('Radar sweep failed')
      const marked=plan.toDataURL()
      s.time=4;draw(p,3,'')
      if(marked!==plan.toDataURL())throw Error('Lost marker')
      s.items.shift();draw(p,3,'')
      if(before!==plan.toDataURL())throw Error('Stale marker')
      s.items.push({...p,id:'drop-1',kind:'Bandage',y:p.y-2});draw(p,3,'')
      if(marked!==plan.toDataURL())throw Error('Missing drop')
      s.items.pop()
      s.map=true;draw(p,3,'')
      if(before===plan.toDataURL())throw Error('Map failed to reveal floor')
      const purple=()=>{
        const data=plan.getContext('2d').getImageData(0,0,480,480).data
        for(let i=0;i<data.length;i+=4)if(data[i]===170&&data[i+1]===64&&data[i+2]===238)return true
        return false
      }
      if(!purple())throw Error('Missing Witch marker')
      s.radar=false;draw(p,3,'')
      if(purple())throw Error('Witch revealed without radar')
      s.radar=true;draw(p,3,'')
      const full=plan.toDataURL()
      document.getElementById('dimension').click()
      draw(p,3,'')
      if(full===plan.toDataURL())throw Error('No 3D projection')
      document.getElementById('above').click()
      draw(p,3,'')
      if(document.getElementById('level').textContent!=='F2')throw Error('Floor selection')
      p.z=2.5;draw(p,3,'')
      if(!document.getElementById('level').textContent.startsWith('F3'))throw Error('Lost floor follow')
      document.getElementById('below').click();draw(p,3,'')
    }""")
    # In the angled stack the selected second floor is below canvas center.
    plan=a.locator('#plan')
    rect=plan.bounding_box()
    a.mouse.click(rect['x']+rect['width']/2,rect['y']+rect['height']*288.5/480)
    assert a.evaluate('window.marked')==37
    assert not errors,errors
    print("Hospital browser checks passed")
    server.shutdown()
