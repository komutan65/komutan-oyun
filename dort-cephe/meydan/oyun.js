/* Büyük Harita: up to twenty commanders, each with a castle, ten soldiers and five horses, on a wide land of 24 castles.
   At the start everyone grabs a castle (first come, first served) and sets up their army; then they fight.
   The empty castles can be taken. The ring closes in from all four edges of the map until one commander is left.
   Each screen runs its own army; the first player also runs the computer armies and the empty castles. */
import * as THREE from 'three';
import {HALF,smooth,rng,CASTLES,places,ARENA} from './dunya.js?v=20261212a';
const PLACES=places();
import {FOC,castleFade,S,makeScene,makeGround,updateGround,makeNodes,updateNodes,nodesNear,clearNodes,makeClutter,updateClutter,makeCastles,castleLook,drawChests,makeZone,drawZone,makeFx,chips,drawChips,mapImage,groundAt,placeSun,CW,merge,col} from './sahne.js?v=20261212a';
import {CHR,loadChr,chrPush,chrFlush,chrTime} from './karakter.js?v=20261212a';
import {loadHorses} from './at.js?v=20261212a';
import {_T,makeCannons,shellAdd,craterAdd,fireAdd,fires,cannonsTick,cannonsDraw,explodeFx,smokeAt,sparks} from './top.js?v=20261212a';
import {makeArena} from './arena.js?v=20261212a';
import {makeLandmarks} from './yapi.js?v=20261212a';
import {makeSites,makeSiteMeshes,drawSites,siteVia as viaSite,siteAt as siteAtP,CENTER_R,LVC,addTowerChests} from './hazine.js?v=20261212a';
const V=new URL(import.meta.url).searchParams.get('v')||'1';
const {SES}=await import('../ses.js?v='+V);
// no music on the big map: only the sounds of the field, louder the nearer they are
SES.ayar.muzik=false;SES.chord=SES.pluck=SES.drum=()=>{};{const oi=SES.init.bind(SES);SES.init=()=>{oi();try{if(SES.mus)SES.mus.gain.value=0}catch(e){}}}
if(window.__AC)try{SES.init()}catch(e){}     // the tap in the menu already woke the sound: it plays from the start
const A=window.ARENA||{},EN=window.LANG==='en',TL=(t,e)=>EN?e:t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,$=id=>document.getElementById(id);
const angD=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
const SMALL=Math.min(innerWidth,innerHeight)<700;

// ---------- rules ----------
const SETUP_T=10;          // seconds to grab a castle and set up the army
// every fighter, commander and soldier alike, carries a sword in his hand and a crossbow on his back:
// he shoots while closing in and cuts when he gets there. The sword hits much harder than a bolt.
const UNIT={
  sovalye:{ad:TL('Komutan','Commander'),hp:270,zr:.3,sp:5.9,dmg:34,cd:.8,rng:2.6,ok:11,okR:34},
  kilic:{ad:TL('Asker','Soldier'),hp:130,zr:.18,sp:5.5,dmg:20,cd:.9,rng:2.4,ok:6.5,okR:30}};
UNIT.okcu=UNIT.sovalye;UNIT.arbalet=UNIT.kilic;     // older saves and messages still name the old kinds
const START_MEN=3,START_HORSES=2,MAXH=10;
const MAXMEN=p=>p.bot?12:30;   // hire as many as your gold allows (up to 30; the computer keeps to 12)
const HORSE_SP=1.35,HORSE_HP=40,START_GOLD=160,CASTLE_HP=2000,NEUTRAL_HP=2000,CAP_T=10,KILL_G=15,CMD_G=60;
const COST={silah:[150,300,500],zirh:[150,300,500],kule:[200,350,500],asker:50,at:80,onar:100,iyiles:40,top:320};
const GUN={hp:260,rng:85,cd:6.5,dmg:75,blast:5.5,tow:8.5,max:2};   // field cannons: drawn by a horse, slower than riders
const PAL=['#c0392b','#e67e22','#f1c40f','#27ae60','#16a085','#2980b9','#8e44ad','#d35490','#ecf0f1','#2c3e50','#7f5539','#a0d468','#e74c3c','#1abc9c','#34495e','#f39c12','#9b59b6','#3498db','#2ecc71','#95a5a6'].map(c=>new THREE.Color(c));
const COATS=['#7a4524','#5a3018','#8f5a2e','#2b2420','#b9a48a','#6b4a33','#a06a3a','#ece6dc'].map(c=>new THREE.Color(c));
const NAMES=['Ayaz','Bora','Kaan','Selim','Oğuz','Doruk','Arda','Deniz','Yiğit','Batu','Efe','Mert','Eren','Kerem','Toprak','Çınar','Atlas','Tuna','Alp','Tarık','Poyraz','Sarp','Umut','Rüzgar'];
// the ring: it stands still for four minutes, then closes in from all four edges, step by step, the same for everyone
const ZS=[[240,60,760,2],[70,50,520,3],[60,45,330,5],[50,40,180,8],[40,35,90,12],[40,40,46,16]];     // it never closes past the arena's sand: the last fight is in there
// where the ring ends is drawn from the match seed: somewhere on dry land within 520 m of the middle, never the same twice.
// Each smaller square stays inside the last one, its middle sliding from the centre of the map towards that spot
const Z0=HALF-30;
function zoneMk(h,d,wait,shr,next){const k=1-h/Z0,nk=1-next/Z0;return{h,d,wait,shr,next,cx:ZEND.x*k,cz:ZEND.z*k,ncx:ZEND.x*nk,ncz:ZEND.z*nk,r:Math.min(h*.3,70)}}
function zoneAt(t){if(TUT)return zoneMk(Z0,0,999,false,Z0);let h=Z0,tt=t-SETUP_T,d=0;for(const[w,s,r,dmg]of ZS){if(tt<w)return zoneMk(h,d,w-tt,false,r);tt-=w;if(tt<s)return zoneMk(lerp(h,r,smooth(0,1,tt/s)),dmg,s-tt,true,r);tt-=s;h=r;d=dmg}return zoneMk(46,16,0,false,46)}
// outside the ring (a rounded square), or within m metres of its edge
function outside(x,z,Z,m=0){const h=Z.h-m;if(h<=0)return true;const dx=Math.abs(x-Z.cx),dz=Math.abs(z-Z.cz);if(dx>h||dz>h)return true;const r=Math.min(Z.r,h),qx=dx-(h-r),qz=dz-(h-r);return qx>0&&qz>0&&qx*qx+qz*qz>r*r}

// ---------- match setup ----------
const seed=(A.seed>>>0)||((Math.random()*4294967295)>>>0),R=rng(seed);let T0=A.t0||Date.now()+1500;
// the ring closes on the Great Arena: that is where the last commanders meet
const ZEND={x:ARENA.x,z:ARENA.z};
const gtime=()=>(Date.now()-T0)/1000;
const humans=(A.players||[{id:'ben',name:TL('Sen','You')}]).filter(p=>p&&!p.bot).slice(0,20);
const PL=[];
humans.forEach(h=>PL.push(mkPlayer(h.id,String(h.name||'Oyuncu').slice(0,12),false)));
for(let i=0;PL.length<20;i++)PL.push(mkPlayer('b'+i,NAMES[(seed+i*7)%NAMES.length],true));
PL.forEach((p,i)=>{p.ix=i;p.colI=i;p.col=PAL[i]});
function mkPlayer(id,name,bot){return{id,name,bot,cmd:'sovalye',army:Array.from({length:10},(_,k)=>({w:'kilic',h:k<4,g:k<4?1:k<7?2:3})),cmdHorse:true,hs:[],guns:[],gold:START_GOLD,lv:{s:0,z:0,k:0},castles:[],home:null,units:[],out:false,kills:0,seen:Date.now(),mode:'takip',goal:null,respawn:0,local:false}}
const ME=PL.find(p=>p.id===A.id)||PL[0];ME.local=true;
// the lesson: you, one practice rival that never fights back, an open land and a ring that never closes
const TUT=!!A.tutorial;let tutLook=0,tutShot=false,tutKills=0,tutView=false;
if(TUT){T0=Date.now()-(SETUP_T-2.5)*1000;const rv=PL.find(p=>p!==ME&&p.bot);PL.forEach(p=>{if(p.bot&&p!==rv)p.out=true});rv.passive=true;rv.name=TL('Eğitim rakibi','Practice rival')}
// the player's army is split into three squads (I, II, III); each follows its own order. SEL: the squad the orders go to (0: all)
ME.G=[null,{mode:'takip',goal:null},{mode:'takip',goal:null},{mode:'takip',goal:null}];let SEL=0;
try{const s=JSON.parse(localStorage.getItem('mdn_ordu')||'null');if(s&&Array.isArray(s.army)&&s.army.length>=START_MEN){ME.army=s.army.map((a,i)=>({w:'kilic',h:!!a.h,g:a.g>=1&&a.g<=3?a.g|0:i<4?1:i<7?2:3}));ME.cmd='sovalye';ME.cmdHorse=!!s.ch}const c=+localStorage.getItem('mdn_col');if(localStorage.getItem('mdn_col')!=null&&c>=0&&c<PAL.length){ME.colI=c;ME.col=PAL[c]}}catch(e){}
// the castles: owner (player index) or null, health, and which screen runs them
const ARCH_HP=45;
const CS=CASTLES.map((c,k)=>({k,owner:null,hp:NEUTRAL_HP,mhp:NEUTRAL_HP,ruined:false,cd:0,gold:0,cap:null,ah:[ARCH_HP,ARCH_HP,ARCH_HP,ARCH_HP],art:0}));
let hostIx=0;const iAmHost=()=>PL[hostIx]===ME;
const castleLocal=c=>c.owner==null?iAmHost():PL[c.owner].local;

// ---------- page ----------
document.body.classList.add('mdn');for(const id of['lobby','hud','ov','eye','rot','ver','arenaEnd'])if($(id))$(id).hidden=true;
const css=document.createElement('style');css.textContent=`
body.mdn #ov,body.mdn #hud,body.mdn #eye,body.mdn #rot,body.mdn #ver{display:none!important}
#mdn{position:fixed;inset:0;pointer-events:none;font:600 14px Georgia,serif;color:#f6ecd4;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#mAim{position:absolute;left:50%;top:46%;width:70px;height:70px;margin:-35px 0 0 -35px;display:none;pointer-events:none}#mAim i{position:absolute;inset:0;border:2px solid rgba(255,230,160,.9);border-radius:50%}#mAim b{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;background:#ffd36a;border-radius:50%}#mAim:before,#mAim:after{content:'';position:absolute;background:rgba(255,230,160,.9)}#mAim:before{left:-18px;right:-18px;top:50%;height:2px;margin-top:-1px}#mAim:after{top:-18px;bottom:-18px;left:50%;width:2px;margin-left:-1px}
#mAimBar{position:absolute;left:0;right:0;bottom:-22px;height:5px;background:rgba(0,0,0,.4);border-radius:3px;overflow:hidden}#mAimR{display:block;height:100%;background:#ffd36a}#mAimT{position:absolute;left:0;right:0;bottom:-42px;text-align:center;font-size:12px;color:#ffe9b0;text-shadow:0 1px 2px #000}
#mVig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 58%,rgba(10,14,20,.30) 100%)}
html,body,canvas{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}canvas{touch-action:none}
#mdn button{pointer-events:auto;font:700 14px Georgia,serif;color:#f6ecd4;background:rgba(20,26,34,.82);border:1.5px solid #c9b07a;border-radius:10px;cursor:pointer;touch-action:none}
#mdn button:disabled{opacity:.4}#mdn button.on{background:radial-gradient(circle at 35% 30%,#ffe9a8,#c8902e 85%);color:#1a1206}
#mHp{position:absolute;${SMALL?'left:10px;top:calc(6px + env(safe-area-inset-top,0px));width:min(46vw,215px);':'left:10px;top:calc(8px + env(safe-area-inset-top,0px));width:250px;'}background:rgba(12,16,22,.62);border-radius:10px;padding:5px 9px}
#mHp b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#mHpBar{height:9px;border-radius:5px;background:#3a1d1d;margin-top:4px;overflow:hidden}#mHpBar i{display:block;height:100%;background:linear-gradient(90deg,#d84b3a,#f2a04a);width:100%;transition:width .2s}
#mLv{font-size:${SMALL?11:12}px;opacity:.95;margin-top:3px;white-space:nowrap;overflow:hidden}
#mTop{position:absolute;${SMALL?'left:10px;transform:none;top:calc(66px + env(safe-area-inset-top,0px));padding:3px 9px;font-size:12px;':'left:50%;transform:translateX(-50%);top:calc(8px + env(safe-area-inset-top,0px));'}background:rgba(12,16,22,.6);border-radius:10px;padding:5px 11px;text-align:center;font-size:13px;white-space:nowrap}
#mTop small{display:block;font-size:11.5px;color:#d9b8ff}
#mMini{position:absolute;right:10px;top:calc(8px + env(safe-area-inset-top,0px));width:${SMALL?112:170}px;height:${SMALL?112:170}px;border-radius:12px;border:2px solid #c9b07a;pointer-events:auto;background:#223}
#mFeed{position:absolute;right:10px;top:calc(${SMALL?128:186}px + env(safe-area-inset-top,0px));text-align:right;font-size:12px;max-width:60vw}
#mFeed div{background:rgba(12,16,22,.6);border-radius:6px;padding:2px 7px;margin-bottom:3px;display:inline-block;clear:both;float:right}
#mAct{position:absolute;right:${SMALL?14:34}px;bottom:calc(${SMALL?18:40}px + env(safe-area-inset-bottom,0px));width:${SMALL?80:92}px;height:${SMALL?80:92}px;border-radius:50%!important;font-size:32px!important;background:radial-gradient(circle at 35% 30%,#ffe9a8,#c8902e 75%)!important;color:#1a1206!important;border:3px solid #fff1c4!important}
#mCmd{position:absolute;right:${SMALL?102:140}px;bottom:calc(${SMALL?12:36}px + env(safe-area-inset-bottom,0px));display:grid;grid-template-columns:repeat(3,${SMALL?50:58}px);gap:5px}
#mGrp{position:absolute;right:${SMALL?102:140}px;bottom:calc(${SMALL?110:144}px + env(safe-area-inset-bottom,0px));display:flex;gap:4px}#mGrp button{height:${SMALL?30:34}px;min-width:${SMALL?36:42}px;font-size:${SMALL?11.5:13}px!important;padding:1px 5px}#mGrp button small{font-size:10px;margin-left:3px;opacity:.8}
#mCmd button{height:${SMALL?42:46}px;font-size:${SMALL?10.5:12}px!important;padding:2px;line-height:1.1}#mCmd button b{display:block;font-size:16px}
#mSide{position:absolute;right:${SMALL?14:34}px;bottom:calc(${SMALL?108:146}px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:6px}
#mSide button{width:${SMALL?52:58}px;height:${SMALL?46:50}px;font-size:${SMALL?11:12}px!important;padding:1px;line-height:1.1}#mSide button b{display:block;font-size:18px}#mSide button.pulse{border-color:#ffd36a!important;animation:mpul 1.3s ease-in-out infinite}@keyframes mpul{50%{box-shadow:0 0 0 5px rgba(255,211,106,.35)}}
#mGold{position:absolute;left:10px;top:calc(${SMALL?112:84}px + env(safe-area-inset-top,0px));background:rgba(12,16,22,.62);border-radius:10px;padding:4px 10px;font-size:15px}
:root{--sab:env(safe-area-inset-bottom,0px)}#mJoyH{position:absolute;left:${SMALL?78:96}px;bottom:calc(${SMALL?78:96}px + env(safe-area-inset-bottom,0px));width:120px;height:120px;border-radius:50%;border:2px dashed rgba(255,255,255,.28);background:rgba(0,0,0,.08);transform:translate(-50%,50%)}
#mJoy{position:absolute;width:120px;height:120px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);display:none;transform:translate(-50%,-50%)}
#mJoy i{position:absolute;left:50%;top:50%;width:52px;height:52px;border-radius:50%;background:rgba(255,240,200,.55);transform:translate(-50%,-50%)}
#mTip{position:absolute;left:50%;transform:translateX(-50%);top:calc(${SMALL?6:66}px + env(safe-area-inset-top,0px));background:rgba(12,16,22,.8);border-radius:9px;padding:6px 12px;font-size:${SMALL?13:14}px;max-width:${SMALL?'calc(100vw - 2*min(46vw,250px) - 8px)':'86vw'};text-align:center;transition:opacity .4s;opacity:0}
#mPanel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(16,20,28,.95);border:2px solid #c9b07a;border-radius:14px;padding:12px;pointer-events:auto;width:min(94vw,440px);max-height:88vh;overflow:auto}
#mPanel h2{margin:0 0 8px;font-size:18px;color:#ffd98a;text-align:center}#mPanel p{margin:6px 0;font-size:13px;opacity:.92;text-align:center}
#mPanel .mShop{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin:4px 0 10px}@media (max-width:420px){#mPanel .mShop{grid-template-columns:repeat(3,1fr)}}
#mPanel .mCard{display:flex;flex-direction:column;align-items:center;gap:1px;padding:8px 3px 6px!important;border-radius:12px;background:linear-gradient(#2a2f3a,#171b23)!important;border:2px solid #4b4434!important;min-height:96px}
#mPanel .mCard.ok{border-color:#e0b85a!important;box-shadow:0 0 0 1px rgba(255,217,138,.25),0 3px 10px rgba(0,0,0,.4)}#mPanel .mCard:disabled{opacity:.45}
#mPanel .mCard .ic{font-size:30px;line-height:1.1;position:relative}#mPanel .mCard .ic i{position:absolute;right:-12px;bottom:-4px;font-size:17px;font-style:normal}
#mPanel .mCard b{font-size:12.5px;color:#f6ecd4;margin-top:2px}#mPanel .mCard small{font-size:10.5px;color:#cbb98e;font-weight:400}#mPanel .mCard em{font-style:normal;font-weight:700;font-size:14px;color:#ffd98a;margin-top:2px}
#mGold .au,#mPanel .au{width:.95em;height:.95em}
#mPanel .row{display:flex;gap:8px;align-items:center;margin:6px 0}#mPanel .row button{flex:1;padding:10px 8px;text-align:left}#mPanel .row button small{display:block;font-weight:400;font-size:12px;color:#ffd98a;margin-top:2px}
#mPanel .go,#mSetup .go{display:block;width:100%;margin-top:10px;padding:12px;font-size:17px;background:radial-gradient(circle at 35% 30%,#ffe9a8,#c8902e 75%);color:#1a1206}
.mArmy{display:grid;grid-template-columns:repeat(${SMALL?4:6},1fr);gap:6px;margin:6px 0}.mArmy button{padding:6px 2px!important;font-size:12px!important;line-height:1.2;width:100%}.mArmy button b{display:block;font-size:19px}
#mSetup{position:absolute;inset:0;background:rgba(6,10,14,.9);pointer-events:auto;display:flex;flex-direction:column;align-items:center;overflow:auto;padding:8px 8px calc(10px + env(safe-area-inset-bottom,0px))}
#mSetup h2{margin:6px 0 2px;color:#ffd98a;font-size:19px}#mSetup p{margin:3px 0;font-size:13px;text-align:center}#mSetup canvas{width:min(94vw,56vh);height:min(94vw,56vh);border-radius:12px;border:2px solid #c9b07a;touch-action:none;flex:none}
#mSetup .cls{display:flex;gap:8px;margin:6px 0;justify-content:center}#mSetup .cls button{padding:8px 14px}#mSetup .box{width:min(94vw,560px)}
#mMap{position:absolute;inset:0;background:#0d1a26;pointer-events:auto;z-index:5}#mMap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#mMap .mmT{position:absolute;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top,0px));background:rgba(12,16,22,.8);border:1px solid #c9b07a;border-radius:10px;padding:6px 12px;font-size:13px;white-space:nowrap;pointer-events:none}
#mMap .mmB{position:absolute;right:12px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:8px}#mMap .mmB button{width:48px;height:48px;font-size:22px!important;border-radius:12px}
#mMap .mmL{position:absolute;left:10px;top:calc(10px + env(safe-area-inset-top,0px));background:rgba(12,16,22,.78);border-radius:10px;padding:6px 9px;font-size:11.5px;display:flex;flex-direction:column;gap:3px;pointer-events:none}#mMap .mmL i{display:inline-block;width:10px;height:10px;margin-right:5px;vertical-align:-1px}#mMap .mmL b{margin-right:5px}
@media (orientation:portrait){#mMap .mmT{left:auto;right:10px;transform:none;max-width:48vw;white-space:normal;text-align:center}}
#mMenu{position:absolute;left:${SMALL?96:10}px;top:calc(${SMALL?112:118}px + env(safe-area-inset-top,0px));padding:5px 10px;font-size:13px!important}
.mLab{position:absolute;transform:translate(-50%,-100%);font-size:12px;white-space:nowrap;text-shadow:0 1px 2px #000,0 0 3px #000;text-align:center;line-height:1.15}
.mLab i{display:block;margin:2px auto 0;width:46px;height:4px;background:#3a1d1d;border-radius:2px;overflow:hidden}.mLab i b{display:block;height:100%;background:#e05a3a}
.mLab.c{font-size:13px;font-weight:700}.mGlow{animation:mglow 1s ease-in-out infinite;border-color:#fff!important;z-index:5}@keyframes mglow{50%{box-shadow:0 0 0 6px rgba(255,230,140,.55),0 0 22px rgba(255,220,120,.8)}}.mLab span[data-o]:not([data-o=''])::after{content:attr(data-o);display:block;font-size:10.5px;font-weight:400;color:#f2ead8;opacity:.9}.mLab.pl{font:italic 600 14px Georgia,serif;color:#fff3d6;opacity:.85}
.mNum{position:absolute;transform:translate(-50%,-50%);font:800 17px Georgia,serif;text-shadow:0 2px 3px #000,0 0 4px #000;pointer-events:none}
#mLes{position:absolute;left:8px;right:8px;top:calc(${SMALL?112:120}px + env(safe-area-inset-top,0px));max-width:520px;margin:0 auto;background:rgba(14,18,26,.94);border:2px solid #ffd36a;border-radius:14px;padding:9px 12px 10px;display:none;pointer-events:auto;box-shadow:0 6px 20px rgba(0,0,0,.45);z-index:6}
#mLes .h{display:flex;justify-content:space-between;align-items:center}#mLes .h b{color:#ffd98a;font-size:${SMALL?15:17}px}#mLes .h i{font-style:normal;font-size:12px;color:#cbb98e}
#mLes .t{margin:6px 0 4px;padding:7px 9px;background:#ffe9a8;color:#2a1c06;border-radius:9px;font-weight:700;font-size:${SMALL?14:15}px;line-height:1.3}#mLes .x{margin:2px 0 0;font-size:${SMALL?12.5:13.5}px;line-height:1.4;color:#efe3c6}
#mLes.ok{border-color:#7fe08a;background:rgba(14,40,20,.95)}#mLes.ok .t{background:#9df0b4;color:#0c2a14}#mLes .nx{display:none;margin:8px 0 0 auto;padding:8px 22px!important;font-size:15px!important;background:linear-gradient(#e6b84a,#a8781e)!important;color:#fff8e0!important;border-radius:10px}#mLes.ok .nx{display:block}
#mFinger{position:absolute;display:none;align-items:center;gap:4px;pointer-events:none;z-index:7;animation:mfing .7s ease-in-out infinite}#mFinger span{font-size:34px;filter:drop-shadow(0 2px 3px #000)}#mFinger b{background:#3fd45a;color:#06210c;font:800 13px system-ui,sans-serif;padding:5px 9px;border-radius:10px;box-shadow:0 0 0 2px #fff,0 0 14px #5dff7a;white-space:nowrap}#mFinger.r{flex-direction:row-reverse}@keyframes mfing{50%{transform:translateX(-8px)}}#mFinger.r{animation-name:mfingr}@keyframes mfingr{50%{transform:translateX(8px)}}
.mGlow{outline:3px solid #5dff7a!important;outline-offset:2px}
#mGuide{position:absolute;left:10px;top:calc(${SMALL?150:156}px + env(safe-area-inset-top,0px));width:min(46vw,215px);background:rgba(12,16,22,.78);border:1px solid #c9b07a;border-radius:10px;padding:6px 26px 6px 9px;font-size:${SMALL?12:13}px;line-height:1.3;display:none;pointer-events:auto}
#mGuide b{display:block;color:#ffd98a;font-size:${SMALL?11:12}px;margin-bottom:2px}#mGuide em{font-style:normal;color:#9fe08a}#mGuide button{position:absolute;right:3px;top:3px;padding:0 6px!important;font-size:12px!important;background:none!important;border:0!important;box-shadow:none!important;color:#ccc}
#mGArr{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;display:none;pointer-events:none;filter:drop-shadow(0 2px 3px #000)}#mGArr svg{width:100%;height:100%}#mGArr span{position:absolute;top:44px;left:50%;transform:translateX(-50%);font:700 12px sans-serif;color:#ffe08a;text-shadow:0 1px 2px #000;white-space:nowrap}
@media (orientation:portrait){#mHp{width:min(56vw,230px)!important}#mTop{top:calc(78px + env(safe-area-inset-top,0px))!important}#mGold,#mMenu{top:calc(128px + env(safe-area-inset-top,0px))!important}
#mTip{top:calc(170px + env(safe-area-inset-top,0px))!important;left:10px!important;right:10px;transform:none!important;max-width:none!important}#mFeed{top:auto!important;bottom:calc(300px + env(safe-area-inset-bottom,0px))}
#mGuide{top:auto!important;bottom:calc(250px + env(safe-area-inset-bottom,0px));width:min(52vw,230px)!important}}
#mHurt{position:absolute;inset:0;box-shadow:inset 0 0 90px rgba(200,20,20,0);transition:box-shadow .25s}
#mOut{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(120,40,160,0) 40%,rgba(120,40,160,.35));display:none}`;
document.head.append(css);
const UI=document.createElement('div');UI.id='mdn';UI.innerHTML=`<div id="mOut"></div><div id="mHurt"></div><div id="mLabs"></div>
<div id="mVig"></div><div id="mAim"><i></i><b></b><div id="mAimBar"><span id="mAimR"></span></div><div id="mAimT"></div></div><div id="mHp"><b id="mName"></b><div id="mHpBar"><i></i></div><div id="mLv"></div></div><div id="mGold"></div><div id="mTop"></div><canvas id="mMini" width="220" height="220"></canvas><div id="mFeed"></div>
<div id="mJoyH"></div><div id="mJoy"><i></i></div><button id="mAct">⚔️</button>
<div id="mGrp"><button data-g="0">${TL('Tümü','All')}<small></small></button><button data-g="1">I<small></small></button><button data-g="2">II<small></small></button><button data-g="3">III<small></small></button></div>
<div id="mCmd"><button data-m="takip"><b>👣</b>${TL('Takip','Follow')}</button><button data-m="hucum"><b>⚔️</b>${TL('Hücum','Charge')}</button><button data-m="pusu"><b>🌲</b>${TL('Pusu','Ambush')}</button><button data-m="bekle"><b>✋</b>${TL('Bekle','Hold')}</button><button data-m="kale"><b>🏰</b>${TL('Kaleye','Castle')}</button></div>
<div id="mSide"><button id="mTow" style="display:none"><b>💣</b><span>${TL('Bağla','Hitch')}</span></button><button id="mRide"><b>🐎</b><span>${TL('Bin','Mount')}</span></button><button id="mWalk" style="display:none"><b>🐾</b><span>${TL('Adım','Walk')}</span></button><button id="mShop"><b>🔨</b>${TL('Kale','Castle')}</button><button id="mArmyB"><b>🐎</b>${TL('Ordu','Army')}</button><button id="mDuel" style="display:none"><b>⚔️</b>${TL('Arena','Arena')}</button><button id="mEye"><b>👁️</b><span>${TL('Bölük','Squad')}</span></button></div>
<button id="mMenu">☰</button><div id="mTip"></div><div id="mGuide"><b></b><span></span><button>✕</button></div><div id="mLes"><div class="h"><b></b><i></i></div><p class="t"></p><p class="x"></p><button class="nx"></button></div><div id="mFinger"><span>👉</span><b></b></div><div id="mGArr"><svg viewBox="0 0 44 44"><path d="M22 3 L38 36 L22 28 L6 36 Z" fill="#ffd36a" stroke="#3a2a08" stroke-width="2"/></svg><span></span></div>`;
document.body.append(UI);
let tipT=0;function tip(m,s=3){const e=$('mTip');e.textContent='';String(m).split('{au}').forEach((t,i)=>{if(i){const c=document.createElement('i');c.className='au';e.append(c)}e.append(t)});e.style.opacity=1;tipT=s}
function feed(m){const f=$('mFeed'),d=document.createElement('div');d.textContent=m;f.prepend(d);while(f.children.length>5)f.lastChild.remove();setTimeout(()=>d.remove(),9000)}

// ---------- the world ----------
const cv=$('game');cv.style.display='block';
makeScene(cv,SMALL);const {renderer,scene,camera,sun}=S;
makeGround();makeNodes();makeCastles();makeArena();makeZone();makeFx();makeClutter();makeCannons();
// the weapon caches: where they stand and what they hold comes from this match's seed, so it changes every match
const SITES=makeSites(seed),WR=rng((seed^0x77aa)>>>0);
const LMK=makeLandmarks(seed,SITES);for(const f of LMK.fires)fireAdd(f.x,f.z,1e7,.7);
addTowerChests(SITES,LMK.list.filter(o=>o.kind==='kule'),seed);const CHESTS=SITES.flatMap(o=>o.chests);makeSiteMeshes(SITES,V);
// the hidden field cannons, waiting under their tarps for whoever finds them
const GUNCACHE=CHESTS.filter(c=>c.k==='top').map(c=>({c,x:c.x,z:c.z,a:c.a,wh:0,hx:null,hz:null}));
// nothing grows inside a ruin or in front of its openings: every way in stays open
clearNodes(n=>{if(n.t===5)return false;for(const o of LMK.list)if(Math.hypot(n.x-o.x,n.z-o.z)<o.r+(n.t<2?1:2)*n.s+1)return true;for(const o of SITES){const d=Math.hypot(n.x-o.x,n.z-o.z);if(d>22)continue;const l=o.L(n.x,n.z),m=(n.t<2?.6:1.5)*n.s+1.5;
  if(o.kind==='kale'&&Math.abs(l.x)<8+m&&Math.abs(l.z)<8+m)return true;if(o.kind==='ev'&&Math.abs(l.x)<4.6+m&&Math.abs(l.z)<3.6+m)return true;if(o.kind==='harabe'&&d<7+m)return true;if(o.kind==='gizli'&&d<(o.chests.some(c=>c.k==='top')?4.6:1.4)+m)return true;
  for(const G of o.gates){const ax=G.out[0],az=G.out[1],bx=G.in[0],bz=G.in[1],dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz,t=clamp(((l.x-ax)*dx+(l.z-az)*dz)/L2,-1.2,1),px=ax+dx*t,pz=az+dz*t;if(Math.hypot(l.x-px,l.z-pz)<m+2.4)return true}}
  for(const C of S.castles){if(Math.abs(n.x-C.x)>CW+14||Math.abs(n.z-C.z)>CW+14)continue;const l=localIn(C,n.x,n.z);if(Math.abs(l.x)<5+n.s*1.4&&l.z>CW-2&&l.z<CW+11)return true}return false});
let HORSE=null;
const MAPN=SMALL?256:384,MAPI=mapImage(MAPN);
// a phone held upright sees a narrow strip: widen the view so the field around the commander still shows
const fitCam=()=>{camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?Math.min(78,55/Math.pow(camera.aspect,.55)):55;camera.updateProjectionMatrix()};fitCam();
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight,false);fitCam()});
const loading=document.createElement('div');loading.style.cssText='position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0d1a26;font:700 18px Georgia,serif;color:#ffd98a;z-index:9';loading.textContent=TL('Kaleler hazırlanıyor…','Getting the castles ready…');document.body.append(loading);
try{await Promise.all(['sovalye','okcu','binici','atliokcu'].map(k=>loadChr(scene,k,V)))}catch(e){console.warn(e)}
try{HORSE=await loadHorses(scene,110,V)}catch(e){console.warn(e)}
loading.remove();
for(const c of CS)castleLook(c.k,new THREE.Color('#d8d2c4'),false);

// ---------- units ----------
const uid=(pi,k)=>pi*64+k;
const unitStats=(p,u)=>UNIT[u.k===0?p.cmd:u.w];
// weapon level 1..10: the better of what the castle smithy gives the whole army and what this man found
const wLv=(p,u)=>Math.max(1+p.lv.s,u.wl||1),wMul=(p,u)=>1+.12*(wLv(p,u)-1),bLv=(p,u)=>Math.max(1+p.lv.s,u.bl||1),bMul=(p,u)=>1+.13*(bLv(p,u)-1);
// shooting or cutting: a man who has just shot keeps his crossbow in his hands for a moment
const aiming=u=>(u.rngT||-9)>0;     // once he has shot, the crossbow stays in his hands until he draws the sword
function newUnit(p,k,w,h,x,z){const T=UNIT[k===0?p.cmd:w],mhp=T.hp+(h?HORSE_HP:0);return{p:p.ix,k,id:uid(p.ix,k),w:'kilic',horse:h,x,z,y:groundAt(x,z),a:0,hp:mhp,mhp,wl:1,bl:1,g:k===0?0:k<=4?1:k<=7?2:3,dead:false,act:null,cd:0,mv:0,flash:0,kx:0,kz:0,ph:R(),tgt:null,coat:COATS[(p.ix*11+k)%COATS.length]}}
function spawnArmy(p){const Cc=S.castles[p.home];if(!Cc)return;p.units=[];const y=Cc.yard;
  const c0=newUnit(p,0,null,false,y.x,y.z);c0.a=Cc.a;p.units.push(c0);
  // the commander sets out with three men on foot; more are hired at the castle
  p.army.slice(0,START_MEN).forEach((a,i)=>{const ang=(i/START_MEN)*6.283+.5,r=3.2;const u=newUnit(p,i+1,a.w,false,y.x+Math.cos(ang)*r,y.z+Math.sin(ang)*r);u.a=Cc.a;if(a.g)u.g=a.g;p.units.push(u)});
  // two horses tied in the stable; buy more there. Nobody starts mounted
  p.hs=Cc.stable.slice(0,START_HORSES).map((sl,i)=>mkHorse(p,i,sl.x,sl.z,sl.a))}
// ---------- horses: they live in the castle stable; a soldier walks to one to mount, and a horse left behind walks home ----------
function mkHorse(p,i,x,z,a){return{i,x,z,a,y:groundAt(x,z),rider:null,want:null,mv:0,ph:Math.random(),coat:COATS[(p.ix*7+i)%COATS.length]}}
function mount(p,u,h){if(!u||!h)return;h.rider=u.k;h.want=null;u.horse=true;u.hi=h.i;u.wantH=null;u.mhp+=HORSE_HP;u.hp+=HORSE_HP;u.coat=h.coat;if(started)snd('kisne2',u.x,u.z,40,.7)}
function dismount(p,u){const h=p.hs.find(o=>o.rider===u.k);u.horse=false;u.hi=null;u.mhp-=HORSE_HP;u.hp=Math.max(1,Math.min(u.hp,u.mhp));if(h){h.rider=null;h.x=u.x+Math.cos(u.a)*1.7;h.z=u.z-Math.sin(u.a)*1.7;h.a=u.a;h.rest=gtime()+3}}
const tied=(q,h)=>q.castles.some(k=>!CS[k].ruined&&Math.abs(CASTLES[k].x-h.x)<CW+2&&Math.abs(CASTLES[k].z-h.z)<CW+2);
function foeHorse(p,x,z,r){let best=null,bd=r;for(const q of PL){if(q===p)continue;for(const h of q.hs){if(h.rider!=null||h.want!=null||h.call!=null||tied(q,h))continue;const d=Math.hypot(h.x-x,h.z-z);if(d<bd){bd=d;best={h,q}}}}return best}
function stealHorse(p,q,h){const k=q.hs.indexOf(h);if(k>=0)q.hs.splice(k,1);const old=h.i;let i=0;while(p.hs.some(o=>o.i===i))i++;h.i=i;h.tx=h.tz=null;p.hs.push(h);send('steal',{p:q.ix,i:old,by:p.ix})}
function freeHorse(p,x,z,r){let best=null,bd=r;for(const h of p.hs){if(h.rider!=null||h.want!=null||h.call!=null)continue;const d=Math.hypot(h.x-x,h.z-z);if(d<bd){bd=d;best=h}}return best}
function horseTick(p,dt){const C0=p.home!=null&&!CS[p.home].ruined?S.castles[p.home]:null;
  for(const h of p.hs){if(h.rider!=null){const r=p.units.find(o=>o.k===h.rider);if(!r||r.dead||!r.horse){h.rider=null;h.rest=gtime()+2}else{h.x=r.x;h.z=r.z;h.a=r.a;h.y=r.y;h.mv=r.mv;continue}}
    h.mv=0;
    // a called horse gallops to the commander and he swings up into the saddle
    if(h.call!=null){const w=p.units.find(o=>o.k===h.call);if(!w||w.dead||w.horse){h.call=null}else{const g=siteVia(h,viaGate(h,{x:w.x,z:w.z})),dx=g.x-h.x,dz=g.z-h.z,d=Math.hypot(dx,dz);if(Math.hypot(w.x-h.x,w.z-h.z)<2.4){h.call=null;mount(p,w,h);if(p===ME)tip(TL('Atına bindin','Mounted'),1.2);continue}
      const st=Math.min(d,11*dt),ox=h.x,oz=h.z;h.x+=dx/d*st;h.z+=dz/d*st;h.a+=angD(h.a,Math.atan2(dx,dz))*Math.min(1,dt*6);collide(h,.9);h.mv=Math.hypot(h.x-ox,h.z-oz)/dt;h.y=groundAt(h.x,h.z);continue}}
    if(h.want!=null){const w=p.units.find(o=>o.k===h.want);if(!w||w.dead||w.wantH!==h.i)h.want=null;continue}
    const C=h.st!=null&&CS[h.st].owner===p.ix&&!CS[h.st].ruined?S.castles[h.st]:C0;
    if(!tied(p,h)){let run=null;for(const q of PL){if(q===p||q.out)continue;for(const o of q.units){if(o.dead||o.mv<3.6)continue;const d=Math.hypot(o.x-h.x,o.z-h.z);if(d<10){run=o;break}}if(run)break}
      if(run){h.flee=gtime()+2.2;h.fx=h.x-run.x;h.fz=h.z-run.z}if(h.flee>gtime()){const l=Math.hypot(h.fx,h.fz)||1,ox=h.x,oz=h.z;h.x+=h.fx/l*9*dt;h.z+=h.fz/l*9*dt;h.a+=angD(h.a,Math.atan2(h.fx,h.fz))*Math.min(1,dt*6);collide(h,.9);h.mv=Math.hypot(h.x-ox,h.z-oz)/dt;h.y=groundAt(h.x,h.z);continue}}
    if(!C||gtime()<(h.rest||0))continue;
    const sl=C.stable[h.i%10],g=viaGate(h,{x:sl.x,z:sl.z}),dx=g.x-h.x,dz=g.z-h.z,d=Math.hypot(dx,dz);if(d>.6){const st=Math.min(d,3.4*dt);const ox=h.x,oz=h.z;h.x+=dx/d*st;h.z+=dz/d*st;h.a+=angD(h.a,Math.atan2(dx,dz))*Math.min(1,dt*5);collide(h,.9);h.mv=Math.hypot(h.x-ox,h.z-oz)/dt}else h.a+=angD(h.a,sl.a)*Math.min(1,dt*2);h.y=groundAt(h.x,h.z)}}
const unitById=id=>{const p=PL[Math.floor(id/64)];return p&&p.units.find(u=>u.id===id)};

// ---------- collisions: trees, rocks, castle walls ----------
function segPush(u,x1,z1,x2,z2,r){const dx=x2-x1,dz=z2-z1,l2=dx*dx+dz*dz||1e-9,t=clamp(((u.x-x1)*dx+(u.z-z1)*dz)/l2,0,1),cx=x1+dx*t,cz=z1+dz*t,ex=u.x-cx,ez=u.z-cz,d=Math.hypot(ex,ez);if(d<r){if(d<1e-4){u.x+=r;return}u.x=cx+ex/d*r;u.z=cz+ez/d*r}}
function collide(u,R0){
  const jp=u.jumpT>0;nodesNear(u.x,u.z,4,n=>{if(n.hp<=0||n.t===5||(jp&&n.t===2&&n.s<1.25))return;const r=(n.t<2?.55*n.s:1.4*n.s)+R0,dx=u.x-n.x,dz=u.z-n.z,d=Math.hypot(dx,dz);if(d<r&&d>1e-4){u.x=n.x+dx/d*r;u.z=n.z+dz/d*r}});
  for(const c of S.castles){if(Math.abs(c.x-u.x)>CW+8||Math.abs(c.z-u.z)>CW+8)continue;const rn=CS[c.k].ruined;for(const s of c.segs){if(rn&&s[5])continue;segPush(u,s[0],s[1],s[2],s[3],s[4]+R0)}if(rn)for(const s of c.rsegs){if(jp&&s[0]===s[2]&&s[4]<1.7)continue;segPush(u,s[0],s[1],s[2],s[3],s[4]+R0)}}
  for(const o of SITES){if(!o.segs.length||Math.abs(o.x-u.x)>13||Math.abs(o.z-u.z)>13)continue;for(const s of o.segs)segPush(u,s[0],s[1],s[2],s[3],s[4]+R0)}
  for(const o of LMK.list){if(Math.abs(o.x-u.x)>o.r+4||Math.abs(o.z-u.z)>o.r+4)continue;for(const s of o.segs)segPush(u,s[0],s[1],s[2],s[3],s[4]+R0)}
  if(ARENA.segs&&Math.abs(u.x-ARENA.x)<ARENA.R+8&&Math.abs(u.z-ARENA.z)<ARENA.R+8){const d=Math.hypot(u.x-ARENA.x,u.z-ARENA.z);if(d>ARENA.r-4&&d<ARENA.R+6||d<4)for(const s of ARENA.segs)segPush(u,s[0],s[1],s[2],s[3],s[4]+R0)}
  const b=HALF-40;u.x=clamp(u.x,-b,b);u.z=clamp(u.z,-b,b)}

// ---------- network ----------
const NET={ch:null,on:false};const solo=!A.sb||humans.length<2;
if(!solo){try{NET.ch=A.sb.channel('mdn-'+A.room,{config:{broadcast:{self:false}}});
  const on=(ev,f)=>NET.ch.on('broadcast',{event:ev},({payload})=>{try{f(payload||{})}catch(e){console.warn(e)}});
  on('s',onState);on('h',m=>{const u=unitById(m.u);if(u&&PL[u.p].local)hurt(u,+m.d||0,PL[m.by]||null,+m.kx||0,+m.kz||0)});on('ch',m=>{const c=CS[m.c];if(c&&castleLocal(c))hurtCastle(c,+m.d||0,PL[m.by]||null)});
  on('claim',m=>{if(iAmHost())claim(+m.c,+m.p,gtime()<SETUP_T+6)});on('own',m=>{if(Array.isArray(m.o)&&gtime()<SETUP_T+4)m.o.forEach((o,k)=>{if(o!==CS[k].owner)setOwner(k,o)})});
  on('k',m=>{const k=PL[m.by];if(k&&k.local){k.gold+=m.c?CMD_G:KILL_G;if(m.c)k.kills++;if(k===ME)tip(m.c?TL(`Komutan yenildi! +${CMD_G} altın`,`Commander down! +${CMD_G} gold`):`+${KILL_G} {au}`,1.5)}});
  on('lt',m=>{const c=CS[m.c];if(c){c.gold=0;c.wpn=0;chestDirty=true}});on('tb',m=>{shellAdd(m.x0,m.y0,m.z0,m.x1,m.z1,m.d,(x,z)=>{craterAdd(x,z,m.r||2.6);if(m.f)fireAdd(x,z,m.f);landFx(x,z)},m.ap);snd('top',m.x0,m.z0,260,1)});on('steal',m=>{const q=PL[m.p];if(q&&q.local){const k=q.hs.findIndex(h=>h.i===m.i);if(k>=0)q.hs.splice(k,1)}});on('wt',m=>{const o=SITES[m.i],c=o&&o.chests[m.j|0];if(c)c.taken=true});on('cg',m=>{if(Array.isArray(m.g)&&!iAmHost())m.g.forEach((g,k)=>{CS[k].gold=g});chestDirty=true});
  on('dr',m=>{const id=+m.i;if(!drops.some(d=>d.id===id))drops.push({id,x:+m.x,z:+m.z,lv:clamp(m.lv|0,1,10),t:0,k:m.k==='a'?'a':'k'})});on('dp',m=>{const k=drops.findIndex(d=>d.id===+m.i);if(k>=0)drops.splice(k,1)});
  on('cap',m=>{const p=PL[m.o];if(p&&CS[m.c]&&CS[m.c].owner!==m.o)takeCastle(+m.c,p)});
  on('cr',m=>{ruin(+m.c,PL[m.by]||null)});on('ah',m=>{const c=CS[m.c];if(c&&castleLocal(c))hurtArcher(m.c,m.i|0,+m.d||0,PL[m.by]||null)});on('ad',m=>{const c=CS[m.c];if(c&&c.ah)c.ah[m.i|0]=0});on('ar',m=>{const c=CS[m.c];if(c&&c.ah)c.ah[m.i|0]=ARCH_HP});on('f',m=>{bolts.push({x:+m.x,y:+m.y,z:+m.z,dx:+m.dx,dz:+m.dz,dy:+m.dy,t:0,vis:true})});on('out',m=>{const p=PL[m.p];if(p&&!p.local)eliminate(p)});
  on('rq',()=>{if(iAmHost()&&started)send('sy',worldSync())});
  on('dv',m=>{const a=PL[m.a],b=PL[m.b];if(!a||!b||DUEL)return;if(b===ME)duelInvite(a,!!m.army);else if(b.bot&&iAmHost())setTimeout(()=>{if(DUEL)return;if(Math.random()<.75){send('dd',{a:a.ix,b:b.ix,army:!!m.army});startDuel(a.ix,b.ix,!!m.army)}else send('dr',{a:a.ix,b:b.ix,ok:0})},1500)});
  on('dr',m=>{if(m.a===ME.ix&&!m.ok)tip(TL(`${PL[m.b].name} düelloyu kabul etmedi`,`${PL[m.b].name} declined the duel`),2.5)});
  on('ag',m=>{if(!ARM)armBegin(+m.t0||gtime())});on('av',m=>armVote(m));on('af',m=>{if(Array.isArray(m.ids))armFight(m)});
  on('dd',m=>{if(PL[m.a]&&PL[m.b])startDuel(m.a|0,m.b|0,!!m.army)});on('dx',m=>{if(DUEL&&PL[m.l])duelOver(PL[m.l],true)});on('sy',m=>{if(REJ&&!REJ.synced)applySync(m)});
  NET.ch.subscribe(s=>{if(s==='SUBSCRIBED')NET.on=true})}catch(e){console.warn(e)}}
const send=(ev,payload)=>{if(NET.on)try{NET.ch.send({type:'broadcast',event:ev,payload})}catch(e){}};
// ---------- dropping out and coming back ----------
// this screen keeps its own commander, army and gold on the device every two seconds; after a crash or a refresh the player comes back to them
const REJ=A.rejoin&&!solo?{st:A.rejoin,synced:false,tries:0}:null,GRACE=120000;
function saveMatch(){if(solo||ended||ME.out||!started)return;try{
  const st={gold:Math.round(ME.gold),lv:[ME.lv.s,ME.lv.z,ME.lv.k],kills:ME.kills,home:ME.home,ch:ME.cmdHorse,army:ME.army,colI:ME.colI,
    u:ME.units.map(o=>[o.k,+o.x.toFixed(1),+o.z.toFixed(1),Math.round(o.hp),o.mhp,o.horse?1:0,o.wl||1,o.bl||1,o.g||0,o.dead?1:0,o.hi??-1]),hs:ME.hs.map(h=>[h.i,+h.x.toFixed(1),+h.z.toFixed(1),h.rider??-1]),gn:ME.guns.map(g=>[g.i,+g.x.toFixed(1),+g.z.toFixed(1),+g.a.toFixed(2),Math.round(g.hp),g.g||1]),resp:ME.respawn?Math.max(0,ME.respawn-gtime()):0};
  localStorage.setItem('cephe_mac',JSON.stringify({at:Date.now(),id:A.id,m:{room:A.room,players:A.players,big:true,seed:A.seed,t0:A.t0},st}))}catch(e){}}
function dropMatch(){try{localStorage.removeItem('cephe_mac')}catch(e){}}
function worldSync(){return{o:CS.map(c=>c.owner),hp:CS.map(c=>Math.round(c.hp)),ru:CS.filter(c=>c.ruined).map(c=>c.k),g:CS.map(c=>c.gold|0),wt:CHESTS.filter(c=>c.taken).map(c=>[c.i,c.j]),dr:drops.map(d=>[d.id,+d.x.toFixed(1),+d.z.toFixed(1),d.lv,d.k]),out:PL.filter(p=>p.out).map(p=>p.ix)}}
function applySync(m){if(!REJ||REJ.synced||!Array.isArray(m.o))return;REJ.synced=true;
  for(const k of m.ru||[])if(CS[k]&&!CS[k].ruined)ruin(k,null);
  m.o.forEach((o,k)=>{if(!CS[k])return;const ow=o==null||!PL[o]?null:o;if(CS[k].owner!==ow)setOwner(k,ow);if(m.hp&&m.hp[k]!=null)CS[k].hp=+m.hp[k];if(m.g&&m.g[k]!=null)CS[k].gold=+m.g[k]});chestDirty=true;
  for(const[i,j]of m.wt||[]){const o=SITES[i],c=o&&o.chests[j|0];if(c)c.taken=true}
  drops.length=0;for(const d of m.dr||[])drops.push({id:+d[0],x:+d[1],z:+d[2],lv:clamp(d[3]|0,1,10),t:0,k:d[4]==='a'?'a':'k'});
  for(const i of m.out||[])if(PL[i]&&PL[i]!==ME&&!PL[i].out)eliminate(PL[i]);
  if(ME.home!=null&&CS[ME.home].owner!==ME.ix){ME.home=ME.castles[0]??null}
  tip(TL('Maça geri döndün! Ordun ve altının seni bekliyordu.','You are back in the match: your army and gold were waiting for you.'),4)}
function restoreMe(st){ME.gold=+st.gold||0;if(Array.isArray(st.lv))[ME.lv.s,ME.lv.z,ME.lv.k]=st.lv.map(v=>clamp(v|0,0,3));ME.kills=st.kills|0;ME.cmdHorse=!!st.ch;if(Array.isArray(st.army))ME.army=st.army.map(a=>({w:'kilic',h:!!a.h,g:clamp(a.g|0,1,3)}));if(st.colI>=0&&st.colI<PAL.length){ME.colI=st.colI;ME.col=PAL[st.colI]}
  if(st.home!=null&&CS[st.home]){ME.home=st.home;if(CS[st.home].owner==null)setOwner(st.home,ME.ix)}
  ME.hs=(st.hs||[]).map(r=>{const h=mkHorse(ME,r[0],r[1],r[2],0);return h});
  ME.units=(st.u||[]).map(r=>{const u=newUnit(ME,r[0],'kilic',false,r[1],r[2]);u.hp=+r[3]||1;u.mhp=+r[4]||u.mhp;u.wl=r[6]||1;u.bl=r[7]||1;if(r[0]>0)u.g=clamp(r[8]|0,1,3);if(r[9]){u.dead=true;u.dieT=gtime()-20}
    if(r[5]&&r[10]>=0){const h=ME.hs.find(o=>o.i===r[10]);if(h){h.rider=u.k;u.horse=true;u.hi=h.i;u.coat=h.coat}else{u.mhp=Math.max(1,u.mhp-HORSE_HP);u.hp=Math.min(u.hp,u.mhp)}}else if(r[5]){u.mhp=Math.max(1,u.mhp-HORSE_HP);u.hp=Math.min(u.hp,u.mhp)}return u}).sort((a,b)=>a.k-b.k);
  ME.guns=(st.gn||[]).map(r=>{const g=mkGun(ME,r[0],r[1],r[2],r[3],r[5]||1);g.hp=r[4];return g});
  if(ME.units[0]&&ME.units[0].dead)ME.respawn=gtime()+(+st.resp||5)}
function packPlayer(p){const u=[];for(const o of p.units)u.push([o.k,+o.x.toFixed(1),+o.z.toFixed(1),+o.a.toFixed(2),Math.round(o.hp),o.mhp,(o.horse?1:0)|(o.dead?4:0)|(o.act?8:0)|(o.mv>.6?16:0)|(o.hid?32:0)|(aiming(o)?64:0)|(o.mv>3.6?128:0)|(o.jumpT>0?256:0),o.wl||1,o.bl||1]);
  return{p:p.ix,c:p.cmd,g:Math.round(p.gold),lv:[p.lv.s,p.lv.z,p.lv.k],u,ci:p.colI,k:p.kills,h:p.home,hs:p.hs.map(o=>[o.i,+o.x.toFixed(1),+o.z.toFixed(1),+o.a.toFixed(2),o.rider??-1,o.mv>.5?1:0]),gn:p.guns.map(g=>[g.i,+g.x.toFixed(1),+g.z.toFixed(1),+g.a.toFixed(2),Math.round(g.hp),g.hx!=null?+g.hx.toFixed(1):null,g.hz!=null?+g.hz.toFixed(1):null]),cs:p.castles.map(k=>[k,Math.round(CS[k].hp)])}}
function netTick(fast){if(!NET.on)return;const ps=[];for(const p of PL)if(p.local&&(!p.bot||fast))ps.push(packPlayer(p));if(iAmHost()&&fast)ps.push({p:-1,cs:CS.filter(c=>c.owner==null).map(c=>[c.k,Math.round(c.hp)])});if(ps.length)send('s',{ps})}
function onState(m){for(const s of m.ps||[]){if(s.p===-1){for(const[k,hp]of s.cs||[])if(CS[k]&&!castleLocal(CS[k]))CS[k].hp=hp;continue}
  const p=PL[s.p];if(!p||p.local)continue;p.seen=Date.now();if(p.gone){p.gone=false;feed(TL(`${p.name} maça geri döndü`,`${p.name} is back`))}p.cmd=s.c;p.gold=s.g;[p.lv.s,p.lv.z,p.lv.k]=s.lv||[0,0,0];p.kills=s.k|0;if(s.ci>=0&&s.ci<PAL.length&&p.colI!==s.ci){p.colI=s.ci;p.col=PAL[s.ci];for(const k of p.castles)castleLook(k,p.col,CS[k].ruined)}
  if(Array.isArray(s.hs)){const old=p.hs;p.hs=s.hs.map(r=>{const o=old.find(h=>h.i===r[0])||mkHorse(p,r[0],r[1],r[2],r[3]);o.tx=r[1];o.tz=r[2];o.ta=r[3];o.rider=r[4]<0?null:r[4];o.mv=r[5]?3:0;return o})}
  if(Array.isArray(s.gn)){const old=p.guns;p.guns=s.gn.map(r=>{const o=old.find(g=>g.i===r[0])||mkGun(p,r[0],r[1],r[2],r[3],1);o.tx=r[1];o.tz=r[2];o.ta=r[3];o.hp=r[4];o.hx=r[5];o.hz=r[6];return o})}
  if(s.h!=null&&p.home==null)p.home=s.h;for(const[k,hp]of s.cs||[])if(CS[k]&&CS[k].owner===p.ix)CS[k].hp=hp;
  for(const r of s.u||[]){let u=p.units.find(o=>o.k===r[0]);if(!u){u=newUnit(p,r[0],'kilic',!!(r[6]&1),r[1],r[2]);p.units.push(u)}
    u.tx=r[1];u.tz=r[2];u.ta=r[3];u.hp=r[4];u.mhp=r[5];u.horse=!!(r[6]&1);u.w=r[0]?'kilic':null;if(r[6]&4&&!u.dead){u.dead=true;u.dieT=gtime()}else if(!(r[6]&4))u.dead=false;
    if(r[6]&8&&!u.act)u.act={t:0,dur:.6,remote:true,v:(u.sw=(u.sw|0)^1)};u.rmv=!!(r[6]&16);u.rfast=!!(r[6]&128);if(r[6]&256&&!(u.jumpT>0))u.jumpT=.62;u.hid=!!(r[6]&32);u.wl=r[7]||1;u.bl=r[8]||1;u.rngT=r[6]&64?gtime():-9}}}

// ---------- the Arena Final ----------
// when four (or fewer) commanders are left, the Arena Final opens: each comes into the arena and votes how it is fought —
// everyone for himself or two against two, with swords, crossbows, cannons or anything. When all have voted (or a minute is up)
// everyone left is brought onto the sand, on foot, with equal weapons; whoever falls is out, the last one (or the last team) wins
let ARM=null;const ARM_T=60;
const mates=(a,b)=>!!(ARM&&ARM.phase==='fight'&&ARM.teams&&a!==b&&ARM.teams[a]!=null&&ARM.teams[a]===ARM.teams[b]);
const ARMF=()=>!ME.out&&armW(ME)!=null,armW=p=>ARM&&ARM.phase==='fight'&&ARM.members.includes(p.ix)?ARM.w:null;
const armOpen=()=>!TUT&&started&&!ARM&&alivePlayers().length<=4&&alivePlayers().length>=2;
const AF={tek:TL('Herkes tek','Every man for himself'),takim:TL('2v2 takım','2 v 2 teams')},AW={kilic:TL('⚔️ Kılıç','⚔️ Swords'),ok:TL('🏹 Ok','🏹 Crossbows'),top:TL('💣 Top','💣 Cannons'),serbest:TL('🎲 Serbest','🎲 Anything')};
function armBegin(t0){if(ARM)return;ARM={phase:'vote',t0,votes:{},members:alivePlayers().map(p=>p.ix)};feed(TL('🏟️ ARENA FİNALİ! Son komutanlar arenada oylayıp savaşacak','🏟️ ARENA FINAL! The last commanders vote and fight in the arena'));
  tip(TL('🏟️ ARENA FİNALİ! Haritanın ortasındaki arenaya git, girince nasıl savaşılacağını oyla. 1 dakika sonra herkes arenaya alınır.','🏟️ ARENA FINAL! Go to the arena in the middle of the map; inside, vote how to fight. In 1 minute everyone is brought in.'),8);
  if(iAmHost())for(const p of alivePlayers())if(p.bot)setTimeout(()=>{if(ARM&&ARM.phase==='vote'){const v={p:p.ix,f:Math.random()<.5||alivePlayers().length!==4?'tek':'takim',w:['kilic','ok','top','serbest'][Math.floor(Math.random()*4)]};send('av',v);armVote(v)}},2000+Math.random()*6000)}
function armVote(v){if(!ARM||ARM.phase!=='vote'||!PL[v.p])return;ARM.votes[v.p]={f:v.f==='takim'?'takim':'tek',w:AW[v.w]?v.w:'serbest'};if(panel&&panel.armV)panel.armV()}
function armTally(){const al=alivePlayers(),c={f:{},w:{}};for(const p of al){const v=ARM.votes[p.ix];if(!v)continue;c.f[v.f]=(c.f[v.f]||0)+1;c.w[v.w]=(c.w[v.w]||0)+1}
  const top=(o,d)=>{let b=d,bn=0;for(const k in o)if(o[k]>bn||(o[k]===bn&&Math.random()<.5)){b=k;bn=o[k]}return b};let f=top(c.f,'tek');if(f==='takim'&&al.length!==4)f='tek';return{f,w:top(c.w,'serbest')}}
// host: start when every commander left has voted, or the minute is up
function armHost(){if(!ARM||ARM.phase!=='vote'||!iAmHost())return;const al=alivePlayers(),all=al.every(p=>ARM.votes[p.ix]);if(!all&&gtime()-ARM.t0<ARM_T)return;
  const {f,w}=armTally(),ids=al.map(p=>p.ix);let teams=null;if(f==='takim'){const sh=ids.slice().sort(()=>Math.random()-.5);teams={};sh.forEach((ix,i)=>teams[ix]=i<2?0:1)}const m={f,w,ids,teams};send('af',m);armFight(m)}
function armFight(m){if(!ARM||ARM.phase==='fight')ARM=ARM||{votes:{}};ARM.phase='fight';ARM.f=m.f;ARM.w=m.w;ARM.members=m.ids.slice();ARM.teams=m.teams||null;ARM.t1=gtime();if(panel&&panel.armV)closePanel();
  feed(TL(`🏟️ Final başladı: ${AF[m.f]} · ${AW[m.w]}`,`🏟️ The final begins: ${AF[m.f]} · ${AW[m.w]}`));
  const n=m.ids.length;m.ids.forEach((ix,i)=>{const p=PL[ix];if(!p||!p.local)return;const order=m.teams?[0,2,1,3]:[0,1,2,3],slot=m.teams?(m.teams[ix]*2+m.ids.filter(j=>m.teams[j]===m.teams[ix]).indexOf(ix)):i,a=(m.teams?(m.teams[ix]?Math.PI:0)+(slot%2?.35:-.35):slot/n*Math.PI*2),R0=m.w==='top'?ARENA.r-21:ARENA.r-12;
    const x=ARENA.x+Math.cos(a)*R0,z=ARENA.z+Math.sin(a)*R0,c=p.units[0];if(!c)return;p.cmdHorse=false;for(const u of p.units)if(u.horse)dismount(p,u);for(const h of p.hs){h.call=null;h.want=null}
    c.dead=false;c.hp=c.mhp;c.x=x;c.z=z;c.y=groundAt(x,z);c.a=Math.atan2(ARENA.x-x,ARENA.z-z);c.act=null;c.rngT=-9;p.respawn=0;
    if(p.G)for(let g=1;g<=3;g++)p.G[g]={mode:'bekle',goal:null};
    if(m.w==='top'){let gi=0;while(p.guns.some(g=>g.i===gi))gi++;const g=mkGun(p,gi,x+Math.cos(a)*2.2,z+Math.sin(a)*2.2,c.a,1);g.cd=2;p.guns.push(g);c.x=g.x-Math.sin(g.a)*2.3;c.z=g.z-Math.cos(g.a)*2.3;if(p===ME){VIEW=0;enterGun(g)}}
    if(p===ME){VIEW=0;closePanel();cy=c.a+Math.PI;tip(TL(`⚔️ ARENA! ${AF[m.f]} · ${AW[m.w]}. Son kalan kazanır!`,`⚔️ ARENA! ${AF[m.f]} · ${AW[m.w]}. Last one standing wins!`),4);SES.para&&SES.para()}})}
// the voting card: opens by itself when you walk onto the sand (or with the Arena button)
function armPanel(){if(!ARM||ARM.phase!=='vote'||ME.out)return;const al=alivePlayers(),mine=ARM.votes[ME.ix]||{};let f=mine.f||'tek',w=mine.w||'kilic';
  const pn=mkPanel(`<h2>🏟️ ${TL('Arena Finali: oyla','Arena Final: vote')}</h2><p id="mAvT"></p><p style="margin:4px 0 2px;font-weight:700">${TL('Nasıl?','How?')}</p><div class="mShop" id="mAvF" style="grid-template-columns:1fr 1fr"></div><p style="margin:6px 0 2px;font-weight:700">${TL('Hangi silahla?','Which weapon?')}</p><div class="mShop" id="mAvW"></div><div id="mAvL" style="font-size:12px;margin:6px 0"></div><button class="go" id="mAvGo">${TL('Oyumu ver','Cast my vote')}</button>`);
  const draw=()=>{const F=pn.querySelector('#mAvF'),W=pn.querySelector('#mAvW');F.textContent='';W.textContent='';
    for(const k of['tek','takim']){const b=document.createElement('button');b.className='mCard'+(f===k?' ok':'');b.style.minHeight='60px';b.innerHTML=`<span class="ic" style="font-size:24px">${k==='tek'?'👤':'👥'}</span><b>${AF[k]}</b>`;b.disabled=k==='takim'&&al.length!==4;b.onclick=()=>{f=k;draw()};F.append(b)}
    for(const k of['kilic','ok','top','serbest']){const b=document.createElement('button');b.className='mCard'+(w===k?' ok':'');b.style.minHeight='60px';b.innerHTML=`<span class="ic" style="font-size:24px">${AW[k].split(' ')[0]}</span><b>${AW[k].split(' ').slice(1).join(' ')}</b>`;b.onclick=()=>{w=k;draw()};W.append(b)}
    pn.querySelector('#mAvL').innerHTML=al.map(p=>{const v=ARM.votes[p.ix];return `<span style="color:#${p.col.getHexString()}">${p===ME?TL('Sen','You'):p.name}</span>: ${v?AF[v.f]+' · '+AW[v.w]:'…'}`}).join('<br>')};
  pn.querySelector('#mAvGo').onclick=()=>{const v={p:ME.ix,f,w};send('av',v);armVote(v);tip(TL('Oyun verildi. Herkes oy verince ya da süre bitince final başlar.','Vote cast. The final starts when everyone has voted or the time is up.'),3);draw()};
  panel.armV=draw;panel.draw=()=>{const left=Math.max(0,Math.ceil(ARM_T-(gtime()-ARM.t0)));const e=pn.querySelector('#mAvT');if(e)e.textContent=TL(`Kalan süre: ${left} sn · ${Object.keys(ARM.votes).length}/${al.length} oy`,`Time left: ${left} s · ${Object.keys(ARM.votes).length}/${al.length} votes`)};draw()}
// ---------- the Great Arena: when few commanders are left, they can call each other out to a duel there ----------
// one duel at a time. Commander alone, or commander with his army. Whoever loses the duel is out of the match; the winner takes 250 gold
let DUEL=null;const inDuel=p=>DUEL&&(p.ix===DUEL.a||p.ix===DUEL.b);
const duelOk=()=>false&&!TUT&&started&&!DUEL&&alivePlayers().length<=4&&alivePlayers().length>=2;
function botDuel(){const al=alivePlayers(),bots=al.filter(p=>p.bot&&p.local&&p.units[0]&&!p.units[0].dead);if(!bots.length)return;const a=bots[Math.floor(Math.random()*bots.length)],others=al.filter(p=>p!==a&&p.units[0]&&!p.units[0].dead);if(!others.length)return;const b=others[Math.floor(Math.random()*others.length)],army=Math.random()<.5;
  if(b.bot){send('dd',{a:a.ix,b:b.ix,army});startDuel(a.ix,b.ix,army)}else if(b===ME)duelInvite(a,army);else send('dv',{a:a.ix,b:b.ix,army})}
function openDuel(){if(!duelOk()){tip(TL('Arena, en çok 4 komutan kalınca açılır','The arena opens when 4 or fewer commanders are left'),2.5);return}const c=ME.units[0];if(!c||c.dead){tip(TL('Önce komutanın dirilsin','Wait for your commander to rise'),2);return}
  const pn=mkPanel(`<h2>⚔️ ${TL('Arenaya meydan oku','Call out to the Arena')}</h2><p>${TL('Rakibini ve savaş şeklini seç. Kabul ederse ikiniz de arenaya geçersiniz; kaybeden oyundan çıkar, kazanan 250 altın alır.','Pick your rival and how you fight. If they accept, you both go to the arena; the loser is out of the match, the winner takes 250 gold.')}</p><div id="mDv"></div><button class="go" id="mX">${TL('Kapat','Close')}</button>`);pn.querySelector('#mX').onclick=closePanel;
  const box=pn.querySelector('#mDv');for(const q of alivePlayers()){if(q===ME)continue;const c2=q.units[0],sol=q.units.filter(o=>o.k>0&&!o.dead).length;const row=document.createElement('div');row.className='mShop';row.style.gridTemplateColumns='1.3fr 1fr 1fr';
    row.innerHTML=`<div style="text-align:left;align-self:center;font-weight:700;color:#${q.col.getHexString()}">${q.name}<small style="display:block;color:#cbb98e;font-weight:400">👥${sol} · ${q.castles.length}🏰</small></div>`;
    for(const[army,ic,t]of[[false,'👑','Teke tek'],[true,'⚔️','Ordularla']]){const b=document.createElement('button');b.className='mCard ok';b.style.minHeight='64px';b.innerHTML=`<span class="ic" style="font-size:22px">${ic}</span><b>${TL(t,army?'With armies':'One on one')}</b>`;b.disabled=!c2||c2.dead;
      b.onclick=()=>{closePanel();if(!duelOk())return;tip(TL(`${q.name} arenaya çağrıldı, cevap bekleniyor…`,`${q.name} called to the arena, waiting…`),3);if(q.bot&&q.local){setTimeout(()=>{if(DUEL)return;if(Math.random()<.75){send('dd',{a:ME.ix,b:q.ix,army});startDuel(ME.ix,q.ix,army)}else tip(TL(`${q.name} düelloyu kabul etmedi`,`${q.name} declined`),2.5)},1500)}else send('dv',{a:ME.ix,b:q.ix,army})};row.append(b)}
    box.append(row)}}
function duelInvite(a,army){const pn=mkPanel(`<h2>⚔️ ${TL('Arena çağrısı!','A challenge!')}</h2><p>${TL(`${a.name} seni arenada ${army?'ordularınızla':'teke tek'} düelloya çağırıyor. Kaybeden oyundan çıkar, kazanan 250 altın alır.`,`${a.name} calls you out to the arena, ${army?'armies and all':'one on one'}. The loser is out; the winner takes 250 gold.`)}</p><div class="mShop" style="grid-template-columns:1fr 1fr"><button class="mCard ok" id="mDy"><span class="ic">✅</span><b>${TL('Kabul','Accept')}</b></button><button class="mCard" id="mDn"><span class="ic">✖️</span><b>${TL('Reddet','Decline')}</b></button></div>`);
  const t0=gtime();pn.querySelector('#mDy').onclick=()=>{closePanel();if(DUEL)return;send('dd',{a:a.ix,b:ME.ix,army});startDuel(a.ix,ME.ix,army)};pn.querySelector('#mDn').onclick=()=>{closePanel();send('dr',{a:a.ix,b:ME.ix,ok:0})};
  panel.draw=()=>{if(gtime()-t0>20){closePanel();send('dr',{a:a.ix,b:ME.ix,ok:0})}}}
// both duellists (and their armies, if so agreed) are brought into the arena by their own screens, at either end of the sand
function startDuel(a,b,army){if(DUEL)return;DUEL={a,b,army,t0:gtime()};const A0=PL[a],B0=PL[b];feed(TL(`⚔️ ARENA: ${A0.name} - ${B0.name}${army?' (ordularla)':' (teke tek)'}`,`⚔️ ARENA: ${A0.name} vs ${B0.name}${army?' (armies)':' (one on one)'}`));
  [[A0,0],[B0,1]].forEach(([p,i])=>{if(!p.local)return;const sp=ARENA.spots[i],c=p.units[0];if(!c)return;p.cmdHorse=false;for(const u of p.units){if(u.horse&&(u.k===0||army))dismount(p,u);if(u.wantH!=null){const h=p.hs.find(o=>o.i===u.wantH);if(h)h.want=null;u.wantH=null}}for(const h of p.hs)h.call=null;c.dead=false;c.hp=c.mhp;c.x=sp.x;c.z=sp.z;c.a=sp.a;c.y=groundAt(c.x,c.z);c.act=null;p.respawn=0;c.tx=c.tz=null;
    p.units.forEach((u,k)=>{if(u.k===0||u.dead)return;if(army){const o=slotPos(u,sp.x,sp.z,sp.a,k-1);u.x=o.x;u.z=o.z;u.y=groundAt(u.x,u.z);u.tame=null;u.wantH=null}});
    if(p.G){for(let g=1;g<=3;g++)p.G[g]=army?{mode:'takip',goal:null}:{mode:'bekle',goal:null};if(p===ME)syncCmd()}
    if(p===ME){closePanel();tip(TL('⚔️ Arenadasın! Rakibini yen.','⚔️ You are in the arena! Beat your rival.'),3);cy=sp.a+Math.PI}})}
function duelOver(loser,remote){if(!DUEL)return;const w=PL[loser.ix===DUEL.a?DUEL.b:DUEL.a];DUEL=null;feed(TL(`🏆 Arena: ${w.name} kazandı, ${loser.name} elendi`,`🏆 Arena: ${w.name} won, ${loser.name} is out`));
  if(w.local){w.gold+=250;if(w===ME)tip(TL('🏆 Düelloyu kazandın! +250 {au}','🏆 You won the duel! +250 {au}'),3.5)}if(loser.local&&!loser.out)eliminate(loser);if(!remote)send('dx',{l:loser.ix})}
// ---------- castles: claiming, owning, taking, ruining ----------
function setOwner(k,o){const c=CS[k];const was=c.owner;if(was!==o)c.ah=[ARCH_HP,ARCH_HP,ARCH_HP,ARCH_HP];if(was!=null)PL[was].castles=PL[was].castles.filter(x=>x!==k);c.owner=o;if(o!=null){const p=PL[o];if(!p.castles.includes(k))p.castles.push(k)}
  castleLook(k,o==null?new THREE.Color('#d8d2c4'):PL[o].col,c.ruined)}
// first come, first served: the first to tap a castle gets it (the host settles who was first)
const isCenter0=k=>Math.hypot(CASTLES[k].x,CASTLES[k].z)<CENTER_R;
// the middle castles are locked at the start, unless there are not enough others for everyone
const isCenter=k=>false;     // every castle can be chosen at the start, the middle ones too
function claim(k,pi,force){const c=CS[k],p=PL[pi];if(!c||!p||isCenter(k)||(!force&&gtime()>SETUP_T+2))return false;if(c.owner!=null&&c.owner!==pi)return false;if(p.home!=null&&p.home!==k)setOwner(p.home,null);p.home=k;setOwner(k,pi);c.hp=c.mhp=CASTLE_HP;if(!solo&&iAmHost())send('own',{o:CS.map(c=>c.owner)});return true}
function wantCastle(k){if(gtime()>=SETUP_T)return;const c=CS[k];if(isCenter(k)){tip(TL('Ortadaki kaleler başlangıçta seçilemez. Savaş başlayınca alınabilir, içlerinde güçlü silahlar var.','The castles in the middle can\'t be chosen at the start. Take them once the battle begins: strong weapons wait inside.'),3);return}if(c.owner!=null&&c.owner!==ME.ix){tip(TL('Bu kaleyi başkası aldı','Someone else has this castle'));return}if(iAmHost())claim(k,ME.ix);else{send('claim',{c:k,p:ME.ix});claim(k,ME.ix)}SES.para&&SES.para()}
// only the closing ring wears a castle down; a castle that falls to it is a ruin
function hurtCastle(c,d,by){if(c.ruined||c.hp<=0)return;c.hp-=d;if(c.hp<=0){c.hp=0;ruin(c.k,by);send('cr',{c:c.k,by:by?by.ix:null})}}
// a castle is taken by bringing your commander into its yard and holding it, with none of its owner's men left inside
const inYard=(k,x,z)=>{const l=localIn(S.castles[k],x,z);return Math.abs(l.x)<CW-1.5&&Math.abs(l.z)<CW-1.5};
function captureTick(p,dt){const u=p.units[0];if(!u||u.dead)return;let k=-1;for(const C of S.castles){if(Math.abs(C.x-u.x)>CW||Math.abs(C.z-u.z)>CW)continue;if(inYard(C.k,u.x,u.z)){k=C.k;break}}
  if(p.capK!=null&&p.capK!==k){const o=CS[p.capK];if(o&&o.cap&&o.cap.by===p.ix)o.cap=null;p.capK=null}
  if(k<0)return;const c=CS[k];if(c.ruined||c.owner===p.ix)return;
  const def=c.owner!=null&&PL[c.owner].units.some(o=>!o.dead&&inYard(k,o.x,o.z));
  if(def){if(c.cap&&c.cap.by===p.ix)c.cap.t=Math.max(0,c.cap.t-dt);return}
  if(!c.cap||c.cap.by!==p.ix)c.cap={by:p.ix,t:0};p.capK=k;c.cap.t+=dt;
  if(c.cap.t>=CAP_T){c.cap=null;p.capK=null;takeCastle(k,p);send('cap',{c:k,o:p.ix})}}
function takeCastle(k,p){const c=CS[k],was=c.owner;if(was!=null&&was!==p.ix){const o=PL[was],C=CASTLES[k];for(const h of o.hs.slice()){if(h.rider!=null||Math.abs(h.x-C.x)>CW+2||Math.abs(h.z-C.z)>CW+2)continue;o.hs.splice(o.hs.indexOf(h),1);let i=0;while(p.hs.some(x=>x.i===i))i++;if(p.hs.length>=MAXH+4)continue;h.i=i;h.st=k;h.want=h.call=null;h.tx=h.tz=null;p.hs.push(h)}}setOwner(k,p.ix);c.hp=Math.max(c.hp,c.mhp*.5);if(was!=null){const o=PL[was];if(o.home===k)o.home=o.castles[0]??null;if(o===ME)tip(TL('Kaleni kaybettin!','You lost a castle!'),4)}
  feed(TL(`${p.name} ${CASTLES[k].ad} kalesini aldı`,`${p.name} took ${CASTLES[k].en}`));if(p.home==null)p.home=k;if(p===ME){SES.para&&SES.para();tip(TL('Kale senin! Avludaki sandıkta altın varsa al.','The castle is yours! Take the gold from the chest in the yard.'),4)}}
// the treasure chest in each yard: the first commander to reach it takes the gold
let chestDirty=true;
function lootTick(p){const u=p.units[0];if(!u||u.dead)return;for(const C of S.castles){const c=CS[C.k];if((c.gold<=0&&!c.wpn)||c.ruined)continue;if(Math.abs(C.chest.x-u.x)>2.4||Math.abs(C.chest.z-u.z)>2.4)continue;
  const g=c.gold,wv=c.wpn||0;c.gold=0;c.wpn=0;p.gold+=g;chestDirty=true;send('lt',{c:C.k,by:p.ix});if(wv)giveWeapon(p,wv);chips(C.chest.x,groundAt(C.chest.x,C.chest.z)+1,C.chest.z,'#f2c33a',14,3);if(p===ME){tip(TL(`Sandıktan ${g} altın aldın!`,`You took ${g} gold from the chest!`),2.5);SES.para&&SES.para()}}}
// a weapon found: the commander takes it if it is better than his, and hands his old one to the man with the worst
// kind: 'k' a sword, 'a' a crossbow
const WNAME=k=>k==='a'?TL('Arbalet','Crossbow'):TL('Kılıç','Sword'),WICON=k=>k==='a'?'🏹':'🗡️';
function giveWeapon(p,lv,kind){const key=kind==='a'?'bl':'wl',c=p.units[0],men=p.units.filter(o=>o.k>0&&!o.dead).sort((a,b)=>(a[key]||1)-(b[key]||1));let got=null,down=null;
  if(c&&!c.dead&&lv>(c[key]||1)){const old=c[key]||1;c[key]=lv;got=TL('komutana','to the commander');if(men[0]&&old>(men[0][key]||1)){men[0][key]=old;down=old}}
  else if(men[0]&&lv>(men[0][key]||1)){men[0][key]=lv;got=TL('bir askerine','to one of your soldiers')}
  const nm=WNAME(kind),ic=WICON(kind);
  if(p===ME){SES.para&&SES.para();tip(got?TL(`${ic} Seviye ${lv} ${nm} ${got}!`,`${ic} Level ${lv} ${nm.toLowerCase()} ${got}!`)+(down?TL(` Eskisi (Sv ${down}) bir askere geçti.`,` The old one (Lv ${down}) went to a soldier.`):''):TL(`Seviye ${lv} ${nm} buldun ama ordunda daha iyisi var.`,`You found a level ${lv} ${nm.toLowerCase()}, but your army has better.`),3);if(lv>=9)feed(TL(`${p.name} efsanevi bir ${nm.toLowerCase()} buldu!`,`${p.name} found a legendary ${nm.toLowerCase()}!`))}
  else if(lv>=9)feed(TL(`${p.name} efsanevi bir ${nm.toLowerCase()} buldu!`,`${p.name} found a legendary ${nm.toLowerCase()}!`))}
// a fallen man's found weapon drops where he fell, glowing in its level's colour; any commander who walks over it takes it
const drops=[];let dropN=0;
function dropAdd(p,x,z,lv,id,k='k'){if(id==null){id=p.ix*10000+(dropN++);send('dr',{i:id,x:+x.toFixed(1),z:+z.toFixed(1),lv,k})}if(drops.some(d=>d.id===id))return;drops.push({id,x,z,lv,t:0,k:k==='a'?'a':'k'});if(drops.length>40)drops.shift()}
function dropTick(p){const u=p.units[0];if(!u||u.dead)return;for(let i=drops.length-1;i>=0;i--){const d=drops[i];if(Math.abs(d.x-u.x)>2||Math.abs(d.z-u.z)>2)continue;drops.splice(i,1);send('dp',{i:d.id});chips(d.x,groundAt(d.x,d.z)+.8,d.z,LVC[d.lv-1],12,3);giveWeapon(p,d.lv,d.k)}}
const DROPM=new THREE.InstancedMesh(new THREE.BoxGeometry(.09,.03,1.05).translate(0,0,.2),new THREE.MeshStandardMaterial({color:'#ffffff',metalness:.8,roughness:.25,emissive:'#ffffff',emissiveIntensity:.25}),40),
  DROPG=new THREE.InstancedMesh(new THREE.BoxGeometry(.34,.06,.07).translate(0,0,-.32),new THREE.MeshStandardMaterial({color:'#c9a640',metalness:.7,roughness:.35}),40),
  DROPB=new THREE.InstancedMesh(new THREE.CylinderGeometry(.18,.4,7,10,1,true).translate(0,3.5,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),40);
for(const m of[DROPM,DROPG,DROPB]){m.count=0;m.frustumCulled=false;scene.add(m)}DROPM.setColorAt(0,new THREE.Color());DROPB.setColorAt(0,new THREE.Color());const _dc=new THREE.Color();
const DROPX=(()=>{const P=xbowParts(),w=new THREE.InstancedMesh(P.wood,new THREE.MeshLambertMaterial({vertexColors:true}),40),m=new THREE.InstancedMesh(P.metal,new THREE.MeshStandardMaterial({vertexColors:true,metalness:.7,roughness:.3,emissive:'#222222'}),40);for(const o of[w,m]){o.count=0;o.frustumCulled=false;scene.add(o)}m.setColorAt(0,new THREE.Color());return{wood:w,metal:m}})();
function dropsDraw(t){let n=0,nb=0,nl=0;for(const d of drops){const g=Math.max(groundAt(d.x,d.z),0),y=g+.55+Math.sin(t*2.4+d.id)*.12;q.setFromAxisAngle(UP,t*1.4+d.id);_dc.set(LVC[d.lv-1]);
    if(d.k==='a'){m5.compose(vp.set(d.x,y+.05,d.z),q,vs.set(1.3,1.3,1.3));DROPX.wood.setMatrixAt(nb,m5);DROPX.metal.setMatrixAt(nb,m5);DROPX.metal.setColorAt(nb,_dc);nb++}
    else{m5.compose(vp.set(d.x,y,d.z),q,vs.set(1,1,1));DROPM.setMatrixAt(n,m5);DROPG.setMatrixAt(n,m5);DROPM.setColorAt(n,_dc);n++}
    m5.compose(vp.set(d.x,g,d.z),q.identity(),vs.set(1,1,1));DROPB.setMatrixAt(nl,m5);DROPB.setColorAt(nl,_dc);nl++}
  vs.set(1,1,1);for(const[m,c]of[[DROPM,n],[DROPG,n],[DROPB,nl],[DROPX.wood,nb],[DROPX.metal,nb]]){m.count=c;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
function siteTick(p){const u=p.units[0];if(!u||u.dead)return;for(const c of CHESTS){if(c.taken||Math.abs(c.x-u.x)>2.3||Math.abs(c.z-u.z)>2.3)continue;
  if(c.k==='top'){if(p.guns.length>=GUN.max+1){if(p===ME&&gtime()-(c.tipT||0)>4){c.tipT=gtime();tip(TL('Daha fazla top çekemezsin','You cannot take any more cannons'),2)}continue}
    c.taken=true;send('wt',{i:c.i,j:c.j,by:p.ix});let i=0;while(p.guns.some(g=>g.i===i))i++;p.guns.push(mkGun(p,i,c.x,c.z,c.a,p===ME?SEL||1:1));chips(c.x,groundAt(c.x,c.z)+1,c.z,'#ffd36a',16,3);
    if(p===ME){SES.para&&SES.para();tip(TL('💣 Gizli bir top buldun! Atlıyken yanına gidip Bağla\'ya bas ya da bölüğün çeksin.','💣 You found a hidden cannon! Ride up and press Hitch, or let your squad tow it.'),4)}feed(TL(`${p.name} gizli bir top buldu`,`${p.name} found a hidden cannon`));continue}
  c.taken=true;send('wt',{i:c.i,j:c.j,by:p.ix});chips(c.x,groundAt(c.x,c.z)+1,c.z,LVC[c.lv-1],16,3);giveWeapon(p,c.lv,c.k)}}
const siteVia=(u,g)=>viaSite(SITES,u,g),siteAt=(x,z)=>siteAtP(SITES,x,z);
// ---------- field cannons ----------
function mkGun(p,i,x,z,a,g){return{id:p.ix*8+i,i,x,z,a,g,hp:GUN.hp,cd:4,crew:null,tow:null,wh:0,mv:0,hx:null,hz:null,still:0}}
function gunTick(p,dt){if(!p.local)return;for(let gi=p.guns.length-1;gi>=0;gi--){const c=p.guns[gi];if(c.hp<=0){p.guns.splice(gi,1);explodeFx(c.x,c.z);for(const o of p.units)if(o.gun===c.id)o.gun=null;continue}
  c.cd=Math.max(0,c.cd-dt);const gs=p.G?p.G[c.g]||p.G[1]:p,m=gs.mode,C0=p.units[0];
  // who pulls it: the commander when he has hitched it to his horse, otherwise a mounted man of its squad. Men on foot can't move it
  let cr=null;if(c.tow===0){if(C0&&!C0.dead&&C0.horse)cr=C0;else c.tow=null}
  if(!cr){let cm=c.crew!=null?p.units.find(o=>o.k===c.crew):null;if(cm&&(cm.dead||!cm.horse||(p.G&&cm.g!==c.g))){cm.gun=null;cm=null;c.crew=null}
    if(!cm&&c.tow!==0){let bd=1e9;for(const o of p.units){if(o.k===0||o.dead||!o.horse||(p.G&&o.g!==c.g)||o.gun!=null)continue;const d=Math.hypot(o.x-c.x,o.z-c.z);if(d<bd){bd=d;cm=o}}if(cm){c.crew=cm.k;cm.gun=c.id}}
    if(c.tow!==0)cr=cm}
  // where it should go: behind the commander, at the squad's place, or home
  let ax=c.x,az=c.z;if(m==='takip'&&C0&&!C0.dead){ax=C0.x-Math.sin(C0.a)*10;az=C0.z-Math.cos(C0.a)*10}else if(m==='kale'&&p.home!=null){const y=S.castles[p.home].yard;ax=y.x+3;az=y.z-3}else if(gs.goal){ax=gs.goal.x;az=gs.goal.z}
  // a target: in an ambush it holds fire until the squad springs out
  let tg=null;if(m!=='pusu'||c.tow===0){const e=enemyNear(p.ix,c.x,c.z,GUN.rng);if(e&&Math.hypot(e.x-c.x,e.z-c.z)>7)tg=e;
    if(!tg&&gs.goal&&gs.goal.c!=null){const K=CASTLES[gs.goal.c],st=CS[gs.goal.c];if(st.owner!==p.ix&&!st.ruined&&Math.hypot(K.x-c.x,K.z-c.z)<GUN.rng)tg={x:K.x,z:K.z,cs:K}}}
  const ox=c.x,oz=c.z;
  if(cr){// towed: the trail follows the horse at the end of its shaft, swinging round smoothly
    const hx=cr.x-Math.sin(cr.a)*1.6,hz=cr.z-Math.cos(cr.a)*1.6,dx=c.x-hx,dz=c.z-hz,d=Math.hypot(dx,dz)||1,L=3.4;
    if(d>L+.02){c.x=hx+dx/d*L;c.z=hz+dz/d*L;c.a+=angD(c.a,Math.atan2(c.x-hx,c.z-hz))*Math.min(1,dt*6)}c.hx=hx;c.hz=hz;collide(c,1.1);
    // a squad's rider takes it where the squad wants it (and stops in reach of a target); the commander drives it himself
    if(cr!==C0){if(cr.wantH!=null){}else{const stop=tg&&Math.hypot(tg.x-c.x,tg.z-c.z)<GUN.rng*.85;cr.go=stop?null:{x:ax,z:az,stop:2}}}}
  else{c.hx=c.hz=null}
  c.mv=Math.hypot(c.x-ox,c.z-oz)/dt;c.wh+=Math.hypot(c.x-ox,c.z-oz)/.6;c.still=c.mv<.3?(c.still||0)+dt:0;
  // the gunners: anyone of this player standing by it. With a target, the gun stands, turns and fires
  if(c.man){c.cd=Math.max(0,c.cd);continue}
  let gunner=null;for(const o of p.units){if(!o.dead&&(o.k>0||(p.bot&&armW(p)==='top'))&&Math.hypot(o.x-c.x,o.z-c.z)<7&&(!p.G||o.g===c.g||o.k===0)){gunner=o;break}}
  for(const o of p.units)if(o.gunOp===c.id&&(o!==gunner||!tg))o.gunOp=null;
  if(tg&&gunner&&c.still>.8){gunner.gunOp=c.id;const want=Math.atan2(tg.x-c.x,tg.z-c.z),da=angD(c.a,want);c.a+=Math.sign(da)*Math.min(Math.abs(da),1.3*dt);
    if(Math.abs(da)<.12&&c.cd<=0){c.cd=GUN.cd;const d=Math.hypot(tg.x-c.x,tg.z-c.z),dur=.7+d/55,lead=tg.vx!=null?dur:0,tx=tg.x+(tg.vx||0)*lead+(Math.random()-.5)*d*.05,tz=tg.z+(tg.vz||0)*lead+(Math.random()-.5)*d*.05;
      const mx=c.x+Math.sin(c.a)*1.7,mz=c.z+Math.cos(c.a)*1.7,my=groundAt(c.x,c.z)+1,fire=Math.random()<.4?9+Math.random()*6:0,r=2.2+Math.random()*1.2;
      shellAdd(mx,my,mz,tx,tz,dur,(x,z)=>{craterAdd(x,z,r);if(fire)fireAdd(x,z,fire);blastAt(p,x,z,tg.cs);landFx(x,z)});send('tb',{x0:+mx.toFixed(1),y0:+my.toFixed(1),z0:+mz.toFixed(1),x1:+tx.toFixed(1),z1:+tz.toFixed(1),d:+dur.toFixed(2),f:+fire.toFixed(1),r:+r.toFixed(1)});snd('top',c.x,c.z,260,1);
      c.x-=Math.sin(c.a)*.3;c.z-=Math.cos(c.a)*.3}}}}
// ---------- the commander at the gun: he stands behind it and lays it himself (drag or stick to aim, ⚔️ to fire) ----------
let gunMode=null;const SHOT={v:44,g:12};
// where a ball fired from this gun at its present bearing and elevation comes down, and how long it flies
function ballistic(c){const sa=Math.sin(c.a),ca=Math.cos(c.a),el=c.el??.22,vh=SHOT.v*Math.cos(el);let vy=SHOT.v*Math.sin(el),x=c.x+sa*1.7,z=c.z+ca*1.7,y=groundAt(c.x,c.z)+1,t=0,top=y;const y0=y,x0=x,z0=z;
  for(let i=0;i<500;i++){const h=.03;x+=sa*vh*h;z+=ca*vh*h;y+=vy*h;vy-=SHOT.g*h;t+=h;top=Math.max(top,y);if(vy<0&&y<Math.max(groundAt(x,z),-.2))break;
    let wall=false;for(const C of S.castles){if(Math.abs(x-C.x)<CW&&Math.abs(z-C.z)<CW&&y<groundAt(x,z)+8*.8){wall=true;break}}if(wall&&t>.3)break}
  return{x0,y0,z0,x,z,t,apex:top-(y0+Math.max(groundAt(x,z),-.2))/2}}
function enterGun(c){const u=ME.units[0];if(!u||u.dead)return;if(u.horse)setHorse(ME,0,false);c.tow=null;c.man=true;c.el=c.el??.22;gunMode=c;tip(TL('Topun başındasın: sürükleyerek ya da joystickle nişan al, ⚔️ ile ateş et. Sarı halka güllenin düşeceği yer.','At the gun: drag or use the stick to aim, ⚔️ to fire. The yellow ring shows where the ball lands.'),5)}
function leaveGun(){if(gunMode){gunMode.man=false;gunMode=null}}
function gunFire(){const c=gunMode;if(!c||c.cd>0)return;const B=ballistic(c);c.cd=3.2;const fire=Math.random()<.45?9+Math.random()*6:0,r=2.4+Math.random()*1.2,p=ME;
  let cs=null;for(const C of S.castles)if(Math.abs(B.x-C.x)<CW+2&&Math.abs(B.z-C.z)<CW+2)cs=C;
  shellAdd(B.x0,B.y0,B.z0,B.x,B.z,B.t,(x,z)=>{craterAdd(x,z,r);if(fire)fireAdd(x,z,fire);blastAt(p,x,z,cs);landFx(x,z)},B.apex);send('tb',{x0:+B.x0.toFixed(1),y0:+B.y0.toFixed(1),z0:+B.z0.toFixed(1),x1:+B.x.toFixed(1),z1:+B.z.toFixed(1),d:+B.t.toFixed(2),f:+fire.toFixed(1),r:+r.toFixed(1),ap:+B.apex.toFixed(1)});
  snd('top',c.x,c.z,260,1.2);c.kick=1;camShake=.5}
let camShake=0;
// the commander hitches the nearest cannon to his horse, or lets it go
function gunNear(p){const u=p.units[0];if(!u||u.dead)return null;let best=null,bd=9;for(const c of p.guns){const d=Math.hypot(c.x-u.x,c.z-u.z);if(c.tow===0)return c;if(d<bd){bd=d;best=c}}return best}
function toggleTow(){const u=ME.units[0],c=gunNear(ME);if(!u||!c)return;if(c.tow===0){c.tow=null;tip(TL('Topu çözdün. Düşman menzile girince yanındaki askerler ateşler.','Cannon unhitched. Men beside it fire when an enemy comes in range.'),3);return}
  if(!u.horse){tip(TL('Topu çekmek için önce ata bin (🐎)','Mount a horse first to tow the cannon (🐎)'),2.5);return}
  for(const o of ME.guns)if(o.tow===0)o.tow=null;if(c.crew!=null){const m=ME.units.find(o=>o.k===c.crew);if(m){m.gun=null;m.go=null}c.crew=null}c.tow=0;tip(TL('Top atına bağlandı. Durunca yakındaki düşmana kendiliğinden ateş eder.','Cannon hitched. When you stop it fires at enemies in range.'),3)}
// a ball lands: men nearby are thrown and hurt (the fewer the farther), an enemy castle takes the blow, a gun nearby is damaged
function blastAt(p,x,z,cs){for(const q of PL){if(q===p||q.out||mates(p.ix,q.ix))continue;for(const v of q.units){if(v.dead)continue;const d=Math.hypot(v.x-x,v.z-z);if(d>GUN.blast)continue;const k=1-d/(GUN.blast+1);hitUnit(v,GUN.dmg*k,p,(v.x-x)/(d||1)*k*6,(v.z-z)/(d||1)*k*6)}
    for(const g of q.guns)if(Math.hypot(g.x-x,g.z-z)<GUN.blast&&q.local)g.hp-=GUN.dmg*.8}
  for(const C of S.castles){if(Math.abs(x-C.x)>CW+2||Math.abs(z-C.z)>CW+2)continue;const c=CS[C.k];if(c.owner===p.ix||c.ruined)continue;const d=GUN.dmg*2.2;chips(x,groundAt(x,z)+3,z,'#a8a296',14,6);smokeAt(x,groundAt(x,z)+3,z,6,2.2,'#8a847a');if(castleLocal(c))hurtCastle(c,d,p);else send('ch',{c:c.k,d,by:p.ix})}}
// fires burn whoever stands in them (each player's own men, on their own screen)
let fireAcc=0;function fireTick(dt){fireAcc+=dt;if(fireAcc<.5)return;const h=fireAcc;fireAcc=0;for(const f of fires())for(const p of PL){if(!p.local||p.out)continue;for(const u of p.units){if(u.dead)continue;if(Math.hypot(u.x-f.x,u.z-f.z)<f.r+.6)hurt(u,10*h,null,0,0)}}}
// a castle falls: blasts go off through it one after another, fires take hold in the yard, dust and smoke roll up
const booms=[];
function ruinFx(k){const C=CASTLES[k];for(let i=0;i<9;i++){const a=Math.random()*6.283,r=Math.random()*CW;booms.push({t:i*.28+Math.random()*.2,x:C.x+Math.cos(a)*r,z:C.z+Math.sin(a)*r,big:i%3===0})}
  for(let i=0;i<4;i++){const a=Math.random()*6.283,r=4+Math.random()*(CW-6);fireAdd(C.x+Math.cos(a)*r,C.z+Math.sin(a)*r,22+Math.random()*12,2.2)}snd('yikil',C.x,C.z,400,1.2);if(Math.hypot(C.x-cam.x,C.z-cam.z)<120)camShake=.9}
function boomTick(dt){for(let i=booms.length-1;i>=0;i--){const b=booms[i];b.t-=dt;if(b.t>0)continue;booms.splice(i,1);explodeFx(b.x,b.z);sparks(b.x,groundAt(b.x,b.z)+3+Math.random()*5,b.z,b.big?22:12,b.big?1.8:1.1);smokeAt(b.x,groundAt(b.x,b.z)+4,b.z,b.big?10:5,b.big?3:2,'#6a625a');chips(b.x,groundAt(b.x,b.z)+4,b.z,'#9a948a',b.big?18:8,7);if(b.big)snd('bomba',b.x,b.z,300,.9)}}
function ruin(k,by){const c=CS[k];if(c.ruined)return;ruinFx(k);c.ruined=true;c.hp=0;const o=c.owner;castleLook(k,o!=null?PL[o].col:new THREE.Color('#999'),true);if(o!=null){const p=PL[o];p.castles=p.castles.filter(x=>x!==k);if(p.home===k)p.home=p.castles[0]??null;feed(TL(`${CASTLES[k].ad} yıkıldı!`,`${CASTLES[k].en} has fallen!`));if(p===ME)tip(p.home!=null?TL('Bir kalen yıkıldı!','One of your castles has fallen!'):TL('Kalen yıkıldı! Komutanın ölürse bir daha dönemez.','Your castle has fallen! If your commander dies now, it is over.'),5)}
  if(by&&by.local&&by.ix!==o)by.gold+=200;const C=CASTLES[k];for(let i=0;i<40;i++)chips(C.x+(Math.random()-.5)*30,C.y+3+Math.random()*6,C.z+(Math.random()-.5)*30,'#9a958a',1,6)}

// ---------- fighting ----------
const bolts=[],nums=[],stuck=[];
function popNum(x,y,z,txt,c){if(nums.length>14)nums.shift().el.remove();const el=document.createElement('div');el.className='mNum';el.textContent=txt;el.style.color=c;$('mLabs').append(el);nums.push({x,y,z,t:0,el})}
function hurt(u,d,by,kx,kz){if(u.dead)return;const p=PL[u.p],T=unitStats(p,u);d*=1-(T.zr+.08*p.lv.z);u.hp-=d;u.flash=1;u.kx+=kx;u.kz+=kz;u.hurtT=gtime();
  if(u.k===0&&p===ME){$('mHurt').style.boxShadow='inset 0 0 90px rgba(200,20,20,.55)';setTimeout(()=>$('mHurt').style.boxShadow='inset 0 0 90px rgba(200,20,20,0)',220)}
  if(by&&p.bot)p.threat={x:u.x,z:u.z,t:gtime(),by:by.ix};
  if(u.hp<=0)die(u,by)}
function hitUnit(v,d,by,kx,kz){const p=PL[v.p];if(by&&mates(by.ix,v.p))return;if(by===ME||p===ME){const T=unitStats(p,v);popNum(v.x,v.y+2.3,v.z,Math.round(d*(1-(T.zr+.08*p.lv.z))),by===ME?'#ffe08a':'#ff6a5a')}if(p.local)hurt(v,d,by,kx,kz);else send('h',{u:v.id,d:+d.toFixed(1),by:by?by.ix:-1,kx:+kx.toFixed(2),kz:+kz.toFixed(2)});v.flash=1}
function die(u,by){const p=PL[u.p];if(TUT&&p.passive){u.dead=true;u.hp=0;u.dieT=gtime();u.act=null;if(u.k===0)tutKills++;if(u.k===0&&by===ME&&ME.units[0])tip(TL('⚔️ Rakibi yendin!','⚔️ You beat the rival!'),2);return}u.dead=true;u.hp=0;u.dieT=gtime();u.act=null;if((u.wl||1)>1){dropAdd(p,u.x,u.z,u.wl,null,'k');u.wl=1}if((u.bl||1)>1){dropAdd(p,u.x+.9,u.z+.4,u.bl,null,'a');u.bl=1}if(u.horse){const h=p.hs.find(o=>o.rider===u.k);u.horse=false;if(h){h.rider=null;h.rest=gtime()+4}}if(u.wantH!=null){const h=p.hs.find(o=>o.i===u.wantH);if(h)h.want=null;u.wantH=null}
  if(by&&by!==p){if(by.local){by.gold+=u.k===0?CMD_G:KILL_G;if(u.k===0)by.kills++;if(by===ME)tip(u.k===0?TL(`Komutan yenildi! +${CMD_G} altın`,`Commander down! +${CMD_G} gold`):`+${KILL_G} {au}`,1.5)}else send('k',{v:p.ix,by:by.ix,c:u.k===0?1:0})}
  if(u.k===0){feed(by&&by!==p?`${by.name} ⚔️ ${p.name}`:`☠️ ${p.name}`);
    if(ARM&&ARM.phase==='fight'&&ARM.members.includes(p.ix)){if(p.local)eliminate(p)}
    else if(inDuel(p)&&p.local){duelOver(p,false)}
    else if(p.castles.some(k=>!CS[k].ruined)){p.respawn=gtime()+15;if(p===ME){const n=p.castles.filter(k=>!CS[k].ruined).length;tip(n>1?TL('Komutanın düştü! 15 sn sonra dirilirsin: hangi kalende doğacağını seç.','Your commander fell! You rise again in 15 s: pick the castle to come back at.'):TL('Komutanın düştü! 15 saniye sonra kalende dirilirsin.','Your commander fell! You rise again at your castle in 15 s.'),4);if(n>1)setTimeout(openSpawn,600)}}
    else eliminate(p)}}
// where the commander comes back: the castle the player picked, or else the home castle, or else any castle still his
function spawnCastle(p){const ok=k=>k!=null&&CS[k]&&CS[k].owner===p.ix&&!CS[k].ruined;if(ok(p.spawnK))return p.spawnK;if(ok(p.home))return p.home;const u=p.units[0];let best=null,bd=1e9;for(const k of p.castles){if(!ok(k))continue;const C=CASTLES[k],d=u?Math.hypot(C.x-u.x,C.z-u.z):0;if(d<bd){bd=d;best=k}}return best}
function openSpawn(){const u=ME.units[0];if(ME.out||!u||!u.dead)return;const ks=ME.castles.filter(k=>!CS[k].ruined);if(ks.length<2)return;
  const pn=mkPanel(`<h2>${TL('Nerede doğmak istersin?','Where do you want to rise again?')}</h2><p>${TL('Komutanın seçtiğin kalenin avlusunda dirilir.','Your commander comes back in the yard of the castle you pick.')}</p><div id="mSp" class="mShop"></div><button class="go" id="mX">${TL('Tamam','OK')}</button>`);pn.querySelector('#mX').onclick=closePanel;
  const box=pn.querySelector('#mSp');const draw=()=>{box.textContent='';const cur=spawnCastle(ME);for(const k of ks){const C=CASTLES[k],c=CS[k],b=document.createElement('button');b.className='mCard'+(k===cur?' ok':'');const d=Math.round(Math.hypot(C.x-u.x,C.z-u.z));
      b.innerHTML=`<span class="ic">🏰</span><b>${EN?C.en:C.ad}</b><small>${d} m · ${Math.round(c.hp/c.mhp*100)}%</small><em>${k===cur?'✓':''}</em>`;b.onclick=()=>{ME.spawnK=k;draw();tip(TL(`${C.ad} kalesinde doğacaksın`,`You will rise at ${C.en}`),2)};box.append(b)}
    const left=Math.max(0,Math.ceil(ME.respawn-gtime()));pn.querySelector('h2').textContent=TL(`Nerede doğmak istersin? (${left} sn)`,`Where do you want to rise again? (${left} s)`);if(!ME.units[0].dead)closePanel()};draw();panel.draw=()=>{if(Math.floor(gtime()*4)%4===0)draw()}}
function eliminate(p){if(p.out)return;p.out=true;for(const u of p.units)if(!u.dead){u.dead=true;u.dieT=gtime()}feed(TL(`${p.name} oyundan düştü`,`${p.name} is out`));if(p.local)send('out',{p:p.ix});if(p===ME)setTimeout(()=>endScreen(false),1500)}
const alivePlayers=()=>PL.filter(p=>!p.out);
function enemyNear(pi,x,z,r){let best=null,bd=r;for(const p of PL){if(p.ix===pi||p.out||mates(pi,p.ix))continue;for(const u of p.units){if(u.dead)continue;const d=Math.hypot(u.x-x,u.z-z);if(d<bd&&!(u.hid&&d>AMB_SEE)){bd=d;best=u}}}return best}
const AMB_SEE=11;
function castleNear(pi,x,z,r){let best=null,bd=r;for(const c of S.castles){const s=CS[c.k];if(s.ruined||s.owner===pi)continue;const d=Math.max(0,Math.max(Math.abs(c.x-x),Math.abs(c.z-z))-CW);if(d<bd){bd=d;best=s}}return best}
const castleGap=(k,x,z)=>{const C=CASTLES[k];return Math.max(0,Math.max(Math.abs(C.x-x),Math.abs(C.z-z))-CW-1)};
// a strike or a shot; castles are hit at their walls
// sounds come from where they happen: quieter with distance, and to the left or right of the screen
function snd(f,x,z,R0,v0,a3){const dx=x-cam.x,dz=z-cam.z,d=Math.hypot(dx,dz);if(d>R0||!SES[f])return;const v=Math.pow(1-d/R0,1.6)*v0,pan=clamp((dx*Math.cos(cy)-dz*Math.sin(cy))/Math.max(d,10),-1,1)*.8;try{SES[f](v,pan,a3)}catch(e){}}
function strike(p,u,tgt){if(!tgt||tgt.cs)return;const AW=armW(p);if(AW==='top')return;if(tgt.arch){const c=CS[tgt.arch.c];if(c.ah[tgt.arch.i]<=0)return;const T=unitStats(p,u);u.rngT=gtime();shoot(p,u,tgt,T.ok*bMul(p,u));return}const T=unitStats(p,u),d=Math.hypot(tgt.x-u.x,tgt.z-u.z),ranged=AW==='ok'||(AW!=='kilic'&&T.okR&&d>T.rng+1.2),amb=gtime()<(u.ambB||0)?1.6:1,k=wMul(p,u)*(u.horse?1.25:1)*amb;
  if(ranged&&AW==='kilic')return;if(ranged){u.rngT=gtime();u.cd+=T.cd*.6;shoot(p,u,tgt,T.ok*bMul(p,u)*amb);return}
  u.rngT=-9;
  const dx=tgt.x-u.x,dz=tgt.z-u.z,l=Math.hypot(dx,dz)||1;// where the blow comes from counts: from behind it bites deeper, into a raised shield it glances; a rider at the gallop hits hardest
  const back=Math.abs(angD(tgt.a||0,Math.atan2(u.x-tgt.x,u.z-tgt.z))),side=back>2.2?1.35:back<.8&&!tgt.horse?.85:1,charge=u.horse&&u.mv>4.5?1.3:1;
  if(side>1&&(p===ME||PL[tgt.p]===ME))chips(tgt.x,tgt.y+1.6,tgt.z,'#ff6a3a',5,2.5);
  hitUnit(tgt,T.dmg*k*side*charge*(.9+Math.random()*.2),p,dx/l*(u.horse?3.5:2)*charge,dz/l*(u.horse?3.5:2)*charge);chips(tgt.x,tgt.y+1.3,tgt.z,'#ffe8b0',4,3);
  snd('kilic',tgt.x,tgt.z,55,.85)}
function shoot(p,u,t,dmg){{const aw=armW(p);if(aw==='kilic'||aw==='top')return}if(TUT&&p===ME&&t&&t.p!=null&&PL[t.p]&&PL[t.p].passive)tutShot=true;const d=Math.hypot(t.x-u.x,t.z-u.z),lead=d/50,tx=t.x+(t.vx||0)*lead,tz=t.z+(t.vz||0)*lead,ang=Math.atan2(tx-u.x,tz-u.z)+(Math.random()-.5)*(u.k?.06:.02),y0=u.y+(u.horse?2.75:1.45);
  const b={x:u.x+Math.sin(ang)*.8,y:y0,z:u.z+Math.cos(ang)*.8,dx:Math.sin(ang),dz:Math.cos(ang),by:p,t:0,dmg,dy:((t.y??groundAt(t.x,t.z))+1.2-y0)/Math.max(d,1),castle:t.castle};bolts.push(b);
  if(u.p===ME.ix||Math.random()<.3)send('f',{x:+b.x.toFixed(1),y:+b.y.toFixed(1),z:+b.z.toFixed(1),dx:+b.dx.toFixed(3),dz:+b.dz.toFixed(3),dy:+b.dy.toFixed(3)});
  snd('okcu',u.x,u.z,60,.7)}
// the archers on the castle towers: how many there are, and the nearest living one an enemy of pi can shoot at
const archN=c=>{const ow=c.owner!=null?PL[c.owner]:null;return ow?Math.min(4,1+ow.lv.k):2};
function archNear(pi,x,z,r){let best=null,bd=r;for(const C of S.castles){const c=CS[C.k];if(c.ruined||c.owner===pi||Math.abs(C.x-x)>r+CW||Math.abs(C.z-z)>r+CW)continue;const n=archN(c);
    for(let i=0;i<n;i++){if(c.ah[i]<=0)continue;const tp=C.tops[i],d=Math.hypot(tp.x-x,tp.z-z);if(d<bd){bd=d;best={x:tp.x,y:tp.y,z:tp.z,arch:{c:c.k,i},dead:false}}}}return best}
function hurtArcher(k,i,d,by){const c=CS[k];if(c.ah[i]<=0)return;if(!castleLocal(c)){send('ah',{c:k,i,d:+d.toFixed(1),by:by?by.ix:-1});return}
  c.ah[i]-=d;if(c.ah[i]<=0){c.ah[i]=0;send('ad',{c:k,i});const tp=S.castles[k].tops[i];chips(tp.x,tp.y+1.2,tp.z,'#c8b8a0',10,4);if(by&&by.local){by.gold+=10;if(by===ME)tip(TL('Kule okçusu düştü!','A tower archer fell!'),1.6)}}}
// the castle towers shoot at enemies close by
function castleDefend(c,dt){if(c.ruined)return;c.cd-=dt;if(c.cd>0)return;const C=CASTLES[c.k],ow=c.owner!=null?PL[c.owner]:null;c.cd=ow?1.6/(1+.5*ow.lv.k):2.2;
  const e=enemyNear(c.owner??-1,C.x,C.z,CW+26);if(!e)return;const tops=S.castles[c.k].tops,n=archN(c);let ti=-1,bd=1e9;for(let i=0;i<n;i++){if(c.ah[i]<=0)continue;const d=Math.hypot(tops[i].x-e.x,tops[i].z-e.z);if(d<bd){bd=d;ti=i}}if(ti<0)return;
  const tp=tops[ti],sx=tp.x,sz=tp.z,sy=tp.y+1.4;c.shotT=gtime();c.shotI=ti;c.aim=Math.atan2(e.x-sx,e.z-sz);
  const d=Math.hypot(e.x-sx,e.z-sz)||1;bolts.push({x:sx,y:sy,z:sz,dx:(e.x-sx)/d,dz:(e.z-sz)/d,dy:(e.y+1.2-sy)/d,t:0,dmg:ow?9:7,by:ow||{ix:-1}});snd('okcu',sx,sz,60,.6)}

// ---------- the army's orders ----------
function slotPos(u,ax,az,face,ix){const k=ix??u.k-1,row=Math.floor(k/4),colm=k%4-1.5,s=Math.sin(face),c=Math.cos(face),bx=colm*2.6,bz=-(3+row*2.8);return{x:ax+bx*c+bz*s,z:az-bx*s+bz*c}}
function soldierThink(p,u){if(u.gun!=null&&u.horse&&p.guns.some(g=>g.id===u.gun&&g.crew===u.k)){u.fight=false;u.tgt=null;return}u.gun=null;
  return soldierThink2(p,u)}
// taming a loose horse: stay beside it, quiet, for a couple of seconds; then it is yours
function tameStep(p,u,T,dt){const q=PL[T.q],h=q&&q.hs.find(o=>o.i===T.i),stop=()=>{if(u.tame===T)u.tame=null;if(p.tame===T)p.tame=null};
  if(!h||h.rider!=null||h.want!=null||tied(q,h)||u.dead||u.horse){stop();return}const d=Math.hypot(h.x-u.x,h.z-u.z);if(d>45){stop();if(p===ME&&u.k===0)tip(TL('At uzaklaştı','The horse got away'),1.6);return}
  if(d<2.8&&u.mv<2.8){T.t+=dt;if(T.t>=1.8){stealHorse(p,q,h);h.st=null;stop();mount(p,u,h);if(p===ME)tip(u.k===0?TL('Atı evcilleştirdin, artık senin! 🐎','You tamed the horse, it is yours! 🐎'):TL('Askerin atı evcilleştirdi 🐎','Your soldier tamed the horse 🐎'),2.4)}}else T.t=Math.max(0,T.t-dt*.4)}
function soldierThink2(p,u){if(u.tame){const q=PL[u.tame.q],h=q&&q.hs.find(o=>o.i===u.tame.i);if(h){u.fight=false;u.tgt=null;u.go={x:h.x,z:h.z,stop:1.6,slow:true};return}u.tame=null}if(u.gunOp!=null){const c=p.guns.find(g=>g.id===u.gunOp);if(c){u.fight=false;u.tgt=null;u.go={x:c.x-Math.sin(c.a)*1.8+Math.cos(c.a)*.8,z:c.z-Math.cos(c.a)*1.8-Math.sin(c.a)*.8,stop:.4};return}u.gunOp=null}
const T=unitStats(p,u),C0=p.units[0],gs=p.G?p.G[u.g]||p.G[1]:p,m=gs.mode;u.hid=false;
  // ambush: lie still and unseen; when an enemy walks close, the whole squad springs out together with a strong first blow
  if(m==='pusu'){const g=gs.goal||{x:u.x,z:u.z,a:u.a},e=enemyNear(p.ix,u.x,u.z,14);
    if(e){gs.mode='hucum';gs.goal={x:e.x,z:e.z,u:e.id};const until=gtime()+4;for(const o of p.units)if(o.g===u.g&&!o.dead){o.ambB=until;o.think=0}if(p===ME){tip(TL('Pusu! Askerlerin saldırıyor (ilk vuruşlar çok güçlü)','Ambush! Your soldiers strike (the first blows hit hard)'),2.5);syncCmd()}}
    else{const s=slotPos(u,g.x,g.z,g.a||0,grpIx(p,u));u.fight=false;u.tgt=null;u.go={x:s.x,z:s.z,stop:.6};u.hid=Math.hypot(s.x-u.x,s.z-u.z)<1.5;return}}
  if(u.wantH!=null&&!enemyNear(p.ix,u.x,u.z,8)){const h=p.hs.find(o=>o.i===u.wantH);if(h){u.fight=false;u.tgt=null;u.go={x:h.x,z:h.z,stop:.5};return}u.wantH=null}
  let ax,az,face,eng=16,post=null;const gk=m==='kale'||(m==='takip'&&(!C0||C0.dead))?guardK(p,gs):null;
  if(m==='takip'&&C0&&!C0.dead){ax=C0.x;az=C0.z;face=C0.a}
  else if(gk!=null){post=castlePost(gk,grpIx(p,u));ax=post.x;az=post.z;face=post.a;eng=CW+22}
  else if(m==='kale'||m==='takip'){ax=u.x;az=u.z;face=u.a}
  else{const g=gs.goal||{x:u.x,z:u.z};ax=g.x;az=g.z;face=g.a||0;if(m==='hucum')eng=55}
  let tgt=null;
  if(m==='hucum'&&gs.goal&&gs.goal.u!=null){const t=unitById(gs.goal.u);if(t&&!t.dead){tgt=t;gs.goal.x=t.x;gs.goal.z=t.z}else gs.goal.u=null}
  if(!tgt&&m==='hucum'&&gs.goal&&gs.goal.c!=null){const c=CS[gs.goal.c];if(!c.ruined&&c.owner!==p.ix){const e=enemyNear(p.ix,u.x,u.z,14);if(e)tgt=e;else{const Y=S.castles[c.k].W(((u.k-1)%4-1.5)*3,4-Math.floor((u.k-1)/4)*3);u.fight=false;u.tgt=null;u.go={x:Y.x,z:Y.z,stop:.8};return}}else{const ck=gs.goal.c;gs.goal.c=null;if(c.owner===p.ix){gs.mode='kale';gs.goal={c:ck}}}}
  if(!tgt){const e=enemyNear(p.ix,u.x,u.z,Math.max(eng,T.okR||0));if(e&&Math.hypot(e.x-ax,e.z-az)<eng+20)tgt=e}
  if(!tgt&&T.okR&&m!=='pusu'){const a=archNear(p.ix,u.x,u.z,T.okR+4);if(a&&Math.hypot(a.x-ax,a.z-az)<Math.max(eng,30)+20)tgt=a}
  u.tgt=tgt;
  if(tgt){const d=Math.hypot(tgt.x-u.x,tgt.z-u.z),want=tgt.arch?20:T.rng-.2+(u.horse?.7:0);
    // defending a castle: each man keeps his post on the walls and shoots; only one who comes into the yard (or right up to the post) is met with the sword
    if(post&&!tgt.arch&&!(inYard(gk,tgt.x,tgt.z)||Math.hypot(tgt.x-post.x,tgt.z-post.z)<6)){u.go={x:post.x,z:post.z,stop:.5};u.fight=d<=T.okR&&!tgt.hid;return}
    if(d>want)u.go={x:tgt.x,z:tgt.z,stop:want};else u.go=null;
    u.fight=d<=want+.4||(d<=T.okR&&!tgt.hid);return}
  u.fight=false;if(post){u.go={x:post.x,z:post.z,stop:.5,face:post.a};return}const s=slotPos(u,ax,az,face,p.G&&m!=='takip'?grpIx(p,u):undefined);u.go={x:s.x,z:s.z,stop:.6}}
// which castle a squad guards: the one it was sent to, or the commander's nearest
function guardK(p,gs){const ok=k=>k!=null&&CS[k]&&CS[k].owner===p.ix&&!CS[k].ruined;if(gs&&gs.goal&&ok(gs.goal.c))return gs.goal.c;const u=p.units[0];let best=null,bd=1e9;for(const k of p.castles){if(!ok(k))continue;const C=CASTLES[k],d=u&&!u.dead?Math.hypot(C.x-u.x,C.z-u.z):k===p.home?0:1;if(d<bd){bd=d;best=k}}return best}
// guard posts inside the walls: both sides of the gate first, then the corners, then along each wall; every man faces out
const POSTS=(()=>{const E=CW-3.2,o=[[-4.6,E],[4.6,E],[-E,E],[E,E],[-E,-E],[E,-E],[-E,-2],[E,-2],[-8.5,-E],[8.5,-E],[-8.8,E],[8.8,E],[-E,6],[E,6],[0,-E],[-E,-8.5],[E,-8.5]];return o.map(([x,z])=>({x,z,a:Math.atan2(x,z)}))})();
function castlePost(k,i){const C=S.castles[k],P=POSTS[i%POSTS.length],ring=Math.floor(i/POSTS.length),f=1-ring*.16,w=C.W(P.x*f,P.z*f);return{x:w.x,z:w.z,a:C.a+P.a}}
// a man's place in his own squad's ranks
function grpIx(p,u){let i=0;for(const o of p.units){if(o===u)return i;if(o.k>0&&!o.dead&&o.g===u.g)i++}return i}
function stepUnit(p,u,dt,t){u.cd=Math.max(0,u.cd-dt);u.flash=Math.max(0,u.flash-dt*4);if(u.dead)return;if(p.passive){u.mv=0;u.y=groundAt(u.x,u.z);if(u.kx||u.kz){u.x+=u.kx*dt*4;u.z+=u.kz*dt*4;u.kx*=.8;u.kz*=.8}return}
  const T=unitStats(p,u),sp=Math.min(T.sp*(u.horse?HORSE_SP:1)*(u.act?.4:1),u.horse&&p.guns.some(g=>(g.tow===0&&u.k===0)||(g.crew===u.k&&g.id===u.gun))?GUN.tow:99);let ix=0,iz=0;
  if(u.k===0&&p===ME&&gunMode){const c=gunMode;if(!p.guns.includes(c)||u.dead){leaveGun()}else{u.x=c.x-Math.sin(c.a)*2.3+Math.cos(c.a)*.5;u.z=c.z-Math.cos(c.a)*2.3-Math.sin(c.a)*.5;u.a=c.a;u.mv=0;u.y=groundAt(u.x,u.z);
    c.a-=input.jx*dt*.9;c.el=clamp((c.el??.22)-input.jy*dt*.35,.02,.75);return}}
  if(u.k===0&&p===ME){if(VIEW){const e=enemyNear(p.ix,u.x,u.z,T.rng+1.2);if(e&&!u.act&&u.cd<=0){VIEW_HOLD=1;const v=VIEW;VIEW=0;action();VIEW=v}}else{worldInput();ix=input.x;iz=input.z}}
  else{if(u.k===0&&p.bot)botCmdThink(p,u,t,dt);else if(u.k>0){u.think=(u.think||0)-dt;if(u.think<=0){u.think=.25+Math.random()*.15;soldierThink(p,u)}}
    const g=u.go?arenaVia(u,siteVia(u,viaGate(u,u.go))):null;if(g){const dx=g.x-u.x,dz=g.z-u.z,d=Math.hypot(dx,dz);if(d>(g.stop||.5)){ix=dx/d;iz=dz/d;if(u.go.slow&&Math.hypot(u.go.x-u.x,u.go.z-u.z)<12){ix*=.3;iz*=.3}if(d<3){ix*=Math.max(.3,d/3);iz*=Math.max(.3,d/3)}}}
    if(u.fight&&u.tgt&&!u.act&&u.cd<=0){const tg=u.tgt,close=Math.hypot(tg.x-u.x,tg.z-u.z)<=T.rng+1.5||armW(p)==='kilic';u.rngT=close?-9:gtime();u.a=Math.atan2(tg.x-u.x,tg.z-u.z)+(u.horse&&close?.55:0);u.act={t:0,dur:.6,hit:false,tgt:tg,v:(u.sw=(u.sw|0)^1)};u.cd=T.cd*(u.horse?.9:1)}}
  let il=Math.hypot(ix,iz);if(il>1){ix/=il;iz/=il;il=1}
  // walked into a tree or a wall and not getting anywhere: slip round it sideways for a moment
  if(u.side>0&&il>.05&&!(u.k===0&&p===ME)){u.side-=dt;const sd=u.sideD||1;const nx=ix*.35-iz*sd,nz=iz*.35+ix*sd,l=Math.hypot(nx,nz)||1;ix=nx/l*il;iz=nz/l*il}
  if(u.horse){const turn=il>.05?Math.abs(angD(u.a,Math.atan2(ix,iz))):0;u.gal=Math.max(0,Math.min(1,(u.gal||0)+(il>.75&&turn<.5&&!u.act?dt/2.2:-dt*1.6)))}else u.gal=0;
  if(u.horse&&u.k===0&&p===ME&&HWALK)u.gal=0;const ox=u.x,oz=u.z,g0=groundAt(u.x,u.z);let s2=sp*(1+.75*(u.gal||0));if(u.horse&&u.k===0&&p===ME&&HWALK)s2=Math.min(s2,2.4);if(g0<-.8)s2*=.5;
  if(il>.05){u.x+=ix*s2*dt;u.z+=iz*s2*dt;if(!u.act)u.a+=angD(u.a,Math.atan2(ix,iz))*Math.min(1,dt*(u.horse?6:10))}
  else if(u.go&&u.go.face!=null&&!u.act&&!u.fight)u.a+=angD(u.a,u.go.face)*Math.min(1,dt*4);
  if(u.kx||u.kz){u.x+=u.kx*dt*4;u.z+=u.kz*dt*4;u.kx*=Math.max(0,1-dt*6);u.kz*=Math.max(0,1-dt*6);if(Math.abs(u.kx)<.05)u.kx=0;if(Math.abs(u.kz)<.05)u.kz=0}
  const g1=groundAt(u.x,u.z),run=Math.hypot(u.x-ox,u.z-oz);if(run>1e-3&&(g1-g0)/run>1.3){u.x=ox;u.z=oz}
  // a horse at the gallop clears small things in its way (a rock, a heap of rubble) in one leap
  if(u.jumpT>0)u.jumpT=Math.max(0,u.jumpT-dt);
  else if(u.horse&&u.mv>5.2&&il>.4){const fx=Math.sin(u.a),fz=Math.cos(u.a);let low=false;for(const k of[1.8,3]){const px=u.x+fx*k,pz=u.z+fz*k;nodesNear(px,pz,2.5,n=>{if(!low&&n.hp>0&&n.t===2&&n.s<1.25&&Math.hypot(n.x-px,n.z-pz)<1.4*n.s+.6)low=true});
      if(!low)for(const C of S.castles){if(!CS[C.k].ruined||Math.abs(C.x-px)>CW+4||Math.abs(C.z-pz)>CW+4)continue;for(const r of C.rsegs)if(r[0]===r[2]&&r[4]<1.7&&Math.hypot(r[0]-px,r[1]-pz)<r[4]+.6){low=true;break}}if(low)break}
    if(low){u.jumpT=.62;if(p===ME||Math.hypot(u.x-cam.x,u.z-cam.z)<40)snd('kisne2',u.x,u.z,40,.4)}}
  collide(u,u.horse?.9:.35);
  if(il>.3&&!u.act){const got=Math.hypot(u.x-ox,u.z-oz)/Math.max(1e-3,s2*dt*il);u.stk=got<.25?(u.stk||0)+dt:Math.max(0,(u.stk||0)-dt);if(u.stk>.5){u.stk=0;u.side=1.2+Math.random();u.sideD=(u.sideD||1)*(Math.random()<.7?-1:1)}}
  // wedged for good (a corner, between two things): after a few seconds he squeezes through, a step at a time, towards where he wants to go
  if(il>.3&&!u.act){const got=Math.hypot(u.x-ox,u.z-oz)/Math.max(1e-3,s2*dt*il);u.wedge=got<.3?(u.wedge||0)+dt:Math.max(0,(u.wedge||0)-dt*.5);if(u.wedge>(u.k===0&&p===ME?1.6:3)){u.wedge=0;const nx=u.x+ix/il*1.4,nz=u.z+iz/il*1.4,g2=groundAt(nx,nz);if(g2>-1.2&&!(ARENA.segs&&Math.abs(Math.hypot(nx-ARENA.x,nz-ARENA.z)-(ARENA.r+ARENA.R)/2)<(ARENA.R-ARENA.r)/2)){u.x=nx;u.z=nz;collide(u,u.horse?.9:.35)}}}else u.wedge=0;
  u.vx=(u.x-ox)/Math.max(dt,1e-3);u.vz=(u.z-oz)/Math.max(dt,1e-3);u.mv=Math.hypot(u.vx,u.vz);u.y=Math.max(groundAt(u.x,u.z),-1.15);
  if(u.wantH!=null){const h=p.hs.find(o=>o.i===u.wantH);if(h&&Math.hypot(h.x-u.x,h.z-u.z)<2)mount(p,u,h)}
  if(u.act){u.act.t+=dt;if(!u.act.hit&&u.act.t>=u.act.dur*.5){u.act.hit=true;const tg=u.act.tgt;let sh=false;if(tg&&(tg.cs?!CS[tg.k].ruined:!tg.dead)){const d=tg.cs?castleGap(tg.k,u.x,u.z):Math.hypot(tg.x-u.x,tg.z-u.z);if(d<=(T.okR||T.rng+.8+(u.horse?.8:0))){strike(p,u,tg);sh=true}}if(!sh&&T.okR&&u.k===0){const a=u.a;shoot(p,u,{x:u.x+Math.sin(a)*40,z:u.z+Math.cos(a)*40,y:u.y+.6},T.ok*wMul(p,u))}}if(u.act.t>=u.act.dur)u.act=null}
  const z=zoneAt(t);if(outside(u.x,u.z,z)){u.zt=(u.zt||0)+dt;if(u.zt>=1){u.zt-=1;hurt(u,z.d,null,0,0)}}
  else if(t-(u.hurtT||-99)>8&&u.hp<u.mhp)u.hp=Math.min(u.mhp,u.hp+dt*.8)}
// the arena is walked into and out of only through its four gateways
function arenaVia(u,g){if(!g)return g;const A=ARENA,du=Math.hypot(u.x-A.x,u.z-A.z),dg=Math.hypot(g.x-A.x,g.z-A.z),inU=du<A.r+.5,inG=dg<A.r+.5;
  if(inU===inG)return g;     // both outside (the walls are slid along) or both inside: straight there
  const from=inU?g:u,ga=Math.round(Math.atan2(from.z-A.z,from.x-A.x)/(Math.PI/2))*(Math.PI/2),ox=A.x+Math.cos(ga)*(A.R+5),oz=A.z+Math.sin(ga)*(A.R+5),ix=A.x+Math.cos(ga)*(A.r-3),iz=A.z+Math.sin(ga)*(A.r-3);
  const ua=Math.atan2(u.z-A.z,u.x-A.x),inPass=Math.abs(angD(ua,ga))*Math.max(du,1)<4.2&&du>A.r-4&&du<A.R+6;
  if(inPass)return inU?{x:ox,z:oz,stop:.8}:{x:ix,z:iz,stop:.8};
  return inU?{x:ix,z:iz,stop:.8}:{x:ox,z:oz,stop:.8}}
// walls have one way through: anyone going in or out of a castle walks through its gate
function localIn(C,x,z){const dx=x-C.x,dz=z-C.z,c=Math.cos(C.a),s=Math.sin(C.a);return{x:dx*c-dz*s,z:dx*s+dz*c}}
function segBox(a,b,h){let t0=0,t1=1;const dx=b.x-a.x,dz=b.z-a.z;for(const[p,d]of[[a.x,dx],[a.z,dz]]){if(Math.abs(d)<1e-9){if(p<-h||p>h)return false;continue}let ta=(-h-p)/d,tb=(h-p)/d;if(ta>tb)[ta,tb]=[tb,ta];t0=Math.max(t0,ta);t1=Math.min(t1,tb);if(t0>t1)return false}return true}
function viaGate(u,g){
  // first: if we stand inside a castle and the goal is outside it, out through its gate
  for(const C of S.castles){if(Math.abs(u.x-C.x)>CW||Math.abs(u.z-C.z)>CW)continue;const a=localIn(C,u.x,u.z),b=localIn(C,g.x,g.z);
    if(Math.max(Math.abs(a.x),Math.abs(a.z))<CW-.5&&!(Math.max(Math.abs(b.x),Math.abs(b.z))<CW-.5)){const inner=C.W(0,CW-3.5),outer=C.W(0,CW+4.5);if(Math.abs(a.x)>2.2||a.z<CW-4.5)return{x:inner.x,z:inner.z,stop:.6};return{x:outer.x,z:outer.z,stop:.6}}}
  // next: a goal inside a castle is reached through its gate
  let T=g;for(const C of S.castles){if(Math.abs(g.x-C.x)>CW||Math.abs(g.z-C.z)>CW)continue;const b=localIn(C,g.x,g.z);if(Math.max(Math.abs(b.x),Math.abs(b.z))>=CW-.5)continue;
    const a=localIn(C,u.x,u.z);if(Math.max(Math.abs(a.x),Math.abs(a.z))<CW-.5)break;if(Math.abs(a.x)<2.2&&a.z>CW-1&&a.z<CW+6){const inner=C.W(0,CW-3.5);return{x:inner.x,z:inner.z,stop:.6}}const o=C.W(0,CW+4.5);T={x:o.x,z:o.z,stop:.6};break}
  // last: the nearest castle standing in the way is walked round by its corners
  let best=null,bd=1e9;for(const C of S.castles){const d=Math.hypot(C.x-u.x,C.z-u.z);if(d>bd||d>Math.hypot(T.x-u.x,T.z-u.z)+CW*2)continue;const a=localIn(C,u.x,u.z),b=localIn(C,T.x,T.z);if(Math.max(Math.abs(a.x),Math.abs(a.z))<CW-.5||Math.max(Math.abs(b.x),Math.abs(b.z))<CW-.5)continue;if(segBox(a,b,CW+1.5)){bd=d;best={C,a,b}}}
  if(best){const {C,a,b}=best,E=CW+5;let cc=null,cd=1e9;for(const c of[[E,E],[-E,E],[E,-E],[-E,-E]]){const p={x:c[0],z:c[1]};if(segBox(a,p,CW+1.2))continue;const d=Math.hypot(p.x-a.x,p.z-a.z)+Math.hypot(b.x-p.x,b.z-p.z);if(d<cd){cd=d;cc=p}}
    if(!cc){let m=1e9;for(const c of[[E,E],[-E,E],[E,-E],[-E,-E]]){const d=Math.hypot(c[0]-a.x,c[1]-a.z);if(d<m){m=d;cc={x:c[0],z:c[1]}}}}const w=C.W(cc.x,cc.z);return{x:w.x,z:w.z,stop:1.2}}
  return T}
// soldiers keep a little apart from each other
function separate(){const L=[];for(const p of PL)for(const u of p.units)if(!u.dead)L.push(u);const G=new Map();for(const u of L){const k=(Math.floor(u.x/3)+500)*2000+Math.floor(u.z/3)+500;let a=G.get(k);if(!a)G.set(k,a=[]);a.push(u)}
  for(const u of L){if(!PL[u.p].local)continue;const cx=Math.floor(u.x/3),cz=Math.floor(u.z/3),ru=u.horse?1.2:.55;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=G.get((cx+i+500)*2000+cz+j+500);if(!a)continue;for(const o of a){if(o===u)continue;const m=ru+(o.horse?1.2:.55),dx=u.x-o.x,dz=u.z-o.z,d=Math.hypot(dx,dz);if(d<m&&d>1e-4){const k=(m-d)/d*.5;u.x+=dx*k;u.z+=dz*k}}}}}

// ---------- the player's own commander: one button strikes ----------
let VIEW=0;const sqLead=g=>{let best=null;for(const u of ME.units)if(u.k>0&&!u.dead&&u.g===g&&(!best||u.k<best.k))best=u;return best};
function toggleView(){let n=VIEW;for(let i=0;i<4;i++){n=(n+1)%4;if(n===0||sqLead(n))break}if(TUT&&VIEW&&n===0)tutView=true;VIEW=n;if(VIEW){SEL=VIEW;syncCmd();tip(TL(`👁️ Bölük ${['','I','II','III'][VIEW]}: joystick bölüğü yürütür, büyük düğme en yakın düşmana saldırtır. Komutanına dönmek için 👁️'ye bas.`,`👁️ Squad ${['','I','II','III'][VIEW]}: the stick moves the squad, the big button sends it at the nearest enemy. Press 👁️ to go back to your commander.`),4)}else tip(TL('Komutanına döndün','Back to your commander'),1.4);$('mEye').lastChild.textContent=VIEW?['','I','II','III'][VIEW]:TL('Bölük','Squad')}
function squadTick(){if(!VIEW)return;const L=sqLead(VIEW);if(!L){VIEW=0;$('mEye').lastChild.textContent=TL('Bölük','Squad');return}
  worldInput();if(Math.hypot(input.x,input.z)>.15){const gx=L.x+input.x*14,gz=L.z+input.z*14;ME.G[VIEW]={mode:'git',goal:{x:gx,z:gz,a:Math.atan2(input.x,input.z)}};VIEW_MV=true}
  else if(VIEW_MV){VIEW_MV=false;ME.G[VIEW]={mode:'bekle',goal:{x:L.x,z:L.z,a:L.a}};syncCmd()}}
let VIEW_MV=false,VIEW_HOLD=0;
function squadCharge(){const L=sqLead(VIEW);if(!L)return;const e=enemyNear(ME.ix,L.x,L.z,60);if(e){ME.G[VIEW]={mode:'hucum',goal:{x:e.x,z:e.z,u:e.id}};markAt(e.x,e.z,'#ff5a3a');tip(TL('Bölük saldırıyor!','The squad charges!'),1.4)}else{const c=castleNear(ME.ix,L.x,L.z,60);if(c){ME.G[VIEW]={mode:'hucum',goal:{x:CASTLES[c.k].x,z:CASTLES[c.k].z,c:c.k}};tip(TL('Bölük kaleye saldırıyor','The squad storms the castle'),1.4)}else tip(TL('Yakında düşman yok','No enemy nearby'),1.2)}syncCmd()}
function action(){if(VIEW){squadCharge();return}if(gunMode){gunFire();return}const p=ME,u=p.units[0];if(!started||!u||u.dead||u.act||u.cd>0)return;const T=unitStats(p,u);
  let tgt=enemyNear(p.ix,u.x,u.z,T.rng+1.4+(u.horse?.8:0));const melee=!!tgt;
  if(!tgt){let bs=1e9;for(const q of PL){if(q.ix===p.ix||q.out)continue;for(const o of q.units){if(o.dead||(o.hid&&Math.hypot(o.x-u.x,o.z-u.z)>AMB_SEE))continue;const d=Math.hypot(o.x-u.x,o.z-u.z);if(d>T.okR)continue;const sc=d*(1+.35*Math.abs(angD(u.a,Math.atan2(o.x-u.x,o.z-u.z)))/Math.PI);if(sc<bs){bs=sc;tgt=o}}}}
  if(!tgt)tgt=archNear(p.ix,u.x,u.z,T.okR+4);
  if(tgt)u.a=Math.atan2(tgt.x-u.x,tgt.z-u.z)+(u.horse&&melee?.55:0);u.rngT=melee||armW(p)==='kilic'?-9:gtime();u.act={t:0,dur:.6,hit:false,tgt,v:(u.sw=(u.sw|0)^1)};u.cd=T.cd}

// ---------- the computer commanders ----------
function botPlan(p,t){if(p.out||!p.units.length)return;const u=p.units[0];
  const alive=p.units.filter(o=>o.k>0&&!o.dead).length;
  if(alive<MAXMEN(p)&&p.gold>=COST.asker)buy(p,'asker',R()<.6?'kilic':'arbalet');else if(p.lv.s<3&&p.gold>=COST.silah[p.lv.s])buy(p,'silah');else if(p.lv.z<3&&p.gold>=COST.zirh[p.lv.z])buy(p,'zirh');else if(p.guns.length<1&&alive>=5&&p.gold>=COST.top+60)buy(p,'top');else if(p.hs.length<5&&p.gold>=COST.at)buy(p,"at");else if(p.lv.k<3&&p.gold>=COST.kule[p.lv.k])buy(p,'kule');
  if(freeHorse(p,0,0,1e9)){const f=p.units.find(o=>!o.dead&&!o.horse&&o.wantH==null&&o.k>0);if(f)setHorse(p,f.k,true)}
  const z=zoneAt(t),home=p.home!=null?CASTLES[p.home]:null;
  if(p.threat&&t-p.threat.t<8&&home&&Math.hypot(p.threat.x-home.x,p.threat.z-home.z)<70){p.mode='hucum';p.goal={x:p.threat.x,z:p.threat.z};return}
  if(t<SETUP_T+50+(p.ix%5)*12||alive<4){p.mode=home?'kale':'takip';p.goal=null;return}
  if(u.dead){p.mode='kale';return}
  const e=enemyNear(p.ix,u.x,u.z,45);if(e){p.mode='hucum';p.goal={x:e.x,z:e.z,u:e.id};return}
  if(p.goal&&p.goal.c!=null&&!CS[p.goal.c].ruined&&CS[p.goal.c].owner!==p.ix&&p.mode==='hucum')return;
  let best=null,bd=1e9;for(const c of CS){if(c.ruined||c.owner===p.ix)continue;const C=CASTLES[c.k];if(outside(C.x,C.z,z,30))continue;const d=Math.hypot(C.x-u.x,C.z-u.z)+(c.owner==null?0:260)+(c.owner!=null&&PL[c.owner].units.filter(o=>!o.dead).length>alive?300:0);if(d<bd){bd=d;best=c}}
  if(best&&bd<750){p.mode='hucum';const C=CASTLES[best.k];p.goal={x:C.x,z:C.z,c:best.k};return}
  p.mode='takip'}
function botCmdThink(p,u,t,dt){u.think=(u.think||0)-dt;if(u.think>0)return;u.think=.3;if(armW(p)==='top'){const g=p.guns[0];if(g){u.go={x:g.x-Math.sin(g.a)*2.3,z:g.z-Math.cos(g.a)*2.3,stop:.6};u.fight=false;u.tgt=null;return}}const T=unitStats(p,u),z=zoneAt(t);
  const e=enemyNear(p.ix,u.x,u.z,T.okR?24:9);
  if(e&&u.hp>u.mhp*.3){const d=Math.hypot(e.x-u.x,e.z-u.z),want=T.rng-.2+(u.horse?.7:0);u.go=d>want?{x:e.x,z:e.z,stop:want}:null;u.tgt=e;u.fight=d<=want+.4||d<=T.okR;return}
  u.fight=false;u.tgt=null;
  // the ring is coming: get inside the next square in good time
  if(t>SETUP_T&&(z.shr||z.wait<45)&&outside(u.x,u.z,{h:z.next,cx:z.ncx,cz:z.ncz,r:Math.min(z.next*.3,70)},-2)){u.go={x:z.ncx+(u.x-z.ncx)*.2,z:z.ncz+(u.z-z.ncz)*.2,stop:4};return}
  if(u.wantH!=null){const h=p.hs.find(o=>o.i===u.wantH);if(h){u.go={x:h.x,z:h.z,stop:.5};return}u.wantH=null}
  {let best=null,bd=110;for(const c of CHESTS){if(c.taken)continue;const d=Math.hypot(c.x-u.x,c.z-u.z);if(d<bd&&!outside(c.x,c.z,z,10)){bd=d;best=c}}if(best){u.go={x:best.x,z:best.z,stop:.3};return}}
  {let ch=null,bd=70;for(const C of S.castles){const c=CS[C.k];if((c.gold<=0&&!c.wpn)||c.ruined||(c.owner!=null&&c.owner!==p.ix))continue;const d=Math.hypot(C.chest.x-u.x,C.chest.z-u.z);if(d<bd){bd=d;ch=C}}if(ch){u.go={x:ch.chest.x,z:ch.chest.z,stop:.5};return}}
  if(p.mode==='hucum'&&p.goal){const s=p.units.filter(o=>o.k>0&&!o.dead);let cx=0,cz=0;for(const o of s){cx+=o.x;cz+=o.z}if(s.length){cx/=s.length;cz/=s.length}else{cx=p.goal.x;cz=p.goal.z}
    const dx=p.goal.x-cx,dz=p.goal.z-cz,l=Math.hypot(dx,dz)||1;u.go={x:cx-dx/l*6,z:cz-dz/l*6,stop:1.5};
    if(p.goal.c!=null){const C=S.castles[p.goal.c];if(Math.hypot(C.x-u.x,C.z-u.z)<CW+30||Math.hypot(C.x-cx,C.z-cz)<CW+14){const y=C.W(0,0);u.go={x:y.x,z:y.z,stop:1.5}}}return}
  if(p.mode==='takip'){const s=p.units.filter(o=>o.k>0&&!o.dead);const tg=CS.filter(c=>!c.ruined&&c.owner!==p.ix).map(c=>CASTLES[c.k]).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];if(tg){const dx=tg.x-u.x,dz=tg.z-u.z,l=Math.hypot(dx,dz)||1;u.go={x:u.x+dx/l*20,z:u.z+dz/l*20,stop:1}}return}
  const y=p.home!=null?S.castles[p.home].yard:{x:u.x,z:u.z};u.go={x:y.x+Math.sin(p.ix)*3,z:y.z+Math.cos(p.ix)*3,stop:2}}

// ---------- spending gold ----------
function buyCastle(p){const u=p.units[0];let best=null,bd=1e9;for(const k of p.castles){if(CS[k].ruined)continue;const C=S.castles[k],d=u&&!u.dead?Math.hypot(C.x-u.x,C.z-u.z):k===p.home?0:1;if(d<bd){bd=d;best=C}}return best}
function buy(p,k,w){const home=buyCastle(p);
  if(k==='silah'||k==='zirh'||k==='kule'){const key=k==='silah'?'s':k==='zirh'?'z':'k',l=p.lv[key];if(l>=3||p.gold<COST[k][l])return false;p.gold-=COST[k][l];p.lv[key]++;return true}
  if(k==='asker'){if(p.gold<COST.asker||!home)return false;let i=0;for(let j=1;j<=MAXMEN(p);j++){const u=p.units.find(o=>o.k===j);if(!u||u.dead){i=j;break}}if(!i)return false;
    while(p.army.length<i)p.army.push({w:'kilic',h:false,g:p===ME&&SEL?SEL:1});if(p===ME&&SEL)p.army[i-1].g=SEL;
    p.gold-=COST.asker;const ww=w||p.army[i-1].w,y=home.yard;const nu=newUnit(p,i,ww,false,y.x+(Math.random()-.5)*4,y.z+(Math.random()-.5)*4);
    if(p.army[i-1].g)nu.g=p.army[i-1].g;const old=p.units.findIndex(o=>o.k===i);if(old>=0)p.units[old]=nu;else p.units.push(nu);p.army[i-1].w=ww;
    if(p.army[i-1].h)setHorse(p,i,true);return true}
  if(k==='top'){if(p.gold<COST.top||p.guns.length>=GUN.max||!home)return false;p.gold-=COST.top;let i=0;while(p.guns.some(g=>g.i===i))i++;const y=home.yard;p.guns.push(mkGun(p,i,y.x+3,y.z+3,home.a,p===ME?SEL||1:1));if(p===ME)tip(TL('Top avluda hazır! Atlıyken yanına git ve 💣 Bağla\'ya bas; ya da bölüğündeki atlı bir asker onu çeker. Durunca düşmana kendiliğinden ateş eder.','Cannon ready in the yard! Ride up to it and press 💣 Hitch, or a mounted man of its squad tows it. When it stops it fires at enemies by itself.'),5);return true}
  if(k==='at'){if(p.gold<COST.at||p.hs.length>=MAXH||!home)return false;p.gold-=COST.at;let i=0;while(p.hs.some(h=>h.i===i))i++;const sl=home.stable[i%10];p.hs.push(mkHorse(p,i,sl.x,sl.z,sl.a));return true}
  if(k==='onar'){const c=CS[p.home];if(!c||c.ruined||p.gold<COST.onar||c.hp>=c.mhp)return false;p.gold-=COST.onar;c.hp=Math.min(c.mhp,c.hp+400);return true}
  if(k==='iyiles'){const u=p.units[0];if(!u||u.dead||p.gold<COST.iyiles||u.hp>=u.mhp)return false;p.gold-=COST.iyiles;u.hp=Math.min(u.mhp,u.hp+100);return true}
  return false}
// put soldiers on horses or take them off (up to as many horses as the player has)
function setHorse(p,i,on){if(on&&armW(p)&&i===0){if(p===ME)tip(TL('Finalde herkes yaya savaşır','In the final everyone fights on foot'),2);return false}if(on&&inDuel(p)&&(i===0||DUEL.army)){if(p===ME)tip(TL('Düelloda herkes yaya savaşır','In a duel everyone fights on foot'),2);return false}const u=p.units.find(o=>o.k===i);if(i===0)p.cmdHorse=on;else p.army[i-1].h=on;if(!u||u.dead)return true;
  if(!on){if(u.horse)dismount(p,u);if(u.wantH!=null){const h=p.hs.find(o=>o.i===u.wantH);if(h)h.want=null;u.wantH=null}return true}
  if(u.horse||u.wantH!=null)return true;
  if(i===0&&p===ME){const h=freeHorse(p,u.x,u.z,4.5);if(h){mount(p,u,h);return true}
    // an enemy's horse standing loose: take it
    const st=foeHorse(p,u.x,u.z,6);if(st){p.tame={q:st.q.ix,i:st.h.i,t:0,u:0};tip(TL('🐎 Yabani at: yavaşça yanına git ve biraz bekle. Koşarsan kaçar!','🐎 A loose horse: walk up slowly and stay by it. Run at it and it bolts!'),3);return true}p.cmdHorse=false;const c=freeHorse(p,u.x,u.z,1e9);
    if(c){c.call=0;tip(TL('Islık çaldın: atın dörtnala geliyor 🐎','You whistled: your horse is on its way 🐎'),2.5);snd('kisne2',c.x,c.z,80,.6);return false}
    tip(TL('Boşta atın yok. Kalende 🔨 menüsünden at alabilirsin.','No free horse. Buy one at your castle (🔨).'),3);return false}
  const h=freeHorse(p,u.x,u.z,1e9);if(!h){if(i===0)p.cmdHorse=false;else p.army[i-1].h=false;return false}h.want=i;u.wantH=h.i;return true}
function setWeapon(p,i,w){p.army[i-1].w=w;const u=p.units.find(o=>o.k===i);if(!u||u.dead||u.w===w)return;const f=u.hp/u.mhp;u.w=w;u.mhp=UNIT[w].hp+(u.horse?HORSE_HP:0);u.hp=u.mhp*f}

// ---------- the host ----------
function pickHost(){const now=Date.now();if(gtime()>25)for(const p of PL){if(p.bot||p.local||p.out)continue;const gone=now-p.seen;if(gone>9000&&!p.gone){p.gone=true;feed(TL(`${p.name} bağlantısı koptu · 2 dk bekleniyor`,`${p.name} disconnected · waiting 2 min`))}if(gone>GRACE){eliminate(p);feed(TL(`${p.name} oyundan ayrıldı`,`${p.name} left the match`))}}
  // a player who has just come back never takes over the computer armies while someone else is running them
  const others=PL.some(p=>!p.bot&&p!==ME&&!p.out&&now-p.seen<9000);let h=-1;for(let i=0;i<PL.length;i++){const p=PL[i];if(p.bot)continue;if(p===ME&&REJ&&!REJ.synced&&others)continue;if(p===ME||now-p.seen<9000){h=i;break}}if(h<0)h=ME.ix;hostIx=h;
  const mine=iAmHost();for(const p of PL)if(p.bot&&p.local!==mine){p.local=mine;if(mine)for(const u of p.units)if(u.tx!=null){u.x=u.tx;u.z=u.tz;u.a=u.ta}}}
for(const p of PL)if(p.bot)p.local=iAmHost();

// ---------- input ----------
let cy=0,cp=.72,cd=50,joy=null,look=null,pinch=null;const keys=new Set();
const input={x:0,z:0,jx:0,jy:0};const camYawFwd=()=>({x:-Math.sin(cy),z:-Math.cos(cy)});
function worldInput(){const f=camYawFwd(),r={x:-f.z,z:f.x};input.x=f.x*-input.jy+r.x*input.jx;input.z=f.z*-input.jy+r.z*input.jx}
function setInput(jx,jy){input.jx=jx;input.jy=jy}
// the stick's fixed place, low on the left (the dashed ring shows it); the knob stays inside its rim
const joyC=()=>({x:SMALL?78:96,y:innerHeight-(SMALL?78:96)-(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab'))||0)});
function joyMove(e){let dx=e.clientX-joy.x,dy=e.clientY-joy.y;const m=48,l=Math.hypot(dx,dy);if(l>m){dx*=m/l;dy*=m/l}$('mJoy').firstChild.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;setInput(l>6?dx/m:0,l>6?dy/m:0)}
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function groundPick(sx,sy){ndc.set(sx/innerWidth*2-1,-(sy/innerHeight)*2+1);ray.setFromCamera(ndc,camera);const o=ray.ray.origin,d=ray.ray.direction;let t=0;for(let i=0;i<260;i++){t+=i<60?.8:3;const x=o.x+d.x*t,y=o.y+d.y*t,z=o.z+d.z*t;if(y<=groundAt(x,z))return{x,z}}return null}
// a short tap on the land gives the soldiers an order: an enemy or a castle to attack, or a place to go and hold
// a tap on one of your own men opens his little menu: mount or dismount, his squad, send him home
function ownAt(sx,sy){let best=null,bd=26;for(const u of ME.units){if(u.dead)continue;vp.set(u.x,u.y+(u.horse?1.9:1.1),u.z).project(camera);if(vp.z>1)continue;const d=Math.hypot((vp.x+1)/2*innerWidth-sx,(1-vp.y)/2*innerHeight-sy);if(d<bd){bd=d;best=u}}return best}
function unitMenu(u){const k=u.k,G=['','I','II','III'],nm=k===0?TL('Komutan','Commander'):TL('Asker','Soldier')+(u.g?' · '+TL('Bölük','Squad')+' '+G[u.g]:'');
  const pn=mkPanel(`<h2>${k===0?'👑':'🗡️🏹'} ${nm}</h2><p>❤️ ${Math.round(u.hp)}/${Math.round(u.mhp)} · 🗡️ ${TL('Sv','Lv')} ${wLv(ME,u)} · 🏹 ${TL('Sv','Lv')} ${bLv(ME,u)}${u.horse?' · 🐎':''}</p><div id="mUm" class="mShop"></div><button class="go" id="mX">${TL('Kapat','Close')}</button>`);pn.querySelector('#mX').onclick=closePanel;
  const box=pn.querySelector('#mUm'),btn=(ic,t,f,on=true)=>{const b=document.createElement('button');b.className='mCard ok';b.innerHTML=`<span class="ic">${ic}</span><b>${t}</b>`;b.disabled=!on;b.onclick=()=>{f();closePanel()};box.append(b)};
  const loose=!u.horse&&!ME.hs.some(h=>h.rider==null&&h.want==null)?foeHorse(ME,u.x,u.z,45):null;
  if(loose)btn('🐴',TL('Atı evcilleştir','Tame a horse'),()=>{if(k===0)ME.tame={q:loose.q.ix,i:loose.h.i,t:0};else u.tame={q:loose.q.ix,i:loose.h.i,t:0};tip(k===0?TL('Yavaşça ata yürü ve yanında bekle','Walk slowly to the horse and wait beside it'):TL('Askerin ata yavaşça yaklaşıyor','Your soldier creeps up on the horse'),2.5)});
  else btn('🐎',u.horse?TL('Attan in','Dismount'):TL('Ata bin','Mount'),()=>{if(!setHorse(ME,k,!u.horse)&&!u.horse)tip(TL('Boşta at yok: kalenden at al ya da yabani bir atı evcilleştir','No free horse: buy one at a castle, or tame a loose one'),2.8)});
  if(k>0){btn('🔁',TL('Bölüğü','Squad')+': '+G[u.g%3+1],()=>{const n=u.g%3+1;u.g=n;if(ME.army[k-1])ME.army[k-1].g=n;syncCmd();tip(TL(`Bölük ${G[n]}`,`Squad ${G[n]}`),1.4)});
    btn('🎯',TL('Bölüğünü seç','Pick his squad'),()=>{SEL=u.g;syncCmd();tip(TL(`Bölük ${G[u.g]} seçildi: emirler ona gider`,`Squad ${G[u.g]} picked: orders go to it`),2)});
    btn('👣',TL('Beni takip et','Follow me'),()=>{ME.G[u.g]={mode:'takip',goal:null};syncCmd()});btn('🏰',TL('Kaleye dön','Back to castle'),()=>{ME.G[u.g]={mode:'kale',goal:null};syncCmd()})}
  else{btn('🔨',TL('Kale pazarı','Castle market'),()=>setTimeout(openShop,0));btn('⚔️',TL('Ordu','Army'),()=>setTimeout(openArmy,0))}}
function tapOrder(sx,sy){if(!started||ME.out)return;{const o=ownAt(sx,sy);if(o){unitMenu(o);return}}const g=groundPick(sx,sy);if(!g)return;
  {const fh=foeHorse(ME,g.x,g.z,2.6);if(fh){let w=null,bd=1e9;for(const u of ME.units){if(u.dead||u.horse||u.k===0||u.tame)continue;const d=Math.hypot(u.x-fh.h.x,u.z-fh.h.z);if(d<bd){bd=d;w=u}}
    const pn=mkPanel(`<h2>🐴 ${TL('Yabani at','Loose horse')}</h2><p>${TL('Yavaşça yaklaşan biri onu evcilleştirir. Koşarak gelene kaçar.','Whoever walks up slowly tames it. It bolts from anyone who runs at it.')}</p><div id="mUm" class="mShop"></div><button class="go" id="mX">${TL('Kapat','Close')}</button>`);pn.querySelector('#mX').onclick=closePanel;const box=pn.querySelector('#mUm');
    const b1=document.createElement('button');b1.className='mCard ok';b1.innerHTML=`<span class="ic">🗡️</span><b>${TL('Asker gitsin','Send a soldier')}</b>`;b1.disabled=!w;b1.onclick=()=>{w.tame={q:fh.q.ix,i:fh.h.i,t:0};closePanel();tip(TL('Askerin ata yavaşça yaklaşıyor','Your soldier creeps up on the horse'),2)};box.append(b1);
    const b2=document.createElement('button');b2.className='mCard ok';b2.innerHTML=`<span class="ic">👑</span><b>${TL('Ben giderim','I will go')}</b>`;b2.onclick=()=>{ME.tame={q:fh.q.ix,i:fh.h.i,t:0};closePanel();markAt(fh.h.x,fh.h.z,'#ffd36a');tip(TL('Ata yavaşça yürü (koşma!) ve yanında bekle','Walk slowly to it (don’t run!) and wait beside it'),3)};box.append(b2);return}}let best=null,bd=4;for(const p of PL){if(p===ME||p.out)continue;for(const u of p.units){if(u.dead)continue;const d=Math.hypot(u.x-g.x,u.z-g.z);if(d<bd){bd=d;best=u}}}
  if(best){ME.mode='hucum';ME.goal={x:best.x,z:best.z,u:best.id};markAt(best.x,best.z,'#ff5a3a');tip(TL('Askerler hedefe saldırıyor','Soldiers attack the target'),1.6);order();return}
  for(const c of S.castles){if(Math.abs(g.x-c.x)<CW+3&&Math.abs(g.z-c.z)<CW+3){const s=CS[c.k];if(s.owner===ME.ix){ME.mode='kale';ME.goal={c:c.k};tip(TL(`Askerler ${CASTLES[c.k].ad} kalesini korumaya gidiyor`,`Soldiers go to guard ${CASTLES[c.k].en}`),1.8)}else if(!s.ruined){ME.mode='hucum';ME.goal={x:c.x,z:c.z,c:c.k};tip(TL('Askerler kalenin avlusuna giriyor. Kaleyi almak için komutanınla avluya gir ve içeride düşman kalmayınca bayrak dolana kadar bekle.','Soldiers go into the castle yard. To take it, bring your commander into the yard and hold it until the flag fills, with no defenders left inside.'),4)}markAt(c.x,c.z,'#ff5a3a');order();return}}
  const amb=ME.G[SEL||1].mode==='pusu',c0=ME.units[0],fa=c0?Math.atan2(g.x-c0.x,g.z-c0.z):0;ME.mode=amb?'pusu':'git';ME.goal={x:g.x,z:g.z,a:fa};markAt(g.x,g.z,amb?'#7fd06a':'#ffffff');tip(amb?TL('Bölük oraya gidip pusu kuracak','The squad goes there and lies in ambush'):TL('Askerler oraya gidip bekleyecek','Soldiers go there and hold'),1.5);order()}

// first-match guide: one step at a time, with an arrow on screen pointing at where to go
let guide=TUT?{i:0,t0:0}:null;
const GSTEPS0=[
 {t:()=>TL('Avludaki sandığı aç','Open the chest in the yard'),d:()=>TL('Sandığın üstüne yürü: altın senin.','Walk onto the chest: the gold is yours.'),
  at:()=>ME.home!=null?S.castles[ME.home].chest:null,ok:()=>ME.home==null||CS[ME.home].gold<=0},
 {t:()=>TL('Kapıdan dışarı çık','Leave through the gate'),d:()=>TL('Sol alttaki joystickle yürü. Askerlerin peşinden gelir.','Walk with the stick at the bottom left. Your men follow.'),
  at:()=>ME.home!=null?S.castles[ME.home].gate:null,ok:()=>{const u=ME.units[0],C=ME.home!=null?S.castles[ME.home]:null;return !C||(u&&Math.hypot(u.x-C.x,u.z-C.z)>CW+6)}},
 {t:()=>TL('Ata bin','Mount a horse'),d:()=>TL('🐎 Çağır: atın sana koşar. Yanına gelince 🐎 Bin.','🐎 Call: your horse runs to you. Then press 🐎 Mount.'),
  at:()=>{const u=ME.units[0];if(!u)return null;let b=null,bd=1e9;for(const h of ME.hs){if(h.rider!=null)continue;const d=Math.hypot(h.x-u.x,h.z-u.z);if(d<bd){bd=d;b=h}}return b},ok:()=>{const u=ME.units[0];return (u&&u.horse)||!ME.hs.length}},
 {t:()=>TL('Harabeden silah al','Get a weapon from a ruin'),d:()=>TL('Ok seni en yakın sandığa götürür. Daha iyi silah, daha çok hasar.','The arrow leads to the nearest chest. Better weapon, more damage.'),
  at:()=>{const u=ME.units[0];if(!u)return null;let b=null,bd=1e9;for(const c of CHESTS){if(c.taken)continue;const d=Math.hypot(c.x-u.x,c.z-u.z);if(d<bd){bd=d;b=c}}return b},ok:()=>ME.units.some(o=>!o.dead&&(o.wl||1)>1)||ME.lv.s>0},
 {t:()=>TL('Bir kale daha al','Take another castle'),d:()=>TL('Komutanınla avluya gir, içeride düşman kalmayınca bayrak dolana kadar bekle.','Walk your commander into the yard and hold it until the flag fills.'),
  at:()=>{const u=ME.units[0];if(!u)return null;let b=null,bd=1e9;for(const C of S.castles){const c=CS[C.k];if(c.ruined||c.owner===ME.ix)continue;const d=Math.hypot(C.x-u.x,C.z-u.z)+(c.owner!=null?400:0);if(d<bd){bd=d;b=C}}return b},ok:()=>ME.castles.length>=2},
];
const nodesNear0=(x,z,r)=>{let f=false;nodesNear(x,z,r,n=>{if(n.hp>0&&n.t!==5)f=true});return f};
const near=(o,r)=>{const u=ME.units[0];return u&&o&&Math.hypot(o.x-u.x,o.z-u.z)<r};
const rival=()=>PL.find(p=>p.passive),rivalC=()=>{const r=rival();return r&&r.units[0]};
// the lesson, one small thing at a time; the glowing button is always the one to press
const GSTEPS=TUT?[
 {t:()=>TL('Etrafına bak','Look around'),h:()=>TL('Ekranın SAĞ yarısında parmağını sağa sola kaydır.','Drag your finger left and right on the RIGHT half of the screen.'),d:()=>TL('Kamera komutanının etrafında döner. Yukarı aşağı kaydırırsan bakış açısı değişir, iki parmakla yakınlaşıp uzaklaşırsın. Sol yarı ise yürümek içindir.','The camera turns round your commander. Drag up and down to tilt it, pinch with two fingers to zoom. The left half is for walking.'),at:()=>null,ok:()=>tutLook>2.4},
 {...GSTEPS0[0],h:()=>TL('Sol alttaki joystick ile yeşil halkaya, sandığa yürü.','Walk to the chest in the green ring with the stick at the bottom left.'),d:()=>TL('Sol alttaki daireye parmağını koy ve kaydır: komutanın o yöne yürür. Avludaki sandığın üstüne basınca içindeki altın senin olur. Altınla asker, at ve silah alırsın.','Put your finger in the circle at the bottom left and slide: your commander walks that way. Step on the chest in the yard and its gold is yours. Gold buys men, horses and weapons.')},
 {...GSTEPS0[1],h:()=>TL('Yeşil halkadaki kapıdan dışarı çık.','Go out through the gate in the green ring.'),d:()=>TL('Kalenin tek kapısı vardır. Askerlerin seni takip eder. Kenarda çıkan sarı ok her zaman gideceğin yeri gösterir.','A castle has one gate. Your men follow you. The yellow arrow at the edge always points where to go.')},
 {...GSTEPS0[2],g:'#mRide',h:()=>{const u=ME.units[0];return u&&!u.horse&&freeHorse(ME,u.x,u.z,4.5)?TL('Parlayan 🐎 Bin düğmesine bas.','Press the glowing 🐎 Mount button.'):TL('Parlayan 🐎 Çağır düğmesine bas, atın koşarak gelsin.','Press the glowing 🐎 Call button: your horse gallops to you.')},d:()=>TL('Atlı komutan çok daha hızlı gider ve daha sert vurur. Dörtnala giderken küçük taşların üstünden atlar. Attan inmek için aynı düğmeye bas.','A mounted commander is much faster and hits harder. At the gallop he jumps small rocks. Press the same button to get off.')},
 {t:()=>TL('Askerini ata bindir','Put a soldier on a horse'),panel:true,g:'#mUm .mCard',h:()=>panel?TL('Parlayan Ata bin kartına dokun.','Tap the glowing Mount card.'):TL('Yeşil halkadaki askerine dokun.','Tap your soldier in the green ring.'),d:()=>TL('Kendi askerine dokunursan onun menüsü açılır: ata bindirir, bölüğünü değiştirir, kaleye gönderirsin. Asker boştaki atına yürüyüp biner. Ordu panelinde 🐎 düğmeleriyle de bindirebilirsin. Boşta atın yoksa kale pazarından at al ya da yabani bir atı evcilleştir.','Tap one of your men and his menu opens: put him on a horse, change his squad, send him home. He walks to the free horse and mounts. The 🐎 buttons in the Army panel do it too. No free horse? Buy one in the castle market or tame a loose one.'),
  at:()=>ME.units.find(o=>o.k>0&&!o.dead&&!o.horse)||null,ok:()=>ME.units.some(o=>o.k>0&&!o.dead&&(o.horse||o.wantH!=null)),start:()=>{const c=ME.units[0];if(c&&!ME.hs.some(h=>h.rider==null&&h.want==null)){let i=0;while(ME.hs.some(h=>h.i===i))i++;ME.hs.push(mkHorse(ME,i,c.x+3,c.z+3,0))}}},
 {t:()=>TL('Silah al','Pick up a weapon'),h:()=>TL('Yeşil halkadaki parlayan silahın üstünden geç.','Walk over the glowing weapon in the green ring.'),d:()=>TL('Herkesin elinde kılıç, sırtında arbalet vardır. Bulduğun silah seviyesi daha yüksekse alırsın. Kılıç yakından, arbalet uzaktan vurur. 6. seviyeden sonra silah alevle parlar.','Everyone carries a sword in hand and a crossbow on his back. A weapon you find is taken if it is better. The sword hits up close, the crossbow from afar. From level 6 a weapon burns with flame.'),
  at:()=>{const u=ME.units[0];let b=null,bd=1e9;for(const d of drops){const e=u?Math.hypot(d.x-u.x,d.z-u.z):0;if(e<bd){bd=e;b=d}}return b},ok:()=>ME.units.some(o=>!o.dead&&((o.wl||1)>1||(o.bl||1)>1))},
 {t:()=>TL('Ok at','Shoot'),g:'#mAct',h:()=>{const c=rivalC(),u=ME.units[0];return c&&u&&Math.hypot(c.x-u.x,c.z-u.z)>32?TL('Yeşil halkadaki eğitim rakibine biraz yaklaş.','Get a little closer to the practice rival in the green ring.'):TL('Şimdi parlayan büyük ⚔️ düğmesine bas.','Now press the big glowing ⚔️ button.')},d:()=>TL('Düşman uzaktaysa ⚔️ düğmesi arbaletle ok attırır; düşman yanında ya da arkanda olsa da ona döner. Ok az vurur ama uzaktan vurur.','When the enemy is far, ⚔️ fires your crossbow; he can be beside or behind you, you turn to him. A bolt hits lightly, but from afar.'),at:()=>rivalC(),ok:()=>tutShot},
 {t:()=>TL('Kılıçla vur','Use the sword'),g:'#mAct',h:()=>{const c=rivalC(),u=ME.units[0];return c&&u&&Math.hypot(c.x-u.x,c.z-u.z)>3.5?TL('Rakibin tam yanına git.','Walk right up to the rival.'):TL('Parlayan ⚔️ düğmesine tekrar tekrar bas!','Press the glowing ⚔️ button again and again!')},d:()=>TL('Yakındaki düşmana ⚔️ kılıçla vurur; kılıç oktan çok daha serttir. Arkadan vurursan daha da sert, atlı hücum daha da sert vurur. Rakibi yen!','Up close ⚔️ cuts with the sword, far harder than a bolt. From behind it hits harder still, and a mounted charge hardest. Beat the rival!'),at:()=>rivalC(),ok:()=>tutKills>=1},
 {t:()=>TL('Askerlerine emir ver','Order your men'),h:()=>TL('Yeşil halkaya kısa dokun: askerlerin oraya gider.','Tap the green ring once: your men go there.'),d:()=>TL('Yere kısa dokunursan askerlerin oraya gidip bekler, bir düşmana dokunursan ona saldırırlar, kendi kalene dokunursan onu korurlar. Alttaki düğmeler de emirdir: Takip, Hücum, Pusu, Bekle, Kaleye.','Tap the ground and your men go there and wait; tap an enemy and they attack; tap your own castle and they guard it. The buttons below are orders too: Follow, Charge, Ambush, Hold, Castle.'),
  at:()=>{const u=ME.units[0];if(!u)return null;if(!guide.oat||Math.hypot(guide.oat.x-u.x,guide.oat.z-u.z)>30){const a=cy+Math.PI;guide.oat={x:u.x+Math.sin(a)*14,z:u.z+Math.cos(a)*14}}return guide.oat},ok:()=>ME.G[1]&&(ME.G[1].mode==='git'||ME.G[1].mode==='hucum'||ME.G[1].mode==='pusu')},
 {t:()=>TL('Askerlerin gözünden bak','See through your squad'),g:'#mEye',h:()=>VIEW?TL('Joystickle bölüğü yürüt, sonra 👁️ düğmesine tekrar bas.','Move the squad with the stick, then press 👁️ again.'):TL('Parlayan 👁️ Bölük düğmesine bas.','Press the glowing 👁️ Squad button.'),d:()=>TL('Bu düğmeyle kamera askerlerine geçer: joystick onları yürütür, ⚔️ onları en yakın düşmana saldırtır. Komutanın uzaktayken bile ordunu böyle yönetirsin. Tekrar basınca sırayla diğer bölüklere, sonra komutana dönersin.','With this button the camera goes to your men: the stick moves them, ⚔️ sends them at the nearest enemy. This way you lead your army even when your commander is far away. Press again to go to the other squads and back to your commander.'),at:()=>null,ok:()=>tutView},
 {t:()=>TL('Asker al','Hire a soldier'),panel:true,g:'#mShop,#mRec .mCard:first-child',h:()=>panel?TL('Parlayan Asker kartına dokun.','Tap the glowing Soldier card.'):TL('Parlayan 🔨 Kale düğmesine bas.','Press the glowing 🔨 Castle button.'),d:()=>TL('Kale pazarında asker, at, top, daha iyi silah ve zırh alırsın. Yeni asker komutanına en yakın kalenden çıkar. Altın düşman öldürerek ve sandıklardan gelir.','In the castle market you buy men, horses, cannons, better weapons and armour. A new man comes out at the castle nearest your commander. Gold comes from kills and chests.'),at:()=>null,ok:()=>ME.units.filter(o=>o.k>0&&!o.dead).length>(guide.n0??99),start:()=>{guide.n0=ME.units.filter(o=>o.k>0&&!o.dead).length;ME.gold=Math.max(ME.gold,300)}},
 {t:()=>TL('Haritayı aç','Open the map'),g:'#mMini',panel:true,h:()=>mapOpen?TL('Haritaya bak, sonra İleri’ye bas.','Look at the map, then press Next.'):TL('Sağ üstteki parlayan küçük haritaya dokun.','Tap the glowing small map at the top right.'),d:()=>TL('Büyük haritada kaleler ve sahipleri, tepe ve vadi adları, sandıklar, mor daralan alan ve ortadaki Büyük Arena görünür. Parmakla kaydırır, + ve − ile yakınlaşırsın.','The big map shows the castles and their owners, the names of hills and valleys, the chests, the closing purple ring and the Great Arena in the middle. Drag to move, + and − to zoom.'),at:()=>null,ok:()=>!!mapOpen},
 {t:()=>TL('Büyük Arena','The Great Arena'),h:()=>TL('Okumayı bitirince İleri’ye bas.','Press Next when you have read this.'),d:()=>TL('Mor alan zamanla daralır, dışında kalan can kaybeder; alan en sonda haritanın ortasındaki Büyük Arena’da durur. Son 4 komutan kalınca ARENA FİNALİ başlar: arenaya gir, açılan ekranda nasıl savaşılacağını oyla (herkes tek ya da 2v2; kılıç, ok, top ya da serbest). Herkes yaya ve eşit silahla, yakından bakışla savaşır. Kaybeden elenir, son kalan kazanır.','The purple ring closes in over time; outside it you lose health. It ends at the Great Arena in the middle of the map. With 4 or fewer commanders left, go to the glowing Duel Stone in the middle of the arena (or press ⚔️ Arena) and call a rival out. In a duel everyone fights on foot and the loser is out.'),at:()=>({x:ARENA.x,z:ARENA.z}),ok:()=>gtime()-(guide.t0||1e9)>4},
]:[];
// the practice rival waits in the open a little way out from your gate, with two men; a sword and a crossbow lie on the ground by the gate
function tutSetup(){const r=rival();if(!r||ME.home==null)return;const C=S.castles[ME.home];let g=C.W(0,CW+30);
  search:for(const rr of[30,26,36,42,50,60])for(const lx of[0,8,-8,16,-16,24,-24]){const q=C.W(lx,CW+rr);let dry=true;for(const[ox,oz]of[[0,0],[4,0],[-4,0],[0,4],[0,-4]])if(groundAt(q.x+ox,q.z+oz)<1.2)dry=false;if(dry&&!nodesNear0(q.x,q.z,3)){g=q;break search}}
  const mk=(k,dx,dz)=>{const u=newUnit(r,k,'kilic',false,g.x+dx,g.z+dz);u.hp=u.mhp=k?60:180;u.hx0=u.x;u.hz0=u.z;u.a=Math.atan2(C.x-u.x,C.z-u.z);return u};
  r.units=[mk(0,0,0),mk(1,3,2),mk(2,-3,2)];r.local=true;const d1=C.W(-4,CW+9),d2=C.W(4,CW+9);drops.push({id:990001,x:d1.x,z:d1.z,lv:4,t:0,k:'k'},{id:990002,x:d2.x,z:d2.z,lv:4,t:0,k:'a'})}
function tutDone(){guide=null;const pn=mkPanel(`<h2>🏆 ${TL('Eğitim bitti!','Lesson done!')}</h2><p>${TL('Artık hazırsın komutan. Gerçek maçta 20 komutan var: silah topla, kale al, ordunu büyüt ve arenada son kalan ol.','You are ready, commander. In a real match there are 20 commanders: gather weapons, take castles, grow your army and be the last one in the arena.')}</p><button class="go" id="mAgain">${TL('Yapay zekayla oyna','Play the computer')}</button><button class="go" id="mHome2" style="background:rgba(20,26,34,.9);color:#f6ecd4">${TL('Ana menü','Main menu')}</button>`);
  try{localStorage.setItem('mdn_egitim','1')}catch(e){}
  pn.querySelector('#mAgain').onclick=()=>{try{sessionStorage.setItem('cephe_auto',JSON.stringify({id:A.id,m:{room:'mdnbot'+Math.random().toString(36).slice(2,9),big:true,seed:(Math.random()*4294967295)>>>0,t0:Date.now()+2500,players:[{id:A.id,name:ME.name}]}}))}catch(e){}location.reload()};
  pn.querySelector('#mHome2').onclick=()=>{try{localStorage.setItem('cephe_mod','big')}catch(e){}location.href=location.pathname+'?m=big'}}
function guideEnd(){guide=null;try{localStorage.setItem('mdn_guide','1')}catch(e){}$('mGuide').style.display='none';$('mGArr').style.display='none'}
// the lesson: one task at a time in a panel at the top that cannot be closed. The button to press glows and a finger points at it;
// the place to go has a green ring. When the task is done the panel turns green and Next takes you on
function lessonTick(){const box=$('mLes'),F=$('mFinger');if(!guide||!started||ME.out){box.style.display='none';F.style.display='none';return}
  if(guide.i>=GSTEPS.length){box.style.display='none';F.style.display='none';for(const e of document.querySelectorAll('.mGlow'))e.classList.remove('mGlow');if(!guide.fin){guide.fin=1;tutDone()}return}
  const st=GSTEPS[guide.i];if(guide.si!==guide.i){guide.si=guide.i;guide.t0=gtime();guide.ok=false;if(st.start)st.start()}
  if(!guide.ok){let d=false;try{d=st.ok()}catch(e){}if(d){guide.ok=true;SES.para&&SES.para();setTimeout(()=>SES.para&&SES.para(),160)}}
  box.style.display=panel&&!st.panel?'none':'block';box.classList.toggle('ok',guide.ok);box.querySelector('.h b').textContent=(guide.ok?'✔ ':'🎯 ')+st.t();box.querySelector('.h i').textContent=`${guide.i+1} / ${GSTEPS.length}`;
  const t=guide.ok?TL('Harika! Görev tamam. Hazır olunca İleri’ye bas.','Great! Task done. Press Next when you are ready.'):(st.h?st.h():st.t());if(box.querySelector('.t').textContent!==t)box.querySelector('.t').textContent=t;const x=st.d();if(box.querySelector('.x').textContent!==x)box.querySelector('.x').textContent=x;
  const nx=box.querySelector('.nx');nx.textContent=guide.i+1>=GSTEPS.length?TL('Bitir','Finish'):TL('İleri ▶','Next ▶');
  for(const e of document.querySelectorAll('.mGlow'))if(guide.ok||!st.g||!e.matches(st.g))e.classList.remove('mGlow');let fe=null;if(!guide.ok&&st.g)for(const e of document.querySelectorAll(st.g)){if(e.offsetParent===null)continue;e.classList.add('mGlow');fe=fe||e}
  if(fe&&(!panel||st.panel)){const r=fe.getBoundingClientRect(),right=r.left+r.width/2<innerWidth*.45;F.classList.toggle('r',right);F.firstChild.textContent=right?'👈':'👉';F.lastChild.textContent=TL('Buraya bas','Tap here');F.style.display='flex';const fw=F.offsetWidth||130;F.style.top=(r.top+r.height/2-22)+'px';F.style.left=(right?r.right+6:r.left-fw-6)+'px'}else F.style.display='none';
  if(!guide.ok){const o=st.at();if(o){const m=S.fx.mark;m.visible=true;m.position.set(o.x,groundAt(o.x,o.z)+.25,o.z);m.material.color.set('#7dff8a');m.scale.setScalar(1.6+.25*Math.sin(gtime()*5));markT=.2}}}
$('mLes').querySelector('.nx').onclick=()=>{if(!guide||!guide.ok)return;guide.i++;SES.para&&SES.para()};
function guideTick(){if(TUT){lessonTick();return}const box=$('mGuide');if(!guide||!started||ME.out||gunMode||mapOpen||panel){box.style.display='none';return}
  if(guide.si!==guide.i){guide.si=guide.i;guide.t0=gtime();const st=GSTEPS[guide.i];if(st&&st.start)st.start()}
  while(guide.i<GSTEPS.length&&GSTEPS[guide.i].ok()){guide.i++;guide.t0=gtime();guide.si=guide.i;const st=GSTEPS[guide.i];if(st&&st.start)st.start();if(guide.i<GSTEPS.length){SES.para&&SES.para();tip(TL('✔ Aferin! Sıradaki görev solda.','✔ Well done! Next task on the left.'),2)}}
  for(const e of document.querySelectorAll('.mGlow'))e.classList.remove('mGlow');{const st=GSTEPS[guide.i];if(st&&st.g)for(const e of document.querySelectorAll(st.g))e.classList.add('mGlow')}
  if(guide.i>=GSTEPS.length){for(const e of document.querySelectorAll('.mGlow'))e.classList.remove('mGlow');box.style.display='none';$('mGArr').style.display='none';tutDone();return}
  const g=GSTEPS[guide.i],h=`🎯 ${TL('Görev','Task')} ${guide.i+1}/${GSTEPS.length}`;box.style.display='block';if(box.firstChild.textContent!==h)box.firstChild.textContent=h;const tx=g.t()+' — '+g.d();if(box.children[1].textContent!==tx){box.children[1].innerHTML='<em></em> ';box.children[1].firstChild.textContent=g.t();box.children[1].append(g.d())}}
$('mGuide').lastChild.onclick=guideEnd;
const _gv=new THREE.Vector3();
function guideArrow(){const A=$('mGArr');if(!guide||!started||ME.out||gunMode||mapOpen||panel||guide.i>=GSTEPS.length||(TUT&&guide.ok)){A.style.display='none';return}
  const o=GSTEPS[guide.i].at(),u=ME.units[0];if(!o||!u||u.dead){A.style.display='none';return}
  const d=Math.hypot(o.x-u.x,o.z-u.z);if(d<3){A.style.display='none';return}
  _gv.set(o.x,groundAt(o.x,o.z)+2.2,o.z).applyMatrix4(camera.matrixWorldInverse);const behind=_gv.z>0;_gv.applyMatrix4(camera.projectionMatrix);
  let x=_gv.x,y=_gv.y;if(behind){x=-x;y=-y}const W=innerWidth,H=innerHeight,on=!behind&&Math.abs(x)<.85&&Math.abs(y)<.8;
  let sx,sy,rot;if(on){sx=(x+1)/2*W;sy=(1-y)/2*H-26-Math.sin(performance.now()/180)*5;rot=180}else{const l=Math.hypot(x,y)||1,ex=x/l,ey=y/l;sx=W/2+ex*W*.3;sy=H*.47-ey*H*.27;rot=Math.atan2(ex,ey)*180/Math.PI}
  A.style.display='block';A.style.left=sx+'px';A.style.top=sy+'px';A.firstChild.style.transform=`rotate(${rot}deg)`;const t=Math.round(d)+' m';if(A.lastChild.textContent!==t)A.lastChild.textContent=t}
// a ball landing: a thud and a crater on land; in water a muffled boom and a column of spray
function landFx(x,z){if(groundAt(x,z)<-.4){splashAt(x,z,2.4);snd('suBomba',x,z,220,1)}else snd('gulle',x,z,200,1)}
function splashAt(x,z,k=1){chips(x,.1,z,'#e4f3ff',Math.round(10*k),2.6*k);smokeAt(x,.3,z,Math.max(1,Math.round(2*k)),1.1*k,'#eef6fb')}
let markT=0;function markAt(x,z,c){const m=S.fx.mark;m.visible=true;m.position.set(x,groundAt(x,z)+.2,z);m.material.color.set(c);markT=1.5}
cv.addEventListener('pointerdown',e=>{SES.init&&SES.init();try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(e.isPrimary&&e.pointerType!=='mouse'){if(joy&&joy.id!==e.pointerId){joy=null;$('mJoy').style.display='none';setInput(0,0)}if(look&&look.id!==e.pointerId)look=null;pinch=null}
  if(e.pointerType!=='mouse'&&!joy){const c=joyC();if(Math.hypot(e.clientX-c.x,e.clientY-c.y)<Math.min(150,innerHeight*.36)){joy={id:e.pointerId,x:c.x,y:c.y};const J=$('mJoy');J.style.display='block';J.style.left=c.x+'px';J.style.top=c.y+'px';joyMove(e);return}}
  // a second finger on the right half while looking: pinch to zoom; anywhere else it is ignored (no stray zooming)
  if(look&&e.pointerType!=='mouse'){if(!pinch&&e.clientX>=innerWidth*.45)pinch={id:e.pointerId,d:Math.hypot(e.clientX-look.x,e.clientY-look.y),cd};return}
  look={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),mouse:e.pointerType==='mouse',btn:e.button}});
cv.addEventListener('pointermove',e=>{
  if(joy&&e.pointerId===joy.id){joyMove(e);return}
  if(pinch&&e.pointerId===pinch.id&&look){const d=Math.hypot(e.clientX-look.x,e.clientY-look.y);cd=clamp(pinch.cd*pinch.d/Math.max(d,20),6,60);return}
  if(look&&e.pointerId===look.id){const dx=e.clientX-look.x,dy=e.clientY-look.y;look.x=e.clientX;look.y=e.clientY;if(pinch)return;if(gunMode){gunMode.a-=dx*.004;gunMode.el=clamp((gunMode.el??.22)-dy*.003,.02,.75);return}cy-=dx*.006;if(TUT)tutLook+=Math.abs(dx*.006);cp=clamp(cp+dy*.004,.1,1.3)}});
const up=e=>{if(joy&&e.pointerId===joy.id){joy=null;$('mJoy').style.display='none';setInput(0,0);return}if(pinch&&e.pointerId===pinch.id){pinch=null;return}
  if(look&&e.pointerId===look.id){const tap=Math.hypot(e.clientX-look.x0,e.clientY-look.y0)<8&&performance.now()-look.t<350;if(tap){if(look.mouse&&look.btn===0)action();else tapOrder(e.clientX,e.clientY)}look=null;pinch=null}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('lostpointercapture',up);
// all fingers off the screen: nothing may stay held (a missed 'up' must never leave the stick stuck)
addEventListener('touchend',e=>{if(e.touches.length===0){if(joy){joy=null;$('mJoy').style.display='none';setInput(0,0)}look=null;pinch=null}},{passive:true});
addEventListener('touchcancel',()=>{if(joy){joy=null;$('mJoy').style.display='none';setInput(0,0)}look=null;pinch=null},{passive:true});document.addEventListener('visibilitychange',()=>{if(joy){joy=null;$('mJoy').style.display='none'}setInput(0,0);look=null;pinch=null;keys.clear()});
// no page zoom, no text selection loupe, no long-press menu over the game
for(const ev of['touchstart','touchmove'])cv.addEventListener(ev,e=>{if(e.cancelable)e.preventDefault()},{passive:false});for(const ev of['gesturestart','gesturechange','dblclick'])addEventListener(ev,e=>e.preventDefault(),{passive:false});cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{cd=clamp(cd*(1+Math.sign(e.deltaY)*.1),6,60);e.preventDefault()},{passive:false});
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys.add(k);SES.init&&SES.init();if(k===' ')action();if(k==='e'){if(gunMode)leaveGun();else{const g=gunNear(ME);if(g)enterGun(g)}}if(k==='1')setMode('takip');if(k==='2')setMode('hucum');if(k==='3')setMode('bekle');if(k==='4')setMode('kale');if(k==='b')openShop();if(k==='o')openArmy();if(k==='f'){const u=ME.units[0];if(u&&!u.dead)setHorse(ME,0,!u.horse)}if(k==='m')openMap();if(k==='escape')closePanel()});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function keyInput(){if(joy)return;if(!keys.size){if(input.jx||input.jy)setInput(0,0);return}let jx=0,jy=0;if(keys.has('a')||keys.has('arrowleft'))jx--;if(keys.has('d')||keys.has('arrowright'))jx++;if(keys.has('w')||keys.has('arrowup'))jy--;if(keys.has('s')||keys.has('arrowdown'))jy++;const l=Math.hypot(jx,jy)||1;setInput(jx/l,jy/l)}
// every on-screen button fires on the touch itself
function fastTap(el){if(!el||el._ft)return;el._ft=1;let last=0;el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;e.preventDefault();e.stopPropagation();last=performance.now();if(el.onclick)el.onclick(e)});
  el.addEventListener('click',e=>{if(performance.now()-last<700){e.stopImmediatePropagation();e.preventDefault()}},true)}
const hold={on:false};for(const sel of['#mCmd button','#mGrp button','#mSide button','#mMenu'])for(const el of document.querySelectorAll(sel))fastTap(el);
$('mAct').addEventListener('pointerdown',e=>{SES.init&&SES.init();hold.on=true;action();e.preventDefault()});for(const ev of['pointerup','pointercancel','pointerleave'])$('mAct').addEventListener(ev,()=>hold.on=false);
function setMode(m){ME.mode=m;const c=ME.units[0];if(m==='kale'){const k=guardK(ME,null);ME.goal=k!=null?{c:k}:null}if(m==='bekle'||m==='pusu')ME.goal=c?{x:c.x,z:c.z,a:c.a}:null;if(m==='hucum')ME.goal=c?{x:c.x+Math.sin(c.a)*12,z:c.z+Math.cos(c.a)*12}:null;
  tip((SEL?['',TL('I. bölük: ','Squad I: '),TL('II. bölük: ','Squad II: '),TL('III. bölük: ','Squad III: ')][SEL]:'')+{takip:TL('Askerler seni takip ediyor','Soldiers follow you'),hucum:TL('Hücum! Askerler yakındaki düşmana saldırıyor. Bir düşmana ya da kaleye dokunarak hedef de gösterebilirsin.','Charge! Soldiers attack the enemies nearby. Tap an enemy or a castle to point them at it.'),bekle:TL('Askerler burada bekliyor','Soldiers hold here'),pusu:TL('Pusu kuruldu: askerler burada saklanıyor, düşman yaklaşınca birden saldırırlar. Ormanda daha iyi. Başka bir yere dokunursan bölük oraya gidip pusu kurar.','Ambush set: the soldiers hide here and strike when an enemy comes close. Best in a wood. Tap elsewhere to send the squad there to lie in wait.'),kale:TL('Askerler kaleye dönüyor','Soldiers go back to the castle')}[m],m==='pusu'?5:2.5);order()}
function issue(){for(const gi of SEL?[SEL]:[1,2,3])ME.G[gi]={mode:ME.mode,goal:ME.goal?{...ME.goal}:null}}
function order(){issue();syncCmd()}
function syncCmd(){const m=ME.G[SEL||1].mode;for(const b of $('mCmd').children)b.classList.toggle('on',b.dataset.m===m||(m==='git'&&b.dataset.m==='bekle'));
  const n=[0,0,0,0];for(const u of ME.units)if(u.k>0&&!u.dead){n[0]++;n[u.g]++}
  for(const b of $('mGrp').children){const i=+b.dataset.g;b.classList.toggle('on',i===SEL);b.lastChild.textContent=n[i]}}
for(const b of $('mCmd').children)b.onclick=()=>setMode(b.dataset.m);
for(const b of $('mGrp').children)b.onclick=()=>{SEL=+b.dataset.g;ME.mode=ME.G[SEL||1].mode;ME.goal=ME.G[SEL||1].goal;syncCmd();tip(SEL?TL(`Emirler ${['','I','II','III'][SEL]}. bölüğe gidecek`,`Orders go to squad ${['','I','II','III'][SEL]}`):TL('Emirler bütün orduya gidecek','Orders go to the whole army'),1.6)};
$('mDuel').onclick=()=>{if(ARM&&ARM.phase==='vote')armPanel();else tip(TL('Arena finali son 4 komutan kalınca açılır','The arena final opens when 4 commanders are left'),2.5)};$('mEye').onclick=toggleView;
$('mTow').onclick=()=>{if(gunMode){leaveGun();return}const g=gunNear(ME),u=ME.units[0];if(!g||!u)return;if(u.horse||g.tow===0)toggleTow();else enterGun(g)};$('mWalk').onclick=()=>{HWALK=!HWALK;$('mWalk').classList.toggle('on',HWALK);$('mWalk').querySelector('span').textContent=HWALK?TL('Dörtnal','Gallop'):TL('Adım','Walk')};$('mRide').onclick=()=>{const u=ME.units[0];if(!u||u.dead)return;setHorse(ME,0,!u.horse)};$('mShop').onclick=()=>openShop();$('mArmyB').onclick=()=>openArmy();$('mMini').onclick=()=>openMap();$('mMenu').onclick=()=>openMenu();

// ---------- panels ----------
let panel=null;function closePanel(){if(panel){panel.remove();panel=null}}
function mkPanel(h){closePanel();panel=document.createElement('div');panel.id='mPanel';panel.innerHTML=h;UI.append(panel);return panel}
// the castle market: big picture cards, one tap buys. New men and horses come out at your castle nearest the commander
function openShop(){if(ME.out)return;const pn=mkPanel(`<h2>${TL('Kale Pazarı','Castle Market')} · <span id="mG"></span><i class="au"></i></h2><div id="mRec" class="mShop"></div><button class="go" id="mX">${TL('Kapat','Close')}</button>`);pn.querySelector('#mX').onclick=closePanel;
  let sig='';const draw=()=>{const box=pn.querySelector('#mRec');if(!box)return;pn.querySelector('#mG').textContent=Math.floor(ME.gold);const C=CS[ME.home];const have=ME.units.filter(o=>o.k>0&&!o.dead).length,bc=buyCastle(ME);
    const lvl=(k,n)=>'●'.repeat(n)+'○'.repeat(3-n);
    const rows=[['asker','🗡️','🏹',TL('Asker','Soldier'),have<MAXMEN(ME)&&bc?COST.asker:null,bc?`${have}/${MAXMEN(ME)}`:TL('kale yok','no castle')],
      ['at','🐎','',TL('At','Horse'),ME.hs.length<MAXH&&bc?COST.at:null,`${ME.hs.length}/${MAXH}`],
      ['silah','⚒️','',TL('Demirci','Smithy'),ME.lv.s<3?COST.silah[ME.lv.s]:null,lvl('s',ME.lv.s)+' '+TL('tüm silahlar +1','all weapons +1')],
      ['zirh','🛡️','',TL('Zırh','Armour'),ME.lv.z<3?COST.zirh[ME.lv.z]:null,lvl('z',ME.lv.z)],
      ['kule','🏰','',TL('Kule okçusu','Tower archers'),ME.lv.k<3?COST.kule[ME.lv.k]:null,lvl('k',ME.lv.k)],
      ['top','💣','',TL('Sahra topu','Cannon'),ME.guns.length<GUN.max&&bc?COST.top:null,`${ME.guns.length}/${GUN.max}`],
      ['onar','🧱','',TL('Sur onar','Repair walls'),C&&!C.ruined&&C.hp<C.mhp?COST.onar:null,C?Math.round(C.hp/C.mhp*100)+'%':''],
      ['iyiles','❤️','',TL('İyileş','Heal'),ME.units[0]&&!ME.units[0].dead&&ME.units[0].hp<ME.units[0].mhp?COST.iyiles:null,'+100']];
    const s2=JSON.stringify(rows)+Math.floor(ME.gold/10);if(s2===sig)return;sig=s2;box.textContent='';
    for(const[k,ic,ic2,ad,c,sub]of rows){const b=document.createElement('button');b.className='mCard'+(c!=null&&ME.gold>=c?' ok':'');b.innerHTML=`<span class="ic">${ic}${ic2?`<i>${ic2}</i>`:''}</span><b>${ad}</b><small>${sub}</small><em>${c!=null?c+'<i class="au"></i>':'—'}</em>`;b.disabled=c==null||ME.gold<c;
      b.onclick=()=>{const ok=buy(ME,k);if(ok){SES.para&&SES.para();tip(ad+' ✓',1.4)}sig='';draw()};box.append(b)}};draw();panel.draw=draw}
// the army: which soldier carries a sword or a crossbow, who rides the horses
function armyGrid(box,p,live){box.textContent='';const NH=()=>live?p.hs.length:5,used=()=>live?p.units.filter(o=>(o.horse||o.wantH!=null)&&!o.dead).length:(p.cmdHorse?1:0)+p.army.filter(a=>a.h).length;
  const g=document.createElement('div');g.className='mArmy';
  const N=live?Math.max(0,...p.units.filter(o=>!o.dead).map(o=>o.k)):Math.min(START_MEN,p.army.length);
  for(let i=0;i<=N;i++){const u=p.units.find(o=>o.k===i);if(live&&i>0&&(!u||u.dead))continue;const dead=false,w=i===0?p.cmd:p.army[i-1].w,h=live?!!(u&&(u.horse||u.wantH!=null)):i===0?p.cmdHorse:p.army[i-1].h,pend=live&&u&&u.wantH!=null;
    const b=document.createElement('button');b.innerHTML=`<b>${i===0?'👑':'🗡️🏹'}</b>${i===0?TL('Komutan','Commander'):TL('Asker','Soldier')}${live&&u?`<small style="display:block;font-size:10px;opacity:.85">🗡️${wLv(p,u)} 🏹${bLv(p,u)}</small>`:''}`;if(dead)b.style.opacity=.35;
    b.onclick=()=>{};
    const hb=document.createElement('button');hb.textContent=pend?'🐎 …':h?'🐎 ✓':'🐎 —';hb.className=h?'on':'';hb.style.cssText='margin-top:3px;padding:3px!important;font-size:12px!important';if(dead)hb.disabled=true;
    hb.onclick=e=>{e.stopPropagation();if(!h&&used()>=NH()){tip(TL(`En çok ${NH()} at var`,`You have ${NH()} horses`));return}if(live)setHorse(p,i,!h);else if(i===0)p.cmdHorse=!h;else p.army[i-1].h=!h;armyGrid(box,p,live)};
    const d=document.createElement('div');d.append(b,hb);
    // the squad this man marches with: I, II or III
    if(i>0){const gi=live&&u?u.g:p.army[i-1].g||1,gb=document.createElement('button');gb.textContent=['','I','II','III'][gi];gb.style.cssText=`margin-top:3px;padding:3px!important;font-size:12px!important;width:100%;border-color:${['','#e0c060','#60b0e0','#e07070'][gi]}!important`;if(dead)gb.disabled=true;
      gb.onclick=e=>{e.stopPropagation();const n=gi%3+1;p.army[i-1].g=n;if(u)u.g=n;armyGrid(box,p,live);if(p===ME)syncCmd()};d.append(gb)}
    g.append(d)}
  box.append(g);
  // the cannons: which squad each one goes with
  if(live&&p.guns.length){const r=document.createElement('div');r.style.cssText='display:flex;gap:6px;justify-content:center;margin:6px 0';for(const c of p.guns){const b=document.createElement('button');b.textContent=`💣 ${TL('Top','Cannon')} ${c.i+1}: ${['','I','II','III'][c.g]}`;b.style.cssText=`padding:5px 9px!important;font-size:13px!important;border-color:${['','#e0c060','#60b0e0','#e07070'][c.g]}!important`;b.onclick=e=>{e.stopPropagation();c.g=c.g%3+1;c.crew=null;armyGrid(box,p,live)};r.append(b)}box.append(r)}
  const n=document.createElement('p');n.textContent=live?TL(`Atlar: ${used()}/${NH()} · 🐎: ata bindir / indir · I/II/III: bölüğü · Yeni asker: 🔨 Kale menüsü`,`Horses: ${used()}/${NH()} · 🐎: mount / dismount · I/II/III: squad · More men: 🔨 Castle menu`):TL('Her askerin elinde kılıç, sırtında arbalet var: uzaktan ok atar, yaklaşınca kılıçla vurur.','Every man has a sword in hand and a crossbow on his back: he shoots from afar and cuts up close.');box.append(n)}
function openArmy(){if(ME.out)return;const pn=mkPanel(`<h2>${TL('Ordu','Army')}</h2><div id="mA"></div><button class="go" id="mX">${TL('Kapat','Close')}</button>`);pn.querySelector('#mX').onclick=()=>{saveArmy();closePanel()};armyGrid(pn.querySelector('#mA'),ME,true)}
function saveArmy(){try{localStorage.setItem('mdn_ordu',JSON.stringify({army:ME.army,cmd:ME.cmd,ch:ME.cmdHorse}));localStorage.setItem('mdn_col',ME.colI)}catch(e){}}
function openMenu(){const pn=mkPanel(`<h2>☰ ${TL('Menü','Menu')}</h2>
  <button class="go" id="mX">▶ ${TL('Devam et','Resume')}</button><button class="go" id="mHelpB" style="background:rgba(20,26,34,.9);color:#f6ecd4">❓ ${TL('Nasıl oynanır?','How to play?')}</button><div id="mHelp" style="display:none;text-align:left;font-size:12.5px;line-height:1.45;max-height:46vh;overflow:auto;margin:6px 0;padding:8px;background:rgba(0,0,0,.25);border-radius:10px">${TL('Herkesin elinde kılıç, sırtında arbalet var: uzaktaki düşmana (her yöne) ok atılır, yakındakine kılıçla vurulur, kılıç çok daha sert vurur. Kendi askerine dokun: ata bindir, bölüğünü değiştir. Silahlar iki türlü bulunur: kılıç ve arbalet, her biri seviye 1-10; 6. seviyeden sonra renkli alevle yanar. Haritanın uzak köşelerinde ve gözetleme kulelerinde iyi silahlar, bazı gizli yerlerde top saklı. Ölünce birden çok kalen varsa hangisinde doğacağını seçersin. ','')+TL('Sol tarafa basılı tutup kaydır: komutanı yürüt. Sağ tarafta kaydır: bak, iki parmak: yakınlaş. Ekrana kısa dokun: askerlere emir ver (düşmana dokun: saldır, kaleye dokun: kuşat ya da koru, boş yere dokun: oraya git). Büyük düğme: komutan vurur. Ordu üç bölüktür (I, II, III): üstteki düğmelerle bölüğü seç, emir sadece ona gider; Ordu panelinden askerleri bölüklere dağıt. 🌲 Pusu: bölük saklanır, düşman yaklaşınca birden ve güçlü saldırır. Silahların seviyesi 1-10: haritadaki kulelerde, evlerde ve gizli yerlerde bulunur, ortaya yaklaştıkça daha iyileri çıkar. Kale almak: komutanınla kalenin avlusuna gir, içeride düşman kalmayınca 10 saniye bekle. Altın yalnızca düşman öldürmekten ve kale avlularındaki sandıklardan gelir. Atlar kalenin ahırında durur: binmek için yanına git (🐎 düğmesi). Mor duvar haritanın kenarlarından içeri kapanır. Bilgisayarda: WASD, fare, boşluk, 1-4 emirler, B kale, O ordu, M harita.','Everyone has a sword in hand and a crossbow on his back: enemies far off (in any direction) are shot, those close are cut, and the sword hits much harder. Tap one of your men: mount him, change his squad. Weapons come as swords and crossbows, each level 1-10, burning with coloured flame from level 6. Fine weapons wait in the far corners of the map and up the watchtowers; a few cannons lie hidden. When you fall and own several castles, you choose where to rise. Hold and drag on the left: walk your commander. Drag on the right: look, two fingers: zoom. A short tap on the land orders your soldiers (tap an enemy: attack, a castle: besiege or guard, open ground: go there). Big button: your commander strikes. The army has three squads (I, II, III): pick a squad with the buttons above the orders and the order goes to it alone; share your men out in the Army panel. 🌲 Ambush: the squad hides and strikes hard when an enemy comes close. Weapons have levels 1-10: find them in towers, cottages and hidden places, better ones nearer the middle. To take a castle: bring your commander into its yard and hold it for 10 seconds with no defenders inside. Gold comes only from kills and from the chests in castle yards. Horses wait in the castle stable: walk up to one to mount (🐎 button). The purple wall closes in from the map edges. On a computer: WASD, mouse, space, 1-4 orders, B castle, O army, M map.')}</div>
  <button class="go" id="mHome" style="background:rgba(120,30,24,.9);color:#f6ecd4">🏠 ${TL('Ana menüye dön','Back to the main menu')}</button>`);
  pn.querySelector('#mHelpB').onclick=()=>{const h=pn.querySelector('#mHelp'),o=h.style.display==='none';h.style.display=o?'':'none'};  pn.querySelector('#mX').onclick=closePanel;pn.querySelector('#mHome').onclick=()=>{dropMatch();try{localStorage.setItem('cephe_mod','big')}catch(e){}location.href=location.pathname+'?m=big'}}
// the big map: drag to move, pinch or wheel to zoom, ⌖ back to you. Castles with their owners, the ruins, your army and horses,
// enemies close to you, this ring and (dashed) the next one, the way to your task
let mapOpen=null,MAPHI=null;
function zonePath(g,X,Z,s,Zn){const h=Zn.h,r=Math.min(Zn.r,h),x0=X(Zn.cx-h),x1=X(Zn.cx+h),z0=Z(Zn.cz-h),z1=Z(Zn.cz+h),rr=r*s;g.moveTo(x0+rr,z0);g.arcTo(x1,z0,x1,z1,rr);g.arcTo(x1,z1,x0,z1,rr);g.arcTo(x0,z1,x0,z0,rr);g.arcTo(x0,z0,x1,z0,rr);g.closePath()}
setTimeout(()=>{if(!MAPHI)MAPHI=mapImage(SMALL?512:768)},4000);
function openMap(){if(mapOpen){mapOpen.close();return}if(!MAPHI)MAPHI=mapImage(SMALL?512:768);
  const m=document.createElement('div');m.id='mMap';m.innerHTML=`<canvas></canvas><div class="mmT"></div><div class="mmB"><button data-z="1">＋</button><button data-z="-1">－</button><button data-z="0">⌖</button><button data-x="1">✕</button></div>
  <div class="mmL"><span><i style="background:#fff;border:2px solid #ffe08a"></i>${TL('Senin kalen','Your castle')}</span><span><i style="background:#e8e2d4"></i>${TL('Boş kale','Free castle')}</span><span><i style="background:#555"></i>${TL('Yıkık','Ruined')}</span><span><b style="color:#d9b47a">•</b>${TL('Sandık','Chest')}</span><span><b style="color:#ffd36a">◯</b>${TL('Arena','Arena')}</span><span><b style="color:#ff4a3a">●</b>${TL('Düşman','Enemy')}</span><span><b style="color:#c46bff">▭</b>${TL('Alan / sıradaki','Ring / next')}</span></div>`;
  UI.append(m);const cv=m.querySelector('canvas'),g=cv.getContext('2d'),u0=ME.units[0]||{x:0,z:0};
  const st={cx:u0.x,cz:u0.z,s:0},P=new Map();let moved=0,W=0,H=0,dpr=1;
  const fit=()=>Math.min(W,H)/(HALF*2)*.96,cl=()=>{st.s=clamp(st.s,fit(),3*dpr);const v=HALF;st.cx=clamp(st.cx,-v,v);st.cz=clamp(st.cz,-v,v)};
  const size=()=>{dpr=Math.min(2,devicePixelRatio||1);W=cv.width=Math.round(innerWidth*dpr);H=cv.height=Math.round(innerHeight*dpr);if(!st.s)st.s=Math.max(fit(),Math.min(W,H)/800);cl()};size();
  const zoomAt=(f,px,py)=>{const wx=st.cx+(px-W/2)/st.s,wz=st.cz+(py-H/2)/st.s;st.s*=f;cl();st.cx=wx-(px-W/2)/st.s;st.cz=wz-(py-H/2)/st.s;cl();draw()};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,{x:e.clientX*dpr,y:e.clientY*dpr});moved=0});
  cv.addEventListener('pointermove',e=>{const o=P.get(e.pointerId);if(!o)return;const n={x:e.clientX*dpr,y:e.clientY*dpr};
    if(P.size===1){st.cx-=(n.x-o.x)/st.s;st.cz-=(n.y-o.y)/st.s;moved+=Math.abs(n.x-o.x)+Math.abs(n.y-o.y);cl()}
    else if(P.size===2){const [a,b]=[...P.entries()],q=a[0]===e.pointerId?b[1]:a[1],d0=Math.hypot(o.x-q.x,o.y-q.y),d1=Math.hypot(n.x-q.x,n.y-q.y);if(d0>4)zoomAt(d1/d0,(n.x+q.x)/2,(n.y+q.y)/2);moved+=99}
    P.set(e.pointerId,n);draw()});
  const up=e=>{P.delete(e.pointerId)};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.deltaY<0?1.15:1/1.15,e.clientX*dpr,e.clientY*dpr)},{passive:false});
  m.querySelectorAll('.mmB button').forEach(bt=>bt.onclick=e=>{e.stopPropagation();if(bt.dataset.x){close();return}const z=+bt.dataset.z;if(z)zoomAt(z>0?1.5:1/1.5,W/2,H/2);else{const u=ME.units[0];if(u){st.cx=u.x;st.cz=u.z;st.s=Math.max(st.s,Math.min(W,H)/500);cl();draw()}}});
  const onR=()=>{size();draw()};addEventListener('resize',onR);
  function close(){removeEventListener('resize',onR);m.remove();mapOpen=null}
  function draw(){const t=gtime(),s=st.s,X=x=>(x-st.cx)*s+W/2,Z=z=>(z-st.cz)*s+H/2,u=ME.units[0];g.setTransform(1,0,0,1,0,0);g.fillStyle='#1d3b52';g.fillRect(0,0,W,H);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.drawImage(MAPHI,X(-HALF),Z(-HALF),HALF*2*s,HALF*2*s);
    // a faint grid every 250 m
    g.strokeStyle='rgba(255,255,255,.08)';g.lineWidth=1;for(let v=-HALF;v<=HALF;v+=250){g.beginPath();g.moveTo(X(v),Z(-HALF));g.lineTo(X(v),Z(HALF));g.moveTo(X(-HALF),Z(v));g.lineTo(X(HALF),Z(v));g.stroke()}
    const zn=zoneAt(t);if(zn.h<HALF-25){g.fillStyle='rgba(110,30,150,.32)';g.beginPath();g.rect(0,0,W,H);zonePath(g,X,Z,s,zn);g.fill('evenodd');g.strokeStyle='#c46bff';g.lineWidth=3*dpr;g.beginPath();zonePath(g,X,Z,s,zn);g.stroke()}
    if(t>SETUP_T&&zn.next<zn.h){g.setLineDash([8*dpr,6*dpr]);g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=2*dpr;g.beginPath();zonePath(g,X,Z,s,{h:Math.max(zn.next,.5),cx:zn.ncx,cz:zn.ncz,r:Math.min(zn.next*.3,70)});g.stroke();g.setLineDash([])}
    const fs=Math.round(clamp(s*9,10*dpr,15*dpr));g.font=`700 ${fs}px Georgia`;g.textAlign='center';g.textBaseline='top';
    // a clean map: chests only as small dots (and only those not yet taken), the names of the land in italics, the arena
    for(const o of SITES){if(!o.chests.some(c=>!c.taken&&c.k!=='top'))continue;const x=X(o.x),y=Z(o.z);if(x<-20||y<-20||x>W+20||y>H+20)continue;const r=Math.max(2.2*dpr,s*2.2);g.fillStyle='#e0bd7c';g.strokeStyle='rgba(40,28,14,.8)';g.lineWidth=1*dpr;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke()}
    g.textBaseline='middle';g.font=`italic 600 ${Math.round(clamp(s*11,11*dpr,17*dpr))}px Georgia`;for(const pl of PLACES){const x=X(pl.x),y=Z(pl.z);if(x<-60||y<-20||x>W+60||y>H+20)continue;g.fillStyle='rgba(20,14,6,.55)';g.fillText(EN?pl.en:pl.ad,x+1,y+1);g.fillStyle='rgba(255,246,222,.9)';g.fillText(EN?pl.en:pl.ad,x,y)}
    arenaIcon(g,X(ARENA.x),Z(ARENA.z),Math.max(14*dpr,ARENA.R*s),TL('🏟️ Büyük Arena','🏟️ Great Arena'));
    g.textBaseline='top';g.font=`700 ${fs}px Georgia`;
    for(const C of CASTLES){const sc=CS[C.k],x=X(C.x),y=Z(C.z),q=Math.max(9*dpr,CW*2*s),mine=sc.owner===ME.ix;g.fillStyle=sc.ruined?'#555':sc.owner==null?'#e8e2d4':'#'+PL[sc.owner].col.getHexString();g.strokeStyle=mine?'#ffe08a':'#111';g.lineWidth=(mine?3:1.5)*dpr;g.fillRect(x-q/2,y-q/2,q,q);g.strokeRect(x-q/2,y-q/2,q,q);
      if(sc.ruined){g.strokeStyle='#222';g.beginPath();g.moveTo(x-q/2,y-q/2);g.lineTo(x+q/2,y+q/2);g.moveTo(x+q/2,y-q/2);g.lineTo(x-q/2,y+q/2);g.stroke()}
      {const nm=(mine?'👑 ':'')+(EN?C.en:C.ad);g.font=`700 ${fs}px Georgia`;g.fillStyle='rgba(8,8,8,.75)';g.fillText(nm,x+1,y+q/2+4*dpr+1);g.fillStyle=mine?'#ffe08a':'#fff3d6';g.fillText(nm,x,y+q/2+4*dpr);
        if(sc.owner!=null&&!sc.ruined){const on=mine?TL('sen','you'):PL[sc.owner].name,f2=Math.round(fs*.78);g.font=`400 ${f2}px Georgia`;g.fillStyle='rgba(8,8,8,.75)';g.fillText(on,x+1,y+q/2+6*dpr+fs+1);g.fillStyle='#'+PL[sc.owner].col.getHexString();g.fillText(on,x,y+q/2+6*dpr+fs)}}}
    for(const h of ME.hs){if(h.rider!=null)continue;g.fillStyle='#a0703a';g.beginPath();g.arc(X(h.x),Z(h.z),3*dpr,0,7);g.fill()}
    for(const p of PL){if(p.out)continue;for(const o of p.units){if(o.dead||o.k===0&&p===ME)continue;if(p!==ME&&(!u||Math.hypot(o.x-u.x,o.z-u.z)>90||o.hid))continue;g.fillStyle=p===ME?'#ffe08a':'#ff4a3a';g.beginPath();g.arc(X(o.x),Z(o.z),(o.k===0?5:3)*dpr,0,7);g.fill()}}
    if(guide&&guide.i<GSTEPS.length){const o=GSTEPS[guide.i].at();if(o){const r=(9+3*Math.sin(performance.now()/200))*dpr;g.strokeStyle='#ffd36a';g.lineWidth=3*dpr;g.beginPath();g.arc(X(o.x),Z(o.z),r,0,7);g.stroke()}}
    if(u&&!u.dead){const x=X(u.x),y=Z(u.z);g.save();g.translate(x,y);g.rotate(-cy);g.fillStyle='rgba(255,255,255,.16)';g.beginPath();g.moveTo(0,0);g.arc(0,0,60*dpr,-Math.PI/2-.45,-Math.PI/2+.45);g.closePath();g.fill();g.restore();
      g.save();g.translate(x,y);g.rotate(Math.PI-u.a);g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=2*dpr;g.beginPath();g.moveTo(0,-9*dpr);g.lineTo(6*dpr,7*dpr);g.lineTo(0,3*dpr);g.lineTo(-6*dpr,7*dpr);g.closePath();g.fill();g.stroke();g.restore()}
    // a scale bar
    {const m0=[50,100,250,500,1000].find(v=>v*s>70*dpr)||1000,bx=16*dpr,by=H-28*dpr;g.fillStyle='rgba(10,12,16,.7)';g.fillRect(bx-6*dpr,by-18*dpr,m0*s+12*dpr,28*dpr);g.fillStyle='#fff';g.fillRect(bx,by,m0*s,3*dpr);g.font=`700 ${12*dpr}px Georgia`;g.textAlign='left';g.fillText(m0+' m',bx,by-15*dpr)}
    const T=m.querySelector('.mmT'),z2=zn,tx=t<SETUP_T?TL('Savaş başlamak üzere','The battle is about to begin'):z2.h<=0?TL('Alan kapandı','The ring has closed'):z2.shr?TL(`Alan daralıyor: ${Math.ceil(z2.wait)} sn`,`Ring closing: ${Math.ceil(z2.wait)} s`):TL(`Alan ${Math.ceil(z2.wait)} sn sonra daralır — kesik çizgiye gir`,`Ring closes in ${Math.ceil(z2.wait)} s — get inside the dashed line`);if(T.textContent!==tx)T.textContent=tx}
  mapOpen={close,draw};draw()}
function arenaIcon(g,x,y,R,label){const r=Math.max(6,R),ri=r*ARENA.r/ARENA.R;g.save();g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.arc(x+2,y+3,r+1,0,7);g.fill();
  g.fillStyle='#b8a17a';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#5a4428';g.lineWidth=Math.max(1,r*.06);g.stroke();
  for(let k=1;k<4;k++){g.strokeStyle='rgba(90,68,40,.45)';g.lineWidth=Math.max(.5,r*.025);g.beginPath();g.arc(x,y,ri+(r-ri)*k/4,0,7);g.stroke()}
  g.fillStyle='#ecd39a';g.beginPath();g.arc(x,y,ri,0,7);g.fill();g.strokeStyle='#8a6a3e';g.lineWidth=Math.max(1,r*.04);g.stroke();
  g.strokeStyle='rgba(150,110,60,.6)';g.beginPath();g.arc(x,y,ri*.5,0,7);g.stroke();
  g.fillStyle='#ecd39a';for(let k=0;k<4;k++){const a=k*Math.PI/2;g.save();g.translate(x,y);g.rotate(a);g.fillRect(ri-2,-r*.1,r-ri+4,r*.2);g.restore()}
  g.fillStyle=ARM&&ARM.phase!=='done'?'#ff6a3a':'#ffd36a';g.beginPath();g.arc(x,y,Math.max(2,r*.1),0,7);g.fill();
  if(label){g.font=`700 ${Math.max(11,Math.round(r*.42))}px Georgia`;g.textAlign='center';g.textBaseline='top';g.fillStyle='rgba(20,14,6,.8)';g.fillText(label,x+1,y+r+4);g.fillStyle='#ffd36a';g.fillText(label,x,y+r+3)}g.restore()}
function drawMap(c,big,pick){const g=c.getContext('2d'),W=c.width,t=gtime(),k=W/(HALF*2),X=x=>(x+HALF)*k,Z=z=>(z+HALF)*k;g.drawImage(MAPI,0,0,W,W);
  const z=zoneAt(t);if(z.h<HALF-25){g.fillStyle='rgba(120,40,160,.3)';g.fillRect(0,0,W,Z(-z.h));g.fillRect(0,Z(z.h),W,W-Z(z.h));g.fillRect(0,Z(-z.h),X(-z.h),z.h*2*k);g.fillRect(X(z.h),Z(-z.h),W-X(z.h),z.h*2*k);g.strokeStyle='#c46bff';g.lineWidth=Math.max(2,W/150);g.strokeRect(X(-z.h),Z(-z.h),z.h*2*k,z.h*2*k)}
  const s=W/(big||pick?32:26);g.font=`${Math.round(W/(pick?44:52))}px Georgia`;g.textAlign='center';
  for(const C of CASTLES){const st=CS[C.k],x=X(C.x),y=Z(C.z),lock=pick&&isCenter(C.k);g.fillStyle=st.ruined?'#555':lock?'#6a6258':st.owner==null?'#e8e2d4':'#'+PL[st.owner].col.getHexString();g.strokeStyle=st.owner===ME.ix?'#fff':'#000';g.lineWidth=st.owner===ME.ix?3:1.5;g.fillRect(x-s/2,y-s/2,s,s);g.strokeRect(x-s/2,y-s/2,s,s);
    if(big||pick){const nm=lock?'🔒 '+TL('Orta','Middle'):(st.owner===ME.ix?'★ ':'')+(EN?C.en:C.ad);g.fillStyle='rgba(10,8,6,.8)';g.fillText(nm,x+1,y+s+W/56+1);g.fillStyle=st.owner===ME.ix?'#ffe08a':'#fff3d6';g.fillText(nm,x,y+s+W/56);
      if(st.owner!=null&&!st.ruined){const fs=Math.round(W/(pick?62:74));g.font=`${fs}px Georgia`;const on=st.owner===ME.ix?TL('sen','you'):PL[st.owner].name;g.fillStyle='rgba(10,8,6,.75)';g.fillText(on,x+1,y+s+W/56+fs+3);g.fillStyle='#'+PL[st.owner].col.getHexString();g.fillText(on,x,y+s+W/56+fs+2);g.font=`${Math.round(W/(pick?44:52))}px Georgia`}}}
  if(big||pick){g.font=`italic ${Math.round(W/60)}px Georgia`;for(const pl of PLACES){const x=X(pl.x),y=Z(pl.z);g.fillStyle='rgba(20,14,6,.55)';g.fillText(EN?pl.en:pl.ad,x+1,y+1);g.fillStyle='rgba(255,246,220,.92)';g.fillText(EN?pl.en:pl.ad,x,y)}
    arenaIcon(g,X(ARENA.x),Z(ARENA.z),Math.max(W/40,ARENA.R*k),TL('Büyük Arena','Great Arena'));
    g.font=`${Math.round(W/(pick?44:52))}px Georgia`}
  if(!pick)for(const p of PL){if(p.out)continue;for(const u of p.units){if(u.dead)continue;if(p!==ME&&(!(Math.hypot(u.x-cam.x,u.z-cam.z)<90)||u.hid))continue;g.fillStyle=p===ME?(u.k===0?'#fff':'#ffe08a'):'#ff4a3a';g.beginPath();g.arc(X(u.x),Z(u.z),u.k===0?W/90:W/160,0,7);g.fill()}}}
function drawMini(){const c=$('mMini'),g=c.getContext('2d'),W=c.width,t=gtime(),span=560,k=W/span,cx=cam.x,cz=cam.z;
  g.fillStyle='#1d3b52';g.fillRect(0,0,W,W);const sx=(cx-span/2+HALF)/(HALF*2)*MAPN,sz=(cz-span/2+HALF)/(HALF*2)*MAPN,sw=span/(HALF*2)*MAPN;g.drawImage(MAPI,sx,sz,sw,sw,0,0,W,W);
  const X=x=>(x-cx)*k+W/2,Z=z=>(z-cz)*k+W/2,z=zoneAt(t);if(z.h<HALF-25){g.strokeStyle='#c46bff';g.lineWidth=3;g.beginPath();zonePath(g,X,Z,k,z);g.stroke()}if(t>SETUP_T&&z.next<z.h){g.setLineDash([5,4]);g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=1.5;g.beginPath();zonePath(g,X,Z,k,{h:Math.max(z.next,.5),cx:z.ncx,cz:z.ncz,r:Math.min(z.next*.3,70)});g.stroke();g.setLineDash([])}
  for(const C of CASTLES){const st=CS[C.k];g.fillStyle=st.ruined?'#555':st.owner==null?'#e8e2d4':'#'+PL[st.owner].col.getHexString();g.strokeStyle=st.owner===ME.ix?'#fff':'#000';g.lineWidth=2;g.fillRect(X(C.x)-7,Z(C.z)-7,14,14);g.strokeRect(X(C.x)-7,Z(C.z)-7,14,14)}
  arenaIcon(g,X(ARENA.x),Z(ARENA.z),Math.max(7,ARENA.R*k),null);
  for(const p of PL){if(p.out)continue;for(const u of p.units){if(u.dead||(p!==ME&&(Math.hypot(u.x-cx,u.z-cz)>90||u.hid)))continue;g.fillStyle=p===ME?(u.k===0?'#fff':'#ffe08a'):'#ff4a3a';g.beginPath();g.arc(X(u.x),Z(u.z),u.k===0?4:2.5,0,7);g.fill()}}
  g.save();g.translate(W/2,W/2);g.rotate(-cy);g.fillStyle='rgba(255,255,255,.13)';g.beginPath();g.moveTo(0,0);g.arc(0,0,W*.42,-Math.PI/2-.45,-Math.PI/2+.45);g.closePath();g.fill();g.restore()}

// ---------- the start: grab a castle, choose a commander, set up the army ----------
let setup=null;
function openSetup(){const s=document.createElement('div');s.id='mSetup';s.innerHTML=`<h2>${TL('Kaleni seç','Choose your castle')} · <span id="mST"></span></h2><p>${TL('Haritada bir kaleye dokun: ilk dokunan alır.','Tap a castle on the map: first come, first served.')}</p><canvas width="${MAPN*2}" height="${MAPN*2}"></canvas>
  <div class="box"><p>${TL('Pelerin rengin:','Cloak colour:')}</p><div id="mPal" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center"></div><p>${TL('Ordun: 10 asker, 5 at','Your army: 10 soldiers, 5 horses')}</p><div id="mA"></div><button class="go" id="mReady">${TL('Hazırım','Ready')}</button></div>`;UI.append(s);setup=s;
  const c=s.querySelector('canvas');c.onclick=e=>{const r=c.getBoundingClientRect(),x=((e.clientX-r.left)/r.width-.5)*HALF*2,z=((e.clientY-r.top)/r.height-.5)*HALF*2;let best=null,bd=80;for(const C of CASTLES){const d=Math.hypot(C.x-x,C.z-z);if(d<bd){bd=d;best=C}}if(best)wantCastle(best.k)};
  
  const pal=s.querySelector('#mPal');const pm=()=>{for(const o of pal.children)o.style.outline=+o.dataset.i===ME.colI?'3px solid #fff':'none'};PAL.slice(0,12).forEach((cc,i)=>{const b=document.createElement('button');b.dataset.i=i;b.style.cssText=`width:28px;height:28px;border-radius:50%;padding:0;background:#${cc.getHexString()}!important`;b.onclick=()=>{ME.colI=i;ME.col=PAL[i];if(ME.home!=null)castleLook(ME.home,ME.col,false);pm()};pal.append(b)});pm();
  armyGrid(s.querySelector('#mA'),ME,false);s.querySelector('#mReady').onclick=()=>{if(ME.home==null){tip(TL('Önce haritadan bir kale seç','Pick a castle on the map first'));return}s.querySelector('.box').style.opacity=.5;s.querySelector('#mReady').textContent=TL('Hazır! Başlaması bekleniyor…','Ready! Waiting for the start…')};
  s.draw=()=>{drawMap(c,false,true);s.querySelector('#mST').textContent=Math.max(0,Math.ceil(SETUP_T-gtime()))}}
openSetup();
let started=false;
function startBattle(){if(setup){setup.remove();setup=null}
  // the lesson starts at a castle well inland, with open dry ground all round it
  if(TUT){let best=null,bs=1e9;for(const C of CASTLES){if(CS[C.k].owner!=null&&CS[C.k].owner!==ME.ix)continue;let w=0;for(let a=0;a<6.28;a+=.4)for(const r of[30,50,70,95])if(groundAt(C.x+Math.cos(a)*r,C.z+Math.sin(a)*r)<1)w++;if(w<bs){bs=w;best=C.k}}if(best!=null){if(ME.home!=null&&ME.home!==best)setOwner(ME.home,null);ME.home=null;claim(best,ME.ix,true)}}if(!REJ)saveArmy();started=true;
  if(REJ){restoreMe(REJ.st);for(const c of CS)if(c.gold==null)c.gold=0;chestDirty=true;send('rq',{});const C=ME.home!=null?CASTLES[ME.home]:null;if(C)cy=C.a+Math.PI;syncCmd();return}
  // anyone still without a castle gets a free one
  const free=()=>CS.filter(c=>c.owner==null&&!c.ruined&&!isCenter(c.k));
  if(ME.home==null&&!iAmHost()){const f=free();if(f.length){const c=f[Math.floor(Math.random()*f.length)];send('claim',{c:c.k,p:ME.ix});claim(c.k,ME.ix,true)}}
  if(iAmHost())for(const p of PL)if(p.home==null&&!p.out){const f=free();if(!f.length)break;claim(f[Math.floor(R()*f.length)].k,p.ix,true)}
  for(const p of PL)if(p.home!=null&&!p.out){if(p.local)spawnArmy(p)}
  if(TUT)tutSetup();
  // every castle's chest starts with gold: a little in the castles that have owners, more in the empty ones
  for(const c of CS){c.gold=isCenter(c.k)?420:c.owner==null?260:160;c.wpn=isCenter(c.k)?8+Math.floor(WR()*3):0}chestDirty=true
  if(ME.home!=null){const C=CASTLES[ME.home];cy=C.a+Math.PI;{const g=S.castles[ME.home].gate;markAt(g.x,g.z,'#ffd36a');markT=8}tip(guide?TL(`${C.ad} senin! Soldaki görevleri sırayla yap, sarı ok yolu gösterir.`,`${C.en} is yours! Follow the tasks on the left, the yellow arrow shows the way.`):TL(`${C.ad} senin! Kapı sarı işaretli, oradan çıkılır. Avludaki sandıktan altınını al. Boş kaleleri al: komutanınla avluya gir ve bekle. Düşman öldürmek altın kazandırır.`,`${C.en} is yours! The gate is marked in yellow. Take the gold from the chest in the yard. Take empty castles: walk your commander into the yard and hold it. Kills earn gold.`),7)}
  syncCmd()}

// ---------- the end ----------
let ended=false;function endScreen(win){if(ended)return;ended=true;dropMatch();const rank=win?1:alivePlayers().length+1;
  const pn=mkPanel(`<h2>${win?TL('🏆 ZAFER! Ayakta kalan son komutan sensin','🏆 VICTORY! You are the last commander standing'):TL(`#${rank} oldun`,`You placed #${rank}`)}</h2><p>${TL('Yendiğin komutan','Commanders beaten')}: ${ME.kills}</p>
  <button class="go" id="mAgain">${TL('Yeni maç (yapay zeka ile)','New match (with the computer)')}</button><button class="go" id="mHome2" style="background:rgba(20,26,34,.9);color:#f6ecd4">${TL('Ana menü','Main menu')}</button>${win?'':`<button class="go" id="mWatch" style="background:rgba(20,26,34,.9);color:#f6ecd4">${TL('İzlemeye devam et','Keep watching')}</button>`}`);
  pn.querySelector('#mAgain').onclick=()=>{try{sessionStorage.setItem('cephe_auto',JSON.stringify({id:A.id,m:{room:'mdnbot'+Math.random().toString(36).slice(2,9),big:true,seed:(Math.random()*4294967295)>>>0,t0:Date.now()+2500,players:[{id:A.id,name:ME.name}]}}))}catch(e){}location.reload()};
  pn.querySelector('#mHome2').onclick=()=>{try{localStorage.setItem('cephe_mod','big')}catch(e){}location.href=location.pathname+'?m=big'};const w=pn.querySelector('#mWatch');if(w)w.onclick=closePanel}

// ---------- drawing ----------
const m4=new THREE.Matrix4(),m5=new THREE.Matrix4(),m6=new THREE.Matrix4(),q=new THREE.Quaternion(),q2=new THREE.Quaternion(),vp=new THREE.Vector3(),vs=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0),XA=new THREE.Vector3(1,0,0),Z1=new THREE.Vector3(0,0,1),BD=new THREE.Vector3(),tc=new THREE.Color(),camT=new THREE.Vector3();
const cam={x:0,z:0},GREY=new THREE.Color('#9a9a9a');
const labs=[];function label(i){if(!labs[i]){const d=document.createElement('div');d.className='mLab';d.innerHTML='<span></span><i><b></b></i>';$('mLabs').append(d);labs[i]=d}return labs[i]}
const SEAT0=[1.9,0,0];function hPush(clip,ph,mat,coat,rid=true){return HORSE?HORSE.push(clip,ph,mat,coat,rid):SEAT0}
function hFlush(){if(HORSE)HORSE.flush()}
// the gait follows the ground covered: a walk when slow, a canter and then (riding straight on) a faster gallop
const _hq=new THREE.Quaternion();
function slopeM(o,a,dt,mat){
  // deep water: the horse swims, head and back above the surface, rocking gently
  if(groundAt(o.x,o.z)<-.9){const t=gtime(),bob=Math.sin(t*3.1+(o.ph||0)*6)*.07;o.pit=(o.pit||0)*.9;o.rol=(o.rol||0)*.9;q.setFromAxisAngle(UP,a);_hq.setFromAxisAngle(XA,-.08+bob*.5);q.multiply(_hq);
    if(Math.random()<dt*3*Math.min(1,(o.mv||0)/2+.2))chips(o.x+Math.sin(a)*1.8,.05,o.z+Math.cos(a)*1.8,'#e8f4ff',1,.8);return mat.compose(vp.set(o.x,-1.25+bob,o.z),q,vs.set(1,1,1))}
  const fx=Math.sin(a)*1.55,fz=Math.cos(a)*1.55,hf=groundAt(o.x+fx,o.z+fz),hb=groundAt(o.x-fx,o.z-fz),sx=Math.cos(a)*.55,sz=-Math.sin(a)*.55,hl=groundAt(o.x-sx,o.z-sz),hr=groundAt(o.x+sx,o.z+sz);
  const pt=Math.atan2(hb-hf,3.1),rl=Math.atan2(hr-hl,1.1)*.5;o.pit=(o.pit??pt)+(pt-(o.pit??pt))*Math.min(1,dt*8);o.rol=(o.rol??rl)+(rl-(o.rol??rl))*Math.min(1,dt*8);
  const jk=o.jumpT>0?1-o.jumpT/.62:0,y=Math.max(groundAt(o.x,o.z),(hf+hb)/2)-.04+(jk?Math.sin(Math.PI*jk)*1.25:0);q.setFromAxisAngle(UP,a);_hq.setFromAxisAngle(XA,o.pit-(jk?Math.cos(Math.PI*jk)*.3:0));q.multiply(_hq);_hq.setFromAxisAngle(Z1,o.rol);q.multiply(_hq);return mat.compose(vp.set(o.x,y,o.z),q,vs.set(1,1,1))}
function gait(o,dt){const run=o.mv>(o.gs==='run'?3.8:4.6),walk=!run&&o.mv>(o.gs==='walk'?.05:.15);o.gs=run?'run':walk?'walk':'idle';if(run){o.gp=((o.gp||0)+dt*Math.min(o.mv,13)/3.8)%1;return'run'}if(walk){o.gp=((o.gp||0)+dt*o.mv/2.3)%1;return'walk'}return'idle'}     // one cycle of the walk carries the horse 2.3 m, one of the gallop 3.8 m: the hooves stay put on the ground
let HWALK=false;const RIDE={bx:-.14,by:1,bz:.4,y:-.5,z:.12,p:.1,s:.8,ph:.15,sx:-.32,sy:.95,sz:.3,sa:2.75,sr:0,dx:.5,dy:.45,dz:-.28,da:Math.PI/2};     // the rider: where his waist sits on the saddle, how far forward, his lean, his size
const RING=new THREE.InstancedMesh(new THREE.RingGeometry(1.05,1.4,36).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}),24);RING.count=0;RING.frustumCulled=false;RING.setColorAt(0,new THREE.Color());scene.add(RING);let ringN=0;
// the ring lies along the slope so it never sinks into a hillside
const _rn=new THREE.Vector3();
function cmdRing(u,c,t){if(ringN>=24)return;const s=(u.horse?1.7:1)*(1+.06*Math.sin(t*3+u.p)),e=1.6,g0=groundAt(u.x,u.z),gx=groundAt(u.x+e,u.z)-groundAt(u.x-e,u.z),gz=groundAt(u.x,u.z+e)-groundAt(u.x,u.z-e);
  _rn.set(-gx/(2*e),1,-gz/(2*e)).normalize();q2.setFromUnitVectors(UP,_rn);const lift=.14+Math.min(.6,Math.hypot(gx,gz)/(2*e)*.5*s);m5.compose(vp.set(u.x,Math.max(g0,-.9)+lift,u.z),q2,vs.set(s,1,s));RING.setMatrixAt(ringN,m5);RING.setColorAt(ringN++,c);vs.set(1,1,1)}
// the commander carries a tall banner of his colour on his back, so he is known at a glance from his men
const BPOLE=new THREE.InstancedMesh(new THREE.CylinderGeometry(.035,.045,2.3,6).translate(0,1.15,0),new THREE.MeshStandardMaterial({color:'#5a3c1e',roughness:.8}),24);
const _fg=new THREE.PlaneGeometry(.75,.95,6,4).translate(.375,0,0);
const BFLAG=new THREE.InstancedMesh(_fg,new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.85,side:THREE.DoubleSide}),24);BFLAG.material.onBeforeCompile=sh=>{sh.uniforms.uT=BT;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.3;transformed.z+=sin(uT*5.+position.x*5.+ph)*.11*position.x/.75;')};
const BT={value:0};const BTOP=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.09,0),new THREE.MeshStandardMaterial({color:'#f2c33a',metalness:.8,roughness:.3}),24);
for(const m of[BPOLE,BFLAG,BTOP]){m.count=0;m.frustumCulled=false;m.castShadow=true;scene.add(m)}BFLAG.setColorAt(0,new THREE.Color());let banN=0;const _bm=new THREE.Matrix4(),_bm2=new THREE.Matrix4();
function banner(M,c,y=.62,z=-.64){return;if(banN>=24)return;_bm.makeTranslation(0,y,z).premultiply(M);_bm2.makeRotationX(-.2);_bm.multiply(_bm2);BPOLE.setMatrixAt(banN,_bm);_bm2.makeTranslation(.04,2.25,0);_bm2.premultiply(_bm);_bm2.multiply(new THREE.Matrix4().makeRotationY(Math.PI/2));BFLAG.setMatrixAt(banN,_bm2);BFLAG.setColorAt(banN,c);_bm2.makeTranslation(0,2.36,0).premultiply(_bm);BTOP.setMatrixAt(banN,_bm2);banN++}
function bannerFlush(){for(const m of[BPOLE,BFLAG,BTOP]){m.count=banN;m.instanceMatrix.needsUpdate=true}if(BFLAG.instanceColor)BFLAG.instanceColor.needsUpdate=true;banN=0;BT.value=performance.now()/1000}
// the crossbow every fighter carries: on his back while he fights with the sword, in his hands (the archer's pose) while he shoots
function xbowParts(){const W='#6b4a2e',D='#3a2a1c',M='#c9ced6',S='#e8e0cc';
  const seg=(x0,z0,x1,z1,t,h)=>{const dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz);return new THREE.BoxGeometry(L+.01,h,t).rotateY(Math.atan2(-dz,dx)).translate((x0+x1)/2,0,(z0+z1)/2)};
  const wood=merge([col(new THREE.BoxGeometry(.07,.07,.8).translate(0,0,.02),W),col(new THREE.BoxGeometry(.065,.15,.24).translate(0,-.05,-.33),D),col(new THREE.BoxGeometry(.05,.13,.06).rotateX(.3).translate(0,-.09,-.08),D),col(new THREE.BoxGeometry(.016,.016,.5).translate(0,.045,.14),S)]);
  const pr=[[0,.4],[.14,.385],[.27,.34],[.38,.26]],parts=[];
  for(const sd of[1,-1]){for(let i=0;i<3;i++)parts.push(col(seg(pr[i][0]*sd,pr[i][1],pr[i+1][0]*sd,pr[i+1][1],.05-.01*i,.045-.008*i),M));parts.push(col(seg(.38*sd,.26,0,.1,.008,.008).translate(0,.04,0),S))}
  parts.push(col(new THREE.BoxGeometry(.1,.07,.07).translate(0,0,.4),M),col(new THREE.TorusGeometry(.07,.012,4,10).rotateY(Math.PI/2).translate(0,0,.5),M),col(new THREE.BoxGeometry(.04,.04,.04).translate(0,.045,.1),M),col(new THREE.BoxGeometry(.016,.11,.02).rotateX(-.4).translate(0,-.08,-.14),M),col(new THREE.ConeGeometry(.025,.06,4).rotateX(Math.PI/2).translate(0,.045,.42),M));
  return{wood,metal:merge(parts)}}
const XB=(()=>{const P=xbowParts(),mk=(g,m)=>{const o=new THREE.InstancedMesh(g,m,96);o.count=0;o.frustumCulled=false;o.castShadow=true;scene.add(o);return o};
  const wood=mk(P.wood,new THREE.MeshLambertMaterial({vertexColors:true})),metal=mk(P.metal,new THREE.MeshStandardMaterial({vertexColors:true,metalness:.65,roughness:.32,emissive:'#000000'}));metal.setColorAt(0,new THREE.Color());return{wood,metal,n:0}})();
const _xm=new THREE.Matrix4(),_xq=new THREE.Quaternion(),_xe=new THREE.Euler(-1.32,0,.42),_xc=new THREE.Color();
function backBow(M,lv,sc){if(XB.n>=96)return;_xq.setFromEuler(_xe);_xm.compose(vp.set(-.04,.92,-.44),_xq,vs.set(1.15,1.15,1.15));_xm.premultiply(M);XB.wood.setMatrixAt(XB.n,_xm);XB.metal.setMatrixAt(XB.n,_xm);_xc.set(lv>=3?LVC[lv-1]:'#ffffff');XB.metal.setColorAt(XB.n,_xc);XB.n++}
const HB={x:-.12,y:.8,z:.3,p:-.12,yw:.1},_xh=new THREE.Euler(-.06,.06,0);function heldBow(M,lv,y=HB.y,z=HB.z,x=HB.x){if(XB.n>=96)return;_xh.set(HB.p,HB.yw,0);_xq.setFromEuler(_xh);_xm.compose(vp.set(x,y,z),_xq,vs.set(1.05,1.05,1.05));_xm.premultiply(M);XB.wood.setMatrixAt(XB.n,_xm);XB.metal.setMatrixAt(XB.n,_xm);_xc.set(lv>=3?LVC[lv-1]:'#ffffff');XB.metal.setColorAt(XB.n,_xc);XB.n++}
const SWD=(()=>{const blade=new THREE.BoxGeometry(.06,.78,.018).translate(0,-.5,0),guard=new THREE.BoxGeometry(.22,.05,.05).translate(0,-.08,0),grip=new THREE.CylinderGeometry(.025,.025,.2,6).translate(0,.04,0);
  const m=new THREE.InstancedMesh(merge([col(blade,'#d8dde4'),col(guard,'#b08a3a'),col(grip,'#4a3220')]),new THREE.MeshStandardMaterial({vertexColors:true,metalness:.7,roughness:.3}),96);m.count=0;m.frustumCulled=false;m.castShadow=true;m.setColorAt(0,new THREE.Color());scene.add(m);return{m,n:0}})();
// with the crossbow in his hands the sword is put away and the shield hangs on his back
function hipSword(M,lv,la=0){
  if(SHD.n<48){_sd.set(.12,Math.PI,0);_xq.setFromEuler(_sd);_xm.compose(vp.set(0,1.05,-.3),_xq,vs.set(1,1,1));_xm.premultiply(M);SHD.m.setMatrixAt(SHD.n,_xm);_xc.set(la>=3?'#e8c060':la>=2?'#dfe6f0':'#ffffff');SHD.m.setColorAt(SHD.n,_xc);SHD.n++}}
// on horseback at rest the rider carries his sword upright at the shoulder and his shield hangs from the saddle, clear of the horse's neck
const SHD=(()=>{const disk=new THREE.CylinderGeometry(.34,.34,.05,14).rotateX(Math.PI/2),rim=new THREE.TorusGeometry(.34,.025,4,14),boss=new THREE.SphereGeometry(.08,8,6).scale(1,1,.6).translate(0,0,.04);
  const m=new THREE.InstancedMesh(merge([col(disk,'#6b4a2e'),col(rim,'#9aa0a8'),col(boss,'#c9ced6')]),new THREE.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.6}),48);m.count=0;m.frustumCulled=false;m.castShadow=true;m.setColorAt(0,new THREE.Color());scene.add(m);return{m,n:0}})();
const _ue=new THREE.Euler(),_sd=new THREE.Euler();
function riderKit(M,lv,la){if(lv&&SWD.n<96){_ue.set(RIDE.sa,Math.PI/2,RIDE.sr);_xq.setFromEuler(_ue);_xm.compose(vp.set(RIDE.sx,RIDE.sy,RIDE.sz),_xq,vs.set(1.15,1.15,1.15));_xm.premultiply(M);SWD.m.setMatrixAt(SWD.n,_xm);_xc.set(lv>=3?LVC[lv-1]:'#ffffff');SWD.m.setColorAt(SWD.n,_xc);SWD.n++}
  if(SHD.n<48){_sd.set(0,RIDE.da,0);_xq.setFromEuler(_sd);_xm.compose(vp.set(RIDE.dx,RIDE.dy,RIDE.dz),_xq,vs.set(1,1,1));_xm.premultiply(M);SHD.m.setMatrixAt(SHD.n,_xm);_xc.set(la>=3?'#e8c060':la>=2?'#dfe6f0':'#ffffff');SHD.m.setColorAt(SHD.n,_xc);SHD.n++}}
function xbFlush(){SHD.m.count=SHD.n;SHD.m.instanceMatrix.needsUpdate=true;if(SHD.m.instanceColor)SHD.m.instanceColor.needsUpdate=true;SHD.n=0;SWD.m.count=SWD.n;SWD.m.instanceMatrix.needsUpdate=true;if(SWD.m.instanceColor)SWD.m.instanceColor.needsUpdate=true;SWD.n=0;for(const m of[XB.wood,XB.metal]){m.count=XB.n;m.instanceMatrix.needsUpdate=true}if(XB.metal.instanceColor)XB.metal.instanceColor.needsUpdate=true;XB.n=0}
// fine weapons burn: from level 6 a flame of the level's colour licks along the blade (or the crossbow), fiercer at every level
const FLM={m:new THREE.InstancedMesh(new THREE.OctahedronGeometry(.15,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending}),360),L:[]};FLM.m.count=0;FLM.m.frustumCulled=false;FLM.m.setColorAt(0,new THREE.Color());scene.add(FLM.m);
function flameAt(x,y,z,lv,dt){const r=dt*[0,0,0,0,0,6,10,15,22,32][lv-1];let n=Math.floor(r)+(Math.random()<r%1?1:0);while(n-->0){if(FLM.L.length>=360)FLM.L.shift();FLM.L.push({x:x+(Math.random()-.5)*.14,y:y+(Math.random()-.5)*.3,z:z+(Math.random()-.5)*.14,vy:.9+Math.random()*1.1+(lv-6)*.2,t:0,life:.35+Math.random()*.3+(lv-6)*.04,c:new THREE.Color(LVC[lv-1]),s:.7+(lv-6)*.14})}}
function flmDraw(dt){let k=0;for(let i=FLM.L.length-1;i>=0;i--){const f=FLM.L[i];f.t+=dt;if(f.t>f.life){FLM.L.splice(i,1);continue}f.y+=f.vy*dt;f.x+=(Math.random()-.5)*dt*.6;f.z+=(Math.random()-.5)*dt*.6;const k2=1-f.t/f.life;q.setFromAxisAngle(UP,f.t*9);m4.compose(vp.set(f.x,f.y,f.z),q,vs.set(f.s*k2,f.s*k2*1.7,f.s*k2));FLM.m.setMatrixAt(k,m4);tc.copy(f.c).multiplyScalar(.6+k2*.8);FLM.m.setColorAt(k,tc);k++}vs.set(1,1,1);FLM.m.count=k;FLM.m.instanceMatrix.needsUpdate=true;if(FLM.m.instanceColor)FLM.m.instanceColor.needsUpdate=true}
// one body for every fighter: with the sword he cuts, and when he shoots the sword goes away and the crossbow comes into his hands
function drawUnit(p,u,t,dt){const aim=!u.dead&&aiming(u),sc=u.k===0?1.12:.94,swl=u.gunOp!=null?0:wLv(p,u),bl=bLv(p,u),wl=aim?0:swl,near=Math.abs(u.x-cam.x)<60&&Math.abs(u.z-cam.z)<60&&!u.hid;
  const jy=u.jumpT>0?Math.sin(Math.PI*(1-u.jumpT/.62))*1.25:0;q.setFromAxisAngle(UP,u.a);m4.compose(vp.set(u.x,u.y+jy,u.z),q,vs.set(1,1,1));tc.copy(p.col);if(u.flash>0)tc.multiplyScalar(1+u.flash*1.6);if(u.hid&&p===ME)tc.multiplyScalar(.45);
  let clip='idle',ph=t*.9+u.ph;if(u.dead){clip='die';ph=Math.min(.999,(t-(u.dieT||t))/.9)}
  else if(u.act&&!aim){clip='atk';ph=Math.min(.999,u.act.t/u.act.dur);
    // two ways to swing, in turn: the cut across, and a rising backhand with a twist of the body and a step in
    if(u.horse){}else if(u.act.v){const k=Math.sin(ph*Math.PI);ph=.999-ph*.94;q2.setFromAxisAngle(UP,.5*k);m5.compose(vp.set(0,0,.35*k),q2,vs.set(1,1,1));m4.multiply(m5)}
    else{q2.setFromAxisAngle(UP,-.22*Math.sin(ph*Math.PI));m5.compose(vp.set(0,0,.15*Math.sin(ph*Math.PI)),q2,vs.set(1,1,1));m4.multiply(m5)}}
  else if(u.mv>.6){clip='run';u.rp=((u.rp||0)+dt*u.mv/5.2)%1;ph=u.rp}
  // the kick of a shot: the shoulders jerk back a little
  const kick=aim&&u.act?Math.max(0,1-u.act.t*5)*.12:0;
  if(u.horse&&!u.dead){slopeM(u,u.a,dt,m4);const g=gait(u,dt),st=hPush(g,g==='idle'?t/6.25+u.ph:u.gp,m4,u.coat);
    const rs=RIDE.s*sc;m5.compose(vp.set(0,st[0]+RIDE.y,st[1]+RIDE.z),q2.setFromAxisAngle(XA,st[2]+RIDE.p-kick),vs.set(rs,rs,rs));m6.copy(m4).multiply(m5);
    const rest=!(u.act&&!aim);chrPush('binici',rest?'idle':'atk',rest?RIDE.ph:(u.act.v?.999-ph*.94:ph),m6,tc,rest?0:wl,u.k===0?3:p.lv.z);if(near){if(aim)heldBow(m6,bl,RIDE.by,RIDE.bz,RIDE.bx);else backBow(m6,bl,1);if(rest)riderKit(m6,aim?0:swl,u.k===0?3:p.lv.z)}if(u.k===0){cmdRing(u,tc,t);banner(m6,p.col,.75,-.95)}
    if(near&&(aim?bl:swl)>=6){const a=u.a,lv=aim?bl:swl;flameAt(u.x-Math.cos(a)*(aim?.05:.6)+Math.sin(a)*(aim?.9:.3),u.y+2.5,u.z+Math.sin(a)*(aim?.05:.6)+Math.cos(a)*(aim?.9:.3),lv,dt)}return}
  if(u.k===0&&!u.dead)cmdRing(u,tc,t);
  if(sc!==1){m5.makeScale(sc,sc,sc);m4.multiply(m5)}if(kick){m5.makeRotationX(-kick);m4.multiply(m5)}chrPush('sovalye',clip,ph,m4,tc,wl,u.k===0?3:p.lv.z);if(u.k===0&&!u.dead)banner(m4,p.col);
  if(!u.dead&&near){if(aim){heldBow(m4,bl);hipSword(m4,swl,u.k===0?3:p.lv.z)}else backBow(m4,bl,sc)}
  if(near&&!u.dead){const lv=aim?bl:swl;if(lv>=6){const a=u.a,f=aim?.75:.3,sd=aim?.05:.5;for(const h of aim?[0]:[0,.35])flameAt(u.x-Math.cos(a)*sd+Math.sin(a)*(f+h*.6),u.y+(aim?.85:.95+h)*sc+(u.act&&!aim?.25:0),u.z+Math.sin(a)*sd+Math.cos(a)*(f+h*.6),lv,dt*(aim?1:.6))}}}
let spectate=null;
function draw(dt,t){
  for(const p of PL){if(p.local)continue;for(const u of p.units){if(u.tx==null)continue;const k=Math.min(1,dt*7),ox=u.x,oz=u.z;u.x=lerp(u.x,u.tx,k);u.z=lerp(u.z,u.tz,k);u.y=Math.max(groundAt(u.x,u.z),-1.15);u.a+=angD(u.a,u.ta)*Math.min(1,dt*9);{const v=dt>0?Math.hypot(u.x-ox,u.z-oz)/dt:0;u.mv=lerp(u.mv||0,u.rmv?Math.max(v,u.rfast?4:1):Math.min(v,.5),Math.min(1,dt*6))}if(u.jumpT>0)u.jumpT=Math.max(0,u.jumpT-dt);u.flash=Math.max(0,u.flash-dt*4);if(u.act){u.act.t+=dt;if(u.act.t>=u.act.dur)u.act=null}}}
  // camera: behind the commander; while he is down, over his soldiers or the castle
  let F=ME.units[0];if(VIEW&&sqLead(VIEW))F=sqLead(VIEW);else if(!F||F.dead){F=ME.units.find(u=>!u.dead)||null;if(!F){if(!spectate||spectate.dead){spectate=null;for(const p of PL){const u=p.units.find(o=>!o.dead);if(u){spectate=u;break}}}F=spectate}}
  if(!F||!started){const C=CASTLES[ME.home??(((Math.floor(t/4)%CASTLES.length)+CASTLES.length)%CASTLES.length)];F={x:C.x,z:C.z,y:C.y}}
  // in a duel the camera comes in close behind you and stays locked on your rival
  if(ARM&&ARM.phase==='fight'&&armW(ME)&&!gunMode&&F===ME.units[0]&&!F.dead&&!VIEW){let o=null,bd=1e9;for(const ix of ARM.members){const q=PL[ix];if(!q||q===ME||q.out||mates(ME.ix,ix))continue;const c=q.units[0];if(c&&!c.dead){const d=Math.hypot(c.x-F.x,c.z-F.z);if(d<bd){bd=d;o=c}}}if(o){const want=Math.atan2(-(o.x-F.x),-(o.z-F.z));cy+=angD(cy,want)*Math.min(1,dt*3.5);cd=lerp(cd,5.2,Math.min(1,dt*2));cp=lerp(cp,.2,Math.min(1,dt*2))}}
  else if(DUEL&&inDuel(ME)&&F===ME.units[0]&&!F.dead&&!VIEW){const o=PL[DUEL.a===ME.ix?DUEL.b:DUEL.a].units[0];if(o&&!o.dead){const want=Math.atan2(-(o.x-F.x),-(o.z-F.z));cy+=angD(cy,want)*Math.min(1,dt*3);cd=lerp(cd,9,Math.min(1,dt*2));cp=lerp(cp,.36,Math.min(1,dt*2))}}
  cam.x=F.x;cam.z=F.z;camT.set(F.x,F.y+(F.horse?2.6:1.8),F.z);let d=started?cd:80;const yaw=started?cy:t*.06;
  // inside a castle the camera rises over the walls, so they never hide the army
  let cpE=cp;
  if(gunMode){const c=gunMode,sa=Math.sin(c.a),ca=Math.cos(c.a),gy0=groundAt(c.x,c.z),el=c.el??.22,sh=camShake*(Math.random()-.5)*.6;camShake=Math.max(0,camShake-dt*2);
    camera.position.set(c.x-sa*3.4+sh,gy0+2.3+sh,c.z-ca*3.4);camera.lookAt(c.x+sa*30,gy0+1.6+Math.tan(el*.55)*30,c.z+ca*30);
    const B=ballistic(c);const m=S.fx.mark;m.visible=true;m.position.set(B.x,Math.max(groundAt(B.x,B.z),0)+.25,B.z);m.material.color.set(c.cd>0?'#ff8a5a':'#ffd36a');m.scale.setScalar(1.2+B.t*.15);markT=.05;
    $('mAim').style.display='block';$('mAimR').style.width=(100*(1-c.cd/3.2))+'%';$('mAimT').textContent=Math.round(Math.hypot(B.x-c.x,B.z-c.z))+' m'}
  else{$('mAim').style.display='none';
  camera.position.set(F.x+Math.sin(yaw)*Math.cos(cpE)*d,F.y+1.8+Math.sin(cpE)*d,F.z+Math.cos(yaw)*Math.cos(cpE)*d);const gy=Math.max(groundAt(camera.position.x,camera.position.z),0)+1.4;if(camera.position.y<gy)camera.position.y=gy;camera.lookAt(camT)}
  for(const C of S.castles){const c=CS[C.k];if(c.ruined||c.hp>c.mhp*.6||Math.abs(C.x-F.x)>420||Math.abs(C.z-F.z)>420)continue;const k=1-c.hp/(c.mhp*.6);
    if(Math.random()<dt*(1+k*4)){const tp=C.tops[Math.floor(Math.random()*4)]||C;smokeAt(tp.x+(Math.random()-.5)*4,(tp.y||groundAt(C.x,C.z)+8)+1,tp.z+(Math.random()-.5)*4,1,1.6+k*1.6,'#3e3834')}
    if(k>.5&&Math.random()<dt*k*3){const a=Math.random()*6.283,r=Math.random()*CW;sparks(C.x+Math.cos(a)*r,groundAt(C.x,C.z)+2+Math.random()*6,C.z+Math.sin(a)*r,3,.7)}}
  drawSites(F.x,F.z,t);
  {vp.set(F.x,F.y+1.3,F.z);const dz=vp.clone().applyMatrix4(camera.matrixWorldInverse).z;vp.project(camera);const pr=renderer.getPixelRatio();FOC.value.set((vp.x+1)/2*innerWidth*pr,(vp.y+1)/2*innerHeight*pr,-dz,Math.min(innerWidth,innerHeight)*pr*.2)}
  updateGround(F.x,F.z);updateNodes(F.x,F.z,t);updateClutter(F.x,F.z,t);if(S.skyT)S.skyT.value=t;if(S.sky)S.sky.position.set(camera.position.x,0,camera.position.z);if(S.waterN){S.waterN.offset.x=t*.004;S.waterN.offset.y=t*.003;S.waterU.t.value=t}
  placeSun(F.x+Math.sin(started?cy:0)*-25,groundAt(F.x,F.z),F.z+Math.cos(started?cy:0)*-25);chrTime(t);if(chestDirty){chestDirty=false;drawChests(CS.map(c=>c.gold))}
  const z=zoneAt(t);drawZone(z,t);{const u=ME.units[0];$('mOut').style.display=started&&u&&!u.dead&&outside(u.x,u.z,z)?'block':'none'}
  let li=0;
  for(const p of PL)for(const h of p.hs){if(!p.local&&h.tx!=null){const k=Math.min(1,dt*4);h.x=lerp(h.x,h.tx,k);h.z=lerp(h.z,h.tz,k);h.a+=angD(h.a,h.ta)*Math.min(1,dt*6)}if(h.rider!=null){h.px=null;continue}
    // the legs follow the ground really covered on screen: no sliding with still feet, no running on the spot
    {const v=h.px==null||dt<=0?0:Math.hypot(h.x-h.px,h.z-h.pz)/dt;h.px=h.x;h.pz=h.z;h.vmv=lerp(h.vmv||0,Math.min(v,14),Math.min(1,dt*6))}if(Math.hypot(h.x-F.x,h.z-F.z)>300)continue;
    slopeM(h,h.a,dt,m4);const mv0=h.mv;h.mv=h.vmv;let g=gait(h,dt);h.mv=mv0;if(g==='idle'&&((t*.03+h.ph)%1)<.6)g='graze';hPush(g,g==='idle'?t/6.25+h.ph:g==='graze'?t/3.2+h.ph:h.gp,m4,h.coat,false)}
  // the archers on the castle towers: one per tower the castle has paid for, drawing when it shoots
  for(const C of S.castles){const st=CS[C.k];if(st.ruined||Math.hypot(C.x-F.x,C.z-F.z)>260)continue;const ow=st.owner!=null?PL[st.owner]:null,n=ow?Math.min(4,1+ow.lv.k):2;
    for(let i=0;i<n;i++){if(st.ah[i]<=0)continue;const tp=C.tops[i],shot=st.shotI===i&&t-(st.shotT||-9)<.8;q.setFromAxisAngle(UP,shot?st.aim:C.a+[3.93,2.36,5.5,.79][i]);m4.compose(vp.set(tp.x,tp.y,tp.z),q,vs.set(1.3,1.3,1.3));vs.set(1,1,1);tc.copy(ow?ow.col:GREY);chrPush('okcu',shot?'atk':'idle',shot?(t-st.shotT)/.8:t*.8+i*.3,m4,tc,ow?1+ow.lv.s:1,0)}}
  // hooves on land; in water nobody gallops: a horse swims with deep sloshing strokes, a man with lighter ones. Going in makes a splash
  if(Math.random()<dt*3){let done=0;for(const p of PL){for(const u of p.units){if(u.dead||u.mv<.8||Math.hypot(u.x-cam.x,u.z-cam.z)>45)continue;const wet=groundAt(u.x,u.z)<-.9;
    if(wet){snd('yuz',u.x,u.z,40,u.horse?.9:.6,u.horse?1:0);done=1;break}if(u.horse&&u.mv>3){snd('atli',u.x,u.z,45,.6);done=1;break}}if(done)break}}
  for(const p of PL)for(const u of p.units){if(u.dead)continue;const wet=groundAt(u.x,u.z)<-.9;if(wet!==!!u.wet){if(wet&&u.wet!=null&&u.mv>.5){snd('cup',u.x,u.z,40,u.horse?.8:.5,u.horse?.8:.45);splashAt(u.x,u.z,u.horse?1.6:1)}u.wet=wet}}
  const meC=ME.units[0];
  for(const p of PL)for(const u of p.units){const dd=Math.hypot(u.x-F.x,u.z-F.z);if(dd>300)continue;if(u.dead&&t-(u.dieT||t)>12)continue;if(u.hid&&!u.dead&&p!==ME&&(!meC||meC.dead||Math.hypot(u.x-meC.x,u.z-meC.z)>AMB_SEE*2))continue;drawUnit(p,u,t,dt);
    if(!u.dead&&dd<90&&li<24&&(u.k===0||u.hp<u.mhp)){vp.set(u.x,u.y+(u.horse?2.9:2.3)*(u.k===0?1.1:1),u.z).project(camera);if(vp.z<1&&Math.abs(vp.x)<1.1&&Math.abs(vp.y)<1.1){const L=label(li++);L.className='mLab';L.style.display='block';L.style.left=((vp.x+1)/2*innerWidth)+'px';L.style.top=((1-vp.y)/2*innerHeight)+'px';
      const txt=u.k===0?`👑 ${p.name}`:'';const s=L.firstChild;if(s.textContent!==txt)s.textContent=txt;if(s.dataset.o)s.dataset.o='';s.style.color='#'+p.col.getHexString();L.lastChild.style.width=u.k===0?'46px':'24px';L.lastChild.firstChild.style.width=clamp(u.hp/u.mhp*100,0,100)+'%';L.lastChild.firstChild.style.background=p===ME?'#5ad06a':'#e05a3a'}}}
  // castle names and health
  for(const C of S.castles){const st=CS[C.k];const dd=Math.hypot(C.x-F.x,C.z-F.z);if(dd>230||li>=32)continue;vp.set(C.x,C.y+(st.ruined?6:27),C.z).project(camera);if(vp.z<1&&Math.abs(vp.x)<1.1&&Math.abs(vp.y)<1.1){const L=label(li++);L.className='mLab c';L.style.display='block';L.style.left=((vp.x+1)/2*innerWidth)+'px';L.style.top=((1-vp.y)/2*innerHeight)+'px';
    const txt=(EN?C.en:C.ad)+(st.ruined?TL(' (yıkık)',' (ruined)'):''),ow=st.ruined?'':st.owner===ME.ix?TL('senin','yours'):st.owner!=null?PL[st.owner].name:TL('boş','empty');const s=L.firstChild;if(s.textContent!==txt)s.textContent=txt;if(s.dataset.o!==ow)s.dataset.o=ow;s.style.color=st.owner!=null?'#'+PL[st.owner].col.getHexString():'#f2ead8';L.lastChild.style.width='70px';L.lastChild.firstChild.style.width=clamp(st.hp/st.mhp*100,0,100)+'%';L.lastChild.firstChild.style.background=st.owner===ME.ix?'#5ad06a':'#e0a03a'}}
  // the names of the land: hills, valleys, brooks, shown when you are near them
  for(const pl of PLACES){if(li>=34)break;const dd=Math.hypot(pl.x-F.x,pl.z-F.z);if(dd>170||dd<25)continue;vp.set(pl.x,groundAt(pl.x,pl.z)+16,pl.z).project(camera);if(vp.z<1&&Math.abs(vp.x)<1&&Math.abs(vp.y)<1){const L=label(li++);L.className='mLab pl';L.style.display='block';L.style.left=((vp.x+1)/2*innerWidth)+'px';L.style.top=((1-vp.y)/2*innerHeight)+'px';const txt=EN?pl.en:pl.ad,s2=L.firstChild;if(s2.textContent!==txt)s2.textContent=txt;if(s2.dataset.o)s2.dataset.o='';s2.style.color='';L.lastChild.style.width='0px'}}
  {const dd=Math.hypot(ARENA.x-F.x,ARENA.z-F.z);if(dd<380&&li<35){vp.set(ARENA.x,ARENA.y+22,ARENA.z).project(camera);if(vp.z<1&&Math.abs(vp.x)<1&&Math.abs(vp.y)<1){const L=label(li++);L.className='mLab c';L.style.display='block';L.style.left=((vp.x+1)/2*innerWidth)+'px';L.style.top=((1-vp.y)/2*innerHeight)+'px';const txt=TL('⚔️ Büyük Arena','⚔️ The Great Arena'),s2=L.firstChild;if(s2.textContent!==txt)s2.textContent=txt;if(s2.dataset.o)s2.dataset.o='';s2.style.color='#ffd36a';L.lastChild.style.width='0px'}}}
  for(const o of CHESTS){if(o.taken||li>=36)continue;const dd=Math.hypot(o.x-F.x,o.z-F.z);if(dd>30)continue;vp.set(o.x,groundAt(o.x,o.z)+1.7,o.z).project(camera);if(vp.z<1&&Math.abs(vp.x)<1.1&&Math.abs(vp.y)<1.1){const L=label(li++);L.className='mLab c';L.style.display='block';L.style.left=((vp.x+1)/2*innerWidth)+'px';L.style.top=((1-vp.y)/2*innerHeight)+'px';
    const txt=o.k==='top'?TL('💣 Gizli top','💣 Hidden cannon'):(o.lv>=10?'✨':WICON(o.k))+' '+WNAME(o.k)+' · '+TL('Sv ','Lv ')+o.lv;const s=L.firstChild;if(s.textContent!==txt)s.textContent=txt;if(s.dataset.o)s.dataset.o='';s.style.color=LVC[o.lv-1];L.lastChild.style.width='0px'}}
  for(const o of drops){if(li>=40)break;const dd=Math.hypot(o.x-F.x,o.z-F.z);if(dd>40)continue;vp.set(o.x,Math.max(groundAt(o.x,o.z),0)+1.6,o.z).project(camera);if(vp.z<1&&Math.abs(vp.x)<1.1&&Math.abs(vp.y)<1.1){const L=label(li++);L.className='mLab c';L.style.display='block';L.style.left=((vp.x+1)/2*innerWidth)+'px';L.style.top=((1-vp.y)/2*innerHeight)+'px';
    const txt=WICON(o.k)+' '+WNAME(o.k)+' · '+TL('Sv ','Lv ')+o.lv;const s=L.firstChild;if(s.textContent!==txt)s.textContent=txt;if(s.dataset.o)s.dataset.o='';s.style.color=LVC[o.lv-1];L.lastChild.style.width='0px'}}
  for(let i=li;i<labs.length;i++)if(labs[i])labs[i].style.display='none';
  {const L=[];for(const p of PL){if(p.out)continue;for(const g of p.guns){if(!p.local&&g.tx!=null){const k=Math.min(1,dt*6);const ox=g.x,oz=g.z;g.x=lerp(g.x,g.tx,k);g.z=lerp(g.z,g.tz,k);g.a+=angD(g.a,g.ta)*Math.min(1,dt*6);g.wh+=Math.hypot(g.x-ox,g.z-oz)/.6}if(Math.abs(g.x-F.x)<320&&Math.abs(g.z-F.z)<320)L.push(g)}}for(const g of GUNCACHE)if(!g.c.taken&&Math.abs(g.x-F.x)<320&&Math.abs(g.z-F.z)<320)L.push(g);cannonsDraw(L,t)}
  bannerFlush();xbFlush();flmDraw(dt);dropsDraw(t);LMK.tick(t);for(const f of LMK.fires)if(Math.random()<dt*1.5&&Math.abs(f.x-cam.x)<160&&Math.abs(f.z-cam.z)<160)smokeAt(f.x,groundAt(f.x,f.z)+1.2,f.z,1,1.1,'#8d8880');RING.count=ringN;RING.instanceMatrix.needsUpdate=true;if(RING.instanceColor)RING.instanceColor.needsUpdate=true;ringN=0;
  chrFlush();hFlush();
  guideArrow();
  for(let i=nums.length-1;i>=0;i--){const n=nums[i];n.t+=dt;if(n.t>1){n.el.remove();nums.splice(i,1);continue}vp.set(n.x,n.y+n.t*1.6,n.z).project(camera);n.el.style.left=((vp.x+1)/2*innerWidth)+'px';n.el.style.top=((1-vp.y)/2*innerHeight)+'px';n.el.style.opacity=1-n.t*n.t;n.el.style.display=vp.z<1?'block':'none'}
  {const B=S.fx.bolt;let k=0;for(const b of[...bolts,...stuck]){if(k>=280)break;q.setFromUnitVectors(Z1,BD.set(b.dx,b.dy||0,b.dz).normalize());m4.compose(vp.set(b.x,b.y,b.z),q,vs.set(1,1,1));B.setMatrixAt(k++,m4)}B.count=k;B.instanceMatrix.needsUpdate=true}
  if(markT>0){markT-=dt;S.fx.mark.visible=markT>0;S.fx.mark.material.opacity=Math.min(.8,markT);S.fx.mark.scale.setScalar(1+Math.max(0,1.5-markT)*.4)}
  drawChips(dt);renderer.render(scene,camera)}

// ---------- HUD ----------
function hud(t){
  {const dv=$('mDuel');if(ARM&&ARM.phase==='vote'&&!ME.out){dv.style.display='';dv.classList.toggle('pulse',!ARM.votes[ME.ix]);const u=ME.units[0],inA=u&&!u.dead&&Math.hypot(u.x-ARENA.x,u.z-ARENA.z)<ARENA.r;if(inA&&!ARM.votes[ME.ix]&&!panel&&!hud.av){hud.av=1;armPanel()}if(!inA)hud.av=0}}
  if(ARM&&ARM.phase==='fight'&&ARM.teams&&!ended){const al=alivePlayers();if(al.length>1&&al.every(p=>ARM.teams[p.ix]===ARM.teams[al[0].ix])){if(al.includes(ME))endScreen(true);else if(!hud.tw){hud.tw=1;feed(TL('🏆 Takım kazandı: ','🏆 The winning team: ')+al.map(p=>p.name).join(' & '))}}}
  if(ARENA.ringM){const on=duelOk()||(ARM&&ARM.phase==='vote');ARENA.ringM.visible=on||!!DUEL;ARENA.ringM.material.color.set(DUEL?'#ff6a4a':'#ffd36a')}
  if(false&&duelOk()&&!ME.out&&!hud.ann){hud.ann=1;feed(TL('⚔️ ARENA AÇILDI!','⚔️ THE ARENA IS OPEN!'));tip(TL('⚔️ Arena açıldı! Haritanın ortasındaki arenada parlayan Düello Taşı’na git ya da sağdaki ⚔️ Arena düğmesine bas: rakibini düelloya çağır.','⚔️ The arena is open! Go to the glowing Duel Stone in the arena in the middle of the map, or press the ⚔️ Arena button on the right: call a rival out.'),8)}
  
  {const dv=$('mDuel'),on=ARM&&ARM.phase==='vote'&&!ME.out;dv.style.display=on?'':'none';$('mEye').style.display=started&&!ME.out&&ME.units.some(u=>u.k>0&&!u.dead)?'':'none'}
  const z=zoneAt(t),alive=alivePlayers().length;let zt='';if(t<SETUP_T)zt=TL(`Başlıyor: ${Math.ceil(SETUP_T-t)}`,`Starting in ${Math.ceil(SETUP_T-t)}`);else if(TUT)zt=TL('🎓 Eğitim','🎓 Lesson');else if(z.wait<=0&&!z.shr)zt=TL('⚔️ Son alan: Büyük Arena','⚔️ Final ground: the Great Arena');else if(z.h>0){const s=Math.ceil(z.wait);zt=z.shr?TL(`Alan daralıyor! ${s} sn`,`The ring is closing! ${s} s`):TL(`Alan ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} sonra daralır`,`Ring closes in ${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`)}
  const u=ME.units[0];if(started&&u&&u.dead&&ME.respawn>t)zt=TL(`Komutan ${Math.ceil(ME.respawn-t)} sn sonra kalede dirilir`,`Commander returns in ${Math.ceil(ME.respawn-t)} s`);
  const top=SMALL?`👑 ${alive} · ⚔️ ${ME.kills}<small>${zt}</small>`:`${TL('Komutan','Commanders')}: ${alive} · ${TL('Yendiğin','Beaten')}: ${ME.kills}<small>${zt}</small>`;if($('mTop').innerHTML!==top)$('mTop').innerHTML=top;
  $('mName').textContent=`👑 ${ME.name}${ME.home!=null?' · '+(EN?CASTLES[ME.home].en:CASTLES[ME.home].ad):''}`;
  $('mHpBar').firstChild.style.width=u?clamp(u.hp/u.mhp*100,0,100)+'%':'0%';
  const sol=ME.units.filter(o=>o.k>0&&!o.dead).length,ch=ME.home!=null?CS[ME.home]:null;$('mLv').textContent=`🗡️${u?wLv(ME,u):1} 🏹${u?bLv(ME,u):1} 🛡️${ME.lv.z} · 👥${sol} · 🐎${ME.hs.length}${ch?' · 🏰'+Math.round(ch.hp/ch.mhp*100)+'%':''}`;
  {const g=Math.floor(ME.gold);if($('mGold').dataset.g!=g){$('mGold').dataset.g=g;$('mGold').innerHTML=`${g}<i class="au"></i>`}}
  for(const id of['mAct','mCmd','mGrp','mSide','mHp','mGold'])$(id).style.display=started&&!ME.out?'':'none';$('mJoyH').style.display=started&&!ME.out&&!joy&&matchMedia('(pointer:coarse)').matches?'':'none';
  {const g=started&&!ME.out?gunNear(ME):null,tb=$('mTow'),c0=ME.units[0];tb.style.display=g||gunMode?'':'none';if(g||gunMode){const tx=gunMode?TL('Çık','Leave'):g.tow===0?TL('Çöz','Unhitch'):c0&&c0.horse?TL('Bağla','Hitch'):TL('Kullan','Use');if(tb.lastChild.textContent!==tx)tb.lastChild.textContent=tx;tb.firstChild.textContent=gunMode?'🚪':c0&&c0.horse||g.tow===0?'💣':'🎯'}}
  {const c0=ME.units[0];$('mWalk').style.display=c0&&!c0.dead&&c0.horse&&!ARMF()?'':'none'}{const c0=ME.units[0],rb=$('mRide'),near=c0&&!c0.dead&&(freeHorse(ME,c0.x,c0.z,4.5)||foeHorse(ME,c0.x,c0.z,4.5)),can=c0&&!c0.dead&&(c0.horse||near||ME.hs.some(h=>h.rider==null));rb.style.display=can?'':'none';if(can){const tx=ME.tame?`${Math.round(ME.tame.t/1.8*100)}%`:c0.horse?TL('İn','Dismount'):near?TL('Bin','Mount'):ME.hs.some(h=>h.call!=null)?TL('Geliyor','Coming'):TL('Çağır','Call');if(rb.lastChild.textContent!==tx)rb.lastChild.textContent=tx}}
  if(ME.capK!=null&&CS[ME.capK].cap){const c=CS[ME.capK];$('mTop').querySelector('small').textContent=TL(`🚩 Kale alınıyor: %${Math.round(c.cap.t/CAP_T*100)} — avluda kal`,`🚩 Taking the castle: ${Math.round(c.cap.t/CAP_T*100)}% — hold the yard`)}
  // in the arena final only what the fight needs stays: the stick, the attack button, health (and the cannon's own buttons)
  if(ARMF()){for(const id of['mCmd','mGrp','mGold'])$(id).style.display='none';for(const b of $('mSide').children)if(b.id!=='mTow')b.style.display='none';if(HWALK)$('mWalk').click()}
  if(panel&&panel.draw)panel.draw();if(setup&&setup.draw)setup.draw();
  drawMini();if(mapOpen)mapOpen.draw();
  guideTick();
  if(tipT>0){tipT-=.25;if(tipT<=0)$('mTip').style.opacity=0}
  if(started&&!ended&&!ME.out&&alive===1)endScreen(true);
  else if(started&&ME.out&&alive===1&&!hud.won){hud.won=1;const w=alivePlayers()[0];if(w)feed(TL(`🏆 ${w.name} kazandı!`,`🏆 ${w.name} won!`))}}

// ---------- the loops ----------
let lastSim=performance.now(),netAcc=0,netN=0,hostAcc=0,hudAcc=0,planAcc=0;
function tick(h,t){keyInput();
  if(!started){if(t>=SETUP_T)startBattle();else{if(iAmHost())for(const p of PL)if(p.bot&&!p.out&&!p.passive&&p.home==null&&t>1+(p.ix*.53)%(SETUP_T-3)){const free=CS.filter(c=>c.owner==null&&!isCenter(c.k));if(free.length)claim(free[Math.floor(R()*free.length)].k,p.ix)}return}}
  for(const p of PL){if(!p.local||p.out)continue;if(p.passive){for(const u of p.units)stepUnit(p,u,h,t);continue}
    const c0=p.units[0],sk=c0&&c0.dead?spawnCastle(p):null;if(c0&&c0.dead&&p.respawn&&t>=p.respawn&&sk!=null){p.respawn=0;p.home=sk;const y=S.castles[sk].yard;c0.dead=false;c0.horse=false;c0.hp=c0.mhp=UNIT[p.cmd].hp;c0.x=y.x;c0.z=y.z;c0.y=groundAt(y.x,y.z);c0.act=null;if(p===ME)tip(TL('Komutanın kalede dirildi','Your commander is back at the castle'),2)}
    else if(c0&&c0.dead&&sk==null&&!p.castles.some(k=>!CS[k].ruined))eliminate(p)
    for(const u of p.units){stepUnit(p,u,h,t);if(u.tame)tameStep(p,u,u.tame,h)}if(p.tame&&p.units[0])tameStep(p,p.units[0],p.tame,h);horseTick(p,h);gunTick(p,h);captureTick(p,h);lootTick(p);siteTick(p);dropTick(p)}
  fireTick(h);cannonsTick(h,t);boomTick(h);
  // castles: the towers shoot, the ring wears down castles left outside it
  const z=zoneAt(t);for(const c of CS){if(!castleLocal(c)||c.ruined)continue;castleDefend(c,h);if(c.owner!=null){c.art+=h;if(c.art>40){c.art=0;const i=c.ah.findIndex((v,j)=>v<=0&&j<archN(c));if(i>=0){c.ah[i]=ARCH_HP;send('ar',{c:c.k,i})}}}const C=CASTLES[c.k];if(outside(C.x,C.z,z)&&c.owner!=null)hurtCastle(c,h*z.d*4,null)}
  separate();
  for(let i=stuck.length-1;i>=0;i--){if((stuck[i].t-=h)<=0)stuck.splice(i,1)}
  for(let i=bolts.length-1;i>=0;i--){const b=bolts[i];b.t+=h;const s=50*h;b.x+=b.dx*s;b.z+=b.dz*s;if(b.t>.9)b.dy=(b.dy||0)-h*.55;b.y+=(b.dy||0)*s;const gy=groundAt(b.x,b.z);let hit=b.t>3||b.y<Math.max(gy,-.1)-.05;if(hit&&b.t<=3&&gy<-.4){chips(b.x,.05,b.z,'#e4f3ff',3,1);snd('cup',b.x,b.z,30,.35,0);b.t=9}if(hit&&b.t<=3&&stuck.length<120)stuck.push({x:b.x,y:Math.max(gy,-.1)+.25,z:b.z,dx:b.dx,dy:b.dy||0,dz:b.dz,t:7});
    if(!hit&&!b.vis&&b.by&&b.y>4)for(const C of S.castles){if(Math.abs(b.x-C.x)>CW+5||Math.abs(b.z-C.z)>CW+5)continue;const c=CS[C.k];if(c.ruined||c.owner===b.by.ix)continue;const n=archN(c);
      for(let a=0;a<n;a++){if(c.ah[a]<=0)continue;const tp=C.tops[a];if(Math.hypot(tp.x-b.x,tp.z-b.z)<1.2&&b.y>tp.y-.3&&b.y<tp.y+2.6){hurtArcher(C.k,a,b.dmg,b.by.ix>=0?b.by:null);chips(b.x,b.y,b.z,'#ffe8b0',3);hit=true;break}}if(hit)break}
    if(!hit&&!b.vis&&b.by){if(b.castle!=null){const C=CASTLES[b.castle];if(Math.abs(b.x-C.x)<CW+1&&Math.abs(b.z-C.z)<CW+1){hit=true;const c=CS[b.castle];if(castleLocal(c))hurtCastle(c,b.dmg,b.by.ix>=0?b.by:null);else send('ch',{c:c.k,d:+b.dmg.toFixed(1),by:b.by.ix})}}
      else for(const p of PL){if(p.ix===b.by.ix||p.out||mates(b.by.ix,p.ix))continue;for(const u of p.units){if(u.dead)continue;const r=u.horse?1.3:.8;if(Math.abs(u.x-b.x)<r&&Math.abs(u.z-b.z)<r&&b.y>u.y&&b.y<u.y+(u.horse?3.4:2.2)){const by=b.by.ix>=0?b.by:null;if(by)hitUnit(u,b.dmg,by,b.dx*1.5,b.dz*1.5);else if(p.local)hurt(u,b.dmg,null,0,0);else send('h',{u:u.id,d:b.dmg,by:-1});chips(b.x,b.y,b.z,'#ffe8b0',3);hit=true;break}}if(hit)break}}
    if(!hit&&b.t>.05)nodesNear(b.x,b.z,2,n=>{if(!hit&&n.t<5&&Math.hypot(n.x-b.x,n.z-b.z)<(n.t<2?.5:1.2)*n.s&&b.y<n.y+(n.t<2?5:1.6))hit=true});
    if(hit)bolts.splice(i,1)}}
function sim(){const now=performance.now(),dt=Math.min(.25,(now-lastSim)/1000);lastSim=now;const t=gtime();
  for(let r=dt;r>1e-4;r-=.05)tick(Math.min(r,.05),t);
  if(hold.on)action();squadTick();
  if(DUEL&&(gtime()-DUEL.t0>240||PL[DUEL.a].out||PL[DUEL.b].out)){feed(TL('⚔️ Arena düellosu sonuçsuz bitti','⚔️ The arena duel ended undecided'));DUEL=null}
  planAcc+=dt;if(planAcc>=1&&started){planAcc=0;for(const p of PL)if(p.bot&&p.local&&!p.passive&&!p.out)botPlan(p,t)}
  netAcc+=dt;if(netAcc>=.125){netAcc=0;netN++;netTick(netN%2===0)}
  hostAcc+=dt;if(hostAcc>=1){hostAcc=0;if(armOpen()&&iAmHost()){const t0=gtime();send('ag',{t0});armBegin(t0)}armHost();if(iAmHost()&&duelOk()&&Math.random()<.03)botDuel();if(REJ&&!REJ.synced&&started&&REJ.tries++<20&&REJ.tries%2===0)send('rq',{});if(Math.floor(t)%2===0)saveMatch();if(!solo)pickHost();if(!solo&&iAmHost()&&t<SETUP_T+3)send('own',{o:CS.map(c=>c.owner)})}
  hudAcc+=dt;if(hudAcc>=.25){hudAcc=0;hud(t)}}
setInterval(sim,40);
let lastF=performance.now(),fps=60,slowT=0,fastT=0,dpr=renderer.getPixelRatio();const DPR0=dpr;
function frame(){requestAnimationFrame(frame);const now=performance.now(),dt=Math.min(.1,(now-lastF)/1000);lastF=now;fps=lerp(fps,1/Math.max(dt,.001),.05);slowT=fps<(SMALL?45:30)?slowT+dt:0;fastT=fps>55?fastT+dt:0;if(slowT>3&&dpr>1){dpr=Math.max(1,dpr-.25);renderer.setPixelRatio(dpr);renderer.setSize(innerWidth,innerHeight,false);slowT=0}else if(slowT>5&&dpr<=1&&S.sun.castShadow){S.sun.castShadow=false;slowT=0}     // still dragging at the lowest sharpness: the shadows goelse if(fastT>8&&dpr<DPR0){dpr=Math.min(DPR0,dpr+.25);renderer.setPixelRatio(dpr);renderer.setSize(innerWidth,innerHeight,false);fastT=0}
  try{draw(dt,gtime())}catch(e){console.error(e)}}
requestAnimationFrame(frame);
window.__M={RIDE,HB,armFight,setJoy:(x,y)=>{joy=x||y?{id:-7,x:0,y:0}:null;setInput(x,y)},get ARM(){return ARM},armPanel,startDuel,openDuel,toggleView,get DUEL(){return DUEL},enterGun,leaveGun,gunFire,ruin,foeHorse,toggleTow,gunNear,_T,fx:{craterAdd,fireAdd,shellAdd,explodeFx},setHorse,buy,groundAt,siteVia,CHESTS,SITES,giveWeapon,siteAt,viaGate,localIn,fast:sec=>{for(let i=0;i<sec*20;i++){T0-=50;const t=gtime();tick(.05,t);if(i%20===0&&started)for(const p of PL)if(p.bot&&p.local)botPlan(p,t);if(i%5===0)hud(t)}},cam:(a,b,c)=>{cy=a;cp=b;cd=c},skip:s=>{T0-=s*1000},PL,ME,CS,S,zoneAt,gtime,action,input,setMode,buy,tapOrder,wantCastle,setHorse,mount,collide,nodesNear,get LMK(){return LMK},get guide(){return guide}};
window.READY=true;
