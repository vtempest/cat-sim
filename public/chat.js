// This room belongs to the simulator. Read only while the panel is in use.
const $=id=>document.getElementById(id)
const clock=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'})
export function chat(base,id,cats,selected){
  const panel=$('lounge'),open=$('chat'),feed=$('messages'),state=$('chatState')
  const entry=$('entry'),send=$('send'),unmute=$('unmute'),fresh=$('newMessages')
  const muted=new Set(),rows=new Map()
  let controller,timer,retries=0,me,ready=false,sending=false,attempt,blockedUntil=0,sendNote=''
  const opts={method:'POST',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}
  const url=base+'/cat-room/chat'
  const visible=()=>!panel.hidden&&!document.hidden
  function enabled(){
    send.disabled=!ready||sending||!entry.value.trim()
    $('chatNote').textContent=sendNote
    $('chatNote').hidden=!sendNote
    unmute.hidden=!muted.size
    $('quiet').hidden=!ready||[...rows.values()].some(row=>!row.hidden)
  }
  function jump(){
    feed.scrollTop=feed.scrollHeight
    fresh.hidden=true
  }
  const bottom=()=>feed.scrollHeight-feed.scrollTop-feed.clientHeight<30
  feed.onscroll=()=>{if(bottom())fresh.hidden=true}
  fresh.onclick=jump
  unmute.onclick=()=>{
    muted.clear()
    for(const row of rows.values())row.hidden=false
    enabled();jump();entry.focus({preventScroll:true})
  }
  function append(message,history=false){
    const {author,name,text,cat,at,id}=message
    if(rows.has(id)||!cats.includes(cat))return
    const own=author===me,stick=history||own||bottom()
    const row=$('chatRow').content.firstElementChild.cloneNode(true)
    row.dataset.author=author
    row.classList.toggle('own',own)
    row.hidden=muted.has(author)
    row.querySelector('.portrait').append(document.querySelector('[data-cat="'+cat+'"] img').cloneNode())
    row.querySelector('.portrait').classList.toggle('trio',cat==='kittens')
    row.querySelector('b').textContent=own?'You':name
    const time=row.querySelector('time')
    time.dateTime=new Date(at).toISOString()
    time.textContent=clock.format(at)
    row.querySelector('small').textContent=' · '+cat[0].toUpperCase()+cat.slice(1)
    row.querySelector('p').textContent=text
    const mute=row.querySelector('button')
    if(own)mute.remove()
    else{
      mute.title='Mute '+name+' in this tab'
      mute.setAttribute('aria-label',mute.title)
      mute.onclick=()=>{
        muted.add(author)
        if(muted.size>100)muted.delete(muted.values().next().value)
        for(const el of rows.values())el.hidden=muted.has(el.dataset.author)
        enabled();unmute.focus({preventScroll:true})
      }
    }
    rows.set(id,row)
    feed.append(row)
    if(rows.size>40){
      const key=rows.keys().next().value
      rows.get(key).remove();rows.delete(key)
    }
    if(!history&&!row.hidden){
      if(stick)jump()
      else fresh.hidden=false
    }
  }
  function receive(event){
    if(event.history){
      const follow=!rows.size||bottom(),offset=feed.scrollTop
      me=event.author;ready=true;retries=0
      panel.classList.add('online')
      state.textContent='Public · You’re '+event.name
      rows.clear();feed.replaceChildren()
      for(const row of event.history)append(row,true)
      if(follow)jump()
      else feed.scrollTop=offset
    }else append(event)
    enabled()
  }
  function stop(){
    clearTimeout(timer)
    controller?.abort();controller=null;ready=false
    panel.classList.remove('online')
    enabled()
  }
  async function connect(){
    if(!visible()||controller)return
    if(blockedUntil>Date.now()){
      timer=setTimeout(connect,blockedUntil-Date.now());return
    }
    const link=controller=new AbortController()
    let timeout
    const deadline=ms=>{clearTimeout(timeout);timeout=setTimeout(()=>link.abort(),ms)}
    deadline(9000)
    state.textContent=retries?'Reconnecting…':'Connecting…'
    try{
      const res=await fetch(url,{...opts,body:JSON.stringify({id}),signal:link.signal})
      if(res.status===429)blockedUntil=Date.now()+60000
      if(!res.ok||!res.headers.get('content-type')?.includes('text/event-stream'))throw Error()
      const reader=res.body.getReader(),decoder=new TextDecoder()
      let pending=''
      while(controller===link){
        const {value,done}=await reader.read()
        if(done||controller!==link)break
        pending+=decoder.decode(value,{stream:true})
        const frames=pending.split('\n\n')
        pending=frames.pop()
        for(const frame of frames)if(frame.startsWith('data: '))receive(JSON.parse(frame.slice(6)))
        if(ready)deadline(46000)
      }
    }catch{}finally{
      clearTimeout(timeout)
      if(controller===link){
        stop()
        if(visible()){
          state.textContent='Chat disconnected. Retrying…'
          timer=setTimeout(connect,Math.min(30000,900*2**retries++)+Math.random()*600)
        }
      }
    }
  }
  $('composer').onsubmit=async e=>{
    e.preventDefault()
    const text=entry.value.trim()
    if(sending||!ready||!text)return
    const cat=selected()
    if(!attempt||attempt.text!==text||attempt.cat!==cat||Date.now()-attempt.time>120000){
      const nonce=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
      attempt={text,cat,nonce,time:Date.now()}
    }
    sending=true;sendNote='';enabled()
    entry.focus({preventScroll:true})
    const abort=new AbortController(),deadline=setTimeout(()=>abort.abort(),6500)
    try{
      const res=await fetch(url,{...opts,body:JSON.stringify({id,cat,text,nonce:attempt.nonce}),signal:abort.signal})
      if(res.status===429)sendNote='Slow down a little, then try again.'
      else if(res.status===400)sendNote='Please edit your message and try again.'
      else if(!res.ok)throw Error()
      else{
        if(entry.value.trim()===text)entry.value=''
        attempt=null
      }
    }catch{sendNote='Couldn’t confirm delivery. Try sending again.'}
    finally{clearTimeout(deadline);sending=false;enabled()}
  }
  entry.oninput=()=>{sendNote='';enabled()}
  function fit(){
    if(panel.hidden)return
    const viewport=window.visualViewport
    // Panning a zoomed page must not make chat chase the viewport.
    if(viewport?.scale>1.01)return
    const top=viewport?.offsetTop||0,height=viewport?.height||innerHeight
    const inset=Math.max(0,innerHeight-top-height)
    const compact=height<515||inset>80
    const y=compact?8:open.getBoundingClientRect().bottom+12
    panel.style.top=top+y+'px'
    panel.style.maxHeight=(height-y-12)+'px'
    if(bottom()||document.activeElement===entry)jump()
  }
  function toggle(on){
    panel.hidden=!on
    open.setAttribute('aria-expanded',String(on))
    if(on){
      fit();connect()
      if(matchMedia('(pointer:fine)').matches)entry.focus({preventScroll:true})
      else $('chatClose').focus({preventScroll:true})
      jump()
    }else{
      stop();open.focus({preventScroll:true})
    }
  }
  open.onclick=()=>toggle(panel.hidden)
  $('chatClose').onclick=()=>toggle(false)
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!panel.hidden&&!e.isComposing)toggle(false)
  })
  document.addEventListener('visibilitychange',()=>visible()?connect():stop())
  window.addEventListener('pagehide',stop)
  window.addEventListener('pageshow',connect)
  window.addEventListener('resize',fit)
  window.visualViewport?.addEventListener('resize',fit)
  window.visualViewport?.addEventListener('scroll',fit)
}
