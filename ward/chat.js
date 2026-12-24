const $=id=>document.getElementById(id)
export function chat(profile,host,duo,flush){
 $('say').hidden=!duo
 if(!duo){
  $('chatButton').textContent='Log (Enter)'
  $('chat').querySelector('button').textContent='Close log'
 }
 let sent=[],received=0,number=0
 function line(text,color='#ffce74'){
  const row=document.createElement('div')
  row.textContent=text;row.style.color=color
  $('log').append(row);$('log').scrollTop=$('log').scrollHeight
  if(!$('chat').hidden)return
  const toast=row.cloneNode(true)
  $('notices').append(toast)
  if($('notices').childElementCount>4)$('notices').firstChild.remove()
  setTimeout(()=>toast.remove(),5000)
 }
 function send(text,action=false){
  if(!text)return
  if(!duo){line(text.replace(/^· /,''));return}
  sent.push({number:++number,text,action})
  sent=sent.slice(-8)
  flush?.()
  line((action?profile.name:'You')+(action?(host?' (host) ':' '):' · ')+text,action?undefined:profile.color)
 }
 function receive(other,messages){
  if(!Array.isArray(messages))return
  for(const m of messages.slice(-8)){
   if(!Number.isSafeInteger(m?.number)||m.number<=received||typeof m.text!=='string')continue
   received=m.number
   line(other.name+(m.action?(host?' ':' (host) '):' · ')+m.text.slice(0,180),m.action?undefined:other.color)
  }
 }
 function toggle(submit){
  const open=$('chat').hidden
  $('chat').hidden=!open
  $('chatButton').hidden=open
  if(open){
   document.exitPointerLock?.();$('notices').replaceChildren()
   if(duo)$('say').focus()
   $('log').scrollTop=$('log').scrollHeight
  }else{
   if(duo&&submit)send($('say').value.trim())
   $('say').value='';$('say').blur()
  }
 }
 $('chat').onsubmit=e=>{e.preventDefault();toggle(true)}
 return {toggle,receive,line,resetGuest:()=>{received=0},action:text=>send(text,true),out:()=>({messages:sent.length?sent:undefined,read:received}),
  confirm:n=>{if(Number.isSafeInteger(n)&&n<=number)sent=sent.filter(m=>m.number>n)}}
}
