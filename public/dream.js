// Dust in the sunbeam, loose down lifted by a brush, and the fleeting
// shoal that swims out of a long purr. All coordinates are local.
const {sin,cos,PI,exp,hypot}=Math
const dust=Array.from({length:65},(_,i)=>({
  x:Math.random(),y:Math.random(),r:Math.random(),z:Math.random()*7
}))
const down=[]
let swimming=0,wasAsleep=false
const clamp=n=>Math.max(0,Math.min(1,n))

function mote(c,x,y,size,opacity){
  c.globalAlpha=opacity
  c.beginPath()
  c.arc(x,y,size,0,2*PI)
  c.fill()
}
function goldfish(c,t,n){
  // Flexible fins lag the travelling wave of the spine.
  const drift=sin(t*4.8+n)*7,fan=sin(t*4.8+n-.9)*15
  const paint=c.createLinearGradient(30,-26,0,22)
  paint.addColorStop(0,'#ffffe6')
  paint.addColorStop(.48,'#ffdf98')
  paint.addColorStop(1,'#eb762e')
  c.save()
  c.shadowColor='#ffac45'
  c.shadowBlur=18
  c.lineWidth=1.35
  c.strokeStyle='#fff6d6'
  c.fillStyle='#ffd69090'
  for(const side of [-1,1]){
    const tip=side*30+fan
    c.beginPath()
    c.moveTo(-28,drift)
    c.bezierCurveTo(-50,drift,-57,tip,-92,tip+side*8)
    c.bezierCurveTo(-62,fan+side*5,-70,fan,-36,drift)
    c.fill();c.stroke()
    for(let i=1;i<4;i++){
      c.beginPath();c.moveTo(-31,drift)
      c.quadraticCurveTo(-63,drift+side*i*2,-78,tip+side*(i-3)*6)
      c.strokeStyle='#fff5cc88';c.stroke()
    }
  }
  c.beginPath()
  c.moveTo(48,0)
  c.bezierCurveTo(35,-31,4,-32,-39,drift-4)
  c.lineTo(-39,drift+4)
  c.bezierCurveTo(7,25,36,26,48,0)
  c.fillStyle=paint;c.strokeStyle='#fff6d6';c.fill();c.stroke()
  c.shadowBlur=0
  c.beginPath();c.moveTo(15,2);c.quadraticCurveTo(-5,7,-14,28+drift)
  c.quadraticCurveTo(13,24+drift,15,2)
  c.fillStyle='#ffe8a4cb';c.fill();c.stroke()
  c.beginPath();c.arc(32,-4,4,0,PI*2);c.fillStyle='#924218';c.fill();c.stroke()
  c.restore()
}

export function atmosphere(s,c,dt,reduced){
  const density=c.canvas.width/s.width
  c.setTransform(density,0,0,density,0,0)
  c.clearRect(0,0,s.width,s.height)
  if(reduced)return
  const t=s.time
  c.save()
  c.fillStyle='#fffbe3'
  for(const m of dust){
    const x=(m.x+.021*sin(t*.53+m.z))*s.width
    const y=(1+(m.y-t*(.006+.009*m.r))%1)%1*s.height
    const intensity=.18+.14*sin(t*1.6+m.z)
    mote(c,x,y,.33+1.35*m.r,intensity*(1.05-.8*m.x))
  }
  c.translate(s.left,s.top);c.scale(s.scale,s.scale)
  // The last few loose hairs keep drifting after the coat has settled.
  const speed=hypot(s.vx,s.vy)
  if(s.contact&&speed>290&&down.length<26&&Math.random()<dt*(s.tool==='brush'?14:4)){
    down.push({x:s.x,y:s.y,vx:s.vx*.17,vy:s.vy*.1-85,alpha:Math.random(),life:1,phase:Math.random()*6})
  }
  for(let i=down.length-1;i>=0;i--){
    const f=down[i]
    f.life-=dt*.57
    if(f.life<=0){down.splice(i,1);continue}
    f.vy+=(27-f.vy)*dt*2.1;f.vx*=exp(-dt*1.86)
    f.x+=(f.vx+sin(t*3+f.phase)*24)*dt;f.y+=f.vy*dt
    c.save();c.translate(f.x,f.y);c.rotate(f.phase+sin(t*3+f.phase))
    c.globalAlpha=.45*f.life;c.strokeStyle=f.alpha>.37?'#fff5cd':'#b16322'
    c.lineWidth=1.6;c.beginPath();c.moveTo(-13,3);c.quadraticCurveTo(0,-5,13+16*f.alpha,0);c.stroke()
    c.restore()
  }
  // One short passage per settled spell. A waking cat dispels it.
  if(s.dream>.56&&!wasAsleep){swimming=t;wasAsleep=true}
  if(s.dream<.09)wasAsleep=false
  if(wasAsleep&&s.alert<.4){
    for(let n=0;n<3;n++){
      const age=t-swimming-n*1.04
      if(age<0||age>7.8)continue
      const visibility=clamp(age*1.8)*clamp((7.8-age)*1.25)*s.dream*(1-s.alert*2.5)
      const x=75+age*227
      const y=185-183*(1-exp(-age*1.37))+62*sin(age*1.7+n*2.2)-n*69
      c.save();c.translate(x,y)
      c.rotate(Math.atan((106*cos(age*1.7+n*2.2)-241*exp(-age*1.37))/227))
      const scale=(1.35-.26*n)*Math.max(.25,Math.sqrt(visibility))
      c.scale(scale,scale)
      for(let i=0;i<19;i++){
        c.fillStyle='#fff8cc'
        mote(c,-68-10*i,26*sin(age*3-i*.3+n)+i*sin(i*19)*1.5,1+i%4*.46,visibility*(1-i/19))
      }
      c.globalAlpha=visibility*.86
      goldfish(c,age,n)
      c.restore()
    }
  }
  c.restore()
}
