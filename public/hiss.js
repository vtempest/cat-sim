// A quick catch of air through the teeth, fading to a soft throaty exhale.
// Route through the existing master gain so mute and volume apply mid-breath.
export function hiss(ctx,output){
  if(!ctx||!output)return
  const t=ctx.currentTime, rate=ctx.sampleRate, dur=.52+.08*Math.random()
  const noise=ctx.createBuffer(1,Math.ceil(rate*dur),rate), samples=noise.getChannelData(0)
  let gust=1,next=1
  for(let i=0;i<samples.length;i++){
    if(i%Math.round(rate*.011)===0)next=.8+.4*Math.random()
    gust+=(next-gust)*620/rate
    samples[i]=(2*Math.random()-1)*gust
  }
  const source=ctx.createBufferSource(),breath=ctx.createGain()
  source.buffer=noise
  breath.connect(output)
  breath.gain.setValueAtTime(0,t)
  for(const [u,v] of [[.018,.12],[.045,.081],[.14,.102],[.29,.076],[.52,.058],[.76,.021],[1,0]])
    breath.gain.linearRampToValueAtTime(v,t+dur*u)
  const pitch=.95+.1*Math.random()
  for(const [low,peak,end,q,amount] of [[720,1160,660,1.5,.60],[2100,3400,2350,2,.64],[7100,5700,4300,1.15,.40]]){
    const band=ctx.createBiquadFilter(),weight=ctx.createGain()
    band.type='bandpass'
    band.Q.value=q
    band.frequency.setValueAtTime(low*pitch,t)
    band.frequency.exponentialRampToValueAtTime(peak*pitch,t+.06)
    band.frequency.exponentialRampToValueAtTime(end*pitch,t+dur)
    weight.gain.value=amount
    source.connect(band).connect(weight).connect(breath)
  }
  source.onended=()=>breath.disconnect()
  source.start(t)
  return source
}

// Only a sustained, deliberate tail pull after a visible warning reaches here.
export function protest(s,sound){
  if(s.kittens||s.roll||s.watch||s.zoom||s.time-s.protestAt<7)return
  s.protestAt=s.time
  s.swipeDir=Math.tanh((s.x-710)/270)
  s.purr=0;s.trust*=.22
  if(sound.enabled&&sound.ctx?.state==='running')s.hissSound=hiss(sound.ctx,sound.master)
}

export function flinch(s,reduce){
  const age=s.time-s.protestAt
  s.hiss=age<.73?Math.min(1,age*16,(.73-age)*8):0
  s.strike=s.recoil=0
  if(!s.hiss)return
  s.purr=0
  s.alert=1;s.glare=1
  if(reduce)return
  const pulse=(t,w)=>Math.exp(-(((age-t)/w)**2))
  s.strike=pulse(.211,.09)-.33*pulse(.085,.04)-.13*pulse(.372,.10)
  s.recoil=128*pulse(.31,.13)+19*pulse(.5,.145)
  // Only Marmalade has the raised-paw pose. Other coats brace without
  // stretching a planted foot below the blanket or swapping their artwork.
  if(s.catId!==0||!s.warningArt){
    s.earL=Math.max(s.earL,.9*s.hiss)
    s.earR=Math.max(s.earR,1.05*s.hiss)
    s.recoil*=.36
    s.strike=0
  }
}
