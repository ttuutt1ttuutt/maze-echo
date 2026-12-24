// Low-spec first-person view. The same simulation, input, wall tests and HUD
// run even if the browser refuses to create a WebGL context.
export function basic(canvas,game){
 const view=document.createElement('canvas')
 view.style.cssText='inset:0;width:100%;height:100%;pointer-events:none'
 canvas.after(view)
 const c=view.getContext('2d'),{maze,n,visible}=game
 return (state,index,a,pitch,duo)=>{
  const p=state.players[index],z=Math.floor(p.z),w=720,h=Math.round(w*innerHeight/innerWidth)
  if(view.width!==w||view.height!==h){view.width=w;view.height=h}
  const f=h*.67,mid=h/2+Math.tan(Math.max(-1.15,Math.min(1.15,pitch)))*f
  const sin=Math.sin(a),cos=Math.cos(a),red=state.key
  c.fillStyle=red?'#351c19':'#192421';c.fillRect(0,0,w,h)
  c.fillStyle=red?'#46211b':'#373b34';c.fillRect(0,mid,w,h)
  const eye=.5-.17*(p.crouch||0)
  if(p.travel?.kind==='Vent'&&(p.x<0||p.x>=n)){
   for(let j=1;j<9;j++){
    const size=h*((j+p.travel.t*6%1)/8)**2
    c.strokeStyle='#7e8f81';c.strokeRect(w/2-size,h/2-size,size*2,size*2)
   }
   c.fillStyle='#ad8753';c.fillRect(w*.6,0,8,h)
   return
  }
  const depths=[]
  for(let i=0;i<w;i+=2){
   const k=(i-w/2)/f,dx=sin+k*cos,dy=-cos+k*sin
   const sx=dx>0?1:-1,sy=dy>0?1:-1
   let x=Math.floor(p.x),y=Math.floor(p.y),d=0,side
   for(let j=0;j<=2*n;j++){
    const tx=dx?(x+(sx>0)-p.x)/dx:Infinity,ty=dy?(y+(sy>0)-p.y)/dy:Infinity
    side=tx<ty;d=Math.min(tx,ty)
    const edge=maze.edge(x,y,side?(sx>0?1:3):(sy>0?2:0),z)
    const gate=game.cuts.get(edge)
    if(maze.walls.has(edge)||gate?.kind==='Door'&&!game.pass.controls(gate).open)break
    if(side)x+=sx;else y+=sy
   }
   depths[i/2]=d
   const size=f/Math.max(.02,d),top=mid-size*(1-eye)
   const light=(side?75:65)/(1+d*.46)*(state.alarm?.78:1)
   c.fillStyle='hsl('+(red?'8 48%':'55 10%')+' '+light+'%)'
   c.fillRect(i,top,2,size*.51)
   c.fillStyle='hsl('+(red?'5 50%':'164 24%')+' '+light*.54+'%)'
   c.fillRect(i,top+size*.5,2,size*.5)
   c.fillStyle='#151e1a';c.fillRect(i,top+size*.63,2,size*.035)
   const t=x+y*n+z*n*n,base=maze.shafts.has(t)?t:t-n*n
   if(side&&maze.shafts.has(base)&&maze.eastLadders.has(base)===(sx>0)){
    const u=Math.abs(p.y+dy*d-y-.5)
    c.fillStyle='#dab465'
    if(Math.abs(u-.28)<.02)c.fillRect(i,top,2,size)
    if(u<.29)for(let j=0;j<8;j++)c.fillRect(i,top+size*(j+.5)/8,2,size*.023)
   }
  }
  const props=game.fixtures.filter(o=>Math.floor(o.z)===z).map(o=>{
   const sign=(p.x-o.x)*o.dx+(p.y-o.y)*o.dy<0?-1:1
   return {...o,x:o.x+sign*o.dx*.07,y:o.y+sign*o.dy*.07,name:game.pass.prompt(o)}
  })
  const objects=[...props,...state.items,...state.panels,...state.enemies,
   ...maze.obstacles[z].filter(o=>!['Panel','Chest'].includes(o.kind))]
  if(duo&&state.players[1-index].hp)objects.push(state.players[1-index])
  const project=o=>({o,d:(o.x-p.x)*sin-(o.y-p.y)*cos,side:(o.x-p.x)*cos+(o.y-p.y)*sin})
  for(const {o,d,side} of objects.map(project).sort((a,b)=>b.d-a.d)){
   if(d<=.05||!visible(p,o))continue
   const x=w/2+f*side/d,size=f/d,bottom=mid+size*(eye-(o.height||0))
   if(x<0||x>=w||depths[Math.floor(x/2)]<d-.01)continue
   const person=o.maxHp||o.hp||o.kind==='Witch'
   const fall=o.died?Math.max(.08,1-(state.time-o.died)*1.8):1
   const height=size*(person?(o.crawl?.27:.61)*fall:o.kind==='Main exit'||o.kind==='Breaker'?.74:o.w?.34:.11)
   c.strokeStyle=o.color||(o.hp?'#ff9d83':person?'#d1baf1':'#eed594')
   c.strokeRect(x-height*.18,bottom-height,height*.36,height)
   c.font='bold 14px monospace';c.textAlign='center';c.fillStyle='white'
   c.shadowColor='black';c.shadowBlur=4
   c.fillText(o.chest&&!state.unlocked?'Crystal chest':o.name||o.kind||(o.boss?'Vance':'Patient')+' · '+o.hp+' HP',x,bottom-height*1.16-4)
   c.shadowBlur=0
  }
  if(state.time>=15){
   const fade=Math.min(1,Math.max(0,(state.time-16.32)*9))
   const glow=c.createRadialGradient(w/2,h/2,0,w/2,h/2,h*.66)
   glow.addColorStop(0,'rgba(0,0,0,'+(1-fade)+')')
   glow.addColorStop(1,'#000e')
   c.fillStyle=glow;c.fillRect(0,0,w,h)
   const box=state.panels.find(o=>o.mode===2&&Math.floor(o.z)===z)
   if(box&&box.lights.some(t=>Math.hypot(game.center(t).x-p.x,game.center(t).y-p.y)<1.5)){
    c.fillStyle='#ffe6a322';c.fillRect(0,0,w,h)
   }
   if(red){
    c.fillStyle='rgba(225,12,5,'+(.09+.08*Math.sin(state.time*4.2))+')'
    c.fillRect(0,0,w,h)
   }
  }
 }
}
