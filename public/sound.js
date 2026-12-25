// The source recordings are only 1.2 s long. Overlap alternate breaths,
// rotating the attack point and pitch slightly to avoid a metronomic loop.
export class Sound {
  enabled=true
  volume=.65
  buffers=[]
  next=0
  turn=0
  async start(){
    if(!this.enabled)return
    if(this.ctx){await this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext()
    const gain=()=>{const g=ctx.createGain();g.gain.value=0;return g}
    this.master=gain();this.master.connect(ctx.destination)
    this.purr=gain();this.purr.connect(this.master)
    this.rustle=gain();this.rustle.connect(this.master)
    const grain=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const samples=grain.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    const noise=ctx.createBufferSource()
    noise.buffer=grain;noise.loop=true
    this.filter=ctx.createBiquadFilter();this.filter.type='bandpass'
    this.filter.frequency.value=850;this.filter.Q.value=.53
    noise.connect(this.filter).connect(this.rustle);noise.start()
    await ctx.resume()
    const order=[1,6,3,8,4,7,2,5]
    await Promise.all(order.map(async id=>{
      const data=await fetch('assets/purr'+id+'.mp3')
      if(!data.ok)return
      const buffer=await ctx.decodeAudioData(await data.arrayBuffer())
      this.buffers[order.indexOf(id)]=buffer
    }))
  }
  update(s){
    const c=this.ctx
    if(!c||c.state!=='running')return
    const now=c.currentTime
    this.master.gain.setTargetAtTime(this.enabled?this.volume:0,now,.026)
    const toy=s.down&&s.tool==='feather'
    const force=toy||s.contact?Math.min(1,Math.hypot(s.vx,s.vy)/1700):0
    this.filter.frequency.setTargetAtTime((toy?2500:s.tool==='brush'?850:530)+force*530,now,.09)
    this.rustle.gain.setTargetAtTime(force*(toy?.006:s.tool==='brush'?.015:.009),now,.055)
    this.purr.gain.setTargetAtTime(s.purr*(.79+s.breath*.15+s.bliss*.12),now,.16)
    if(!this.enabled||s.purr<.007||!this.buffers[0])return
    this.next=Math.max(this.next,now+.015)
    while(this.next<now+.39){
      const t=this.next,i=(this.turn++)%8
      const src=c.createBufferSource(),g=c.createGain()
      src.buffer=this.buffers[i]||this.buffers[0]
      const rate=.89+.073*Math.random()+.048*s.purr
      src.playbackRate.value=rate
      const amp=[2.5,3.4,3.8,2.8,6.4,3,7,4.8][i]
      const dur=1.05/rate
      g.gain.setValueAtTime(0,t)
      g.gain.linearRampToValueAtTime(amp,t+.27)
      g.gain.linearRampToValueAtTime(amp*.95,t+dur-.31)
      g.gain.linearRampToValueAtTime(0,t+dur)
      src.connect(g).connect(this.purr)
      src.start(t,.02+Math.random()*.084,1.06)
      this.next+=dur-.285
    }
  }
}
