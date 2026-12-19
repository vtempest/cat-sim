import {chat} from './chat.js'
const $=id=>document.getElementById(id)
const now=()=>Date.now()
const number=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1})
function browserKey(){
  const key='cat-room.key'
  const fresh=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  try{
    const saved=localStorage.getItem(key)
    if(saved&&/^[0-9a-f]{32}$/.test(saved))return saved
    localStorage.setItem(key,fresh)
  }catch{}
  return fresh
}

export function company(cats,names,s,motion){
  const base=''
  const id=browserKey(),bar=$('company'),picker=$('cats')
  const portraits=cats.map(cat=>picker.querySelector('[data-cat="'+cat+'"]'))
  const labels=portraits.map(p=>p.getAttribute('aria-label'))
  const votes=[$('up'),$('down')],pending=new Map(),contacts=new Map()
  let rooms,inside=false,waiting=false,timer,sortTimer,noticeTimer,retry=0,failures=0,last=0
  let lastTouch=0,reporting=false
  const reports=[]
  function enqueue(cat){
    const end=reports.at(-1)
    if(end&&end.cat===cat&&!end.sent&&end.pets[1]<32){end.pets[1]++;return}
    if(reports.length>=32)return
    const receipt=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
    reports.push({cat,pets:[receipt,1],at:now()})
  }
  function nextReport(){
    // Never replay an old receipt past the server's three-minute window.
    while(reports.length&&now()-reports[0].at>120000)reports.shift()
    return reporting?reports[0]:undefined
  }
  const latest=new Map()
  const selected=()=>cats[s.catId]
  chat(base,id,cats,selected)
  function announce(text){
    $('notice').textContent=text
    clearTimeout(noticeTimer)
    noticeTimer=setTimeout(()=>$('notice').textContent='',3200)
  }
  function sort(){
    if(!rooms||inside||picker.contains(document.activeElement))return
    // Compare the full fractions. Use participation only for exact ties.
    const ranks=cats.map((name,i)=>{
      const {up=0,down=0}=rooms[name]||{}
      return {i,ratio:up+down?up/(up+down):-1,votes:up+down}
    })
    const order=ranks.sort((a,b)=>b.ratio-a.ratio||b.votes-a.votes||a.i-b.i).map(r=>r.i)
    if(order.every((i,j)=>picker.children[j]===portraits[i]))return
    const old=portraits.map(p=>[p.offsetLeft,p.offsetTop])
    for(const i of order)picker.append(portraits[i])
    if(!motion.matches)for(const [i,p] of portraits.entries()){
      const dx=old[i][0]-p.offsetLeft,dy=old[i][1]-p.offsetTop
      if(dx||dy)p.animate([{translate:dx+'px '+dy+'px'},{translate:'0 0'}],{duration:330,easing:'ease-out'})
    }
  }
  picker.addEventListener('pointerenter',e=>{inside=e.pointerType!=='touch'})
  picker.addEventListener('pointerleave',()=>{inside=false;clearTimeout(sortTimer);sortTimer=setTimeout(sort,420)})
  picker.addEventListener('focusout',()=>{clearTimeout(sortTimer);sortTimer=setTimeout(sort,420)})
  function paint(){
    if(!rooms||!rooms[selected()]){bar.hidden=true;return}
    const cat=selected(),name=s.kittens?'the kittens':names[s.catId],room=rooms[cat],count=room.count
    const vote=pending.get(cat)??room.vote
    const narrow=innerWidth<380||innerHeight<=540&&innerWidth<880||count>999||room.up>999||room.down>999
    const label=count===0?names[s.catId]:narrow?count+' petting '+name:count+' '+(count===1?'person':'people')+' petting '+name
    if($('together').textContent!==label)$('together').textContent=label
    $('visitors').classList.toggle('active',count>0)
    $('visitors').title=count+' '+(count===1?'person':'people')+' petted '+name+' in the last 3 minutes'
    votes.forEach((b,i)=>{
      const v=i?-1:1
      const total=(i?room.down:room.up)+Number(vote===v)-Number(room.vote===v)
      b.lastElementChild.textContent=number.format(total)
      b.setAttribute('aria-pressed',vote===v)
      b.dataset.tip=vote===v?'Remove '+(i?'downvote':'upvote'):i?'Downvote':'Upvote'
      b.setAttribute('aria-label',(i?'Downvote ':'Upvote ')+name+', '+total)
    })
    for(const [i,p] of portraits.entries()){
      const r=rooms[cats[i]]
      if(!r)continue
      p.classList.toggle('active',r.count>Number(r.self))
      const approval=r.up+r.down?' · '+Math.round(100*r.up/(r.up+r.down))+'% upvoted':''
      p.dataset.tip=names[i]+approval+(r.count?' · '+r.count+' petting':'')
      p.setAttribute('aria-label',labels[i]+approval+', '+r.count+' petting, '+r.up+' upvotes, '+r.down+' downvotes')
    }
    bar.hidden=false
  }
  votes.forEach((b,i)=>b.addEventListener('click',()=>{
    if(!rooms)return
    const cat=selected(),v=i?-1:1
    pending.set(cat,(pending.get(cat)??rooms[cat].vote)===v?0:v)
    paint()
    if(!motion.matches)b.firstElementChild.animate([{transform:'translateY(0)'},{transform:'translateY('+(-4*v)+'px)'},{transform:'translateY(0)'}],{duration:260})
    schedule()
  }))
  function nextContact(){
    for(const [cat,p] of contacts){
      if(now()-p.at<7000)return cat
      contacts.delete(cat)
    }
  }
  function schedule(){
    clearTimeout(timer)
    if(document.hidden||waiting)return
    const cat=nextContact()
    let when=last+(now()-lastTouch<18000?5500:24000)
    if(cat)when=Math.min(when,Math.max(last+650,(latest.get(cat)||0)+5200,contacts.get(cat).start+190))
    const batch=nextReport()
    if(batch)when=Math.min(when,Math.max(last+1400,batch.at+200))
    if(pending.size)when=last+350
    timer=setTimeout(sync,Math.max(0,Math.max(when,retry)-now()))
  }
  async function sync(){
    if(waiting||document.hidden)return
    const batch=nextReport()
    const cat=pending.keys().next().value??batch?.cat??nextContact()??selected()
    const pets=batch?.cat===cat?batch.pets:undefined
    if(pets)batch.sent=true
    const vote=pending.get(cat),stroke=pets||contacts.has(cat)?true:undefined
    contacts.delete(cat)
    if(stroke)latest.set(cat,now())
    last=now();waiting=true
    const controller=new AbortController()
    const deadline=setTimeout(()=>controller.abort(),4500)
    try{
      const res=await fetch(base+'/cat-room',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
        body:JSON.stringify({cat,id,vote,stroke,pets}),keepalive:true,signal:controller.signal})
      if(!res.ok)throw Error(String(res.status))
      const data=await res.json()
      if(!Number.isInteger(data.rooms?.marmalade?.count))throw Error()
      reporting=Number.isSafeInteger(data.pets)
      if(reporting&&pets&&reports[0]===batch)reports.shift()
      $('pets').hidden=!reporting
      if(reporting)$('pets').textContent=data.pets.toLocaleString('en-US')+(data.pets===1?' total pet':' total pets')
      failures=retry=0
      if(vote===pending.get(cat))pending.delete(cat)
      const all=$('lovers')
      const total=cats.reduce((n,cat)=>n+(data.rooms[cat]?.count||0),0)
      all.textContent=total.toLocaleString('en-US')+(total===1?' cat lover':' cat lovers')
      all.title='Sum of active visitors per cat in the last 3 minutes'
      all.hidden=false
      rooms=data.rooms
      paint();sort()
    }catch(err){
      failures++
      retry=now()+(err.message==='429'?60000:Math.min(90000,4000*2**failures))
      if(pending.size)announce('Couldn’t confirm your vote. Please try again shortly.')
      pending.clear()
      bar.hidden=true;rooms=null;$('lovers').hidden=$('pets').hidden=true
      portraits.forEach((p,i)=>{p.classList.remove('active');p.dataset.tip=names[i];p.setAttribute('aria-label',labels[i])})
    }finally{
      clearTimeout(deadline);waiting=false;schedule()
    }
  }
  function touch(active,pet=false){
    if(!active||rooms&&!rooms[selected()])return
    lastTouch=now()
    const cat=selected(),p=contacts.get(cat)
    if(pet)enqueue(cat)
    if(p)p.at=lastTouch
    else contacts.set(cat,{at:lastTouch,start:lastTouch})
    if(!p||pet)schedule()
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      contacts.clear()
      // Finish the last short gesture when someone closes or reloads the page.
      // A retained tab can safely resend an unconfirmed receipt.
      const batch=nextReport()
      if(batch&&!batch.sent&&now()>=retry){
        batch.sent=true
        fetch(base+'/cat-room',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
          body:JSON.stringify({cat:batch.cat,id,stroke:true,pets:batch.pets})})
          .then(r=>{if(r.ok&&reports[0]===batch)reports.shift()}).catch(()=>{})
      }
    }
    else if(now()-last>15000)last=0
    schedule()
  })
  window.addEventListener('resize',paint)
  schedule()
  return {touch,select:paint}
}
