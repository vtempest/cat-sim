// A little field mouse. The two coats are built once at close-up density.
const {PI,sin,cos}=Math
let trunk,face
function oval(c,x,y,w,h,color,a=0){
  c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fillStyle=color;c.fill()
}
function line(c,ink,width,x,y,...points){
  c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(x,y)
  if(points.length===4)c.quadraticCurveTo(...points)
  else c.bezierCurveTo(...points)
  c.stroke()
}
function shade(c,x,y,r,...colors){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function pelt(head){
  const b=document.createElement('canvas')
  b.width=320;b.height=240
  const c=b.getContext('2d')
  c.scale(4,4);c.translate(40,30)
  let seed=7331
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const rx=head?19:30,ry=head?14:19
  c.beginPath()
  if(head){
    c.moveTo(-17,-3);c.bezierCurveTo(-14,-22,14,-14,21,1)
    c.bezierCurveTo(9,16,-16,21,-17,-3)
  }else c.ellipse(0,0,rx,ry,0,0,PI*2)
  c.fillStyle=shade(c,-7,-12,head?30:36,'#c7af93','#97836d','#665245','#44352d');c.fill()
  c.save();c.clip()
  c.globalAlpha=.43
  const hair=['#f9e7ce91','#4c372b9c','#271e1b62','#d5b899a3','#775e4d92','#ffeed379']
  for(let i=0;i<(head?2300:5400);i++){
    const x=(random()*2-1)*rx*1.18,y=(random()*2-1)*ry
    const a=PI-.78*y/ry+.44*(random()-.5)+sin(x*.4+y*.28)*.12
    const d=(head?1.1:1.7)+random()*3.7
    const buff=y>ry*(.51+.32*random())||head&&x>9+random()*9
    line(c,buff?'#f5debd73':hair[Math.floor(random()*hair.length)],.15+random()*.37,x,y,x+d*.53*cos(a),y+d*.36*sin(a),x+d*cos(a),y+d*sin(a))
  }
  c.globalAlpha=1
  c.fillStyle=shade(c,-6,-9,head?25:33,'#ffda9c15','#52372309','#20110088')
  c.fillRect(-36,-22,72,44)
  c.restore()
  if(!head)for(let i=0;i<460;i++){
    const a=random()*PI*2,x=cos(a)*rx,y=sin(a)*ry,d=2+random()*3
    line(c,y<0?'#f7e0b28c':'#7f655344',.21,x*.97,y*.97,x-1,y,x-d*.67,y+sin(a)*random()*1.5)
  }
  return b
}
function ear(c,x,y,r,a){
  c.save();c.translate(x,y);c.rotate(a)
  oval(c,0,0,r*.91,r,'#533a2e')
  oval(c,0,-.3,r*.84,r*.94,shade(c,-3,-5,14,'#fee1cb','#d39d87','#805348','#453126'))
  oval(c,.9,.8,r*.65,r*.74,shade(c,3,6,12,'#573332','#a56159','#efb7a0'))
  line(c,'#ffdbba99',.85,-r*.56,.7,-r*.75,-r*.6,-1,-r*.74)
  line(c,'#ffdbbaa0',.8,-3,6,-3,2,3,1)
  c.restore()
}
function foot(c,x,y,reach,side){
  line(c,'#977360',5,x,y-side*7,x+reach*.3,y-side*3,x+reach*.6,y)
  c.save();c.translate(x,y);c.rotate(side*.41-reach*.045)
  oval(c,reach*.48,0,6,2.6,'#85634f')
  c.translate(reach+3,0)
  oval(c,0,0,5.1,2.5,'#b67564')
  for(let j=-1;j<=1;j++)oval(c,3.5,j*1.55,3.6,.88,'#eaaf97',j*.23)
  oval(c,0,-.6,3.65,1.55,'#efb49b')
  c.restore()
}
export function drawMouse(c,phase,run,sniff,t,night){
  trunk??=pelt(false);face??=pelt(true)
  c.save();c.lineCap='round';c.globalAlpha*=1-.1*night
  const gait=sin(phase)*run,bend=sin(phase*2)*run,wag=sin(t*3.8+phase*.28)
  const breath=.4*sin(t*5),twitch=sniff*sin(t*23)
  c.save();c.translate(-4,6);c.scale(1,.52)
  oval(c,0,0,61,61,shade(c,0,0,61,'#2f170db0','#371d0d86','#3c210800'))
  c.restore()
  for(const [ink,w,dy] of [['#42251d35',4,3],['#895b50',3,0],['#e4a792',2,-.65],['#f8d3ad',.62,-1.35]]){
    line(c,ink,w,-36,dy,-63,-1+dy+gait*5,-72,dy+24+wag*15,-102,dy+12*wag)
    line(c,ink,w*.5,-102,dy+12*wag,-111,dy+11*wag-7,-121,dy+wag*7)
  }
  for(const side of [-1,1]){
    foot(c,-24,side*16+gait*2+1,side*gait*10-2,side)
    foot(c,9,side*(13-gait*1.7)+1,-side*gait*8+3,side)
  }
  c.save();c.translate(-11,gait*1.2);c.rotate(-gait*.067)
  c.scale(1+.065*bend,1-.04*bend+breath*.04)
  c.drawImage(trunk,-40,-30,80,60);c.restore()
  c.translate(22+twitch*.8,1-gait*1.5+sniff*sin(t*7))
  c.rotate(.043+gait*.08+sniff*sin(t*8)*.11)
  ear(c,-6,-11,9,.27+twitch*.12)
  c.drawImage(face,-40,-30,80,60)
  ear(c,-8,7,10,-.29+gait*.09-twitch*.08)
  for(const side of [-1,1]){
    const x=side<0?8:9,y=side<0?-8:6,r=side<0?2.6:3.55
    oval(c,x,y,r+1,r+.75,'#704f3c')
    oval(c,x,y,r,r,shade(c,x-1,y-1,4,'#4b3e32','#130f0d','#100807'))
    oval(c,x-r*.29,y-r*.37,r*.31,r*.26,'#fffbe6')
    oval(c,x+r*.45,y+r*.34,.55,.5,'#bba48a')
    for(let j=0;j<4;j++){
      const a=side*(10+4*j)+twitch*2
      line(c,j%2?'#fff5ddc7':'#58402c91',.54,15,side*(2+j*.55),24,a*.76,31-j*4,a)
    }
  }
  oval(c,20.6,1+twitch*.8,2.63,2.9,'#834f46')
  oval(c,21,.5+twitch*.8,2.13,2.32,'#de8d85')
  oval(c,20.6,-.36+twitch*.8,1,.69,'#ffcfbd')
  c.restore()
}
