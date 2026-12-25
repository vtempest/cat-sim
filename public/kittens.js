// One continuous coat preserves the whiskers where the three kittens touch.
const noses=[[430,634],[773,630],[1175,666]]
const paws=[[286,902],[476,894],[697,909],[873,911],[1094,899],[1271,907]]
const ears=[[117,395],[471,302],[572,316],[960,318],[1064,334],[1426,420]]
const {sin,cos,hypot,abs,min,max,exp}=Math
const unit=v=>max(0,min(1,v))
const bell=(x,y)=>exp(-x*x-y*y)
export function kittenAt(x,y){
  const lower=unit((y-715)/112)
  return x<535+23*lower+11*sin((y-370)*.013)?0:x<1016-13*lower?1:2
}
export function kittenNose(x,y){
  return min(...noses.map(([nx,ny])=>hypot(nx-x,ny-y)))
}
export function kittenShadow(pool,s){
  pool(773,767,870,206,0,.35)
  pool(773,850,730,85,0,.46)
  paws.forEach(([x,y],i)=>{
    const reach=s.kittenMotion?.[16*(i>>1)+6+(i%2)]||0
    const [,,dx,dy]=s.stalk
    const swing=(dx<0&&i===0)||(dx>0&&i===5)
    pool(x+(swing?dx:0),y+28*reach+(swing?dy:0),125,38,0,.65)
  })
}
export function kittenFur(x,y){
  const i=kittenAt(x,y),[nx,ny]=noses[i]
  const dx=x-nx-[ -26,0,22 ][i],dy=y-ny+80
  const mask=unit((hypot(dx/177,dy/124)-.99)*2.35)
  const ear=ears[2*i+(dx>0?1:0)]
  const tufts=unit((hypot((x-ear[0])/106,(y-ear[1])/132)-.58)*2)
  return {angle:Math.atan2(dy+83,dx),length:min(mask,.12+.88*tufts,1-.86*unit((y-728)/94))}
}
const motion=matchMedia('(prefers-reduced-motion: reduce)')
export function kittenFrame(s,dt){
  const k=motion.matches?0:1,t=s.time,tap=s.kittenTap,watch=s.watch||0
  const data=s.kittenMotion??=new Float32Array(48)
  const chosen=kittenAt(s.x,s.y)
  const toy=s.down&&s.tool==='feather',sprig=s.down&&s.tool==='nip'
  const tx=watch?s.mouseX:s.x,ty=watch?s.mouseY:s.y
  if(sprig&&kittenNose(s.x,s.y)<292)s.nipKitten=chosen
  else if(tap?.tool==='nip'&&t-tap.time<.09&&kittenNose(tap.x,tap.y)<292)s.nipKitten=kittenAt(tap.x,tap.y)
  for(let i=0;i<3;i++){
    const a=16*i,[nx,ny]=noses[i]
    const dx=s.x-nx,dy=s.y-ny,phase=t*(2.48+.2*i)+2.2*i
    const touch=chosen===i&&s.contact?1:0
    const head=touch*unit((225-dy)/80)*unit((445+dy)/130)
    const scratching=head*bell(dx/140,(dy-73)/57)
    const cheek=head*unit(abs(dx)/150)*bell(0,dy/102)
    const time=tap&&kittenAt(tap.x,tap.y)===i?t-tap.time:100
    const boop=time<1.86&&tap.tool==='hand'&&hypot(tap.x-nx,tap.y-ny)<76
    const sniff=+(s.nipKitten===i)*(s.sniff||0)
    const zoom=+(s.nipKitten===i)*(s.zoom||0)
    const nip=+(s.nipKitten===i)*(s.nip||0)
    const follow=max(watch,toy ? 1 : sprig&&chosen===i ? .85 : 0)
    const gazeX=Math.tanh((tx-nx)/320),gazeY=Math.tanh((ty-ny+85)/255)
    const curiosity=boop?unit((time-.1)*7)*unit((1.86-time)*2):0
    const alert=max(follow,curiosity,zoom,sniff*.78)
    const pull=follow*13+sniff*11
    const rub=sin(phase*2.6)*scratching
    const breathe=sin(phase+.18*cos(phase))
    const settle=time<.45?sin(time*7)*exp(-time*3):0
    const side=dx<0?-1:1
    const reach=touch*unit((dy-100)/70)
    function ease(j,v,rate){
      data[a+j]+=(v-data[a+j])*(1-exp(-rate*dt))
    }
    // Neck, torso. The chin rises as pressure shifts onto the forelegs.
    const stalk=s.stalk[1],turn=gazeX*watch
    const eager=i===0?s.stalk[2]<0:i===2&&s.stalk[2]>0
    const attention=eager?stalk:stalk*.63
    ease(0,k*((23+9*s.peek)*turn+14*head*Math.tanh(dx/172)+rub*5+gazeX*pull+16*zoom*sin(phase*3)),8)
    ease(1,k*(31*attention-20*watch-18*s.peek+head*4+settle*15-28*scratching-10*cheek-alert*19+gazeY*pull-7*nip+9*zoom*sin(phase*4)),10)
    ease(2,k*(.06*turn+.047*side*cheek+.012*rub+.037*follow*gazeX+.058*zoom*sin(phase*2.5)),7)
    ease(3,k*(-3*attention+breathe+touch*1.9*unit((-dy-225)/110)),10)
    for(let j=0;j<2;j++){
      const [ex,ey]=ears[2*i+j],dist=hypot(s.x-ex,s.y-ey)
      const flick=(t+1.94*i+5.97*j)%(8.3+.7*i)
      const kick=flick<.38?sin(flick*13)*exp(-flick*5):0
      ease(4+j,k*(kick+.75*touch*unit((173-dist)/97)-.27*alert-.62*watch+zoom*.32*sin(phase*4+j)),21)
      const beat=.5+.5*sin(phase*2.2+j*Math.PI)
      const knead=(.68*head+.92*nip+.46*zoom)*beat*beat
      const same=j===+(dx>0)
      const bat=same&&chosen===i&&toy?unit(1-hypot(dx,dy-180)/310):0
      ease(6+j,k*min(1.35,knead+bat*1.26+(same?reach*.79:0)),11)
    }
    ease(8,follow*gazeX,15-i*2)
    ease(9,follow*gazeY,16-i*2)
    const blink=(t+2.12*i)%(4.78+i*.73)
    const closed=k*(1-watch)*unit((.17-abs(blink-3.24))/.12)
    ease(10,alert*(1-closed),closed?47:10+i)
    ease(11,max(zoom,watch),8)
    ease(12,k*(sniff*5*sin(phase*8)+(boop?11*settle:0)+scratching*2),21)
  }
  return data
}
const shared=`
uniform vec4 litter[12];
`
export const kittenRig=shared+`
vec2 kittenPose(vec2 p,vec3 comb){
  vec2 q=p;
  float left=1.-smoothstep(480.,610.,p.x);
  float right=smoothstep(939.,1070.,p.x);
  float weight[3]=float[3](left,1.-left-right,right);
  const vec2 nose[3]=vec2[3](vec2(430,634),vec2(773,630),vec2(1175,666));
  const vec2 paw[6]=vec2[6](vec2(286,848),vec2(476,838),vec2(697,847),vec2(873,847),vec2(1094,843),vec2(1271,849));
  const vec2 ear[6]=vec2[6](vec2(117,395),vec2(471,302),vec2(572,316),vec2(960,318),vec2(1064,334),vec2(1426,420));
  float protect=0.;
  for(int i=0;i<3;i++){
    if(weight[i]<=0.)continue;
    vec4 neck=litter[4*i],limb=litter[4*i+1];
    vec2 d=p-nose[i];
    float mask=weight[i]*(1.-smoothstep(655.,833.,p.y));
    float face=mask*smoothstep(102.,383.,p.y);
    protect+=face;
    q+=face*(neck.xy+neck.z*vec2(-d.y-88.,d.x));
    q.y-=mask*neck.w*(9.-7.*smoothstep(245.,594.,p.y));
    q.y+=litter[4*i+3].x*bell(d/vec2(62,51));
    for(int j=0;j<2;j++){
      float flip=j==0?-1.:1.;
      float pinna=bell((p-ear[i*2+j])/vec2(99,107));
      q+=weight[i]*limb[j]*vec2(25.*flip,33.)*pinna;
      float toe=bell((p-paw[i*2+j])/vec2(106,84));
      q+=weight[i]*limb[j+2]*vec2(7.*flip,29.)*toe;
    }
  }
  q+=vec2(comb.xy*7.+vec2(0,7)*comb.z)*(1.-.92*protect);
  q.y+=(p.y-565.)*body.w*.061*(1.-smoothstep(370.,791.,p.y));
  return project(stalkPose(p,q,true));
}
`
// Six individual eyelid arcs, in the original unposed coordinates. Iris and
// reflections stay continuous behind each pair of lids during partial blinks.
export const kittenEyes=shared+`
vec3 kittenPeek(vec2 p,vec3 c){
  if(p.y<430.||p.y>672.)return c;
  int i=p.x<576.?0:(p.x<987.?1:2);
  vec4 state=litter[i*4+2];
  float h=state.z;
  if(h<=.01)return c;
  int j=i*2+(p.x<(i==0?397.:(i==1?778.:1200.))?0:1);
  const vec4 arc[6]=vec4[6](vec4(307,564,.10,0),vec4(481,533,-.53,-2),
    vec4(677,537,.31,-9),vec4(867,541,-.20,-2),vec4(1102,559,.43,3),vec4(1281,590,-.08,7));
  vec4 a=arc[j];
  vec2 d=p-a.xy;
  float r=length(d/vec2(82,72));
  if(r>1.)return c;
  float lash=a.w+a.z*d.x+.002*d.x*d.x;
  float along=d.x-(j==1?13.:0.)*(1.-h);
  float span=pow(max(0.,1.-along*along/2340.),.76);
  float gap=h*span;
  float rise=gap*(41.+lash);
  float drop=gap*(37.-lash);
  float v=d.y-lash;
  float opening=min(v+rise,drop-v);
  vec2 lid=p;
  lid.y+=mix(rise,-drop,smoothstep(-1.,1.,v))*(1.-smoothstep(22.,66.,abs(v)));
  vec3 skin=textureLod(coat,lid/vec2(1536,1024),.15).rgb;
  vec2 iris=d-state.xy*vec2(9.,7.)*(1.-smoothstep(18.,40.,length(d)));
  iris-=iris*(.4*state.w+.14*night)*(1.-smoothstep(9.,36.,length(iris)));
  vec3 eye=textureLod(gaze,(a.xy+iris-vec2(192,410))/vec2(1200,270),.18).rgb;
  vec3 aperture=mix(skin,eye,smoothstep(-1.3,1.3,opening));
  aperture*=1.-.45*exp(-abs(opening)*.46)*span;
  vec3 composite=mix(aperture,eye,smoothstep(.52,.94,h));
  return mix(c,composite,smoothstep(.01,.09,h)*(1.-smoothstep(.70,1.,r)));
}
`
