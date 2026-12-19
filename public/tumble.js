// Body coordinates in the cat's 1536 x 1024 frame. z increases towards the
// viewer. Landmark sets are projections of the same joints at five angles.
// Nose and skull twist, ear tips, front and rear ankles, ribs, pelvis.
// The last two carry the height, vertical radius, depth and rotation of
// the corresponding cross-section of the spine.
const keys=[
 [435,683,0,1, 170,237,710,253,
  420,930,145,1.66,261,916,112,1.64, 1190,794,-100,2.62,1330,738,-122,2.45,
  541,391,408,0, 448,359,363,0],
 [454,680,-.776,.92, 17,584,387,212,
  665,863,205,1.91,511,866,141,1.98, 1183,830,78,2.52,1332,812,61,2.34,
  513,361,385,.38, 465,358,399,.24],
 [399,690,-1.61,.83, 26,777,58,468,
  548,774,259,2.26,697,780,147,1.84, 1152,766,164,2.51,1320,763,108,2.43,
  508,286,375,.77, 516,298,396,.62],
 [384,655,-2.32,.82, 356,959,21,830,
  656,425,315,.70,745,626,232,.15, 1200,447,294,-2.47,1182,752,192,3.16,
  523,338,373,1.39, 500,344,392,1.12],
 [285,611,-3.0,.84, 470,881,22,866,
  587,355,296,.62,608,490,303,-.15, 1245,302,234,-2.30,1282,597,292,3.77,
  528,326,381,1.82, 487,352,400,1.58]
].map(k=>new Float32Array(k))
const {sin,cos,min,max,hypot,exp}=Math
const unit=x=>max(0,min(1,x))
const ease=x=>unit(x)**2*(3-2*unit(x))
const bell=x=>exp(-x*x)
const cubes=new Float32Array(32)
const images=[null]
let loading,ready=false,requested=false
// A signed distance to each fur boundary lets the renderer choose a
// single solid silhouette even when a toe uncovers a patch of belly.
function outline(alpha){
  const w=384,h=256,n=w*h
  const d=new Float32Array(n),inside=i=>alpha[4*i+3]>=98
  d.fill(80)
  for(let i=w+1;i<n;i++){
    if(inside(i)!==inside(i-1)||inside(i)!==inside(i-w))d[i]=0
    else d[i]=min(d[i-1]+1,d[i-w]+1,d[i-w-1]+1.414,d[i-w+1]+1.414)
  }
  const map=new Uint8Array(n)
  for(let i=n-1;i>=0;i--){
    if(i<n-w-1)d[i]=min(d[i],d[i+1]+1,d[i+w]+1,d[i+w+1]+1.414,d[i+w-1]+1.414)
    map[i]=128+(inside(i)?1:-1)*min(127,2*d[i])
  }
  return map
}
export function baseOutline(mask){images[0]={alpha:mask}}
export function loadTurn(){
  if(loading)return
  loading=Promise.all(['lean','side','twist','belly'].map(async (key,i)=>{
    const img=new Image()
    img.fetchPriority='low';img.src='assets/marmalade-'+key+'.webp'
    await img.decode()
    const c=document.createElement('canvas')
    c.width=384;c.height=256
    const ctx=c.getContext('2d');ctx.drawImage(img,0,0,384,256)
    images[i+1]={img,alpha:ctx.getImageData(0,0,384,256).data}
  })).then(()=>ready=true).catch(()=>{loading=null;requested=false})
}
export function requestTurn(){
  requested=true;loadTurn()
}
export function turnHit(s,x,y){
  if(!s.roll)return null
  const ref=images[Math.round(s.roll)]
  if(!ref)return null
  return x>=0&&x<1536&&y>=0&&y<1024&&ref.alpha[4*(Math.floor(y/4)*384+Math.floor(x/4))+3]>75
}
export function resetTurn(s){
  requested=false
  s.roll=s.belly=s.kick=s.coax=s.hips=0
  s.tumble=null
}
function articulate(s,dt){
  const z=s.roll,i=min(3,Math.floor(z)),u=z-i
  const a=keys[i],b=keys[i+1],l=keys[max(0,i-1)],r=keys[min(4,i+2)]
  // Angular momentum leads with the neck, followed by the toes and pelvis.
  // Spline tangents preserve velocity as a joint passes each reference view.
  for(let j=0;j<cubes.length;j++){
    const phase=j<8?.34:j<16?.07:j<24?-.26:j<28?0:-.28
    const h=u+u*(1-u)*phase
    let p=l[j],q=a[j],v=b[j],w=r[j]
    if(j===19){if(p<0)p+=6.283;if(q<0)q+=6.283;if(v<0)v+=6.283;if(w<0)w+=6.283}
    cubes[j]=q+(v-q)*ease(h)+.5*h*(1-h)*((1-h)*(v-p)-h*(w-q))
  }
  const t=s.time,k=ease((z-2.9)/1.1),face=unit((645-s.x)/144)
  const flex=s.contact&&s.y>240&&s.y<790
  const rest=s.tumble
  // Damped thorax recoil on contact with the blanket. Tapping the belly
  // sends one kick through the hip. The other leg answers a beat later.
  const age=t-rest.landed
  const settle=sin(age*14)*exp(-age*4.8)*k
  const belly=flex&&s.x>682&&s.x<1160?unit(1-hypot((s.x-910)/268,(s.y-505)/373)):0
  if(belly>.16&&!rest.tickled&&k>.55&&t-rest.kicked>.74)rest.kicked=t
  rest.tickled=belly>.12
  const since=t-rest.kicked
  s.kick=k*bell((since-.15)/.093)
  s.belly+=(k*belly-s.belly)*(1-exp(-dt*16))
  cubes[0]+=k*11*sin(t*1.8)
  cubes[1]+=k*5*sin(t*2.6)+11*settle
  cubes[2]+=k*(.041*s.breath+(flex?face*.10:0))+.05*settle
  cubes[4]+=s.earL*26*k;cubes[5]-=s.earL*31*k
  cubes[6]+=s.earR*28*k;cubes[7]-=s.earR*23*k
  for(let j=0;j<2;j++){
    const f=8+j*4,h=16+j*4,phase=j*3.14
    const curl=(.28+.74*s.purr)*k*sin(t*4.7+phase)
    cubes[f]+=18*curl+24*s.belly
    cubes[f+1]+=(-8+17*j)*curl+12*settle
    cubes[f+2]+=14*curl
    cubes[f+3]+=.19*curl
    const kick=k*bell((since-.15-j*.115)/.093)
    cubes[h]-=kick*82
    cubes[h+1]+=kick*(j?42:-46)+settle*20
    cubes[h+2]+=kick*54
    cubes[h+3]+=kick*.21
  }
  cubes[24]+=12*settle+10*s.belly
  cubes[25]+=s.breath*9-15*s.belly
  cubes[28]+=6*settle
  cubes[29]+=s.breath*4
  s.hips=ease((z-.5)/3.5)
  const frame=s.tumble
  frame.i=i;frame.u=u;frame.q=cubes
}
export function turn(s,dt,reduced){
  if(s.catId!==0||reduced){if(s.tumble||requested)resetTurn(s);return}
  const t=s.time,curious=s.watch>.01||s.down&&s.tool==='feather'
  const stroked=s.contact&&(s.tool==='hand'||s.tool==='brush')
  const gentle=stroked&&s.x<765&&s.y>388&&s.y<835&&hypot(s.vx,s.vy)<990
  if(gentle||s.sniff>.02)loadTurn()
  if(!s.tumble){
    const safe=t-s.protestAt>3&&s.glare<.01&&!curious&&s.zoom<.01
    s.coax=unit((s.coax||0)+dt*(safe&&gentle&&(s.purr>.25||s.nuzzle?.push>.31)?.36:-.27))
    if(!ready||!s.turnReady||!safe||(!requested&&(t<(s.restUntil||0)||s.coax<.99&&s.nip<.68)))return
    s.tumble={start:t,landed:t+1.06,kicked:-10,until:t+5.7}
    s.coax=0;requested=false
  }
  const m=s.tumble,age=t-m.start
  if(stroked&&s.roll>3.9)m.until=min(m.start+13,max(m.until,t+2.9))
  if(!m.back&&(curious||t>=m.until||requested||s.sniff>.05)){
    m.back=t;m.from=s.roll;m.duration=curious?.42:.89
    requested=false
  }
  if(m.back){
    const progress=(t-m.back)/m.duration
    if(progress>=1){resetTurn(s);s.restUntil=t+9;return}
    s.roll=m.from*(1-ease(progress))
  }else{
    // Let the weight settle on the left shoulder before revealing the belly.
    s.roll=2*ease(age/.51)+2*ease((age-.56)/.5)
  }
  if(s.roll>0)articulate(s,dt)
}

export function turnShadow(pool,s){
  const q=cubes
  pool(805,669,842,293,0,.31)
  pool(775,775,718,114,0,.31)
  pool(349,810,344,86,.035,.29)
  pool(962,826,518,64,0,.23)
  for(let i=8;i<24;i+=4){
    const touch=ease((q[i+1]-642)/163)
    if(touch>0)pool(q[i],q[i+1]+47,115,45,0,.73*touch)
  }
}

// The three arrays are two registered views and one moving skeleton. The
// mesh follows the visible surface of the ribcage. Its front-facing depth
// determines how much material rolls over the shoulder at each point.
// Forelegs project in front of the chest, with a foreshortened foot and
// an independently rotating wrist. Source visibility changes by region.
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec2 root;
uniform vec4 view;
uniform vec4 a[8],b[8],q[8];
uniform vec4 pose;
out vec2 ua,ub,uv;
out vec4 weight;
out vec4 rib;
float bell(vec2 p){return exp(-dot(p,p));}
mat2 rot(float angle){float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c);}
float ell(vec2 p,vec2 scale){return length(p/scale);}
vec2 face(vec2 p,vec4 origin,vec4 ears){
  mat2 turn=rot(origin.z-q[0].z)*(origin.w/q[0].w);
  vec2 point=origin.xy+turn*(p-q[0].xy);
  // Ear tips hinge about their own bases. Keep the central features
  // completely rigid while the pinnae follow through.
  for(int i=0;i<2;i++){
    vec2 tip=i==0?q[1].xy:q[1].zw;
    vec2 key=i==0?ears.xy:ears.zw;
    float w=1.-smoothstep(54.,260.,length(p-tip));
    point+=w*(key-origin.xy-turn*(tip-q[0].xy));
  }
  return point;
}
vec2 body(vec2 p,vec4 key,float hip){
  vec4 spine=mix(q[6],q[7],hip);
  float y=(p.y-spine.x)/spine.y;
  float z=spine.z*sqrt(max(0.,1.-y*y));
  float angle=(spine.w-key.w)*.74*smoothstep(0.,.82,z/spine.z);
  vec2 arc=rot(-angle)*vec2(y,z/spine.z);
  float profile=1.-smoothstep(1370.,1520.,p.x);
  return vec2(p.x,mix(p.y,key.x+key.y*arc.x,profile));
}
vec2 limb(vec2 p,vec4 ankle,vec4 key){
  vec2 offset=p-ankle.xy;
  float perspective=(1670.-ankle.z)/(1670.-key.z);
  float angle=key.w-ankle.w;
  angle=atan(sin(angle),cos(angle));
  return key.xy+perspective*rot(angle*.56)*offset;
}
void main(){
  vec2 p=root*vec2(1.14,1.18)-vec2(105.,91.);
  float hip=smoothstep(831.,1302.,p.x);
  float k=pose.x;
  vec2 headSpace=rot(-q[0].z)*(p-q[0].xy)/q[0].w;
  float head=1.-smoothstep(.65,1.04,ell(headSpace+vec2(0,84),vec2(399,346)));
  head=max(head,1.-smoothstep(87.,211.,min(distance(p,q[1].xy),distance(p,q[1].zw))));
  vec2 A=body(p,mix(a[6],a[7],hip),hip);
  vec2 B=body(p,mix(b[6],b[7],hip),hip);
  // A pinna seen edge-on still occludes the old background ear.
  float fringe=min(min(distance(A,a[1].xy),distance(A,a[1].zw)),min(distance(B,b[1].xy),distance(B,b[1].zw)));
  rib=vec4(A,B)/vec4(1536,1024,1536,1024);
  float neck=smoothstep(0.,273.,p.y)*(1.-smoothstep(819.,1024.,p.y));
  head=max(head,(1.-smoothstep(92.,218.,fringe))*neck);
  head=max(head,(1.-smoothstep(q[0].x+37.,q[0].x+288.,p.x))*neck);
  A=mix(A,face(p,a[0],a[1]),head);B=mix(B,face(p,b[0],b[1]),head);
  float foreground=0.,hind=0.;
  float opening=smoothstep(1.18,1.55,-a[0].z)*(1.-smoothstep(1.85,2.,-a[0].z));
  for(int j=5;j>=2;j--){
    vec4 paw=q[j];
    vec2 d=rot(-paw.w)*(p-paw.xy);
    float radius=ell(vec2(d.x+28.,d.y),j<4?vec2(169,130):vec2(176,132));
    float w=(1.-smoothstep(.58,1.48,radius))*smoothstep(-65.,65.,paw.z);
    w*=1.-(1.-smoothstep(85.,174.,length(headSpace)))*head;
    if(j>=4)hind=max(hind,w);
    else foreground=max(foreground,w);
    // The heel lifts out of the coat. The surface under it remains
    // attached to the ribs instead of following the toes into the air.
    vec2 oa=limb(p,paw,a[j]),ob=limb(p,paw,b[j]);
    float rise=smoothstep(30.,156.,a[j].y-paw.y);
    A=mix(A,oa,w*(1.-smoothstep(797.,877.,oa.y)*rise));
    B=mix(B,ob,w*(1.-smoothstep(825.,960.,ob.y)*smoothstep(110.,250.,length(paw.xy-b[j].xy))));
  }
  float visibility=mix(k,k-.28*k*(1.-k),hip);
  visibility=mix(visibility,k+.34*k*(1.-k),head);
  visibility=mix(visibility,k+.07*k*(1.-k),foreground);
  // Once a paw lifts, the reverse view provides the patch of fur
  // it formerly covered. Keep the floorward edge of the chest intact.
  float uncover=opening*smoothstep(525.,791.,p.y)*smoothstep(338.,533.,p.x);
  uncover*=1.-smoothstep(.25,.90,max(hind,foreground));
  visibility=mix(visibility,smoothstep(.01,.33,k),uncover);
  weight=vec4(visibility,head,foreground,hind);
  ua=A/vec2(1536,1024);ub=B/vec2(1536,1024);uv=p/vec2(1536,1024);
  // The last part of a nuzzle subsides as the shoulder takes her weight.
  p+=pose.y*head*pose.zw;
  gl_Position=vec4(p*view.xy+view.zw,0.,1.);
}`
const fs=`#version 300 es
precision highp float;
uniform sampler2D first,second,wake,boundA,boundB;
in vec2 ua,ub,uv;
in vec4 weight;
in vec4 rib;
out vec4 color;
vec4 sampleLayer(sampler2D image,vec2 src,vec2 offset){
  vec4 c=texture(image,src,-.38);
  if(c.a>.75&&dot(offset,offset)>.000001){
    vec4 tip=textureLod(image,src-offset,.08);
    c.rgb=mix(c.rgb,tip.rgb,tip.a*.83);
  }
  return c;
}
void main(){
  vec4 wakeup=texture(wake,uv);
  vec2 comb=(wakeup.rg*255.-128.)/127.;
  float tuft=(1.-.87*weight.y)*(1.-.63*max(weight.z,weight.w));
  vec2 sweep=(comb-vec2(0.,.76*wakeup.a))*vec2(.019,.026)*tuft;
  vec4 c=sampleLayer(first,ua,sweep);
  vec4 d=sampleLayer(second,ub,sweep);
  float t=weight.x;
  // The coat behind the skull is lit by the window. When the crown
  // leaves the shoulder, sample that surface from the exposed view.
  float shoulder=(1.-smoothstep(.20,.345,uv.y))*smoothstep(.27,.43,uv.x);
  if(shoulder>.001){
    vec4 ca=texture(first,rib.xy,-.3);
    vec4 cb=texture(second,rib.zw,-.3);
    c=mix(c,ca,shoulder);
    d=mix(d,cb,shoulder);
  }
  float coverage=mix(c.a,d.a,t);
  if(coverage<.002)discard;
  // Prefer the closest view for detail and reject samples falling beyond
  // the silhouette. Only combine samples projected onto the same surface.
  float selectView=smoothstep(.32,.68,t);
  float da=texture(boundA,ua).r-.502;
  float db=texture(boundB,ub).r-.502;
  if(shoulder>.001){
    da=mix(da,texture(boundA,rib.xy).r-.502,shoulder);
    db=mix(db,texture(boundB,rib.zw).r-.502,shoulder);
  }
  float dist=mix(da,db,t);
  float edge=smoothstep(-.012,.012,dist);
  float alpha=mix(coverage,edge,smoothstep(0.,.22,min(t,1.-t)));
  if(alpha<.003)discard;
  float mixWeight=selectView*d.a/max(.0001,mix(c.a,d.a,selectView));
  vec3 coat=mix(c.rgb,d.rgb,mixWeight);
  if(shoulder>.1&&abs(c.a-d.a)>.36){
    coat=mix(coat,mix(c.rgb,d.rgb,step(c.a,d.a)),shoulder);
  }
  if(c.a<.04)coat=d.rgb;
  if(d.a<.04)coat=c.rgb;
  coat*=1.+tuft*(.1*comb.x-.055*comb.y-.08*wakeup.a);
  color=vec4(coat,alpha);
}`

export function spineRenderer(gl,program,texture,gridSize){
  let shader,warmup=0
  const prepared=[],bound=[]
  function distanceTexture(j,unit){
    gl.activeTexture(unit)
    if(bound[j]){gl.bindTexture(gl.TEXTURE_2D,bound[j]);return}
    bound[j]=texture()
    const data=outline(images[j].alpha)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,384,256,0,gl.RED,gl.UNSIGNED_BYTE,data)
  }
  return function draw(s,base,mesh){
    if(!s.roll&&(!ready||s.catId!==0||s.turnReady))return
    if(!shader){
      shader=program(vs,fs)
      for(const name of ['a[0]','b[0]','q[0]','pose','second','boundA','boundB'])shader.u[name]=gl.getUniformLocation(shader.p,name)
      gl.uniform1i(shader.u.second,4)
      gl.uniform1i(shader.u.boundA,5);gl.uniform1i(shader.u.boundB,6)
    }
    // Decode and upload one layer per frame while she is still resting.
    // Draw the first strip outside the viewport to prime the GPU pipeline
    // before starting the clock on the actual turn.
    const priming=!s.roll
    const {i,u,q}=priming?{i:warmup,u:0,q:keys[warmup]}:s.tumble
    const bind=(unit,j)=>{
      gl.activeTexture(unit)
      if(!j)gl.bindTexture(gl.TEXTURE_2D,base)
      else if(prepared[j])gl.bindTexture(gl.TEXTURE_2D,prepared[j])
      else prepared[j]=texture(images[j].img)
    }
    distanceTexture(i,gl.TEXTURE5);distanceTexture(i+1,gl.TEXTURE6)
    bind(gl.TEXTURE4,i+1);bind(gl.TEXTURE0,i)
    gl.useProgram(shader.p)
    const uniforms=shader.u
    gl.uniform4fv(uniforms['a[0]'],keys[i]);gl.uniform4fv(uniforms['b[0]'],keys[i+1]);gl.uniform4fv(uniforms['q[0]'],q)
    gl.uniform4f(uniforms.pose,u,1-ease(s.roll),s.lean,s.raise)
    gl.uniform4f(uniforms.view,2*s.scale/s.width,-2*s.scale/s.height,2*s.left/s.width-1,1-2*s.top/s.height)
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
    if(priming){
      gl.uniform4f(uniforms.view,0,0,-2,-2)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      if(++warmup===4)s.turnReady=true
    }else gl.drawArrays(gl.TRIANGLE_STRIP,0,gridSize)
  }
}
