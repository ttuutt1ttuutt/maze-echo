import {floor} from './game.js'

export function hospitalPlan(game,duo,mark){
 const {maze,n,state}=game,area=n*n
 const el=id=>document.getElementById(id)
 const canvas=el('plan'),ctx=canvas.getContext('2d')
 const seen=new Set(),walls=Array.from({length:n},()=>new Path2D())
 let full=false,cube=false,angle=-.55,selected=null,drag,projection,level=0
 function reveal(t){
  if(seen.has(t))return
  seen.add(t)
  const x=t%n,y=Math.floor(t/n)%n,z=Math.floor(t/area)
  for(let k=0;k<4;k++){
   if(!maze.walls.has(maze.edge(x,y,k,z)))continue
   const a=x+(k===1),b=y+(k===2)
   walls[z].moveTo(a,b);walls[z].lineTo(a+1-k%2,b+k%2)
  }
 }
 el('dimension').onclick=()=>{
  cube=!cube
  el('dimension').textContent=cube?'2D':'3D'
  el('paper').classList.toggle('cube',cube)
 }
 el('below').onclick=()=>selected=Math.max(0,level-1)
 el('above').onclick=()=>selected=Math.min(n-1,level+1)
 el('level').onclick=()=>selected=null
 canvas.onpointerdown=e=>{
  if(e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,angle}
 }
 canvas.onpointermove=e=>{
  if(drag&&cube)angle=drag.angle+(e.clientX-drag.x)*.016
 }
 canvas.onlostpointercapture=canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{
  if(!drag||!projection)return
  const clicked=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5
  drag=null
  if(!clicked)return
  const r=canvas.getBoundingClientRect()
  const pt=new DOMPoint((e.clientX-r.left)*480/r.width,(e.clientY-r.top)*480/r.height).matrixTransform(projection.inverse())
  if(pt.x>=0&&pt.y>=0&&pt.x<n&&pt.y<n)mark(Math.floor(pt.x)+n*Math.floor(pt.y)+area*level)
 }
 let lastFloor
 return (p,discovered)=>{
  if(lastFloor!==floor(p)){
   selected=null
   lastFloor=floor(p)
  }
  const players=duo?state.players:[p]
  if(state.map&&!full){
   for(let t=0;t<n*area;t++)reveal(t)
   full=true
   selected=null
   el('paper').hidden=false
  }
  if(!full)for(const q of players)if(!q.climb){
   for(const t of q.trail||[])reveal(t)
   reveal(game.tile(q))
  }
  if(el('paper').hidden)return
  level=selected??floor(p)
  el('level').textContent='F'+(level+1)+(selected===null?' •':'')
  el('above').disabled=level===n-1
  el('below').disabled=level===0
  ctx.resetTransform();ctx.clearRect(0,0,480,480)
  const u=(cube?305:430)/n,a=cube?angle:0
  function plane(z){
   ctx.resetTransform()
   ctx.translate(240,240+(cube?194*((n-1)/2-z)/(n-1):0))
   ctx.scale(u,cube?u*.56:u);ctx.rotate(a);ctx.translate(-n/2,-n/2)
  }
  if(cube){
   for(let z=0;z<n;z++){
    if(z===level)continue
    plane(z)
    ctx.strokeStyle='#4d44374d';ctx.lineWidth=1.6/u;ctx.strokeRect(0,0,n,n)
    ctx.strokeStyle='#36312024';ctx.stroke(walls[z])
   }
  }
  plane(level)
  projection=ctx.getTransform()
  if(cube){ctx.fillStyle='#f9e5bced';ctx.fillRect(0,0,n,n)}
  ctx.strokeStyle='#352e29';ctx.lineWidth=(cube?4:3)/u;ctx.stroke(walls[level])
  for(const t of maze.shafts){
   const z=Math.floor(t/area)
   if(!seen.has(t)&&!seen.has(t+area))continue
   const x=t%n+.5,y=Math.floor(t/n)%n+.5
   if(cube&&full){
    plane(z);ctx.strokeStyle='#8f492698';ctx.lineWidth=2/u
    ctx.beginPath();ctx.moveTo(x,y)
    plane(z+1);ctx.lineTo(x,y);ctx.stroke()
   }
   if((level===z||level===z+1)&&seen.has(t%area+level*area)){
    plane(level);ctx.save();ctx.translate(x,y);ctx.rotate(-a)
    ctx.fillStyle='#823e26';ctx.textAlign='center';ctx.font='bold .85px sans-serif'
    ctx.fillText(level===z?'↑':'↓',0,.28);ctx.restore()
   }
  }
  if(full){
   plane(level)
   function label(text,x,y,width){
    ctx.save();ctx.translate(x,y);ctx.rotate(-a)
    ctx.scale(1/u,(cube?1.4:1)/u)
    ctx.font='bold '+Math.min(16,u*.46)+'px monospace'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.strokeStyle='#efd9ad';ctx.lineWidth=3;ctx.fillStyle='#513d2f'
    ctx.strokeText(text,0,0,width*u);ctx.fillText(text,0,0,width*u)
    ctx.restore()
   }
   for(const room of maze.rooms)if(room.z===level)
    label(room.name==='RECEPTION'?'LOBBY':room.name,room.x,room.top+.72,room.b-room.a+.68)
   for(const o of game.fixtures)if(floor(o)===level){
    const at=game.center(o.t)
    const name={'First aid':'✚ AID',Vent:o.kind==='Vent'?'V→'+(1+floor(game.fixtures[o.other])):'',Window:o.kind==='Window'?'W→'+(1+floor(game.fixtures[o.other])):'',Door:'D','Fallen cabinet':'LOW'}[o.kind]
    label(name,at.x,at.y+.25,.87)
   }
   if(!level)label('EXIT',maze.px,n-.16,.88)
   for(const t of maze.shafts){
    const f=Math.floor(t/area)
    if(level===f||level===f+1)label('STAIRS',t%n+.5,Math.floor(t/n)%n+.86,.95)
   }
  }
  for(const o of state.items){
   const z=floor(o)
   const witch=o.kind==='Witch'&&state.map&&state.radar
   if((!witch&&!discovered.has(o.id))||(!cube&&level!==z))continue
   plane(z);ctx.translate(o.x,o.y);ctx.rotate(-a);ctx.scale(1/u,(cube?1.78:1)/u)
   if(witch){
    ctx.beginPath();ctx.arc(0,0,10,0,2*Math.PI)
    ctx.fillStyle='#aa40ee';ctx.strokeStyle='#39105d';ctx.lineWidth=3;ctx.fill();ctx.stroke()
    continue
   }
   ctx.fillStyle=z===level?'#31fb99':'#67ab86';ctx.strokeStyle='#063c2a';ctx.lineWidth=3
   ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(8,0);ctx.lineTo(0,9);ctx.lineTo(-8,0)
   ctx.closePath();ctx.fill();ctx.stroke()
  }
  for(const q of [...players.filter(q=>q!==p),p]){
   if(!q.hp||!cube&&floor(q)!==level)continue
   plane(floor(q));ctx.translate(q.x,q.y);ctx.rotate(q.a)
   const size=Math.min(.47,19/u)
   ctx.scale(size,size);ctx.fillStyle=q.color;ctx.strokeStyle='#121716';ctx.lineWidth=.23
   ctx.beginPath();ctx.moveTo(0,-1);ctx.lineTo(-.7,.7);ctx.lineTo(0,.43);ctx.lineTo(.7,.7);ctx.closePath();ctx.stroke();ctx.fill()
  }
  for(const t of state.flags){
   const z=Math.floor(t/area)
   if(!cube&&level!==z)continue
   plane(z);ctx.translate(t%n+.5,Math.floor(t/n)%n+.5);ctx.rotate(-a)
   ctx.scale(1/u,(cube?1.78:1)/u)
   ctx.strokeStyle='#552313';ctx.lineWidth=2;ctx.fillStyle=level===z?'#cd2f1b':'#bc7952'
   ctx.beginPath();ctx.moveTo(0,4);ctx.lineTo(0,-17);ctx.lineTo(15,-12);ctx.lineTo(0,-7);ctx.stroke();ctx.fill()
  }
 }
}
