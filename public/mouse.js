import {drawMouse} from './critter.js'

const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,k)=>a+(b-a)*k
let next=12+Math.random()*10, mouse, requested=false
window.addEventListener('keydown',e=>{
  if(e.key?.toLowerCase()!=='m'||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||e.defaultPrevented)return
  if(e.target.isContentEditable||e.target.closest?.('input,select,textarea,[role="textbox"]'))return
  requested=true
})

// Coordinates for the handoff from the running mouse to the striking paw
// live in the same 1536 x 1024 frame, even on narrow phones.
export function visit(s,dt,reduced){
  const t=s.time
  const stalk=s.stalk??=new Float32Array(4)
  if(requested||(!reduced&&!mouse&&t>=next)){
    const dir=Math.random()<.5?1:-1
    mouse={start:t,dir,phase:0,manual:requested,turn:0}
    requested=false
    next=t+44+Math.random()*36
  }
  const m=mouse
  if(!m||reduced&&!m.manual||t-m.start>5.25){
    s.watch=s.peek=0;s.mouseX=435;s.mouseY=1055;stalk.fill(0);mouse=null;return
  }
  const age=t-m.start,side=-m.dir
  const size=Math.max(.9,Math.min(1.94,.85/s.scale))
  const half=s.width/(2*s.scale)+135*size
  const center=(s.width/2-s.left)/s.scale
  const a=center+side*half,b=center-side*half
  const pawX=s.kittens?(side<0?286:1271):(side<0?259:422)
  const pawY=s.kittens?910:(side<0?975:991)
  const x=pawX+side*(s.kittens?64:76)
  const floor=((s.floor??s.height-86)-s.top-6)/s.scale
  const y=Math.min(pawY+82+13*size,floor-34*size-18)
  const span=Math.max(68,y-pawY+15)
  const inTime=.73+1.08*clamp(Math.abs(a-x)/1850)
  const outTime=.69+.57*clamp(Math.abs(b-x)/1450)
  // Dash to the paw, sniff twice, then spring sideways just as it lands.
  const beat=age-2.68
  const u=clamp((age-1.86+inTime)/inTime),v=clamp((beat+.033)/outTime)
  const brake=1-smooth((u-.82)/.18)
  const sniff=smooth((age-1.83)/.1)*(1-smooth((age-2.46)/.14))
  const crouch=smooth((age-2.44)/.18)*(1-smooth((age-2.65)/.12))
  const run=brake+smooth((beat+.09)/.08)
  const jump=smooth((beat+.09)/.16)
  const dodge=jump*(1-smooth((beat-.15)/.49))
  const leave=v*(.63+1.05*v-.68*v*v)
  m.phase+=dt*run*(u<1?31:43)
  s.mouseX=mix(mix(a,x,u+u*u-u*u*u),b,leave)+side*(crouch*13-sniff*size*3*Math.sin(15*t)-jump*45*(1-v))
  const up=Math.min(83,floor-y-size*32)
  s.mouseY=y+(1-u)*41+Math.sin(.012*s.mouseX)*brake*14+up*dodge+run*2*Math.sin(m.phase*2)
  s.mouseY=Math.min(s.mouseY,floor-size*29)
  Object.assign(m,{run,sniff,size,crouch,visible:u>0&&v<1,swerve:.54*Math.sin(jump*Math.PI)-.12*Math.sin(v*Math.PI)})
  const peek=s.peek=smooth((age-3.8)/.32)*(1-smooth((age-4.25)/.33))
  const k=s.watch=smooth(age/.20)*(1-smooth((age-4.39)/.86))
  const dx=s.mouseX-435,dy=s.mouseY-580,d=Math.hypot(dx,dy)||1
  const gaze=Math.tanh(dx/410)
  m.turn+=(gaze-m.turn)*(1-Math.exp(-dt*11))
  const turn=m.turn
  // Tuck the shoulders, load one side, transfer weight to the planted
  // foot, then follow the escape with a second little look around.
  const duck=smooth((age-.66)/1.18)*(1-smooth((beat-.26)/.49))
  const load=smooth((age-1.89)/.53)*(1-smooth((beat+.19)/.21))
  const strike=smooth((beat+.22)/.23)*(1-smooth((beat-.14)/.44))
  const lunge=smooth((beat+.23)/.25)*(1-smooth((beat-.07)/.28))
  stalk[0]=turn*k
  stalk[1]=duck+.46*lunge
  stalk[2]=side*((s.kittens?71:82)*strike+2*load-25*strike*smooth(beat/.25))
  stalk[3]=span*strike-19*load
  s.alert=mix(s.alert,1,k);s.glare*=1-k
  s.earL=mix(s.earL,-.86-.10*turn-.05*peek,k)
  s.earR=mix(s.earR,-.86+.10*turn-.05*peek,k)
  s.lookX=mix(s.lookX,gaze,k);s.lookY=mix(s.lookY,.26+.74*dy/d,k)
  s.tilt=mix(s.tilt,(.095+.028*peek)*turn-side*load*.054,k)
  s.lean=mix(s.lean,(60+17*peek)*turn-side*(20*load-23*lunge),k)
  s.raise=mix(s.raise,-45+59*duck-18*load+19*lunge-23*peek,k)
  s.pawL*=1-k;s.pawR*=1-k
}
export function drawVisitor(s,ctx){
  if(!mouse?.visible)return
  const {size,dir,phase,run,sniff,crouch,swerve}=mouse
  ctx.save()
  ctx.translate(s.left+s.scale*s.mouseX,s.top+s.scale*s.mouseY)
  ctx.scale(dir*size*s.scale*(1-.09*crouch),size*s.scale*(1-.15*crouch))
  ctx.rotate(swerve+.073*dir*Math.cos(s.mouseX*.007)*run-.22*sniff)
  drawMouse(ctx,phase,run,sniff,s.time,s.night)
  ctx.restore()
}

// Both the fur roots and their soft contact shadows use these joints.
export const stalkCut=`
uniform vec4 stalk; // head yaw, shoulder load, paw travel
float separateToes(vec2 p){
  if(stalk.w<5.||p.y<754.)return 1.;
  float side=sign(stalk.z);
  float offset=trio?63.:0.;
  float center=trio?(side<0.?286.:1271.):(side<0.?259.:422.);
  float seam=trio?abs((p.x-center)*side+90.):abs(p.x-345.+.22*(p.y-890.));
  float depth=smoothstep(6.,116.,stalk.w);
  float h=p.y+offset;
  float cut=depth*(7.+smoothstep(925.,999.,h)*14.)-max(0.,868.-h)*.34;
  cut-=6.*(1.-depth);
  return smoothstep(cut-4.,cut+4.,seam);
}
`
export const stalkRig=`
${stalkCut}
vec2 stalkPose(vec2 p,vec2 q,bool little){
  if(dot(abs(stalk),vec4(1))<.001)return q;
  if(!little){
    vec2 d=p-vec2(436.,582.);
    float front=bell(d/vec2(237.,182.));
    q.x+=stalk.x*front*38.;
    float shoulder=bell((p-vec2(630,330))/vec2(430.,332.));
    q+=stalk.y*vec2(-40.,39.)*shoulder;
    q.y-=stalk.y*23.*bell((p-vec2(1090,197))/vec2(263.,280.));
  }
  if(p.y<600.||abs(stalk.w)<.01)return q;
  float side=sign(stalk.z);
  float center=little?(side<0.?286.:1271.):(side<0.?259.:422.);
  float across=little?(p.x-center)*side:side*(p.x-345.+.22*(p.y-890.))-90.;
  float offset=little?63.:0.;
  float wrist=smoothstep(675.,854.,p.y+offset);
  float inside=smoothstep(-104.,-76.,across);
  float outside=1.-smoothstep(62.,289.,side*(p.x-center));
  float strip=inside*outside;
  q+=wrist*strip*stalk.zw;
  q.y-=max(stalk.w,0.)*.12*bell(vec2((across+69.)/32.,(p.y+offset-973.)/66.));
  return q;
}
`
