const $=id=>document.getElementById(id)
export function chat(profile,host){
 let sent=[],received=0
 function line(text,color='#ffe4a7'){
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
  sent.push({number:(sent.at(-1)?.number||0)+1,text,action})
  sent=sent.slice(-8)
  line(profile.name+(action?(host?' (host) ':' '):' · ')+text,action?undefined:profile.color)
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
  if(open){
   document.exitPointerLock?.();$('notices').replaceChildren()
   $('say').focus();$('log').scrollTop=$('log').scrollHeight
  }else{
   if(submit)send($('say').value.trim())
   $('say').value='';$('say').blur()
  }
 }
 $('chat').onsubmit=e=>{e.preventDefault();toggle(true)}
 return {toggle,receive,line,action:text=>send(text,true),out:()=>sent}
}
