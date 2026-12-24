// One authoritative simulation. The guest only sends movement and action counters.
export function newCode(){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 return Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>chars[b%32]).join('')
}
export async function connect(code,host,onPacket,onStatus,profile){
 const enc=new TextEncoder(),dec=new TextDecoder(),id=newCode()
 const hash=label=>crypto.subtle.digest('SHA-256',enc.encode('ward13/v1/'+label+'/'+code))
 const topic='ward13/'+Array.from(new Uint8Array(await hash('topic')),v=>v.toString(16).padStart(2,'0')).join('')
 const key=await crypto.subtle.importKey('raw',await hash('key'),'AES-GCM',false,['encrypt','decrypt'])
 // Subscribe only to the other side. Keep the second route warm with small
 // probes so a broker outage doesn't require either player to reload.
 const routes=[],inbox=topic+(host?'/input':'/state'),outbox=topic+(host?'/state':'/input')
 let other='',seq=0,last=0,paused=false,stopped=false
 const received=new Map(),retired=new Set()
 async function send(data,to=other,all=false){
  const now=performance.now()
  const open=routes.filter(r=>r.ready&&r.client.connected)
  if(!open.length)return
  const route=open.find(r=>now-r.seen<3400)
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const body=enc.encode(JSON.stringify({id,to,host,seq:++seq,data}))
  const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,body)
  const bytes=new Uint8Array(12+sealed.byteLength)
  bytes.set(iv);bytes.set(new Uint8Array(sealed),12)
  for(const r of all||!route?open:[route]){
   if(!stopped&&r.client.connected)r.client.publish(outbox,bytes)
  }
 }
 async function receive(r,msg){
  if(msg.length>48000)return
  let packet
  try{
   packet=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:msg.slice(0,12)},key,msg.slice(12))))
  }catch{return}
  const {id:from,to,seq:number,data}=packet
  if(stopped||packet.host===host||from===id||to&&to!==id||!Number.isSafeInteger(number)||!data)return
  if(retired.has(from))return
  if(other&&other!==from){
   if(!host||data.type!=='join')return
   if(!paused)return send({type:'full'},from,true)
   // A refreshed guest gets fresh sequence numbers, never a new world.
   retired.add(other);received.clear()
   onPacket({type:'replace'})
  }
  if(data.type==='full')return onStatus('Guest slot busy · retrying…')
  if(!other&&(host?data.type!=='join':!['ready','state'].includes(data.type)))return
  r.seen=performance.now()
  // Heartbeats and chat must never supersede a delayed gameplay packet.
  if(number<=(received.get(data.type)||0))return
  received.set(data.type,number)
  other=from;last=r.seen
  if(paused){paused=false;onPacket({type:'back'})}
  if(data.type!=='heartbeat')onPacket(data)
 }
 for(const url of ['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt']){
  const client=mqtt.connect(url,{clientId:'w13'+id+routes.length,reconnectPeriod:2000,connectTimeout:8000,queueQoSZero:false,resubscribe:false})
  const r={client,ready:false,seen:-Infinity}
  routes.push(r)
  client.on('connect',()=>client.subscribe(inbox,(err,g)=>{
   if(err||g?.[0]?.qos===128){client.reconnect();return}
   r.ready=true
   if(!other)onStatus(host?'Room open · waiting for a second player':'Looking for host…')
   if(!host)send({type:'join',profile},other,true)
  }))
  client.on('error',()=>{if(!routes.some(r=>r.ready))onStatus('Relay unavailable. Retrying…')})
  client.on('close',()=>{r.ready=false;r.seen=-Infinity})
  client.on('message',(_,msg)=>receive(r,msg))
 }
 const timer=setInterval(()=>{
  if(other&&!paused&&performance.now()-last>6500){
   paused=true;onPacket({type:'gone'});onStatus('Connection interrupted · reconnecting…')
  }
  if(!host&&(!other||paused))send({type:'join',profile},other,true)
  else if(other)send({type:'heartbeat'},other,true)
 },1200)
 return {send,connected:()=>!!other&&!paused,stop(){stopped=true;clearInterval(timer);for(const r of routes)r.client.end(true)}}
}
