import {interior} from './interior.js'
import {loaded,surfaces,instance,actor} from './assets.js'
import {animatePatient,animateWitch,animateSurvivor} from './poses.js'
export {loaded}
import {collapse} from './ragdoll.js'
import * as T from '../vendor/three.js'
import {relics,rules as R} from './config.js'
import {floor,dist,facing} from './game.js'

// World axes are east, elevation, south. A cell is three metres across.
const pi=Math.PI,box=new T.BoxGeometry()
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 fn(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const lit=color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.85})
const matte=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.84})
function mesh(parent,shape,color,x,y,z,w,h,d){
 const m=new T.Mesh(shape,color.isMaterial?color:matte(color))
 m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
const block=(g,...a)=>mesh(g,box,...a)
function sign(text,color='#c6cebb',back='#20312d'){
 return matte(0xffffff,paint(512,128,(c,w,h)=>{
  c.fillStyle=back;c.fillRect(0,0,w,h);c.strokeStyle=color;c.lineWidth=4;c.strokeRect(7,7,w-14,h-14)
  c.font='bold 65px monospace';c.fillStyle=color;c.textAlign='center';c.fillText(text,256,86,460)
  for(let i=0;i<500;i++)c.fillRect(Math.random()*w,Math.random()*h,2,1)
 }))
}
const rust=0x724835,black=0x171716
const gear=['Revolver','Medical pipe','Bandage','Crowbar','IV stand']
const sizes=[.122,.39,.118,.39,.47]
function modelIndex(p){return gear.indexOf(p.bag[p.slot]?.kind)}
function survivor(scene,avatar){
 const small=avatar==='dwarf'
 const rig=actor(scene,avatar,small?.52:.62)
 if(small&&rig.head){
  rig.head.scale.setScalar(1.08)
  rig.bone('Spine').scale.x=1.14
 }
 function customize(q){
  // The bundled survivor's uniform is vertex-painted teal.
  const tint=new T.Color(q.color||'#4cd5bc')
  rig.model.traverse(m=>{
   if(!m.isSkinnedMesh||m.material.name==='Portrait'||!m.geometry.attributes.color)return
   m.userData.tinted=true
   m.geometry=m.geometry.clone()
   const c=m.geometry.attributes.color
   for(let i=0;i<c.count;i++){
    const green=c.getY(i)
    if(green>c.getX(i)*2.4&&green>=c.getZ(i)){
     const fade=green/.33
     c.setXYZ(i,tint.r*fade,tint.g*fade,tint.b*fade)
    }
   }
  })
  const extra={'Glasses':'glasses','Face mask':'mask','Headlamp':'headlamp'}[q.accessory]
  const coat={'Lab coat':'coat','Patient gown':'gown'}[q.outfit]
  if(extra&&rig.head){
   const accessory=instance(rig.head,extra,extra==='headlamp'?.163:extra==='mask'?.238:.24,false)
   if(extra==='mask')accessory.position.set(0,-.058,small?-.021:.016)
   if(extra==='headlamp')accessory.position.set(0,-.065,.012)
  }
  if(coat&&rig.bone('Spine'))instance(rig.bone('Spine'),coat,.96,false)
 }
 const grip=rig.bone('HandR')||rig.body
 const items=gear.map((k,i)=>{
  const m=instance(grip,k,sizes[i]/(grip===rig.body?1:rig.model.scale.x),false)
  if(grip!==rig.body){
   m.rotation.set(0,pi/2,i===0?-pi/2:0,'YXZ')
   m.position.set(-.027,i===0?-.177:-.084,i===0?-.017:i===2?-.018:-.195)
  }
  return m
 })
 let last
 return (q,time,show)=>{
  rig.body.visible=show
  if(!show)return
  if(!last)customize(q)
  rig.body.position.set(q.x,q.z-.5+(q.travel?.kind==='Window'?.24*Math.sin(q.travel.t*Math.PI):0),q.y)
  rig.body.rotation.y=-q.a
  last=true
  const slot=modelIndex(q)
  items.forEach((m,i)=>m.visible=i===slot&&!q.travel&&!q.climb)
  animateSurvivor(rig,q,time,slot,[1,3,4].includes(slot)?swingPhase(q.swing-time):0)
 }
}
// Reuse the co-op character and its equipment bindings in the fitting view.
// Render on input only, so an idle lobby doesn't run a second game loop.
export function preview(canvas){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,8)
 const r=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const light=(color,power,x,y,z)=>{
  const source=new T.DirectionalLight(color,power)
  source.position.set(x,y,z);scene.add(source)
 }
 light(0xffdfbe,2.05,-3,4,4)
 light(0x91ddea,2.9,2,2,-3)
 scene.add(new T.HemisphereLight(0xe4f4ff,0xcbbdb5,1.65))
 const stage=new T.Group()
 scene.add(stage)
 const form=document.getElementById('setup')
 let angle=-.24,previous,draw,person,frame,disposed=false
 function paint(){
  if(disposed||!canvas.clientWidth)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  const half=person.avatar==='dwarf'?.149:.158
  camera.position.set(0,person.avatar==='dwarf'?.397:.49,2)
  camera.left=-half*w/h;camera.right=-camera.left
  camera.top=half;camera.bottom=-half
  camera.updateProjectionMatrix()
  r.setPixelRatio(Math.min(devicePixelRatio,1.6))
  r.setSize(w,h,false)
  person.a=Math.PI-angle
  draw(person,0,true)
  r.render(scene,camera)
 }
 function clear(){
  stage.traverse(o=>{if(o.userData.tinted)o.geometry.dispose()})
  stage.clear()
 }
 function change(){
  clear()
  const get=id=>document.getElementById(id).value
  person={avatar:get('avatar'),color:get('shirt')||'#4cd5bc',accessory:get('accessory'),outfit:get('outfit'),
   x:0,y:0,z:.5,pitch:0,slot:3,bag:[]}
  draw=survivor(stage,person.avatar)
  paint()
 }
 function rotate(by){
  angle+=by
  cancelAnimationFrame(frame);frame=requestAnimationFrame(paint)
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);previous=e.clientX}
 canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  rotate((e.clientX-previous)*.012);previous=e.clientX
 }
 canvas.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
   e.preventDefault();rotate(e.key==='ArrowLeft'?-.25:.25)
  }
 }
 canvas.ondblclick=()=>rotate(-angle)
 const update=e=>{if(['avatar','shirt','outfit','accessory'].includes(e.target.id))change()}
 form.addEventListener('change',update)
 canvas.parentElement.hidden=false
 change()
 const observer=new ResizeObserver(paint)
 observer.observe(canvas)
 return ()=>{
  disposed=true;observer.disconnect();cancelAnimationFrame(frame)
  form.removeEventListener('change',update)
  clear();r.dispose();canvas.parentElement.hidden=true
 }
}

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
function streak(c,x,y,w,h,tint){
 const grad=c.createLinearGradient(0,y,0,y+h)
 grad.addColorStop(0,tint);grad.addColorStop(1,'transparent')
 c.fillStyle=grad;c.fillRect(x,y,w,h)
}
function broadcast(){
 const image=paint(256,160,(c,w,h)=>{
  const rand=randomizer('last broadcast')
  c.fillStyle='#050309';c.fillRect(0,0,w,h)
  const oval=(x,y,a,b,color)=>{
   c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,2*pi);c.fill()
  }
  const skin=c.createRadialGradient(128,70,8,128,70,100)
  skin.addColorStop(0,'#fff6d5');skin.addColorStop(.62,'#897c65');skin.addColorStop(1,'#110f18')
  oval(128,57,85,122,skin);oval(128,139,32,47,'#18050b')
  oval(128,140,25,41,'#050206')
  for(const x of [86,170]){
   oval(x,42,32,24,'#1a1116');oval(x,44,25,19,'#050409')
   oval(x,44,8,8,'#fff5df');oval(x,44,3,6,'#b70903')
   for(let i=0;i<10;i++)streak(c,x-18+rand()*36,58,2,rand()*80,'#2c070a')
  }
  for(let i=0;i<4000;i++){
   c.fillStyle=rand()<.5?'#ffffff26':'#00000048'
   c.fillRect(rand()*w,rand()*h,rand()*7,1)
  }
  for(let i=0;i<h;i+=3){c.fillStyle='#0004';c.fillRect(0,i,w,1)}
 })
 return new T.MeshStandardMaterial({map:image,emissiveMap:image,emissive:0xffffff})
}
function corridor(){
 const map=paint(256,160,(c,w,h)=>{
  c.fillStyle='#010306';c.fillRect(0,0,w,h)
  c.translate(128,78)
  for(let i=0;i<9;i++){
   const scale=.74**i
   c.save();c.scale(scale,scale)
   c.fillStyle=i%2?'#182622':'#21342e';c.fillRect(-132,-84,264,168)
   c.fillStyle='#0c1416';c.fillRect(-132,8,264,80)
   c.fillStyle='#76847e';c.fillRect(-28,-76,56,5)
   c.fillStyle='#020607'
   for(const side of [-1,1])c.fillRect(side*112-8,-47,16,103)
   c.fillStyle='#05090b';c.fillRect(-96,-62,192,126)
   c.fillStyle='rgba(0,0,0,'+i*.1+')';c.fillRect(-132,-84,264,168)
   c.restore()
  }
  for(let y=-78;y<82;y+=3){c.fillStyle='#0006';c.fillRect(-128,y,256,1)}
 })
 return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff})
}
// The monitor GLB has a curved glass face in local +Z. Assign just its
// front triangles to a second material, retaining the bezel and casing.
// Curved CRT glass and recessed bezel, with the broadcast on the glass itself.
function television(bay,design,blank){
 const tv=group(bay,0,.60),shell=[0x48473f,0x242e32,0xaba78c,0x553728][design]
 block(tv,black,0,0,-.026,.277,.189,.064)
 block(tv,shell,0,0,.012,.321,.238,.063)
 const geo=new T.PlaneGeometry(.254,.189,24,16),v=geo.attributes.position
 for(let i=0;i<v.count;i++){
  const x=v.getX(i)/.127,y=v.getY(i)/.0945
  v.setXYZ(i,v.getX(i)*(1-.036*y*y),v.getY(i)*(1-.036*x*x),.045+.014*(1-x*x)*(1-y*y))
 }
 geo.computeVertexNormals()
 const glass=new T.Mesh(geo,blank)
 glass.position.x=-.018;tv.add(glass)
 for(let i=0;i<10;i++)block(tv,black,.135,.091-i*.009,.046,.032,.004,.003)
 for(let i=0;i<=design;i++)block(tv,0xb2aa95,.135,-.085+i*.019,.049,.021,.011,.009)
 block(tv,lit(0xa23922),.138,-.003,.048,.007,.006,.005)
 if(design===1||design===3)block(tv,shell,0,-.126,.019,.31,.015,.081)
 if(design>=2)block(tv,black,0,.13,0,.1,.017,.021)
 return glass
}
function securityDoor(g){
 const metal=0x69746e
 for(const s of [-1,1]){
  block(g,0x24302e,s*.346,.417,0,.038,.835,.075)
  const leaf=group(g,s*.162,.403,-.008)
  block(leaf,0x435f57,0,0,0,.317,.797,.045)
  block(leaf,metal,0,-.317,-.026,.305,.147,.008)
  block(leaf,metal,0,.188,-.027,.17,.278,.012)
  block(leaf,0x15242a,0,.188,-.036,.146,.247,.008)
  for(let i=-3;i<=3;i++)block(leaf,0x415554,i*.019,.188,-.042,.002,.244,.002)
  for(const x of [-.1,.1])block(leaf,black,x,-.05,-.042,.037,.059,.047)
  block(leaf,0xb7b9a8,0,-.05,-.068,.28,.025,.018)
  for(const y of [-.26,0,.26])block(leaf,metal,s*.157,y,-.026,.017,.065,.018)
 }
 block(g,metal,0,.819,0,.73,.037,.08)
 const plate=group(g,0,.88,-.014);plate.rotation.y=pi
 block(plate,sign('EXIT  /  01','#f4edcf','#753026'),0,0,0,.344,.093,.06)
 block(g,0xb49356,0,.441,-.045,.07,.069,.027)
 block(g,black,0,.441,-.061,.012,.03,.006)
}
function trunkModel(trunk){
 const steel=0x848277,oak=0x583725
 for(const s of [-1,1]){
  block(trunk,oak,s*.187,.093,0,.021,.185,.269)
  for(let j=0;j<4;j++)block(trunk,j%2?oak:0x674330,0,.026+j*.044,.126*s,.36,.042,.017)
  for(const x of [-.155,.155]){
   block(trunk,steel,x,.093,s*.137,.026,.185,.008)
   for(const y of [.024,.157])block(trunk,0xd0b07b,x,y,s*.143,.009,.009,.006)
  }
 }
 block(trunk,black,0,.009,0,.37,.018,.26)
 const top=group(trunk,0,.185,-.135)
 for(let j=0;j<7;j++){
  const y=.017+.026*Math.sin(j*pi/6)
  block(top,oak,0,y,.021+j*.038,.394,2*y,.038)
  for(const x of [-.155,.155])block(top,steel,x,2*y,.021+j*.038,.027,.009,.04)
 }
 block(top,0xb38e4c,0,-.013,.28,.048,.094,.012)
 block(top,black,0,-.038,.288,.01,.021,.006)
 return top
}
function staticFrame(path){
 const map=paint(256,160,(c,w,h)=>{
  c.drawImage(path,0,0)
  const frame=c.getImageData(0,0,w,h)
  for(let i=0;i<frame.data.length;i+=4){
   const noise=Math.random()**3*(Math.floor(i/(4*w))%3?170:75)
   for(let k=0;k<3;k++)frame.data[i+k]+=noise
  }
  c.putImageData(frame,0,0)
 })
 return new T.MeshBasicMaterial({map})
}
function swingPhase(remaining){
 const t=1-Math.max(0,Math.min(1,remaining/R.swingTime))
 const smooth=v=>v*v*(3-2*v)
 if(t<.32)return -.42*smooth(t/.32)
 if(t<.65)return -.42+1.42*smooth((t-.32)/.33)
 return 1-smooth((t-.65)/.35)
}
export function renderer(canvas,game,code,scare=()=>{},buzz=()=>{}){
 const r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(74,1,.024,10)
 scene.background=new T.Color(0x101916)
 scene.fog=new T.FogExp2(0x1b2824,.255)
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.22
 const torch=new T.SpotLight(0xfff8dd,9,6,.59,.8,1.5)
 torch.shadow.mapSize.set(512,512);torch.shadow.camera.near=.045;torch.shadow.bias=-.00035
 torch.castShadow=true
 const bounce=new T.PointLight(0xabcab6,.45,2,1.3)
 scene.add(torch,torch.target,bounce,camera)
 const {n,maze,beds}=game
 const {floor:tiles,ceiling,wall}=surfaces
 const lamp=lit(0xb6caba),alarmLamp=lit(0x362422)
 const ambient=new T.HemisphereLight(0xb4d2ec,0x625445,.48)
 const lights=Array.from({length:3},()=>new T.PointLight(0xffe7bb,1,2.4,1.7))
 scene.add(ambient,...lights)
 const fixtures=[],screens=[],boxes=[],face=broadcast(),hall=corridor()
 const snow=Array.from({length:6},()=>staticFrame(hall.map.image))
 const blank=matte(0x070c0d)
 const chest=game.state.items.find(o=>o.chest)
 const trunk=group(scene,chest.x,floor(chest),chest.y)
 trunk.rotation.y=-chest.side*pi/2
 const lid=trunkModel(trunk)
 const boxLabel=sign('⚡ POWER','#201705','#efbf49')
 const freeBay=(x,y,z)=>{
  const t=x+y*n+z*n*n
  return !maze.shafts.has(t)&&!maze.shafts.has(t-n*n)
 }
 const torchBody=group(camera)
 instance(torchBody,'flashlight',.174,false)
 instance(torchBody,'hand',.195,false).position.set(-.004,-.006,.014)
 const decor=interior(scene,game,{group,block,sign,lit,paint,matte,wall,instance})
 const boards=['OBSERVATIONS','INFECTION CONTROL','EVACUATION'].map((title,i)=>matte(0xffffff,paint(384,448,(c,w,h)=>{
  c.fillStyle=['#d5cca8','#e1d6b9','#bcbca5'][i];c.fillRect(0,0,w,h)
  c.fillStyle=i===1?'#7a211a':'#304e49';c.fillRect(8,8,w-16,65)
  c.fillStyle='#efe9d1';c.font='bold 29px monospace';c.fillText(title,24,51)
  c.fillStyle='#45453b';c.font='bold 18px monospace'
  c.fillText('ST. VINCENT   /   WARD 13',19,108)
  for(let j=0;j<12;j++){
   c.fillStyle='#8c8771';c.fillRect(19,139+j*24,343,2)
   c.fillStyle=j===5?'#922d19':'#383b37'
   for(let x=22;x<327;x+=12+Math.random()*27)c.fillRect(x,132+24*j,Math.random()*23,3)
  }
 })))
 const radiograph=matte(0xffffff,paint(310,385,(c,w,h)=>{
  c.fillStyle='#0f2227';c.fillRect(0,0,w,h)
  c.strokeStyle='#9cbbbf87';c.lineWidth=8;c.shadowBlur=13;c.shadowColor='#a6f4fb'
  for(const s of [-1,1])for(let i=0;i<11;i++){
   c.beginPath();c.moveTo(155+s*13,42+i*23)
   c.bezierCurveTo(155+s*119,i*23-2,155+s*168,87+i*23,155+s*19,113+i*21);c.stroke()
  }
  for(let i=0;i<24;i++){c.fillStyle='#8fa4b288';c.fillRect(143,6+i*15,24,12)}
  c.fillStyle='#e6eeec';c.font='18px monospace';c.fillText('R   13-07   PA',16,365)
 }))
 const shaftSign=sign('SHAFT'),layers=[]
 function buildFloor(z){
  const rand=randomizer(code+'#floor'+z)
  const level=new T.Group()
  const dynamic=group(scene)

  decor.floor(level,dynamic,z)
  let remaining=5
  const wallChoices=randomizer(code+'#art'+z)
  for(const id of maze.walls){
   const [x,y,v,f]=id.split(',').map(Number)
   if(z!==f||['Vent','Window'].includes(game.cuts.get(id)?.kind))continue
   const side=group(level,x+(1-v)*.5,z+.5,y+v*.5)
   side.rotation.y=v?pi/2:0
   block(side,wall,0,0,0,1,.97,.07)
   for(const s of [-1,1]){
    const sx=v?x+(s<0?-1:0):x,sy=v?y:y+(s<0?-1:0)
    if(sx<0||sy<0||sx>=n||sy>=n||!freeBay(sx,sy,z))continue
    const mounted=game.shelves.some(o=>floor(o)===z&&Math.floor(o.x)===sx&&Math.floor(o.y)===sy&&maze.edge(sx,sy,o.side,z)===id)
    const cell={x:sx+.5,y:sy+.5,z:z+.5}
    if(mounted||game.cuts.has(id)||maze.obstacles[z].some(o=>o.kind!=='Chair'&&game.tile(o)===game.tile(cell))||
       maze.rooms.some(o=>o.z===z&&o.wall===x&&o.signY===y&&v))continue
    block(side,0x403b30,0,-.135,.044*s,1,.032,.024)
    block(side,rust,0,.435,.06*s,1,.023,.025)
    // Five slots per floor and 27 designs allow at most three of any design.
    if(!remaining||wallChoices()>.42)continue
    const design=((z*5+5-remaining--)*11)%27
    const board=group(side,0,.109,.05*s)
    if(s<0)board.rotation.y=pi
    if(design<4){
     block(board,0x383e3b,0,0,0,.322,.408,.025)
     block(board,design===3?radiograph:boards[design],0,0,.014,.295,.373,.006)
     block(board,0x837867,0,.19,.019,.11,.028,.012)
    }else if(design===4||design===5){
     const art=instance(board,design===4?'extinguisher':'ward_clock',design===4?.308:.252,false)
     art.position.z=design===4?.056:.014
    }else if(design<9){
     const count=design-3
     block(board,0x52605d,0,0,0,.096*count,.279,.026)
     for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*.095
      block(board,[0x973d24,0x728487,0xc3b695][j%3],x,0,.034,.081,.24,.042)
      block(board,black,x,.063,.058,.046,.009,.004)
      block(board,0xe2d6bd,x,-.04,.058,.041,.06,.004)
     }
    }else if(design<14){
     const rows=design-6
     block(board,0x303c39,0,0,0,.356,rows*.035,.029)
     for(let j=0;j<rows;j++)block(board,0x7a8579,0,(j-(rows-1)/2)*.035,.019,.325,.024,.027).rotation.x=.36
    }else{
     const text=['OXYGEN','NO SMOKING','LINEN','X-RAY','STAFF ONLY','WASH HANDS','QUIET','HAZARD','BIOWASTE','ISOLATION','NURSE CALL','MEDICAL GAS','STERILE'][design-14]
     block(board,sign(text,'#e9dfbd',['#772c24','#214740','#334550'][design%3]),0,0,0,.42,.116,.016)
     if(design%2)for(let j=0;j<3;j++)block(board,j===1?rust:black,(j-1)*.069,-.107,0,.042,.048,.043)
    }
   }
  }
  for(const room of maze.rooms.filter(o=>o.z===z)){
   const f=room.fixture
   if(f){
    const bay=group(dynamic,f.x,z,f.y)
    bay.rotation.y=room.right?-pi/2:pi/2
    if(f.desk){
     instance(bay,'desk',.91)
     for(let i=0;i<4;i++){
      const file=group(level,f.x,z+.532+i*.013,f.y+.22)
      file.rotation.y=rand()*.16
      block(file,i%2?0xceb284:0xd6cfbc,0,0,0,.13,.012,.184)
      block(file,0x5c5545,.04,.008,0,.009,.002,.068)
     }
    }
    else{
     const picture=television(bay,f.design,blank)
     if(picture)screens.push({...f,picture,pathway:rand()<.55,since:null,armed:true,until:0,rand:randomizer(code+z+room.name)})
    }
   }
   if(game.cuts.has(maze.edge(room.wall,room.signY,3,z)))continue
   const plate=group(level,room.wall+(room.right?-.045:.045),z+.64,room.signY+.5)
   plate.rotation.y=room.right?-pi/2:pi/2
   block(plate,sign(room.name),0,0,0,.58,.133,.012)
   block(plate,alarmLamp,0,.134,0,.11,.038,.04)
  }
  for(const shelf of game.shelves.filter(o=>floor(o)===z)){
   const rack=group(dynamic,shelf.x,z,shelf.y)
   const panels=shelf.design
   for(let i=0;i<panels;i++){
    const x=(i-(panels-1)/2)*.064
    block(rack,i%2?0x965438:0xd0c6ac,x,shelf.rack?.35:.28,.053,.052,.095,.065)
    block(rack,black,x,shelf.rack?.402:.332,.053,.034,.012,.04)
   }
   rack.rotation.y=-shelf.side*pi/2
   instance(rack,shelf.rack?'rack':'shelf',shelf.rack?.55:.74,false)
  }
  for(const o of maze.obstacles[z]){
   if(o.kind!=='Chair')continue
   const chair=group(dynamic,o.x,z,o.y)
   if(o.design<2){
    instance(chair,o.design?'transport_ox':'transport',.263)
   }else{
    const cart=instance(chair,'med_cart',.27)
    if(o.design<4)cart.scale.y*=.73
    if(o.design%2)instance(chair,'Bandage',.096).position.set(0,o.design<4?.173:.236,0)
   }
   decor.chairs.push([chair,o]);chair.rotation.y=o.cart?pi:0
  }
  const panel=game.state.panels.find(p=>floor(p)===z)
  if(panel){
   const box=group(dynamic,panel.x,z+.52,panel.y)
   instance(box,'breaker',.38,false).position.z=-.02
   const cover=group(box,-.16,0,.048)
   instance(cover,'cover',.38,false).position.x=.16
   block(cover,boxLabel,.16,.042,.012,.262,.075,.01)
   const lever=group(box,0,0,.022)
   instance(lever,'lever',.152,false)
   const led=block(box,lit(0xff963e),0,.207,.019,.02,.012,.012)
   boxes.push({z,cover,lever,led})
  }
  for(let x=0;x<n;x++)for(let y=0;y<n;y++){
   const t=x+y*n+z*n*n,g=group(level,x+.5,z,y+.5)
   const up=maze.shafts.has(t),down=maze.shafts.has(t-n*n)
   if(!up&&!down&&!game.state.items.some(o=>game.tile(o)===t)&&!maze.obstacles[z].some(o=>game.tile(o)===t)&&!game.fixtures.some(o=>o.t===t||o.u===t)&&rand()<.16){
    const papers=group(g,.22,.002,.14)
    for(let i=0;i<3;i++){
     const sheet=group(papers,rand()*.12,.001*i,rand()*.12)
     sheet.rotation.y=rand()*2
     block(sheet,0xbeb397,0,0,0,.075,.0006,.105)
     for(let j=0;j<5;j++)block(sheet,0x646155,0,.00038,-.035+j*.008,.054,.00013,.003)
    }
   }
   for(const [open,h,mat,base] of [[down,-.012,tiles,t-n*n],[up,.962,ceiling,t]]){
    if(!open)block(g,mat,0,h,0,1,.024,1)
    else{
     const s=maze.eastLadders.has(base)?1:-1
     block(g,mat,-s*.235,h,0,.53,.024,1)
     for(const j of [-1,1])block(g,mat,s*.265,h,j*.45,.47,.024,.1)
    }
   }
   if(up||down){
    const s=maze.eastLadders.has(up?t:t-n*n)?1:-1
    block(g,shaftSign,s*.452,.84,-.38,.18,.074,.012).rotation.y=-s*pi/2
    block(g,alarmLamp,s*.44,.81,.37,.054,.093,.05)
    for(const j of [-1,1])block(g,0xb39251,s*.437,up?.5:.1,j*.29,.036,up?1:.2,.034)
    for(let i=0;i<(up?8:2);i++)block(g,0xc5a050,s*.43,i/8+.05,0,.035,.029,.58)
   }
   if(!up&&((x+y+z)%3===0||x===Math.floor(n/2)&&y%2===n%2)){
    const lightMat=panel?.lights.includes(t)?lit(0xc4d6c8):lamp
    fixtures.push({x:x+.5,y:y+.5,z:z+.5,lightMat})
    block(g,black,0,.934,0,.31,.045,.69)
    for(const i of [-1,1])block(g,lightMat,i*.066,.904,0,.044,.023,.59)
   }

  }
  for(const b of beds.filter(b=>floor(b)===z)){
   const frame=group(dynamic,b.x,z,b.y)
   frame.rotation.y=-b.side*pi/2
   instance(frame,'ward_bed',.65)
   if(b.design){
    block(frame,0x6e8581,-.18,.294,0,.215,.028,.26)
    for(const d of [-1,1])block(frame,0x6e8581,-.18,.25,.128*d,.215,.102,.011)
   }
  }
  batch(level);level.userData.furniture=dynamic;level.add(dynamic);scene.add(level);layers[z]=level
 }
 // Reuse a short run of recessed guide lights on the route to the exit.
 const exitLights=Array.from({length:7},()=>{
  const guide=group(scene)
  for(const side of [-1,1])block(guide,alarmLamp,side*.039,.007,0,.023,.006,.119).rotation.y=side*.73
  return guide
 })
 const models=new Map(),patients=[]
 let friend
 const hands=group(camera,.144,-.161,-.37)
 const held=gear.map((k,i)=>{
  const pivot=group(hands)
  const long=i===1||i>2
  const m=instance(pivot,k,long?.32:i===0?.183:.085,false)
  if(long){m.rotation.z=1.23;m.position.set(.027,.072,0)}
  else if(i===0){m.rotation.y=1.88;m.position.set(-.014,.012,-.048)}
  const hand=instance(pivot,'hand',.205,false)
  hand.position.set(long?.003:.005,-.01,-.003)
  hand.rotation.z=long?-.21:0
  pivot.traverse(o=>o.castShadow=false)
  return pivot
 })
 const knotHands=group(camera)
 instance(knotHands,'Rope',.13,false).rotation.x=.73
 for(const side of [-1,1]){
  const hand=instance(knotHands,'hand',.192,false)
  hand.scale.x*=side;hand.rotation.y=side*.72
 }
 const view=new T.Frustum(),projection=new T.Matrix4(),opening=new T.Box3()
 let lastPos,pace=0
 let shown,lastDraw=performance.now(),quality=1,frames=0,sample=lastDraw
 function draw(state,index,a,pitch,duo,feedback){
  const p=state.players[index],z=floor(p),time=state.time
  const resolution=Math.min(1,1120/innerWidth,780/innerHeight)*quality
  const width=Math.round(innerWidth*resolution),height=Math.round(innerHeight*resolution)
  if(canvas.width!==width||canvas.height!==height){
   r.setSize(width,height,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  }
  const moving=lastPos&&dist(lastPos,p)>.00001&&!p.climb
  if(moving)pace+=dist(lastPos,p)*12
  lastPos={x:p.x,y:p.y}
  const breathe=Math.sin(performance.now()*.0017)*.002
  const run=p.running?1.45:1
  const bob=moving?Math.sin(pace)*.017*run:0,sway=moving?Math.sin(pace*.5)*.014*run:0
  const shot=feedback?.shot??p.shot,swing=feedback?.swing??p.swing
  const clock=feedback?.time??time
  const age=clock-(shot-R.shotDelay)
  const recoil=shot&&age>=0?Math.exp(-age*11)*Math.sin(age*35):0
  const action=p.travel,arc=action?Math.sin(pi*action.t):0
  const vault=action?.kind==='Window'?.245*arc:0
  const tying=action?.kind==='Tie rope'?arc:0
  camera.position.set(p.x,p.z-.17*(p.crouch||0)+vault-.045*tying+breathe+bob,p.y)
  camera.rotation.set(pitch-.26*tying+bob*.25+recoil*.074,-a+recoil*.013,sway+recoil*.023,'YXZ')
  const on=time<15,draw=Math.min(1,Math.max(0,(time-15.36)/.96))
  const beam=Math.min(1,Math.max(0,(time-16.32)*9))
  torchBody.visible=draw>0
  torchBody.position.set(-.157+sway*.35,-.354+.2*draw+bob,-.293)
  torchBody.rotation.set(-.88*(1-draw)+.19,-.23,.14+sway)
  torch.position.copy(camera.position);bounce.position.copy(camera.position)
  const direction=camera.getWorldDirection(new T.Vector3())
  direction.y+=breathe*2+bob-.16*(1-beam)
  torch.target.position.copy(camera.position).add(direction)
  const flash=shot-clock>R.shotDelay-.085
  const pulse=.12+.88*Math.pow(Math.max(0,Math.sin(time*4.2)),3)
  const flicker=Math.sin(time*(state.alarm?5.8:1.6))>.91&&Math.sin(time*53)>.08
  const power=state.key?pulse:on?(flicker?.28:1):state.alarm&&flicker?.24:0
  ambient.intensity=(on?.73:.037)*(state.alarm?.55:1)
  scene.fog.color.set(on?0x1b2824:0x040607)
  scene.background.copy(scene.fog.color)
  lamp.color.set(state.key?0xff4027:0xe3efdd).multiplyScalar(power)
  alarmLamp.color.set(state.key?0xff321e:0x38251e).multiplyScalar(state.key?pulse:power)
  lamp.emissive.copy(lamp.color);alarmLamp.emissive.copy(alarmLamp.color)
  if(!layers[z])buildFloor(z)
  decor.update(p,z,time)
  // Test the whole shaft opening against the camera, including the lip.
  // Distance alone can hide the landing in a long, unobstructed corridor.
  view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const adjacent=new Set()
  for(const shaft of maze.shafts){
   const base=Math.floor(shaft/(n*n))
   if(base===z||base+1===z){
    const x=shaft%n,y=Math.floor(shaft/n)%n
    opening.min.set(x,base+.93,y)
    opening.max.set(x+1,base+1.04,y+1)
    if(!p.climb&&!view.intersectsBox(opening))continue
    const other=base===z?z+1:z-1
    adjacent.add(other)
    if(!layers[other])buildFloor(other)
   }
  }
  trunk.visible=floor(chest)===z
  lid.rotation.x=state.unlocked?-1.72:0
  for(const box of boxes){
   const mode=state.panels.find(o=>floor(o)===box.z).mode
   box.cover.rotation.y=mode?-pi:0
   box.lever.rotation.x=mode===2?-.84:.84
   box.led.material.color.set(mode===2?0x75ff92:0xff963e)
  }
  let noise=0
  for(const tv of screens){
   if(floor(tv)!==z){tv.since=null;continue}
   const d=dist(tv,p),near=d<1.32&&game.visible(p,tv)
   if(d>1.7)tv.armed=true
   if(tv.armed&&moving&&near&&facing(p,tv)>0){
    tv.armed=false
    if(tv.rand()<.09){tv.until=time+.68;scare()}
   }
   if(!near||moving)tv.since=null
   else if(tv.since===null)tv.since=time
   const hum=tv.pathway&&tv.since!==null?Math.min(1,Math.max(0,time-tv.since-4)):0
   noise=Math.max(noise,hum)
   tv.picture.material=time<tv.until?face:!tv.pathway?blank:hum>0?snow[Math.floor(time*23)%snow.length]:hall
  }
  buzz(state.end?0:noise)
  let step=game.tile(p)
  for(const guide of exitLights){
   guide.visible=false
   if(!state.key||step===undefined)continue
   const cell=game.center(step)
   if(floor(cell)!==z){step=undefined;continue}
   step=game.exitStep[step]
   const next=step===undefined?{x:maze.px,y:n}:game.center(step)
   const dx=next.x-cell.x,dy=next.y-cell.y
   guide.visible=!!(dx||dy)
   guide.position.set(cell.x+dx*.33,z,cell.y+dy*.33)
   guide.rotation.y=Math.atan2(-dx,-dy)
  }
  const circuit=state.panels.some(o=>floor(o)===z&&o.mode===2)
  const near=[]
  for(const l of fixtures){
   if(floor(l)!==z)continue
   const live=circuit&&l.lightMat!==lamp
   if(l.lightMat!==lamp){l.lightMat.color.copy(live?new T.Color(0xffe5b3):lamp.color);l.lightMat.emissive.copy(l.lightMat.color)}
   if((live||power>0)&&dist(l,p)<4&&game.visible(p,l))near.push(l)
  }
  near.sort((a,b)=>dist(a,p)-dist(b,p))
  lights.forEach((light,i)=>{
   const point=near[i],live=point&&circuit&&point.lightMat!==lamp
   light.intensity=!point?0:live?(flicker?.52:1.55):power*(state.key?1.45:1.08)
   light.color.set(live?0xffe5b3:state.key?0xff331e:i?0xffdfb3:0xffedd4)
   if(point)light.position.set(point.x,z+.86,point.y)
  })
  torch.intensity=flash?24:beam*4.1
  bounce.intensity=flash?2:on?.49:.026+.06*beam
  layers.forEach((g,i)=>{
   g.visible=i===z||adjacent.has(i)
   g.userData.furniture.visible=i===z||!!p.climb
  })
  for(const [id,g] of models){
   g.visible=false
   if(id.startsWith('drop-')&&!state.items.some(o=>o.id===id)){
    scene.remove(g);models.delete(id)
    g.traverse(m=>{if(m.isLineSegments&&!m.isBox3Helper)m.geometry.dispose()})
    g.userData.ink?.dispose()
   }
  }
  for(const o of state.items){
   if(o.chest&&!state.unlocked||floor(o)!==z||dist(o,p)>6||!game.visible(p,o))continue
   if(!models.has(o.id)){
    const g=group(scene)
    if(o.kind==='Witch'){
     const rig=g.userData.rig=actor(g,'witch',.734)
     rig.body.position.y=-.067
     for(const leg of rig.legs)if(leg)leg.rotation.x=1.47
     for(const knee of rig.knees)if(knee)knee.rotation.x=-1.47
    }else if(o.kind==='Main exit'){
     securityDoor(g)
    }else{
     const model=g.userData.model=group(g),i=gear.indexOf(o.kind)
     const art=instance(model,o.kind,sizes[i]??(o.kind==='Chest key'?.085:o.kind==='Rope'?.21:.132),false)
     g.userData.art=art
     if(o.lean)art.rotation.set(-.47,0,pi/2)
     else if(!o.mount&&i===0)art.rotation.z=pi/2
     else if(!o.mount&&[1,3,4].includes(i))art.rotation.x=-pi/2
     else if(o.mount)art.rotation.y=pi
     model.position.y=-new T.Box3().setFromObject(model).min.y
     const ink=new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false})
     g.userData.ink=ink
     const parts=[]
     model.traverse(m=>{if(m.isMesh)parts.push(m)})
     for(const part of parts)part.add(new T.LineSegments(new T.EdgesGeometry(part.geometry,32),ink))
    }
    models.set(o.id,g)
   }
   const g=models.get(o.id)
   g.visible=true;g.position.set(o.x,z+(o.kind==='Witch'?0:o.chest?.185:o.height||0),o.y)
   if(o.lean||o.mount)g.rotation.y=-o.side*pi/2
   if(o.moved&&!o.lean&&o.side!=null&&[1,3,4].includes(gear.indexOf(o.kind))&&g.userData.art&&!g.userData.fallen){
    g.userData.fallen=true
    g.userData.art.rotation.set(-pi/2,0,0)
   }
   if(o.spin!=null){
    g.rotation.y=o.spin
    const model=g.userData.model
    if(model&&(o.roll||0)!==g.userData.roll){
     g.userData.roll=o.roll||0
     model.rotation[o.kind==='Revolver'?'x':'z']=g.userData.roll
     model.position.y=0
     model.updateWorldMatrix(true,true)
     model.position.y=g.position.y-new T.Box3().setFromObject(model).min.y
    }
   }

   if(o.kind==='Witch'){
    g.rotation.y=pi-o.side*pi/2
    const target=state.players[o.look],rig=g.userData.rig
    const delta=target&&o.until>time?Math.atan2(o.x-target.x,o.y-target.y)-g.rotation.y:0
    const turn=Math.max(-1.25,Math.min(1.25,Math.atan2(Math.sin(delta),Math.cos(delta))))
    animateWitch(rig,time,turn,!!target&&o.until>time)
   }
   if(g.userData.ink)g.userData.ink.opacity=.73*(1-T.MathUtils.smoothstep(dist(p,o),.45,R.reach/R.metres+.15))
  }
  state.enemies.forEach((e,i)=>{
   const show=floor(e)===z&&dist(p,e)<6&&game.visible(p,e)
   if(!show){
    if(patients[i])patients[i].bar.visible=patients[i].body.visible=false
    return
   }
   if(!patients[i]){
    const rig=patients[i]=actor(scene,'zombie_patient',e.boss?.745:.62)
    rig.bar=group(scene)
    block(rig.bar,lit(0x261715),0,0,0,.29,.022,.004)
    rig.fill=block(rig.bar,lit(0xc64135),0,0,.004,.28,.012,.002)
   }
   const f=patients[i]
   if(!e.hp){
    f.body.visible=true;f.bar.visible=false
    if(f.joints?.died!==e.died){f.joints=null;f.pose?.reset()}
    collapse(f,e,time,maze)
    return
   }
   if(f.joints){f.joints=null;f.pose?.reset();f.body.rotation.set(0,0,0)}
   const lunge=animatePatient(f,e,time)
   const rise=e.awake?T.MathUtils.smoothstep(time-e.awake,.17,R.wakeTime):0
   const crawl=e.crawl?rise:0
   f.body.visible=true
   const reach=lunge-(e.rising?0:.21)*(1-rise)
   f.body.position.set(e.x+Math.sin(e.a)*reach,e.z-.5-(e.rising?.23:.045)*(1-rise),e.y-Math.cos(e.a)*reach)
   if(!e.crawl&&f.pose){
    const low=game.fixtures.some(o=>o.kind==='Fallen cabinet'&&floor(o)===z&&game.pass.near(o,e.x,e.y,.34))
    f.pose.duck=T.MathUtils.lerp(f.pose.duck||0,+low,.35)
    f.pose.hips.position.y-=.4*f.pose.duck
    f.pose.spine.rotation.x-=.67*f.pose.duck
    for(let j=0;j<2;j++){
     f.legs[j].rotation.x+=.76*f.pose.duck
     f.knees[j].rotation.x-=1.52*f.pose.duck
    }
   }
   if(e.climb){
    const wave=Math.sin(e.climb.t*4*pi)
    f.body.rotation.y=-e.a
    for(let j=0;j<2;j++){
     const lift=j?wave:-wave
     f.arms[j].rotation.x=2.21+lift*.51
     f.legs[j].rotation.x=.64-lift*.53
     f.knees[j].rotation.x=-.88+lift*.6
    }
   }
   f.bar.visible=e.hp<e.maxHp
   f.bar.position.set(e.x,z+(crawl>.6?.41:e.boss?.82:.7),e.y)
   f.bar.quaternion.copy(camera.quaternion)
   f.fill.scale.x=.28*e.hp/e.maxHp
   f.fill.position.x=(f.fill.scale.x-.28)/2
   f.fill.material.color.set(e.flash>time?0xffe7ac:0xc64135)
  })
  const q=state.players[1-index]
  // Smooth packet-sized jumps only on the partner's visual model.
  const now=performance.now(),blend=1-Math.exp(-(now-lastDraw)*.02)
  lastDraw=now
  if(++frames>=12){
   const ms=(now-sample)/frames
   if(ms>45)quality=Math.max(.55,quality-.15)
   else if(ms<20)quality=Math.min(1,quality+.05)
   frames=0;sample=now
  }
  const next={...q}
  if(duo&&shown&&dist(shown,q)<.6&&game.visible(shown,q)){
   for(const key of ['x','y','z','pitch'])next[key]=shown[key]+(q[key]-shown[key])*blend
   const delta=q.a-shown.a
   next.a=shown.a+Math.atan2(Math.sin(delta),Math.cos(delta))*blend
  }
  shown=game.maze.clearAt(next.x,next.y,floor(next))?next:q
  if(duo&&!friend)friend=survivor(scene,q.avatar||'survivor')
  friend?.(shown,time,duo&&q.hp>0&&dist(shown,p)>.22&&game.visible(p,shown))
  const model=modelIndex(p)
  held.forEach((o,i)=>o.visible=i===model)
  const strike=[1,3,4].includes(model)?swingPhase(swing-clock):0
  hands.position.set(.144-.24*strike,-.158+.7*bob+breathe-.069*strike,-.37-.068*Math.abs(strike)+recoil*.05)
  hands.rotation.set(.39*recoil-.85*strike,.89*strike,.57*strike)
  if(tying){
   held.forEach(o=>o.visible=false)
   torchBody.visible=false
  }
  knotHands.visible=!!tying
  if(tying){
   knotHands.position.set(.01,-.32+.215*arc,-.335)
   knotHands.rotation.z=Math.sin(action.t*16)*.34
   knotHands.children[1].position.x=-.09+.055*Math.sin(action.t*19)
   knotHands.children[2].position.x=.09-.04*Math.sin(action.t*19)
  }
  r.render(scene,camera)
 }
 return draw
}
