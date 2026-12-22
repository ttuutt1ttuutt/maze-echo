import * as T from '../vendor/three.js'
import {relics,rules as R} from './config.js'
import {floor,dist} from './game.js'

// World axes are east, elevation, south. A cell is three metres across.
const pi=Math.PI,box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,16,12)
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const lit=color=>new T.MeshBasicMaterial({color})
const matte=(color,map=null)=>new T.MeshLambertMaterial({color,map})
function mesh(parent,shape,color,x,y,z,w,h,d){
 const m=new T.Mesh(shape,color.isMaterial?color:matte(color))
 m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
const block=(g,...a)=>mesh(g,box,...a)
const oval=(g,...a)=>mesh(g,ball,...a)
function streak(c,x,y,w,h,tint){
 const grad=c.createLinearGradient(0,y,0,y+h)
 grad.addColorStop(0,tint);grad.addColorStop(1,'transparent')
 c.fillStyle=grad;c.fillRect(x,y,w,h)
}
function surface(type,random){
 const wall=type==='wall'
 return matte(0xffffff,paint(512,512,(c,w,h)=>{
  c.fillStyle=wall?'#b9b9a4':type==='floor'?'#747b71':'#85867b';c.fillRect(0,0,w,h)
  if(wall){
   c.fillStyle='#43615c';c.fillRect(0,258,w,254)
   c.fillStyle='#1c3838';c.fillRect(0,250,w,8);c.fillRect(0,476,w,36)
   c.fillStyle='#947354';c.fillRect(0,242,w,4)
  }
  const s=type==='ceiling'?128:64
  for(let x=0;x<w;x+=s)for(let y=wall?258:0;y<h;y+=s){
   c.fillStyle='rgba(8,19,16,'+random()*.21+')';c.fillRect(x,y,s,s)
   c.strokeStyle='#14201d80';c.lineWidth=2;c.strokeRect(x,y,s,s)
   c.strokeStyle='#e2e9d122';c.strokeRect(x+2,y+2,s-4,s-4)
  }
  for(let i=0;i<135;i++){
   const x=random()*w,y=random()*h,r=random()*88+9
   const grad=c.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,random()<.3?'#62331750':'#16191767');grad.addColorStop(1,'transparent')
   c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2)
  }
  if(wall)for(let i=0;i<100;i++){
   const x=random()*512,y=random()<.6?0:random()*480
   streak(c,x,y,1+random()*7,20+random()*200,'#291f15a0')
   c.fillStyle=random()<.5?'#473c31aa':'#b9af96bb'
   for(let j=0;j<65;j++)c.fillRect(x+(random()-.5)*28,y+random()**3*50,random()*6,random()*4)
  }
  for(let i=0;i<18;i++){
   let x=random()*512,y=random()*512
   c.strokeStyle='#070b0980';c.beginPath();c.moveTo(x,y)
   for(let j=0;j<20;j++){x+=random()*10-4;y+=random()*7;c.lineTo(x,y)}
   c.stroke()
  }
  for(let i=0;i<48000;i++){
   c.fillStyle=random()<.5?'#ffffff16':'#00000025'
   c.fillRect(random()*512,random()*512,1+random()*2,1+random()*2)
  }
  for(let i=0;i<4;i++){streak(c,0,0,512,55,'#0a0b0990');c.translate(512,0);c.rotate(pi/2)}
 }))
}
function sign(text,color='#c6cebb',back='#20312d'){
 return matte(0xffffff,paint(512,128,(c,w,h)=>{
  c.fillStyle=back;c.fillRect(0,0,w,h);c.strokeStyle=color;c.lineWidth=4;c.strokeRect(7,7,w-14,h-14)
  c.font='bold 65px monospace';c.fillStyle=color;c.textAlign='center';c.fillText(text,256,86,460)
  for(let i=0;i<500;i++)c.fillRect(Math.random()*w,Math.random()*h,2,1)
 }))
}
const steel=0x637472,rust=0x6c412d,black=0x171716,bone=0xd8c59e
function bed(g){
 block(g,rust,0,.175,0,.34,.035,.69)
 block(g,0x827560,0,.21,0,.32,.055,.66)
 oval(g,0xaca58e,0,.25,-.22,.15,.035,.09)
 for(const s of [-1,1]){
  for(const t of [-1,1]){
   block(g,steel,.15*s,.22,.32*t,.016,.36,.016)
   oval(g,black,.15*s,.044,.32*t,.032,.04,.018)
  }
  for(const y of [.29,.37])block(g,rust,0,y,.32*s,.31,.014,.014)
  for(let i=-2;i<=2;i++)block(g,steel,.05*i,.33,.32*s,.007,.08,.007)
  block(g,steel,.15*s,.11,0,.012,.014,.64)
 }
}
// Articulated patients with cloth folds, sunken sockets and exposed sutures.
function figure(g,variant,boss=false,witch=false,friend=false){
 const skin=friend?0xd49a74:witch?0x98826b:[0x899583,0xa59980,0x999184][variant%3]
 const cloth=friend?0xba553f:witch?0x302237:boss?0x634234:[0x81948d,0x81806a,0x706666][variant%3]
 const eye=lit(boss?0xff712f:witch?0xa1ffdb:friend?0x372617:0xd3d7ad)
 const body=group(g),head=group(body,0,.505,0),arms=[],legs=[]
 oval(body,cloth,0,.34,0,.096,.134,.065)
 mesh(body,new T.CylinderGeometry(.078,witch?.155:.1,witch?.37:.17,16),cloth,0,witch?.21:.3,0,1,1,.75)
 for(let j=-3;j<=3;j++)oval(body,cloth,j*.022,.3,-.055+.002*j*j,.009,.088,.009).rotation.z=j*.08
 oval(body,skin,0,.46,0,.038,.06,.036)
 oval(head,skin,0,.017,0,.061,.079,.064)
 oval(head,skin,0,-.024,-.018,.049,.047,.05)
 oval(head,skin,0,-.002,-.064,.011,.022,.014)
 oval(head,black,0,-.038,-.062,.026,.012,.008)
 for(let i=-2;i<=2;i++)oval(head,bone,i*.008,-.034,-.07,.003,.005,.002)
 for(const s of [-1,1]){
  oval(head,0x322524,s*.026,.015,-.055,.023,.017,.012)
  oval(head,eye,s*.026,.015,-.067,.008,.006,.005)
  oval(head,skin,s*.06,.006,0,.012,.022,.012)
  const arm=group(body,s*.087,.418,0)
  arms.push(arm)
  oval(arm,cloth,0,-.045,0,.035,.075,.036)
  oval(arm,skin,0,-.146,0,.022,.07,.024)
  oval(arm,skin,0,-.21,0,.024,.031,.016)
  for(let i=-2;i<=2;i++)oval(arm,skin,i*.009,-.24,-.005,.004,.027,.005)
  const leg=group(body,s*.045,.246,0);legs.push(leg)
  oval(leg,cloth,0,-.058,0,.04,.086,.045)
  oval(leg,skin,0,-.17,0,.025,.068,.032)
  oval(leg,black,0,-.223,-.014,.033,.024,.059)
 }
 if(witch||variant%2||friend){
  oval(head,black,0,.07,.009,.069,.043,.069)
  if(!friend)for(let i=0;i<19;i++){
   const a=i*.235-.55
   oval(head,black,.061*Math.cos(a),-.01,.061*Math.sin(a),.011,.084+(i%5)*.015,.016)
  }
 }
 if(!friend&&!witch){
  // Wrist bands, patient ID, dressings and a hanging cannula.
  block(body,bone,.05,.378,-.064,.044,.032,.004)
  for(let i=0;i<3;i++)block(body,black,.05,.371+i*.007,-.067,.029,.002,.002)
  for(const arm of arms)oval(arm,bone,0,-.183,0,.025,.009,.025)
  if(variant%3===0||boss){
   const tube=new T.CatmullRomCurve3([new T.Vector3(0,.477,-.071),new T.Vector3(.064,.421,-.106),
    new T.Vector3(.086,.25,-.096),new T.Vector3(.015,.224,-.117),new T.Vector3(-.063,.37,-.066)])
   mesh(body,new T.TubeGeometry(tube,20,.004,6,false),0x433226,0,0,0,1,1,1)
  }
  if(variant%3===1)oval(head,bone,.021,.016,-.06,.029,.024,.012)
  for(let i=0;i<7;i++){
   oval(body,0x50221e,-.047+.014*i,.393-.014*i,-.067,.007,.019,.004).rotation.z=.55
   oval(head,0x542c26,.006*i,.04+.003*i,-.06+i*.003,.002,.009,.004)
  }
  head.rotation.z=witch?0:variant%2?.22:-.23
 }
 if(boss){
  body.scale.set(1.32,1.28,1.28)
  for(let i=0;i<11;i++)oval(body,i%3?0x703c34:eye,.08+Math.sin(i)*.04,.447+Math.cos(i)*.042,-.05,.027,.034,.025)
 }
 if(witch){
  mesh(head,new T.ConeGeometry(.108,.22,24),cloth,0,.163,0,1,1,1).rotation.z=.28
  oval(head,cloth,0,.071,0,.143,.012,.129)
  oval(body,eye,0,.392,-.076,.012,.019,.01)
 }
 return {body,arms,legs,head}
}
function prop(g,k){
 const red=0x852b23
 if(k==='Witch'){figure(g,1,false,true);return}
 if(k==='Main exit'){
  for(const x of [-.16,.16]){
   block(g,0x33413d,x,.39,0,.31,.78,.045)
   block(g,black,x,.555,-.025,.21,.22,.018)
   for(let i=-2;i<=2;i++)block(g,steel,x+.04*i,.555,-.04,.007,.22,.009)
   block(g,steel,x,.35,-.045,.22,.024,.04)
  }
  block(g,sign('EXIT','#fff6df','#9b271c'),0,.852,0,.41,.11,.08)
  for(let i=-4;i<=4;i++)oval(g,rust,.033*i,.36+.004*i*i,-.075,.024,.012,.01)
  block(g,0xb58b46,0,.33,-.1,.06,.072,.035)
  return
 }
 if(k==='Hospital map'){
  for(let i=-1;i<=1;i++)block(g,bone,.056*i,0,0,.057,.14,.01).rotation.y=i*.32
  for(let i=0;i<5;i++)block(g,black,0,i*.019-.04,-.009,.047,.005,.005)
  block(g,red,.045,.02,-.018,.029,.009,.009)
 }else if(k==='Radar'){
  block(g,black,0,0,0,.11,.16,.05)
  oval(g,lit(0x54ce83),0,.02,-.03,.042,.042,.006)
  block(g,steel,.045,.105,0,.009,.09,.009)
 }else if(k==='Revolver'){
  block(g,steel,0,.025,0,.21,.034,.035)
  oval(g,black,-.034,.015,0,.042,.039,.03)
  block(g,rust,-.085,-.034,0,.044,.1,.04).rotation.z=-.25
  block(g,black,.084,.05,0,.014,.02,.01)
 }else if(k==='Medical pipe'){
  block(g,rust,0,0,0,.38,.027,.028)
  block(g,steel,.17,.03,0,.04,.077,.04)
 }else if(k==='Bandage'||k==='Ammunition'){
  block(g,k==='Bandage'?bone:0x4a5938,0,0,0,.17,.106,.09)
  if(k==='Bandage')for(const a of [0,pi/2])block(g,red,0,0,-.047,.07,.018,.006).rotation.z=a
  else for(let i=-2;i<=2;i++)oval(g,0xdba85e,.028*i,.05,0,.01,.037,.01)
 }else if(k===relics[4]){
  oval(g,bone,0,0,0,.061,.061,.061);oval(g,red,0,0,-.049,.035,.035,.02);oval(g,black,0,0,-.067,.014,.023,.005)
 }else if(k===relics[3]){
  mesh(g,new T.OctahedronGeometry(),lit(0xe03747),0,0,0,.065,.125,.065)
 }else{
  const leather=[0x57362d,0x432038,0x182b3c][relics.indexOf(k)]
  block(g,bone,0,0,0,.13,.16,.043)
  for(const s of [-1,1])block(g,leather,0,0,s*.025,.146,.176,.01)
  block(g,leather,-.068,0,0,.019,.174,.06)
  for(let i=0;i<=relics.indexOf(k);i++)block(g,0xe8b661,i*.024-.022,0,-.032,.008,.092,.004)
 }
 oval(g,lit(0xffdf96),0,.135,0,.009,.009,.009)
}
// Batch repeated hospital fixtures by geometry and finish.
function batch(root){
 const sets=new Map()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!o.isMesh)return
  const key=o.geometry.id+'/'+(o.material.map||o.material.isMeshBasicMaterial?o.material.id:o.material.color.getHex())
  if(!sets.has(key))sets.set(key,[])
  sets.get(key).push(o)
 })
 root.clear()
 for(const objects of sets.values()){
  const a=objects[0],m=new T.InstancedMesh(a.geometry,a.material,objects.length)
  objects.forEach((o,i)=>m.setMatrixAt(i,o.matrixWorld))
  m.castShadow=m.receiveShadow=true
  root.add(m)
 }
}
export function renderer(canvas,game,code){
 const r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
 // Split red and blue slightly at the edges of the tape.
 const tape=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace})
 const screen=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{feed:{value:tape.texture}},
  vertexShader:`varying vec2 coord;
   void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`uniform sampler2D feed;
   varying vec2 coord;
   void main(){
    vec2 d=coord-.5;
    vec2 shift=d*.006*dot(d,d);
    vec3 c=texture2D(feed,coord).rgb;
    c.r=texture2D(feed,coord+shift).r;
    c.b=texture2D(feed,coord-shift).b;
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`
 })))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(74,1,.024,10)
 scene.background=new T.Color(0x101916)
 scene.fog=new T.FogExp2(0x1b2824,.34)
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
 const torch=new T.SpotLight(0xfff8dd,9,6,.50,.8,1.5)
 torch.shadow.mapSize.set(512,512);torch.shadow.camera.near=.045;torch.shadow.bias=-.00035
 torch.castShadow=true
 const bounce=new T.PointLight(0xabcab6,.45,2,1.3)
 scene.add(torch,torch.target,bounce,camera)
 const rand=randomizer(code+'#decay'),{n,maze,beds}=game
 const textures=Array.from({length:4},()=>surface('wall',rand))
 const tiles=surface('floor',rand),ceiling=surface('ceiling',rand)
 const warning=sign('ISOLATION'),label=sign('+ WARD  /  07'),lamp=lit(0x788b79)
 const layers=[]
 for(let z=0;z<n;z++){
  const level=new T.Group()
  for(const id of maze.walls){
   const [x,y,v,f]=id.split(',').map(Number)
   if(z!==f)continue
   const side=group(level,x+(1-v)*.5,z+.5,y+v*.5)
   side.rotation.y=v?pi/2:0
   block(side,textures[Math.floor(rand()*4)],0,0,0,1.002,1,.07)
   for(const s of [-1,1]){
    block(side,0x403b30,0,-.135,.044*s,1,.032,.024)
    block(side,rust,0,.435,.06*s,1,.023,.025)
    if(rand()<.16){
     const plate=group(side,0,.105,.041*s)
     if(s<0)plate.rotation.y=pi
     block(plate,rand()<.5?warning:label,0,0,0,.43,.111,.01)
    }else if(rand()<.14){
     block(side,0x34413e,0,.19,.042*s,.43,.19,.013)
     for(let j=0;j<7;j++)block(side,black,0,.13+j*.02,.052*s,.38,.009,.01)
    }
   }
  }
  for(let x=0;x<n;x++)for(let y=0;y<n;y++){
   const t=x+y*n+z*n*n,g=group(level,x+.5,z,y+.5)
   const up=maze.shafts.has(t),down=maze.shafts.has(t-n*n)
   for(const [open,h,mat,base] of [[down,-.012,tiles,t-n*n],[up,1.012,ceiling,t]]){
    if(!open)block(g,mat,0,h,0,1,.024,1)
    else{
     const s=maze.eastLadders.has(base)?1:-1
     block(g,mat,-s*.235,h,0,.53,.024,1)
     for(const j of [-1,1])block(g,mat,s*.265,h,j*.45,.47,.024,.1)
    }
   }
   if(up||down){
    const s=maze.eastLadders.has(up?t:t-n*n)?1:-1
    for(const j of [-1,1])block(g,0xb39251,s*.437,up?.5:.1,j*.29,.036,up?1:.2,.034)
    for(let i=0;i<(up?8:2);i++)block(g,0xc5a050,s*.43,i/8+.05,0,.035,.029,.58)
   }
   if(!up&&((x+y+z)%3===0||x===Math.floor((n-1)/2)&&y===n-2)){
    block(g,black,0,.977,0,.31,.045,.69)
    for(const i of [-1,1])block(g,lamp,i*.066,.947,0,.044,.023,.59)
   }
   for(let i=0;i<3;i++)if(!down&&rand()<.33){
    block(g,i?0x594e3f:0x988e72,rand()*.7-.35,.002+i*.001,rand()*.7-.35,.088,.002,.12).rotation.y=rand()*pi
   }
  }
  beds.filter(b=>floor(b)===z).forEach(b=>bed(group(level,b.x,z,b.y)))
  batch(level);scene.add(level);layers.push(level)
 }
 const models=new Map(),patients=[],friend=figure(group(scene),0,false,false,true)
 const hands=group(camera,.17,-.16,-.35),held=['Revolver','Medical pipe','Bandage'].map(k=>{
  const g=group(hands);prop(g,k);g.scale.setScalar(.66);g.rotation.y=pi/2;return g
 })
 function draw(state,index,a,pitch,duo){
  const p=state.players[index],z=floor(p),time=state.time
  const resolution=Math.min(1,1120/innerWidth,780/innerHeight)
  const width=Math.round(innerWidth*resolution),height=Math.round(innerHeight*resolution)
  if(canvas.width!==width||canvas.height!==height){
   r.setSize(width,height,false);tape.setSize(width,height);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  }
  camera.position.set(p.x,p.z,p.y);camera.rotation.set(pitch,-a,0,'YXZ')
  torch.position.copy(camera.position);bounce.position.copy(camera.position)
  torch.target.position.copy(camera.position).add(camera.getWorldDirection(new T.Vector3()))
  const flash=p.shot-time>R.shotDelay-.085
  torch.intensity=flash?35:Math.sin(time*1.27)>.992&&Math.random()<.4?.9:10
  bounce.intensity=flash?2:.53
  const nearShaft=Array.from(maze.shafts).some(t=>Math.abs(floor(game.center(t))-z)<=1&&dist(game.center(t),p)<2.5)
  layers.forEach((g,i)=>g.visible=i===z||nearShaft&&Math.abs(i-z)===1)
  for(const g of models.values())g.visible=false
  for(const o of state.items){
   if(floor(o)!==z||dist(o,p)>6||!game.visible(p,o))continue
   if(!models.has(o.id)){
    const g=group(scene);prop(g,o.kind);models.set(o.id,g)
   }
   const g=models.get(o.id)
   g.visible=true
   const fixed=o.kind==='Witch'||o.kind==='Main exit'
   g.position.set(o.x,z+(fixed?0:.32+.018*Math.sin(time*2)),o.y)
   if(o.kind!=='Main exit')g.rotation.y=Math.atan2(g.position.x-p.x,g.position.z-p.y)
  }
  state.enemies.forEach((e,i)=>{
   const show=e.hp>0&&floor(e)===z&&dist(p,e)<6&&game.visible(p,e)
   if(!show){if(patients[i])patients[i].body.visible=false;return}
   const f=patients[i]??=figure(scene,i,e.boss)
   const u=e.awake?Math.min(1,Math.max(0,(time-e.awake)/R.wakeTime)):0
   const rise=u*u*(3-2*u),swing=Math.sin(time*10),stun=e.stun>time
   f.body.visible=true
   f.body.position.set(e.x,z+.31*(1-rise),e.y+.29*(1-rise))
   f.body.rotation.set((rise-1)*pi/2+(stun?-.48:0),-e.a,u>0&&u<1?.075*Math.sin(time*34):0,'YXZ')
   f.arms.forEach((arm,j)=>{
    arm.rotation.x=stun?0:rise*(1.25+.2*swing*(j?1:-1)+(e.attack-time>1.22?.7:0))
    f.legs[j].rotation.x=u===1&&!stun?swing*.38*(j?1:-1):0
   })
  })
  const q=state.players[1-index]
  friend.body.visible=duo&&q.hp>0&&floor(q)===z&&dist(q,p)>.22
  friend.body.position.set(q.x,q.z-.5,q.y);friend.body.rotation.y=-q.a
  held.forEach((o,i)=>o.visible=i===p.slot&&[p.gun,p.pipe,p.wraps>0][i])
  hands.rotation.x=flash?.18:0;hands.rotation.y=Math.max(0,p.swing-time-R.pipeDelay+.37)*4
  r.setRenderTarget(tape);r.render(scene,camera)
  r.setRenderTarget(null);r.render(screen,lens)
 }
 return draw
}
