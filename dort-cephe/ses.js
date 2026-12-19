// Music is made here in code; every sound can be switched off on its own.
const CH=[[57,60,64,67],[53,57,60,64],[48,52,55,60],[55,59,62,67]],PENT=[69,72,74,76,79,81,84];
const KEY='cephe_ses';
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
export const SES={ctx:null,int:.2,last:{},ayar:{muzik:saved.muzik!==false,okcu:saved.okcu!==false,atli:saved.atli!==false,bomba:saved.bomba!==false,su:saved.su!==false},
  init(){if(this.ctx&&this.stale&&!document.hidden){this.stale=false;const o=this.ctx;clearInterval(this.iv);try{o.close()}catch(e){}this.ctx=null;this.pz=false}     // back from the background: phones often leave the old sound engine mute for good, so the first touch builds a fresh one
  if(this.ctx&&this.ctx.state==='closed')this.ctx=null;if(this.ctx){const c=this.ctx;if(document.hidden)return;if(this.pz)this.wake();else if(c.state!=='running'){const up=()=>{try{this.out.gain.cancelScheduledValues(c.currentTime);this.out.gain.setTargetAtTime(.7,c.currentTime+.05,.12)}catch(e){}};c.resume().then(up,()=>{})}return}     // phones put the sound to sleep (or 'interrupted') when the game goes to the background: any touch brings it back
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;let c;try{c=this.ctx=window.__AC&&window.__AC.state!=='closed'?window.__AC:new AC();window.__AC=null;if(c.state!=='running')c.resume().catch(()=>{})}catch(e){return}
    this.out=c.createGain();this.out.gain.value=.7;const comp=c.createDynamicsCompressor();this.out.connect(comp);comp.connect(c.destination);
    this.mus=c.createGain();this.mus.gain.value=this.ayar.muzik?.6:0;this.mus.connect(this.out);
    this.dl=c.createDelay(2);this.dl.delayTime.value=.43;const fb=c.createGain();fb.gain.value=.42;const dlf=c.createBiquadFilter();dlf.type='lowpass';dlf.frequency.value=1700;this.dl.connect(dlf);dlf.connect(fb);fb.connect(this.dl);const wet=c.createGain();wet.gain.value=.55;dlf.connect(wet);wet.connect(this.mus);
    this.padF=c.createBiquadFilter();this.padF.type='lowpass';this.padF.frequency.value=600;this.padF.Q.value=.7;this.padG=c.createGain();this.padG.gain.value=.2;this.padF.connect(this.padG);this.padG.connect(this.mus);this.padG.connect(this.dl);
    this.sfx=c.createGain();this.sfx.gain.value=.6;this.sfx.connect(this.out);
    const nb=c.createBuffer(1,c.sampleRate,c.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.noise=nb;
    const t=c.currentTime;this.tC=t+.1;this.ci=this.ci||0;this.tN=t+2.5;this.tB=t+.3;this.bi=this.bi||0;     // a rebuilt sound engine carries the music on from where it was, not from the top
    this.iv=setInterval(()=>this.sched(),60);setTimeout(()=>{try{this.bake()}catch(e){}},0)},
  // leaving the page: fade out first, then sleep, so the speaker never cracks
  pause(){const c=this.ctx;if(c&&document.hidden)this.stale=true;if(!c||this.pz)return;this.pz=true;try{this.out.gain.cancelScheduledValues(c.currentTime);this.out.gain.setTargetAtTime(0,c.currentTime,.02)}catch(e){}clearTimeout(this.pzT);this.pzT=setTimeout(()=>{if(this.pz&&c.state==='running')c.suspend().catch(()=>{})},140)},
  wake(){const c=this.ctx;if(!c||!this.pz)return;this.pz=false;clearTimeout(this.pzT);const up=()=>{try{this.out.gain.cancelScheduledValues(c.currentTime);this.out.gain.setValueAtTime(0,c.currentTime);this.out.gain.setTargetAtTime(.7,c.currentTime+.05,.15)}catch(e){}};if(c.state!=='running')c.resume().then(up,()=>{});else up()},
  set(k,v){this.ayar[k]=v;try{localStorage.setItem(KEY,JSON.stringify(this.ayar))}catch(e){}if(k==='muzik'&&this.mus)this.mus.gain.setTargetAtTime(v?.6:0,this.ctx.currentTime,.1)},
  mf:m=>440*Math.pow(2,(m-69)/12),
  env(g,t,a,peak,hold,rel){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setValueAtTime(peak,t+a+hold);g.gain.exponentialRampToValueAtTime(0.0001,t+a+hold+rel)},
  sched(){const c=this.ctx;if(!c||c.state!=='running')return;const now=c.currentTime,ah=now+0.4,I=this.int;
    if(this.tC<now-.15)this.tC=Math.ceil((now-this.tC)/8)*8+this.tC;if(this.tN<now-.15)this.tN=now+.3;if(this.tB<now-.15)this.tB=now+.2;     // back from the background: never play the missed notes all at once
    this.padF.frequency.setTargetAtTime(450+I*2400,now,2.5);this.padG.gain.setTargetAtTime(0.16+I*0.12,now,3);
    while(this.tC<ah){this.chord(this.tC,CH[this.ci%4]);this.ci++;this.tC+=8}
    while(this.tN<ah){this.pluck(this.tN,I);this.tN+=I>0.55?(Math.random()<0.6?0.357:0.714):0.9+Math.random()*1.9*(1-I)}
    const step=60/84/2;while(this.tB<ah){this.drum(this.tB,this.bi,I);this.bi++;this.tB+=step}},
  chord(t,notes){const c=this.ctx;for(const m of notes){for(const[type,det]of[['sine',0],['triangle',5]]){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=this.mf(m);o.detune.value=det;o.connect(g);g.connect(this.padF);this.env(g,t,3,0.09,5,3.5);o.start(t);o.stop(t+12)}}
    const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=this.mf(notes[0]-12);o.connect(g);g.connect(this.mus);this.env(g,t,1.5,0.1+this.int*0.12,6,2);o.start(t);o.stop(t+10)},
  pluck(t,I){const c=this.ctx,ch=CH[(this.ci+3)%4];const pool=PENT.concat(ch.map(m=>m+12));const m=pool[(Math.random()*pool.length)|0];
    const o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.value=this.mf(m);o.connect(g);g.connect(this.mus);g.connect(this.dl);this.env(g,t,0.01,0.05+I*0.04,0,1.6);o.start(t);o.stop(t+1.8)},
  drum(t,i,I){const c=this.ctx,q=i%2===0;
    if(I>0.28&&q){const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(46,t+0.3);o.connect(g);g.connect(this.mus);this.env(g,t,0.005,(I-0.28)*0.7*(i%8===0?1.3:1),0,0.45);o.start(t);o.stop(t+0.6)}
    if(this.boss&&i%8===0){const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(75,t);o.frequency.exponentialRampToValueAtTime(34,t+0.9);o.connect(g);g.connect(this.mus);this.env(g,t,0.005,0.55,0,1.3);o.start(t);o.stop(t+1.5)}},
  ok(k,gap,opt){const c=this.ctx;if(!c||c.state!=='running'||(opt&&!this.ayar[opt]))return false;if(this.lc!==c){this.lc=c;this.last={}}const n=c.currentTime;     // a fresh sound engine (after the background) counts its time from zero again: old marks would mute every effect for minutes
    if(n-(this.last[k]||0)<gap)return false;this.last[k]=n;return true},
  // every sound is made here in code: no recordings are loaded
  bake(){const c=this.ctx,R=c.sampleRate,B=this.B={};
    const mk=(sec,fn)=>{const n=Math.floor(sec*R),b=c.createBuffer(1,n,R),d=b.getChannelData(0);fn(d,n);let m=0;for(let i=0;i<n;i++)m=Math.max(m,Math.abs(d[i]));if(m>0)for(let i=0;i<n;i++)d[i]/=m*1.05;return b};
    const lp=(d,a)=>{let y=0;for(let i=0;i<d.length;i++){y+=a*(d[i]-y);d[i]=y}},hp=(d,a)=>{let x0=0,y=0;for(let i=0;i<d.length;i++){const x=d[i];y=a*(y+x-x0);x0=x;d[i]=y}};
    const nz=()=>Math.random()*2-1,env=(t,a,dcy)=>t<a?t/a:Math.exp(-(t-a)/dcy);
    const add=(k,b)=>(B[k]=B[k]||[]).push(b);
    // a two-pole resonator: rings at f, dying away over tau seconds
    const res=(x,out,f,tau,a)=>{const w=2*Math.PI*Math.min(f,R*.45)/R,r=Math.exp(-1/(tau*R)),c=2*r*Math.cos(w),r2=r*r,g=a*Math.sin(w)*.2;let y1=0,y2=0;for(let i=0;i<x.length;i++){const y=c*y1-r2*y2+x[i];y2=y1;y1=y;out[i]+=y*g}};
    for(let v=0;v<4;v++){
      // an arrow in flight: a faint pluck, then a thin high whistle of air past the shaft ("vııııı") that slides down as it flies off, fluttering with the fletching
      add('ok',mk(.6,(d,n)=>{const P=Math.round(R/(140+v*10)),buf=new Float32Array(P);for(let k=0;k<P;k++)buf[k]=nz();let ix=0;
        for(let i=0;i<n;i++){const t=i/R,a=buf[ix],b=buf[(ix+1)%P];buf[ix]=(a+b)*.5*.985;ix=(ix+1)%P;d[i]=a*Math.exp(-t*45)*.18}
        const w=new Float32Array(n);for(let i=0;i<n;i++)w[i]=nz();for(const[f0,g]of[[3400+v*220,1],[5100+v*300,.35]]){let lo=0,bd=0;for(let i=0;i<n;i++){const t=i/R,f=f0*(.55+.45*Math.exp(-t*3.2)),q=.035,k=2*Math.sin(Math.PI*f/R);lo+=k*bd;const hi=w[i]-lo-q*bd;bd+=k*hi;
          const a=(t<.025?t/.025:1)*Math.exp(-Math.max(0,t-.08)/.17)*(.75+.25*Math.sin(t*2*Math.PI*41));d[i]+=bd*a*.05*g}}
        hp(d,.9)}));
      // swords meeting: two steel blades behave like free bars, so each rings with the bar's stretched overtones (1 : 2.76 : 5.40 : 8.93 …), each a pair of close tones that beat;
      // the strike itself is a hard bright crack, a dull thump of the blow behind it, and sometimes a second quick contact as the blades slide
      add('kilic',mk(.62,(d,n)=>{let sd=23+v*41;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
        const strike=(t0,amp,f0)=>{const i0=Math.floor(t0*R),N=n-i0;if(N<=0)return;const ex=new Float32Array(N),o=new Float32Array(N);for(let k=0;k<N;k++){const t=k/R;ex[k]=nz()*env(t,.00008,.0009)}
          for(const[m,a]of[[1,1],[2.756,.8],[5.404,.6],[8.933,.42],[13.34,.28],[18.64,.16]]){const tau=.42/Math.pow(m,.55);res(ex,o,f0*m*(1-.003),tau,a);res(ex,o,f0*m*(1+.004+rnd()*.002),tau*.9,a*.8)}
          let ph=0;for(let k=0;k<N;k++){const t=k/R;ph+=2*Math.PI*(120-t*300)/R;d[i0+k]+=(o[k]*.9+ex[k]*1.2+Math.sin(ph)*env(t,.0005,.02)*.35)*amp}};
        const f0=980+v*120+rnd()*60;strike(0,1,f0);if(v%2)strike(.07+rnd()*.03,.45,f0*1.06);
        let lo=0,bd=0;for(let i=0;i<n;i++){const t=i/R;if(t>.15)break;const f=Math.max(2200,7000-t*30000),k=2*Math.sin(Math.PI*f/R);lo+=k*bd;const hi=nz()-lo-.35*bd;bd+=k*hi;d[i]+=bd*(t<.004?0:Math.exp(-(t-.004)/.035))*.07}
        for(let i=0;i<n;i++){const t=i/R;d[i]*=t<.45?1:Math.exp(-(t-.45)/.05)}hp(d,.985)}));
      // the workers' hammering on iron and stone (the sound chosen for every job except the timber bridge) — kept as it was
      add('iscik',mk(.55,(d,n)=>{const ex=new Float32Array(n);for(let i=0;i<n;i++){const t=i/R;ex[i]=nz()*env(t,.0001,.0012)}
        let sd=17+v*31;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let k=0;k<26;k++){const f=1900+rnd()*7600,tau=.035+rnd()*rnd()*.22;res(ex,d,f,tau,.35+rnd()*.65)}
        for(const[f,tau,a]of[[640+v*70,.05,.9],[1130+v*90,.07,.7]])res(ex,d,f,tau,a);
        const sc=new Float32Array(n);for(let i=0;i<n;i++){const t=i/R;sc[i]=nz()*(t<.008?0:Math.exp(-(t-.008)/.07))}let y1=0,y2=0;for(let i=0;i<n;i++){const t=i/R,f=7000-t*14000,q=.18,k=2*Math.sin(Math.PI*Math.max(1500,f)/R);y1+=k*(sc[i]-y1-q*y2);y2+=k*y1;d[i]+=y2*.22}
        for(let i=0;i<n;i++){const t=i/R;d[i]+=ex[i]*.5;d[i]*=t<.25?1:Math.exp(-(t-.25)/.06)}hp(d,.9)}));
      // a mallet on timber: a solid knock, the wood thumping and clattering briefly
      add('cekic',mk(.3,(d,n)=>{const ex=new Float32Array(n);for(let i=0;i<n;i++){const t=i/R;ex[i]=nz()*env(t,.0003,.0025)}for(const[f,tau,a]of[[180+v*15,.06,3],[330+v*25,.05,4],[610+v*40,.035,4],[1250+v*80,.02,3],[2400,.01,2]])res(ex,d,f,tau,a);
        let ph=0;for(let i=0;i<n;i++){const t=i/R;ph+=2*Math.PI*(95-t*120)/R;d[i]+=Math.sin(ph)*env(t,.001,.03)*.12+ex[i]*.25}lp(d,.7)}));
      // a heavy hammer on steel: a sharp crack that bangs out, then the plate clanging
      add('demir',mk(.7,(d,n)=>{const ex=new Float32Array(n);for(let i=0;i<n;i++){const t=i/R;ex[i]=nz()*env(t,.0001,.0018)}
        let sd=91+v*13;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const f0=380+v*60;for(const[m,tau,a]of[[1,.32,1],[1.41,.26,.8],[2.15,.2,.7],[2.98,.16,.55],[3.9,.12,.45],[5.3,.08,.35]])res(ex,d,f0*m*(1+rnd()*.02),tau,a);for(let k=0;k<12;k++)res(ex,d,2500+rnd()*6000,.02+rnd()*.06,.3);
        let ph=0;for(let i=0;i<n;i++){const t=i/R;ph+=2*Math.PI*(85-t*60)/R;d[i]+=Math.sin(ph)*env(t,.0008,.05)*.9+ex[i]*.7}hp(d,.985)}));
      // explosion: a deep thud under a long rumbling roar
      add('patla',mk(1.6,(d,n)=>{let ph=0;for(let i=0;i<n;i++){const t=i/R,f=70*Math.exp(-t*3)+28;ph+=2*Math.PI*f/R;d[i]=Math.sin(ph)*env(t,.004,.25)*1.2+nz()*env(t,.003,.35+v*.08)}lp(d,.08+v*.015)}));
      // a galloping horse the way films record it: hard hooves on firm ground give a hollow wooden "klop" (the hoof wall rings like a shell, ~500–900 Hz) on top of a deep body thump,
      // in the gallop's rolling triplet "ta-ka-TAK … ta-ka-TAK", with a little grit and breath between strides
      add('nal',mk(1.3,(d,n)=>{let sd=41+v*23;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
        const klop=(t0,a)=>{const i0=Math.floor(t0*R),N=Math.min(n-i0,Math.floor(R*.12));if(N<=0)return;const ex=new Float32Array(N),o=new Float32Array(N);for(let k=0;k<N;k++)ex[k]=nz()*env(k/R,.0002,.0014);
          const f=560+rnd()*260+v*30;res(ex,o,f,.022,4);res(ex,o,f*1.62,.014,2.2);res(ex,o,f*2.9,.007,1);
          let ph=0;for(let k=0;k<N;k++){const t=k/R;ph+=2*Math.PI*(110-t*350)/R;d[i0+k]+=(o[k]*.95+Math.sin(ph)*env(t,.001,.03)*.55+ex[k]*.15)*a}};
        for(let c=0;c<3;c++){const b=c*.42+(v%2)*.008,j=()=>(rnd()-.5)*.008;klop(b+j(),.7);klop(b+.085+j(),.8);klop(b+.165+j(),1);
          const bi=Math.floor((b+.22)*R);let y=0;for(let i=bi;i<Math.min(n,bi+R*.12);i++){const t=(i-bi)/R;y+=.15*(nz()-y);d[i]+=y*Math.sin(Math.PI*t/.12)*.35}}
        hp(d,.99)}));
      // a horse's call: a snort (air blown hard through the nostrils, flapping them) or a whinny — a cry that climbs, shakes and falls, breathy, then a low nicker
      if(v<2)add('kisne',mk(.7,(d,n)=>{let y=0;for(let i=0;i<n;i++){const t=i/R,am=Math.sin(Math.PI*Math.min(1,t/.55))**.6*(.55+.45*Math.sign(Math.sin(t*2*Math.PI*(26+v*5))));y+=.22*(nz()-y);d[i]=y*am}
        const o=new Float32Array(n);res(d,o,320+v*40,.03,2);res(d,o,750,.02,1.2);for(let i=0;i<n;i++)d[i]=d[i]*.6+o[i];lp(d,.4)}));
      if(v===2)add('kisne',mk(1.6,(d,n)=>{let ph=0;const src=new Float32Array(n);for(let i=0;i<n;i++){const t=i/R;let f;if(t<.14)f=300+t*2600;else if(t<1.05)f=660*Math.exp(-(t-.14)*.8);else f=130+25*Math.sin(t*40);
          const vib=t<1.05?1+.1*Math.sin(t*2*Math.PI*(11-t*3)):1;ph+=f*vib/R;const sawv=((ph%1)*2-1),nb=t<1.05?1:.0;const amp=t<1.05?Math.min(1,t/.05)*Math.exp(-Math.max(0,t-.75)*4)*(.75+.25*Math.sin(t*2*Math.PI*9)):(.5+.5*Math.sign(Math.sin((t-1.05)*2*Math.PI*7)))*Math.exp(-(t-1.05)*5)*.6;
          src[i]=(sawv*.7+nz()*.35)*amp*(nb||1)}
        for(const[f,tau,a]of[[560,.014,1],[1050,.01,.85],[2150,.006,.4],[3100,.004,.15]])res(src,d,f,tau,a);for(let i=0;i<n;i++)d[i]+=src[i]*.04;hp(d,.98);lp(d,.65)}));
    }
    for(let v=0;v<3;v++){
      // something whistling through the air
      add('vin',mk(1.3,(d,n)=>{for(let i=0;i<n;i++){const t=i/R;d[i]=nz()*Math.sin(Math.PI*t/1.3)}const q=d.slice();lp(d,.05+v*.02);for(let i=0;i<n;i++)d[i]=d[i]*.7+q[i]*.04*Math.sin(Math.PI*i/n)}))}
    for(let v=0;v<2;v++){
      // a gun's crack
      add('tufek',mk(.6,(d,n)=>{for(let i=0;i<n;i++){const t=i/R;d[i]=nz()*env(t,.0008,.04+v*.02)+nz()*env(t,.01,.2)*.25}lp(d,.4)}));
      // a wave rolling in and drawing back
      add('dalga',mk(3.2,(d,n)=>{for(let i=0;i<n;i++){const t=i/R;d[i]=nz()*Math.pow(Math.sin(Math.PI*t/3.2),2)*(.6+.4*Math.sin(t*7+v))}lp(d,.06)}));
      // a splash
      add('su',mk(.7,(d,n)=>{for(let i=0;i<n;i++){const t=i/R;d[i]=nz()*env(t,.005,.12)+Math.sin(2*Math.PI*(500+900*Math.exp(-t*12))*t)*env(t,.01,.08)*.3*Math.random()}hp(d,.6);lp(d,.5)}))}
    // water sounds. Everything that meets water has its own voice: a body in water is a slow slosh and gurgle, not hooves
    const bub=(d,t0,f0,f1,dur,a)=>{const i0=Math.floor(t0*R),N=Math.min(d.length-i0,Math.floor(dur*R));let ph=0;for(let k=0;k<N;k++){const t=k/R,f=f0*Math.pow(f1/f0,t/dur);ph+=2*Math.PI*f/R;d[i0+k]+=Math.sin(ph)*Math.sin(Math.PI*t/dur)*a}};
    for(let v=0;v<4;v++){
      // a swimming stroke: an arm or a leg pushing through water — a soft rushing slosh, a gurgle of bubbles, the water falling back
      add('yuz',mk(1.1,(d,n)=>{let sd=7+v*19;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const w=new Float32Array(n);
        for(let i=0;i<n;i++){const t=i/R;w[i]=nz()*(Math.sin(Math.PI*Math.min(1,t/.45))**2*(t<.45?1:Math.exp(-(t-.45)/.12))+.5*env(Math.max(0,t-.5),.03,.18)*(t>.5?1:0))}
        res(w,d,260+v*30,.02,1.3);res(w,d,520+v*40,.015,1);res(w,d,1150+v*60,.01,.6);for(let i=0;i<n;i++)d[i]+=w[i]*.05;lp(d,.35);
        for(let k=0;k<7;k++)bub(d,.18+rnd()*.6,350+rnd()*500,800+rnd()*900,.02+rnd()*.03,.25+rnd()*.25)}));
      // something dropping in: the "plop" of the cavity closing (a bubble whose pitch rises fast), then the splash falling back
      add('cup',mk(1.2,(d,n)=>{let sd=3+v*29;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;bub(d,0,260+v*40,900+v*120,.07,1.4);bub(d,.01,180,520,.11,.8);
        const w=new Float32Array(n);for(let i=0;i<n;i++){const t=i/R;w[i]=nz()*(env(t,.004,.09)+.55*(t>.12?env(t-.12,.05,.3):0))}res(w,d,700,.01,1);res(w,d,1600,.008,.7);for(let i=0;i<n;i++)d[i]+=w[i]*.35;
        for(let k=0;k<12;k++)bub(d,.1+rnd()*.7,500+rnd()*900,1100+rnd()*1500,.012+rnd()*.025,.2+rnd()*.3);hp(d,.97)}));
    }
    // a horse calling: a real whinny has two voices at once — a high, shaking cry that climbs and then falls, over a low hum —
    // through the long nose (strong nasal resonances), then the breathy, pulsing nicker as it runs out of air
    for(let v=0;v<3;v++)add('kisne2',mk(1.9,(d,n)=>{const src=new Float32Array(n);let p1=0,p2=0,sd=11+v*7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const hi=720+v*90,top=hi*1.45,L=1.15+v*.12;
      for(let i=0;i<n;i++){const t=i/R;let a1=0,a2=0,f1=hi,f2=260+v*20;
        if(t<L){const u=t/L;f1=u<.15?hi+(top-hi)*(u/.15):top*Math.pow(.55,(u-.15)/.85);f1*=1+.045*Math.sin(2*Math.PI*(13-4*u)*t)+.01*(rnd()-.5);a1=Math.min(1,t/.05)*(u>.75?1-(u-.75)/.25*.6:1)*(.72+.28*Math.sin(2*Math.PI*(13-4*u)*t));a2=.35*Math.min(1,t/.1)*(1-u*.6);f2*=1+.03*Math.sin(2*Math.PI*6*t)}
        else{const u=t-L;f2=140+20*Math.sin(u*9);a2=Math.max(0,.65*Math.exp(-u*2.6))*(.4+.6*Math.max(0,Math.sin(2*Math.PI*8.5*u)));f1=f2*2.02;a1=a2*.3}
        p1+=f1/R;p2+=f2/R;const s1=2*(p1%1)-1,s2=2*(p2%1)-1;src[i]=s1*a1*.6+s2*a2*.7+nz()*(a1*.12+a2*.25)}
      for(const[f,tau,a]of[[420,.012,.9],[980,.01,1],[1900,.007,.7],[2900,.005,.45],[4200,.003,.2]])res(src,d,f,tau,a);for(let i=0;i<n;i++)d[i]+=src[i]*.05;
      // a snort at the end: air blown hard through the nostrils
      const s0=Math.floor((L+.55)*R);let y=0;for(let i=s0;i<n;i++){const t=(i-s0)/R;y+=.3*(nz()-y);d[i]+=y*env(t,.01,.09)*(.6+.4*Math.sin(t*2*Math.PI*30))*1.6}
      hp(d,.985)}));},
  play(k,vol=1,pan=0,rate=1,lp=0){const c=this.ctx,L=this.B&&this.B[k];if(!L||!L.length)return false;const s=c.createBufferSource(),g=c.createGain();s.buffer=L[(Math.random()*L.length)|0];s.playbackRate.value=rate*(.93+Math.random()*.14);g.gain.value=vol;
    let o=s;if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;s.connect(f);o=f}o.connect(g);o=g;
    if(c.createStereoPanner&&pan){const p=c.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));g.connect(p);o=p}o.connect(this.sfx);s.start();return true},
  hit(t,type,f0,f1,peak,dur,q=1){const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+dur);s.connect(f);f.connect(g);g.connect(this.sfx);this.env(g,t,.004,peak,0,dur);s.start(t,Math.random()*.6);s.stop(t+dur+.05)},
  // marksmen on the towers and the castle walls: a sharp rifle crack
  okcu(v=1,p=0){if(this.ok('o',.09,'okcu')&&!this.play('tufek',.5*v,p,1.05+Math.random()*.15,5200))this.hit(this.ctx.currentTime,'highpass',3200,900,.45*v,.09)},
  // a machine gun: a quick rattle of four rounds
  mg(v=1,p=0){if(!this.ok('mg',.28,'okcu'))return;for(let i=0;i<4;i++)setTimeout(()=>{try{if(!this.play('tufek',.34*v,p,1.25+Math.random()*.1,4200))this.hit(this.ctx.currentTime,'highpass',2800,900,.35*v,.06)}catch(e){}},i*72)},
  // a drone's motors: a high thin buzz that rises and falls a little
  // a steady engine sound held by a gain that is kept up while the unit is heard, and fades out a moment after it stops
  hum(id,v,opt,build){const c=this.ctx;if(!c||c.state!=='running'||(opt&&!this.ayar[opt]))return;this.H=this.H||{};let n=this.H[id];if(!n||n.c!==c){const g=c.createGain();g.gain.value=0;g.connect(this.sfx);build(c,g);n=this.H[id]={g,c}}
    const t=c.currentTime;n.g.gain.cancelScheduledValues(t);n.g.gain.setTargetAtTime(Math.max(0,v),t,.12);n.g.gain.setTargetAtTime(0,t+.45,.25)},
  // a drone's motors: a soft high buzz, kept low so it never drowns the battle
  dron(v=1,p=0){this.hum('dron',.022*v,'okcu',(c,g)=>{const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=1500;f.connect(g);for(const[fr,ty,a]of[[208,'sawtooth',.7],[214,'sawtooth',.5],[416,'triangle',.4]]){const o=c.createOscillator(),og=c.createGain();o.type=ty;o.frequency.value=fr;og.gain.value=a;o.connect(og);og.connect(f);const l=c.createOscillator(),lg=c.createGain();l.frequency.value=3+Math.random()*2;lg.gain.value=fr*.02;l.connect(lg);lg.connect(o.frequency);l.start();o.start()}})},
  // a drone going off: a sharp blast with a crack on top
  dronVur(v=1,p=0){if(!this.ok('dv',.12,'bomba'))return;const t=this.ctx.currentTime;this.tone(t,130,40,.9*v,.35);this.hit(t,'highpass',4200,900,.5*v,.1);this.play('patla',.75*v,p,1.25,3400)},
  // the raider's engine: a deep drone with a whine of the fans over it
  motor(v=1,p=0){this.hum('motor',.11*v,'atli',(c,g)=>{const n=c.createBufferSource();n.buffer=this.noise;n.loop=true;const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=620;bp.Q.value=.9;const ng=c.createGain();ng.gain.value=.9;n.connect(bp);bp.connect(ng);ng.connect(g);n.start();     // the hovercraft: the rush of its two ducted fans, a low turbine hum, a faint whine on top
    const lf=c.createOscillator(),lg=c.createGain();lf.frequency.value=.7;lg.gain.value=120;lf.connect(lg);lg.connect(bp.frequency);lf.start();
    const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=700;lp.connect(g);for(const[fr,ty,a]of[[96,'triangle',.5],[144,'sine',.3]]){const o=c.createOscillator(),og=c.createGain();o.type=ty;o.frequency.value=fr;og.gain.value=a;o.connect(og);og.connect(lp);o.start()}
    const w=c.createOscillator(),wg=c.createGain();w.frequency.value=1720;wg.gain.value=.035;w.connect(wg);wg.connect(g);w.start()})},
  tufek(v=1,p=0){if(this.ok('g',.07,'okcu')&&!this.play('tufek',.32*v,p))this.hit(this.ctx.currentTime,'highpass',3000,800,.4*v,.1)},
  cekic(v=1,p=0){if(this.ok('ck',.09,'okcu'))this.play('cekic',.7*v,p,.9+Math.random()*.25)},
  iscik(v=1,p=0){if(this.ok('ik',.12,'okcu'))this.play('iscik',.42*v,p,.8+Math.random()*.2)},
  demir(v=1,p=0){if(this.ok('dm',.1,'okcu'))this.play('demir',.62*v,p,.92+Math.random()*.2)},
  // a blow that lands: a short heavy thud with a crack of splintering on top (walls, poles, trees knocked over)
  darbe(v=1,p=0){if(!this.ok('db',.09,'okcu'))return;const t=this.ctx.currentTime;this.tone(t,120,55,.55*v,.16);this.hit(t,'bandpass',1400,600,.35*v,.09,2.5)},
  kilic(v=1,p=0){if(this.ok('k',.09,'okcu')&&!this.play('kilic',.5*v,p,.88+Math.random()*.25))this.hit(this.ctx.currentTime,'bandpass',3500,2500,.2*v,.12,4)},
  top(v=1,p=0){if(this.ok('t',.16,'bomba')&&!this.play('tufek',.95*v,p,.48,1600))this.hit(this.ctx.currentTime,'lowpass',900,120,1.1*v,.32)},
  flak(v=1,p=0){if(this.ok('f',.12,'bomba')&&!this.play('tufek',.4*v,p,.75,3000))this.hit(this.ctx.currentTime,'lowpass',1500,200,.6*v,.15)},
  // each weapon has its own voice. A tone that sweeps from f0 to f1, and a noise band that does the same
  tone(t,f0,f1,peak,dur,type='sine'){const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);o.connect(g);g.connect(this.sfx);this.env(g,t,.004,peak,0,dur);o.start(t);o.stop(t+dur+.05)},
  // rocket leaving the rack: a hard "tak" then the hiss of the motor ("şşş")
  // a rocket leaving its rail: a dull thump and crack as the motor lights, then a tearing roar that drops in pitch as it races away, crackling
  // a rocket leaving its tube: a hard punch, a sharp crack, then a tearing whoosh that crackles away
  roket(v=1,p=0){if(!this.ok('r',.15,'bomba'))return;const c=this.ctx,t=c.currentTime;
    this.tone(t,160,38,1.35*v,.32);this.tone(t,90,30,.9*v,.5,'triangle');this.hit(t,'highpass',6500,2000,1.5*v,.07,.8);this.play('patla',.55*v,p,1.5,3800);this.play('tufek',.7*v,p,1.05,4200);
    this.hit(t+.02,'bandpass',3200,520,1.45*v,1.7,1.4);this.hit(t+.04,'lowpass',1100,140,.9*v,1.4,.9);
    for(let i=0;i<22;i++)this.hit(t+.05+i*.06+Math.random()*.04,'bandpass',800+Math.random()*2600,300,(.62-.026*i)*v,.035,3);
    this.play('vin',.6*v,p,.95)},
  // rocket meeting a missile in the sky: a hard crack, a big airburst and a ringing echo
  roketVur(v=1,p=0){if(!this.ok('rv',.1,'bomba'))return;const t=this.ctx.currentTime;this.hit(t,'highpass',7000,1200,1.4*v,.14,.7);this.tone(t,190,40,1.2*v,.7);this.tone(t,1100,300,.3*v,.35,'triangle');
    this.play('patla',1.1*v,p,1.2);setTimeout(()=>{try{this.play('patla',.55*v,p,.7,1400)}catch(e){}},90)},
  // masonry coming down: a deep rolling rumble, heavy thuds, then stones clattering for a while
  yikil(v=1,p=0){if(!this.ok('yk',.9,'bomba'))return;const t=this.ctx.currentTime;this.hit(t,'lowpass',420,60,1.1*v,2.4,.8);this.tone(t,60,24,.9*v,1.8);
    for(let i=0;i<4;i++)setTimeout(()=>{try{this.play('patla',(.5-.08*i)*v,p,.5+Math.random()*.15,900)}catch(e){}},90+i*260+Math.random()*120);
    for(let i=0;i<16;i++)this.hit(t+.3+i*.12+Math.random()*.1,'bandpass',600+Math.random()*1800,500,(.35-.018*i)*v,.05,4)},
  // a missile: the deepest, longest boom in the game, with a second rumble rolling after it
  fuze(v=1,p=0){if(!this.ok('fz',.25,'bomba'))return;const t=this.ctx.currentTime;this.tone(t,75,20,1.5*v,1.5);this.hit(t,'lowpass',700,50,1.3*v,1.6,.7);this.play('patla',1.15*v,p,.55,1800);setTimeout(()=>{try{this.play('patla',.7*v,p,.42,700);this.tone(this.ctx.currentTime,55,22,.8*v,1.1)}catch(e){}},170)},
  // a missile taking off: a rising roar
  // a missile lifting off its launcher: an ignition blast that thumps the chest, then a long rising roar with crackle
  fuzeCik(v=1,p=0){if(!this.ok('fc',.3,'bomba'))return;const t=this.ctx.currentTime;
    this.tone(t,58,26,1.7*v,.9);this.play('patla',1*v,p,.62,1500);this.hit(t,'lowpass',1300,110,1.7*v,1.9,.8);this.hit(t,'highpass',5000,1500,1*v,.1,.8);
    this.hit(t+.08,'bandpass',240,1700,1.25*v,2.8,1.1);this.tone(t+.06,55,160,.75*v,2.2,'sawtooth');this.hit(t+.2,'lowpass',500,90,.9*v,2.6,.7);
    for(let i=0;i<26;i++)this.hit(t+.15+i*.075+Math.random()*.05,'bandpass',600+Math.random()*2400,250,(.55-.019*i)*v,.04,3);
    this.play('vin',.85*v,p,.45)},
  // a cannonball landing: a short punchy thud
  gulle(v=1,p=0){if(!this.ok('gl',.12,'bomba'))return;const t=this.ctx.currentTime;this.tone(t,150,48,.8*v,.28);if(!this.play('patla',.55*v,p,1.3,2600))this.hit(t,'lowpass',1600,150,.7*v,.3)},
  // a warship's gun: heavier and lower than a tower cannon
  gemiTop(v=1,p=0){if(!this.ok('gt',.2,'bomba'))return;const t=this.ctx.currentTime;this.tone(t,85,30,1.1*v,.6);if(!this.play('tufek',1*v,p,.36,1000))this.hit(t,'lowpass',700,90,1.2*v,.5)},
  // a warship's shell landing: bigger than a cannonball, with a crack on top
  gemiVur(v=1,p=0){if(!this.ok('gv',.14,'bomba'))return;const t=this.ctx.currentTime;this.tone(t,110,34,1.05*v,.5);this.hit(t,'highpass',3500,900,.4*v,.08);this.play('patla',.8*v,p,1.05,3200)},
  bomba(v=1,p=0){if(!this.ok('b',.14,'bomba'))return;{const c=this.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(30,t+.45);o.connect(g);g.connect(this.sfx);this.env(g,t,.004,.75*v,0,.5);o.start(t);o.stop(t+.6)}if(this.play('patla',.95*v,p))return;const c=this.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(34,t+.5);o.connect(g);g.connect(this.sfx);this.env(g,t,.005,1.3*v,0,.6);o.start(t);o.stop(t+.7);this.hit(t,'lowpass',2200,160,1.2*v,.55)},
  dalga(v=1,p=0){if(this.ok('d',.4,'su'))this.play('dalga',.45*v,p)},
  kisne(){},
  atli(v=1,p=0){this.motor(v,p)},
  // a body swimming: the bigger it is, the deeper and louder the slosh
  yuz(v=1,p=0,big=0){if(this.ok('yz',big?.5:.4,'su'))this.play('yuz',(.32+.25*big)*v,p,big?.72+Math.random()*.1:1.05+Math.random()*.15)},
  // something falling into water; size 0 (an arrow) to 1 (a cannonball, a balloon)
  cup(v=1,p=0,size=.5){if(!this.ok('cp'+(size>.6?'b':'s'),size>.6?.15:.06,'su'))return;this.play('cup',(.3+.5*size)*v,p,1.35-size*.7);if(size>.5)this.play('su',.6*size*v,p,.8)},
  // a blast in water: a muffled boom, the column of water going up and crashing back down
  suBomba(v=1,p=0){if(!this.ok('sb',.15,'bomba'))return;const t=this.ctx.currentTime;this.tone(t,70,26,.9*v,.7);this.play('patla',.7*v,p,.7,700);this.play('cup',.8*v,p,.55);
    setTimeout(()=>{try{this.play('su',.9*v,p,.7);this.play('dalga',.5*v,p,1.4)}catch(e){}},380)},
  kisne2(){},
  su(v=1){if(!this.ok('s',1.3,'su'))return;if(!this.play('yuz',.35*v,0,.9+Math.random()*.2)&&!this.play('su',.3*v,0,1.15,1100)){const t=this.ctx.currentTime,r=Math.random();this.hit(t,'lowpass',520+r*260,150,.22*v,.45,.6)}},
  para(){if(!this.ok('p',.06))return;const c=this.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='triangle';o.frequency.setValueAtTime(1320,t);o.frequency.setValueAtTime(1760,t+.06);o.connect(g);g.connect(this.sfx);this.env(g,t,.003,.22,.05,.16);o.start(t);o.stop(t+.3)}
};
