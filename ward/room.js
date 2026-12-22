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
 const client=mqtt.connect('wss://broker.emqx.io:8084/mqtt',{reconnectPeriod:3000,connectTimeout:8000,queueQoSZero:false})
 let other='',seq=0,received=0,last=0,ready=false
 async function send(data,to=other){
  if(!ready||!client.connected)return
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const body=enc.encode(JSON.stringify({id,to,host,seq:++seq,data}))
  const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,body)
  if(client.connected)client.publish(topic,new Uint8Array([...iv,...new Uint8Array(sealed)]))
 }
 client.on('connect',()=>client.subscribe(topic,(err,g)=>{
  if(err||g?.[0]?.qos===128)return onStatus('Relay denied the room. Try again.')
  ready=true
  onStatus(host?'Room open · waiting for a second player':'Looking for host…')
  if(!host)send({type:'join',profile})
 }))
 client.on('error',()=>onStatus('Relay unavailable. Retrying…'))
 client.on('close',()=>{ready=false;onStatus('Connection interrupted. Retrying…')})
 client.on('message',async(_,msg)=>{
  if(msg.length>48000)return
  try{
   const packet=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:msg.slice(0,12)},key,msg.slice(12))))
   const {id:from,to,seq:number,data}=packet
   if(packet.host===host||from===id||to&&to!==id||!Number.isSafeInteger(number))return
   if(other&&other!==from){
    if(host&&data.type==='join')send({type:'full'},from)
    return
   }
   if(data.type==='full')return onStatus('Room full · only two players can enter.')
   if(!other&&host&&data.type!=='join'||number<=received)return
   other=from;received=number;last=performance.now()
   onPacket(data)
  }catch{return}
 })
 const timer=setInterval(()=>{
  if(other&&performance.now()-last>12000){
   other='';received=0;onPacket({type:'gone'});onStatus('Partner disconnected')
  }
  if(other)send({type:'heartbeat'})
  else if(!host)send({type:'join',profile})
 },1200)
 return {send,connected:()=>!!other,stop(){clearInterval(timer);client.end(true)}}
}
