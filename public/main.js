import {baseOutline,requestTurn,turnHit,resetTurn,turn,turnShadow} from './tumble.js'
import {protest,flinch} from './hiss.js'
import {kittenNose,kittenShadow} from './kittens.js'
import {visit,drawVisitor} from './mouse.js'
import {company} from './company.js'
import {renderer} from './coat.js'
import {Sound} from './sound.js'
import {atmosphere} from './dream.js'

const $=id=>document.getElementById(id)
const stage=$('stage'), air=$('air'), prop=$('prop'),room=$('room')
const sound=new Sound(),motion=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const mix=(a,b,f)=>a+(b-a)*f
const {sin,cos,hypot,exp}=Math
const s={protestAt:-20,hiss:0,swipeDir:0,strike:0,recoil:0,reach:0,pressure:0,curl:0,wrist:0,turn:0,nip:0,sniff:0,zoom:0,x:-500,y:-500,vx:0,vy:0,tool:'hand',time:0,night:0,breath:0,purr:0,
  rump:0,chin:0,bliss:0,patience:0,arch:0,earL:0,earR:0,pawL:0,pawR:0,lean:0,raise:0,nose:0,alert:0,tilt:0,
  lookX:0,lookY:0,path:Array.from({length:101},()=>({x:0,y:0})),ribbon:new Float32Array(808),
  glare:0,against:0,catId:0,elbow:.52,tx:0,ty:0,fluff:0,dream:0,trust:0,contact:false,down:false}
resetTurn(s)
const reduced=()=>motion.matches
const shadow=$('shadow').getContext('2d'), sky=air.getContext('2d')
let render,mask,handle,last=0,beat=0,lastPet=-20,earTime=-5,earSide=1,
    boop=-4,tailTime=-4,swat=-2,swatSide=0,tailGrip=-1,gripX=0,gripY=0,keyboard='',keyTime=0,
    pointer=null,started=false,full=false,angle=0,tipX=0,tipY=0
const preloaded=['marmalade','tail','gaze','reach','brush','feather','nip'].map(name=>{
  const img=new Image();img.src='assets/'+name+'.webp';return img
})
function load(){
  s.turnReady=false;resetTurn(s)
  render=renderer(stage,...preloaded)
  const test=document.createElement('canvas')
  test.width=384;test.height=256
  const c=test.getContext('2d')
  c.drawImage(preloaded[0],0,0,384,256)
  mask=c.getImageData(0,0,384,256).data
  baseOutline(mask)
  resize();run()
  const angry=new Image()
  angry.fetchPriority='low';angry.src='assets/marmalade-hiss.webp'
  angry.decode().then(()=>s.warningArt=angry).catch(()=>{})
}
const cats=Array.from(document.querySelectorAll('[data-cat]'),b=>b.dataset.cat)
const names=cats.map(cat=>cat[0].toUpperCase()+cat.slice(1))
const friends=company(cats,names,s,motion)
const stageLabel=stage.getAttribute('aria-label')
const otherLabel=stageLabel.replace('ginger ','').replace(' or R for Marmalade to roll over','')
let choice=0
window.addEventListener('choosecat',async ({detail:name})=>{
  const id=cats.indexOf(name)
  if(id<0)return
  const request=++choice
  try{
    const cat=new Image()
    cat.src='assets/'+name+'.webp'
    const gaze=new Image()
    gaze.src='assets/'+(id?name+'-':'')+'gaze.webp'
    await Promise.all([cat.decode(),gaze.decode()])
    if(request!==choice)return
    const c=document.createElement('canvas')
    c.width=384;c.height=256
    const ctx=c.getContext('2d')
    ctx.drawImage(cat,0,0,384,256)
    mask=ctx.getImageData(0,0,384,256).data
    s.cat=cat;s.gaze=gaze;s.catId=id
    resetTurn(s);s.restUntil=0
    s.kittens=name==='kittens';s.kittenMotion=s.kittenTap=null;s.nipKitten=-1
    s.rump=s.chin=s.bliss=s.arch=0
    friends.select()
    s.trust=s.dream=s.purr=s.patience=s.alert=0
    nearNose=false;nipTime=boop=lastPet=ruffled=-20
    s.hissSound?.stop();s.hissSound=null
    s.protestAt=-20;s.hiss=s.recoil=s.strike=s.tx=s.ty=0
    friction=s.glare=s.against=0
    earTime=s.time;tailTime=s.time
    stage.setAttribute('aria-label',s.kittens?'Three kittens. Pet each one, scratch under a chin or tap a nose. Hold Space to pet them or press M for a mouse.':id?otherLabel.replace('Marmalade',names[id]):stageLabel)
    $('tray').setAttribute('aria-label',s.kittens?'Play with the kittens':'Play with '+names[id])
    started=false;tool('hand')
    $('status').textContent=''
    stage.focus({preventScroll:true})
  }catch(error){
    if(request!==choice)return
    for(const b of document.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',b.dataset.cat===cats[s.catId])
    $('status').textContent='Couldn’t load '+names[id]+'. Please try again.'
  }
})
Promise.all(preloaded.slice(0,4).map(img=>img.decode())).then(load).catch(e=>{
  console.error(e);$('status').textContent='Marmalade couldn’t load. Refresh to try again.'
})
stage.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(handle);handle=0})
stage.addEventListener('webglcontextrestored',load)

function layout(){
  const w=s.width,h=s.height,short=h<540
  const margin=clamp(w*.026,15,42)
  const top=short?22:Math.min(96,margin+51),bottom=short?67:margin+79
  const area=h-top-bottom-(w<688&&h>490?108:w<1136&&h>490?64:0)
  const scale=Math.min(w/1930,area/1250)
  s.scale=scale*$('size').value/100
  s.left=w*.5-s.scale*831
  s.floor=document.querySelector('.controls').getBoundingClientRect().top
  // On portrait phones the bed extends far below the old desktop centre.
  // Place her within thumb reach, reserving a lane for the mouse and paw.
  const centre=top+area*.5
  const portrait=clamp((.94-w/h)/.27)
  const target=Math.min(h*.55,s.floor-645*s.scale-22)
  s.top=mix(centre,Math.max(centre,target),portrait)-s.scale*550
  s.fluff=($('fluff').value-45)/55
  const hint=$('hint')
  hint.style.left=clamp(s.left+205*s.scale-hint.offsetWidth*.91,15,w*.37)+'px'
  hint.style.top=Math.min(h-bottom-60,s.top+1070*s.scale+9)+'px'
  if(w/h<1||short||s.top+1100*s.scale>h-bottom-58){
    hint.style.top=Math.max(top,s.top+195*s.scale-hint.offsetHeight-27)+'px'
    hint.style.transform='rotate(-9deg)'
    hint.querySelector('svg').style.transform='scaleY(-1) translateY(-14px)'
  }else{
    hint.querySelector('svg').style.transform=''
  }
  hint.style.opacity=started||short?'0':'1'
}
function resize(){
  s.width=room.clientWidth;s.height=room.clientHeight
  for(const c of [stage,air,$('shadow')]){
    const dpr=Math.min(devicePixelRatio,c===stage?2:1.5,Math.sqrt(3400000/s.width/s.height))
    c.width=Math.round(s.width*dpr);c.height=Math.round(s.height*dpr)
  }
  layout();release()
}
window.addEventListener('resize',resize)
document.fonts.ready.then(()=>{if(s.width)layout()})
function hit(x,y){
  if(s.roll){const touch=turnHit(s,x,y);if(touch!==null)return touch}
  if(!mask||x<0||y<0||x>=1536||y>=1024)return false
  return mask[4*(Math.floor(y/4)*384+Math.floor(x/4))+3]>75
}
function onTail(x,y){
  if(s.kittens)return -1
  for(let i=100;i>22;i-=2){
    const p=s.path[i]
    if(hypot(p.x-x,p.y-y)<(i>96?86:123))return i
  }
  return -1
}
let hover=false,inside=false,dragCounted=false,sweep=null
function petContact(t,x,y){
  if(!s.contact){sweep=null;return false}
  if(!hover){
    if(dragCounted)return false
    dragCounted=true
    return true
  }
  // A continuous mouse pass counts once. Ignore tiny cursor jitter and
  // distinguish a new pass by a pause, leaving the fur or reversing direction.
  if(!sweep||t-sweep.at>.38){
    sweep={x,y,at:t,dx:0,dy:0,counted:false}
    return false
  }
  const dx=x-sweep.x,dy=y-sweep.y
  if(hypot(dx,dy)<3)return false
  const d=hypot(sweep.dx,sweep.dy)
  if(sweep.counted&&dx*sweep.dx+dy*sweep.dy<-.65*d*hypot(dx,dy)){
    sweep.dx=sweep.dy=0;sweep.counted=false
  }
  sweep.dx+=dx;sweep.dy+=dy;sweep.at=t;sweep.x=x;sweep.y=y
  if(sweep.counted||hypot(sweep.dx,sweep.dy)<90)return false
  sweep.counted=true
  return true
}
function point(x,y){
  tipX=x;tipY=y
  s.x=(x-s.left)/s.scale;s.y=(y-s.top)/s.scale
}
function playSound(){sound.start().catch(e=>console.warn('Sound unavailable',e))}
function begin(){
  closePanel();s.down=true;hover=false;sweep=null
  dragCounted=(s.tool==='hand'||s.tool==='brush')&&(hit(s.x,s.y)||onTail(s.x,s.y)>=0)
  if(dragCounted)friends.touch(true,true)
  started=true;$('hint').style.opacity='0'
  if(s.kittens)s.kittenTap={time:s.time,x:s.x,y:s.y,tool:s.tool}
  tailGrip=s.tool==='hand'&&!s.roll&&!s.hiss?onTail(s.x,s.y):-1
  if(tailGrip>=0){
    gripX=s.x;gripY=s.y;s.patience=0;tailTime=s.time
  }
  if((s.kittens?kittenNose(s.x,s.y)<76:hypot(s.x-435,s.y-683)<85)&&s.tool==='hand'){
    boop=s.time
  }
  if(s.tool==='nip'&&(s.kittens?kittenNose(s.x,s.y)<292:hypot(s.x-435,s.y-680)<324)&&s.time-nipTime>7.4)nipTime=s.time
  if(s.y<510&&s.x<785){earTime=s.time;earSide=s.x<440?-1:1}
  
  angle=0
}
function release(){
  s.down=false;keyboard='';tailGrip=-1;pointer=null
  hover=false;inside=false;sweep=null;dragCounted=false
}
stage.addEventListener('contextmenu',e=>{if(e.pointerType==='touch')e.preventDefault()})
stage.addEventListener('pointerdown',e=>{
  if(pointer!==null||!render||e.button!==0||keyboard)return
  pointer=e.pointerId;stage.setPointerCapture(pointer);stage.focus({preventScroll:true});inside=e.pointerType==='mouse'
  point(e.clientX,e.clientY);begin()
})
stage.addEventListener('pointermove',e=>{
  if(e.pointerId===pointer||e.pointerType==='mouse'&&pointer===null&&!keyboard){
    tipX=e.clientX;tipY=e.clientY
    if(e.pointerType==='mouse'){
      inside=true
      if(!s.down){hover=true;s.down=true}
    }
  }
})
stage.addEventListener('pointerleave',()=>{if(pointer===null&&!keyboard)release()})
stage.addEventListener('pointerup',e=>{
  if(pointer!==e.pointerId)return
  if(e.pointerType==='mouse'&&inside&&document.elementFromPoint(e.clientX,e.clientY)===stage){
    pointer=null;hover=true;tailGrip=-1
  }else release()
})
for(const name of ['lostpointercapture','pointercancel']){
  stage.addEventListener(name,e=>{if(e.pointerId===pointer)release()})
}
window.addEventListener('blur',release)
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closePanel();release();return}
  if(e.ctrlKey||e.altKey||e.metaKey||!render||e.target.closest('button,input'))return
  if(e.code==='KeyR'&&!s.catId&&!e.repeat&&!reduced()){started=true;$('hint').style.opacity='0';requestTurn();return}
  if(!['Space','KeyT','KeyB'].includes(e.code))return
  e.preventDefault()
  if(pointer!==null||keyboard||e.repeat)return
  hover=false;keyboard=e.code;keyTime=s.time
  playSound();keyboardMove();begin()
})
window.addEventListener('keyup',e=>{if(keyboard===e.code)release()})
function keyboardMove(){
  let x=435,y=678,t=s.time-keyTime
  if(keyboard==='Space'&&s.tool!=='nip'){x=845-448*cos(t*2.42);y=382+88*sin(t*2.42)}
  if(keyboard==='KeyT'){x=1130+300*sin(t*3.3);y=934+106*sin(t*2.1)}
  point(s.left+x*s.scale,s.top+y*s.scale)
}
function tool(name){
  release();s.tool=name
  for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',b.dataset.tool===name)
  prop.className=name;closePanel()
  for(const b of options)b.setAttribute('aria-pressed',name==='hand'&&b===handChoice)
  if(started&&name!=='nip')return
  started=false
  $('hint').firstChild.textContent=(s.kittens?{hand:'Pet the kittens',brush:'Brush their fur',feather:'Tickle their paws',nip:'Let them sniff'}:{hand:'Pet '+names[s.catId],brush:'Brush her fur',feather:'Tickle her paws',nip:'Let her sniff'})[name]
  layout()
}
for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{
  handRequest++;tool(b.dataset.tool);stage.focus({preventScroll:true})
}
prop.className='hand'
function toggle(id,on,tip){
  const b=$(id);b.setAttribute('aria-pressed',on);b.dataset.tip=tip
}
function volume(){
  sound.volume=$('volume').value/100
  sound.enabled=sound.volume>0
  toggle('sound',sound.enabled,sound.enabled?'Mute':'Sound on')
}
$('sound').onclick=()=>{
  sound.enabled=!sound.enabled
  if(sound.enabled){if(sound.volume===0){$('volume').value=65;volume()}playSound()}
  toggle('sound',sound.enabled,sound.enabled?'Mute':'Sound on')
}
$('moon').onclick=()=>{
  const on=room.classList.toggle('night')
  toggle('moon',on,on?'Sunlight':'Moonlight')
}
if(!document.fullscreenEnabled)$('expand').hidden=true
$('expand').onclick=async()=>{
  try{await (full?document.exitFullscreen():room.requestFullscreen())}
  catch{$('expand').hidden=true}
}
document.addEventListener('fullscreenchange',()=>{
  full=!!document.fullscreenElement;toggle('expand',full,full?'Exit full screen':'Full screen')
})
const options=Array.from(document.querySelectorAll('[data-hand]'))
let handRequest=0,handChoice=options[0]
async function pickHand(button,initial=false){
  const request=++handRequest
  const img=button.querySelector('img')
  img.loading='eager'
  try{await img.decode()}catch{
    if(!initial)$('status').textContent='This hand couldn’t load. Please try again.'
    return
  }
  if(request!==handRequest)return
  s.hand=img;handChoice=button
  for(const b of options)b.setAttribute('aria-pressed',s.tool==='hand'&&b===button)
  if(initial)return
  $('status').textContent=''
  $('showHand').checked=true
  try{localStorage.setItem('cat-hand',button.dataset.hand)}catch{}
  if($('panel').hidden){tool('hand');stage.focus({preventScroll:true})}
}
for(const b of options)b.onclick=()=>{closePanel();pickHand(b)}
try{
  const saved=options.find(b=>b.dataset.hand===localStorage.getItem('cat-hand'))
  if(saved&&saved!==options[0])pickHand(saved,true)
}catch{}
function closePanel(){
  if($('panel').hidden)return
  if($('panel').contains(document.activeElement))$('settings').focus({preventScroll:true})
  $('panel').hidden=true
  $('settings').setAttribute('aria-expanded','false')
}
$('settings').onclick=()=>{
  if(!$('panel').hidden){closePanel();return}
  release()
  $('settings').setAttribute('aria-expanded','true')
  $('panel').hidden=false
  $('size').focus({preventScroll:true})
}
document.addEventListener('pointerdown',e=>{playSound();if(!e.target.closest('.controls'))closePanel()})
$('size').oninput=$('fluff').oninput=layout
$('volume').oninput=volume
$('reset').onclick=()=>{
  for(const el of $('panel').querySelectorAll('input')){
    el.value=el.defaultValue;el.checked=el.defaultChecked
  }
  pickHand(options[0]);volume();layout()
}

// Fixed-length links with a travelling curl. Each cross section uses its local
// tangent, so a touch can pull the tip without unmooring the base of the tail.
function tail(dt){
  const t=s.time,k=reduced()?0:1
  const f=1-exp(-dt*8)
  const grab=s.down&&tailGrip>0
  const pos=s.path[grab?tailGrip:100]
  s.tx+=f*(grab?clamp((s.x-pos.rx)||0,-240,240):0)-f*s.tx
  s.ty+=f*(grab?clamp((s.y-pos.ry)||0,-235,235):0)-f*s.ty
  const swing=k*(.13*sin(1.58*t)+.12*sin(2.3*t)+.37*sin(8*(t-tailTime))*exp(-2.4*(t-tailTime))+.17*s.alert*sin(5*t)+s.zoom*.38*sin(t*12)+s.patience*.24*sin(9*t))
  let x=1230+29*(s.hips||0),y=492-s.rump*112+33*(s.hips||0)
  for(let i=0;i<=100;i++){
    const u=i/100
    const a=-.09-s.rump*.39+(.52*s.rump+3.29)*clamp((u-.145)/.485)+mix(swing*clamp((u-.54)*2.5)+k*.2*sin(t*1.73-u*8)*clamp((u-.65)*3),k*.47*sin(11*t-u*7)*clamp((u-.8)*5),s.watch)
    const p=s.path[i]
    p.rx=x;p.ry=y
    const ratio=clamp(i/(grab?Math.max(75,tailGrip):91))
    const weight=ratio*ratio*(3-2*ratio)
    p.x=x+weight*s.tx;p.y=y+weight*s.ty
    x+=13.95*cos(a);y+=13.95*sin(a)
  }
  for(let i=0;i<=100;i++){
    const p=s.path[i],a=s.path[Math.max(0,i-1)],b=s.path[Math.min(100,i+1)]
    const r=(200+s.fluff*28)/Math.max(1,hypot(b.y-a.y,b.x-a.x))
    const nx=(a.y-b.y)*r,ny=(b.x-a.x)*r
    const j=i*8,d=s.ribbon
    d[j]=p.x-nx;d[j+1]=p.y-ny;d[j+2]=i/100;d[j+3]=0
    d[j+4]=p.x+nx;d[j+5]=p.y+ny;d[j+6]=i/100;d[j+7]=1
  }
}
let nipTime=-12,nearNose=false,ruffled=-12,friction=0,glance=0
let oldX=0,oldY=0,wasDown=false,wasTouching=false
// A brief independent pinna reflex followed by a slower return to rest.
const listening=[{next:1.15},{next:3.38}]
function listen(t,side){
  const ear=listening[side]
  if(t>=ear.next){
    ear.at=t
    ear.next=t+4.6+Math.random()*5.3
    ear.strength=.74+Math.random()*.37
    ear.hold=.17+Math.random()*.42
    ear.again=Math.random()<.38
  }
  const a=t-(ear.at??-4)
  if(a>1.7)return .026*sin(t*2.3+side*3)
  const smooth=n=>clamp(n)**2*(3-2*clamp(n))
  const swivel=smooth(a/.16)*(1-smooth((a-.13-ear.hold)/.5))
  const after=Math.max(0,a-.21-ear.hold)
  const tick=ear.again?.54*exp(-((a-.38-ear.hold)**2)/.004):0
  return ear.strength*(swivel+.33*sin(22*a)*exp(-5*a)+tick-.4*sin(10*after)*exp(-3.7*after))
}
function nuzzle(s,dt,reduced){
  const n=s.nuzzle??={cat:s.catId,age:0,push:0,v:0,give:0,side:0,paused:0}
  const chin=s.y>706&&Math.hypot((s.x-435)*.69,s.y-762)<86
  const cheek=Math.abs(s.x-435)
  const spot=chin||cheek>153&&cheek<329&&s.y>519&&s.y<803
  const speed=Math.hypot(s.vx,s.vy)
  const side=s.x<435?-1:1
  const stop=reduced||s.kittens||s.roll>0||s.hiss>0||s.glare>0||s.zoom>0||s.watch>0||s.nip>0||
    (s.tool!=='hand'&&s.tool!=='brush')||n.cat!==s.catId
  if(stop){
    n.age=n.push=n.v=n.give=n.side=n.paused=0
    n.cat=s.catId
  }
  const touch=!stop&&s.contact&&spot&&speed<795
  if(!n.side&&touch){n.side=side;n.chin=chin}
  const same=touch&&(n.chin?chin:!chin&&side===n.side)
  // A light rub earns one lean. A pause lets her finish it under her own
  // weight. Staying still cannot start a repeating head bob.
  if(same)n.age=Math.min(.53,n.age+dt*(speed<28&&s.pressure<.7?.58:1))
  else n.age=Math.max(0,n.age-3*dt)
  if(!same||speed>60)n.paused=0
  else n.paused=Math.min(1,n.paused+dt)
  const set=Math.max(0,Math.min(1,(n.age-.24)/.17))
  const follow=.35*Math.exp(-(((n.paused-.26)/.18)**2))
  const goal=set*(.79+follow)*(.82+.18*s.pressure)*(same?1:.43)
  // Coupled neck and wrist, in that order. Only the drawn tool gives way.
  for(let i=0;i<3;i++){
    n.v+=(154*(goal-n.push)-19*n.v)*dt/3
    n.push+=n.v*dt/3
    n.give+=((same?n.push:0)-n.give)*dt*4
  }
  if(!same&&n.age===0&&Math.abs(n.push)<.008)n.side=n.v=n.push=n.give=0
  const p=n.push
  n.x=n.side*p*(n.chin?14:46)
  n.y=-p*(n.chin?23:14)
  n.tilt=-n.side*p*(n.chin?.073:.166)
  n.dx=n.side*n.give*(n.chin?11:32)
  n.dy=-n.give*(n.chin?37:26)
  n.wrist=-n.side*n.give*.094
  if(p>0){
    const paw=n.side<0?'pawL':'pawR'
    s[paw]=Math.min(1.5,s[paw]+.34*p)
    s[n.side<0?'earL':'earR']-=.29*p
  }
  return n
}
function move(dt){
  const t=s.time,k=reduced()?0:1
  const ease=(key,target,rate)=>s[key]+= (target-s[key])*(1-exp(-dt*rate))
  if(keyboard)keyboardMove()
  const {down,tool}=s
  if(down){
    const px=(tipX-s.left)/s.scale,py=(tipY-s.top)/s.scale
    if(!wasDown){s.x=px;s.y=py}
    ease('x',px,55);ease('y',py,55)
  }
  const {x,y}=s
  const vx=down&&wasDown?(x-oldX)/dt:0,vy=down&&wasDown?(y-oldY)/dt:0
  oldX=x;oldY=y;wasDown=down
  ease('vx',clamp(vx,-3400,3400),23);ease('vy',clamp(vy,-3400,3400),23)
  const speed=hypot(s.vx,s.vy)
  const stroke=down&&(hit(x,y)||s.rump>.05&&x>920&&hit(x,y+s.rump*120)||onTail(x,y)>0)
  const toy=down&&tool==='feather'
  const sprig=down&&tool==='nip'
  const sniff=sprig&&(s.kittens?kittenNose(x,y):hypot(x-435,y-680))<292
  if(sniff&&!nearNose&&s.time-nipTime>7.4)nipTime=s.time
  nearNose=sniff
  const since=s.time-nipTime
  s.sniff=k&&since<1.26?sin(since*2.49):0
  s.zoom=k*clamp((since-1.05)*3.7)*clamp((6.25-since)*.7)
  s.nip=k*clamp((since-5.55)*1.45)*clamp((8.7-since)*.8)
  if((sprig?sniff:stroke||toy)&&!started){started=true;$('hint').style.opacity='0'}
  s.contact=stroke&&!toy&&!sprig
  const pet=petContact(t,x,y)
  friends.touch(pet||s.contact&&(speed>28||!hover&&!wasTouching),pet)
  wasTouching=s.contact&&!hover
  // Hover is a real stroke. A click digs the fingers in for a scritch.
  ease('pressure',s.contact?(hover?.51:1):0,18)
  ease('reach',down?1:0,down?15:11)
  const portrait=clamp((.86-s.width/s.height)/.22)
  const fromSide=clamp(-.89+x*.00021,-.91,-.51)
  ease('turn',mix(clamp((x-1170)*.00053,-.65,.39),fromSide,portrait),8)
  // Reach across the body from the right. A long reach straightens the elbow.
  const distance=(s.height-tipY)/s.scale
  ease('elbow',mix(.48+.49*clamp((1740-distance)/780)+.12*sin(s.turn*3),.33,portrait),7)
  ease('wrist',clamp(s.vx*.00015,-.36,.36)+(s.width/s.height<.72?.21:s.turn*.42),12)
  ease('curl',s.contact?(hover?.23:.47)+.24*clamp(-s.vy/650):.12,16)
  s.fingers=k*s.pressure*(hover?.16:.44)
  s.visible=$('showHand').checked&&tool==='hand'
  if(s.down&&s.visible&&s.reach<.4)s.wrist=0
  const face=!s.roll&&!s.kittens&&s.contact&&x<800&&y<842
  const cheek=face&&y>470&&Math.abs(x-435)>160
  const whisker=face&&hypot((x-430)*.66,y-757)<89
  const back=!s.roll&&!s.hiss&&!s.kittens&&down&&!toy&&!sprig&&tailGrip<0&&x>990&&y<683&&(s.contact||s.rump>.05&&hit(x,y+s.rump*120))
  // Only deliberate displacement from the original press counts. The cat's
  // own swishing, stationary presses and keyboard play cannot provoke her.
  const holding=down&&tailGrip>=0
  const teasing=holding&&!keyboard&&!s.watch&&!s.roll&&!s.zoom&&!s.nip&&!s.sniff&&
    hypot(x-gripX,y-gripY)>205&&!hit(x,y)
  const rub=clamp(speed/560)
  const backwards=s.against||(s.against===undefined&&x>745?clamp(-vx*dt,0,48):0)
  if(!s.roll&&!s.kittens&&s.contact&&!holding&&!whisker&&!cheek&&x>720&&hit(x,y)&&!s.watch&&s.zoom<.02&&t-ruffled>1.8){
    friction=backwards?friction+backwards:Math.max(0,friction-340*dt)
    if(friction>106){
      ruffled=tailTime=t;glance=clamp((x-435)/380,-1,1)
      friction=0;s.purr*=.25
    }
  }else friction=0
  if(teasing){
    const prev=s.patience
    s.patience+=dt
    if(prev<.34&&s.patience>=.34){
      ruffled=tailTime=earTime=t;glance=earSide=1;s.purr=0
    }
    if(s.patience>=1.18){
      protest(s,sound);tailGrip=-1;ruffled=tailTime=t;s.patience=0
    }
  }else s.patience=0
  const age=t-ruffled
  const warning=clamp(age*14)*clamp((1.12-age)*4)
  s.glare=warning*clamp((age-.06)*7)*.96
  // A cat solicits another scratch after you pause, then settles.
  ease('chin',whisker?.78+.22*rub:0,whisker?7:2.9)
  ease('rump',back?(.66+.34*rub)*clamp((x-910)/251):0,back?6:2.35)
  ease('bliss',whisker||cheek||back?.65+.35*rub:0,3)
  if(s.contact&&(!hover||speed>28||t-lastPet<.18)&&!teasing&&s.patience<.4&&warning<.1){
    const calm=clamp(speed/400,.24,1)*(1-clamp((speed-1270)/2400)*.83)
    if(!hover||speed>28)lastPet=t
    s.purr=clamp(s.purr+dt*(.46+.61*calm+s.bliss*.85))
    s.trust=clamp(s.trust+dt*calm*(.18+s.bliss*.25))
    if(t-earTime>1.2&&face&&y<530){earTime=t;earSide=x<420?-1:1}
  }else{
    if(t-lastPet>1.25||toy||teasing)s.purr*=exp(-dt*(toy?2.8:.44))
    if(t-lastPet>3||toy||sprig)s.trust=clamp(s.trust-dt*(toy?.27:.068))
  }
  if(t-tailTime>7.6)tailTime=t
  const flick=t-earTime
  const twitch=k*exp(-flick*6)*sin(flick*18)*1.4
  s.earL=(earSide<0?twitch:0)+s.zoom*.45*(.7+.55*sin(10*t))
  s.earR=(earSide>0?twitch:0)+s.zoom*.42*(.7-.55*sin(9*t))
  const attention=k*(1-warning)*(1-s.zoom)
  s.earL+=attention*listen(t,0)
  s.earR+=attention*listen(t,1)
  const surprise=t-boop
  s.nose=-k*(14*sin(surprise*23)*exp(-surprise*5)+9*sin(t*29)*s.sniff)
  ease('alert',s.zoom>.01?1:s.nip>.05?0:s.sniff>.02?.63:s.patience>.5?.92:toy||sprig?.96:surprise>.15&&surprise<1.24?.64:0,9)
  ease('lookX',s.zoom>.12?sin(since*6):clamp((x-435)/400,-1,1),12)
  ease('lookY',clamp((y-580)/320,-1,1),12)
  if(toy&&t-swat>.91&&y>655&&Math.abs(x-381)<490||s.zoom>.3&&t-swat>.31){
    swat=t;swatSide=s.zoom>.1?-swatSide||1:x<360?-1:1
  }
  if(s.nip>.04){
    s.purr=Math.max(s.purr,.9*s.nip)
    lastPet=t
  }
  const bat=clamp(1-(t-swat)/.48)
  const push=sin(bat*Math.PI)**2*1.55
  const knead=clamp((s.trust-.18)*3+s.bliss*.73)*s.purr+s.nip
  s.pawL=k*(Math.max(0,sin(t*5.2))**2*knead+(swatSide<0?push:0))
  s.pawR=k*(Math.max(0,-sin(t*5.2))**2*knead+(swatSide>0?push:0))
  beat+=dt*(2.05-s.purr*.29+.075*sin(t))
  s.breath=k*(sin(beat)*.94+.12*sin(beat*2))
  ease('arch',s.contact&&x>670&&tailGrip<0?.95:0,6)
  ease('lean',k*(face?clamp((x-435)*.093,-32,32):toy||sprig?s.lookX*28:0)+s.sniff*clamp(x-435,-40,40)+s.zoom*46*sin(6*since),10)
  ease('raise',k*((cheek?-34:face?-14:0)-s.alert*44+sin(beat+1)*4-46*s.chin-s.bliss*6+s.sniff*12*sin(t*29)-s.zoom*(32+32*sin(since*12))),12)
  ease('tilt',k*(face?clamp((x-435)/370,-1,1)*.083:toy?s.lookX*.065:0)+s.zoom*.15*sin(since*6)+s.nip*.12,8)
  ease('night',room.classList.contains('night')?1:0,reduced()?100:2.6)
  ease('dream',s.trust>=.94||s.dream>.1&&s.trust>.35?1:0,1.25)
  s.alert*=1-.98*k*Math.max(0,1-Math.abs((t%4.87)-3.78)/.15)
  if(warning){
    s.alert=Math.max(s.alert,warning)
    s.lookX=mix(s.lookX,glance*.78,warning)
    s.lookY=mix(s.lookY,-.35,warning)
    s.earL+=k*warning*(1.12-.18*glance)
    s.earR+=k*warning*(1.12+.18*glance)
    s.tilt+=k*warning*.03*glance*dt
  }
  visit(s,dt,reduced())
  if(s.watch>0){
    s.breath*=1-.84*s.watch
    s.raise-=s.watch*14*(1-exp(-dt*12))
  }
  flinch(s,!k)
  turn(s,dt,!k)
  tail(dt)

  const n=nuzzle(s,dt,!k)
  if(s.recoil){
    n.dy+=s.recoil;n.dx+=s.recoil*.46*s.swipeDir
    n.wrist-=.002*s.recoil
  }
  const show=down&&tool!=='hand'
  prop.hidden=!show;stage.classList.toggle('busy',show||down&&s.visible)
  if(show){
    const w=(tool==='nip'?232:tool==='brush'?352:247)*s.scale
    const roll=tool==='feather'?clamp(s.vx*.023,-56,56):clamp((x-800)*.018+s.vx*.006,-27,23)
    angle=mix(angle,roll,1-exp(-dt*9))
    prop.style.width=w+'px'
    prop.style.transform='translate('+(s.left+(s.x+n.dx)*s.scale)+'px,'+(s.top+(s.y+n.dy)*s.scale)+'px) rotate('+(angle+57*n.wrist)+'deg) scale('+(s.contact?.96:1)+')'
  }
}
function cast(){
  const c=shadow,d=c.canvas.width/s.width
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,s.width,s.height)
  c.save();c.translate(s.left,s.top);c.scale(s.scale,s.scale)
  function pool(x,y,w,h,angle,darkness){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'rgba(47,19,3,'+darkness+')');g.addColorStop(.6,'rgba(51,21,6,'+darkness*.72+')');g.addColorStop(1,'rgba(55,20,3,0)')
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  }
  if(s.kittens){kittenShadow(pool,s);c.restore();return}
  if(s.roll)turnShadow(pool,s)
  else{
    const [, ,dx,dy]=s.stalk
    pool(858,672,887,320,-.14,.31)
    pool(707,823,747,124,-.17,.42)
    pool(843,855,568,55,-.17,.54)
    pool(348,853,353,151,.06,.52)
    pool(264-20*s.pawL+Math.min(0,dx),958+45*s.pawL+(dx<0?dy:0),115,45,.16,.79)
    if(!s.hiss||s.catId!==0)pool(433+Math.max(0,dx),972+45*s.pawR+(dx>0?dy:0),122,46,-.13,.8)
  }
  for(let i=17;i<101;i+=4){const p=s.path[i];pool(p.x+3,p.y+43,114,79,0,.26)}
  c.restore()
}
function frame(ms){
  handle=0
  const dt=clamp((ms-last)*.001,.001,.05)
  last=ms;s.time+=dt
  move(dt);sound.update(s)
  cast();drawVisitor(s,shadow);render(s,dt);atmosphere(s,sky,dt,sound,reduced())
  run()
}
function run(){if(!handle&&!document.hidden&&render)handle=requestAnimationFrame(frame)}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){release();cancelAnimationFrame(handle);handle=0;sound.ctx?.suspend()}
  else{if(sound.enabled)sound.ctx?.resume();run()}
})

