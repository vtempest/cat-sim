// Include after the tail's "coat" sampler. Keep the source texture's fine
// flyaways and the bend lighting, but remove the ginger bands on solid coats.
export const tailColor = `
vec3 tintTail(vec3 rgb, vec2 uv, float coatId) {
  if (coatId < .5) return rgb;
  vec3 weights = vec3(.48, .39, .13);
  vec3 sampleRGB = textureLod(coat, uv, 1.17).rgb;
  vec3 localRGB = textureLod(coat, uv, 4.6).rgb;
  float strand = dot(sampleRGB - localRGB, weights);
  float light = dot(rgb, weights) - .30 * smoothstep(.78, .98, uv.x);
  float gloss = .125 * light + .30 * light * light + .48 * strand;
  vec3 ink = vec3(.017, .013, .012) + gloss * vec3(.95, .92, 1.);
  ink += vec3(.16, .088, .035) * smoothstep(.49, .84, light + strand);
  ink = max(ink, vec3(.009));
  if (coatId < 1.5) return ink;
  if (coatId < 2.5) {
    vec3 seal = vec3(.059, .027, .019) + gloss * vec3(1.51, 1.02, .79);
    return max(seal, vec3(.012)) * mix(1.33, .85, smoothstep(.18, .8, uv.x));
  }

  // Boundaries follow the hairs as the whole ribbon swishes and coils.
  float v = uv.y;
  float u = uv.x + .027 * sin(13. * v) + .012 * sin(24. * v + uv.x * 17.) + strand * .24;
  float calicoSpot = smoothstep(.27, .33, u) * (1. - smoothstep(.55, .62, u));
  vec3 calico = mix(ink, rgb, calicoSpot);
  vec3 cream = vec3(1., .955, .91) * (.43 + .51 * dot(rgb, weights) + .42 * strand);
  if(coatId<3.5)return mix(calico,cream,smoothstep(.826,.872,u));
  float grain=dot(rgb,weights);
  vec3 silver=vec3(1.,.992,1.02)*(.09+.83*grain+.35*strand);
  float ring=smoothstep(-.52,.94,cos((u-.16*strand)*39.+.48*sin(5.*v)+strand*2.1));
  float tuft=1.-smoothstep(.86,.93,u);
  vec3 white=vec3(1.,.967,.938)*(.53+.49*grain+.45*strand);
  if(coatId<4.5)return mix(ink,silver,tuft*(1.-.74*ring));
  if(coatId<5.5)return white;
  if(coatId<6.5)return mix(white,vec3(1.,.76,.49)*(.32+grain),.66);
  if(coatId<7.5){
    // Copper guard hairs lie in loose streaks along the tail. Let the
    // strand contrast break up their edges as the ribbon flexes.
    float mottling=.36*sin(69.*u+31.*v)+.32*sin(107.*uv.x-69.*v)+.22*sin(171.*u+105.*v);
    float copper=smoothstep(-.35,1.05,mottling+2.76*strand);
    vec3 cinnamon=vec3(1.,.48,.14)*(.27+.85*light+1.48*strand);
    return mix(ink*1.10,cinnamon,(.04+.93*copper)*(.50+.5*tuft));
  }
  if(coatId<8.5)return ink*.82;
  if(coatId<9.5)return vec3(.94,.956,1.01)*(.158+.4*grain+.57*strand);
  if(coatId<10.5)return mix(ink,rgb*vec3(1.,.97,.94),tuft*(1.-.91*ring));
  return mix(ink,white,smoothstep(.84,.92,u));

}
`

// Seven guides from pelvis to tuft. Height is the distance above the blanket.
// Lifting passes through a long sweep across the flank before the tip curls.
const rest=[1230,510,0, 1462,505,0, 1629,635,0, 1580,836,0, 1375,917,0, 1149,914,0, 928,888,0]
const cuddle=[1230,510,0, 1454,543,0, 1582,725,0, 1456,897,0, 1228,940,0, 987,929,0, 756,866,22]
const sweep=[1230,447,0, 1458,452,34, 1610,574,82, 1460,719,154, 1220,692,214, 1024,565,267, 822,606,303]
const high=[1230,387,0, 1465,403,53, 1638,290,209, 1637,66,371, 1460,-68,537, 1264,-12,592, 1224,195,480]
const hunt=[1230,501,0, 1465,515,0, 1648,628,0, 1635,837,0, 1434,938,4, 1211,884,60, 1089,705,159]
const {sin,cos,exp,hypot,min,max}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>min(1,max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const spline=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))

export function wag(s,dt,reduced,grip,tailTime){
  if(s.kittens)return
  const t=s.time,k=reduced?0:1
  const newCat=!s.plume||s.plume.cat!==s.catId
  const m=newCat?s.plume={cat:s.catId,g:new Float32Array(rest),v:new Float32Array(21),
    arc:new Float32Array(101),want:new Float32Array(21),lift:0,cozy:0,hunt:0}:s.plume
  const {g,v,want,arc}=m
  const phase=t*(.9+s.catId%4*.07)+s.catId*1.81
  const idle=smooth((sin(phase*.51)-.48)/.52)
  const held=s.down&&grip>0
  const play=k*s.watch
  const pounce=clamp(s.stalk[3]/95)
  const pleasure=clamp(s.chin+s.trust*.8+s.purr*.38)
  // Hold the salute briefly if fingers skim the edge of the raised haunch.
  if(!held&&s.rump>.44&&s.contact&&s.x>985&&s.y<690)m.until=t+.55
  const lift=k*(1-s.hips)*(1-play)*max(t<m.until?1:0,s.rump*.8,s.zoom*.91)
  const relax=1-exp(-dt*4.1)
  if(!held||reduced)m.lift+=max(-dt*.91,min(dt*1.22,(lift-m.lift)*dt*4.6))
  m.cozy+=relax*(k*max(idle,pleasure,s.hips)-m.cozy)
  m.hunt+=relax*(play-m.hunt)
  // In a shallow landscape viewport sweep sideways rather than folding the
  // hook against the toolbar. Leave the controls and the ears uncovered.
  const minY=(max(72,s.height*.09)-s.top)/s.scale+99
  const up=smooth(m.lift*2),hook=smooth(m.lift*2-1)*(1-smooth((minY-65)/205))
  const since=t-tailTime
  const ring=since>0?sin(10*since)*exp(-2.6*since):0
  const scowl=clamp(s.glare+s.patience)
  const maxX=(s.width-s.left-3)/s.scale-105
  const maxY=(s.floor-s.top-7)/s.scale-104
  const steps=Math.ceil(dt*120),h=dt/steps
  for(let i=0;i<7;i++){
    const j=i*3,u=i/6,tip=u**3
    const trail=t-.34*u
    const curl=sin(phase*1.67-u*3)*.59+.41*sin(phase*2.93-u*5)
    const twitch=k*tip*(ring*143+scowl*95*sin(10*trail)+
      m.hunt*(sin(15*trail)*29+sin(6*trail)*37+124*pounce)+(1-m.hunt)*curl*(58-23*m.cozy))
    for(let a=j;a<j+3;a++){
      const low=mix(mix(rest[a],cuddle[a],m.cozy),hunt[a],m.hunt)
      want[a]=mix(mix(low,sweep[a],up),high[a],hook)
    }
    want[j]+=k*tip*(42*sin(phase*1.36-u*2.5)+38*hook*sin(trail*3.7))+twitch*(hook*.88+.23)
    want[j+1]+=twitch*(1-.46*hook)+k*tip*22*sin(phase*2.7-3*u)
    want[j]+=s.hips*26*(1-u)
    want[j+1]+=s.hips*24*(1-u)
    // The base follows the actual pelvis. Leave the curl room above the controls.
    want[j]=min(want[j],maxX-10*tip)
    want[j+1]=min(maxY,want[j+1]+hook*max(0,minY+68)*smooth(u*2))
    const w=23-10*u
    for(let a=j;a<j+3;a++){
      if(newCat||reduced){g[a]=reduced?rest[a]:want[a];v[a]=0;continue}
      for(let r=0;r<steps;r++){
        v[a]+=((want[a]-g[a])*w*w-v[a]*w*1.55)*h
        g[a]+=v[a]*h
      }
    }
  }
  // Redistribute the same coat along arc length instead of stretching the
  // stripes each time a control point moves. Follow the finger with resistance.
  const pos=s.path[held?grip:100]
  const f=1-exp(-dt*(held?14:8))
  const dx=held?s.x-pos.rx:0,dy=held?s.y-pos.ry:0
  const drag=min(1,252/(hypot(dx,dy)||1))
  s.tx+=((dx*drag||0)-s.tx)*f
  s.ty+=((dy*drag||0)-s.ty)*f
  for(let i=0;i<=100;i++){
    const u=i*.06,j=min(5,Math.floor(u))*3,a=max(0,j-3),b=min(18,j+6),p=s.path[i]
    const r=u-j/3
    p.cx=spline(g[a],g[j],g[j+3],g[b],r)
    p.cy=spline(g[a+1],g[j+1],g[j+4],g[b+1],r)
    p.cz=spline(g[a+2],g[j+2],g[j+5],g[b+2],r)
    if(i){
      const q=s.path[i-1]
      arc[i]=arc[i-1]+hypot(p.cx-q.cx,p.cy-q.cy,.63*(p.cz-q.cz))
    }
  }
  for(let i=0,j=1;i<=100;i++){
    const d=i*.01*arc[100]
    while(j<100&&arc[j]<d)j++
    const p=s.path[i],a=s.path[j-1],b=s.path[j],u=(d-arc[j-1])/max(.01,arc[j]-arc[j-1])
    const weight=smooth(i/(held?max(60,grip):94))
    p.rx=mix(a.cx,b.cx,u);p.ry=mix(a.cy,b.cy,u)
    p.x=p.rx+s.tx*weight;p.y=p.ry+s.ty*weight
    p.z=max(0,mix(a.cz,b.cz,u)-min(0,s.ty)*weight)
  }
  for(let i=0;i<=100;i++){
    const p=s.path[i],a=s.path[max(0,i-1)],b=s.path[min(100,i+1)]
    const r=(200+s.fluff*28)*(1-.09*clamp(p.z/460))/max(1,hypot(b.y-a.y,b.x-a.x))
    const nx=(a.y-b.y)*r,ny=(b.x-a.x)*r
    const j=i*8,d=s.ribbon
    d[j]=p.x-nx;d[j+1]=p.y-ny;d[j+4]=p.x+nx;d[j+5]=p.y+ny
  }
}
