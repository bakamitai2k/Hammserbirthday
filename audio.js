// ============ Hammy's Birthday World — WebAudio cozy soundtrack ============
// Everything synthesized: gentle piano loop w/ bells, plus SFX. No assets.

export class AudioKit {
  constructor(){
    this.ctx=null; this.master=null; this.musicGain=null; this.sfxGain=null;
    this.muted=false; this._timer=null; this._step=0; this._nextT=0;
  }
  init(){
    if(this.ctx) return;
    const AC = window.AudioContext||window.webkitAudioContext;
    this.ctx=new AC();
    this.master=this.ctx.createGain(); this.master.gain.value=.9; this.master.connect(this.ctx.destination);
    // soft reverb-ish: simple feedback delay
    this.delay=this.ctx.createDelay(1.2); this.delay.delayTime.value=.34;
    this.delayGain=this.ctx.createGain(); this.delayGain.gain.value=.22;
    this.filt=this.ctx.createBiquadFilter(); this.filt.type='lowpass'; this.filt.frequency.value=2600;
    this.delay.connect(this.filt); this.filt.connect(this.delayGain); this.delayGain.connect(this.delay);
    this.delayGain.connect(this.master);
    this.musicGain=this.ctx.createGain(); this.musicGain.gain.value=0; this.musicGain.connect(this.master);
    this.sfxGain=this.ctx.createGain(); this.sfxGain.gain.value=.85; this.sfxGain.connect(this.master);
  }
  resume(){ if(this.ctx&&this.ctx.state==='suspended') this.ctx.resume(); }

  // ---------- music: gentle chord progression w/ melody + bells ----------
  startMusic(){
    this.init(); this.resume();
    const g=this.musicGain.gain; g.cancelScheduledValues(this.ctx.currentTime);
    g.setValueAtTime(0,this.ctx.currentTime); g.linearRampToValueAtTime(.16,this.ctx.currentTime+3.5);
    if(this._timer) return;
    // C major pentatonic-ish cozy loop. 8 bars, each bar = 2 beats of 0.62s
    const chords=[ [0,4,7],[ -3,0,4],[ -5,-1,2],[ -7,-3,0] ]; // Am F G C vibe (voiced low)
    const mel=[[0,2,4,2],[4,2,0,-3],[0,2,4,7],[4,2,0,-3]];   // semitones over C5
    const beat=.62; let bar=0;
    this._nextT=this.ctx.currentTime+.1;
    const piano=(f,t,dur,vol)=>this._tone(f,t,dur,'triangle',vol,.9);
    const bell=(f,t,vol)=>this._tone(f,t,1.4,'sine',vol,2.2,true);
    const tick=()=>{
      if(!this.ctx) return;
      const look=this.ctx.currentTime+.6;
      while(this._nextT<look){
        const t=this._nextT, ch=chords[bar%4], mm=mel[bar%4];
        // bass pad
        this._tone(130.81*Math.pow(2,ch[0]/12),t,beat*3.6,'sine',.16,1);
        // arpeggio piano
        for(let i=0;i<4;i++) piano(261.63*Math.pow(2,(ch[i%3]+(i>2?12:0))/12),t+i*beat*.9,.5,.12);
        // melody bell every other bar
        if(bar%2===0) bell(523.25*Math.pow(2,mm[(bar>>1)%4]/12),t+beat*.2,.07);
        this._nextT+=beat*4; bar++;
      }
    };
    this._timer=setInterval(tick,150); tick();
  }
  stopMusic(){ if(this.ctx){const g=this.musicGain.gain;g.cancelScheduledValues(this.ctx.currentTime);g.linearRampToValueAtTime(0,this.ctx.currentTime+.6);} clearInterval(this._timer);this._timer=null; }

  setMuted(m){ this.muted=m; if(this.master) this.master.gain.setTargetAtTime(m?0:.9,this.ctx.currentTime,.05); }

  _tone(freq,t,dur,type,vol,decay=1,noDelay=false){
    const c=this.ctx,o=c.createOscillator(),g=c.createGain();
    o.type=type; o.frequency.value=freq;
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(vol,t+.02);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur*decay);
    o.connect(g); g.connect(this.musicGain); if(!noDelay)g.connect(this.delay);
    o.start(t); o.stop(t+dur*decay+.1);
  }

  // ---------- SFX ----------
  _env(vol,attack=.01,dur=.2){const c=this.ctx,t=c.currentTime,g=c.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);return g;}
  _osc(freq,type,dur,vol,slide=0){
    if(!this.ctx)return; const c=this.ctx,o=c.createOscillator(),g=this._env(vol,.012,dur);
    o.type=type;o.frequency.setValueAtTime(freq,c.currentTime);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*slide),c.currentTime+dur);
    o.connect(g);g.connect(this.sfxGain);o.start();o.stop(c.currentTime+dur+.05);
  }
  squeak(){ // happy hamster squeak: two quick rising chirps
    if(!this.ctx)return; const c=this.ctx,t=c.currentTime;
    for(let i=0;i<2;i++){const tt=t+i*.11;
      const o=c.createOscillator(),g=c.createGain();o.type='sine';
      o.frequency.setValueAtTime(1400,tt);o.frequency.exponentialRampToValueAtTime(2300,tt+.07);
      g.gain.setValueAtTime(0,tt);g.gain.linearRampToValueAtTime(.16,tt+.015);g.gain.exponentialRampToValueAtTime(.0001,tt+.12);
      o.connect(g);g.connect(this.sfxGain);o.start(tt);o.stop(tt+.15);}
  }
  giggle(){ if(!this.ctx)return; [0,.09,.18].forEach((d,i)=>setTimeout(()=>this._osc(1700+i*260,'sine',.09,.1,1.3),d*1000)); }
  bell(chime=true){ if(!this.ctx)return; this._osc(1568,'sine',.9,.12); this._osc(2093,'sine',1.1,.07); }
  sparkle(){ if(!this.ctx)return; [2093,2637,3136,4197].forEach((f,i)=>setTimeout(()=>this._osc(f,'sine',.5,.06),i*60)); }
  confetti(){ if(!this.ctx)return; const c=this.ctx,t=c.currentTime,buf=c.createBuffer(1,c.sampleRate*.5|0,c.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,2.2);
    const s=c.createBufferSource();s.buffer=buf;const f=c.createBiquadFilter();f.type='highpass';f.frequency.value=3500;
    const g=this._env(.22,.005,.5);s.connect(f);f.connect(g);g.connect(this.sfxGain);s.start(); }
  rustle(){ if(!this.ctx)return; const c=this.ctx,buf=c.createBuffer(1,c.sampleRate*.35|0,c.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,1.6);
    const s=c.createBufferSource();s.buffer=buf;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=2400;f.Q.value=.7;
    const g=this._env(.18,.01,.35);s.connect(f);f.connect(g);g.connect(this.sfxGain);s.start(); }
  munch(){ if(!this.ctx)return; [0,.14,.28].forEach((d)=>setTimeout(()=>{this._osc(320,'square',.07,.06,.6);},d*1000)); this.giggle(); }
  pop(){ this._osc(700,'sine',.14,.14,2.4); }
  whoosh(){ if(!this.ctx)return; const c=this.ctx,buf=c.createBuffer(1,c.sampleRate*.5|0,c.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++){const p=i/d.length;d[i]=(Math.random()*2-1)*Math.sin(p*Math.PI);}
    const s=c.createBufferSource();s.buffer=buf;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(400,c.currentTime);f.frequency.exponentialRampToValueAtTime(2200,c.currentTime+.45);
    const g=this._env(.1,.05,.5);s.connect(f);f.connect(g);g.connect(this.sfxGain);s.start(); }
  blow(){ if(!this.ctx)return; const c=this.ctx,buf=c.createBuffer(1,c.sampleRate*.7|0,c.sampleRate),d=buf.getChannelData(0);
    for(let i=0;i<d.length;i++){const p=i/d.length;d[i]=(Math.random()*2-1)*Math.pow(Math.sin(p*Math.PI),1.4);}
    const s=c.createBufferSource();s.buffer=buf;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(3000,c.currentTime);f.frequency.exponentialRampToValueAtTime(500,c.currentTime+.65);
    const g=this._env(.14,.08,.7);s.connect(f);f.connect(g);g.connect(this.sfxGain);s.start(); }
  fanfare(){ if(!this.ctx)return; const notes=[523,659,784,1047,784,1047];
    notes.forEach((n,i)=>setTimeout(()=>{this._osc(n,'triangle',.4,.14);this._osc(n*2,'sine',.5,.05);},i*130)); }
  camera(){ if(!this.ctx)return; this._osc(1800,'square',.05,.1); setTimeout(()=>this._osc(900,'square',.08,.1),70); }
}
