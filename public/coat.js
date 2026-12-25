import {spineRenderer} from './tumble.js'
import {stalkRig,stalkCut} from "./mouse.js"
import {kittenRig,kittenEyes,kittenFur,kittenFrame} from './kittens.js'
import {tailColor} from './tails.js'
// Coordinates in the animal's rest frame, 1536 x 1024, measured at the skin.
const rig = `
uniform vec3 warning;
uniform vec4 view; // clip-space scale and translation
uniform vec4 response; // rump, chin, cheek pressure and side
uniform vec4 body; // inhale, arch, neck tilt, fluff
uniform vec4 limbs; // ears, left and right forelegs
uniform vec4 head; // nuzzle displacement, nose twitch, alertness
uniform sampler2D wake;
uniform float night;
const vec2 size=vec2(1536,1024);
float bell(vec2 v){return exp(-dot(v,v));}
vec2 project(vec2 p){return p*view.xy+view.zw;}
uniform bool trio;
${stalkRig}
${kittenRig}
vec2 pose(vec2 p,vec3 comb){
  if(trio)return kittenPose(p,comb);
  if(warning.x>0.){
    // A planted elbow and an outward arc. Fingers recoil a beat later.
    vec2 q=p,arm=p-vec2(644,849);
    float front=bell((p-vec2(734,624))/vec2(147,192));
    float theta=warning.z*warning.y*.42*front;
    q+=mat2(cos(theta)-1.,sin(theta),-sin(theta),cos(theta)-1.)*arm;
    q.y-=front*warning.y*44.;
    q+=vec2(20.*warning.z,-23.)*bell((p-vec2(430,601))/vec2(260,240))*warning.x;
    q+=vec2(6.,-14.)*warning.y*bell((p-vec2(452,682))/vec2(175,80));
    float hip=smoothstep(730.,1390.,p.x)*response.x;
    q+=hip*vec2(-37.,-(102.+55.*sin(p.y*.003))*(1.-.74*smoothstep(510.,855.,p.y)));
    q.y-=body.x*9.*bell((p-vec2(978,239))/vec2(465,314));
    return project(q);
  }
  vec2 a=p-vec2(436.,586.);
  float face=1.-smoothstep(.58,1.18,length(a/vec2(477,355)));
  if(abs(stalk.x)>.001)face=mix(face,1.,abs(stalk.x)*(1.-smoothstep(425.,653.,p.x-156.))*(1.-smoothstep(315.,494.,p.y)));
  float chest=bell((p-vec2(926,427))/vec2(490,480));
  float lift=body.x*14.+body.y*35.;
  vec2 q=p+vec2((p.x-835.)*.019*body.x,-lift*(1.-p.y/1024.))*chest;
  q.y+=(p.y-545.)*body.w*.13*chest;
  // Weight shifts toward the planted front legs while the pelvis lifts.
  float rump=smoothstep(730.,1390.,p.x)*response.x;
  q.y-=rump*(102.+55.*sin(p.y*.003))*(1.-.74*smoothstep(510.,855.,p.y));
  q.x-=rump*37.;
  // Rotation about the jaw reveals more of the white throat.
  float chin=response.y*face;
  q.y-=chin*(18.+34.*bell((a-vec2(0,105))/vec2(240,149)));
  q.x+=chin*a.x*.027;
  // The jaw rolls into the rub while the forefeet stay planted.
  float anchored=1.-.86*response.z*smoothstep(703.,894.,p.y);
  q+=face*anchored*(head.xy+body.z*vec2(-a.y,a.x));
  q.y+=head.z*bell((a-vec2(0,102))/vec2(62,60));
  vec2 ear=vec2(abs(a.x)-246.,a.y+240.);
  float lobe=bell(ear/vec2(135,155));
  float flick=(a.x<0.?limbs.x:limbs.y)*lobe;
  q+=vec2(sign(a.x)*46.,48.)*flick;
  q+=vec2(-23.,45.)*limbs.z*bell((p-vec2(247,926))/vec2(130,107));
  q+=vec2(10.,46.)*limbs.w*bell((p-vec2(422,937))/vec2(121,111));
  // A whisker bends from one root. Use a single cheek motion for the fan
  // so passing fingertips cannot tug on each section independently.
  float reach=abs(a.x);
  float fan=1.-smoothstep(.64,1.05,length(vec2(reach-210.,p.y-739.)/vec2(226.,164.)));
  if(fan>0.){
    float cheek=436.+sign(a.x)*218.;
    vec2 under=textureLod(wake,vec2(cheek,702.)/size,0.).xy;
    vec2 over=textureLod(wake,vec2(cheek,783.)/size,0.).xy;
    vec2 sweep=((under+over)*127.5-128.)/127.;
    float press=response.z*max(0.,sign(a.x)*response.w);
    q+=(sweep*vec2(12.,39.)-press*vec2(sign(a.x)*11.,14.))*fan*smoothstep(70.,365.,reach);
  }
  q+=(comb.xy*10.+vec2(0.,13.*comb.z))*(1.-face*.72)*(1.-fan);
  return project(stalkPose(p,q,false));
}
`
const skinVS = `#version 300 es
precision highp float;precision highp sampler2D;
layout(location=0) in vec2 root;
out vec2 uv;
out vec3 brush;
out float pile;
`+rig+`
void main(){
 uv=root/size;
 vec4 guide=texture(wake,uv);
 brush=(guide.rgb*255.-128.)/127.;
 pile=guide.a;
 gl_Position=vec4(pose(root,brush),0.,1.);
}`
const skinFS = `#version 300 es
precision highp float;precision highp sampler2D;
in vec2 uv;
in vec3 brush;
in float pile;
out vec4 frag;
uniform sampler2D coat;
uniform vec4 eyes;
uniform float dilation;
uniform float night;


uniform sampler2D gaze;
// We sample the actual coat at several depths through a moving field
// of locks. A strand's tip has a much longer lever than its root.
uniform sampler2D grain;
uniform sampler2D wake;
vec3 fiber(vec2 p,vec3 natural,vec3 w){
 vec2 dim=vec2(1536,1024);
 float lift=pile;
 float energy=clamp(1.7*length(w.xy)+w.z+lift,0.,1.);
 if(energy<.005)return natural;
 vec4 lay=textureLod(grain,p/dim,0.);
 float coatLength=lay.a*255./192.;
 float mask=lay.z;
 if(mask<.01)return natural;
 vec2 dir=lay.xy-.5;
 dir/=max(.001,length(dir));
 vec2 n=vec2(-dir.y,dir.x);
 vec2 d=mask*coatLength*(w.xy*44.-vec2(0.,31.)*lift);
 vec2 ahead=(textureLod(wake,(p+vec2(13.,9.))/dim,0.).xy*255.-128.)/127.;
 float rim=clamp(dot(w.xy-ahead,vec2(1.,.83)),-.35,.35);
 // Displace the whole lock continuously. Colour edges describe pigment,
 // not depth. Bending adjacent dark and light pixels by different amounts
 // would break fine markings into disconnected dots when combed.
 vec2 tip=p-d*.67;
 vec4 top=textureLod(coat,tip/dim,.10);
 vec3 area=textureLod(coat,tip/dim,2.25).rgb;
 vec3 detail=top.rgb-area;
 float variation=clamp(dot(detail,vec3(1.05,2.,.95)),-.38,.38);
 // The dense pile follows the same bend as the outer hairs. Integrate
 // along that direction to soften any crossing grain under raised tips.
 vec2 tangent=dir*29.+w.xy*41.-vec2(0.,35.)*lift;
 vec2 offset=tangent*.044*energy;
 vec3 nap=(textureLod(coat,(tip-offset)/dim,.4).rgb+textureLod(coat,(tip+offset)/dim,.4).rgb)*.5;
 vec3 color=mix(natural,mix(top.rgb,nap,.62*energy),smoothstep(.72,.99,top.a));
 float shade=.16*dot(w.xy,dir)-.056*dot(w.xy,n)+rim*.42-.13*w.z;
 // Keep the exposed roots warm on light coats. Lifted black fur catches
 // window reflections as well, even where the diffuse colour is near zero.
 float albedo=dot(color,vec3(.32,.56,.12));
 shade*=1.-.45*smoothstep(.58,.98,albedo);
 color*=1.+shade;
 color+=vec3(1.,.83,.61)*(.065*lift+.042*abs(dot(w.xy,n)))*(.67+variation)*(1.-.62*albedo);
 return mix(natural,color,mask*smoothstep(.0,.23,energy));
}
uniform bool trio;
${kittenEyes}
${stalkCut}
vec3 peek(vec2 p,vec3 c){
  float left=1.-step(435.,p.x);
  vec2 center=mix(vec2(544.,578.),vec2(333.,571.),left);
  vec2 e=p-center;
  float dist=length(e/vec2(104.,84.));
  if(dist>1.)return c;
  // A continuous eyeball sits behind two curved lids. The open texture
  // is sampled at the same location throughout the blink.
  float h=eyes.z;
  float x=e.x*(left*2.-1.);
  float lash=mix(.7+.0016*x*x+.248*x,1.+.35*x+.00135*x*x,left);
  float span=pow(max(0.,1.-x*x/3220.),.78);
  float up=span*(35.+.16*x)*h;
  // Inner corners of the upper lids lower as the ears turn sideways.
  up*=1.-eyes.w*(.48+.007*x);
  float low=span*(30.-.14*x)*h*(1.-.15*eyes.w);
  float d=e.y-lash;
  float opening=min(d+up,low-d);
  vec2 lid=p;
  lid.y+=mix(up,-low,smoothstep(-1.,1.,d))*(1.-smoothstep(30.,80.,abs(d)));
  vec3 skin=textureLod(coat,lid/vec2(1536,1024),.12).rgb;
  vec2 src=p;
  float iris=1.-smoothstep(.35,1.,length((src-center)/vec2(49.,38.)));
  src-=eyes.xy*vec2(11.,8.)*iris;
  vec2 delta=src-center+vec2(0.,6.);
  src-=delta*(.41*dilation+.18*night)*(1.-smoothstep(9.,41.,length(delta)));
  vec3 eye=textureLod(gaze,(src-vec2(200.,464.))/vec2(480.,224.),.28).rgb;
  float mask=1.-smoothstep(.64,1.,dist);
  vec3 aperture=mix(skin,eye,smoothstep(-1.4,1.4,opening));
  aperture*=1.-.46*exp(-abs(opening)*.48)*span;
  vec3 composite=mix(aperture,eye,smoothstep(.52,.93,h)*(1.-eyes.w));
  return mix(c,composite,smoothstep(.01,.1,h)*mask);
}
void main(){
 vec2 p=uv*vec2(1536,1024);
 vec4 c=texture(coat,uv,-.45);
 if(trio)c.rgb=kittenPeek(p,c.rgb);
 else if(eyes.z>.01)c.rgb=peek(p,c.rgb);
 c.rgb=fiber(p,c.rgb,brush);
 c.a*=separateToes(p);
 frag=c;
}`
const handVS=`#version 300 es
precision highp float;
layout(location=0) in vec2 root;
uniform vec3 warning;
uniform vec4 view;
uniform vec4 palm;
uniform vec4 curl;
uniform vec4 light;
uniform float elbow;
out vec2 uv;
out float shade;
vec2 rotate(vec2 p,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*p;}
void main(){
 uv=root/vec2(1536,1024);
 vec2 p=uv*vec2(724,2172);
 float finger=(p.x-360.)/80.;
 float thumb=1.-smoothstep(203.,259.,p.x);
 float joint=1.-smoothstep(45.+110.*thumb,298.+130.*thumb,p.y);
 float digit=floor(finger)+smoothstep(.21,.79,fract(finger));
 float grip=min(.94,curl.x+curl.y*(.52+.45*sin(curl.z*14.+digit*1.15)));
 float bone=mix(286.,402.,thumb);
 grip*=1.-.5*thumb;
 float flex=grip*joint;
 float raised=sin(flex*1.18);
 float tip=max(0.,bone-p.y);
 float side=sin(finger*1.7+curl.z*3.4);
 // Project two equal phalanges. Both foreshorten monotonically toward
 // their knuckle so the mesh never doubles back at a bent fingertip.
 p.y+=min(116.,tip)*(1.-cos(.62*grip))+max(0.,tip-116.)*(1.-cos(1.02*grip))+joint*side*4.;
 p.x+=joint*(finger*(9.-grip*17.)+side*5.)+raised*thumb*34.;
 float scale=.79-.026*curl.w;
 // Preserve knuckle spacing. Rotate the palm about the wrist, then the
 // forearm about the fingertip target. The cuff follows the forearm.
 float wrist=1.-smoothstep(397.,643.,p.y);
 vec2 anchor=vec2(363.,539.);
 vec2 pad=vec2(357.,79.+curl.x*44.);
 vec2 rel=rotate(p-anchor,palm.w*wrist)-rotate(pad-anchor,palm.w);
 // A fixed forearm leads into an elbow, then the upper arm leaves
 // the frame. Wrap the knit around an arc at the outside of the joint.
 float d=p.y-1380.;
 float arc=clamp(d+220.,0.,440.);
 float k=elbow/440.;
 float bend=arc*k;
 vec2 tangent=vec2(-sin(bend),cos(bend));
 vec2 curve=vec2((cos(bend)-1.)/k,sin(bend)/k);
 float above=max(0.,d-220.);
 float along=above*(1.+light.z);
 // Beyond the elbow continue the actual knit at its original pitch. Only
 // the length of the geometry changes as the wrist travels up the screen.
 uv.y+=above*light.z/2172.;
 rel+=curve+along*tangent-vec2(0.,arc+above);
 float thickness=(p.x-360.)*(1.+.15*smoothstep(0.,420.,d));
 rel+=rotate(vec2(thickness,0.),bend)-vec2(p.x-360.,0.);
 float crease=exp(-pow(abs(d)*.006,2.))*smoothstep(-135.,179.,p.x-360.);
 vec2 pos=palm.xy+rotate(rel*scale,palm.z);
 float height=1.-curl.w*.68+smoothstep(150.,730.,p.y);
 pos+=light.x*vec2(17.,27.)*height;
 shade=1.-crease*(.10+.06*sin(d*.064))-.19*raised+.06*sin(finger)*joint-.066*curl.w;
 gl_Position=vec4(pos*view.xy+view.zw,0.,1.);
}`
const handFS=`#version 300 es
precision highp float;precision highp sampler2D;
in vec2 uv;
in float shade;
uniform sampler2D coat;
uniform vec4 light;
out vec4 frag;
void main(){
 vec2 cloth=uv;
 if(cloth.y>.982)cloth.y=.982-abs(mod(cloth.y-.982+.31,.62)-.31);
 vec4 c=textureLod(coat,cloth,light.x>0.?5.:light.w);
 frag=light.x>0.?vec4(.12,.048,.009,c.a*.39*light.y):vec4(c.rgb*shade,c.a*light.y);
}`
const tailVS=`#version 300 es
precision highp float;precision highp sampler2D;
layout(location=0) in vec4 point;
uniform vec3 warning;
uniform vec4 view;
out vec2 uv;
void main(){gl_Position=vec4(point.xy*view.xy+view.zw,0.,1.);uv=point.zw;}`
const tailFS=`#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D coat;
uniform float coatId;
${tailColor}
in vec2 uv;
out vec4 frag;
void main(){
 vec4 c=textureLod(coat,uv,1.17);
 if(c.a<.055)discard;
 float bend=smoothstep(.22,.77,uv.x);
 c.rgb*=mix(.73,.90,bend)+bend*(uv.y-.5)*1.04;
 c.a*=smoothstep(0.,.014,uv.x)*(1.-smoothstep(.986,1.,uv.x));
 c.rgb=tintTail(c.rgb,uv,coatId);
 frag=c;
}`

// A comb cell stores two bending axes, their velocities, the residual set
// left after brushing and the spring compression through the undercoat.
class Guides {
  constructor(){
    this.cells=new Float32Array(128*86*8)
    this.pixels=new Uint8Array(128*86*4)
    this.previous=new Float32Array(128*86*2)
    this.pads=new Float32Array(6*3)
    this.last=null
    this.lift=new Float32Array(128*86)
    this.motion=matchMedia('(prefers-reduced-motion: reduce)')
    this.rest=0
  }
  // One cutaneous twitch follows a sustained stroke toward the tail.
  // A pause matters as much as lifting the hand: mouse hover stays down.
  twitch(s,x,y,dx,dy,dt){
    const t=s.time
    if(s.roll||s.kittens||this.motion.matches||s.glare>.01||s.zoom>.01||(s.tool!=='hand'&&s.tool!=='brush')){
      this.sweep=this.wave=null
      return null
    }
    if(this.wave&&t-this.wave.at>.55)this.wave=null
    if(t<this.rest)return this.wave
    if(s.contact&&(x<680||x>1450||y>590||dx>88*dt||dx< -155||Math.abs(dy)>130)){
      this.sweep=null
    }else if(s.contact&&dx< -58*dt){
      const run=(this.sweep?.run||0)+Math.min(48,-dx)
      this.sweep={x,y,run,at:t}
    }
    const end=this.sweep
    if(end&&t-end.at>.105){
      this.sweep=null
      if(end.run>143&&end.x>811){
        this.wave={at:t,x:Math.min(end.x,1220),y:end.y,power:Math.min(1,end.run/260)}
        this.rest=t+2.45
      }
    }
    return this.wave
  }
  update(s,dt){
    const {vx,vy,contact,tool}=s
    // Map the pads back onto the moving spine, rather than denting the
    // coat where the animal used to be before it leaned into the hand.
    const n=s.nuzzle
    let x=s.x+n.dx,y=s.y+n.dy
    const face=s.kittens?0:Math.max(0,Math.min(1,(800-x)/240))
    x-=s.lean*face
    y-=s.raise*face
    if(n.push&&x<815&&y<840){
      x-=n.x-n.tilt*(s.y-586)
      y-=n.y+n.tilt*(s.x-436)
    }
    const lift=s.kittens?0:s.rump*Math.max(0,Math.min(1,(x-760)/570))
    x+=35*lift
    y+=lift*(105+49*Math.sin(y*.003))+(s.kittens?0:s.arch*16*(1-face))
    const angle=tool==='hand'?s.turn+s.wrist+n.wrist:0,sn=Math.sin(angle),cs=Math.cos(angle)
    const brush=tool==='brush',speed=Math.hypot(vx,vy),len=Math.max(speed,395)
    const pull=brush?1.13:1.10, drag=brush?.74:.62
    // Project the fingertip pads from the same knuckle pivots as the hand.
    const pads=this.pads,six=s.hand?.parentElement?.parentElement?.dataset.hand==="six"
    if(!brush){
      for(let digit=-2;digit<=(six?3:2);digit++){
        const i=(digit+2)*3
        const thumb=digit===-2
        const grip=Math.min(.94,s.curl+s.fingers*(.52+.45*Math.sin(s.time*14+digit*1.15)))*(thumb?.5:1)
        const tip=six?[224,26,6,6,36,75][digit+2]:thumb?196:digit===2?136:digit===0?10:45
        const length=(thumb?402:286)-tip
        const y=tip+116*(1-Math.cos(.62*grip))+(length-116)*(1-Math.cos(1.02*grip))
        pads[i]=(six?[-264,-133,-40,51,138,222][digit+2]:thumb?-182+grip*34:digit*(86-16*grip))*.77
        pads[i+1]=(y-48-s.curl*44)*.77
        pads[i+2]=grip
      }
    }
    const dx=this.last?this.last.x-x:0,dy=this.last?this.last.y-y:0
    const dist=dx*dx+dy*dy+.01
    const wave=this.twitch(s,x,y,dx,dy,dt)
    const crest=wave?wave.x+(s.time-wave.at)*1240:0
    this.last=contact?{x,y}:null
    // Weight local hair axes by contact with each pad. A short scratch or
    // a direction change in midair should never trigger the warning look.
    let opposed=0,weight=0
    const f=this.cells,p=this.pixels
    let x0=128,x1=0,y0=86,y1=0
    const softness=this.nap[3]/192
    const relax=Math.exp(-dt*(brush?.58:1.12)/softness)
    const previous=this.previous
    for(let i=0;i<f.length;i+=8){
      previous[i/4]=f[i];previous[i/4+1]=f[i+1]
    }
    const h=Math.min(dt,1/24)/3
    for(let i=0,j=0;i<f.length;i+=8,j+=4){
      let a=f[i],b=f[i+1],u=f[i+2],v=f[i+3],c=f[i+4],z=f[i+5]
      let a0=f[i+6]*relax,b0=f[i+7]*relax
      let pressure=0,tx=a0,ty=b0
      const length=this.nap[j+2]/255
      if(contact){
        const rx=(i/8%128+.5)*12-x, ry=(Math.floor(i/1024)+.5)*1024/86-y
        const t=Math.max(0,Math.min(1,(rx*dx+ry*dy)/dist))
        const px=rx-t*dx,py=ry-t*dy
        let gx=px*cs+py*sn,gy=py*cs-px*sn
        if(Math.abs(gx)<255&&Math.abs(gy)<260){
          let splitX=0,splitY=0
          if(brush){
            pressure=Math.exp(-gx*gx/9500-gy*gy/14800)
            // Rolling bristles part fine lines, with each side curling away.
            const track=(px*vy-py*vx)/len
            const split=.15*Math.sin(track*.17)*pressure
            splitX=split*vy/len;splitY=-split*vx/len
          }else{
            pressure=.87*Math.exp(-gx*gx/12600-(gy-98)**2/7900)
            for(let j=0;j<(six?18:15);j+=3){
              const ax=gx-pads[j],ay=gy-pads[j+1]
              const pad=Math.exp(-ax*ax/815-ay*ay/1320)
              pressure+=pad*(.76+.22*pads[j+2])
              splitX+=pad*ax*.024
              splitY+=pad*(ay*.018-.34*pads[j+2])
            }
            const side=splitX
            splitX=side*cs-splitY*sn;splitY=side*sn+splitY*cs
          }
          pressure=Math.min(1,pressure)*(.38+.62*s.pressure)
          if(pressure>.07&&length>.18){
            const contactWeight=pressure*length
            opposed+=contactWeight*((this.nap[j]-128)*dx+(this.nap[j+1]-128)*dy)
            weight+=contactWeight
          }
          const amount=1-Math.exp(-dt*pressure*26)
          const targetX=pull*vx/len+.0045*px+splitX
          const targetY=pull*vy/len+.0034*(py-36)+splitY
          a0+=amount*(drag*targetX-a0)
          b0+=amount*(drag*targetY-b0)
          tx=a0+(targetX-a0)*pressure
          ty=b0+(targetY-b0)*pressure
        }
      }
      // A tuft takes bending strain from its four nearest neighbours. Read
      // the previous frame on both sides so ripples have no sweep bias.
      const n=i/4
      if(n>=256&&n<previous.length-256&&n%256>0&&n%256<254){
        const couple=length*(1-pressure)*.36
        tx+=couple*((previous[n-2]+previous[n+2]+previous[n-256]+previous[n+256])*.25-a)
        ty+=couple*((previous[n-1]+previous[n+3]+previous[n-255]+previous[n+257])*.25-b)
      }
      // Kick the existing springs once. Their own damping carries the
      // recoil through the fine hairs without a second animation layer.
      if(wave){
        const cx=(i/8%128+.5)*12
        if(cx>804&&Math.abs(cx-crest)<270){
          const cy=(Math.floor(i/1024)+.5)*1024/86
          const spine=160+.00076*(cx-982)**2
          const side=(cy-.63*spine-.37*wave.y)/174
          const along=(cx-crest+31*side*side)/106
          const edge=Math.max(0,Math.min(1,(cx-804)/114,(1498-cx)/170))
          const kick=dt*edge*wave.power*(1-pressure)*Math.exp(-along*along-side*side)
          v-=87*kick
          z-=116*kick
        }
      }
      const stiffness=pressure*730+(196-length*49)/softness,friction=15+pressure*15
      for(let k=0;k<3;k++){
        u+=h*((tx-a)*stiffness-u*friction)
        v+=h*((ty-b)*stiffness-v*friction)
        z+=h*((pressure-c)*695-z*35)
        a+=h*u;b+=h*v;c+=h*z
      }
      f[i]=a;f[i+1]=b;f[i+2]=u;f[i+3]=v;f[i+4]=c;f[i+5]=z;f[i+6]=a0;f[i+7]=b0
      const slope=Math.max(0,-(a*(this.nap[j]-128)+b*(this.nap[j+1]-128))/127)
      const lift=this.lift[j/4],target=Math.min(1,slope*1.42)*(1-.8*Math.max(0,c))
      const raised=lift+(target-lift)*Math.min(1,dt*(target>lift?18:2.5/softness))
      this.lift[j/4]=raised
      p[j+3]=Math.round(raised*255)
      if(length>.1&&Math.abs(a)+Math.abs(b)+Math.abs(c)+raised>.02){
        const col=i/8%128,row=Math.floor(i/1024)
        x0=Math.min(x0,col);x1=Math.max(x1,col)
        y0=Math.min(y0,row);y1=Math.max(y1,row)
      }
      p[j]=Math.max(0,Math.min(255,Math.round(128+a*108)))
      p[j+1]=Math.max(0,Math.min(255,Math.round(128+b*108)))
      p[j+2]=Math.max(0,Math.min(255,Math.round(128+c*125)))
    }
    this.x=x0;this.y=y0
    const distance=Math.sqrt(dist)
    const opposition=weight>3?opposed/(127*weight*distance):0
    s.against=distance<320&&opposition>.34?Math.min(48,distance)*opposition:0
    this.width=x1-x0+1;this.height=y1-y0+1
  }
}

// Measure the lay of the photographed coat once on selection. A row of
// parallel hairs produces strong colour changes across it, weak changes
// along it. Their local structure tensor tells us the axis, not its sign.
// An anatomical prior resolves that ambiguity and fills low contrast areas.
function furMap(cat) {
  // Relative guard hair length. A close, springy Bengal coat recovers
  // faster than long down, which holds the path of a comb.
  const coat=(cat.currentSrc||cat.src).split('/').pop().split('.')[0]
  const lengthScale=({churro:.64,pepper:.79,truffle:.85,midnight:.91,fig:.96,
    poppy:1.06,misty:1.12,biscuit:1.16,pearl:1.17,mochi:1.23})[coat]||1
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=516
  const c=canvas.getContext('2d')
  c.drawImage(cat,0,0,768,516)
  const image=c.getImageData(0,0,768,516).data
  const cells=new Uint8Array(128*86*4)
  const {min,max,sin,cos,atan2,hypot}=Math
  const fade=x=>max(0,min(1,x))
  for(let j=0;j<86;j++)for(let i=0;i<128;i++){
    const x=(i+.5)*12,y=(j+.5)*1024/86
    let dot=0,cross=0,total=0
    for(let v=max(1,j*6-3);v<min(515,j*6+9);v++){
      for(let u=max(1,i*6-3);u<min(767,i*6+9);u++){
        const a=4*(768*v+u)+1
        if(image[a+2]<215)continue
        const dx=image[a+4]-image[a-4],dy=image[a+3072]-image[a-3072]
        dot+=dy*dy-dx*dx;cross-=2*dx*dy;total+=dx*dx+dy*dy
      }
    }
    const kitten=coat==="kittens"?kittenFur(x,y):null
    const dx=x-435,dy=y-570
    const face=1-fade((x-640)/185)
    const angle=atan2(dy+75,dx)
    const back=.23+.8*fade((y-185)/460)-.62*fade((315-y)/170)
    const rest=kitten?.angle??atan2(sin(angle)*face+sin(back)*(1-face),cos(angle)*face+cos(back)*(1-face))
    const weight=total*.38+800
    const theta=.5*atan2(cross+sin(2*rest)*weight,dot+cos(2*rest)*weight)
    const sign=cos(rest-theta)>=0?1:-1
    const cheeks=fade((hypot(dx/305,dy/225)-.56)*2.1)
    const ears=fade((hypot((Math.abs(dx)-234)/142,(y-336)/160)-.7)*2.5)
    const paws=1-fade((y-803)/85)*fade((605-x)/175)
    const whiskers=fade((hypot((Math.abs(dx)-210)/226,(y-739)/164)-.64)*2.44)
    const length=kitten?.length??min(whiskers,cheeks,.08+.92*ears,.14+.86*paws)
    const index=(j*128+i)*4
    cells[index]=Math.round(128+127*sign*cos(theta))
    cells[index+1]=Math.round(128+127*sign*sin(theta))
    cells[index+2]=Math.round(length*255)
    cells[index+3]=Math.round(192*lengthScale)
  }
  return cells
}
// Soft subpixel ribbons. The roots follow the skin. Only the free ends
// lean with the wake. Only draw the region with active guides.
const tuftVS=`#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D coat;
uniform sampler2D grain;
uniform vec4 bounds;
out vec2 local;
out vec4 tint;
out float bend;
`+rig+`
uint hash(uint v){
 v^=v>>16;v*=0x7feb352du;v^=v>>15;v*=0x846ca68bu;v^=v>>16;
 return v;
}
void main(){
 int corner=gl_VertexID%6;
 int index=gl_VertexID/6;
 int count=int(ceil(bounds.w));
 int cell=index/count;
 int col=cell%int(bounds.z)+int(bounds.x);
 int row=cell/int(bounds.z)+int(bounds.y);
 uint key=hash(uint((row*128+col)*8+index%count));
 vec4 random=vec4(uvec4(key,key>>8,key>>16,key>>24)&255u)/255.;
 vec2 uv=(vec2(float(col),float(row))+random.xy)/vec2(128,86);
 vec4 wakeHere=textureLod(wake,uv,0.);
 vec3 w=(wakeHere.xyz*255.-128.)/127.;
 float raised=wakeHere.a;
 float energy=clamp(length(w.xy)*1.56+w.z*.38+raised,0.,1.);
 gl_Position=vec4(-2.,-2.,0.,1.);
 if(energy<.026)return;
 vec4 base=textureLod(coat,uv,1.);
 vec4 lay=textureLod(grain,uv,0.);
 if(base.a<.56||lay.z<.12)return;
 vec2 direction=lay.xy-.5;
 direction/=max(.001,length(direction));
 vec2 normal=vec2(-direction.y,direction.x);
 vec2 p=uv*size;
 vec2 anchor=pose(p,w);
 float scale=(.58+.65*random.w)*lay.z*(1.+body.w*.22)*lay.a*255./192.;
 float tuft=sin(dot(p,vec2(.054,.127)))+.52*sin(dot(p,vec2(-.168,.061)));
 float twist=(random.z-.5)*.56+tuft*.124;
 // Fan out relative to the lock's current bend. Individual tips still
 // separate when the groom runs across its usual direction.
 vec2 vector=direction*(34.-5.*raised)+w.xy*41.-vec2(0.,35.+tuft*5.)*raised;
 vec2 sideways=vec2(-vector.y,vector.x);
 vector+=sideways*twist*.74+normal*twist*6.;
 vector*=min(1.,61./max(length(vector),.1));
 vec2 across=normalize(vec2(-vector.y,vector.x)+vec2(.001));
 float t=corner==2||corner>=4?1.:0.;
 float v=corner==0||corner==2||corner==4?-1.:1.;
 float radius=4.15;
 vec2 offset=vector*t*scale+across*v*radius;
 gl_Position=vec4(anchor+offset*view.xy,0.,1.);
 local=vec2(t,v);
 bend=clamp(twist*1.48+.23*dot(normal,w.xy)+.23*raised,-.76,.76);
 float glint=.061*raised+.081*max(-vector.y*.025,0.);
 vec3 light=vec3(1.,.88,.72);
 float bright=smoothstep(.43,.86,base.g);
 vec3 color=base.rgb*(.91+.21*random.z-.11*w.z)+light*(glint+.045)*(random.w-.22)*(1.-bright*.73);
 float fade=clamp(bounds.w-float(index%count),0.,1.);
 tint=vec4(color,base.a*energy*(.61+random.w*.32)*(1.-bright*.28)*fade);
}`
const tuftFS=`#version 300 es
precision highp float;
in vec2 local;
in vec4 tint;
in float bend;
out vec4 frag;
void main(){
 float t=local.x;
 float d=abs(local.y-4.*bend*t*(1.-t));
 float width=.108+.098*(1.-t);
 float aa=clamp(fwidth(local.y)*.62,.09,.62);
 float coverage=(1.-smoothstep(max(0.,width-aa),width+aa,d))*min(1.,width/aa);
 float taper=smoothstep(0.,.22,t)*(1.-smoothstep(.36,1.,t));
 frag=vec4(tint.rgb,tint.a*coverage*taper);
}`

export function renderer(canvas,cat,tail,gaze,hand){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false})
 if(!gl)return simple(canvas,cat,tail,hand)
 function program(v,f){
   const p=gl.createProgram()
   for(const [type,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const sh=gl.createShader(type)
     gl.shaderSource(sh,code);gl.compileShader(sh)
     if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
     gl.attachShader(p,sh)
   }
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   gl.useProgram(p)
   const u={stalk:gl.getUniformLocation(p,'stalk'),trio:gl.getUniformLocation(p,'trio'),litter:gl.getUniformLocation(p,'litter[0]')}
   for(let name of ['warning','bounds','tailLight','coatId','elbow','dilation','palm','curl','light','grain','response','gaze','wake','view','body','limbs','head','night','eyes'])u[name]=gl.getUniformLocation(p,name)
   gl.uniform1i(u.wake,1);gl.uniform1i(u.gaze,2);gl.uniform1i(u.grain,3)
   return {p,u}
 }
 function texture(img){
   let t=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,t)
   for(let axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,img?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
   if(img){
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
     gl.generateMipmap(gl.TEXTURE_2D)
   }
   return t
 }
 const fingers=program(handVS,handFS),tufts=program(tuftVS,tuftFS)
 const shadowFS=`#version 300 es
 precision highp float;precision highp sampler2D;
 uniform sampler2D coat;
 in vec2 uv;
 out vec4 frag;
 uniform bool trio;
 ${stalkCut}
 void main(){
   float tight=textureLod(coat,uv,4.1).a;
   float diffuse=textureLod(coat,uv,5.55).a;
   frag=vec4(.19,.085,.026,(tight*.49+diffuse*.26)*smoothstep(.28,.68,uv.y)*separateToes(uv*vec2(1536,1024)));
 }`
 // Contact darkens the bed, but the lifted hook throws a soft shadow
 // on the haunch only. The light follows height along the moving tail.
 const tailShade=`#version 300 es
 precision highp float;precision highp sampler2D;
 uniform sampler2D coat;
 uniform vec2 tailLight;
 in vec2 uv;
 out vec4 frag;
 void main(){
   float lifted=tailLight.x*smoothstep(.1,.72,uv.x);
   float alpha=textureLod(coat,uv,4.2+lifted*1.65).a;
   float low=(1.-smoothstep(.0,.38,lifted))*.35;
   float high=smoothstep(.35,.59,uv.x)*(.18-.085*lifted);
   frag=vec4(.16,.068,.024,alpha*mix(low,high,tailLight.y));
 }`
 const foot=program(skinVS,shadowFS),train=program(tailVS,tailShade)
 const skin=program(skinVS,skinFS),plume=program(tailVS,tailFS)
 let angry
 let arm=texture(hand)
 let coat=texture(cat)
 const band=texture(tail)
 gl.activeTexture(gl.TEXTURE3)
 texture()
 function uploadNap(image){
   gl.activeTexture(gl.TEXTURE3)
   const nap=furMap(image)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,86,0,gl.RGBA,gl.UNSIGNED_BYTE,nap)
   return nap
 }
 let slow=0,throttled=false,density=6
 const guides=new Guides()
 guides.nap=uploadNap(cat)
 gl.activeTexture(gl.TEXTURE2);let eyes=texture(gaze);gl.activeTexture(gl.TEXTURE1);texture()
 gl.activeTexture(gl.TEXTURE0)
 function buffer(data){
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b)
   gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
   return b
 }
 const grid=[]
 for(let y=0;y<1024;y+=8){
   if(y)grid.push(1536,y,0,y)
   for(let x=0;x<=1536;x+=8)grid.push(x,y,x,y+8)
 }
 const mesh=buffer(new Float32Array(grid))
 // Divide the tail across its width as well as along its spine to
 // preserve the nap on the inside and outside of tight bends.
 const ribbon=new Float32Array(101*13*4)
 const index=[]
 for(let i=0;i<100;i++)for(let j=0;j<12;j++){
    const a=i*13+j
    index.push(a,a+1,a+13,a+13,a+1,a+14)
 }
 const strips=gl.createBuffer()
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,strips)
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW)
 const curve=buffer(0)
 const drawRoll=spineRenderer(gl,program,texture,grid.length/2)
 gl.enableVertexAttribArray(0);gl.enable(gl.BLEND)
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
 return (s,dt)=>{
   const {width:w,height:h}=s
   const litter=s.kittens?kittenFrame(s,dt):null
   if(!angry&&s.warningArt){gl.activeTexture(gl.TEXTURE0);angry=texture(s.warningArt)}
   const protest=s.catId===0&&angry&&s.hiss>0
   if(s.hand&&s.hand!==hand){
     gl.activeTexture(gl.TEXTURE0)
     gl.deleteTexture(arm)
     hand=s.hand
     arm=texture(hand)
   }
   if(s.cat&&cat!==s.cat){
     gl.deleteTexture(coat);gl.deleteTexture(eyes)
     gl.activeTexture(gl.TEXTURE2);eyes=texture(s.gaze)
     gl.activeTexture(gl.TEXTURE0);coat=texture(s.cat);cat=s.cat
     guides.sweep=guides.wave=null;guides.rest=0
     guides.cells.fill(0);guides.last=null;guides.lift.fill(0);guides.nap=uploadNap(cat)
   }
   const surface=protest?angry:coat
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.clear(gl.COLOR_BUFFER_BIT)
   const nudge=s.nuzzle
   guides.update(s,dt)
   gl.activeTexture(gl.TEXTURE1)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,86,0,gl.RGBA,gl.UNSIGNED_BYTE,guides.pixels)
   gl.activeTexture(gl.TEXTURE0)
   function use({p,u},vertex,n,tex,dx=0,dy=0){
     gl.useProgram(p)
     gl.uniform3f(u.warning,protest?s.hiss:0,s.strike,s.swipeDir)
     if(u.stalk&&tex!==band){
       if(protest)gl.uniform4f(u.stalk,0,0,0,0)
       else gl.uniform4fv(u.stalk,s.stalk)
     }
     gl.uniform1i(u.trio,litter?1:0)
     if(litter&&u.litter)gl.uniform4fv(u.litter,litter)
     gl.uniform1f(u.coatId,s.catId);gl.uniform1f(u.elbow,s.elbow)
     gl.uniform4f(u.view,2*s.scale/w,-2*s.scale/h,2*(s.left+dx*s.scale)/w-1,1-2*(s.top+dy*s.scale)/h)
     gl.uniform4f(u.response,s.rump,s.chin,nudge.push,nudge.side)
     gl.uniform4f(u.body,s.breath,s.arch+.37*nudge.push,s.tilt+nudge.tilt,s.fluff)
     gl.uniform4f(u.limbs,s.earL,s.earR,s.pawL,s.pawR)
     gl.uniform4f(u.head,s.lean+nudge.x,s.raise+nudge.y,s.nose,s.alert)
     gl.uniform4f(u.eyes,s.lookX,s.lookY,protest?0:s.alert,s.glare||0)
     gl.uniform1f(u.night,s.night);gl.uniform1f(u.dilation,Math.max(s.zoom,s.watch*.9))
     gl.bindTexture(gl.TEXTURE_2D,tex)
     gl.bindBuffer(gl.ARRAY_BUFFER,vertex)
     gl.vertexAttribPointer(0,n,gl.FLOAT,false,0,0)
   }
   if(!litter){
     use(plume,curve,4,band)
     for(let i=0,d=0;i<=100;i++)for(let j=0;j<=12;j++){
       const a=i*8,t=j/12,r=s.ribbon
       ribbon[d++]=r[a]+(r[a+4]-r[a])*t
       ribbon[d++]=r[a+1]+(r[a+5]-r[a+1])*t
       ribbon[d++]=i/100;ribbon[d++]=t
     }
     gl.bufferData(gl.ARRAY_BUFFER,ribbon,gl.DYNAMIC_DRAW)
     use(train,curve,4,band,5,9)
     gl.uniform2f(train.u.tailLight,s.plume.lift,0)
     gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0)
   }
   if(!s.roll){
     use(foot,mesh,2,surface,5,10)
     gl.drawArrays(gl.TRIANGLE_STRIP,0,grid.length/2)
   }
   if(!litter){
     use(plume,curve,4,band)
     gl.drawElements(gl.TRIANGLES,40*72,gl.UNSIGNED_SHORT,0)
   }
   drawRoll(s,coat,mesh)
   if(!s.roll){
     use(skin,mesh,2,surface)
     gl.drawArrays(gl.TRIANGLE_STRIP,0,grid.length/2)
   }
   // Reduce only the guard-hair overlay on consistently slow hardware.
   slow=Math.max(0,Math.min(16,slow+(dt>.030?1:-.4)))
   if(slow>=12)throttled=true
   if(slow<=1)throttled=false
   const target=throttled?1:canvas.width*s.scale/w>.6?6:4
   density=Math.fround(density+Math.max(-dt*13,Math.min(dt*13,target-density)))
   if(!s.roll&&!protest&&guides.width>0){
     use(tufts,mesh,2,coat)
     gl.uniform4f(tufts.u.bounds,guides.x,guides.y,guides.width,density)
     gl.disableVertexAttribArray(0)
     gl.drawArrays(gl.TRIANGLES,0,guides.width*guides.height*6*Math.ceil(density))
     gl.enableVertexAttribArray(0)
   }
   if(!litter){
     const rise=s.plume.lift
     use(train,curve,4,band,9+14*rise,16+29*rise)
     gl.uniform2f(train.u.tailLight,rise,1)
     gl.drawElements(gl.TRIANGLES,60*72,gl.UNSIGNED_SHORT,40*72*2)
     use(plume,curve,4,band)
     gl.drawElements(gl.TRIANGLES,60*72,gl.UNSIGNED_SHORT,40*72*2)
   }
   if(s.visible&&s.reach>.008){
     use(fingers,mesh,2,arm)
     const {u}=fingers
     gl.uniform4f(u.palm,s.x+nudge.dx,s.y+nudge.dy+188*(1-s.reach),s.turn,s.wrist+nudge.wrist)
     gl.uniform4f(u.curl,s.curl,s.fingers,s.time,s.pressure)
     const level=Math.max(0,Math.log2(w/(canvas.width*s.scale*.78)))
     const extra=Math.max(.35,(h/s.scale-1080)/340)
     for(const cast of [1,0]){
       gl.uniform4f(u.light,cast,s.reach,extra,level)
       gl.drawArrays(gl.TRIANGLE_STRIP,0,grid.length/2)
     }
   }
 }
}

// Basic rendering for machines without WebGL 2.
function simple(canvas,cat,tail,hand){
 const c=canvas.getContext('2d')
 return s=>{
   const k=canvas.width/s.width
   c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height)
   c.setTransform(k*s.scale,0,0,k*s.scale,s.left*k,s.top*k)
   function drawTail(start,end){
     for(let i=start;i<end;i++){
       const p=s.path[i],q=s.path[i+1]
       c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(q.y-p.y,q.x-p.x))
       c.drawImage(tail,i*tail.width/100,0,tail.width/100,tail.height,0,-198,Math.hypot(q.y-p.y,q.x-p.x)+4,396)
       c.restore()
     }
   }
   if(!s.kittens)drawTail(0,40)
   c.drawImage(s.hiss&&s.catId===0&&s.warningArt?s.warningArt:s.cat||cat,s.lean*.4,s.raise*.4-s.breath*8,1536,1024+s.breath*8)
   if(!s.kittens)drawTail(40,100)
   if(s.visible){c.save();c.globalAlpha=s.reach;c.translate(s.x+s.nuzzle.dx,s.y+s.nuzzle.dy);c.rotate(s.turn+s.nuzzle.wrist);c.drawImage(s.hand||hand,-250,-66,500,1500);c.restore()}
 }
}
