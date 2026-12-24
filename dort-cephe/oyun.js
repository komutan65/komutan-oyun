import * as THREE from 'three';
import {SES} from './ses.js?v=20261224c';
import {loadHorses} from './meydan/at.js?v=20261213c';
/* Dört Cephe. Each client simulates its own square (and any computer rivals);
   units sent to a player are simulated by that player. Others see 2 snapshots a second. */
const A=window.ARENA,EN=window.LANG==='en',TL=(t,e)=>EN?e:t;
const KARA=!!(A&&A.kara&&!A.duel);     // the land war: no sea anywhere, one wide battlefield out to the mountains
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const num=(v,d=0)=>typeof v==='number'&&isFinite(v)?v:d;

// ---------- rules ----------
let BUILD_T={denizalti:16,gemi:20},TBUILD={ok:7,top:10,hava:9,roket:14,duvar:2.5},WMAX=12,RUNWAY_COST=200,MS_COST=100,MS_T=10,MS_HP=120,RUNWAY_T=28,YARD_COST=100,YARD_T=15,MAX_SHIPS=4,PLANE_T=12,SHIP_SEE=80,SHIP_STAND=95,SUB_TIME=16,WALL=3,START_MONEY=1000,HOARD0=1200,HOARD1=2000,CASTLE_HP=500,TRICKLE=0.5,MAX_TOWERS=40;
// a base trains one soldier at a time and fields a limited army, so nobody can flood the map
let TRAIN={piyade:2,atli:3.5,koc:12,balon:6,drone:2.5},POP={piyade:1,atli:1,koc:4,balon:2,drone:1},POP_CAP=40,FUZE_CD=6,DBR_FIX=100,VER='84';
// the lesson: an empty 1v1 map where nothing costs anything and nothing has to be waited for
const TUT=!!(A&&A.tutorial);
if(TUT){BUILD_T={denizalti:.5,gemi:.5};for(const k in TBUILD)TBUILD[k]=.2;RUNWAY_T=YARD_T=PLANE_T=.5;FUZE_CD=.5;TRAIN={piyade:.2,atli:.2,koc:.2,balon:.2,drone:.2}}
const UNITS={
  piyade:{ad:TL('Şövalye','Knight'),kisa:TL('Şövalye','Knight'),cost:10,odul:5,hp:90,sp:7,dmg:2,yol:'kara',gizli:true},     // retired: no swords in this war any more
  atli:{ad:TL('Akıncı','Raider'),kisa:TL('Akıncı','Raider'),cost:35,odul:12,hp:130,sp:15,dmg:3,yol:'su'},     // a fast armed hovercraft: over land and water, strikes with its machine gun and gets away
  koc:{ad:TL('Tank','Tank'),kisa:TL('Tank','Tank'),cost:220,odul:66,hp:950,sp:4.2,dmg:34,yol:'kara'},
  balon:{ad:TL('Bomba Balonu','Bomb Balloon'),kisa:TL('Balon','Balloon'),cost:40,odul:25,hp:160,sp:6,dmg:8,yol:'hava'},
  fuze:{ad:TL('Füze','Missile'),cost:100,odul:38,hp:70,sp:32,dmg:60,yol:'fuze'},
  denizalti:{ad:TL('Denizaltı','Submarine'),kisa:TL('Denizaltı','Sub'),cost:150,odul:30,hp:220,sp:11,dmg:0,yol:'deniz'},
  dalgic:{ad:TL('Balık Adam','Frogman'),cost:0,odul:2,hp:75,sp:8.5,dmg:4,yol:'su',gizli:true},
  isci:{ad:TL('İşçi','Worker'),cost:0,odul:0,hp:45,sp:10,dmg:0,yol:'kara',gizli:true},
  gemi:{ad:TL('Savaş Gemisi','Warship'),kisa:TL('Savaş Gemisi','Warship'),cost:250,odul:62,hp:750,sp:7,dmg:0,yol:'deniz'},
  ucak:{ad:TL('Bombardıman Uçağı','Bomber'),kisa:TL('Uçak','Bomber'),cost:300,odul:88,hp:950,sp:24,dmg:15,yol:'ucak'},
  drone:{ad:TL('Kamikaze Drone','Kamikaze Drone'),kisa:TL('Drone','Drone'),cost:25,odul:10,hp:28,sp:21,dmg:60,yol:'hava'}     // flies low and fast straight at what it is sent for, and blows up with it
};
const TOWERS={
  ok:{ad:TL('Nişancı Kulesi','Marksman Tower'),kisa:TL('Nişancı','Marksmen'),cost:40,menzil:24,dmg:15,hiz:1.6,hp:160,hava:true,yer:true},
  top:{ad:TL('Topçu Kulesi','Artillery Tower'),kisa:TL('Topçu','Artillery'),cost:90,menzil:38,dmg:38,hiz:.6,alan:4,hp:240,hava:false,yer:true,gemi:true},
  hava:{ad:TL('Uçaksavar','Flak Gun'),kisa:TL('Uçaksavar','Flak'),cost:70,menzil:36,dmg:24,hiz:1.2,hp:150,hava:true,fuze:true,ucak:true,yer:false},
  roket:{ad:TL('Roketatar','Rocket Battery'),kisa:TL('Roketatar','Rockets'),cost:120,menzil:72,dmg:240,hiz:.3,hp:150,hava:true,fuze:true,ucak:true,yer:false,gudumlu:true},
  duvar:{ad:TL('Duvar','Wall'),kisa:TL('Duvar','Wall'),cost:16,menzil:0,dmg:0,hiz:1,hava:false,yer:false,hp:250,duvar:true}
};
// the castle's own archers: enough to see off a handful of raiders, not an army
const TANK_R=23,TANK_CD=2.6;     // a tank shells from this far, once every few seconds
const KEEP={menzil:30,dmg:14,hiz:1.3},ARCH_COST=50,ARCH_HP=40,SEG_HP=120,AORD=[0,2,1,3];
// how hard each kind hits buildings: swords and hooves barely dent stone, a tank shell blows them apart
// how hard each kind hits other soldiers (times its damage)
const UV={piyade:5,atli:2.2,koc:1.6,dalgic:1.6,isci:0};
const BLD={piyade:3.5,atli:2,koc:3.2,dalgic:4,balon:40};
const UKEYS=Object.keys(UNITS),TKEYS=Object.keys(TOWERS),BUY=UKEYS.filter(k=>!UNITS[k].gizli&&!(KARA&&(k==='gemi'||k==='denizalti'))).sort((a,b)=>UNITS[a].cost-UNITS[b].cost),BRIDGE_COST=60;
const TEAM=['#e8a33a','#4fb6e8','#e866a8','#7fd65a'];
const BIOME=[
  {ad:TL('Çayır','Meadow'),a:'#58a83c',b:'#97c95a',amp:2,f:.032},
  {ad:TL('Çöl','Desert'),a:'#e8c47a',b:'#c9954e',amp:3.6,f:.02},
  {ad:TL('Kar','Snow'),a:'#f2f7fb',b:'#9fbdd6',amp:5,f:.046},
  {ad:TL('Volkan','Volcano'),a:'#463735',b:'#83503a',amp:4.2,f:.062}
];
// ---------- map ----------
const L=KARA?226:160,RIVER=23,RC=26,ISLE=8,CASTLE=KARA?128:100,WL=1.5;
if(KARA){UNITS.atli.ad=TL('Süvari','Cavalry');UNITS.koc.cost=150;UNITS.ucak.cost=240}   // WL: how far inland of the river line the water ends
const SX=[-1,1,-1,1],SZ=[-1,-1,1,1];
// 1v1: two base islands left and right, an empty island between them, and stone bridges over the two channels
const DUEL=!!(A&&A.duel),DCX=106,DMID=34,DIN=62;
// nothing grows on or right in front of a 1v1 bridge
const HB=!KARA;     // both maps have stone bridges now: four long ones in a 1v1, one short one from each land to the middle island in a 4-player match
function offBridge(x,z){if(DUEL)return DBR.some(b=>Math.abs(z-b.a.z)<8.5&&x>b.a.x-9&&x<b.b.x+9);if(!HB)return false;const ax=Math.abs(x),az=Math.abs(z),t=(ax+az)*.7071;return Math.abs(ax-az)*.7071<8.5&&t>13&&t<54}
const DBR=!DUEL?[0,1,2,3].map(s=>({a:{x:SX[s]*22*Math.SQRT1_2,z:SZ[s]*22*Math.SQRT1_2},b:{x:SX[s]*44.5*Math.SQRT1_2,z:SZ[s]*44.5*Math.SQRT1_2},main:s})):[{a:{x:-70,z:-30},b:{x:-26,z:-30},main:0},{a:{x:-70,z:56},b:{x:-26,z:56}},{a:{x:26,z:30},b:{x:70,z:30},main:1},{a:{x:26,z:-56},b:{x:70,z:-56}}];
const seatAt=(x,z)=>DUEL?(x>0?1:0):(x>0?1:0)+(z>0?2:0);
const biomeAt=(x,z)=>KARA?0:DUEL?(Math.abs(x)<DIN-6?0:x>0?1:2):midIsle(x,z)?0:seatAt(x,z);     // 1v1: a snowy base against a desert base, green island between
const castlePos=s=>DUEL?{x:SX[s]*DCX,z:0}:{x:SX[s]*CASTLE,z:SZ[s]*CASTLE};
const ROADS=[   // every square has its own road, in |x|,|z| coordinates
  [[100,100],[100,58],[60,58],[60,36],[35,35],[13,13],[8,8],[0,0]],
  [[100,100],[58,100],[58,64],[36,62],[35,35],[13,13],[8,8],[0,0]],
  [[100,100],[75,52],[42,74],[35,35],[13,13],[8,8],[0,0]],
  [[100,100],[68,92],[88,54],[44,44],[35,35],[13,13],[8,8],[0,0]]
];
function duelRoad(s){
  const k=[[-106,0],[-98,-14],[-86,-26],[-74,-30],[-62,-30],[-48,-30],[-34,-30],[-22,-29],[-12,-20],[-5,-8],[0,0]].map(([x,z])=>new THREE.Vector3(s?-x:x,0,s?-z:z));
  return new THREE.CatmullRomCurve3(k,false,'catmullrom',.2).getSpacedPoints(110).map(v=>({x:v.x,z:v.z}));
}
function roadOf(s){if(DUEL)return duelRoad(s);
  const r=ROADS[s],RK=CASTLE/100,head=r.slice(0,-3).map(p=>new THREE.Vector3(SX[s]*p[0]*RK,0,SZ[s]*p[1]*RK));
  const c=new THREE.CatmullRomCurve3(head,false,'catmullrom',.4).getSpacedPoints(90).map(v=>({x:v.x,z:v.z}));
  for(const p of r.slice(-3))c.push({x:SX[s]*p[0],z:SZ[s]*p[1]});
  return c;
}
const ROAD=(DUEL?[0,1]:[0,1,2,3]).map(roadOf);
const G=1,GN=(L*2/G|0)+1,roadD=new Float32Array(GN*GN).fill(99);
for(const r of ROAD)for(let i=0;i<r.length-1;i++)for(let k=0;k<4;k++){
  const x=lerp(r[i].x,r[i+1].x,k/4),z=lerp(r[i].z,r[i+1].z,k/4),gx=(x+L)/G|0,gz=(z+L)/G|0;
  for(let dz=-14;dz<=14;dz++)for(let dx=-14;dx<=14;dx++){
    const X=gx+dx,Z=gz+dz;if(X<0||Z<0||X>=GN||Z>=GN)continue;
    const d=Math.hypot(X*G-L-x,Z*G-L-z),n=X+Z*GN;if(d<roadD[n])roadD[n]=d}}
const roadDist=(x,z)=>roadD[clamp(Math.round((x+L)/G),0,GN-1)+clamp(Math.round((z+L)/G),0,GN-1)*GN];
function vnoise(seed){
  const a=new Float32Array(65536);let s=seed*9301+49297;for(let i=0;i<65536;i++){s=(s*9301+49297)%233280;a[i]=s/233280}
  const at=(x,y)=>a[((x&255)+((y&255)<<8))];
  return(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),u=x-xi,v=y-yi,U=u*u*(3-2*u),V=v*v*(3-2*v);
    return lerp(lerp(at(xi,yi),at(xi+1,yi),U),lerp(at(xi,yi+1),at(xi+1,yi+1),U),V)}
}
const HILL=vnoise(55),RIDGE=vnoise(77),NOISE=[0,1,2,3].map(i=>vnoise(i*7+3)),fbm=(n,x,y)=>n(x,y)*.6+n(x*2.1+9,y*2.1+4)*.28+n(x*4.3+1,y*4.3+7)*.12;
const onIsle=(x,z)=>false;
// the middle of the map is an island of its own: solid ground, four stone bridges out to the bases, nothing there can be knocked down
const midIsle=(x,z)=>!DUEL&&!KARA&&Math.hypot(x,z)<RC+6;
const BR_A0=RC-2.5,BR_A1=37;
// the river cross opens into an uneven sea that wraps round the whole map
const VIEW=KARA?L+18:240,SEA=345,COAST_N=vnoise(41),BOX=(x,z)=>{const a=Math.abs(x),b=Math.abs(z),m=Math.max(a,b,1),p=a/m,q=b/m;return m*Math.pow(p**6+q**6,1/6)};
const wob=(x,z,k)=>fbm(COAST_N,(x+500)*k,(z+500)*k)*2-1;
const coastD=(x,z)=>Math.min(160,Math.max(132,146+wob(Math.abs(x),Math.abs(z),.017)*30))-BOX(x,z);     // mirrored into every quarter: each base gets the same coast to defend     // >0 on the map's land
const outerD=KARA?(x,z)=>BOX(x,z)-(L+4+wob(x+90,z+70,.011)*7):(x,z)=>{let d=BOX(x,z)-(236+wob(x+90,z+70,.011)*30+Math.max(0,wob(x-310,z+190,.0075))*74);     // >0 on the far shore: bays and headlands, not a box
  // two straits cut through the far country, north-west and south-east, and open out into the ocean beyond: the current comes in by one and goes out by the other
  const p=(x+z)*.7071,a=Math.abs(p);if(a>150){const q=(x-z)*.7071+Math.sin(a*.0145+(p>0?1.2:0))*17,w=27+wob(x+40,z-60,.02)*7+Math.max(0,a-400)*.62+smooth(330,250,a)*22,e=Math.abs(q)-w;if(e<d){const k=clamp(.5+.5*(d-e)/14,0,1);d=lerp(d,e,k)-14*k*(1-k)}}return d};
const duelBend=t=>{let k=1;for(const b of[-30,56])k=Math.min(k,clamp((Math.abs(t-b)-7)/16,0,1));return k*(Math.sin(t*.055+1)*3.6+Math.sin(t*.13+.4)*1.5)};
function duelIsles(x,z){
  const w=wob(Math.abs(x),x<0?z:-z,.02)*9,ax=Math.abs(x),side=x<0?-1:1;      // the two halves turn into each other: same coast for both bases
  const t=x<0?z:-z,cw=duelBend(t);     // the channels wind like rivers, straightening only where the stone bridges cross
  const base=Math.min(ax-DIN-cw,(150+w)-ax,(100+w)-Math.abs(z));
  const mid=Math.min(DMID+cw-ax,(72+w*.7)-Math.abs(z));
  return Math.max(base,mid);
}
// the river cross winds a little and changes width, like a real river; it runs straight only where it meets the central plaza
const rvK=t=>{const a=Math.abs(t);return a<30?0:a>58?1:(a-30)/28},rvW=t=>{const k=rvK(t);return k*(Math.sin(t*.047)*4.6+Math.sin(t*.13)*1.5)},rvH=t=>RIVER*(1+rvK(t)*.13*Math.cos(t*.083));     // odd bend, even width: turned a quarter round, every base sees the same river
// the ring of water round the middle island, and the firm level landing at both ends of each bridge over it
const landK=(x,z,sh)=>{if(DUEL||KARA)return 0;const ax=Math.abs(x),az=Math.abs(z),t=(ax+az)*.7071,q=Math.abs(ax-az)*.7071;return q<10&&t<54&&t>15?smooth(10,6.4,q)*smooth(15,18,t)*smooth(54,49,t)*smooth(WL,WL+1.3,sh):0},
  centreD=(x,z)=>RC+wob(x,z,.06)*1.6-Math.hypot(x,z);     // a firm landing where each plaza bridge meets its island
const shoreOf=KARA?(x,z)=>40:DUEL?(x,z)=>Math.max(duelIsles(x,z),outerD(x,z)):(x,z)=>Math.max(Math.min(Math.abs(x-rvW(z))-rvH(z),Math.abs(z-rvW(-x))-rvH(x),coastD(x,z),Math.hypot(x,z)-41+wob(x+60,z-30,.05)*1.3),centreD(x,z),outerD(x,z));     // the river cross stops at the open sea: the far shore runs unbroken
// craters are kept in a grid so units and buildings feel them
const CRD=new Float32Array(GN*GN);let anyCrater=false;
function sunk(x,z){
  if(!anyCrater)return 0;
  const X=clamp(x+L,0,GN-1.001),Z=clamp(z+L,0,GN-1.001),i=X|0,j=Z|0,u=X-i,v=Z-j,k=i+j*GN;
  return lerp(lerp(CRD[k],CRD[k+1],u),lerp(CRD[k+GN],CRD[k+GN+1],u),v);
}
const heightAt=(x,z)=>baseHeight(x,z)-sunk(x,z);
let RWF=null;
// how much of each base's land a spot is: the four lands run into each other along wandering, ragged borders
function kW(s,x,z){const qx=x+(fbm(NOISE[0],x*.011+3,z*.011+8)-.5)*110,qz=z+(fbm(NOISE[1],x*.011+13,z*.011+2)-.5)*110,wx=SX[s]>0?smooth(-34,34,qx):1-smooth(-34,34,qx),wz=SZ[s]>0?smooth(-34,34,qz):1-smooth(-34,34,qz);return wx*wz}
// the land war's ground, inside the battlefield and out to the mountains alike: broad hills and open valleys, a few ridges, each castle on its own knoll
function karaW(x,z){const n=fbm(HILL,x*.0062+7,z*.0062+3),n2=fbm(HILL,x*.021+3,z*.021+9),n3=fbm(RIDGE,x*.011+1,z*.011+5);
  let h=6+(n-.47)*26+(n2-.5)*5+Math.max(0,n3-.55)*20;
  let f=0;for(let s=0;s<4;s++){const c=castlePos(s);f=Math.max(f,smooth(50,24,Math.hypot(x-c.x,z-c.z)))}h=lerp(h,9,f);
  const d=BOX(x,z)-(L+40);if(d>0){h+=Math.max(0,fbm(HILL,x*.006+7,z*.006+3)*34+fbm(HILL,x*.028+3,z*.028+9)*6-12)*smooth(6,90,d)+ridged(x*.0042+3.1,z*.0042+7.7)*260*smooth(130,430,d)+46*smooth(150,520,d)}
  return Math.max(h,1)}
function karaH_old(x,z){let h=0,ws=0;for(let s=0;s<4;s++){const w=kW(s,x,z);if(w<1e-3)continue;const b=BIOME[s],n=fbm(NOISE[s],(x+200)*b.f,(z+200)*b.f);h+=w*((s===1?Math.abs(Math.sin((x+z)*.05+n*4))*1.6:0)+b.amp*n);ws+=w}
  h=h/(ws||1)+(fbm(NOISE[2],x*.009+5,z*.009+9)-.45)*7;const c=castlePos(seatAt(x,z));h*=smooth(4,16,roadDist(x,z))*smooth(10,28,Math.hypot(x-c.x,z-c.z));
  let y=Math.max(.7,1+h);y=lerp(y,1.04,smooth(9,3.6,roadDist(x,z)));y=lerp(y,landH(x,z),smooth(L-26,L+8,BOX(x,z)));
  if(RWF)for(const r of RWF){const dx=x-r.c.x,dz=z-r.c.z;if(dx*dx+dz*dz>1600)continue;const a=Math.abs(dx*r.ux+dz*r.uz),b=Math.abs(-dx*r.uz+dz*r.ux),w=smooth(r.len/2+9,r.len/2+2,a)*smooth(11,6.5,b);if(w>0)y=lerp(y,r.h,w)}
  return y}
function baseHeight(x,z){
  if(KARA){let y=karaW(x,z);if(RWF)for(const r of RWF){const dx=x-r.c.x,dz=z-r.c.z;if(dx*dx+dz*dz>1600)continue;const a=Math.abs(dx*r.ux+dz*r.uz),b=Math.abs(-dx*r.uz+dz*r.ux),w=smooth(r.len/2+9,r.len/2+2,a)*smooth(11,6.5,b);if(w>0)y=lerp(y,r.h,w)}return y}
  if(onIsle(x,z))return -3;
  const sh=shoreOf(x,z);if(sh<WL)return -2.8*smooth(WL,WL-8,sh)-1.6*smooth(WL-6,WL-22,sh);    // the bed shelves down gently
  const s=biomeAt(x,z),b=BIOME[s],n=fbm(NOISE[s],(x+200)*b.f,(z+200)*b.f);
  let h=(s===1?Math.abs(Math.sin((x+z)*.05+n*4))*1.6:0)+b.amp*n;
  const c=castlePos(s);h*=smooth(4,16,roadDist(x,z))*smooth(8,24,Math.hypot(x-c.x,z-c.z));if(midIsle(x,z))h*=.3;
  let y=lerp(.5*smooth(WL,WL+5,sh),1+h,smooth(WL+3,WL+14,sh));          // beach, then a long rise to the land
  y=lerp(y,1.04,smooth(9,3.6,roadDist(x,z))*smooth(WL,WL+3,sh));         // the roads run out on a ramp to meet the bridges
  {const nk=landK(x,z,sh);if(nk>0)y=lerp(y,1.06,nk)}
  if(RWF)for(const r of RWF){const dx=x-r.c.x,dz=z-r.c.z;if(dx*dx+dz*dz>2700)continue;const a0=(dx*r.ux+dz*r.uz)*r.sg,a=Math.abs(a0),hb=a0<0?r.hs:0,b=Math.abs(-dx*r.uz+dz*r.ux),wd=a0<0&&a>r.len/2-16?3:0,w=smooth(r.len/2+(DUEL?13:9)+hb,r.len/2+2+hb,a)*smooth((DUEL?16:11)+wd,6.5+wd,b);if(w>0)y=lerp(y,r.h,w)}     // the runway strip is graded dead level
  return y;
}
const bridges=[];
// a unit on a bridge keeps between its parapets: its own half-width inside the deck edge, so nothing pokes through the stone
const BRHW={koc:2.25,atli:1.95,isci:.6,dalgic:.6,piyade:.6};
function brClamp(u){for(const list of HB?[DBR,bridges]:[bridges])for(const b of list){if(b.down)continue;const dx=b.b.x-b.a.x,dz=b.b.z-b.a.z,L2=dx*dx+dz*dz,t=((u.x-b.a.x)*dx+(u.z-b.a.z)*dz)/L2;if(t<.01||t>.99)continue;const L=Math.sqrt(L2),nx=-dz/L,nz=dx/L,o=(u.x-b.a.x)*nx+(u.z-b.a.z)*nz;if(Math.abs(o)>BRW+1)continue;
  const lim=BRW-(BRHW[u.type]??.7);if(Math.abs(o)>lim){const c=clamp(Math.sign(o)*lim-o,-.35,.35);u.x+=nx*c;u.z+=nz*c}return}}
const segD=(x,z,b)=>{const dx=b.b.x-b.a.x,dz=b.b.z-b.a.z,t=clamp(((x-b.a.x)*dx+(z-b.a.z)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-b.a.x-dx*t,z-b.a.z-dz*t)};
const onBridge=(x,z)=>bridges.some(b=>segD(x,z,b)<3.6);
const onDeck=(x,z)=>{if(KARA)return onBridge(x,z);if(DUEL)return onDeckFixed(x,z)||onBridge(x,z);return onBridge(x,z)};
// the 1v1 stone bridges rise in a gentle hump over the water: how high the paving is at a spot
// each end of a bridge lies at the height of the ground it meets, so nobody has to climb a wall to get off it; the higher its ends, the flatter its hump
const deckAt=(b,t)=>{t=clamp(t,0,1);const a=b.ea??1.08,c=b.eb??1.08,q=Math.sin(Math.PI*t);return a+(c-a)*t+(b.wood?0:(DUEL?Math.max(.9,2.1-(Math.max(a,c)-1.08)*.8):1.05)*q*q)};
const dkH=(x,z)=>{if(DUEL)for(const b of DBR)if(!b.down&&Math.abs(z-b.a.z)<BRW+.5&&x>b.a.x-1.5&&x<b.b.x+1.5)return deckAt(b,(x-b.a.x)/(b.b.x-b.a.x));
  if(HB&&!DUEL){const r=Math.hypot(x,z);if(r<48&&r>18){const b=DBR[(x>0?1:0)+(z>0?2:0)];if(!b.down&&Math.abs(Math.abs(x)-Math.abs(z))*.7071<BRW+.5)return deckAt(b,((Math.abs(x)+Math.abs(z))*.7071-22)/22.5)}}return 1.08};
// the shipyard's floor (pier, quay, the staging beside the slipway) carries whoever walks on it; a ramp leads up from the grass
let YARDS=null;
function yardY(x,z){if(!YARDS)return null;for(const Y of YARDS){if(!Y||!(Y.D.ysState>0))continue;const dx=x-Y.x,dz=z-Y.z;if(dx*dx+dz*dz>420)continue;const lx=dx*Y.ca-dz*Y.sa,lz=dx*Y.sa+dz*Y.ca,top=Y.S.dk.position.y+1.37*Y.S.dk.scale.y;
    if(lx>-4.8&&lx<3.55&&lz>-4.05&&lz<16||lx>3.4&&lx<12.6&&lz>-7.6&&lz<1.6)return top;const g=Y.y+.6;if(lx>-3.5&&lx<3.5&&lz>-6.4&&lz<=-4.05)return lerp(g,top,(lz+6.4)/2.35);if(lx>=3.4&&lx<12.6&&lz>-9.9&&lz<=-7.6)return lerp(g,top,(lz+9.9)/2.3)}return null}
const unitY=(u,x,z)=>{const y=unitY0(u,x,z);if(!YARDS||u.yol==='ucak'||u.yol==='hava'||u.yol==='fuze'||u.yol==='deniz')return y;const q=yardY(x,z);return q!=null&&q>y?q:y};
const unitY0=(u,x,z)=>u.yol==='ucak'?28:u.yol==='hava'?20:u.yol==='fuze'?34:u.yol==='deniz'?-.45:u.yol==='su'?(onBridge(x,z)||onDeck(x,z)?Math.max(dkH(x,z),heightAt(x,z)):nearDeck(x,z)&&heightAt(x,z)<1.08?1.08:Math.max(heightAt(x,z),-.75)):onDeck(x,z)?Math.max(dkH(x,z),heightAt(x,z)):deckY(x,z);     // a swimming horse climbs onto a bridge rather than through it
// the drawn height of a horse, man or ram: it rides up steps and over lips with a little jump, and drops back under gravity, so edges and craters are hopped instead of clipped
const SINK_T={koc:3.6,atli:2.8};
function sinkY(u){const t=Math.max(0,u.sink),f=Math.min(t,.42);let y=1.1-4.9*f*f;if(t>.42)y-=(t-.42)*(u.type==='koc'?1.5:1.1);return y}
function sinkTilt(u){const t=Math.max(0,u.sink);return(u.type==='koc'?.95:.6)*smooth(0,1.4,t)*(u.id%2?1:-.8)}
function hopY(u,x,z,dt){const ty=unitY(UNITS[u.type],x,z);if(u.jy==null||Math.abs(u.jy-ty)>6){u.jy=ty;u.jv=0;return ty}
  const kick=u.type==='atli'?7.5:u.type==='koc'?3:5.5;if(ty>u.jy+.12&&u.jv<=0)u.jv=Math.min(kick,Math.sqrt(2*22*(ty-u.jy+.35)));
  u.jv-=22*dt;u.jy+=u.jv*dt;if(u.jy<ty){u.jy=ty;u.jv=0}return u.jy}
const deckY=(x,z)=>{const h=heightAt(x,z);return h<1.08&&nearDeck(x,z)?1.08:Math.max(h,KARA?-30:.2)};
const flies=U=>U.yol==='hava'||U.yol==='fuze'||U.yol==='ucak';
const fighter=t=>!flies(UNITS[t])&&UNITS[t].yol!=='deniz';
// walking routes: land, the fixed bridges, and any bridge players have built
const NC=4,NN=(L*2/NC|0)+1;let navLand=null;
function navMask(){
  if(!navLand){navLand=new Uint8Array(NN*NN);for(let j=0;j<NN;j++)for(let i=0;i<NN;i++){const x=i*NC-L,z=j*NC-L;navLand[i+j*NN]=((shoreOf(x,z)>WL+.5||onDeckFixed(x,z))&&Math.hypot(x,z)>=4.5)?1:0}}
    for(const s of DUEL?[0,1]:[0,1,2,3]){const c=castlePos(s),a=CANG[s],ca=Math.cos(a),sa=Math.sin(a),E=CH+.6;for(let j=0;j<NN;j++)for(let i=0;i<NN;i++){const dx=i*NC-L-c.x,dz=j*NC-L-c.z;if(Math.abs(dx)>14||Math.abs(dz)>14)continue;if(Math.abs(dx*ca+dz*sa)<E&&Math.abs(-dx*sa+dz*ca)<E)navLand[i+j*NN]=0}}     // castles are solid: walking routes go round them
  const m=navLand.slice();
  for(const D of P){if(!D||!D.on)continue;for(const t of D.towers){if(t.type==='duvar')continue;const X=Math.round((t.x+L)/NC),Z=Math.round((t.z+L)/NC);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const x=X+i,z=Z+j;if(x<0||z<0||x>=NN||z>=NN)continue;if(Math.hypot(x*NC-L-t.x,z*NC-L-t.z)<3.4)m[x+z*NN]=0}}}     // towers stand in the way: routes go round them
  for(const b of bridges)for(let k=0;k<=40;k++){const x=lerp(b.a.x,b.b.x,k/40),z=lerp(b.a.z,b.b.z,k/40);m[Math.round((x+L)/NC)+Math.round((z+L)/NC)*NN]=1}
  return m;
}
const nearDeck=(x,z)=>KARA?bridges.some(b=>segD(x,z,b)<5.2):(HB?DBR.some(b=>!b.down&&segD(x,z,b)<5.4):false)||bridges.some(b=>segD(x,z,b)<5.2);
const BRW=4.6;
const onDeckFixed=(x,z)=>{if(KARA)return false;return DBR.some(b=>!b.down&&segD(x,z,b)<BRW)};
const navIdx=(m,p)=>{const a=clamp(Math.round((p.x+L)/NC),0,NN-1),b=clamp(Math.round((p.z+L)/NC),0,NN-1);for(let r=0;r<8;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const n=clamp(a+i,0,NN-1)+clamp(b+j,0,NN-1)*NN;if(m[n])return n}return -1};
function clearLine(m,a,b){const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/2);for(let k=0;k<=n;k++){const x=lerp(a.x,b.x,k/n),z=lerp(a.z,b.z,k/n);if(!m[clamp(Math.round((x+L)/NC),0,NN-1)+clamp(Math.round((z+L)/NC),0,NN-1)*NN])return false}return true}
function nav(a,b,m=navMask()){
  if(clearLine(m,a,b))return[a,b];
  const s=navIdx(m,a),e=navIdx(m,b);if(s<0||e<0)return null;
  const prev=new Int32Array(NN*NN).fill(-1),q=[s];prev[s]=s;
  for(let h=0;h<q.length&&prev[e]<0;h++){const c=q[h],x=c%NN,z=c/NN|0;
    for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const X=x+dx,Z=z+dz;if(X<0||Z<0||X>=NN||Z>=NN)continue;const n=X+Z*NN;if(m[n]&&prev[n]<0){prev[n]=c;q.push(n)}}}
  if(prev[e]<0)return null;
  const cells=[];for(let c=e;;c=prev[c]){cells.unshift({x:(c%NN)*NC-L,z:(c/NN|0)*NC-L});if(c===s)break}
  const out=[a];let i=0;const all=[a,...cells,b];                       // pull the string tight
  while(i<all.length-1){let j=all.length-1;while(j>i+1&&!clearLine(m,all[i],all[j]))j--;out.push(all[j]);i=j}
  return out;
}
function navRoute(pts){const m=navMask(),out=[pts[0]];for(let i=1;i<pts.length;i++){const l=nav(out[out.length-1],pts[i],m);if(!l)continue;out.push(...l.slice(1))}return out}
// a walking route that crosses water where no bridge stands (a bridge fell since it was drawn) is walked round by land, or as far as land goes
function landSafe(pts){const m=navMask();let ok=true;for(let i=1;i<pts.length&&ok;i++)if(!clearLine(m,pts[i-1],pts[i])){const a=pts[i-1],b=pts[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2);for(let k=0;k<=n;k++){const x=lerp(a.x,b.x,k/n),z=lerp(a.z,b.z,k/n);if(shoreOf(x,z)<WL&&!onDeckFixed(x,z)&&!bridges.some(o=>segD(x,z,o)<3.6)){ok=false;break}}}
  if(ok)return pts;const r=navRoute(pts);return r.length>=2?r:[pts[0],{x:pts[0].x+.01,z:pts[0].z}]}
// sailing routes: open water only (not the inner rivers), on a grid that reaches out to the far shore
const SC=5,SN=(VIEW*2/SC|0)+1;let seaM=null;
let seaMS=null;
// the rivers between the islands are no place for ships: the cross of channels is closed to the fleet right out to the open sea
const inChannel=(x,z)=>!DUEL&&BOX(x,z)<172&&(Math.abs(x-rvW(z))<RIVER+9||Math.abs(z-rvW(-x))<RIVER+9);
function seaMaskSub(){if(!seaMS){seaMS=new Uint8Array(SN*SN);for(let j=0;j<SN;j++)for(let i=0;i<SN;i++){const x=i*SC-VIEW,z=j*SC-VIEW;seaMS[i+j*SN]=!inChannel(x,z)&&shoreOf(x,z)<-2.2&&(DUEL?!DBR.some(b=>segD(x,z,b)<7):BOX(x,z)>112||shoreOf(x,z)<-2.2&&BOX(x,z)>100)?1:0}}return seaMS}     // a submarine is small: it can slip into shallower water, right up to the shore the player picked
function seaMask(){if(!seaM){seaM=new Uint8Array(SN*SN);for(let j=0;j<SN;j++)for(let i=0;i<SN;i++){const x=i*SC-VIEW,z=j*SC-VIEW;seaM[i+j*SN]=!inChannel(x,z)&&shoreOf(x,z)<-5&&(DUEL?!DBR.some(b=>segD(x,z,b)<9):BOX(x,z)>118)?1:0}}return seaM}
const sIdx=(x,z)=>clamp(Math.round((x+VIEW)/SC),0,SN-1)+clamp(Math.round((z+VIEW)/SC),0,SN-1)*SN,sPt=c=>({x:(c%SN)*SC-VIEW,z:(c/SN|0)*SC-VIEW});
function seaClear(m,a,b){const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(d/2.5));for(let k=0;k<=n;k++)if(!m[sIdx(lerp(a.x,b.x,k/n),lerp(a.z,b.z,k/n))])return false;return true}
function seaNear(m,p){const a=clamp(Math.round((p.x+VIEW)/SC),0,SN-1),b=clamp(Math.round((p.z+VIEW)/SC),0,SN-1);
  for(let r=0;r<20;r++){let best=-1,bd=1e9;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const X=a+i,Z=b+j;if(X<0||Z<0||X>=SN||Z>=SN)continue;const n=X+Z*SN;if(m[n]){const q=sPt(n),d=Math.hypot(q.x-p.x,q.z-p.z);if(d<bd){bd=d;best=n}}}if(best>=0)return best}return -1}
function seaNav(a,b,m=seaMask()){
  const aw=!!m[sIdx(a.x,a.z)],bw=!!m[sIdx(b.x,b.z)];if(aw&&bw&&seaClear(m,a,b))return[a,b];
  const s=seaNear(m,a),e=seaNear(m,b);if(s<0||e<0)return null;
  const prev=new Int32Array(SN*SN).fill(-1),q=[s];prev[s]=s;
  for(let h=0;h<q.length&&prev[e]<0;h++){const c=q[h],x=c%SN,z=c/SN|0;
    for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const X=x+dx,Z=z+dz;if(X<0||Z<0||X>=SN||Z>=SN)continue;const n=X+Z*SN;if(m[n]&&prev[n]<0){prev[n]=c;q.push(n)}}}
  let E=e,end=bw;if(prev[e]<0){end=false;let bd=1e9;for(const c of q){const p=sPt(c),d=Math.hypot(p.x-b.x,p.z-b.z);if(d<bd){bd=d;E=c}}}   // cut off: get as close as the water allows
  const cells=[];for(let c=E;;c=prev[c]){cells.unshift(sPt(c));if(c===s)break}
  const all=[aw?a:cells[0],...cells,...(end?[b]:[])],out=[all[0]];let i=0;
  while(i<all.length-1){let j=all.length-1;while(j>i+1&&!seaClear(m,all[i],all[j]))j--;out.push(all[j]);i=j}
  if(!aw)out.unshift(a);return out;
}
function seaRoute(pts,sub){const m=seaMask(),out=[pts[0]];for(let i=1;i<pts.length;i++){const l=seaNav(out[out.length-1],pts[i],m);if(l)out.push(...l.slice(1))}
  if(sub&&pts.length>1){const b=pts[pts.length-1],l=seaNav(out[out.length-1],b,seaMaskSub());if(l&&l.length>1)out.push(...l.slice(1))}     // a submarine crosses in deep water, then creeps into the shallows right where the line ends
  return out}
const lenOf=p=>{let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i].x-p[i-1].x,p[i].z-p[i-1].z);return l};
// the submarine lies off a base's far corner and lands its divers behind it
const rear=s=>DUEL?{x:SX[s]*196,z:0}:{x:SX[s]*168,z:SZ[s]*168};
const lane=(a,b)=>DUEL&&a.x!==b.x?[{x:a.x,z:-150},{x:b.x,z:-150}]:[];
function seaPath(from,to){
  const a=rear(from),b=rear(to),pts=[a];if(DUEL)pts.push(...lane(a,b));else if(SX[from]!==SX[to]&&SZ[from]!==SZ[to])pts.push({x:b.x,z:a.z});pts.push(b);
  const c=castlePos(to);let t=0;while(t<1&&shoreOf(lerp(b.x,c.x,t),lerp(b.z,c.z,t))<-10)t+=.02;pts.unshift(LAUNCH[from].park);pts.push({x:lerp(b.x,c.x,t),z:lerp(b.z,c.z,t)});return[LAUNCH[from].st,LAUNCH[from].mid,...roundPath(pts,48)];
}

// a smooth bend at every corner, so nothing snaps round at a sharp angle
function roundPath(pts,Rr=30){
  const out=[pts[0]];
  for(let i=1;i<pts.length-1;i++){const a=pts[i-1],c=pts[i],b=pts[i+1],la=Math.hypot(c.x-a.x,c.z-a.z)||1,lb=Math.hypot(b.x-c.x,b.z-c.z)||1,r=Math.min(Rr,la*.45,lb*.45);
    if(r<.5){out.push(c);continue}
    const p={x:c.x+(a.x-c.x)/la*r,z:c.z+(a.z-c.z)/la*r},q={x:c.x+(b.x-c.x)/lb*r,z:c.z+(b.z-c.z)/lb*r};
    for(let k=0;k<=8;k++){const t=k/8,u=1-t;out.push({x:u*u*p.x+2*u*t*c.x+t*t*q.x,z:u*u*p.z+2*u*t*c.z+t*t*q.z})}}
  out.push(pts[pts.length-1]);return out;
}
// soldiers cross the plaza round the fountain, never through it
function plazaArc(from,to,id,r=7.5){
  const a0=Math.atan2(SZ[from],SX[from]),a1=Math.atan2(SZ[to],SX[to]);let d=a1-a0;
  while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;if(Math.abs(Math.abs(d)-Math.PI)<.01)d=(id%2?1:-1)*Math.PI;
  const out=[];for(let k=0;k<=10;k++){const a=a0+d*k/10;out.push({x:Math.cos(a)*r,z:Math.sin(a)*r})}return out;
}
const PLAZA_COST=120;
function buildYard(D){if(KARA||D.ysState||D.money<YARD_COST)return false;D.ysWreck=0;D.money-=YARD_COST;D.ysState=1;D.ysT=YARD_T;markBuilt(D);return true}
// warships on the water (or being built) that belong to a base, wherever they are simulated
function fleet(seat,ty='gemi'){let n=0;const O=P[seat];if(O&&O.yard&&O.yard.type===ty)n++;if(O&&O.yardV&&O.yardV.type===ty)n++;
  for(const D of P){if(!D.on)continue;for(const u of D.units)if(u.type===ty&&u.from===seat&&u.fall==null&&!u.done)n++;if(!local(D))for(const o of D.remote.values())if(o.type===ty&&o.from===seat&&!(o.fl&2))n++}return n}
const achOf=D=>D.ach||(D.ach=[0,0,0,0]),csOf=D=>D.cs||(D.cs=new Array(9).fill(0)),nArch=D=>achOf(D).filter(h=>h>0).length;
const archSpot=D=>{const A=achOf(D),C=csOf(D);for(const k of AORD)if(A[k]<=0&&C[k]<.45)return k;return -1};      // a corner that is standing and has nobody on it
const castleNeedsFix=D=>!D.dead&&(D.hp<CASTLE_HP-1||csOf(D).some(v=>v>.01)),castleState=D=>1-Math.max(...csOf(D).slice(0,8),1-D.hp/CASTLE_HP),
  fixCost=D=>Math.max(10,Math.ceil(csOf(D).slice(0,8).reduce((a,v)=>a+v,0)*25+(CASTLE_HP-D.hp)*.25));
function repairCastle(D){if(D.cfix||D.dead||!castleNeedsFix(D)||D.money<fixCost(D))return false;D.money-=fixCost(D);D.cfix=true;markBuilt(D);hire(D);return true}
function buyArcher(D){const k=archSpot(D);if(k<0||D.money<ARCH_COST)return false;D.money-=ARCH_COST;achOf(D)[k]=ARCH_HP;ARCHD=true;markBuilt(D);return true}
// an archer on a corner tower is exposed: blasts near him hurt him by how close they are
function hurtArchers(D,x,z,r,dmg){const A=CARCH[D.seat];if(!A)return;const H=achOf(D);for(let k=0;k<4;k++){if(H[k]<=0)continue;const q=A[k],d=Math.hypot(q.x-x,q.z-z);if(d>=r)continue;H[k]-=dmg*(1-d/r);if(H[k]<=0)archerDies(D,k)}}
function archerDies(D,k){const q=CARCH[D.seat][k];achOf(D)[k]=0;ARCHD=true;markBuilt(D);burst(q.x,q.y+1,q.z,10,['#7a5a3a','#3b2d24','#c9a26a'],7,1,.3);puff(q.x,q.y+1,q.z,1.6,1.8,.7,.6,.6);if(D===ME)tip(TL('Kale nişancılarından biri düştü','One of the castle marksmen fell'))}
// the castle takes a hit where it was struck: that part crumbles a little. The keep goes down with the castle's health
function castleHit(D,x,z,d){const C=csOf(D),S=SEGC[D.seat];if(!S)return;let bi=8;
  if(x!=null){let bd=1e9;for(let i=0;i<8;i++){const e=Math.hypot(S[i].x-x,S[i].z-z);if(e<bd){bd=e;bi=i}}if(bd>16)bi=8}
  D.csT=now();if(bi<8){C[bi]=Math.min(1,C[bi]+d/SEG_HP);if(bi<4&&C[bi]>=.45&&achOf(D)[bi]>0)archerDies(D,bi)}
  C[8]=Math.max(C[8],clamp((1-D.hp/CASTLE_HP-.35)*1.4,0,1));D.csd=true;if(C[8]>.5&&D.msState)wreckLauncher(D)}
function hurtLauncher(D,x,z,dmg){if(D.msState!==2)return;const c=castlePos(D.seat);if(Math.hypot(x-c.x,z-c.z)>6)return;D.msHp=(D.msHp==null?MS_HP:D.msHp)-dmg;if(D.msHp<=0)wreckLauncher(D);else markBuilt(D)}
function wreckLauncher(D){const c=castlePos(D.seat),y=heightAt(c.x,c.z)+KH+2;D.msState=0;D.msHp=MS_HP;markBuilt(D);boom(c.x,y,c.z,6,'#ff7a2a');boom(c.x,y+2,c.z,3.5,'#ffe08a');burst(c.x,y,c.z,20,['#d8dde2','#59626c','#ff9a30'],12,1.4,.35);fxAt(D,c.x,c.z,'fuze');if(D===ME)tip(TL('Füze sistemin vuruldu! Yeniden kurmalısın.','Your missile system was destroyed! Build it again.'))}
function buildMissileSys(D){if(D.msState||D.money<MS_COST)return false;D.money-=MS_COST;D.msState=1;D.msHp=MS_HP;D.msT=MS_T;markBuilt(D);hire(D);return true}
// trees and rocks beside the runway are cleared away, so a wing never sweeps through them
function clearRunway(s){const r=RWY[s];if(!r)return;for(const p of PROPS){if(!p.alive)continue;const dx=p.x-r.c.x,dz=p.z-r.c.z,a=dx*r.ux+dz*r.uz,b=-dx*r.uz+dz*r.ux;const sg=(r.b.x-r.a.x)*r.ux+(r.b.z-r.a.z)*r.uz>0?1:-1,al=a*sg;if(al>-r.len/2-16-(r.hs||0)&&al<r.len/2+36&&Math.abs(b)<(p.k.startsWith('rock')?10:14)&&(Math.abs(al)<r.len/2+16||!p.k.startsWith('rock')))breakProp(p,r.c.x,r.c.z)}OBST=null}     // the strip itself, and the trees in the way of a plane going up or coming down
function buildRunway(D){if(!RWY[D.seat]||D.rwState||D.money<RUNWAY_COST)return false;D.money-=RUNWAY_COST;D.rwState=1;D.rwT=RUNWAY_T;markBuilt(D);return true}
// spoils of war: gold comes only from what you take off the enemy — soldiers cut down, towers knocked flat, blows on his castle
function spoils(seat,m,x,z){m=Math.round(m);const O=P[seat];if(!O||O.dead||!(m>0))return;if(local(O)){O.money+=m;if(O===ME){floats.push({x,z,t:0,txt:'+'+m});SES.para()}}else say('iade',{to:seat,m,x:Math.round(x),z:Math.round(z)})}
// the side whose troops are nearest a spot (not the owner's own, nor his allies'): the one that did the damage there
function foeNear(D,x,z,r){let best=null,bd=r;for(const u of near4(D)){if(u.from===D.seat||allied(u.from,D.seat)||u.hp<=0||u.done||!P[u.from]||P[u.from].dead)continue;const d=Math.hypot(u.x-x,u.z-z);if(d<bd){bd=d;best=u.from}}return best}
// nobody is ever left with nothing to play: a side with an empty treasury and no army at all gets a small war grant now and then
const AID=80;
// ---------- the centre ----------
// like the middle of a chessboard: the side whose soldiers stand in the golden ring at the centre of the map, with no enemy among them, draws gold from it.
// It is the only gold that keeps coming, and it has to be held by force
const MID={x:0,z:0,r:DUEL?21:21},MID_RATE=6;
let midTip=0,midOwn=-1,midAcc=0,midCnt=[0,0,0,0];
const midOn=()=>!KARA&&(DUEL||!fountainDown);
// gold from the centre is carried home over the bridge: a side whose own bridge lies in the water draws nothing
const roadHome=s=>KARA||(DUEL?DBR.some((b,i)=>!b.down&&(i<2?0:1)===s)||bridges.some(b=>seatAt(b.a.x,b.a.z)===s||seatAt(b.b.x,b.b.z)===s):!DBR[s].down);
const inMid=(x,z)=>Math.hypot(x-MID.x,z-MID.z)<MID.r;
function midCount(){const c=[0,0,0,0];if(!midOn())return c;
  for(const D of P){if(!D.on)continue;
    if(local(D)){for(const u of D.units)if(POP[u.type]&&u.type!=='balon'&&u.type!=='drone'&&!u.done&&!u.ret&&u.hp>0&&u.fall==null&&u.sink==null&&inMid(u.x,u.z))c[clamp(u.from|0,0,3)]++}
    else for(const o of D.remote.values())if(POP[o.type]&&o.type!=='balon'&&o.type!=='drone'&&!(o.fl&2)&&inMid(o.x,o.z))c[clamp(num(o.from,D.seat)|0,0,3)]++}
  return c}
function midTick(dt){midAcc+=dt;if(midAcc<.5)return;const step=midAcc;midAcc=0;const c=midCount();midCnt=c;
  let own=-1;for(let s=0;s<4;s++)if(c[s]>0&&P[s].on&&!P[s].dead){if(own<0)own=s;else if(!allied(own,s)){own=-2;break}}
  if(own!==midOwn){const was=midOwn;midOwn=own;if(own>=0&&(own===ME.seat||allied(own,ME.seat)))tip(TL('Merkez senin! Askerlerin orada durdukça altın gelir.','The centre is yours! Gold flows while your soldiers hold it.'));else if(own>=0&&!allied(own,ME.seat))tip(EN?`${P[own].name} took the centre: drive them out!`:`${P[own].name} merkezi aldı: onları oradan at!`);else if(own===-2&&was>=0)tip(TL('Merkezde çatışma var: kimseye altın gelmiyor','Fighting in the centre: no one draws gold'))}
  if(own<0)return;
  for(let s=0;s<4;s++){const D=P[s];if(!c[s]||!D.on||D.dead||!local(D))continue;if(!roadHome(s)){if(D===ME&&now()-(midTip||-1e9)>15000){midTip=now();tip(TL('Merkezdesin ama kendi köprün yıkık: altın kalene taşınamıyor. İşçilerin köprüyü onarınca gelir.','You hold the centre, but your own bridge is down: the gold cannot be carried home until it is mended.'))}continue}const g=MID_RATE*step*Math.min(1,.4+c[s]*.2);D.money+=g;D.midG=(D.midG||0)+g;if(D===ME&&D.midG>=10){const k=Math.floor(D.midG);D.midG-=k;floats.push({x:MID.x,z:MID.z,t:0,txt:'+'+k});SES.para()}}}
// a fallen bridge never closes the game: after a minute (half that for the computer's sides) the castle's workers mend their own by themselves, for nothing. Whoever cannot wait pays and has it at once
function bridgeTick(D){if(!HB||TUT||D.pw)return;const i=DBR.findIndex((b,k)=>b.down&&!b.lowering&&b.main===D.seat&&now()-b.downAt>(D.bot?30000:60000));if(i<0||P.some(o=>o.pw&&o.pw.k==='br'&&o.pw.i===i))return;
  D.pw={k:'br',i,t:9};hire(D);if(D===ME)tip(TL('İşçilerin yıkılan köprünü onarmaya gidiyor','Your workers are off to mend your fallen bridge'))}
function aidTick(D,dt){if((D.brT=(D.brT||0)+dt)>1){D.brT=0;bridgeTick(D)}if(D.money<30&&popOf(D.seat)===0&&!(D===ME&&TQ.length)&&!D.yard&&!D.hg&&!D.units.some(u=>u.from===D.seat&&(u.type==='gemi'||u.type==='denizalti'||u.type==='ucak')&&!u.done)){D.poorT=(D.poorT||0)+dt;if(D.poorT>=25){D.poorT=0;D.money+=AID;if(D===ME){tip(TL(`Hazine boştu: savaş yardımı geldi, +${AID} {au}`,`Treasury empty: a war grant arrived, +${AID} gold`));SES.para()}}}else D.poorT=0}
function refund(seat,m){const O=P[seat];if(!O||O.dead)return;if(local(O)){O.money+=m;if(O===ME){const c=RWY[seat]?RWY[seat].c:castlePos(seat);floats.push({x:c.x,z:c.z,t:0,txt:'+'+m});SES.para()}}else say('iade',{to:seat,m})}
function bridgeRoad(from,to,A,B){
  const best=(r,P0)=>{let c=0,bi=0,bv=1e9;for(let k=0;k<r.length-3;k++){if(k)c+=Math.hypot(r[k].x-r[k-1].x,r[k].z-r[k-1].z);const v=c+Math.hypot(r[k].x-P0.x,r[k].z-P0.z)*1.15;if(v<bv){bv=v;bi=k}}return bi};
  const ra=ROAD[from],rb=ROAD[to],i=best(ra,A),j=best(rb,B);
  return[...ra.slice(0,i+1),A,B,...rb.slice(0,j+1).reverse()];
}
// the road through the plaza while it stands; built bridges when they save the walk; otherwise any way over land
function landRoute(from,to,id=0){
  if(KARA)return karaWay(from,to,id);
  if(DUEL){if(DBR.every(b=>b.main==null||!b.down))return landPath(from,to,id);return nav(castlePos(from),castlePos(to))}
  const c=[];if(!fountainDown&&!DBR[from].down&&!DBR[to].down)c.push(landPath(from,to,id));
  for(const b of bridges){const sa=seatAt(b.a.x,b.a.z),sb=seatAt(b.b.x,b.b.z);
    if(sa===from&&sb===to)c.push(bridgeRoad(from,to,b.a,b.b));else if(sb===from&&sa===to)c.push(bridgeRoad(from,to,b.b,b.a))}
  if(!c.length){const n=nav(castlePos(from),castlePos(to));if(n)c.push(n)}
  if(!c.length)return null;
  return c.sort((p,q)=>lenOf(p)-lenOf(q))[0];
}
// soldiers walk round their own walls instead of through them
function detour(pts,towers){
  const W=towers.filter(t=>t.type==='duvar');if(!W.length)return pts;
  const inW=p=>W.some(t=>Math.max(Math.abs(t.x-p.x),Math.abs(t.z-p.z))<2.7);
  const d=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.5));for(let k=0;k<n;k++)d.push({x:lerp(a.x,b.x,k/n),z:lerp(a.z,b.z,k/n)})}d.push(pts[pts.length-1]);
  if(!d.some(inW))return pts;
  const m=navMask();for(const t of W){for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=Math.round((t.x+L)/NC)+i,Z=Math.round((t.z+L)/NC)+j;if(X<0||Z<0||X>=NN||Z>=NN)continue;if(Math.abs(X*NC-L-t.x)<3.6&&Math.abs(Z*NC-L-t.z)<3.6)m[X+Z*NN]=0}}
  const out=[];let i=0;
  while(i<d.length){if(!inW(d[i])||i===0){out.push(d[i]);i++;continue}
    let j=i;while(j<d.length&&inW(d[j]))j++;
    const a=out[out.length-1],b=d[Math.min(j+2,d.length-1)],n=nav(a,b,m);
    if(n)out.push(...n.slice(1));else out.push(...d.slice(i,Math.min(j+3,d.length)));
    i=Math.min(j+3,d.length)}
  return out;
}
// an attacker who meets an enemy wall looks for a way round it first
function wallWay(u,D){
  const W=D.towers.filter(t=>t.type==='duvar'&&!(t.bt>0));if(!W.length||!u.path)return false;
  const rest=[{x:u.x,z:u.z}];for(let i=0;i<u.path.pts.length;i++)if(u.path.c[i]>u.s+.5)rest.push(u.path.pts[i]);
  if(rest.length<2){if(!u.aim)return false;rest.push(u.aim)}
  const back=u.path.len-u.end,old=Math.max(1,u.path.len-u.s),n=detour(rest,W);if(!n||n.length<2)return false;
  const q=polyPath(n);if(q.len>old*2.6+40)return false;
  for(let k=3;k<=q.len-4;k+=1.5){const p=pointOn(q,k);if(W.some(t=>Math.max(Math.abs(t.x-p.x),Math.abs(t.z-p.z))<2.2))return false}
  u.path=q;u.s=0;u.end=Math.max(0,q.len-back);u.off=false;u.reS=false;u.lane=0;u.lx=u.lz=0;return true}
const landPath=(from,to,id)=>DUEL?[...ROAD[from].slice(0,-1),...ROAD[to].slice().reverse()]:[...ROAD[from].slice(0,-1),...plazaArc(from,to,id),...ROAD[to].slice(0,-1).reverse()];
// riders keep to the rivers when the target is across the map, and swim round the plaza
function karaWay(from,to,id=0){const a=castlePos(from),b=castlePos(to),dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1,o=((id%5)-2)*16;return[a,{x:a.x+dx*.5-dz/l*o,z:a.z+dz*.5+dx/l*o},b]}
function riderPath(from,to,id){
  if(KARA)return roundPath(karaWay(from,to,id),22);
  const a=castlePos(from),b=castlePos(to);
  if(DUEL){const k=id%2?1:-1;return roundPath([a,{x:a.x*.55,z:44*k},{x:b.x*.55,z:44*k},b],22)}
  if(SX[from]===SX[to]||SZ[from]===SZ[to])return[a,b];
  const vx=id%2===0,r=RC+4,
    p1=vx?{x:0,z:SZ[from]*58}:{x:SX[from]*58,z:0},a0=vx?Math.atan2(SZ[from],0):Math.atan2(0,SX[from]),
    p5=vx?{x:SX[to]*58,z:0}:{x:0,z:SZ[to]*58},a1=vx?Math.atan2(0,SX[to]):Math.atan2(SZ[to],0);
  let d=a1-a0;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
  const arc=[];for(let k=0;k<=8;k++){const t=a0+d*k/8;arc.push({x:Math.cos(t)*r,z:Math.sin(t)*r})}
  return roundPath([a,p1,...arc,p5,b],22);
}
// every base gets a dock on its outer coast and a strip of land kept free for a runway
function dockOf(s){
  const c=castlePos(s),dx=DUEL?SX[s]:SX[s]/Math.SQRT2,dz=DUEL?0:SZ[s]/Math.SQRT2;let land=null;
  for(let k=0;k<160;k++){const x=c.x+dx*k,z=c.z+dz*k,sh=shoreOf(x,z);if(sh>WL+3)land={x,z};else if(land&&sh<-6)return{land,sea:{x,z},ang:Math.atan2(dx,dz)}}
  return{land:land||c,sea:rear(s),ang:Math.atan2(dx,dz)};
}
const DOCK=[0,1,2,3].map(dockOf);
// a new hull slides down the slipway, then sails clear of the pier and waits there
// six bombing runs, top to bottom, spread evenly over the land of the base they cross
const LANES=6,laneZs=[];
// a bomb run: a straight line the player lays anywhere over the enemy base, any way round. The bombs fall exactly on its marks
const RUN_L=64,RUN_N=16;
const runPts=ln=>{const[cx,cz,a]=ln,dx=Math.cos(a),dz=Math.sin(a);return[...Array(RUN_N)].map((_,i)=>{const k=-RUN_L/2+RUN_L*i/(RUN_N-1);return{x:cx+dx*k,z:cz+dz*k}})};
const runOk=o=>o&&Array.isArray(o.ln)&&o.ln.length===3&&o.ln.every(v=>Number.isFinite(+v))?[clamp(+o.ln[0],-L,L),clamp(+o.ln[1],-L,L),+o.ln[2]]:null;
function runFor(from,to,x,z){const a=castlePos(from),b=castlePos(to),c=x==null?b:{x,z};return[Math.round(c.x),Math.round(c.z),+Math.atan2(b.z-a.z,b.x-a.x).toFixed(3)]}
function laneZ(to,l){if(!laneZs[to]){const c=castlePos(to);let lo=1e9,hi=-1e9;for(let z=c.z-150;z<=c.z+150;z+=3)for(const dx of[-30,0,30]){const x=c.x+dx;if(seatAt(x,z)===to&&shoreOf(x,z)>3&&outerD(x,z)<-8&&Math.abs(z-c.z)<130){lo=Math.min(lo,z);hi=Math.max(hi,z)}}
  if(lo>hi){lo=c.z-50;hi=c.z+50}lo+=9;hi-=9;laneZs[to]=Array.from({length:LANES},(_,i)=>Math.round(lo+(hi-lo)*i/(LANES-1)))}return laneZs[to][clamp(l|0,0,LANES-1)]}
const LAUNCH=[0,1,2,3].map(s=>{const d=DOCK[s],a=d.ang,w=(x,z)=>({x:d.land.x+x*Math.cos(a)+z*Math.sin(a),z:d.land.z-x*Math.sin(a)+z*Math.cos(a)});
  let k=26,pk=w(-7,5+k);while(k<90&&shoreOf(pk.x,pk.z)>-7){k+=4;pk=w(-7,5+k)}return{st:w(-7,5),mid:w(-7,21),park:pk}});
function runwayOf(s){
  const c=castlePos(s),dk=DOCK[s].land;let best=null,bv=-1e9;
  for(let ax=36;ax<=146;ax+=5)for(let az=DUEL?-90:36;az<=(DUEL?90:146);az+=5)for(const o of[0,1]){
    const cx=SX[s]*ax,cz=DUEL?az:SZ[s]*az,ux=o,uz=1-o;let ok=true,lo=1e9,hi=-1e9;
    for(let k=-28;k<=28&&ok;k+=4)for(const w of[-5,0,5]){const x=cx+ux*k-uz*w,z=cz+uz*k+ux*w;
      if(seatAt(x,z)!==s||shoreOf(x,z)<WL+4||roadDist(x,z)<7.5||Math.hypot(x-c.x,z-c.z)<(DUEL?30:17)||Math.hypot(x-dk.x,z-dk.z)<15||Math.max(Math.abs(x),Math.abs(z))>L-4){ok=false;break}
      const h=baseHeight(x,z);lo=Math.min(lo,h);hi=Math.max(hi,h)}
    if(!ok)continue;const sa=shoreOf(cx-ux*26,cz-uz*26),sb=shoreOf(cx+ux*26,cz+uz*26),sm=shoreOf(cx,cz);     // every island lays its airstrip the same way: along its coast, a little inland, parallel to the shore, on level ground
    const bm=DUEL?-1:biomeAt(c.x,c.z),v=bm===0?-Math.hypot(cx-c.x,cz-c.z)*.6-(hi-lo)*9     // the green island keeps its strip where it always was, by the castle
      :bm===2?-Math.hypot(cx-dk.x,cz-dk.z)*.9+Math.hypot(cx,cz)*.5-(hi-lo)*9     // the snow island lays it right at the back, beside its shipyard
      :-(DUEL?Math.abs(Math.hypot(cx-c.x,cz-c.z)-58)*.6:Math.hypot(cx-c.x,cz-c.z)*.12+Math.abs(sm-(WL+11))*2.2+Math.abs(sa-sb)*1.6)-(hi-lo)*9;if(v>bv){bv=v;best={c:{x:cx,z:cz},ux,uz}}}
  if(!best)return null;const{c:m,ux,uz}=best,len=54;
  let a={x:m.x-ux*len/2,z:m.z-uz*len/2},b={x:m.x+ux*len/2,z:m.z+uz*len/2};
  if(Math.hypot(b.x-c.x,b.z-c.z)<Math.hypot(a.x-c.x,a.z-c.z))[a,b]=[b,a];
  return{a,b,c:m,ux,uz,len};
}
const RWY=[0,1,2,3].map(runwayOf);
// 1v1 is fair: the second base gets exactly the first base's layout, turned round to its own side of the map
const duelRot=p=>{const c0=castlePos(0),c1=castlePos(1),t=Math.atan2(c1.z,c1.x)-Math.atan2(c0.z,c0.x),C=Math.cos(t),S=Math.sin(t);return{x:p.x*C-p.z*S,z:p.x*S+p.z*C}};
if(DUEL&&RWY[0]){const r=RWY[0],c0=castlePos(0),c1=castlePos(1),t=Math.atan2(c1.z,c1.x)-Math.atan2(c0.z,c0.x),C=Math.cos(t),S=Math.sin(t);RWY[1]={...r,a:duelRot(r.a),b:duelRot(r.b),c:duelRot(r.c),ux:r.ux*C-r.uz*S,uz:r.ux*S+r.uz*C}}
// the muster field: trained soldiers wait here, on an open flank of the castle well clear of the road, and heal while they wait.
// Every base tries the same spots in the same order, so each gets its field at the same distance
// how far the hangar can stand back behind the head of the strip: as far as the land there allows
for(const s of DUEL?[0]:[0,1,2,3]){const r=RWY[s];if(!r)continue;const ux=(r.b.x-r.a.x)/r.len,uz=(r.b.z-r.a.z)/r.len,c=castlePos(s),dk=DOCK[s].land;r.hs=0;
  for(let h=9;h>0;h--){let ok=true;for(const w of[-9,0,9])for(const e of[h,h+1.5]){const x=r.a.x-ux*(e+.5)-uz*w,z=r.a.z-uz*(e+.5)+ux*w;if(shoreOf(x,z)<WL+2.6||roadDist(x,z)<5||seatAt(x,z)!==s||Math.hypot(x-c.x,z-c.z)<18||Math.hypot(x-dk.x,z-dk.z)<11||Math.max(Math.abs(x),Math.abs(z))>L-3){ok=false;break}}if(ok){r.hs=h;break}}}
if(DUEL&&RWY[1])RWY[1].hs=RWY[0].hs;
if(HB&&!DUEL)for(const b of DBR)b.ea=b.eb=1.08;
RWF=RWY.filter(Boolean).map(r=>{let t=0,n=0;for(let k=-27;k<=27;k+=3)for(const w of[-4,0,4]){t+=baseHeight(r.c.x+r.ux*k-r.uz*w,r.c.z+r.uz*k+r.ux*w);n++}return{c:r.c,ux:r.ux,uz:r.uz,len:r.len,sg:(r.b.x-r.a.x)*r.ux+(r.b.z-r.a.z)*r.uz>0?1:-1,hs:r.hs||0,h:t/n}});
if(DUEL){const hh=clamp(RWF.reduce((q,r)=>q+r.h,0)/(RWF.length||1),1.4,2.2);for(const r of RWF)r.h=hh;for(const b of DBR)for(const e of['a','b']){let h=0;for(const k of[1.5,4,7])for(const w of[-3,0,3])h+=baseHeight(b[e].x+(e==='a'?-k:k),b[e].z+w);b['e'+e]=clamp(h/9,1.08,2.4)}}
const TODS={
  gun:{dir:[-175,185,125],sun:['#fff1d2',2.85],hemi:['#e4f4ff','#7d6a4c',1.05],fill:['#bcd4ff',.55],top:[.33,.58,.86],hor:[.70,.84,.94],sc:[1,.85,.6],cl:[1,.99,.97],n:0,sky:'#8ccbf0',lit:[1,1,1],sp:[1,.95,.82],ex:1.02,glow:0,wh:[.5,.72,.9],wt:[.2,.44,.74]},
  aksam:{dir:[-175,52,125],sun:['#ffad6b',2.5],hemi:['#ffd2ad','#4e4134',.78],fill:['#8ea6dc',.42],top:[.24,.33,.6],hor:[1.,.6,.4],sc:[1,.55,.25],cl:[1,.76,.6],n:.15,sky:'#d99a7e',lit:[.9,.74,.7],sp:[1,.62,.3],ex:1.,glow:.6,wh:[.66,.43,.36],wt:[.3,.3,.5]},
  gece:{dir:[120,150,-95],sun:['#a9c0ff',1.3],hemi:['#6f8bcb','#2a2f3e',.98],fill:['#40588f',.42],top:[.015,.03,.085],hor:[.07,.11,.2],sc:[.7,.78,1],cl:[.22,.27,.4],n:1,sky:'#0e1526',lit:[.3,.37,.52],sp:[.75,.85,1],ex:1.18,glow:1,wh:[.05,.08,.15],wt:[.02,.035,.08]}};
let todMode=['gun','aksam','gece'].includes(A.tod)?A.tod:'gun';     // chosen before the match, the same on every screen, and fixed for the whole of it
const RALLY=[0,1,2,3].map(s=>{const c=castlePos(s);if(!ROAD[s])return c;const a0=castleAng(s),rw=RWY[s],dk=DOCK[s];
  const ok=(x,z)=>{for(let a=0;a<6.28;a+=.52)for(const rr of[0,6,11]){const X=x+Math.cos(a)*rr,Z=z+Math.sin(a)*rr;if(seatAt(X,Z)!==s||shoreOf(X,Z)<WL+3||Math.max(Math.abs(X),Math.abs(Z))>L-3||roadDist(X,Z)<5)return false}
    if(rw){const dx=x-rw.c.x,dz=z-rw.c.z;if(Math.abs(dx*rw.ux+dz*rw.uz)<42&&Math.abs(-dx*rw.uz+dz*rw.ux)<20)return false}return Math.hypot(x-dk.land.x,z-dk.land.z)>24};
  const sg=DUEL?(s?-1:1):SX[s]*SZ[s];
  for(const d of[27,31,35,24])for(const da of[1.25,-1.25,1.7,-1.7,.85,-.85,2.2,-2.2,Math.PI]){const a=a0+da*sg,x=c.x+Math.cos(a)*d,z=c.z+Math.sin(a)*d;if(ok(x,z))return{x:Math.round(x),z:Math.round(z)}}
  // no usual spot is free (a narrow island): look all round the castle, and failing that take the one that lies farthest from the water
  let bq=null,bs=-1e9;for(const d of[22,24,27,30,34,38,42,46])for(let k=0;k<24;k++){const x=c.x+Math.cos(k*.2618)*d,z=c.z+Math.sin(k*.2618)*d;if(ok(x,z))return{x:Math.round(x),z:Math.round(z)};if(rw){const dx=x-rw.c.x,dz=z-rw.c.z;if(Math.abs(dx*rw.ux+dz*rw.uz)<44&&Math.abs(-dx*rw.uz+dz*rw.ux)<20)continue}let q=1e9;for(let a=0;a<6.28;a+=.52)q=Math.min(q,shoreOf(x+Math.cos(a)*12,z+Math.sin(a)*12)-WL,(roadDist(x+Math.cos(a)*9,z+Math.sin(a)*9)-3)*1.2);q=Math.min(q,Math.hypot(x-dk.land.x,z-dk.land.z)-20)-Math.abs(d-27)*.05;if(q>bs){bs=q;bq={x:Math.round(x),z:Math.round(z)}}}
  return bq||{x:Math.round(c.x+Math.cos(a0+1.25)*27),z:Math.round(c.z+Math.sin(a0+1.25)*27)}});
if(DUEL){const r=duelRot(RALLY[0]);RALLY[1]={x:Math.round(r.x),z:Math.round(r.z)}}
function reserved(s,x,z){
  {const q=RALLY[s];if(q&&Math.hypot(x-q.x,z-q.z)<12.5)return true}
  const r=RWY[s];if(r){const dx=x-r.c.x,dz=z-r.c.z,a=dx*r.ux+dz*r.uz,b=-dx*r.uz+dz*r.ux;if(Math.abs(a)<34+(r.hs||0)&&Math.abs(b)<11)return true}
  const d=DOCK[s];return Math.hypot(x-d.land.x,z-d.land.z)<12;
}
function polyPath(pts){if(pts.some(q=>!q||!Number.isFinite(q.x)||!Number.isFinite(q.z))){pts=pts.filter(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z));if(!pts.length)pts=[{x:0,z:0}]}     // never let a bad point break a route
  const c=[0];for(let i=1;i<pts.length;i++)c.push(c[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z));return{pts,c,len:c[c.length-1]}}
function pathFor(type,from,to,id=0){
  const a=castlePos(from),b=castlePos(to);
  if(type==='atli')return polyPath(riderPath(from,to,id));
  if(UNITS[type].yol!=='kara')return polyPath([a,b]);
  return polyPath(landRoute(from,to,id)||[a,b]);
}
function pointOn(p,s){
  let i=1;while(i<p.c.length-1&&p.c[i]<s)i++;
  const t=clamp((s-p.c[i-1])/Math.max(.001,p.c[i]-p.c[i-1]),0,1);
  return{x:lerp(p.pts[i-1].x,p.pts[i].x,t),z:lerp(p.pts[i-1].z,p.pts[i].z,t)};
}

// ---------- players ----------
let fountainDown=false,downAt=0;const spanDown=[0,0,0,0];
// which of the four plaza bridges a point lies on (they run out along the diagonals)
const spanOf=(x,z)=>{let b=0,bv=-1e9;for(let s=0;s<4;s++){const v=x*SX[s]+z*SZ[s];if(v>bv){bv=v;b=s}}return b};
const P=[0,1,2,3].map(s=>{const p=A.players[s];return{seat:s,on:!!p,bot:!!(p&&p.bot),name:p?String(p.name).slice(0,12):'',money:START_MONEY,hp:p?CASTLE_HP:0,dead:!p,towers:[],units:[],seen:performance.now()+45000,remote:new Map(),fading:new Map(),airSeen:0,t:0}});
// every computer player has its own way of playing: rushers, builders, sailors, flyers and all-rounders
const STYLES={dengeli:{},saldirgan:{atkT:25,minG:2,twr:.55,wave:1.2,W:{drone:5,atli:5,koc:3}},kale:{atkT:120,minG:5,twr:1.5,wave:2.2,walls:6,W:{koc:2,balon:2}},deniz:{yardT:35,W:{gemi:7,denizalti:6,drone:1.5}},hava:{rwT:70,msT:50,W:{ucak:7,balon:7,fuze:4}}};
{const ks=Object.keys(STYLES);let k0=(Math.random()*ks.length)|0;for(const D of P)if(D.bot){D.style=ks[k0++%ks.length];D.st=STYLES[D.style]}}
const ME=P[A.seat];
// computer players in a match with friends are run on one screen only (the first friend's), and everyone else sees them through its reports,
// exactly as they see each other: before, each screen ran its own copy of them and the copies drifted apart
const botHost=()=>{const t=performance.now();for(const p of P)if(p.on&&!p.bot&&(p===ME||t-p.seen<20000))return p.seat;return A.seat};let BOTL=botHost()===A.seat;     // only a real drop-out (20 s of silence) hands them on, never a passing stall
const local=p=>p===ME||p.bot&&BOTL;
// how hard the computer plays, picked on the menu: it thinks faster, starts richer, takes more from every capture, attacks sooner and in bigger waves
const DIFF=clamp(num(A&&A.diff,1)|0,0,3),DF=[{t:2.2,m:.6,g:.6,atk:2.2,wave:.55},{t:1,m:1,g:1,atk:1,wave:1},{t:.6,m:1.3,g:1.35,atk:.85,wave:1.2},{t:.35,m:1.6,g:1.7,atk:.75,wave:1.3,gang:true}][DIFF];
for(const D of P)if(D.bot&&!TUT)D.money=Math.round(START_MONEY*DF.m);
const ALLY=[[],[],[],[]],allied=(a,b)=>a===b||!!ALLY[a][b];
let askFrom=0,aim=null,route=null,draft=null,paintAt=null,uid=1+(A.seat|0)*1000000,tid=1,ended=false,target=null,build=null,picked=null,tipT=0;

function canBuild(D,x,z,type){
  const wall=type==='duvar';
  if(seatAt(x,z)!==D.seat||midIsle(x,z)||(DUEL&&Math.abs(x)<DIN-4)||shoreOf(x,z)<WL+2.5||Math.max(Math.abs(x),Math.abs(z))>L-3||(!wall&&roadDist(x,z)<3.6))return false;
  const c=castlePos(D.seat);if(Math.hypot(x-c.x,z-c.z)<CH*1.42+2.2||D.towers.length>=MAX_TOWERS)return false;
  if(reserved(D.seat,x,z))return false;
  const fr=k=>k==='duvar'?1.1:k==='ok'?3:2.8;     // each building keeps its own footprint clear: roofs and walls never sink into one another
  return!D.towers.some(t=>Math.hypot(t.x-x,t.z-z)<(wall&&t.type==='duvar'?WALL-.1:fr(type)+fr(t.type)+.3))&&!(HB&&DBR.some(b=>segD(x,z,b)<BRW+fr(type)+(DUEL?0:2)&&!(DUEL&&b.down)));
}
const shipR=t=>78+t.lvl*6,maxHp=t=>(TOWERS[t.type].hp||100)*t.lvl;
function addTower(D,type,x,z){tuftsOff(x,z,type==='duvar'?2:3);
  const T=TOWERS[type];if(D.money<T.cost||!canBuild(D,x,z,type))return null;
  D.money-=T.cost;const t={id:tid++,type,x,z,lvl:1,hp:T.hp||100,cd:0,paid:T.cost,owner:D.seat,bt:TBUILD[type],BT:TBUILD[type]};clearProps(x,z,type==='duvar'?2.2:3.8);D.towers.push(t);makeTowerModel(t);t.mesh.sy=.12;markBuilt(D);hire(D);return t;
}
function removeTower(D,t){if(t.st){strGone(D,t);return}if(t.hp<=0&&!t.del&&!t.sold){try{wreckOf(t.type==='duvar'?101:100,t.x,0,t.z,0,0)}catch(e){oops(e)}}D.towers=D.towers.filter(o=>o!==t);if(t.hp<=0&&!t.del&&!t.sold&&local(D)&&!TUT){const by=foeNear(D,t.x,t.z,60)??(D.lastBy!=null&&!allied(D.lastBy,D.seat)?D.lastBy:null);if(by!=null)spoils(by,Math.max(TOWERS[t.type].cost,t.paid||0)*.5,t.x,t.z)}if(D.bot&&t.type!=='duvar')(D.lost||(D.lost=[])).push({x:t.x,z:t.z,t:D.t||0});dropModel(t.mesh);if(picked===t)pick(null);markBuilt(D)}
function upCost(t){return TOWERS[t.type].cost*t.lvl}
function upgrade(D,t){const c=upCost(t);if(t.lvl>=3||D.money<c||t.bt>0)return;D.money-=c;t.paid+=c;t.up=true;t.bt=t.BT=TBUILD[t.type]*.7;markBuilt(D);hire(D)}
// ---------- builders ----------
// every new tower or upgrade needs workers on site; they walk out from the castle, can be cut down, and a lost one costs time
const want=t=>t.type==='duvar'?1:2;
function hire(D){
  if(D.dead)return;const home=castlePos(D.seat),ws=D.units.filter(u=>u.type==='isci'&&u.hp>0&&!u.done);let n=ws.length;
  for(const t of D.towers){if(!(t.bt>0))continue;let have=ws.filter(u=>u.site===t.id).length;
    while(have<want(t)){const idle=ws.find(u=>u.site==null);
      if(idle){sendWorker(idle,t);have++;continue}
      if(n>=WMAX)return;const gq=gateNear(D.seat,t.x,t.z),gx=gq.x+(Math.random()-.5)*1.6,gz=gq.z+(Math.random()-.5)*1.6,id=uid++,u={id,type:'isci',from:D.seat,s:0,hp:UNITS.isci.hp,x:gx,z:gz,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0,slot:have};
      D.units.push(u);ws.push(u);n++;sendWorker(u,t);have++}}
  const freeSlot=site=>{const used=new Set(ws.filter(o=>o.site===site).map(o=>o.slot));let k=0;while(used.has(k))k++;return k};
  for(const id of JOBS){const t=jobOf(D,id);if(!t)continue;let have=ws.filter(u=>u.site===id).length;
    while(have<t.n){const idle=ws.find(u=>u.site==null);
      if(idle){idle.slot=freeSlot(id);sendWorker(idle,t);have++;continue}
      if(n>=WMAX)return;const gq=gateNear(D.seat,t.x,t.z),u={id:uid++,type:'isci',from:D.seat,s:0,hp:UNITS.isci.hp,x:gq.x+(Math.random()-.5)*1.6,z:gq.z+(Math.random()-.5)*1.6,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0,slot:freeSlot(id)};
      D.units.push(u);ws.push(u);n++;sendWorker(u,t);have++}}
}
function sendWorker(u,t){
  const a=(u.id%5)*1.256+(u.slot||0)*Math.PI,r=t.type==='duvar'?2.4:3.1,spot=t.job?t.spot(u.slot||0):{x:t.x+Math.cos(a)*r,z:t.z+Math.sin(a)*r};
  u.site=t.job||t.id;u.wst=null;u.wk=false;u.jx=spot.fx;u.jz=spot.fz;u.path=polyPath(nav({x:u.x,z:u.z},spot)||[{x:u.x,z:u.z},spot]);u.s=0;u.end=u.path.len;u.home=false;u.atk=false;
}
// a step on the keep roof: round the silo collar and the stair-head, never through them, and never over the parapet
function roofStep(D,u,sx,sz){const c=castlePos(D.seat),a=CANG[D.seat],ca=Math.cos(a),sa=Math.sin(a);let x=u.x+sx,z=u.z+sz;
  let lx=(x-c.x)*ca+(z-c.z)*sa,lz=-(x-c.x)*sa+(z-c.z)*ca;const L=K_IN-.55;lx=clamp(lx,-L,L);lz=clamp(lz,-L,L);
  {const dx=lx-.5,dz=lz-.5,d=Math.hypot(dx,dz),m=2.65;if(d<m){const k=m/(d||.01);lx=.5+dx*k;lz=.5+dz*k}}
  {const hx=-K_IN+1.5,hz=-K_IN+1.4,ex=1.3+.4,ez=1.2+.4;if(Math.abs(lx-hx)<ex&&Math.abs(lz-hz)<ez){if(ex-Math.abs(lx-hx)<ez-Math.abs(lz-hz))lx=hx+Math.sign(lx-hx)*ex;else lz=hz+Math.sign(lz-hz)*ez}}
  u.x=c.x+lx*ca-lz*sa;u.z=c.z+lx*sa+lz*ca}
function workerTick(D,u,dt,home){
  // done on the roof: back to the stair-head door, in (the door opens for him), down the stairs and out of the keep again
  if(u.roof&&(u.site!=='ms'||D.msState!==1)){const c=castlePos(D.seat),a=CANG[D.seat],d={x:c.x+(-K_IN+1.5)*Math.cos(a)-(-K_IN+3.3)*Math.sin(a),z:c.z+(-K_IN+1.5)*Math.sin(a)+(-K_IN+3.3)*Math.cos(a)},dx=d.x-u.x,dz=d.z-u.z,dd=Math.hypot(dx,dz);
    if(u.roof===1&&dd>.35){const st=Math.min(dd,UNITS.isci.sp*.5*dt);roofStep(D,u,dx/dd*st,dz/dd*st);u.moving=true;u.atk=false;u.face=Math.atan2(dx,dz);return}
    if(u.roof===1){u.roof=2;u.roofT=.9;D.roofDoorT=now()}if(u.roofT>0){u.roofT-=dt;u.hide=1;u.moving=false;return}
    u.roof=0;u.x=u.rx0;u.z=u.rz0;u.deckY=null;u.hide=0}
  if(u.foe&&Math.hypot(u.foe.x-u.x,u.foe.z-u.z)<3.2)u.fk=true;
  const t=u.site==null?null:typeof u.site==='string'?jobOf(D,u.site):D.towers.find(o=>o.id===u.site);
  if(u.site!=null&&(!t||!(t.bt>0))){u.site=null;u.deckY=null;u.hide=0;const wasDk=u.onDk;u.onDk=0;hire(D);if(u.site==null){u.home=true;const gq=gateNear(D.seat,u.x,u.z),st=u.bE&&Math.hypot(u.bE.x-u.x,u.bE.z-u.z)<70?u.bE:null;     // bridge builders walk back over their own bridge first
    const ys=wasDk?yardSpot(D.seat,0,-6.6,0,0):null,yi=wasDk?yardSpot(D.seat,0,-3,0,0):null,n=ys?[{x:u.x,z:u.z},yi,...(nav(ys,gq)||[ys,gq])]:st?[{x:u.x,z:u.z},...(nav(st,gq)||[st,gq])]:nav({x:u.x,z:u.z},gq)||[{x:u.x,z:u.z},gq];u.bE=null;u.path=polyPath(n);u.s=0;u.end=u.path.len}}     // back in through the nearest gate
  if(u.s<u.end){const step=UNITS.isci.sp*dt*drag(u,dt);u.s=Math.min(u.end,u.s+step);const p=pointOn(u.path,u.s);u.x=p.x;u.z=p.z;u.atk=false;u.wk=false;u.moving=true;u.face=null;return}
  if(u.home||u.site==null){u.done=true;return}
  // bridge builders walk out along the deck they have laid, always working at its far end
  // the launcher is built up on the keep roof: in through the keep, up the stairs, out of the little stair-head door, and to work beside the rails
  if(u.site==='ms'&&D.msState===1){const c=castlePos(D.seat),a=CANG[D.seat],W=(lx,lz)=>({x:c.x+lx*Math.cos(a)-lz*Math.sin(a),z:c.z+lx*Math.sin(a)+lz*Math.cos(a)}),ry=heightAt(c.x,c.z)+KH+.2;
    if(!u.roof){u.roof=1;u.rx0=u.x;u.rz0=u.z;u.roofT=1.2;const d=W(-K_IN+1.5,-K_IN+3.3);u.x=d.x;u.z=d.z}
    u.deckY=ry;if(u.roofT>0){u.roofT-=dt;u.hide=1;u.moving=false;u.atk=false;if(u.roofT<=.5)D.roofDoorT=now();return}u.hide=0;
    const sp=[[3.4,-1.3],[-2.2,3.5],[3.3,3.2]][(u.slot||0)%3],q=W(sp[0],sp[1]),dx=q.x-u.x,dz=q.z-u.z,dd=Math.hypot(dx,dz);
    if(dd>.3){const st=Math.min(dd,UNITS.isci.sp*.5*dt);roofStep(D,u,dx/dd*st,dz/dd*st);u.moving=true;u.atk=false;u.face=Math.atan2(dx,dz);return}
    const lc=W(.5,.5);u.jx=lc.x;u.jz=lc.z}
  else if(!u.roof)u.deckY=null;
  // in the yard they walk up the ramp onto the pier and work from its planks, never half off the edge; one of them fetches plate from the shed: in at the door, a moment inside, back out to the hull
  if((u.site==='yd'||u.site==='ys')&&t.deck){const d=DOCK[D.seat],go=(lx,lz,sp)=>{const q=yardSpot(D.seat,lx,lz,0,0),dx=q.x-u.x,dz=q.z-u.z,dd=Math.hypot(dx,dz);if(dd<.3)return true;const st=Math.min(dd,UNITS.isci.sp*sp*dt);u.x+=dx/dd*st;u.z+=dz/dd*st;u.moving=true;u.atk=false;u.wk=true;u.face=Math.atan2(dx,dz);return false};
    let k=t.deck(u.slot||0);const c=Math.cos(d.ang),n=Math.sin(d.ang),rx=u.x-d.land.x,rz=u.z-d.land.z,lz=rx*n+rz*c;if(!u.onDk){if(!go(0,-2.6,.6))return;u.onDk=1}u.hide=0;
    if(u.site==='yd'&&(u.slot||0)%4===2){const ph=(simT+u.id*3.7)%15;if(ph<5.5){if(go(8,.1,.6))u.hide=ph>3?1:0;return}}
    if(!go(k[0],k[1],.55))return;const f=yardSpot(D.seat,k[2],k[3],0,0);u.jx=f.x;u.jz=f.z}
  if(u.site==='pw'&&D.pw&&(D.pw.k==='nb'||D.pw.k==='br')){const w=D.pw,b=w.k==='br'?DBR[w.i]:w.b;if(b&&b.g&&b.e&&b.o){const k=clamp(1-w.t/(w.T||9),0,1),l=Math.hypot(b.o.x-b.e.x,b.o.z-b.e.z)||1,ux=(b.o.x-b.e.x)/l,uz=(b.o.z-b.e.z)/l,sl=(u.slot||0)%3-1,
      at=Math.max(-1,l*k-2.2-((u.slot||0)%3===1?1.2:0)),tx=b.e.x+ux*at-uz*sl*2.2,tz=b.e.z+uz*at+ux*sl*2.2,dx=tx-u.x,dz=tz-u.z,dd=Math.hypot(dx,dz);
    if(at>1)u.deckY=1.08;u.bE={x:b.e.x,z:b.e.z};
    if(dd>1.6||(dd>.25&&!(simT-(u.wkT||-9)<.3))){const st=Math.min(dd,UNITS.isci.sp*.6*dt);u.x+=dx/dd*st;u.z+=dz/dd*st;u.moving=true;u.atk=false;u.face=Math.atan2(dx,dz);return}
    if(dd>.05){const st=Math.min(dd,1.4*dt);u.x+=dx/dd*st;u.z+=dz/dd*st}     // working, he shuffles forward with the deck
    u.jx=b.e.x+ux*(at+3);u.jz=b.e.z+uz*(at+3)}}
  const fx=t.job&&u.jx!=null?u.jx:t.x,fz=t.job&&u.jz!=null?u.jz:t.z;u.wk=true;
  if(u.wst==null){u.wst='ham';u.wsT=2+Math.random()*3}
  u.wsT-=dt;
  if(u.wst==='move'){const dx=u.mx-u.x,dz=u.mz-u.z,dd=Math.hypot(dx,dz);if(dd>.3&&u.wsT>0){const st=Math.min(dd,UNITS.isci.sp*.45*dt);u.x+=dx/dd*st;u.z+=dz/dd*st;u.moving=true;u.atk=false;u.face=Math.atan2(dx,dz);return}u.wst='ham';u.wsT=2.5+Math.random()*3}
  if(u.wst==='rest'){u.moving=false;u.atk=false;u.face=Math.atan2(fx-u.x,fz-u.z)+(u.id%2?.9:-.9);if(u.wsT>0)return;
    // a few steps round the job to a new place to work from (not for the deck of a bridge or the roof of the keep)
    if(!t.job&&t.type!=='duvar'&&Math.random()<.55){const a=Math.atan2(u.x-t.x,u.z-t.z)+(Math.random()<.5?1:-1)*(.5+Math.random()*.7),r=Math.hypot(u.x-t.x,u.z-t.z)||3;u.mx=t.x+Math.sin(a)*r;u.mz=t.z+Math.cos(a)*r;if(canStand(u,u.mx,u.mz)){u.wst='move';u.wsT=3;return}}
    u.wst='ham';u.wsT=2.5+Math.random()*3}
  if(u.wst==='ham'&&u.wsT<=0){u.wst='rest';u.wsT=.8+Math.random()*1.4;u.atk=false;u.moving=false;return}
  u.moving=false;u.atk=true;u.wkT=simT;u.cdM=1.35;u.face=Math.atan2(fx-u.x,fz-u.z);if(u.cd<=0){u.cd=1.35;if(Math.random()<.35)sparks(u.x+(fx-u.x)*.3,u.z+(fz-u.z)*.3);if(D===ME||Math.random()<.4){const j=u.site,snd=j==='pw'?'cekic':'iscik';fxAt(D,u.x,u.z,snd)}}
}
// workers pull a building down with a few quick blows; half its price comes back when it's gone
function demolish(D,t){if(t.del)return;t.del=true;t.up=false;t.BT=Math.max(1.2,(TBUILD[t.type]||4)*.3);t.bt=t.BT;markBuilt(D);hire(D)}
function siteTick(D,dt){
  D.hireT=(D.hireT||0)-dt;let need=false;
  for(const t of D.towers){if(!(t.bt>0))continue;need=true;
    let k=0;for(const u of D.units)if(u.type==='isci'&&u.site===t.id&&(u.atk||u.wk)&&u.hp>0)k++;
    t.bt-=dt*(TUT?99:k/want(t));
    if(t.del){if(t.mesh){const sy=.15+.85*clamp(t.bt/t.BT,0,1);if(Math.abs((t.mesh.sy||1)-sy)>.03){t.mesh.sy=sy;t.mesh.tpl.dirty=true}}if(Math.random()<dt*4)boom(t.x+(Math.random()-.5)*2,1+Math.random()*2,t.z+(Math.random()-.5)*2,.5,'#b9ab95');
      if(t.bt<=0){const back=Math.floor((t.paid||0)/2);D.money+=back;if(D===ME){floats.push({x:t.x,z:t.z,t:0,txt:'+'+back});SES.para()}boom(t.x,1,t.z,2,'#a89a85');removeTower(D,t)}continue}
    if(!t.up&&t.mesh){const sy=.12+.88*clamp(1-t.bt/t.BT,0,1);if(Math.abs((t.mesh.sy||1)-sy)>.02||t.bt<=0){t.mesh.sy=t.bt<=0?1:sy;t.mesh.tpl.dirty=true}}
    if(t.bt<=0){t.bt=0;if(t.up){t.up=false;t.lvl++;t.hp=maxHp(t);dropModel(t.mesh);makeTowerModel(t);if(picked===t)pick(t)}
      markBuilt(D);boom(t.x,1,t.z,1,'#c9c9c9');if(D===ME){tip((EN?`${TOWERS[t.type].ad} ready`:`${TOWERS[t.type].ad} hazır`));SES.para()}}}
  if(!need)for(const id of JOBS)if(jobOf(D,id)){need=true;break}
  if(need){D.dirty=true;if(D.hireT<=0){D.hireT=.6;hire(D)}}
}
const parked=D=>D&&local(D)?D.units.find(q=>q.type==='ucak'&&q.ph==='park'&&!q.done&&q.hp>0&&q.fall==null):null;
// a side has one bomber, never two: while it is away (or on its way home) no other can be built
const planeAway=D=>{for(const E of P){if(!E.on)continue;if(local(E)){for(const q of E.units)if(q.type==='ucak'&&q.from===D.seat&&!q.done&&q.ph!=='park')return q}else for(const o of E.remote.values())if(o.type==='ucak'&&o.from===D.seat&&!(o.fl&2))return o}return null};
function sendUnit(D,to,type,o){
  if(type==='ucak'&&!(o&&o.built)){const pk=parked(D);if(pk){if(D.rwState!==2||rwBad(D))return false;const R=P[to];if(!R||R.dead||R===D||allied(D.seat,to))return false;     // a bomber waiting on the runway goes again, for nothing
    pk.done=true;return sendUnit(D,to,'ucak',Object.assign({},o||{},{built:true,pk:1,hp:Math.round(pk.hp)}))}}
  const U=UNITS[type],built=!!(o&&o.built);if(!U||D.dead||(!built&&D.money<U.cost))return false;
  const R=P[to];if(!R||R.dead||(R===D&&type!=='fuze')||(R!==D&&allied(D.seat,to)))return false;
  if(UNITS[type].yol==='kara'&&!(o&&o.via)&&!landRoute(D.seat,to,0))return false;
  if(!built&&R.units.length+R.remote.size>150)return false;
  if(!local(R)&&R.gone){if(D===ME)tip(EN?`${R.name} has dropped out: wait for them to come back`:`${R.name} oyundan düştü, dönmesini bekle`);return false}
  if(type==='ucak'&&!built&&D.rwState!==2)return false;
  if(type==='ucak'&&!built){if(D.hg||planeAway(D))return false;D.money-=U.cost;D.hg={t:PLANE_T,T:PLANE_T,to,own:!!(o&&o.own),ln:runOk(o)||runFor(D.seat,to)};return true}   // a bomber is built, then takes off by itself for the run its owner chose
  if(type==='fuze'&&!built){if(D.fcd>0||D.msState!==2)return false;D.fcd=FUZE_CD;launchFx(D.seat,o&&toPt(o.at))}
  if((type==='denizalti'||type==='gemi')&&!built){if(D.yard||D.ysState!==2||fleet(D.seat,type)>=MAX_SHIPS)return false;D.money-=U.cost;D.yard={type,to,t:BUILD_T[type],T:BUILD_T[type]};hire(D);return true}
  if(!built)D.money-=U.cost;
  if(local(R))spawn(R,type,D.seat,o);else say('send',{to,from:D.seat,type,o});
  return true;
}
const toPt=a=>Array.isArray(a)?{x:clamp(num(a[0]),-VIEW,VIEW),z:clamp(num(a[1]),-VIEW,VIEW)}:null;
function spawn(R,type,from,o){
  if(o&&o.cmd){const st=toPt(o.start),U=UNITS[type],via=Array.isArray(o.via)?o.via.slice(0,60).map(toPt).filter(Boolean):[];if(!st||!U||!CMDABLE.has(type)||type==='ucak'||!via.length)return;
    const id=typeof o.keep==='number'&&!R.units.some(q=>q.id===o.keep)?o.keep:uid++,u={id,type,from,path:polyPath([st,{x:st.x+.01,z:st.z}]),s:0,hp:clamp(num(o.hp,U.hp),1,U.hp),x:st.x,z:st.z,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0};if(type==='balon'&&o.ammo!=null)u.ammo=clamp(num(o.ammo,BAL_AMMO),0,BAL_AMMO);if(type==='drone')u.alt=o.alt!=null?clamp(num(o.alt),0,40):Math.max(heightAt(st.x,st.z),0)+DRONE_ALT;
    {const k=typeof o.keep==='number'?o.keep:null;let g=null;if(k!=null){for(const D of P){if(!D.on)continue;const q=local(D)?D.units.find(v=>v.id===k&&v.done&&v!==u):null;if(q){const w=shownAt(q);g={x:w.x,z:w.z,d:q.dir,ta:q.ta};break}}if(!g){const r=adopt(k,null);if(r)g={x:r.x,z:r.z,d:r.dir,ta:r.ta}}}
      if(g&&Math.hypot(g.x-u.x,g.z-u.z)<40){u.gx=g.x;u.gz=g.z;u.hoT=u.gT=now()}if(g&&g.d!=null)u.dir=g.d;else if(o.dir!=null)u.dir=num(o.dir);if(g&&g.ta!=null)u.ta=g.ta}
    u.lgx=u.x;u.lgz=u.z;u.lgT=simT;LHt=-1;for(const D of P)if(D.on){D.remote.delete(u.id);D.fading.delete(u.id)}R.units.push(u);setRoute(u,R,via);if(o.take){u.hold=true;if(R===ME&&DRVwant&&DRVwant.id===o.keep&&now()-DRVwant.t<8000){DRVwant=null;setTimeout(()=>{if(DRV||ME.dead)return;SEL=[u.id];enterDrive()},30)}}if(o.rally){u.goRally=true;u.flee=true}if((o.march||o.rally)&&typeof o.lock!=='number')u.march=true;if(typeof o.lock==='number'){u.lock=o.lock;u.hold=true;u.siege=false;u.ftgt=null;const t=unitById(o.lock);u.lockK=t?t.type:null}return}
  const id=uid++,at=type==='fuze'&&o?toPt(o.at):null,via=(type==='atli'||type==='ucak'||type==='balon'||UNITS[type].yol==='kara')&&o&&Array.isArray(o.via)?o.via.slice(0,48).map(toPt).filter(Boolean):null;
  const U=UNITS[type],a=castlePos(from),b=castlePos(R.seat);let pts;
  if(at)pts=[a,at];
  else if(type==='gemi'&&o&&Array.isArray(o.start)&&toPt(o.start))pts=shipPath(toPt(o.start),clamp(num(o.via)|0,0,3),R.seat,false);
  else if(type==='denizalti'||type==='gemi')pts=seaPath(from,R.seat);
  else if(type==='ucak')pts=RWY[from]?[RWY[from].a,RWY[from].b]:[a,b];
  else if(U.yol==='kara')pts=landSafe(detour(via&&via.length?[a,...via,b]:(landRoute(from,R.seat,id)||[a,b]),P[from]?P[from].towers:[]));
  else if(type==='atli')pts=via&&via.length?roundPath([a,...via,b],12):riderPath(from,R.seat,id);
  else if(type==='balon'&&via&&via.length)pts=roundPath([a,via[0],b],40);
  else pts=[a,b];
  const toGate=!at&&(U.yol==='kara'||type==='atli')&&pts.length>1;if(toGate)pts[pts.length-1]=gateApproach(R.seat,pts[pts.length-2]);
  const path=polyPath(pts);
  const u={id,type,from,path,s:0,hp:UNITS[type].hp,x:0,z:0,bomb:0,cd:0,end:path.len-(toGate?1+id%3:type==='balon'?2:type==='denizalti'?22:7+id%5),lane:((id*7)%5-2)*.85,lx:0,lz:0,vx:0,vz:0};u.x=path.pts[0].x;u.z=path.pts[0].z;R.units.push(u);
  if(type==='gemi'&&o&&o.hp)u.hp=clamp(num(o.hp,U.hp),1,U.hp);
  if(type==='ucak'){const ln=runOk(o)||runFor(from,R.seat),dx=Math.cos(ln[2]),dz=Math.sin(ln[2]),h=RUN_L/2;u.ln=ln;u.bp=runPts(ln);const v0={x:ln[0]-dx*(h+95),z:ln[1]-dz*(h+95)},rw=RWY[from],st=rw?{x:rw.b.x+(rw.b.x-rw.a.x)/rw.len*40,z:rw.b.z+(rw.b.z-rw.a.z)/rw.len*40}:a;
    let pre=[];try{pre=skyRoute(st,v0,foesOf(from).filter(q=>q!==R.seat||Math.hypot(castlePos(q).x-v0.x,castlePos(q).z-v0.z)>60)).slice(0,-1)}catch(e){pre=[]}
    u.via=[...pre,v0,{x:ln[0]-dx*h,z:ln[1]-dz*h},{x:ln[0]+dx*(h+100),z:ln[1]+dz*(h+100)}];u.vb=pre.length+1;u.lane=0}
  if(type==='ucak'&&o&&o.hp)u.hp=clamp(num(o.hp,U.hp),1,U.hp);
  if(type==='gemi'){let e=path.len-20;for(let q=0;q<path.len;q+=2){const p=pointOn(path,q);if(Math.hypot(p.x-b.x,p.z-b.z)<80){e=q;break}}u.end=e}
  if(type==='ucak'){u.ph=RWY[from]?'roll':'fly';u.spd=0;u.nb=0;u.dropT=0;u.hd=Math.atan2(pts[1].x-pts[0].x,pts[1].z-pts[0].z);u.alt=RWY[from]?heightAt(u.x,u.z)+1.3:28;const H=RWY[from]&&hangOf(from);if(H){const pk=!!(o&&o.pk);u.x=u.px=pk?H.px:H.x;u.z=u.pz=pk?H.pz:H.z;u.dir=u.hd;u.gate=pk?.5:0}}     // it starts from inside its hangar, nose to the doors
  if(type==='fuze'){const e=path.pts[path.pts.length-1];u.tx=e.x;u.tz=e.z;u.y0=Math.max(heightAt(a.x,a.z),0)+KH+1.8;if(o&&typeof o.lock==='number')u.lockT=o.lock}
  if(type==='balon'||type==='fuze')R.airSeen++;
}
// ---------- orders ----------
// soldiers, riders, balloons, ships and submarines can be picked out and sent along a drawn line
const CMDABLE=new Set(['piyade','atli','koc','balon','denizalti','gemi','dalgic','drone']);
const naval=t=>t==='gemi'||t==='denizalti';
// an enemy submarine runs deep: you only make it out once one of your warships is near it, or it is right off your shore
let seenSh=[],seenT=0;
function subSeen(x,z,from){if(allied(from,ME.seat))return true;const t=now();if(t-seenT>400){seenT=t;seenSh=myUnits().filter(c=>c.type==='gemi')}
  return seenSh.some(c=>Math.hypot(c.x-x,c.z-z)<34)||(!ME.dead&&(c=>Math.hypot(c.x-x,c.z-z)<72)(castlePos(ME.seat)))}
function landNear(x,z,r){let best=null,bd=1e9;for(let a=0;a<6.28;a+=.2)for(let k=3;k<=r;k+=2){const X=x+Math.cos(a)*k,Z=z+Math.sin(a)*k;if(shoreOf(X,Z)>WL+2){if(k<bd){bd=k;best={x:X,z:Z}}break}}return best}
// where a submarine's line first runs from the sea onto someone else's land: the divers go ashore exactly there
// a base's own island: not the neutral middle strip, the plaza or the far shore
const homeLand=(x,z)=>outerD(x,z)<-4&&(DUEL?Math.abs(x)>DMID+8:Math.hypot(x,z)>RC+8);
function coastCross(from,pts){let wet=null;
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(l/1.5));
    for(let k=0;k<=n;k++){const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n,land=shoreOf(x,z)>WL+.6;
      if(!land){wet={x,z,i};continue}if(wet&&!allied(seatAt(x,z),from)&&homeLand(x,z))return{W:wet,L:{x,z}}}}return null}
function setRoute(u,D,pts){
  const eOrig=pts[pts.length-1];     // what the player picked: the submarine sails only to the shore, but its divers go on to this
  // a submarine given no route of its own (just a target) does not land in front of the enemy's bridge: it sails round to a quiet stretch of the
  // enemy island's coast, beside or behind the castle, away from the way it came, and puts its frogmen ashore there
  if(u.type==='denizalti'&&pts.length<=2){const S=seatAt(eOrig.x,eOrig.z);if(S!==u.from&&!allied(S,u.from)&&P[S]){const c=castlePos(S),h=castlePos(u.from),back=Math.atan2(c.z-h.z,c.x-h.x);let best=null,bv=-1e9;
    for(let k=0;k<24;k++){const a=k/24*Math.PI*2;let r=CH+8,land=null;for(;r<120;r+=2){const x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(shoreOf(x,z)<WL-1){land={x:c.x+Math.cos(a)*(r+7),z:c.z+Math.sin(a)*(r+7),r};break}}
      if(!land||seatAt(land.x,land.z)!==S&&Math.hypot(land.x-c.x,land.z-c.z)>110)continue;let da=Math.abs(((a-back)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);const v=(Math.PI-da)*14-land.r*.35-(roadDist(c.x+Math.cos(a)*(land.r-6),c.z+Math.sin(a)*(land.r-6))<14?60:0)-(Math.abs(land.x)<RC+14||Math.abs(land.z)<RC+14?40:0);
      if(v>bv){bv=v;best=land}}
    if(best)pts=[best,{x:c.x+(best.x-c.x)*.35,z:c.z+(best.z-c.z)*.35}]}}
  let cc=null;if(u.type==='denizalti'){cc=coastCross(u.from,[{x:u.x,z:u.z},...pts]);if(cc)pts=[...pts.slice(0,Math.max(0,cc.W.i)),{x:cc.W.x,z:cc.W.z}]}     // sail to the spot where the line meets the shore, not past it
  const U=UNITS[u.type],cur={x:u.x,z:u.z},e=u.type==='denizalti'&&eOrig?eOrig:pts[pts.length-1];let p;
  if(naval(u.type))p=roundPath(seaRoute([cur,...pts],u.type==='denizalti'),u.type==='denizalti'?10:18);
  else if(U.yol==='kara'){p=tidyRoute([cur,...pts]);if(p&&p.length>2){const r=roundPath(p,7);if(r.every(q=>canStand(u,q.x,q.z)))p=r}}     // soft bends wherever the ground allows
  else if(U.yol==='su'){p=roundPath([cur,...pts],8);
    // riders swim only a bridge's length from land: a longer crossing goes round by land and bridges instead
    if(u.type==='atli'){const q=polyPath(p);let deep=false;for(let k=0;k<=q.len&&!deep;k+=3){const o=pointOn(q,k);if(shoreOf(o.x,o.z)<-RIDE_SEA)deep=true}
      if(deep){const t=tidyRoute([cur,...pts]);p=t&&t.length>=2?t:[cur,{x:cur.x+.01,z:cur.z}];if(D===ME&&u.from===ME.seat&&now()-lockTipT>4000){lockTipT=now();tip(TL('Akıncılar açık denize fazla açılamaz, kıyıdan dolaşıyorlar','Raiders cannot go far out to open sea, they go round by the coast'))}}}}
  else p=[cur,...pts];
  if(p)p=p.filter(q=>q&&isFinite(q.x)&&isFinite(q.z));
  if(!p||p.length<2)p=[cur,{x:cur.x+.01,z:cur.z}];
  if(Math.hypot(p[0].x-cur.x,p[0].z-cur.z)>.6)p.unshift(cur);     // never a jump to the start of the route
  u.path=polyPath(p);u.s=0;u.end=u.path.len;u.off=false;u.reS=false;u.tgt=null;u.cmd=true;u.wtry=0;u.lx=u.lz=0;u.ox=u.oz=0;u.rs=null;u.goRally=false;
  const foe=D.seat!==u.from&&!allied(D.seat,u.from),c=castlePos(D.seat);
  let tw=null,bd=naval(u.type)?26:12;if(foe&&Math.hypot(c.x-e.x,c.z-e.z)>CH+3)for(const t of tgts(D)){const d=Math.hypot(t.x-e.x,t.z-e.z)-(t.st?7:0);if(d<bd){bd=d;tw=t}}     // a hangar is wide: a line that ends at its doors means the hangar
  u.ftgt=tw;u.siege=foe&&Math.hypot(c.x-e.x,c.z-e.z)<(naval(u.type)?40:20);
  u.aim=foe&&(tw||u.siege)?{x:e.x,z:e.z}:null;u.hold=!(tw||u.siege);
  if(u.type==='gemi'&&foe&&!u.aim&&D.ysState&&DOCK[D.seat]&&Math.hypot(DOCK[D.seat].land.x-e.x,DOCK[D.seat].land.z-e.z)<30){u.aim={x:e.x,z:e.z};u.hold=false}     // sent at the enemy shipyard: shell it
  if(u.type==='denizalti'&&foe&&!u.siege&&shoreOf(e.x,e.z)>.5){u.spot={x:e.x,z:e.z};u.spT=tw;u.hold=false;u.aim=null}else if(u.type==='denizalti')u.spot=null;     // a submarine sent at a spot on land puts its frogmen ashore to walk there
  if(u.siege&&!naval(u.type)&&!tw){u.end=Math.max(0,u.path.len-(5.5+u.id%5));u.lane=((u.id*7)%5-2)*.85}
  if(u.type==='koc'&&tw){for(let q=0;q<=u.path.len;q+=1.5){const r=pointOn(u.path,q);if(Math.hypot(r.x-tw.x,r.z-tw.z)<=TANK_R-2.5){u.end=q;break}}}
  if(u.type==='gemi'&&u.aim){u.end=u.path.len;for(let q=0;q<=u.path.len;q+=2){const r=pointOn(u.path,q);if(Math.hypot(r.x-u.aim.x,r.z-u.aim.z)<=SHIP_STAND){u.end=q;break}}}   // stop as soon as the guns reach
  if(u.type==='denizalti'){const q=u.path.pts[u.path.pts.length-1],l=cc?cc.L:landNear(q.x,q.z,shoreOf(e.x,e.z)>-9?46:SUB_LAND);     // land the divers only when the line ends at a shore, never out in open sea
    u.land=l&&seatAt(l.x,l.z)===D.seat&&homeLand(l.x,l.z)?l:null;u.hold=!(foe&&u.land)}
}
// a finished bomber waits at the head of its runway, a finished warship at its dock, until they are sent
function parkPlane(D){const r=RWY[D.seat],H=hangOf(D.seat);if(!r||!H)return;if(D.units.some(u=>u.type==='ucak'&&u.from===D.seat&&!u.done))return;const dx=H.ux,dz=H.uz,x=H.x,z=H.z;
  D.units.push({id:uid++,type:'ucak',from:D.seat,path:polyPath([{x,z},{x:x+.01,z}]),s:0,hp:UNITS.ucak.hp,x,z,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0,ph:'back',hd:Math.atan2(dx,dz),dir:Math.atan2(dx,dz),gate:0,alt:heightAt(x,z)+1.3,spd:0,nb:0,dropT:0})}
function parkShip(D,type){const L0=LAUNCH[D.seat],p=L0.park,a=DOCK[D.seat].ang,ca=Math.cos(a),sa=Math.sin(a);
  // berths side by side off the dock, then a second row further out: a new ship never parks inside one already waiting there
  const taken=(x,z)=>D.units.some(u=>naval(u.type)&&!u.done&&Math.hypot((u.path?pointOn(u.path,u.end).x:u.x)-x,(u.path?pointOn(u.path,u.end).z:u.z)-z)<11);let q=p;
  for(const[o,f]of[[-10,0],[10,0],[-24,0],[24,0],[-10,16],[10,16],[-24,16],[24,16],[0,30],[-17,30],[17,30]]){const x=p.x+o*ca+f*sa,z=p.z-o*sa+f*ca;if(shoreOf(x,z)<-5&&!taken(x,z)){q={x,z};break}}
  const path=polyPath([L0.st,L0.mid,q]);
  D.units.push({id:uid++,type,from:D.seat,path,s:0,hp:UNITS[type].hp,x:L0.st.x,z:L0.st.z,bomb:0,cd:0,end:path.len,lane:0,lx:0,lz:0,vx:0,vz:0,hold:true,cmd:true})}
// ---------- training and the muster field ----------
const TQ=[];let tqT=0,homeTipT=0;
function popOf(seat){let n=0;for(const D of P){if(!D.on)continue;
  if(local(D)){for(const u of D.units)if(u.from===seat&&POP[u.type]&&!u.done&&!u.ret&&u.hp>0&&u.fall==null)n+=POP[u.type]}
  else for(const o of D.remote.values())if(o.from===seat&&POP[o.type]&&!(o.fl&2))n+=POP[o.type]}
  if(seat===ME.seat)for(const k of TQ)n+=POP[k];return n}
function trainBuy(k){
  if(ME.dead)return;const U=UNITS[k];
  if(popOf(ME.seat)+POP[k]>POP_CAP){tip(EN?`Army is full (${POP_CAP}). Send troops out or lose some first.`:`Ordu dolu (${POP_CAP}). Önce birlik gönder.`);return}
  if(TQ.length>=10){tip(TL('Eğitim sırası dolu (10)','Training queue is full (10)'));return}
  if(ME.money<U.cost){tip(TL('Altının yetmiyor','Not enough gold'));return}
  ME.money-=U.cost;if(!TQ.length)tqT=TRAIN[k];TQ.push(k);
  tip(EN?`${U.ad} in training (${TRAIN[k]} s), then waits on the muster field`:`${U.ad} eğitiliyor (${TRAIN[k]} sn), sonra birlik alanında bekler`)}
function trainTick(dt){if(!TQ.length)return;if(ME.dead){TQ.length=0;return}tqT-=dt;if(tqT>0)return;const k=TQ.shift();muster(ME,k);if(TQ.length)tqT=TRAIN[TQ[0]]}
// spots on the muster field: a close grid, nearest the middle first. Each soldier takes a spot clear of the room every
// other one needs (a horse or a tank needs far more than a man), so nobody stands inside anybody and the crowd never jostles
const SLOTO=(()=>{const o=[];for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++){const x=(i+(j&1)*.5)*1.6,z=j*1.39;if(Math.hypot(x,z)<=19)o.push({x,z})}return o.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))})();
const SLR={piyade:1,atli:3,koc:3.4,balon:4.1,dalgic:1,drone:1.8};
const slotAt=(s,k)=>{const R=RALLY[s],o=SLOTO[clamp(k|0,0,SLOTO.length-1)];return{x:R.x+o.x,z:R.z+o.z}};
function toSlot(D,u){const air=t=>t==='balon'||t==='drone',me=SLR[u.type]||1,taken=[];
  for(const o of D.units)if(o!==u&&o.rs!=null&&o.from===D.seat&&!o.done&&air(o.type)===air(u.type))taken.push([SLOTO[o.rs]||SLOTO[0],SLR[o.type]||1,o.rs]);
  let k=-1;for(let i=0;i<SLOTO.length&&k<0;i++){const c=SLOTO[i];let ok=true;for(const[q,r,ki]of taken)if(ki===i||Math.hypot(q.x-c.x,q.z-c.z)<me+r){ok=false;break}if(ok)k=i}
  if(k<0){const used=new Set(taken.map(t=>t[2]));k=0;while(used.has(k)&&k<SLOTO.length-1)k++}     // a full field: the next free spot, even if tight
  setRoute(u,D,[slotAt(D.seat,k)]);u.rs=k;u.hold=true}
function muster(D,k,was){
  const R0=RALLY[D.seat],gq=gateNear(D.seat,R0.x,R0.z),st=was?{x:was.x,z:was.z}:{x:gq.x+(Math.random()-.5)*1.5,z:gq.z+(Math.random()-.5)*1.5},U=UNITS[k];     // out through the gate facing the muster field
  const u={id:uid++,type:k,from:D.seat,path:polyPath([st,{x:st.x+.01,z:st.z}]),s:0,hp:was?clamp(was.hp,1,U.hp):U.hp,x:st.x,z:st.z,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0};
  u.lgx=u.kx=u.x;u.lgz=u.kz=u.z;u.lgT=u.kt=simT;D.units.push(u);toSlot(D,u);if(D===ME)SES.para()}
function atRally(){const out={drone:[],atli:[],koc:[],balon:[]};for(const u of ME.units)if(u.from===ME.seat&&u.rs!=null&&out[u.type]&&!u.done&&u.hp>0&&u.fall==null)out[u.type].push(u);for(const k in out)out[k].sort((a,b)=>b.hp/UNITS[b.type].hp-a.hp/UNITS[a.type].hp);return out}
// a unit handed to another screen is drawn on here, where it stood, until that screen's first report of it comes in
// where a unit is really being drawn: a balloon's eased spot is only kept for a moment after it changes hands, and an old one left lying about must never be used
const shownAt=u=>u.gx!=null&&now()-(u.gT||0)<250&&Math.hypot(u.gx-u.x,u.gz-u.z)<45?{x:u.gx,z:u.gz}:{x:u.x,z:u.z};
let HOQ=[];     // units this screen has just passed on: the others are told, so they keep drawing them until the new screen reports them
function handOff(u,S){const T=P[S];if(!T)return;HOQ.push([u.id,now()]);if(HOQ.length>120)HOQ.shift();if(local(T))return;const{x,z}=shownAt(u);
  T.remote.set(u.id,{id:u.id,type:u.type,from:u.from,x,z,tx:u.x,tz:u.z,vx:0,vz:0,st:now(),sd:Math.random()*1e3,ft:0,pct:u.hp/UNITS[u.type].hp,fl:4,dir:u.dir,ta:u.ta||0,ta2:u.ta2||0,hold:now()+2500,iv:200,B:[{t:now(),x,z,y:null,d:u.dir??null,ta:u.ta||0,ta2:u.ta2||0}]})}
function applyCmd(D,ids,pts,by,rally,lock,lockAt){
  const set=new Set(ids);
  for(const u of D.units){if(!set.has(u.id)||u.from!==by||u.ret||u.done||u.fall!=null||u.hp<=0||!CMDABLE.has(u.type)||u.dove!=null)continue;
    if(rally){if(naval(u.type)||u.type==='ucak')continue;const R=RALLY[by];          // back to the muster field to heal
      if(D.seat===by){setRoute(u,D,[R]);u.goRally=true;u.march=true;u.flee=true;u.foe=null;u.lock=null;continue}
      u.done=true;handOff(u,by);const o={start:[+u.x.toFixed(1),+u.z.toFixed(1)],via:[[R.x,R.z]],hp:Math.round(u.hp),cmd:1,keep:u.id,rally:1,dir:+(u.dir||0).toFixed(2)};
      if(local(P[by]))spawn(P[by],u.type,by,o);else say('send',{to:by,from:by,type:u.type,o});continue}
    const e=pts&&pts[pts.length-1];let S=lockAt!=null&&P[lockAt]&&P[lockAt].on&&!P[lockAt].dead?lockAt:e?seatAt(e.x,e.z):D.seat;const T=P[S];
    if(!T||!T.on||T.dead||(S!==by&&allied(S,by))||(!local(T)&&T.gone))S=D.seat;
    if(u.type==='ucak'){           // bombers fly the drawn line and drop their load over the base they cross
      if(!pts)continue;
      if(u.ph==='park'){if(S===by||S===D.seat&&allied(S,by)){if(by===ME.seat)tip(TL('Uçağın yolunu düşman üssünün üstünden geçecek şekilde çiz','Draw the bomber\'s line across an enemy base'));continue}
        u.done=true;const o={via:pts.slice(0,48).map(p=>[Math.round(p.x),Math.round(p.z)]),hp:Math.round(u.hp)};if(local(P[S]))spawn(P[S],'ucak',by,o);else say('send',{to:S,from:by,type:'ucak',o});continue}
      if(S===D.seat&&u.ph!=='roll'){u.via=pts.slice(0,48).map(p=>({x:p.x,z:p.z}));u.wi=0;if(u.ph==='home'||u.ph==='land'||u.ph==='bomb')u.ph='fly'}continue}
    if(!pts){setRoute(u,D,[{x:u.x+.01,z:u.z}]);u.hold=true;u.ftgt=null;u.siege=false;u.aim=null;continue}
    if(S===D.seat){setRoute(u,D,pts);if(lock==null){u.march=true;u.foe=null;u.atk=false;u.lock=null;if(S===by)u.flee=true}if(lock!=null){u.lock=lock;u.hold=true;u.siege=false;u.ftgt=null;u.rp2=3;const t=unitById(lock);u.lockK=t?t.type:null}continue}
    u.done=true;handOff(u,S);const o={start:[+u.x.toFixed(1),+u.z.toFixed(1)],via:pts.map(p=>[Math.round(p.x),Math.round(p.z)]),hp:Math.round(u.hp),cmd:1,keep:u.id,lock,march:lock==null?1:0,dir:+(u.dir||0).toFixed(2),alt:u.type==='drone'&&u.alt!=null?+u.alt.toFixed(1):undefined,ammo:u.type==='balon'?u.ammo??BAL_AMMO:undefined};
    if(local(P[S]))spawn(P[S],u.type,by,o);else say('send',{to:S,from:by,type:u.type,o})}
}
// balloons drift apart a little every moment, softly, instead of being shoved in jumps (which made them swap places)
// drones never melt into one another: a little spacing all round, and each one keeps to its own height band
function droneSep(D,dt){const B=[];for(const u of D.units)if(u.type==='drone'&&u.fall==null&&!u.done&&!u.drive)B.push(u);if(B.length<2)return;const f=Math.min(1,dt*4);
  for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j];let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);const dy=(b.alt??0)-(a.alt??0);if(Math.abs(dy)>2.2||d>=2.6)continue;if(d<.05){const q=(a.id*2.39)%6.28;dx=Math.cos(q)*.05;dz=Math.sin(q)*.05;d=.05}
    const k=(2.6-d)/d*.5*f;a.x-=dx*k;a.z-=dz*k;b.x+=dx*k;b.z+=dz*k}}
// how high something flying has to be to clear what stands below: the castle walls and keep, towers, trees, the shipyard sheds
const CLRC=new Map();let clrT=0;
function clearAt(x,z){if(now()-clrT>6000){CLRC.clear();clrT=now()}const cx=Math.floor(x/4),cz=Math.floor(z/4),key=cx*10007+cz;let v=CLRC.get(key);if(v!=null)return v;v=-1e9;const X=cx*4+2,Z=cz*4+2;
  for(const o of obstacles()){if(o.sea)continue;if(o.cs!=null){const c=castlePos(o.cs),a=CANG[o.cs],dx=X-c.x,dz=Z-c.z,m=Math.max(Math.abs(dx*Math.cos(a)+dz*Math.sin(a)),Math.abs(-dx*Math.sin(a)+dz*Math.cos(a)));if(m<CH+4)v=Math.max(v,heightAt(c.x,c.z)+(m<K_IN+4?KH+3.4:9.6))}
    else{const r=(o.tree?(o.cr||2.5):o.r||1)+3;if(Math.abs(X-o.x)>r||Math.abs(Z-o.z)>r)continue;v=Math.max(v,heightAt(o.x,o.z)+(o.h||4))}}
  CLRC.set(key,v);return v}
function balloonSep(D,dt){const B=[];for(const u of D.units)if(u.type==='balon'&&u.fall==null&&!u.done)B.push(u);if(B.length<2)return;const f=Math.min(1,dt*3);
  for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j];let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.05){const q=(a.id*2.39)%6.28;dx=Math.cos(q)*.05;dz=Math.sin(q)*.05;d=.05}if(d>=8.2)continue;const k=(8.2-d)/d*(d<5?.5:.3)*f;
    a.x-=dx*k;a.z-=dz*k;b.x+=dx*k;b.z+=dz*k;a.lx=clamp(a.lx-dx*k,-5,5);a.lz=clamp(a.lz-dz*k,-5,5);b.lx=clamp(b.lx+dx*k,-5,5);b.lz=clamp(b.lz+dz*k,-5,5)}}
// warships and submarines never sit inside one another
function navalSep(D,dt){
  const all=[];for(const E of P){if(!E.on)continue;for(const o of E.units)if(naval(o.type)&&o.fall==null&&!o.done&&o.dove==null)all.push(o);if(!local(E))for(const o of E.remote.values())if(naval(o.type)&&!(o.fl&2))all.push({x:o.tx,z:o.tz,type:o.type,moving:!(o.fl&4)})}
  for(const u of D.units){if(!naval(u.type)||u.fall!=null||u.dove!=null||u.done)continue;let px=0,pz=0,under=false;
    const go=u.moving!==false&&u.s<u.end,h=go?pointOn(u.path,u.s+4):null,hx=h?h.x-u.x:0,hz=h?h.z-u.z:0,hl=Math.hypot(hx,hz)||1;
    for(const o of all){if(o===u)continue;const m=(u.type==='gemi'?6.5:3.6)+(o.type==='gemi'?6.5:3.6),dx=u.x-o.x,dz=u.z-o.z,d=Math.hypot(dx,dz);
      if(d>=m+6)continue;
      if(u.type!==o.type){if(u.type==='denizalti'&&d<m+2)under=true;continue}     // a submarine slips under a warship instead of bumping it
      const oGo=o.moving!==false&&(o.s==null||o.s<o.end);
      if(!go&&oGo)continue;                          // a ship lying still is never shoved by one going past
      if(go&&(hx*-dx+hz*-dz)/hl>0&&d<m+5){const side=(hx*-dz-hz*-dx)>0?-1:1;px+=-hz/hl*side*2.2;pz+=hx/hl*side*2.2}   // something ahead: steer round it
      if(d<m){if(d<.05){px+=(u.id%2?1:-1)*m;continue}const k=(m-d)/d*(go&&!oGo?1.6:1);px+=dx*k;pz+=dz*k}}
    u.under=under;
    let ax=-(u.ox||0)*dt*.12+px*Math.min(1,dt*2.5),az=-(u.oz||0)*dt*.12+pz*Math.min(1,dt*2.5);
    if(shoreOf(u.x+ax,u.z+az)>-3){ax*=.2;az*=.2}
    u.ox=clamp((u.ox||0)+ax,-18,18);u.oz=clamp((u.oz||0)+az,-18,18);u.x+=ax;u.z+=az}
}
// a warship that has sunk its target sails on to the nearest enemy, or home by sea if none is left
function shipPath(st,via,to,home){
  const a=rear(via),b=rear(to),pts=[st,a];if(via!==to){if(DUEL)pts.push(...lane(a,b));else if(SX[via]!==SX[to]&&SZ[via]!==SZ[to])pts.push({x:b.x,z:a.z});pts.push(b)}
  if(home)pts.push(DOCK[to].sea);else{const c=castlePos(to);let t=0;while(t<1&&shoreOf(lerp(b.x,c.x,t),lerp(b.z,c.z,t))<-2)t+=.02;pts.push({x:lerp(b.x,c.x,t),z:lerp(b.z,c.z,t)})}
  return roundPath(pts,48);
}
function shipOn(O,fallen,hp,x,z){
  const foes=P.filter(p=>p.on&&!p.dead&&p!==O&&p.seat!==fallen&&!allied(p.seat,O.seat)).sort((a,b)=>{const A=castlePos(a.seat),B=castlePos(b.seat);return Math.hypot(A.x-x,A.z-z)-Math.hypot(B.x-x,B.z-z)});
  if(foes.length){const R=foes[0],o={start:[Math.round(x),Math.round(z)],via:fallen,hp:Math.round(hp)};if(local(R))spawn(R,'gemi',O.seat,o);else say('send',{to:R.seat,from:O.seat,type:'gemi',o});if(O===ME)tip((EN?`Ship heading for ${R.name}`:`Gemi ${R.name} üstüne gidiyor`));return}
  const back=polyPath(shipPath({x,z},fallen,O.seat,true));
  O.units.push({id:uid++,type:'gemi',from:O.seat,path:back,s:0,hp:clamp(hp,1,UNITS.gemi.hp),x,z,bomb:0,cd:0,end:back.len,ret:true});
}
function comeHome(O,type,fallen,s,hp,x,z,hd,alt,ammo,kid){
  if(O.dead||!UNITS[type])return;
  if(type==='gemi'&&x!=null){shipOn(O,clamp(fallen|0,0,3),hp,x,num(z));return}
  if(type==='fuze'||type==='dalgic'&&x==null)return;
  if(type==='ucak'){const f=castlePos(clamp(fallen|0,0,3)),c=castlePos(O.seat),X=x!=null?num(x,f.x):f.x,Z=x!=null?num(z,f.z):f.z;     // a bomber whose target fell simply flies home and lands
    O.units.push({id:uid++,type:'ucak',from:O.seat,path:polyPath([{x:X,z:Z},{x:X+.01,z:Z}]),s:0,hp:clamp(hp,1,UNITS.ucak.hp),x:X,z:Z,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0,ph:'home',hd:Math.atan2(c.x-X,c.z-Z),alt:PALT,spd:UNITS.ucak.sp,nb:12,dropT:0,t2:0});{const q=O.units[O.units.length-1];if(Number.isFinite(hd))q.hd=hd;if(Number.isFinite(alt))q.alt=clamp(alt,8,PALT+6);if(Number.isFinite(kid)&&!O.units.some(v=>v!==q&&v.id===kid))q.id=kid}return}
  const p=pathFor(type,O.seat,fallen),at=clamp(s,0,p.len),pts=[pointOn(p,at)];
  for(let i=p.pts.length-1;i>=0;i--)if(p.c[i]<at)pts.push(p.pts[i]);
  // soldiers whose target is gone go back to their own muster field and wait there for new orders: no gold comes back with them
  if(POP[type]&&RALLY[O.seat]){const R=RALLY[O.seat],st=x!=null?{x,z:num(z)}:pts[0],via=UNITS[type].yol==='kara'?(()=>{const w=pts.slice(1).filter((q,i)=>i%2===0).slice(0,40);return[...w,R]})():[R];
    spawn(O,type,O.seat,{cmd:1,rally:1,start:[Math.round(st.x),Math.round(st.z)],via:(x!=null?[R]:via).map(q=>[Math.round(q.x),Math.round(q.z)]),hp:Math.round(hp),ammo:type==='balon'&&Number.isFinite(ammo)?ammo:undefined});if(O===ME&&now()-(homeTipT||0)>6000){homeTipT=now();tip(TL('Hedef düştü: askerlerin birlik alanına dönüyor','Target fallen: your troops are marching back to the muster field'))}return}
  const back=polyPath(x!=null?(UNITS[type].yol==='kara'?(nav({x,z:num(z)},castlePos(O.seat))||[{x,z:num(z)},castlePos(O.seat)]):[{x,z:num(z)},castlePos(O.seat)]):pts);pts[0]=back.pts[0];
  O.units.push({id:uid++,type,from:O.seat,path:back,s:0,hp:clamp(hp,1,UNITS[type].hp),x:pts[0].x,z:pts[0].z,bomb:0,cd:0,end:back.len,ret:true});
}
const CASTLE_PAY=.5;
function damageCastle(R,d,x,z){
  if(local(R)&&!R.dead&&!TUT&&d>0){const c=castlePos(R.seat),by=foeNear(R,c.x,c.z,55)??(R.lastBy!=null&&!allied(R.lastBy,R.seat)?R.lastBy:null);if(by!=null){const A0=R.cacc||(R.cacc={});A0[by]=(A0[by]||0)+Math.min(d,R.hp)*CASTLE_PAY;if(A0[by]>=10){const m=Math.floor(A0[by]);A0[by]-=m;spoils(by,m,c.x,c.z)}}}
  R.hp=Math.max(0,R.hp-d);castleHit(R,x,z,d);
  if(R.hp<=0&&!R.dead)eliminate(R);
}
const KILL_BONUS=300;
// whoever brings a castle down is paid for it: split between the sides whose troops stood at its walls, or the last one to shell it
function killBonus(R){if(!local(R))return;const c=castlePos(R.seat),sh={};let n=0;
  for(const u of R.units){if(u.done||u.hp<=0||allied(u.from,R.seat)||!P[u.from]||P[u.from].dead)continue;if(Math.hypot(u.x-c.x,u.z-c.z)<45){sh[u.from]=(sh[u.from]||0)+1;n++}}
  if(!n&&R.lastBy!=null&&P[R.lastBy]&&!allied(R.lastBy,R.seat)){sh[R.lastBy]=1;n=1}
  for(const k in sh){const amt=Math.round(KILL_BONUS*sh[k]/n),O=P[k];if(local(O))payBonus(O,amt,R);else say('bonus',{to:+k,amt,from:R.seat})}}
function payBonus(O,amt,R){O.money+=amt;if(O===ME){tip(EN?`Castle destroyed! +${amt} gold`:`Kale yıkıldı! +${amt} {au}`);SES.para();setTimeout(()=>SES.para(),180)}}
function eliminate(R){
  if(!R.dead)try{killBonus(R)}catch(e){}
  R.dead=true;R.hp=0;R.deadAt=now();{const C=csOf(R);C[8]=1;for(let i=0;i<8;i++)C[i]=C[i]>.2?Math.min(1,C[i]+.45+Math.random()*.2):.12+Math.random()*.12;R.ach=[0,0,0,0];ARCHD=true;R.msState=0;const c=castlePos(R.seat);fxAt(R,c.x,c.z,'yikil')}     // the keep falls; what was fought over is a ruin, the rest stands scarred
  // the fight at the walls goes on after the keep falls: defenders and attackers locked in combat finish it; anyone with nobody to fight goes home (see simDefender)
  R.units=R.units.filter(u=>!u.ret&&u.hp>0&&!u.done&&u.type!=='denizalti');
  if(local(R))try{avenge(R)}catch(e){oops(e)}
  // the towers do not vanish with the keep: they stand on, silent and scorched, as the castle's ruins do
  for(const t of R.towers)t.dead=true;
  if(R.bot&&local(R))say('dead',{s:R.seat});if(R===ME){say('dead',{s:R.seat});const left=P.filter(p=>p.on&&!p.dead).length+1;finish(TL('Kalen yıkıldı','Your castle fell'),(EN?`You placed ${left}.`:`${left}. oldun.`),true)}
  else tip((EN?`${R.name} is out!`:`${R.name} elendi!`));
  checkEnd();
}
// the fallen castle's own soldiers don't stand about in the ruins: after a moment they march on whoever brought it down
function avenge(R){const c=castlePos(R.seat),sh={};
  for(const u of R.units){if(u.done||u.hp<=0||u.from===R.seat||allied(u.from,R.seat)||!P[u.from]||P[u.from].dead)continue;if(Math.hypot(u.x-c.x,u.z-c.z)<45)sh[u.from]=(sh[u.from]||0)+1}
  let K=null,n=0;for(const k in sh)if(sh[k]>n){n=sh[k];K=+k}
  const alive=s=>s!=null&&P[s]&&P[s].on&&!P[s].dead&&s!==R.seat&&!allied(s,R.seat);
  if(!alive(K))K=alive(R.lastBy)?R.lastBy:null;
  if(K==null){let bd=1e9;for(const O of P)if(alive(O.seat)){const q=castlePos(O.seat),d=Math.hypot(q.x-c.x,q.z-c.z);if(d<bd){bd=d;K=O.seat}}}
  if(K==null)return;
  setTimeout(()=>{try{if(!R.dead||!alive(K))return;
    const ids=R.units.filter(u=>u.from===R.seat&&!u.done&&!u.ret&&u.hp>0&&u.fall==null&&POP[u.type]&&!u.drive).map(u=>u.id);if(!ids.length)return;
    const kc=castlePos(K);applyCmd(R,ids,[{x:Math.round(kc.x),z:Math.round(kc.z)}],R.seat);
    if(R===ME)tip(EN?`Your remaining troops march on ${P[K].name}!`:`Kalan askerlerin ${P[K].name} üstüne yürüyor!`);
    else if(K===ME.seat)tip(EN?`${R.name}'s surviving army is coming for you!`:`${R.name} kalesinin kalan askerleri sana saldırıyor!`)}catch(e){oops(e)}},2500)}
function checkEnd(){
  if(ended||ME.dead)return;
  if(P.every(p=>!p.on||p.dead||allied(p.seat,ME.seat)))finish(TL('ZAFER','VICTORY'),P.some(p=>p.on&&!p.dead&&p!==ME)?TL('İttifakınız ayakta kaldı.','Your alliance stands.'):TL('Son ayakta kalan kule senin.','Yours is the last tower standing.'),false);
}
function finish(a,b,watch){ended=true;dropMatch();$('aeTitle').textContent=a;$('aeText').textContent=b;$('aeWatch').hidden=!watch;$('arenaEnd').hidden=false}

// ---------- sound ----------
const floats=[],marks=[];
// loudness follows how close the noise is to your own castle: your base is loud, the far side of the map a whisper
function nearHome(x,z){const c=castlePos(ME.seat),d=Math.hypot(x-c.x,z-c.z),k=clamp(1.12-d/165,0,1);return k*k}
// you only hear what is on screen: louder the closer the camera, panned left or right with where it is
const sv3=new THREE.Vector3();
function sndAt(x,z){sv3.set(x,Math.max(heightAt(x,z),0)+1,z);const dist=camera.position.distanceTo(sv3);sv3.project(camera);if(sv3.z>1||Math.abs(sv3.x)>1.08||Math.abs(sv3.y)>1.08)return null;return{v:clamp(1.25-dist/240,0,1),p:clamp(sv3.x,-1,1)*.6}}
function fxAt(D,x,z,kind){
  if(BIRDS&&kind!=='tufek'&&kind!=='mg'&&kind!=='vur'&&kind!=='cup')gullScare(x,z,75);const q=sndAt(x,z);if(!q||q.v<.04)return;const f=SES[kind==='vur'?'darbe':kind];
  if(f)f.call(SES,q.v,q.p);
}
// how much of the picture is sea, and how close: 0 when no water is in sight
const SEA_PTS=[[.5,.5],[.2,.3],[.8,.3],[.2,.75],[.8,.75],[.5,.15],[.5,.88],[.08,.5],[.92,.5]];
function seaOnScreen(){let n=0,m=0,dsum=0;for(const[a,b]of SEA_PTS){const p=worldAt(a*innerWidth,b*innerHeight);if(!p)continue;m++;if(shoreOf(p.x,p.z)<WL-1&&!onBridge(p.x,p.z)){n++;dsum+=Math.hypot(p.x-camera.position.x,p.z-camera.position.z)+camera.position.y}}
  if(!n)return 0;return clamp(n/Math.max(m,1)*1.6,0,1)*clamp(1.3-dsum/n/300,.15,1)}
// the land war: wreckage still burning out in no-man's land, black smoke climbing over the field
const KFIRE=[];
function ambience(){
  if(KARA)for(const f of KFIRE){if(Math.random()<.55){const y=heightAt(f.x,f.z)+.6;puff(f.x+(Math.random()-.5)*1.5,y+1,f.z+(Math.random()-.5)*1.5,2.4,4.5,.16,2.2,.5);if(Math.random()<.6)flame(f.x,y,f.z,1.3,.35)}}
  let horse=0,water=0,swim=0,ship=0,wp=0,drn=0;
  for(const D of P){
    if(!D.on)continue;
    const lo=local(D);for(const u of lo?D.units:D.remote.values()){
      if(u.type==='drone'){const q=sndAt(u.x,u.z);if(q)drn=Math.max(drn,q.v);continue}if(u.type!=='atli'&&u.type!=='gemi')continue;const mv=lo?u.moving&&!u.atk&&!u.done&&u.hp>0:Math.hypot(u.tx-u.x,u.tz-u.z)>.4;if(!mv)continue;const q=sndAt(u.x,u.z),v=q?q.v:0;if(v<.05)continue;
      // in water nobody's hooves sound: a horse swims with deep sloshing strokes, a diver or a soldier with lighter ones, a ship pushes a wash ahead of it
      const wet=heightAt(u.x,u.z)<.3&&!onBridge(u.x,u.z);if(u.type==='gemi'){ship=Math.max(ship,v);continue}
      if(wet){if(u.type==='atli')water=Math.max(water,v);else swim=Math.max(swim,v);wp=q.p}else if(u.type==='atli')horse=Math.max(horse,v)}}
  if(horse>.06||water>.06)SES.motor(Math.max(horse,water));if(ship>.08)SES.dalga(ship*.7);if(drn>.06)SES.dron(drn);     // a raider's engine, a ship's wash, a drone's buzz: nobody swims noisily any more
  // the sea itself: waves breaking now and then on the shores
  {const w=seaOnScreen();if(w>.08&&Math.random()<.12)SES.dalga((.28+Math.random()*.15)*w)}
  SES.int=clamp(ME.units.length/14,.12,1);
}
// ---------- simulation ----------
// a shell-hole is hard going: deeper means slower, and climbing out is slower still
function drag(u,dt){
  if(u.type==='koc'&&heightAt(u.x,u.z)<.1){if(Math.random()<dt*7)splash(u.x+(Math.random()-.5)*3,u.z+(Math.random()-.5)*3,1.1);if(Math.random()<dt*1.5)fxAt(ME,u.x,u.z,'dalga');return .6}     // wading the shallows: spray, and slow going
  if(u.type==='koc'){let rk=null,rd=1e9;for(const p of PROPS){if(!p.alive||!p.k.startsWith('rock')||Math.abs(p.x-u.x)>5||Math.abs(p.z-u.z)>5)continue;const d=Math.hypot(p.x-u.x,p.z-u.z);if(d<p.s*.95+1.6&&d<rd){rd=d;rk=p}}
    if(rk){rk.grind=(rk.grind||0)+dt;const need=.35+rk.s*.45;const y=heightAt(rk.x,rk.z)+rk.s*.6;
      if(Math.random()<dt*7)burst(rk.x,y,rk.z,2,['#8f8a7c','#6e6a60','#b0aa98'],3,.6,.16);if(Math.random()<dt*3)puff(u.x,heightAt(u.x,u.z)+.6,u.z,1.2,1.3,.55,.5,.6);if(Math.random()<dt*2.5)fxAt(ME,rk.x,rk.z,'vur');
      u.strain=1;if(rk.grind>=need){breakProp(rk,u.x,u.z);OBST=null;crater(rk.x,rk.z,rk.s*.9);quake=Math.max(quake,DRV&&DRV.u===u?.6:0);fxAt(ME,rk.x,rk.z,'gemiVur');return .5}
      return Math.max(.55,.85-rk.s*.1)}
    u.strain=0;logCrush(u);crownTouch(u);midPoleKnock(u);const b=bumpAt(u.x,u.z);if(b>.15){if(Math.random()<dt*2)puff(u.x,heightAt(u.x,u.z)+.5,u.z,1,1.2,.6,.4,.5);return Math.max(.7,1-b*.2)}}
  const d=sunk(u.x,u.z);if(d<.05){u.pd=0;return 1}
  const out=d<(u.pd||0);u.pd=d;
  if(Math.random()<dt*3)boom(u.x,.4,u.z,.7,'#9a8468');
  return Math.max(.15,(out?.7:1)/(1+d*(u.type==='koc'?1.5:.9)));
}
// whatever goes off, everyone under it is hurt: men, vehicles and ships, on any land, in the middle, on the way home, the side that set it off too (a little less)
const lowNow=o=>!flies(UNITS[o.type])||altOf(o)-Math.max(heightAt(o.x,o.z),0)<5;
function areaOn(E,x,z,r,dmg,by,tw,skip){
  for(const o of E.units){if(o.done||o.hp<=0||o.fall!=null||o.dove!=null||skip&&!skip(o)||!lowNow(o))continue;const R=r+(naval(o.type)?3:o.type==='koc'||o.type==='ucak'?1.4:0),d=Math.hypot(o.x-x,o.z-z);if(d>=R)continue;
    const mine=by!=null&&(o.from===by||allied(o.from,by));o.hp-=dmg*(1-d/R*.45)*(mine?.6:1)*(o.type==='denizalti'?.5:1);if(by!=null){const h=E.seat===by||allied(by,E.seat);o.hitBy=by;o.byHome=h;o.fk=!h}}
  if(tw)for(const t of E.towers.slice()){const d=Math.hypot(t.x-x,t.z-z);if(d>=r)continue;t.hp-=tw*(1-d/r*.6);t.shake=.3;if(t.hp<=0){explode(t.x,t.z,2);crater(t.x,t.z,3.6);removeTower(E,t)}}}
// the same blast for the units the other lands (and the other players' screens) are running: the middle belongs to nobody, so its crowd is spread over all of them
function areaRest(D0,x,z,r,dmg,by,tw){let far=false;
  for(const E of P){if(!E.on||E===D0)continue;if(local(E)){areaOn(E,x,z,r,dmg,by,tw);continue}if(far)continue;
    for(const o of E.remote.values())if(!(o.fl&2)&&Math.abs(o.x-x)<r+9&&Math.abs(o.z-z)<r+9){far=true;break}
    if(!far&&tw)for(const t of E.towers)if(Math.hypot(t.x-x,t.z-z)<r){far=true;break}}
  if(far)say('patla',{x:+x.toFixed(1),z:+z.toFixed(1),r:+r.toFixed(1),d:Math.round(dmg),b:by,t:Math.round(tw||0),s:ME.seat})}
function onBlast(m){const x=num(m.x),z=num(m.z),r=clamp(num(m.r),0,14),b=m.b==null?null:clamp(num(m.b)|0,0,3);if(Math.abs(x)>VIEW||Math.abs(z)>VIEW)return;for(const E of P)if(E.on&&local(E))areaOn(E,x,z,r,clamp(num(m.d),0,200),b,clamp(num(m.t),0,200))}
function blast(D,x,z,r,towerDmg,castleDmg,from,unitDmg){
  hitWorld(x,z,r);
  // an explosion hurts everyone under it: the side that set it off only a little (friendly fire), never its own castle or runway
  hurtArchers(D,x,z,r+3,Math.max(unitDmg||0,towerDmg*.4));hurtLauncher(D,x,z,towerDmg*.6);
  for(const t of D.towers.slice()){const d=Math.hypot(t.x-x,t.z-z);if(d>=r)continue;t.hp-=towerDmg*(1-d/r*.6);t.shake=.3;if(t.hp<=0){explode(t.x,t.z,2);crater(t.x,t.z,3.6);removeTower(D,t)}}
  if(unitDmg){areaOn(D,x,z,r,unitDmg*1.15,from,0);areaRest(D,x,z,r,unitDmg*1.15,from,towerDmg)}
  if(towerDmg&&D.rwState===2&&RWY[D.seat]){const w=RWY[D.seat],dx=x-w.c.x,dz=z-w.c.z;      // bombs and missiles crack a runway open; badly cracked, no plane can take off until it is mended
    if(Math.abs(dx*w.ux+dz*w.uz)<w.len/2+r*.6&&Math.abs(-dx*w.uz+dz*w.ux)<5+r*.6){const was=rwBad(D);D.rwHp=Math.max(0,(D.rwHp==null?RW_HP:D.rwHp)-towerDmg*.8);markBuilt(D);
      if(D===ME){if(!was&&rwBad(D))tip(TL('Pistin ağır hasarlı! Uçak kalkamaz: Yapı → Pist ile onar.','Your runway is badly damaged! No plane can take off: repair it under Build → Runway.'));else if(now()-(rwTipT||0)>5000){rwTipT=now();tip(TL('Pistin vuruluyor!','Your runway is being hit!'))}}}}
  if(towerDmg&&D.rwState===2&&!D.hgDown){const H=hangOf(D.seat);if(H){const dx=x-H.x,dz=z-H.z,a=Math.max(0,Math.abs(dx*H.ux+dz*H.uz)-7.5),b=Math.max(0,Math.abs(-dx*H.uz+dz*H.ux)-8.8),d=Math.hypot(a,b);if(d<r*.8){if(from!=null&&from!==D.seat)D.lastBy=from;const v=hgHpOf(D)-towerDmg*(1-d/r*.6);hitHang(D);D.hgHp=v;D.hgShake=.4;if(v<=0)hangDown(D)}}}
  if(towerDmg&&D.ysState&&DOCK[D.seat]){const L0=DOCK[D.seat].land;if(Math.hypot(L0.x-x,L0.z-z)<r+7){D.ysHp=(D.ysHp==null?YS_HP:D.ysHp)-towerDmg*.8;markBuilt(D);     // the shipyard can be shelled to pieces too
    if(D.ysHp<=0)wreckYard(D);else if(D===ME&&now()-(ysTipT||0)>5000){ysTipT=now();tip(TL('Tersanen vuruluyor!','Your shipyard is being hit!'))}}}
  const c=castlePos(D.seat);if(castleDmg&&Math.hypot(c.x-x,c.z-z)<12){if(from!=null&&from!==D.seat)D.lastBy=from;damageCastle(D,castleDmg,x,z)}
}
// the hangar and the shipyard are targets like any tower: whoever can knock down a tower can knock them down too
const HG_HP=360,YS_HP=300;let ysTipT=0,hgTipT=0;const hgHpOf=D=>D.hgDown?0:D.hgHp==null?HG_HP:D.hgHp;
function structs(D){if(!D.STR){const mk=(st,x,z,top,on,get,set)=>({st,type:'yapi',lvl:1,x,z,top,on,get hp(){return on()?get():0},set hp(v){if(on())set(v)}});D.STR=[];
    const H=hangOf(D.seat),dk=DOCK[D.seat];
    if(H)D.STR.push(mk('hg',H.x,H.z,5.4,()=>D.rwState===2&&!D.hgDown,()=>hgHpOf(D),v=>{if(v<hgHpOf(D))hitHang(D);D.hgHp=v}));
    if(dk&&!KARA)D.STR.push(mk('ys',dk.land.x,dk.land.z,5,()=>D.ysState>0,()=>D.ysHp==null?YS_HP:D.ysHp,v=>{D.ysHp=v;markBuilt(D)}))}
  return D.STR}
function tgts(D){const a=D.towers.slice();for(const t of structs(D))if(t.hp>0)a.push(t);return a}
const liveT=(D,t)=>t.st?t.hp>0:D.towers.includes(t);
function hitHang(D){markBuilt(D);if(D===ME&&now()-hgTipT>5000){hgTipT=now();tip(TL('Hangarın vuruluyor!','Your hangar is being hit!'))}}
function hangDown(D){if(D.hgDown)return;const H=hangOf(D.seat);if(!H)return;D.hgDown=true;D.hgHp=0;markBuilt(D);const hd=Math.atan2(H.ux,H.uz);
  explode(H.x,H.z,3);boom(H.x,4,H.z,7,'#ff7a2a');boom(H.x+H.ux*4,3,H.z+H.uz*4,4,'#ffe08a');wreckOf(102,H.x,0,H.z,hd,0);fxAt(D,H.x,H.z,'yikil');quake=Math.max(quake,.7);
  for(const u of D.units)if(u.type==='ucak'&&u.from===D.seat&&!u.done&&u.hp>0&&u.fall==null&&Math.hypot(u.x-H.x,u.z-H.z)<17&&(u.alt||0)<heightAt(u.x,u.z)+4){u.hp=0;const by=D.lastBy;if(by!=null)u.hitBy=by}     // the bomber inside burns with it
  if(D.hg){D.hg=null;if(D===ME)tip(TL('Hangar yıkıldı, içindeki uçak da gitti! Yapı → Pist ile onar.','The hangar is gone, and the bomber in it! Repair it under Build → Runway.'))}
  else if(D===ME)tip(TL('Hangarın yıkıldı! Uçak kalkamaz: Yapı → Pist ile onar.','Your hangar was destroyed! No plane can fly: repair it under Build → Runway.'));
  if(D!==ME&&!allied(D.seat,ME.seat)&&D.on)tip(TL(`${D.name} hangarı yıkıldı!`,`${D.name}'s hangar is down!`));
  const by=foeNear(D,H.x,H.z,70)??(D.lastBy!=null&&!allied(D.lastBy,D.seat)?D.lastBy:null);if(by!=null)spoils(by,45,H.x,H.z)}
const strGone=(D,t)=>{if(t.st==='hg')hangDown(D);else if(D.ysState)wreckYard(D)};
function wreckYard(D){const L0=DOCK[D.seat].land;D.ysState=0;D.ysWreck=now();D.yard=null;D.ysHp=YS_HP;markBuilt(D);explode(L0.x,L0.z,3);boom(L0.x,3,L0.z,6,'#ff7a2a');burst(L0.x,2,L0.z,22,['#6b4a2a','#3b2d24','#8f8a7c','#ff9a30'],12,1.4,.32);fxAt(D,L0.x,L0.z,'yikil');
  if(D===ME)tip(TL('Tersanen yıkıldı! Yapı → Tersane ile yeniden kur.','Your shipyard was destroyed! Rebuild it under Build → Shipyard.'));else if(!allied(D.seat,ME.seat)&&D.on)tip(TL(`${D.name} tersanesi yıkıldı!`,`${D.name}'s shipyard is down!`))}
const FF=.2,RW_HP=420;let rwTipT=0;
const rwHpOf=D=>D.rwHp==null?RW_HP:D.rwHp,rwBad=D=>D.rwState===2&&(rwHpOf(D)<=RW_HP*.25||!!D.hgDown),rwNeed=D=>rwHpOf(D)<RW_HP||hgHpOf(D)<HG_HP,rwCost=D=>Math.max(10,Math.round(90*(1-rwHpOf(D)/RW_HP)+60*(1-hgHpOf(D)/HG_HP)));
function repairRunway(D){if(D.rwState!==2||D.rwFix||!rwNeed(D)||D.money<rwCost(D))return false;D.money-=rwCost(D);D.rwFix=true;D.rwHp=Math.min(rwHpOf(D),RW_HP*(D.hgDown?.35:.8));markBuilt(D);hire(D);return true}
// work away from the towers: building the runway or the shipyard, mending the runway, building a ship. The castle's own workers walk out to do it
// a place in the yard's own measure (x across, z out to sea) as a spot on the map, and what to face there
function yardSpot(seat,x,z,fx,fz){const d=DOCK[seat],c=Math.cos(d.ang),n=Math.sin(d.ang),w=(a,b)=>[d.land.x+a*c+b*n,d.land.z-a*n+b*c],p=w(x,z),q=w(fx,fz);return{x:p[0],z:p[1],fx:q[0],fz:q[1]}}
function jobOf(D,id){
  if(id==='rw'){const w=RWY[D.seat];if(!w||!(D.rwState===1||D.rwFix))return null;const H=hangOf(D.seat);if(D.rwState===1||D.hgDown)return{job:'rw',x:H.x,z:H.z,bt:1,n:6,spot:k=>{const sd=k%2?-1:1,a=[-4.8,-4.8,.2,.2,5,5][k%6],p=b=>[H.x+H.ux*a-H.uz*b,H.z+H.uz*a+H.ux*b],q=p(sd*9.7),f=p(sd*8);return{x:q[0],z:q[1],fx:f[0],fz:f[1]}}};
    return{job:'rw',x:w.c.x,z:w.c.z,bt:1,n:6,spot:k=>{const S=SITES[D.seat],cr=S&&S.cr&&S.cr.filter(m=>m.visible&&m.userData.c),m=cr&&cr.length?cr[k%cr.length].userData.c:null;if(m){const b=k*2.1;return{x:m.x+Math.cos(b)*2.6,z:m.z+Math.sin(b)*2.6,fx:m.x,fz:m.z}}const a=(k%3-1)*15,sd=k>2?-1:1;return{x:w.c.x+w.ux*a+w.uz*8.6*sd,z:w.c.z+w.uz*a-w.ux*8.6*sd,fx:w.c.x+w.ux*a,fz:w.c.z+w.uz*a}}}}
  if(id==='cs'){if(!D.cfix)return null;const G=gates(D.seat),c=castlePos(D.seat),C=csOf(D),S=SEGC[D.seat]||[];return{job:'cs',x:c.x,z:c.z,bt:1,n:4,spot:k=>{let w=-1,wv=.01;for(let i=0;i<8;i++)if(C[i]>wv&&(i+k)%2===0){wv=C[i];w=i}const q=G[k%4];if(w>=0&&S[w]){const dx=S[w].x-c.x,dz=S[w].z-c.z,l=Math.hypot(dx,dz)||1;return{x:S[w].x+dx/l*3.5,z:S[w].z+dz/l*3.5,fx:S[w].x,fz:S[w].z}}return{x:q.x+(q.x-c.x)*.25,z:q.z+(q.z-c.z)*.25,fx:c.x,fz:c.z}}}}
  if(id==='yd'){if(!D.yard||D.ysState!==2||!LAUNCH[D.seat])return null;const L0=LAUNCH[D.seat],st=L0.st,dx=L0.mid.x-st.x,dz=L0.mid.z-st.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;     // the shipwrights stand round the new hull on the slipway and hammer at it
    return{job:'yd',x:st.x,z:st.z,bt:1,n:4,spot:k=>yardSpot(D.seat,0,-6.6,-7,5),deck:k=>[[-4.15,.6,-7,.6],[-4.15,8.4,-7,8.4],[-1.2,4.6,-7,4.6],[-4.15,4.4,-7,4.4]][k%4]}}
  if(id==='ms'){if(D.msState!==1)return null;const G=gates(D.seat),c=castlePos(D.seat);return{job:'ms',x:c.x,z:c.z,bt:1,n:2,spot:k=>{const q=G[k%4];return{x:c.x+(q.x-c.x)*.62,z:c.z+(q.z-c.z)*.62,fx:c.x,fz:c.z}}}}
  if(id==='pw'){const w=D.pw;if(!w)return null;let ex,ez,fx,fz;     // public works: the castle's workers walk out and rebuild a bridge or the plaza themselves
    if(w.k==='br'||w.k==='nb'){const b=w.k==='br'?DBR[w.i]:w.b,c=castlePos(D.seat),e=Math.hypot(b.a.x-c.x,b.a.z-c.z)<Math.hypot(b.b.x-c.x,b.b.z-c.z)?b.a:b.b,o=e===b.a?b.b:b.a,l=Math.hypot(o.x-e.x,o.z-e.z)||1;ex=e.x-(o.x-e.x)/l*1.2;ez=e.z-(o.z-e.z)/l*1.2;fx=e.x+(o.x-e.x)/l*4;fz=e.z+(o.z-e.z)/l*4}
    else{const c=castlePos(D.seat),l=Math.hypot(c.x,c.z)||1;ex=c.x/l*17;ez=c.z/l*17;fx=0;fz=0}
    return{job:'pw',x:ex,z:ez,bt:1,n:3,spot:k=>{const a=(k-1)*2.4,px=-(fz-ez),pz=fx-ex,pl=Math.hypot(px,pz)||1;return{x:ex+px/pl*a,z:ez+pz/pl*a,fx,fz}}}}
  if(id==='ys'){const d=DOCK[D.seat];if(D.ysState!==1)return null;const L0=d.land,sa=Math.sin(d.ang),ca=Math.cos(d.ang);
    return{job:'ys',x:L0.x,z:L0.z,bt:1,n:3,spot:k=>yardSpot(D.seat,0,-6.6,0,4),deck:k=>[[-2.2,2.5,-4.4,2.5],[2.1,6.5,0,8.5],[5.2,.4,6.6,-1]][k%3]}}
  return null}
const JOBS=['rw','ys','ms','cs','pw','yd'];
function jobRate(D,id){if(TUT)return id==='cs'?4:99;let k=0;for(const u of D.units)if(u.type==='isci'&&u.site===id&&(u.atk||u.wk)&&u.hp>0)k++;return Math.min(1,k/(id==='rw'?4.8:2.4))}
// missiles and crashes can also wreck the shared fountain and built bridges
let noHW=false;const SIM_DT=.05;
// stone does not go at the first blow: the plaza and every bridge take a beating, crack and smoke, and fall only when worn through
const WHP={plaza:130,span:85,duel:85,wood:45},wear={};
function wearDown(key,max,dmg,x,z,y){const left=(wear[key]??max)-dmg;wear[key]=left;if(left<=0)return true;
  const f=1-left/max;burst(x,y+1,z,10+f*14|0,['#8f8a7c','#6e6a60','#b0ab9c'],7,1.1,.3);for(let i=0;i<1+f*3;i++)puff(x+(Math.random()-.5)*5,y+1,z+(Math.random()-.5)*5,2,2.6,.55,1.2,.9);quake=Math.max(quake,.4+f*.6);
  if(f>.45&&now()-(wearTipT||0)>6000){wearTipT=now();tip(TL('Taş çatlıyor: biraz daha vurulursa yıkılacak!','The stone is cracking: a few more hits and it falls!'))}return false}
let wearTipT=0;
function hitWorld(x,z,r){if(noHW)return;const dmg=10+r*5;
  if(false){if(Math.hypot(x,z)<Math.max(6,r+2.5)){if(wearDown('plaza',WHP.plaza,dmg,x,z,1.5))breakFountain()}else for(let s=0;s<4;s++){if(spanDown[s])continue;const t=(x*SX[s]+z*SZ[s])/Math.SQRT2,q=Math.abs(x*SZ[s]-z*SX[s])/Math.SQRT2;if(t>9&&t<26&&q<r+4.7){if(wearDown('span'+s,WHP.span,dmg,x,z,1.5))breakSpan(s)}}}     // a hit on one bridge wears only that bridge; only the fountain itself, worn through, brings the whole plaza down
  if(HB)DBR.forEach((b,i)=>{if(!b.down&&segD(x,z,b)<r+1.5&&wearDown('duel'+i,b.wood?WHP.wood:DUEL?WHP.duel:130,dmg,x,z,1.5)){b.hit={x,z};breakDuelBridge(i)}});
  for(const b of bridges.slice())if(segD(x,z,b)<r+1.5&&wearDown('br'+(b.id??bridges.indexOf(b)),WHP.wood,dmg,x,z,1.3)){b.hit={x,z};breakBridge(b)}
}
// soldiers keep clear of each other, and fight any enemy they run into
// a unit anywhere on the map by id: the real one where this screen runs it, else the last snapshot of it
function unitById(id){for(const D of P){if(!D.on)continue;if(local(D)){const u=D.units.find(o=>o.id===id);if(u)return u}else{const o=D.remote.get(id);if(o&&!(o.fl&2))return farOf(D,o,id)}}return null}
// where a soldier may set foot: foot soldiers keep to land and bridges, riders may swim a bridge's length out to sea
const RIDE_SEA=1e9;     // the raider is a hovercraft: open sea is as good as land to it
const deepAt=(x,z)=>shoreOf(x,z)<-1.2&&!onDeckFixed(x,z)&&!bridges.some(b=>segD(x,z,b)<3.6);
function canStand(u,x,z){const Y=UNITS[u.type].yol;if(u.type==='dalgic'||Y==='hava')return true;const s=shoreOf(x,z);if(u.type==='atli')return s>-RIDE_SEA;
  return s>(u.type==='koc'?2.2:.4)||onDeckFixed(x,z)||bridges.some(b=>segD(x,z,b)<3)}
// the tapped enemy is down: hold the ground where the fight ended
// the target the player picked is gone: go straight on to the nearest enemy of the same kind close by
function relock(u,D){const was=u.lockK;u.lockK=null;if(!was||u.type==='gemi')return false;let best=null,bd=u.type==='balon'?55:48;     // a warship shells only what the player picked
  for(const o of u.from===D.seat?near4(D):D.units){if(o.type==='isci'||o.type!==was&&!fighter(u.type)&&u.type!=='balon'||o.hp<=0||o.done||o.ret||o.fall!=null||o.dove!=null||allied(o.from,u.from)||!canLock(u.type,o))continue;
    if(fighter(u.type)&&naval(o.type)!==naval(was))continue;const d=Math.hypot(o.x-u.x,o.z-u.z)+(u.type==='balon'&&naval(o.type)!==naval(was)?20:0);if(d<bd){bd=d;best=o}}
  if(!best)return false;u.lock=best.id;u.lockK=best.type;u.hold=true;u.siege=false;u.ftgt=null;u.rp2=0;u.foe=null;u.stuck=0;return true}
function standHere(u){u.path=polyPath([{x:u.x,z:u.z},{x:u.x+.01,z:u.z}]);u.s=0;u.end=0;u.off=false;u.reS=false;u.hold=true;u.siege=false;u.ftgt=null;u.rs=null}
// Each land runs its own list of units, and a raider that chases somebody home, or a bomber passing over on its way back, stays in the list it came from.
// The guns used to look only through their own land's list, so such a visitor could ride up to the walls and nobody fired. Now every gun, marksman, balloon and soldier looks through all of them.
// One that another player's screen is running is stood in for by a FarU: it reads like a unit, and whatever is taken off its health is sent to the screen that runs it
const FARQ=new Map();let farT=0;
class FarU{constructor(E,o,id){this.E=E;this.o=o;this.id=id;this.remote=true;this.lost=0}
  get x(){return this.o.tx}get z(){return this.o.tz}set x(v){}set z(v){}get type(){return this.o.type}get from(){return num(this.o.from,this.E.seat)}get dir(){return this.o.dir}
  get alt(){return this.o.y??(this.o.type==='drone'?DRONE_ALT:28)}get balt(){return this.o.type==='balon'&&this.o.y!=null?this.o.y:20}get y(){return this.o.y}
  get gone2(){return !!(this.o.fl&2)||this.E.remote.get(this.id)!==this.o}get done(){return this.gone2}get fall(){return this.gone2?1:null}
  get hp(){return this.gone2?0:Math.max(1,(this.o.pct||.1)*UNITS[this.o.type].hp)}
  set hp(v){const d=this.hp-v;if(!(d>0)||this.gone2)return;const k=this.E.seat+':'+this.id,q=FARQ.get(k)||{to:this.E.seat,id:this.id,d:0,by:null};q.d+=d;FARQ.set(k,q);this.q=q}
  set hitBy(s){if(this.q)this.q.by=s}set byHome(v){}set fk(v){}set kb(v){}set kx(v){}set kz(v){}set foe(v){if(v&&this.q)this.q.a=v.id}set hitT(v){}set byT(v){}}
const farOf=(E,o,id)=>o.fu&&o.fu.E===E&&o.fu.id===id?o.fu:(o.fu=new FarU(E,o,id));
function farFlush(dt){if((farT-=dt)>0||!FARQ.size)return;farT=.15;const by=new Map();for(const q of FARQ.values()){if(!by.has(q.to))by.set(q.to,[]);by.get(q.to).push([q.id,Math.round(q.d*10)/10,q.by??-1,q.a??0])}FARQ.clear();for(const[to,h]of by)for(let i=0;i<h.length;i+=60)say('isabet',{to,h:h.slice(i,i+60)})}
function onFar(m){const D=P[num(m.to,-1)];if(!D||!local(D)||!Array.isArray(m.h))return;for(const q of m.h.slice(0,80)){if(!Array.isArray(q))continue;const u=D.units.find(o=>o.id===q[0]);if(!u||u.done||u.hp<=0||u.fall!=null)continue;const by=num(q[2],-1);if(P[by]&&(by===u.from||allied(by,u.from)))continue;
  u.hp-=clamp(num(q[1]),0,400);if(P[by]){u.hitBy=by;u.byHome=by===D.seat;u.fk=by!==D.seat}if(q[3]&&!u.foe&&!u.flee&&!u.drive&&fighter(u.type)&&u.type!=='isci'){const e=unitById(num(q[3]));if(e&&!allied(e.from,u.from))u.foe={id:q[3],ref:e,x:e.x,z:e.z,from:e.from,type:e.type}}}}
// everyone who is not this land's friend and is anywhere near it. Its own list always counts; the others are gone through a few times a second
function near4(D){if(TUT)return D.units;const c=castlePos(D.seat),R=KARA?150:175;if(!D.eyes||simT-(D.eyT??-9)>.12){D.eyT=simT;const L0=D.eyes=[],seen=new Set(D.units.map(u=>u.id));
    for(const E of P){if(!E.on||E===D)continue;if(local(E)){for(const u of E.units)if(!seen.has(u.id)&&!allied(u.from,D.seat)&&u.type!=='isci'&&u.type!=='fuze'&&Math.abs(u.x-c.x)<R&&Math.abs(u.z-c.z)<R){seen.add(u.id);L0.push(u)}}
      else for(const[id,o]of E.remote)if(!seen.has(id)&&!(o.fl&2)&&o.type!=='isci'&&o.type!=='fuze'&&!allied(num(o.from,E.seat),D.seat)&&UNITS[o.type]&&Math.abs(o.tx-c.x)<R&&Math.abs(o.tz-c.z)<R&&!(now()-(o.drvT||0)<700)&&now()-(o.st||0)<2500){seen.add(id);L0.push(farOf(E,o,id))}}}
  if(!D.eyes.length)return D.units;return D.units.concat(D.eyes.filter(u=>!u.done&&u.hp>0&&!u.drive))}
// a visitor brought down here is paid for to the side whose gun did it
const ours=(D,u)=>{if(!D.units.includes(u)&&D.seat!==u.from){u.hitBy=D.seat;u.byHome=false;u.fk=true}};
const lowPlane=u=>u.type==='ucak'&&(u.alt||28)-Math.max(heightAt(u.x,u.z),0)<24;     // low enough for a rifle: a bomber that comes in over the towers is fired at by the marksmen too
function scanFoes(D){
  const all=[];
  for(const E of P){for(const o of E.units)if(o.hp>0&&!o.ret&&!o.done&&o.fall==null&&!(o.emerge>0)&&o.dove==null&&(fighter(o.type)||naval(o.type)||(o.ph==='park'||o.ph==='turn')&&o.type==='ucak'))all.push({id:o.id,ref:o,x:o.x,z:o.z,from:o.from,type:o.type,nav:naval(o.type)});
    if(!local(E))for(const[k,o]of E.remote)if(!(o.fl&2)&&(fighter(o.type)||naval(o.type)))all.push({id:k,ref:farOf(E,o,k),x:o.tx,z:o.tz,from:o.from,type:o.type,nav:naval(o.type)})}
  const tnow=now();
  for(const u of D.units){if(u.ret||u.fall!=null||!fighter(u.type)){u.foe=null;continue}
    u.vx=u.vz=0;
    if(u.lock!=null){const e=all.find(q=>q.id===u.lock);if(e&&!allied(e.from,u.from)&&Math.hypot(e.x-u.x,e.z-u.z)<160){u.foe=e;continue}u.lock=null;if(!relock(u,D))standHere(u);else continue}   // a target the player tapped
    // an order to go somewhere is obeyed: on the way they leave the fight and only take up arms again once there
    if(u.flee){if(u.s<u.end-.5&&u.hp>0){u.foe=null;u.atk=false;continue}u.flee=false}     // sent back home or to a spot on its own ground: it breaks off the fight and goes, fighting again only once there
    let bump=0;if(u.march){if(u.s<u.end-.5)bump=4.5;else u.march=false}
    // at home soldiers go for raiders they see; out on a march they only fight what they bump into
    let best=bump||(u.type==='isci'?6:u.from===D.seat?(u.rs!=null?28:22)+(u.type==='koc'?6:0):u.type==='koc'?TANK_R+4:7),f=null;for(const e of all){if(allied(e.from,u.from)||(e.nav&&u.type!=='dalgic')||(u.ign===e.id&&tnow<u.ignT))continue;const d=Math.hypot(e.x-u.x,e.z-u.z);if(d<best){best=d;f=e}}
    u.foe=f}
  // balloons drift apart from each other instead of stacking up in one spot
  const n=D.units.length;
  for(let i=0;i<n;i++){const a=D.units[i];if(!fighter(a.type)||a.ret)continue;const ra=a.type==='koc'?2.7:a.type==='atli'?2.2:.95;
    for(let j=i+1;j<n;j++){const b=D.units[j];if(!fighter(b.type)||b.ret)continue;const m=ra+(b.type==='koc'?2.7:b.type==='atli'?2.2:.95),dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||.01;
      if(d<m){const k=(m-d)/d*5;a.vx-=dx*k;a.vz-=dz*k;b.vx+=dx*k;b.vz+=dz*k;
        if((a.type==='koc'||b.type==='koc'||a.type==='atli'||b.type==='atli'||d<m*.6)&&!a.road&&!b.road){const h=(m-d)/d*.25,ax=a.x-dx*h,az=a.z-dz*h,bx=b.x+dx*h,bz=b.z+dz*h;if(canStand(a,ax,az)){a.x=ax;a.z=az}if(canStand(b,bx,bz)){b.x=bx;b.z=bz}}}}}     // big bodies are pushed apart outright, never left overlapping
  // foes don't melt into each other either: a knight striking a ram stands at its nose, not inside it
  const BR=t=>t==='koc'?3.1:t==='atli'?2.2:1;
  for(const a of D.units){if(!fighter(a.type)||a.ret||a.fall!=null||a.type==='balon'||a.type==='isci')continue;const ra=BR(a.type);
    for(const e of all){if(e.nav||e.type==='balon'||e.type==='isci'||allied(e.from,a.from))continue;const dx=e.x-a.x,dz=e.z-a.z;if(Math.abs(dx)>6||Math.abs(dz)>6)continue;const m=ra+BR(e.type),d=Math.hypot(dx,dz)||.01;
      if(d<m){const k=(m-d)/d*6;a.vx-=dx*k;a.vz-=dz*k;if(a.type==='atli'||e.type==='atli'||a.type==='koc'||e.type==='koc'){const h=(m-d)/d*.5,nx=a.x-dx*h,nz=a.z-dz*h;if(canStand(a,nx,nz)){a.x=nx;a.z=nz;a.shT=simT}}}}}
}
// frogmen throw smoke grenades in front of guns that cover their way in; nothing in the smoke can be aimed at
const inSmoke=(D,x,z)=>{const S=D.smk;if(!S||!S.length)return false;for(const q of S)if((x-q.x)**2+(z-q.z)**2<q.r*q.r)return true;return false};
function frogSmoke(D,u,home,dt){
  // each frogman carries two grenades: one goes in front of the first gun covering the way in, the other the moment he is hit
  const hurt=u.php!=null&&u.hp<u.php-.5;u.php=u.hp;if(u.emerge>0||(u.smN||0)>=2)return;
  if(!hurt&&(u.smk=(u.smk||0)-dt)>0)return;if(!hurt)u.smk=.5;if(!hurt&&(D.smkT||(D.smkT={}))[u.from]>D.t)return;
  let th=null,bd=hurt?60:44;for(const t of D.towers){if(t.type==='duvar'||t.type==='hava'||t.type==='roket'||(t.bt>0&&!t.up))continue;const d=Math.hypot(t.x-u.x,t.z-u.z);if(d<bd){bd=d;th=t}}
  if(!th&&Math.hypot(home.x-u.x,home.z-u.z)<(hurt?60:46)){th=home;bd=Math.hypot(home.x-u.x,home.z-u.z)}if(!th)return;
  const k=hurt?Math.min(9,bd*.4):Math.min(16,bd*.55),dx=(th.x-u.x)/bd,dz=(th.z-u.z)/bd,x=u.x+dx*k,z=u.z+dz*k;if(inSmoke(D,x,z))return;
  (D.smkT||(D.smkT={}))[u.from]=D.t+4;u.smN=(u.smN||0)+1;const S=D.smk||(D.smk=[]);
  shell(D,u.x,unitY(UNITS.dalgic,u.x,u.z)+2.2,u.z,x,z,.8,2.5,'frag',(X,Z)=>{S.push({x:X,z:Z,r:12,t:7.5});boom(X,1,Z,2,'#e8e8e8');for(let j=0;j<8;j++)puff(X+(Math.random()-.5)*4,heightAt(X,Z)+1,Z+(Math.random()-.5)*4,4,3,.85,.8,2);fxAt(D,X,Z,'dalga')});
  if(D===ME&&now()-(smTipT||0)>8000){smTipT=now();tip(TL('Balık adamlar sis bombası attı!','Frogmen threw a smoke grenade!'))}
}
let smTipT=0;
function smokeTick(D,dt){const S=D.smk;if(!S||!S.length)return;for(let i=S.length-1;i>=0;i--){const q=S[i];q.t-=dt;if(q.t<=0)S.splice(i,1)}}
// the castle parts follow their damage: collapsing takes a moment, with dust; badly broken parts smoke, and a fallen castle burns
function drawRuin(dt){
  for(let s=0;s<4;s++){const U=CSU[s],D=P[s],S=SEGC[s];if(!U||!D||!S)continue;const C=csOf(D),v=U.uSeg.value;
    const fresh=now()-(D.csT||0)<14000,burning=D.dead&&now()-(D.deadAt||0)<13000;
    for(let i=0;i<9;i++){const tgt=C[i];if(Math.abs(v[i]-tgt)<.002)continue;const up=tgt>v[i];if(up&&tgt-v[i]>.05&&now()-(D.cfxT||0)>1300){D.cfxT=now();fxAt(D,S[i].x,S[i].z,'yikil')}v[i]=up?Math.min(tgt,v[i]+dt*.6):Math.max(tgt,v[i]-dt*.5);
      if(up&&Math.random()<dt*14){const q=S[i];puff(q.x+(Math.random()-.5)*4,q.y*.6,q.z+(Math.random()-.5)*4,2.2,2.4,.82,.6,1.4);if(Math.random()<.3)burst(q.x,q.y*.7,q.z,4,['#8f8a7c','#6e6a60'],6,1,.3)}}
    if(fresh||burning)for(let i=0;i<9;i++){if(C[i]<.55||Math.random()>dt*(burning?2.5:1.2))continue;const q=S[i];puff(q.x+(Math.random()-.5)*3,q.y*(1-C[i]*.8)+1,q.z+(Math.random()-.5)*3,2.6,3.4,.35,1.4,1.2);if(D.dead&&Math.random()<.4)flame(q.x+(Math.random()-.5)*3,q.y*(1-C[i]*.8)+.5,q.z+(Math.random()-.5)*3,1.6,.5)}
    const K=KARCH[s];if(K&&C[8]>.5)K.m.visible=false}}
function drawSmoke(dt){for(const D of P){const S=D.smk;if(!S)continue;for(const q of S){const n=dt*(q.t>2?7:3);for(let j=0;j<n||Math.random()<n-j;j++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*q.r*.85,x=q.x+Math.cos(a)*r,z=q.z+Math.sin(a)*r;puff(x,heightAt(x,z)+.8+Math.random()*2,z,3.5+Math.random()*2.5,3.2,.88+Math.random()*.08,.35,1.6);if(j>8)break}}}}
// nobody walks through a castle: its walls are solid. Anyone who ends up inside its square is put back just outside the nearest wall
// nobody walks through a tower: soldiers, riders and rams step round them (and round walls too, unless marching down the road)
// a man fighting a ram keeps clear of its iron nose: in front he stands off, at the flanks he can close in
function ramGap(u,e){const r=e.ref;if(!r)return 2;const f=r.dir??r.face??0,dx=u.x-r.x,dz=u.z-r.z,l=Math.hypot(dx,dz)||1,c=(Math.sin(f)*dx+Math.cos(f)*dz)/l;return c>.45?3.8:1.9}
// every frame: horses and rams are hard bodies — any two that overlap are pushed apart at once, friend or foe, so heads never pass into heads
function bigSep(D){const R2=t=>t==='atli'?2.15:t==='koc'?2.8:t==='piyade'||t==='dalgic'?.75:0;
  for(const a of D.units){const ra=R2(a.type);if(!ra||a.done||a.fall!=null||a.sink!=null||a.emerge>0)continue;
    for(const O of P){if(!O.on||!local(O))continue;for(const b of O.units){if(b===a)continue;const rb=R2(b.type);if(!rb||b.done||b.fall!=null||b.sink!=null||(rb<1&&ra<1))continue;const m=ra+rb,dx=b.x-a.x,dz=b.z-a.z;if(Math.abs(dx)>m||Math.abs(dz)>m)continue;const d=Math.hypot(dx,dz)||.01;if(d>=m)continue;
      // the smaller body gives way; two equals share the shove
      const ka=ra<rb?1:ra>rb?0:.5,h=(m-d)/d;const ax=a.x-dx*h*ka,az=a.z-dz*h*ka;if(ka&&canStand(a,ax,az)){a.x=ax;a.z=az;a.shT=simT;if(a.lx!=null){a.lx-=dx*h*ka;a.lz-=dz*h*ka}}}}}}
// a tank rolling into a banner pole on a muster field snaps it: the pole lies flat and the tank goes over it. It is set up again later
function poleKnock(u){for(const O of P){if(!O.on)continue;const R=RALLY[O.seat],SG=SITES[O.seat]&&SITES[O.seat].rallyG;if(!R||!SG||!SG.userData.poles||Math.abs(R.x-u.x)>20||Math.abs(R.z-u.z)>20)continue;
  for(let i=0;i<SG.userData.poles.length;i++){const fg=SG.userData.poles[i];if(!fg||fg.userData.down)continue;const x=fg.position.x,z=fg.position.z,dx=x-u.x,dz=z-u.z;if(dx*dx+dz*dz>3.2*3.2)continue;
    poleSmash(fg,x,z)}}midPoleKnock(u)}
// a flag pole a tank runs into snaps: the pole and cloth go to pieces, a splintered stump stays for the rest of the match
function poleSmash(fg,x,z){fg.userData.down=now();if(!mapRx)MAPQ.push([-2,Math.round(x*10),Math.round(z*10)]);const y=heightAt(x,z);for(const c of fg.children)if(c.position.y>.5)c.visible=false;burst(x,y+2.5,z,16,['#8a8f96','#5a5f66','#c9a443'],7,1.6,.2);burst(x,y+4,z,10,[fg.userData.col||'#d33','#eee'],5,1.3,.22);puff(x,y+1,z,1.4,1.4,.6,.5,.5);fxAt(ME,x,z,'vur');
  const st=new THREE.Mesh(new THREE.CylinderGeometry(.05,.07,.6,6),IRONM);st.position.set(0,.5,0);st.rotation.z=.35;fg.add(st);OBST=null}
function midPoleKnock(u){if(!MIDV||!MIDV.pole||MIDV.down)return;const dx=u.x-MID.x,dz=u.z-MID.z;if(dx*dx+dz*dz>2.6*2.6)return;MIDV.down=true;if(!mapRx)MAPQ.push([-1,0,0]);const y=heightAt(MID.x,MID.z);for(const m of MIDV.pole)m.visible=false;burst(MID.x,y+4,MID.z,22,['#5a4630','#8a6440','#ffd84a','#efe3c2'],8,1.8,.24);puff(MID.x,y+1,MID.z,1.8,1.6,.6,.5,.6);fxAt(ME,MID.x,MID.z,'vur');
  const st=new THREE.Mesh(new THREE.CylinderGeometry(.13,.16,1.2,8),new THREE.MeshStandardMaterial({color:'#5a4630',roughness:.9}));st.position.set(MID.x,y+(DUEL?0:.6)+.6,MID.z);st.rotation.x=.2;MIDV.g.add(st)}
function poleUp(){return;     // nothing on the map mends itself: a broken pole stays broken
  if((poleUp.t=(poleUp.t||0)+1)%30)return;for(const O of P){const SG=SITES[O.seat]&&SITES[O.seat].rallyG;if(!SG||!SG.userData.poles)continue;for(const fg of SG.userData.poles){if(!fg||!fg.userData.down||now()-fg.userData.down<40000)continue;const x=fg.position.x,z=fg.position.z;
  if(P.some(D=>D.units.some(u=>u.type==='koc'&&Math.abs(u.x-x)<6&&Math.abs(u.z-z)<6)))continue;fg.userData.down=0;fg.rotation.set(0,0,0);const j=LOGS.findIndex(g=>Math.abs(g.x-x)<.01&&Math.abs(g.z-z)<.01);if(j>=0)LOGS.splice(j,1);OBST=null}}}
function tankCrush(D){for(const u of D.units){if(u.type!=='koc'||u.done||u.fall!=null||u.moving===false||u.drive)continue;logCrush(u);crownTouch(u);
  for(const p of PROPS){if(!p.alive||Math.abs(p.x-u.x)>5||Math.abs(p.z-u.z)>5)continue;const d=Math.hypot(p.x-u.x,p.z-u.z);
    if(!p.k.startsWith('rock')){if(d<3.5+(p.k.startsWith('pine')&&4.1*p.s*(p.ay||1)<3.3?1.5*p.s*(p.ax||1):0)){breakProp(p,u.x,u.z);OBST=null}continue}
    if(d<p.s*1.05+1.6&&Math.random()<.15)burst(p.x,heightAt(p.x,p.z)+p.s*.8,p.z,2,['#8f8a7c','#6e6a60'],3,.4,.15)}     // a rock under the tracks: it climbs over, grinding and slipping a little
    poleKnock(u)}}
function towerOut(D){if(!D.towers.length)return;
  for(const u of D.units){if(u.done||u.fall!=null||u.ret)continue;const own=allied(u.from,D.seat),Y=UNITS[u.type].yol;if(Y!=='kara'&&Y!=='su')continue;const ur=u.type==='koc'?2.2:u.type==='atli'?1.4:.7;
    for(const t of D.towers){const wall=t.type==='duvar';if(wall&&u.road&&own)continue;const r=(wall?1.4:2.3)+ur,dx=u.x-t.x,dz=u.z-t.z;if(Math.abs(dx)>r||Math.abs(dz)>r)continue;const d=Math.hypot(dx,dz)||.01;
      if(d<r){const nx=t.x+dx/d*r,nz=t.z+dz/d*r;if(canStand(u,nx,nz)){u.x=nx;u.z=nz}}}}}
// how far a man stands from the castle's outer wall (its square, turned with the castle)
function wallGap(seat,u){const c=castlePos(seat),a=CANG[seat],dx=u.x-c.x,dz=u.z-c.z,lx=dx*Math.cos(a)+dz*Math.sin(a),lz=-dx*Math.sin(a)+dz*Math.cos(a);return Math.max(Math.abs(lx),Math.abs(lz))-CH}
function keepOut(D,dt=.05){const E=CH+1.1;
  for(const u of D.units){if(u.done||u.ret&&u.type==='gemi'||u.type==='isci'||u.fall!=null)continue;const Y=UNITS[u.type].yol;if(Y!=='kara'&&u.type!=='dalgic'&&u.type!=='atli')continue;const E2=E+(u.type==='atli'?1.2:u.type==='koc'?1.8:0);
    let hit=false;for(const R of P){if(!R.on)continue;const c=castlePos(R.seat);if(Math.abs(u.x-c.x)>E2*3&&u.sld!==R.seat||Math.abs(u.z-c.z)>E2*3&&u.sld!==R.seat)continue;const a=CANG[R.seat],ca=Math.cos(a),sa=Math.sin(a),
      dx=u.x-c.x,dz=u.z-c.z,lx=dx*ca+dz*sa,lz=-dx*sa+dz*ca,ins=Math.abs(lx)<E2&&Math.abs(lz)<E2;if(!ins&&u.sld!==R.seat)continue;hit=true;
      let X=lx,Z=lz;if(ins){if(E2-Math.abs(lx)<E2-Math.abs(lz))X=Math.sign(lx||1)*E2;else Z=Math.sign(lz||1)*E2;u.wallT=(u.wallT||0)+1}
      // a way that leads through a castle is walked round its walls, at walking pace: a man or a tank is never flung from one side of it to the other
      if(!u.drive&&u.kx!=null&&simT-u.kt<.5){const px=(u.kx-c.x)*ca+(u.kz-c.z)*sa,pz=-(u.kx-c.x)*sa+(u.kz-c.z)*ca,gap=Math.hypot(X-px,Z-pz),mx=Math.max(5,UNITS[u.type].sp*1.5)*dt+.02;
        if(gap>40){u.sld=null}
        else if(gap>mx){if(u.sld==null)u.slS=u.s;u.sld=R.seat;const w=walkRound(px,pz,X,Z,E2,mx);X=w.x;Z=w.z;if(gap>3&&u.s>u.slS)u.s=u.slS;u.moving=true;u.face=null}
        else u.sld=null}
      else u.sld=null;
      u.x=c.x+X*ca-Z*sa;u.z=c.z+X*sa+Z*ca;break}
    if(!hit)u.sld=null;u.kx=u.x;u.kz=u.z;u.kt=simT}}
// one step of length m from p towards t without entering the square |x|,|z|<E: straight if the way is clear, else along its side to the next corner
function walkRound(px,pz,tx,tz,E,m){const clear=(ax,az,bx,bz)=>{const n=Math.max(2,Math.ceil(Math.hypot(bx-ax,bz-az)/.8));for(let i=1;i<n;i++){const k=i/n;if(Math.max(Math.abs(ax+(bx-ax)*k),Math.abs(az+(bz-az)*k))<E-.06)return false}return true};
  let gx=tx,gz=tz;if(!clear(px,pz,tx,tz)){let bd=1e9;const e=E+.05;
    for(const[cx,cz]of[[e,e],[-e,e],[e,-e],[-e,-e]]){if(!clear(px,pz,cx,cz)||Math.hypot(cx-px,cz-pz)<.05)continue;
      let d=Math.hypot(cx-px,cz-pz);if(clear(cx,cz,tx,tz))d+=Math.hypot(tx-cx,tz-cz);else d+=Math.min(Math.abs(cx-tx)+2*e+Math.abs(-cz-tz),Math.abs(cz-tz)+2*e+Math.abs(-cx-tx));if(d<bd){bd=d;gx=cx;gz=cz}}}
  const d=Math.hypot(gx-px,gz-pz)||1,k=Math.min(1,m/d);return{x:px+(gx-px)*k,z:pz+(gz-pz)*k}}
// ---------- things lying about that a tank climbs over ----------
// a tank never drives through a rock, a felled tree or a fallen pole: it climbs up over it, tilting, slowed, and comes down the other side
const LOGS=[];     // felled trees and poles: {x,z,ux,uz,len,r,t}
function bumpAt(x,z){let h=0;
  for(const p of PROPS){if(!p.alive||!p.k.startsWith('rock'))continue;const dx=x-p.x,dz=z-p.z,R=p.rr||p.s;if(dx>R||dx<-R||dz>R||dz<-R)continue;const d2=(dx*dx+dz*dz)/(R*R);if(d2<1)h=Math.max(h,(p.rh||p.s*.6)*Math.sqrt(1-d2))}
  for(const g of LOGS){const dx=x-g.x,dz=z-g.z,a=clamp(dx*g.ux+dz*g.uz,0,g.len),px=dx-g.ux*a,pz=dz-g.uz*a,d=Math.hypot(px,pz),R=g.r+.35;if(d<R){const k=1-d/R;h=Math.max(h,g.r*2*Math.sqrt(Math.max(0,1-(1-k)*(1-k))))}}
  return WREST.length?Math.max(h,wreckBump(x,z)):h}
function addLog(x,z,ux,uz,len,r,f){if(LOGS.length>160)LOGS.shift();LOGS.push({x,z,ux,uz,len,r,t:now(),t0:now(),f})}
// the crown of a felled tree reaches well beyond the trunk that the tracks break: the moment a tank's hull touches the leaves, branches snap and the whole crown is pressed flat
function crownPress(g){if(g.cf||!g.f||g.f.p.k==='dead')return;g.cf=1;const f=g.f,p=f.p,sy=p.s*(p.ay||1),j=FALLP.indexOf(f);if(j>=0)FALLP.splice(j,1);layTree(f,1.5,.3*p.s);crownFlat(f,.13);const a=(p.k==='broad'?8.2:7)*sy,x=g.x+g.ux*a,z=g.z+g.uz*a,y=heightAt(x,z);
  leafLitter(g,p,12);for(let k=0;k<3;k++){const o=(k-1)*2.2*p.s;burst(x-g.uz*o,y+.9,z+g.ux*o,9,['#3f6d2e','#5f9440','#2d5223','#6b4a2c'],5,1.2,.2)}puff(x,y+.5,z,1.8,1.8,.5,.5,.8);fxAt(ME,x,z,'vur');if(!mapRx)MAPQ.push([-4,Math.round(g.x*10),Math.round(g.z*10)])}
function crownTouch(u){for(const g of LOGS){if(g.cf||!g.f||now()-(g.t0||0)<900)continue;const p=g.f.p;if(p.k==='dead')continue;const dx=u.x-g.x,dz=u.z-g.z,sx=p.s*(p.ax||1),sy=p.s*(p.ay||1),a=dx*g.ux+dz*g.uz,b=Math.abs(-dx*g.uz+dz*g.ux);
    if(p.k==='broad'?Math.hypot((a-8.6*sy)/(3.1*sy+3.1),b/(3.7*sx+2.7))<1:a>4.1*sy-3&&a<15*sy+3&&b<3.4*sx*(1-clamp((a-4.1*sy)/(11*sy),0,1)*.9)+2.7)crownPress(g)}}
const cxL=(g,a)=>g.x+g.ux*clamp(a,0,g.len),czL=(g,a)=>g.z+g.uz*clamp(a,0,g.len);
function mapRecv(L){if(!Array.isArray(L))return;mapRx=true;try{for(const q of L.slice(0,60)){if(!Array.isArray(q))continue;const k=num(q[0]),x=num(q[1])/10,z=num(q[2])/10;
  if(k>=0){const p=PROPS[k];if(p&&p.alive)breakProp(p,x,z)}else if(k===-1){if(MIDV&&!MIDV.down)midPoleKnock({x:MID.x,z:MID.z})}
  else if(k===-2){for(const O of P){const SG=SITES[O.seat]&&SITES[O.seat].rallyG;if(!SG||!SG.userData.poles)continue;for(const fg of SG.userData.poles)if(fg&&!fg.userData.down&&Math.hypot(fg.position.x-x,fg.position.z-z)<.5)poleSmash(fg,fg.position.x,fg.position.z)}}
  else if(k===-4){const g=LOGS.find(g=>!g.cf&&g.f&&Math.hypot(g.x-x,g.z-z)<.4);if(g)crownPress(g)}
  else if(k===-3){for(const g of LOGS){if(g.flat||now()-g.t<300)continue;const dx=x-g.x,dz=z-g.z,a=dx*g.ux+dz*g.uz;if(a<-1||a>g.len+1||Math.hypot(dx-g.ux*clamp(a,0,g.len),dz-g.uz*clamp(a,0,g.len))>g.r+1)continue;logCrush({x,z},true);break}}}}finally{mapRx=false}}
function logCrush(u,force){for(let i=LOGS.length-1;i>=0;i--){const g=LOGS[i];if(!force&&now()-g.t<(g.flat?2600:1500))continue;const dx=u.x-g.x,dz=u.z-g.z,a=dx*g.ux+dz*g.uz;if(a<-2||a>g.len+2)continue;const px=dx-g.ux*clamp(a,0,g.len),pz=dz-g.uz*clamp(a,0,g.len);if(Math.hypot(px,pz)>g.r+(force?2.6:1.9))continue;
  const cx=g.x+g.ux*clamp(a,0,g.len),cz=g.z+g.uz*clamp(a,0,g.len),cy=heightAt(cx,cz)+.4;g.t=now();
  if(g.flat){if(g.flat===true)g.flat=1;if(++g.flat>3||!g.f||g.f.p.k==='dead')continue;crownFlat(g.f,.6);leafLitter(g,g.f.p,4);burst(cx,cy,cz,6,['#4a3220','#3f6d2e','#5f9440'],3.5,.9,.16);continue}
  g.flat=1;if(!mapRx)MAPQ.push([-3,Math.round(cxL(g,a)*10),Math.round(czL(g,a)*10)]);g.r*=.55;burst(cx,cy,cz,12,['#6b4a2c','#8a6440','#4a3220','#c9a878'],5,1.2,.2);burst(cx,cy+.6,cz,8,['#3f6d2e','#5f9440','#2d5223'],4,1,.2);puff(cx,cy,cz,1.4,1.4,.55,.5,.8);fxAt(ME,cx,cz,'vur');
  if(g.f)treeSnap(g,g.f);else LOGS.splice(i,1);OBST=null}}     // nothing vanishes: the trunk lies there in lengths, the crown pressed into the ground, for the rest of the match
// ---------- kamikaze drones ----------
// a drone flies low and fast in a straight line at whatever it was sent for, drops into a dive over it and blows up with it.
// Guns that can shoot at the sky (marksmen, flak, rockets, the castle's own marksmen) can bring it down on the way in
const DRONE_ALT=9;
function droneAim(D,u,home){
  if(u.lock!=null){const tr=unitById(u.lock);if(!tr||tr.hp<=0||tr.done||tr.ret||tr.fall!=null||allied(tr.from,u.from))u.lock=null;
    else{const air=tr.type==='balon'||tr.type==='drone';return{x:tr.x,z:tr.z,y:tr.type==='balon'?(tr.balt??(tr.y!=null?tr.y:20))+4.2:tr.type==='drone'?(tr.alt??tr.y??DRONE_ALT):naval(tr.type)?.8:Math.max(heightAt(tr.x,tr.z),0)+1.2,air,hr:tr.type==='balon'?3.4:1.4,ref:tr.remote?null:tr}}}
  if(u.ftgt){if(u.ftgt.hp>0&&liveT(D,u.ftgt))return{x:u.ftgt.x,z:u.ftgt.z,y:heightAt(u.ftgt.x,u.ftgt.z)+(u.ftgt.top||5)*.75,tw:u.ftgt};u.ftgt=null}
  if(!allied(u.from,D.seat)&&!D.dead){
    if(u.siege)return{x:home.x,z:home.z,y:heightAt(home.x,home.z)+KH*.85,castle:true};
    if(!u.cmd&&u.s>=u.end-1){     // sent at a base: on arrival it picks the nearest defence, else the castle
      let best=null,bd=40;for(const t of tgts(D)){if(t.type==='duvar'||t.hp<=0)continue;const d=Math.hypot(t.x-u.x,t.z-u.z);if(d<bd){bd=d;best=t}}
      if(best){u.ftgt=best;return droneAim(D,u,home)}u.siege=true;return droneAim(D,u,home)}}
  return null}
function droneHit(D,u,x,z,y,driven){if(u.done)return;u.done=true;u.hp=0;u.drive=false;if(TUT&&u.from===0)tutFlags.droneBoom=now();const gy=Math.max(heightAt(x,z),0),wet=shoreOf(x,z)<WL;
  boom(x,y+.4,z,3.2,'#ff7a2a');boom(x,y+1.4,z,1.8,'#ffe08a');burst(x,y,z,18,['#ffb347','#3a3a3a','#ff7a2a','#666','#ffe08a'],11,1,.24);flame(x,y,z,2.2,.25);
  if(wet&&y<gy+2.5)splash(x,z,2.2);else if(y<gy+3){explode(x,z,1.2);crater(x,z,1.6)}
  fxAt(D,x,z,'dronVur');quake=Math.max(quake,DRV&&DRV.u===u?1:.25);
  const from=u.from,dm=UNITS.drone.dmg;
  if(driven){shotAir=y;try{shotLand(from,'drone',x,z,true)}finally{shotAir=null}say('atis',{by:from,u:u.id,k:'drone',a:[+x.toFixed(1),+y.toFixed(1),+z.toFixed(1),+x.toFixed(1),+z.toFixed(1),+y.toFixed(1)],t:0,h:0});return}
  // it hurts whatever is under it, its own side's too
  blast(D,x,z,4.4,dm*1.25,y<gy+KH+3?28:0,from,dm);
  for(const o of D.units){if(o===u||o.done||o.hp<=0||o.fall!=null)continue;const d=Math.hypot(o.x-x,o.z-z);
    if(naval(o.type)&&o.type!=='denizalti'&&d<6){o.hp-=dm*1.4;{const h=from===D.seat;o.hitBy=from;o.byHome=h;o.fk=!h}}
    else if((o.type==='balon'||o.type==='drone')&&d<3.5&&Math.abs((o.type==='balon'?20:o.alt||DRONE_ALT)-y)<4){o.hp-=dm;const h=from===D.seat;o.hitBy=from;o.byHome=h;o.fk=!h}}}
function droneTick(D,u,dt,home){const U=UNITS.drone;u.atk=false;
  const gy=Math.max(heightAt(u.x,u.z),0);if(u.alt==null)u.alt=castleSolid(u.x,gy+1,u.z)?gy+KH+4.4:gy+1;     // one sent straight from the castle takes off from its roof
  // at home, waiting on the muster field: it goes by itself for raiders that come close
  if(u.from===D.seat&&u.lock==null&&!u.ftgt&&u.s>=u.end-.5&&(u.hunt=(u.hunt||0)-dt)<=0){u.hunt=.5;let best=null,bd=30;
    for(const o of D.units){if(o.done||o.hp<=0||o.fall!=null||o.ret||o.type==='isci'||o.dove!=null||o.emerge>0||allied(o.from,u.from)||flies(UNITS[o.type])||o.type==='denizalti')continue;const d=Math.hypot(o.x-u.x,o.z-u.z);if(d<bd){bd=d;best=o}}
    if(best){u.lock=best.id;u.lockK=best.type;u.hold=true}}
  let T=droneAim(D,u,home);let tx,tz,ty;
  if(T&&u.s<u.end-1.5&&Math.hypot(T.x-u.x,T.z-u.z)>16)T=null;     // a drawn line is flown to its end before the attack run
  const clr=Math.max(clearAt(u.x,u.z),clearAt(u.x+Math.sin(u.dir||0)*4,u.z+Math.cos(u.dir||0)*4),clearAt(u.x+Math.sin(u.dir||0)*8,u.z+Math.cos(u.dir||0)*8))+1.8+(u.id%3)*.7;
  if(T){tx=T.x;tz=T.z;const d=Math.hypot(tx-u.x,tz-u.z),cruise=Math.max(gy,Math.max(heightAt(tx,tz),0))+DRONE_ALT;
    ty=T.air?Math.max(T.y,gy+2):d>14?Math.max(cruise,clr):lerp(T.y,Math.max(cruise,clr),Math.max(0,(d-1)/13));     // the last stretch is a dive (straight at it, for something in the air)
    const st=U.sp*(d<14?1.25:1)*dt,dd=Math.hypot(tx-u.x,tz-u.z,(ty-u.alt)*.6)||1;
    if(d<(T.hr||1.4)&&Math.abs(u.alt-T.y)<(T.air?T.hr+.8:2.2)){if(T.air){shotAir=u.alt;try{shotHurt(D,u.from,'drone',u.x,u.z)}finally{shotAir=null}}droneHit(D,u,u.x,u.z,u.alt);return}
    u.x+=(tx-u.x)/dd*Math.min(st,d);u.z+=(tz-u.z)/dd*Math.min(st,d);u.alt+=clamp(ty-u.alt,-dt*U.sp*.9,dt*9);u.dv=d<14;u.moving=true;u.face=Math.atan2(tx-u.x,tz-u.z);
    if(T.castle&&Math.hypot(home.x-u.x,home.z-u.z)<CH+.5&&u.alt<heightAt(home.x,home.z)+KH+.5){droneHit(D,u,u.x,u.z,u.alt);return}
    if(T.tw&&Math.hypot(T.tw.x-u.x,T.tw.z-u.z)<2.4&&u.alt<heightAt(T.tw.x,T.tw.z)+(T.tw.top||5)+.5){droneHit(D,u,u.x,u.z,u.alt);return}}
  else{u.dv=false;
    if(u.s<u.end){const climb=u.alt<clr-.5;u.s=Math.min(u.end,u.s+U.sp*dt*(climb?.35:1));const p=pointOn(u.path,u.s);u.dir=Math.atan2(p.x-u.x,p.z-u.z);u.x=p.x;u.z=p.z;u.moving=true;const want=Math.max(Math.max(gy,0)+DRONE_ALT,clr+(u.id%3)*.7);u.alt+=clamp(want-u.alt,-dt*6,dt*9)}
    else{u.moving=false;const R=RALLY[u.from],atR=R&&u.from===D.seat&&Math.hypot(R.x-u.x,R.z-u.z)<24,want=gy+(atR?5.4+(u.id%3)*.6:6)+Math.sin(now()/700+u.id)*.25;u.alt+=clamp(want-u.alt,-dt*4,dt*5)}}
  if(castleSolid(u.x,u.alt,u.z,.3)){if(T){droneHit(D,u,u.x,u.z,u.alt);return}u.alt+=dt*16}     // it bursts on the first stone it meets; one only passing by climbs clear
  if(u.alt<gy+.3&&T&&u.alt<(T.y||0)+.5){droneHit(D,u,u.x,u.z,Math.max(u.alt,gy));return}
  u.deckY=u.alt}
// frogmen whose target fell wade back into the sea and dive, paid off for their trouble
function frogLeave(D,u,dt){u.done=false;u.atk=false;u.foe=null;
  if(!u.wq){u.wq=1;let best=null,bd=1e9;for(let a=0;a<6.28;a+=.26)for(let k=2;k<=60;k+=3){const X=u.x+Math.cos(a)*k,Z=u.z+Math.sin(a)*k;if(shoreOf(X,Z)<-1.5){if(k<bd){bd=k;best={x:X,z:Z}}break}}
    u.path=polyPath([{x:u.x,z:u.z},best||{x:u.x+.01,z:u.z}]);u.s=0;u.end=u.path.len}
  if(u.s<u.end){u.s=Math.min(u.end,u.s+UNITS.dalgic.sp*dt);const p=pointOn(u.path,u.s);u.x=p.x;u.z=p.z;u.moving=true;return}
  u.done=true;ripple(u.x,u.z,3);boom(u.x,.3,u.z,.6,'#eaf7ff');refund(u.from,10)}
function simDefender(D,dt){
  smokeTick(D,dt);const DEAD=D.dead;
  if(!DEAD&&D.STR){if(D.rwState===2&&!D.hgDown&&hgHpOf(D)<=0)hangDown(D);if(D.ysState&&D.ysHp!=null&&D.ysHp<=0)wreckYard(D)}
  if(!DEAD)for(const t of D.towers)if(t.hp<=0){for(const q of D.towers.slice())if(q.hp<=0){explode(q.x,q.z,2);crater(q.x,q.z,3);removeTower(D,q)}break}
  if(!DEAD){D.t+=dt;if(TUT)D.money+=5*dt;else aidTick(D,dt)}     // no gold drips in: like chess, you play with what you start with and win more only by taking from the enemy
  const home=castlePos(D.seat);
  D.foeAcc=(D.foeAcc||0)+dt;if(D.foeAcc>=.2){D.foeAcc=0;scanFoes(D)}
  if(!DEAD)siteTick(D,dt);
  for(const u of D.units){
    const U=UNITS[u.type],air=U.yol==='hava';u.cd-=dt;u.bomb-=dt;u.atk=false;balRise(u,dt);
    if(DEAD&&!allied(u.from,D.seat)&&(!u.foe||u.type==='ucak'||u.type==='fuze')){const O=P[u.from];u.done=true;if(u.type==='fuze')continue;if(u.type==='dalgic'){frogLeave(D,u,dt);continue}     // frogmen slip back into the sea with their pay
      if(O&&!O.dead){if(local(O))comeHome(O,u.type,D.seat,u.s,u.hp,u.x,u.z);else say('home',{to:u.from,type:u.type,from:D.seat,s:Math.round(u.s),hp:Math.round(u.hp),x:Math.round(u.x),z:Math.round(u.z)})}continue}
    if(u.sink!=null){u.sink+=dt;u.moving=false;const big=u.type==='koc';if(u.sink>.4&&!u.spl){u.spl=1;splash(u.x,u.z,big?3.6:1.8);ripple(u.x,u.z,big?7:3.5);if(big)burst(u.x,.4,u.z,14,['#d8eef5','#ffffff','#9fc6d6'],10,1.3,.3);fxAt(D,u.x,u.z,'dalga')}
      if(u.sink>.6&&Math.random()<dt*(big?7:3)){ripple(u.x+(Math.random()-.5)*2,u.z+(Math.random()-.5)*2,big?3:1.6);if(big&&Math.random()<.5)boom(u.x+(Math.random()-.5)*2.5,.25,u.z+(Math.random()-.5)*2.5,.4,'#eaf7ff')}     // air bubbling up where it went down
      if(u.sink>(SINK_T[u.type]||2.2)){u.hp=0;u.fk=true;u.gone=true}continue}
    if(u.kb>0){u.kb-=dt;const nx=u.x+u.kx*dt,nz=u.z+u.kz*dt;if(canStand(u,nx,nz)){u.x=nx;u.z=nz}u.kx*=.9;u.kz*=.9}
    if(!naval(u.type)&&!flies(UNITS[u.type]))brClamp(u);
    if(u.drive){if(u.fall==null&&u.sink==null&&u.hp>0&&DRV&&DRV.u===u){driveTick(D,u,dt);brClamp(u);continue}u.drive=false;if(u.type==='ucak'&&u.ph==='drv'){u.ph='home';u.hw=null;u.t2=0}}
    if(u.type==='balon'&&u.fall==null&&u.hp>0&&!u.done){     // a balloon with its ten bombs gone goes home to its muster field and loads up again
      if(u.reload){balloonReload(u,dt);u.atk=false;continue}
      if(u.ammo!=null&&u.ammo<=0){
        if(D.seat!==u.from){u.done=true;const O=P[u.from];if(O&&!O.dead){if(local(O))comeHome(O,'balon',D.seat,0,u.hp,u.x,u.z,undefined,undefined,0);else say('home',{to:u.from,type:'balon',from:D.seat,s:0,hp:Math.round(u.hp),x:Math.round(u.x),z:Math.round(u.z),am:0})}continue}
        const R=RALLY[u.from];if(R){const dd=Math.hypot(R.x-u.x,R.z-u.z);if(dd<10&&u.s>=u.end-.5){u.reload=1;u.rlT=0;continue}if(!u.goAmmo){u.goAmmo=1;try{setRoute(u,D,[{x:R.x,z:R.z}])}catch(e){}}u.foe=null;u.tgt=null;u.lock=null}}}
    if(u.type==='isci'){workerTick(D,u,dt,home);continue}
    if(u.fall!=null){               // a shot-down balloon drops and bursts where it lands
      u.fall+=dt;
      if(u.type==='gemi'){     // a sunk warship blows up, burns, tips its bow up and goes down
        const sx=Math.sin(u.dir||0),sz=Math.cos(u.dir||0),rx=(Math.random()-.5)*2.4,rk=(Math.random()-.5)*12;
        if(u.fall<=dt*1.5){boom(u.x,3,u.z,6,'#ff7a2a');boom(u.x+sx*4,4,u.z+sz*4,4,'#ffe08a');splash(u.x,u.z,5);fxAt(D,u.x,u.z,'bomba')}
        if(u.fall<3.2&&Math.random()<dt*2.2){boom(u.x+sx*rk+sz*rx,2.5,u.z+sz*rk-sx*rx,2.5+Math.random()*2,Math.random()<.5?'#ff7a2a':'#ffb347');fxAt(D,u.x,u.z,'top')}
        if(u.fall<4&&Math.random()<dt*9)flame(u.x+sx*rk*.6,2.6-u.fall*.5,u.z+sz*rk*.6,2.4,.3);
        if(Math.random()<dt*6)puff(u.x+(Math.random()-.5)*6,2,u.z+(Math.random()-.5)*6,2.4,3.2,.18,2,.6);
        if(u.fall>2.5&&Math.random()<dt*3)ripple(u.x,u.z,9);
        if(u.fall>6)u.done=true;continue}
      if(u.type==='ucak'&&(u.ph==='park'||u.ph==='taxi'||u.ph==='turn')){if(u.fall<=dt*1.5){explode(u.x,u.z,2.2);boom(u.x,2,u.z,5,'#ff7a2a');fxAt(D,u.x,u.z,'bomba')}if(Math.random()<dt*8)flame(u.x+(Math.random()-.5)*4,1.5,u.z+(Math.random()-.5)*4,2,.3);if(u.fall>2.2){u.done=true;explode(u.x,u.z,2.6);boom(u.x,2.4,u.z,5,'#ff8a30');wreckOf('ucak',u.x,heightAt(u.x,u.z)+1.3,u.z,u.hd,0)}continue}
      if(u.type==='ucak'){u.x+=Math.sin(u.hd||0)*U.sp*.75*dt;u.z+=Math.cos(u.hd||0)*U.sp*.75*dt;u.y=u.y0-8*u.fall*u.fall;u.alt=u.y;
        if(Math.random()<dt*16){puff(u.x,u.y,u.z,1.8,2.6,.14,.5,.3);flame(u.x,u.y,u.z,2.2,.25)}
        if(u.y<=Math.max(heightAt(u.x,u.z),0)+1){u.done=true;wreckOf('ucak',u.x,Math.max(u.y,.6),u.z,u.hd,15);explode(u.x,u.z,4);crater(u.x,u.z,5);fxAt(D,u.x,u.z,'bomba');blast(D,u.x,u.z,10,110,30,u.from,50);if(D.dead)return}
        continue}
      u.y=20-13*u.fall*u.fall;const sy=surfaceY(u.x,u.z),roof=sy>Math.max(heightAt(u.x,u.z),0)+1.2;
      if(u.y<=sy+1){u.done=true;if(u.type==='balon')wreckOf('balon',u.x,sy+6.5,u.z,u.dir,0);const sea=!roof&&heightAt(u.x,u.z)<.2;boom(u.x,sy+3,u.z,7,'#ff7a2a');boom(u.x,sy+5,u.z,4,'#ffd27a');if(roof){burst(u.x,sy+1,u.z,14,['#8f8a7c','#6e6a60','#3b2d24'],9,1.2,.3);hurtLauncher(D,u.x,u.z,90)}else if(sea){splash(u.x,u.z,6);ripple(u.x,u.z,10);ripple(u.x,u.z,5);puff(u.x,1,u.z,10,5,.9,1.6,1.4)}else{explode(u.x,u.z,3);crater(u.x,u.z,4)}fxAt(D,u.x,u.z,sea?'suBomba':'bomba');blast(D,u.x,u.z,8,90,U.dmg*2,u.from,45);if(D.dead)return}
      continue}
    if(u.type==='gemi'){          // sail into range of the target's coast, then shell it
      if(u.ret){u.s+=U.sp*1.2*dt;const p=pointOn(u.path,u.s);u.x=p.x;u.z=p.z;u.moving=true;if(u.s>=u.end){if(u.from!==D.seat){u.done=true;continue}u.ret=false;standHere(u);u.hold=true;u.cmd=true;if(D===ME)tip(TL('Gemi limana döndü, emrini bekliyor','Ship is back in port, awaiting orders'))}continue}
      if(u.s<u.end){u.s=Math.min(u.end,u.s+U.sp*dt);u.moving=true}else u.moving=false;
      {const p=pointOn(u.path,u.s);u.x=p.x+(u.ox||0);u.z=p.z+(u.oz||0)}
      // enemy warships that sight each other trade broadsides; each side counts the hits it takes
      u.sf=(u.sf||0)-dt;if(u.sf<=0){u.sf=.5;u.foeS=null;let bd=180;
        // a target the player tapped (ship, submarine, troops on a shore): close in and shell it
        if(u.lock!=null){const tr=unitById(u.lock);if(!tr||tr.hp<=0||tr.done||tr.ret||tr.fall!=null||allied(tr.from,u.from)){u.lock=null;u.end=u.s;relock(u,D)}
          else{const d=Math.hypot(tr.x-u.x,tr.z-u.z);u.foeS={x:tr.x,z:tr.z,ref:tr.remote?null:tr};bd=-1;
            if(d>62&&(u.rp2=(u.rp2||0)-.5)<=0){u.rp2=3;const L0=u.lock;setRoute(u,D,[{x:tr.x,z:tr.z}]);u.lock=L0;u.hold=true}else if(d<=58)u.end=u.s}}
        if(bd>0)for(const E of P){if(!E.on)continue;const lo=local(E);for(const o of lo?E.units:E.remote.values()){if(o===u||o.type!=='gemi')continue;const of=lo?o.from:num(o.from,E.seat);if(allied(of,u.from)||(lo?o.fall!=null||o.done||o.ret:o.fl&2))continue;
          const ox=lo?o.x:o.tx,oz=lo?o.z:o.tz,d=Math.hypot(ox-u.x,oz-u.z),rng=E===D&&u.from===D.seat?175:SHIP_SEE;if(d<bd&&d<rng){bd=d;u.foeS={x:ox,z:oz,ref:lo?o:null,id:o.id||null}}}}
        // a warship at home goes out by itself to meet one shelling the base
        if(u.foeS&&u.lock==null&&u.from===D.seat&&!u.moving&&u.foeS.ref&&Math.hypot(u.foeS.x-u.x,u.foeS.z-u.z)>85){u.lock=u.foeS.ref.id;u.lockK='gemi';u.rp2=0;u.hold=true}}
      if(u.foeS){const e=u.foeS,ref=e.ref;if(ref){e.x=ref.x;e.z=ref.z}u.c2=(u.c2||0)-dt;u.face=Math.atan2(e.x-u.x,e.z-u.z);
        if(u.c2<=0&&Math.hypot(e.x-u.x,e.z-u.z)<90){u.c2=3;const d=Math.hypot(e.x-u.x,e.z-u.z),from=u.from;
          // shells land on the target where this screen runs it; a ship simulated elsewhere is hurt there, so here we trade hits as before
          for(let k=0;k<2;k++){if(!turOk(u,k))continue;for(const mz of shipBarrels(u,k)){const ox=mz.x-u.x,oz=mz.z-u.z;shell(D,mz.x,2.1,mz.z,e.x+(Math.random()-.5)*5,e.z+(Math.random()-.5)*5,.8+d/60+k*.25+mz.b*.12,2.5+d*.07,'gemim',(x,z)=>{
            if(ref&&!ref.done&&Math.hypot(ref.x-x,ref.z-z)<7){ref.hp-=naval(ref.type)?17:23;ref.hitBy=from;ref.byHome=from===D.seat;ref.fk=!ref.byHome;explode(x,z,1.2);fxAt(D,x,z,'gemiVur')}else{splash(x,z,1.6);fxAt(D,x,z,'dalga')}});flame(u.x+ox,2.1,u.z+oz,1.8,.16);puff(u.x+ox,2.4,u.z+oz,1.5,2,.72,1,.4)}}
          fxAt(D,u.x,u.z,'gemiTop');if(!ref)u.dmgT=1.2+Math.random()*.6}}
      if(u.dmgT>0){u.dmgT-=dt;if(u.dmgT<=0){u.hp-=60;explode(u.x+(Math.random()-.5)*4,u.z+(Math.random()-.5)*4,1.2)}}
      if(u.foeS||u.moving||u.hold||allied(u.from,D.seat)){}
      else{u.atk=!u.noT;u.cdM=3.4;
        if(u.cd<=0){u.cd=3.4;let tg=null,bd=u.aim?32:105;const ref=u.aim||u;for(const t of tgts(D)){const d=Math.hypot(t.x-ref.x,t.z-ref.z);if(d<bd&&Math.hypot(t.x-u.x,t.z-u.z)<125){bd=d;tg=t}}
          if(D.ysState&&DOCK[D.seat]){const L0=DOCK[D.seat].land,d=Math.hypot(L0.x-ref.x,L0.z-ref.z);if(d<bd&&Math.hypot(L0.x-u.x,L0.z-u.z)<125){bd=d;tg={x:L0.x,z:L0.z}}}
          if(!tg&&Math.hypot(home.x-u.x,home.z-u.z)>(u.siege?125:110)){u.atk=false;u.noT=true;u.cd=.6;continue}u.noT=false;
          const tx=tg?tg.x:home.x,tz=tg?tg.z:home.z,d=Math.hypot(tx-u.x,tz-u.z),from=u.from;u.face=Math.atan2(tx-u.x,tz-u.z);
          for(let k=0;k<2;k++){if(!turOk(u,k))continue;for(const mz of shipBarrels(u,k)){const ox=mz.x-u.x,oz=mz.z-u.z;
            shell(D,mz.x,2.1,mz.z,tx+(Math.random()-.5)*7,tz+(Math.random()-.5)*7,1+d/60+k*.3+mz.b*.12,3+d*.08,'gemim',(x,z)=>{explode(x,z,1.1);crater(x,z,2.4);fxAt(D,x,z,'gemiVur');blast(D,x,z,4.4,28,10,from,16)});
            flame(u.x+ox,2.1,u.z+oz,1.8,.16);puff(u.x+ox,2.4,u.z+oz,1.5,2,.72,1,.4)}}
          fxAt(D,u.x,u.z,'gemiTop')}}
      continue}
    if(U.yol==='ucak'){const px=u.x,pz=u.z,ph=u.ph;planeTick(D,u,dt,home);if(!isFinite(u.x)||!isFinite(u.z)||!isFinite(u.hd)){if(!planeTick.bad){planeTick.bad=1;report('hata','plane NaN '+ph+'>'+u.ph+' '+Object.keys(u).join(',')+' '+JSON.stringify({px,pz,id:u.id,from:u.from,ds:D.seat,via:u.via&&u.via.slice(0,3),wi:u.wi,hd:u.hd,ln:u.ln,rw:!!RWY[u.from]}))}u.x=isFinite(px)?px:home.x;u.z=isFinite(pz)?pz:home.z;u.hd=isFinite(u.hd)?u.hd:0;u.ph='home'}if(D.dead)return;continue}
    if(U.yol==='deniz'){          // sail round the coast, then land the divers
      if(u.dove!=null){u.dove+=dt;u.moving=false;if(u.dove>2.4)u.done=true;continue}
      if(u.s<u.end){u.s=Math.min(u.end,u.s+U.sp*(TUT?3.5:1)*dt);u.moving=true}else u.moving=false;
      {const p=pointOn(u.path,u.s);u.x=p.x+(u.ox||0);u.z=p.z+(u.oz||0)}
      if(u.moving&&!u.hold&&!u.cmd&&!allied(u.from,D.seat)&&u.s>u.path.len*.5&&(u.lk=(u.lk||0)-dt)<=0){u.lk=.5;const l=landNear(u.x,u.z,30);if(l&&seatAt(l.x,l.z)===D.seat){u.land=l;u.end=u.s;u.moving=false}}     // stop well out at sea, like a warship
      if(!u.moving&&!u.hold&&allied(u.from,D.seat))u.hold=true;     // home waters: just wait there for orders
      if(!u.moving&&!u.hold&&!allied(u.from,D.seat)){       // lie offshore, dive, and let the divers swim up onto the island
        const l=u.land||landNear(u.x,u.z,58);if(!l||seatAt(l.x,l.z)!==D.seat||!homeLand(l.x,l.z)){u.hold=true;continue}
        u.dove=0;ripple(u.x,u.z,6);ripple(u.x,u.z,3.5);fxAt(D,u.x,u.z,'dalga');
        for(let i=0;i<10;i++){const a=i*.628+.3,x=u.x+Math.cos(a)*(1.2+(i%2)*1.6),z=u.z+Math.sin(a)*(1.2+(i%2)*1.6),id=uid++,lx=l.x+Math.cos(a)*3.5,lz=l.z+Math.sin(a)*3.5,sp=u.spot,sx=sp&&sp.x+Math.cos(a)*(1.5+(i%3)*1.2),sz=sp&&sp.z+Math.sin(a)*(1.5+(i%3)*1.2),path=polyPath(sp?[{x,z},...(nav({x:lx,z:lz},{x:sx,z:sz})||[{x:lx,z:lz},{x:sx,z:sz}])]:[{x,z},{x:lx,z:lz},gateApproach(D.seat,{x:lx,z:lz})]);
          D.units.push(sp?{id,type:'dalgic',from:u.from,path,s:0,hp:UNITS.dalgic.hp,x,z,bomb:0,cd:0,end:path.len,lane:0,lx:0,lz:0,vx:0,vz:0,emerge:1.6+i*.15,cmd:true,hold:!u.spT,ftgt:u.spT||null,aim:u.spT?{x:u.spT.x,z:u.spT.z}:null,siege:false}
            :{id,type:'dalgic',from:u.from,path,s:0,hp:UNITS.dalgic.hp,x,z,bomb:0,cd:0,end:path.len-(1+id%3),lane:0,lx:0,lz:0,vx:0,vz:0,emerge:1.6+i*.15,cmd:true,siege:true})}     // the frogmen go for the castle and stay on it
        if(D===ME)tip(TL('Düşman balık adamlar denizden çıkıyor!','Enemy frogmen are coming up out of the sea!'))}
      continue}
    if(u.ret){u.s+=U.sp*1.3*dt;const p=pointOn(u.path,u.s);u.x=p.x;u.z=p.z;if(u.type==='drone'){u.alt=lerp(u.alt??DRONE_ALT,Math.max(heightAt(u.x,u.z),0)+DRONE_ALT,Math.min(1,dt*2));u.deckY=u.alt}if(u.s>=u.end){u.done=true;if(POP[u.type]&&u.from===D.seat)muster(D,u.type,u)}continue}
    if(u.type==='drone'){droneTick(D,u,dt,home);continue}
    if(U.yol==='fuze'){            // a missile flies to the spot its owner picked, or chases the ship or soldier it was fired at
      if(u.lockT!=null){const tr=unitById(u.lockT);
        if(tr&&tr.hp>0&&!tr.done&&tr.fall==null){const a=u.path.pts[0],f=u.s/Math.max(1,u.path.len);u.path=polyPath([a,{x:tr.x,z:tr.z}]);u.s=f*u.path.len;u.tx=tr.x;u.tz=tr.z;u.ey=flies(UNITS[tr.type])?airY(tr):6;u.lockR=tr.remote?null:tr}else u.lockT=null}
      u.s+=U.sp*dt;const p=pointOn(u.path,u.s);u.x=p.x;u.z=p.z;u.t=clamp(u.s/u.path.len,0,1);
      if(u.s>=u.path.len-2){u.done=true;const lr=u.lockR;if(lr&&!lr.done&&lr.hp>0&&Math.hypot(lr.x-u.tx,lr.z-u.tz)<9){lr.hp-=lr.type==='ucak'?640:220;{const h=u.from===D.seat||allied(u.from,D.seat);lr.hitBy=u.from;lr.byHome=h;lr.fk=!h}if(lr.type==='ucak'){lr.hitT=now();if(lr.hp>0&&lr.from===ME.seat)tip(TL('Uçağın füzeyle vuruldu, ağır hasarlı!','Your bomber was hit by a missile, badly damaged!'))}if(lr.type==='ucak'||lr.type==='balon')boom(lr.x,lr.alt||20,lr.z,6,'#ff7a2a')}if((u.ey||6)>10){boom(u.tx,u.ey,u.tz,8,'#ff7a2a');boom(u.tx,u.ey+2,u.tz,4,'#ffe08a');burst(u.tx,u.ey,u.tz,26,['#ffb347','#ff7a2a','#3a3a3a','#ffe08a','#555'],16,1.6,.35,22);fxAt(D,u.tx,u.tz,'fuze');      // an air burst rains fragments on whatever is below
        {const tx=u.tx,tz=u.tz,from=u.from;for(let k=0;k<5;k++){const a=k*1.26,r=k?3.5+Math.random()*2:0;shell(D,tx,u.ey,tz,tx+Math.cos(a)*r,tz+Math.sin(a)*r,.9+Math.random()*.3,0,'frag',(x,z)=>{explode(x,z,.9);boom(x,1,z,2,'#ffb347');k||blast(D,tx,tz,8,70,10,from,55)})}}}else{boom(u.tx,6,u.tz,9,'#ff7a2a');boom(u.tx,9,u.tz,5,'#ffe08a');explode(u.tx,u.tz,5);crater(u.tx,u.tz,7);fxAt(D,u.tx,u.tz,'fuze');quake=Math.max(quake,1.2);crater(u.tx,u.tz,9);blast(D,u.tx,u.tz,12,900,U.dmg*1.5,u.from,110)}if(D.dead)return}
      continue}
    if(u.emerge>0)u.emerge-=dt;
    if(u.type==='dalgic'&&!allied(u.from,D.seat))frogSmoke(D,u,home,dt);
    if(u.from===D.seat&&u.s>=u.end&&!u.foe&&u.rs!=null&&!u.goRally&&!u.atk&&!u.tgt&&(u.back=(u.back||0)-dt)<=0){u.back=2.5;const q=slotAt(D.seat,u.rs);if(Math.hypot(q.x-u.x,q.z-u.z)>1.4&&UNITS[u.type].yol!=='hava'){const k=u.rs;setRoute(u,D,[q]);u.rs=k;u.hold=true}}
    if(u.from===D.seat&&u.s>=u.end&&!u.foe){if(u.goRally){u.goRally=false;toSlot(D,u)}else if(u.rs!=null&&u.hp<U.hp){u.hp=Math.min(U.hp,u.hp+U.hp*.035*dt);if(D===ME&&Math.random()<dt*.8)floats.push({x:u.x,z:u.z,t:.3,txt:'+',heal:1})}}
    const own=allied(u.from,D.seat),dh=Math.hypot(u.x-home.x,u.z-home.z),atBase=u.cmd?u.s>=u.end&&dh<62:dh<62||u.s>=u.end,step=U.sp*dt*(air?1:drag(u,dt));
    u.scan=(u.scan||0)-dt;
    // a balloon waiting (on the muster field, or where it was sent) goes by itself for enemies that come under it
    if(u.type==='balon'&&u.lock==null&&!u.tgt&&u.s>=u.end-.5&&(u.hold||own)&&!u.siege&&(u.hunt=(u.hunt||0)-dt)<=0){u.hunt=.6;let best=null,bd=own?34:26;
      for(const o of own?near4(D):D.units){if(o.done||o.hp<=0||o.fall!=null||o.ret||o.type==='isci'||o.dove!=null||allied(o.from,u.from)||!canLock('balon',o))continue;const d=Math.hypot(o.x-u.x,o.z-u.z);if(d<bd){bd=d;best=o}}
      if(best){u.lock=best.id;u.lockK=best.type;u.hold=true;u.ftgt=null;u.off=false;u.dep=null}}
    // a balloon sent at a man (or a ship): it floats over him and lets its bombs fall, seen falling, then goes on to the next enemy close by
    if(air&&u.lock!=null){const tr=unitById(u.lock);
      if(!tr||tr.hp<=0||tr.done||tr.ret||tr.fall!=null||allied(tr.from,u.from)){u.lock=null;standHere(u);u.off=false;u.dep=null;relock(u,D)}
      else{u.off=false;u.dep=null;const d=Math.hypot(tr.x-u.x,tr.z-u.z);if(d>1.5){const k=Math.min(d,step);u.x+=(tr.x-u.x)/d*k;u.z+=(tr.z-u.z)/d*k;u.moving=true}else u.moving=false;u.atk=false;u.cdM=2;
        if(d<5&&u.bomb<=0){u.bomb=2;const tt=tr,nv=naval(tr.type),bx=tr.x+(Math.random()-.5)*1.2,bz=tr.z+(Math.random()-.5)*1.2,from=u.from,home0=u.from===D.seat;
          balloonBomb(D,u,bx,bz,nv?.6:Math.max(heightAt(bx,bz),0),(X,Z)=>{if(nv)splash(X,Z,2.6);const R2=3.2;let hit=false;
            for(const o of D.units){if(o.done||o.hp<=0||o.fall!=null||flies(UNITS[o.type])||o.type==='denizalti')continue;const e=Math.hypot(o.x-X,o.z-Z);if(e<R2||o===tt&&e<5){o.hp-=BLD.balon*(naval(o.type)?1.5:1)*(o===tt?1:.6);o.hitBy=u.from;{o.byHome=!!home0;o.fk=!home0};hit=true}}
            bombSplash(D,X,Z,o=>o!==tt,u.from);
            if(!hit&&tt&&!tt.done&&Math.hypot(tt.x-X,tt.z-Z)<5&&D.units.includes(tt)){tt.hp-=BLD.balon;tt.hitBy=u.from;{tt.byHome=!!home0;tt.fk=!home0}}})}
        continue}}
    if(u.type==='atli'&&!u.drive&&!u.flee&&P[u.from]&&P[u.from].bot&&u.hp<UNITS.atli.hp*.35&&(u.foe||u.tgt||u.siege)){     // (only the computer's raiders do this; yours stay where you sent them)     // hit and run: a raider badly hurt breaks off and races home to mend
      if(u.from===D.seat){const R=RALLY[u.from];if(R){setRoute(u,D,[R]);u.goRally=true;u.flee=true;u.foe=null;u.lock=null;u.tgt=null}}
      else{u.done=true;const O=P[u.from];if(O&&!O.dead){if(local(O))comeHome(O,'atli',D.seat,u.s,u.hp,u.x,u.z);else say('home',{to:u.from,type:'atli',from:D.seat,s:Math.round(u.s),hp:Math.round(u.hp),x:Math.round(u.x),z:Math.round(u.z)})}if(u.from===ME.seat&&now()-(homeTipT||0)>6000){homeTipT=now();tip(TL('Akıncı ağır hasar aldı, birlik alanına kaçıyor','A raider is badly hit and races home to mend'))}continue}}
    if(u.foe&&u.foe.ref&&(u.foe.ref.hp<=0||u.foe.ref.done||u.foe.ref.ret)){const L=u.lock!=null;u.foe=null;u.lock=null;if(L&&!relock(u,D))standHere(u)}
    if(u.foe){
      const e=u.foe,ex=e.ref?e.ref.x:e.x,ez=e.ref?e.ref.z:e.z,d=Math.hypot(ex-u.x,ez-u.z),gun=u.type==='dalgic'||u.type==='atli',gap=(u.type==='koc'?(e.nav?TANK_R+3:TANK_R):u.type==='atli'?12:gun?11:2.4)+(e.nav?3.8:0)+(gun?0:e.type==='koc'?(u.type==='koc'?1:ramGap(u,e)):u.type==='atli'&&e.type==='atli'?2.2:u.type==='atli'||e.type==='atli'?1.1:0);     // horses are long: riders meet lance-to-lance, never head inside headu.face=Math.atan2(ex-u.x,ez-u.z);
      if(d>gap){const k=Math.min(d-gap+.2,step*1.2),nx=u.x+(ex-u.x)/d*k,nz=u.z+(ez-u.z)/d*k;u.atk=false;
        if(canStand(u,nx,nz)){if(!u.off)u.dep={x:u.x,z:u.z};u.x=nx;u.z=nz;u.off=true;u.reS=false;u.stuck=0}
        else if((u.stuck=(u.stuck||0)+dt)>(u.lock!=null?12:3)){u.ign=e.id;u.ignT=now()+8000;if(u.lock!=null){standHere(u);if(D===ME&&u.from===ME.seat&&now()-(lockTipT||0)>4000){lockTipT=now();tip(TL('Askerlerin oraya yetişemiyor (su). Balon, gemi ya da füze gönder.','Your troops cannot reach it (water). Send balloons, a ship or a missile.'))}}u.foe=null;u.lock=null;u.stuck=0}
        u.moving=!!u.foe;continue}
      else{u.atk=true;u.cdM=u.type==='atli'?.3:gun?.45:u.type==='koc'?TANK_CD:1.2;u.face=Math.atan2(ex-u.x,ez-u.z);let fOK=true;
        if(!gun&&u.type!=='koc'){if(u.sht==null||simT-u.sht>.35)u.sh=u.dir??u.face;u.sht=simT;u.sh=turnTo(u.sh,u.face,(u.type==='atli'?2.4:6.5)*dt);fOK=Math.abs(angD(u.sh,u.face))<.7}
        if(u.type==='koc'&&u.cd<=0)fOK=aimed(u,dt);     // nobody strikes what is behind him
        if(u.cd<=0&&fOK){u.cd=u.cdM;
        // the blow lands on the enemy; a fighter simulated on another screen is hurt there, so here we only trade blows as before
        let hit=U.dmg*(UV[u.type]||5);if(u.type==='koc'&&e.ref&&!naval(e.ref.type)&&e.ref.type!=='koc'&&!flies(UNITS[e.ref.type]))hit=Math.max(hit,100);     // one tank shell is the end of a man or a rider
        if(e.ref){const r=e.ref;r.hp-=hit*armour(r,u.x,u.z);if(u.type==='koc'&&r.type!=='koc'&&!naval(r.type)&&!flies(UNITS[r.type])){r.kb=.32;r.kx=(ex-u.x)/(d||1)*(r.type==='atli'?6:9);r.kz=(ez-u.z)/(d||1)*(r.type==='atli'?6:9);boom(ex,1.4,ez,.7,'#d8c8a8')}     // the ram's blow throws a man back a few steps
        r.hitBy=u.from;{const h=u.from===D.seat;r.byHome=h;r.fk=!h};if(!r.foe&&!r.flee&&fighter(r.type)&&r.type!=='isci')r.foe={id:u.id,ref:u,x:u.x,z:u.z,from:u.from,type:u.type}}   // whoever is struck turns and fights back
        if(gun)gunFx(D,u,ex,unitY(UNITS[e.type],ex,ez)+1.8,ez);else if(u.type==='koc')tankFire(D,u,ex,e.nav?.6:unitY(UNITS[e.type]||UNITS.piyade,ex,ez)+1,ez);else{sparks(u.x,u.z);fxAt(D,u.x,u.z,'vur')}}}
      u.moving=!u.atk;continue}
    if(u.scan<=0){u.scan=.4;u.tgt=null;
      // an order is kept: a unit sent at a tower takes that tower, a unit sent at the castle takes the castle, whatever new towers go up meanwhile
      if(!own){const fOk=u.ftgt&&u.ftgt.hp>0&&liveT(D,u.ftgt);if(fOk){if(u.s>=u.end||u.type==='koc'&&Math.hypot(u.ftgt.x-u.x,u.ftgt.z-u.z)<TANK_R)u.tgt=u.ftgt}
        else if(u.siege&&u.cmd&&!air){}
        else if(u.cmd&&u.hold&&!u.aim&&!u.ftgt){}     // sent to a bare spot: go there and hold it; only a tapped tower or castle is attacked
        else{let bd=atBase?75:u.cmd?(u.s>=u.end?24:10):15;const ax=u.aim&&u.s>=u.end?u.aim:null;
          for(const t of tgts(D)){if(t.type==='duvar')continue;const d=Math.hypot(t.x-u.x,t.z-u.z);if(d>=bd)continue;const k=ax?Math.hypot(t.x-ax.x,t.z-ax.z)*.8+d*.2:d;if(k<(u.tk??1e9)||!u.tgt){u.tk=k;u.tgt=t}}u.tk=null}}}
    if(u.tgt&&u.tgt.hp<=0)u.tgt=null;
    const fw=u.s<u.end-.5?pointOn(u.path,u.s+2.5):null;     // only a wall in the way counts, not one brushed in passing
    let wall=air||own?null:D.towers.find(o=>o.type==='duvar'&&!(o.bt>0)&&Math.max(Math.abs(o.x-u.x),Math.abs(o.z-u.z))<2.5&&(!fw||(o.x-u.x)*(fw.x-u.x)+(o.z-u.z)*(fw.z-u.z)>.55*Math.hypot(o.x-u.x,o.z-u.z)*Math.hypot(fw.x-u.x,fw.z-u.z)));
    if(wall&&(u.wtry||0)<2){u.wtry=(u.wtry||0)+1;if(wallWay(u,D))wall=null}     // a gap in the wall: walk through it, only break the wall when there is no way round
    if(wall){u.atk=true;u.cdM=1.2;u.face=Math.atan2(wall.x-u.x,wall.z-u.z);if(u.cd<=0){u.cd=1.2;wall.hp-=U.dmg*(BLD[u.type]||4);wall.shake=.25;sparks(wall.x,wall.z);fxAt(D,u.x,u.z,'vur');if(wall.hp<=0)removeTower(D,wall)}}
    else if(u.tgt&&(u.type==='dalgic'||u.type==='atli')&&Math.hypot(u.tgt.x-u.x,u.tgt.z-u.z)<(u.tgt.st?17:12)){   // divers and raiders open fire from range
      const t=u.tgt,mg=u.type==='atli';u.atk=true;u.cdM=mg?.3:.45;u.face=Math.atan2(t.x-u.x,t.z-u.z);
      if(u.cd<=0){u.cd=u.cdM;t.hp-=mg?2:2.4;t.shake=.12;gunFx(D,u,t.x,heightAt(t.x,t.z)+2.5,t.z);if(t.hp<=0){explode(t.x,t.z,2);crater(t.x,t.z,3.6);removeTower(D,t);u.tgt=null}}}
    else if(u.tgt){               // surround the nearest defence and tear it down
      const t=u.tgt,a=u.id*2.399,r=u.type==='koc'?TANK_R-2:air?3.5+(u.id%3)*2.6:t.st?9.6:3,tk=u.type==='koc',d0=Math.hypot(t.x-u.x,t.z-u.z)||.01,gx=tk?t.x+(u.x-t.x)/d0*r:t.x+Math.cos(a)*r,gz=tk?t.z+(u.z-t.z)/d0*r:t.z+Math.sin(a)*r,d=tk?Math.max(0,d0-r):Math.hypot(gx-u.x,gz-u.z);
      const blocked=tk&&d>.8&&!canStand(u,u.x+(gx-u.x)/(Math.hypot(gx-u.x,gz-u.z)||1)*step,u.z+(gz-u.z)/(Math.hypot(gx-u.x,gz-u.z)||1)*step);if(blocked&&d0>=TANK_R+8){u.tgt=null;u.ftgt=null;continue}
      if(d>.8&&!blocked){const dl=Math.hypot(gx-u.x,gz-u.z)||1;if(!u.off)u.dep={x:u.x,z:u.z};u.x+=(gx-u.x)/dl*Math.min(step,dl);u.z+=(gz-u.z)/dl*Math.min(step,dl);u.off=true;u.reS=false;u.face=Math.atan2(gx-u.x,gz-u.z)}
      else{u.atk=!air;u.cdM=u.type==='koc'?TANK_CD:1.2;u.face=Math.atan2(t.x-u.x,t.z-u.z);
       if(air?u.bomb<=0:u.cd<=0&&(u.type!=='koc'||aimed(u,dt))){
        if(air){u.bomb=2;const tt=t,bx2=t.x+(Math.random()-.5)*1.5,bz2=t.z+(Math.random()-.5)*1.5;balloonBomb(D,u,bx2,bz2,heightAt(t.x,t.z)+(t.top||4)*.9,()=>{bombSplash(D,bx2,bz2,o=>o!==tt,u.from);if(!liveT(D,tt))return;tt.hp-=BLD.balon;tt.shake=.3;hurtArchers(D,bx2,bz2,9,U.dmg*3);if(tt.hp<=0){explode(tt.x,tt.z,2);crater(tt.x,tt.z,3.6);removeTower(D,tt)}});if(t.hp-BLD.balon<=0)u.tgt=null}
        else{u.cd=u.cdM;t.hp-=U.dmg*(BLD[u.type]||4);t.shake=.25;if(u.type==='koc')tankFire(D,u,t.x,heightAt(t.x,t.z)+(t.top||4)*.55,t.z);else{boom(t.x,2.5,t.z,1,'#ffb060');sparks(t.x,t.z);fxAt(D,t.x,t.z,'vur')}
        if(t.hp<=0){explode(t.x,t.z,2);crater(t.x,t.z,3.6);removeTower(D,t);u.tgt=null}}}}
    }else if(u.off){              // back the way it came, to where it left the road, then on along the road
      if(u.dep){const d=Math.hypot(u.dep.x-u.x,u.dep.z-u.z);if(d>1.2&&d<60){const k=Math.min(d,step);u.x+=(u.dep.x-u.x)/d*k;u.z+=(u.dep.z-u.z)/d*k;u.face=Math.atan2(u.dep.x-u.x,u.dep.z-u.z);u.moving=true;continue}u.dep=null;u.reS=false}
      if(!u.reS){u.reS=true;let bs=u.s,bd=1e9;for(let s2=u.s;s2<=u.end;s2+=2){const q=pointOn(u.path,s2),d=Math.hypot(q.x-u.x,q.z-u.z);if(d<bd){bd=d;bs=s2}}u.s=bs}
      const p=pointOn(u.path,u.s),d=Math.hypot(p.x-u.x,p.z-u.z);
      if(d<1)u.off=false;else{u.x+=(p.x-u.x)/d*step;u.z+=(p.z-u.z)/d*step;u.face=Math.atan2(p.x-u.x,p.z-u.z)}
    }else if(u.s<u.end){
      // keep a body's length behind whoever is in front on the same way, rather than walking into him (single file on bridges)
      let st=step;if(!air&&!(u.qP>0)&&(u.type==='koc'||nearDeck(u.x,u.z))){const big=u.type==='koc'?3.4:u.type==='atli'?2:1.1,fx=Math.sin(u.dir??0),fz=Math.cos(u.dir??0);
        for(const o of D.units){if(o===u||o.done||o.ret||o.from!==u.from||flies(UNITS[o.type])||naval(o.type))continue;if(o.s<o.end-.5&&o.s+.5<u.s&&Math.abs(o.end-u.end)<12)continue;const dx=o.x-u.x,dz=o.z-u.z,bx=u.type==='koc'?11:7;if(Math.abs(dx)>bx||Math.abs(dz)>bx)continue;     // one that is behind me on the same march never holds me up
          
          const ahead=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx),ob=o.type==='koc'?(u.type==='koc'?5.6:3.4):o.type==='atli'?2:1.1;if(ahead>0&&ahead<big+ob&&side<(u.type==='koc'||o.type==='koc'?2.6:1.2)&&(o.s>=o.end||o.atk||!o.moving||o.type==='koc'&&u.type!=='koc'||ahead<(big+ob)*.7)){st=Math.min(st,Math.max(0,ahead-(big+ob)*.85)*.5);}}}
      if(u.qP>0)u.qP-=dt;else if(st<step*.3){if((u.qT=(u.qT||0)+dt)>(u.type==='koc'?12:4)){u.qT=0;u.qP=2.5}}else u.qT=0;     // never wait forever: after a while, squeeze past
      // nobody on foot walks out over open water: if the way ahead has no bridge any more, find another way by land or stop at the bank
      if(U.yol==='kara'&&!air&&(u.wq=(u.wq||0)-dt)<=0){u.wq=.4;let wet=null;for(const a of[2,4.5,7]){const q=pointOn(u.path,Math.min(u.end,u.s+a));if(deepAt(q.x,q.z)){wet=q;break}}
        if(wet&&!deepAt(u.x,u.z)){const e=pointOn(u.path,u.end),n=nav({x:u.x,z:u.z},e);let okN=!!n;if(n)for(let i=1;i<n.length&&okN;i++){const a=n[i-1],b=n[i],k=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2);for(let j=0;j<=k;j++){if(deepAt(lerp(a.x,b.x,j/k),lerp(a.z,b.z,j/k))){okN=false;break}}}
          if(okN){const back=u.path.len-u.end;u.path=polyPath(n);u.s=0;u.end=Math.max(0,u.path.len-Math.min(back,2));u.off=false;u.reS=false}
          else{standHere(u);if(D===ME||u.from===ME.seat){if(now()-(lockTipT||0)>5000){lockTipT=now();tip(TL('Köprü yok: askerler kıyıda bekliyor','No bridge: the troops wait at the shore'))}}continue}}}
      u.s=Math.min(u.end,u.s+st);const p=pointOn(u.path,u.s),q=pointOn(u.path,u.s+1.2),l=Math.hypot(q.x-p.x,q.z-p.z)||1;
      const lm=u.type==='koc'?.5:u.type==='balon'?5:2.2;u.lx=clamp(u.lx+u.vx*dt,-lm,lm);u.lz=clamp(u.lz+u.vz*dt,-lm,lm);
      const c=air||u.type==='koc'?0:u.lane;let nx=p.x+(q.z-p.z)/l*c+u.lx,nz=p.z-(q.x-p.x)/l*c+u.lz;
      if(!air&&U.yol!=='deniz'&&nearDeck(nx,nz)&&!canStand(u,nx,nz)){u.lx*=.5;u.lz*=.5;nx=p.x;nz=p.z}     // a side-step that would leave the bridge or the bank keeps to the middle of the way
      // a body held back by someone in the way walks on from where it stands: it is never snapped forward onto the path and shoved back
      // again the next moment (that tug of war made men and horses shake on the spot). Blocked too long on the way to a muster spot, it waits where it is
      if(!air&&U.yol!=='deniz'&&simT-(u.shT||-9)<.4&&u.end-u.s<14&&!(u.nsT>simT)){const dx=nx-u.x,dz=nz-u.z,dd=Math.hypot(dx,dz),mx=step*1.5+.04;
        if(dd>mx){u.x+=dx/dd*mx;u.z+=dz/dd*mx;u.s=Math.max(0,u.s-st*.9);if((u.blk=(u.blk||0)+dt)>2.5){const q=pointOn(u.path,u.path.len);if(u.rs!=null&&Math.hypot(q.x-u.x,q.z-u.z)<7){u.end=u.s;u.back=20}else u.nsT=simT+4;u.blk=0}}else{u.x=nx;u.z=nz;u.blk=0}}
      else{u.x=nx;u.z=nz;u.blk=0}
      u.face=null;u.road=true}
    else if(air&&!own&&u.cmd&&u.siege&&(()=>{const a=u.id*2.399,r=5+(u.id%3)*3.2,tx=home.x+Math.cos(a)*r,tz=home.z+Math.sin(a)*r,d=Math.hypot(tx-u.x,tz-u.z);if(d<1.2)return false;const k=Math.min(d,step);u.x+=(tx-u.x)/d*k;u.z+=(tz-u.z)/d*k;return true})()){}     // each balloon takes its own spot over the castle, never the same one
    else if(!own&&u.cmd&&u.siege&&dh>(air?13:u.type==='koc'?CH+TANK_R-2:CH+5.5)){            // sent at the castle but not there yet: close in, never strike from afar
      if(air){u.x+=(home.x-u.x)/dh*step;u.z+=(home.z-u.z)/dh*step}
      else if(!u.rp){u.rp=1;const gq=gateApproach(D.seat,u),n=U.yol==='kara'?nav({x:u.x,z:u.z},gq):[{x:u.x,z:u.z},gq];if(n){u.path=polyPath(n);u.s=0;u.end=Math.max(0,u.path.len-1)}else u.siege=false}
      else u.siege=false}
    else if(own||(u.cmd&&!u.siege&&dh>20)){u.atk=false}         // a held position: stand and wait for orders
    else if(air){if(u.bomb<=0){u.bomb=2;const x=home.x+(Math.random()-.5)*12,z=home.z+(Math.random()-.5)*12;balloonBomb(D,u,x,z,surfaceY(x,z),(X,Z)=>{if(D.dead)return;bombSplash(D,X,Z,null,u.from);damageCastle(D,U.dmg,X,Z);hurtArchers(D,X,Z,10,U.dmg*3.5);hurtLauncher(D,X,Z,U.dmg*2.5)})}}
    else if(u.type!=='dalgic'&&u.type!=='atli'&&wallGap(D.seat,u)>(u.type==='koc'?TANK_R-1:u.type==='atli'?4.4:3.2)){     // out of reach of the wall: press closer, or wait for room — nobody strikes from three horse-lengths back
      const nx=u.x+(home.x-u.x)/dh*step*.7,nz=u.z+(home.z-u.z)/dh*step*.7;u.atk=false;if(canStand(u,nx,nz)){u.x=nx;u.z=nz;u.face=Math.atan2(home.x-u.x,home.z-u.z);u.moving=true}continue}
    else{const g=u.type==='dalgic'||u.type==='atli';u.atk=true;u.cdM=u.type==='atli'?.3:g?.45:u.type==='koc'?TANK_CD:1.5;u.face=Math.atan2(home.x-u.x,home.z-u.z);if(u.cd<=0&&(u.type!=='koc'||aimed(u,dt))){u.cd=u.cdM;if(g)gunFx(D,u,home.x+(Math.random()-.5)*5,heightAt(home.x,home.z)+5+Math.random()*6,home.z+(Math.random()-.5)*5);else if(u.type==='koc'){const k=Math.max(0,Math.hypot(home.x-u.x,home.z-u.z)-CH),hx=u.x+Math.sin(u.face)*k+(Math.random()-.5)*3,hz=u.z+Math.cos(u.face)*k+(Math.random()-.5)*3;tankFire(D,u,hx,heightAt(hx,hz)+2+Math.random()*4,hz)}else boom(u.x+Math.sin(u.face)*2.5,3,u.z+Math.cos(u.face)*2.5,.8,'#ffb060');damageCastle(D,u.type==='atli'?.7:g?.8:u.type==='koc'?U.dmg*.6:U.dmg,u.x,u.z);if(D.dead)return}}
    u.moving=!u.atk&&!(u.s>=u.end&&!u.tgt&&!u.off);
    if(!air&&!u.road&&(u.vx||u.vz)){const nx=u.x+u.vx*dt,nz=u.z+u.vz*dt;if(canStand(u,nx,nz)){u.x=nx;u.z=nz}}u.road=false;   // jostling never shoves anyone off a bridge
  }
  navalSep(D,dt);bigSep(D);balloonSep(D,dt);droneSep(D,dt);
  if(!DEAD)for(const t of D.towers){
    const T=TOWERS[t.type];if(T.duvar||(t.bt>0&&!t.up))continue;t.cd-=dt;const HD=HEAD[t.type];
    // the head keeps tracking its target between shots, and only fires once it is pointing at it
    if(t.tg&&(t.tg.hp<=0||t.tg.done||t.tg.ret||t.tg.fall!=null))t.tg=null;
    if(t.tg&&HD)t.yaw=turnTo(t.yaw||0,Math.atan2(-(t.tg.z-t.z),t.tg.x-t.x),HD.rate*dt);
    if(t.tg&&dt>0){if(t.tpx!=null){const k=Math.min(1,dt*4);t.tvx=lerp(t.tvx||0,clamp((t.tg.x-t.tpx)/dt,-30,30),k);t.tvz=lerp(t.tvz||0,clamp((t.tg.z-t.tpz)/dt,-30,30),k)}t.tpx=t.tg.x;t.tpz=t.tg.z}else{t.tpx=null;t.tvx=t.tvz=0}     // how fast the target is really moving
    if(t.cd>0)continue;
    const r=T.menzil+(t.lvl-1)*3;let best=null,bd=1e9;
    for(const u of near4(D)){
      if(u.hp<=0||u.ret||u.from===D.seat||u.fall!=null||u.emerge>0||u.dove!=null||allied(u.from,D.seat)||(D.smk&&D.smk.length&&inSmoke(D,u.x,u.z)))continue;const Y=UNITS[u.type].yol;let rr=r;if(u.type==='denizalti'||TUT&&u.type==='drone')continue;     // a submarine runs submerged: no gun can see it
      if(u.type==='gemi'){if(!T.gemi)continue;rr=shipR(t)}
      else if(Y==='ucak'?(!T.ucak&&!(t.type==='ok'&&lowPlane(u))||u.ph==='roll'):Y==='fuze'?!T.fuze:Y==='hava'?!T.hava:!T.yer)continue;
      let d=Math.hypot(u.x-t.x,u.z-t.z)-(u===t.tg?6:0);if(d<rr&&d<bd&&t.type==='top'&&!naval(u.type)){if(Math.hypot(u.x-home.x,u.z-home.z)<CH*1.4)d+=10;for(const o of D.units)if(o.from===D.seat&&o.type!=='isci'&&Math.abs(o.x-u.x)<3.5&&Math.abs(o.z-u.z)<3.5){d+=14;break}}if(d<rr&&d<bd&&(T.gudumlu||t.type==='top'||losOK(t.x,heightAt(t.x,t.z)+(t.top||5)+.6,t.z,u.x,tgtY(u),u.z))){bd=d;best=u}}
    if(!best){t.tg=null;t.cd=.15;continue}
    if(best!==t.tg){t.tg=best;t.tpx=null;t.tvx=t.tvz=0;if(HD){t.yaw=turnTo(t.yaw||0,Math.atan2(-(best.z-t.z),best.x-t.x),HD.rate*dt)}}
    if(HD){const want=Math.atan2(-(best.z-t.z),best.x-t.x);let df=want-(t.yaw||0);while(df>Math.PI)df-=2*Math.PI;while(df<-Math.PI)df+=2*Math.PI;if(Math.abs(df)>.22)continue}
    t.cd=1/T.hiz;const dmg=T.dmg*(1+.6*(t.lvl-1)),gy=heightAt(t.x,t.z),cs=Math.cos(t.yaw||0),sn=-Math.sin(t.yaw||0),mz=HD?HD.mz:0,mx0=t.x+cs*mz,mz0=t.z+sn*mz,my0=gy+(t.top||5);
    if(T.gudumlu){homing(D,mx0,my0+.6,mz0,best,dmg);t.kick=.6;fxAt(D,t.x,t.z,'roket');continue}
    if(t.type==='top'){         // a real cannonball: leaves the muzzle in a puff, arcs over and bursts where the target will be
      const d=Math.hypot(best.x-mx0,best.z-mz0),dur=.35+d/55,ax=best.x+(t.tvx||0)*dur*.9,az=best.z+(t.tvz||0)*dur*.9;     // aim where it will be, from how it is actually moving
      const from=D.seat,nav=naval(best.type),R=T.alan,tgt=best;
      shell(D,mx0,my0,mz0,ax,az,dur,.4+d*.07,'art',(x,z)=>{
        if(nav){if(!tgt.done&&tgt.fall==null&&Math.hypot(tgt.x-x,tgt.z-z)<8)tgt.hp-=dmg;splash(x,z,2);explode(x,z,1.4)}
        else{explode(x,z,1.05);crater(x,z,2.3+Math.random()*.5);boom(x,1.2,z,R*.35,'#ffd27a');burst(x,heightAt(x,z)+.4,z,5,['#6b5232','#8a6a42','#4d3a24'],6,.8,.3);hurtArchers(D,x,z,R,dmg*.5);{const hc=castlePos(D.seat);if(Math.hypot(hc.x-x,hc.z-z)<CH*1.3)damageCastle(D,dmg*.25,x,z)}
          areaOn(D,x,z,R,dmg,from,0);areaRest(D,x,z,R,dmg,from,0);
          for(const t of D.towers.slice()){if(t.type==='duvar')continue;const e=Math.hypot(t.x-x,t.z-z);if(e<R*.7){t.hp-=dmg*.6*(1-e/R);t.shake=.2;if(t.hp<=0){explode(t.x,t.z,2);removeTower(D,t)}}}}
        fxAt(D,x,z,'gulle')});
      flame(mx0,my0,mz0,2.6,.18);puff(mx0+cs,my0+.3,mz0+sn,1.6,2.2,.7,.8,.5);t.kick=1;fxAt(D,t.x,t.z,'top');continue}
    best.hp-=best.type==='fuze'?dmg*1.8:dmg*armour(best,t.x,t.z);ours(D,best);tracer(mx0,my0+.1,mz0,best.x,altOf(best),best.z,t.type==='ok'?.14:.09);if(t.type==='hava'){flame(mx0,my0+1.2,mz0,1.2,.08);t.kick=.4}else if(t.type==='ok'){t.kick=.25;t.fT=now()}fxAt(D,t.x,t.z,t.type==='hava'?'flak':'okcu');
  }
  {const A=CARCH[D.seat],H=achOf(D);if(A)for(let k=0;k<4;k++){if(H[k]<=0)continue;const q=A[k],key='kc'+k;D[key]=(D[key]||0)-dt;if(D[key]>0)continue;let best=null,bd=KEEP.menzil;
    for(const u of near4(D)){if(u.hp<=0||u.ret||u.fall!=null||u.emerge>0||u.dove!=null||allied(u.from,D.seat)||(D.smk&&D.smk.length&&inSmoke(D,u.x,u.z)))continue;const Y=UNITS[u.type].yol;if(Y==='deniz'||Y==='ucak'&&!lowPlane(u)||Y==='fuze')continue;const d=Math.hypot(u.x-q.x,u.z-q.z);if(d<bd&&losOK(q.x,q.y+2.1,q.z,u.x,tgtY(u),u.z)){bd=d;best=u}}
    if(best){D[key]=1/KEEP.hiz;best.hp-=KEEP.dmg;ours(D,best);q.shT=now();q.want=Math.atan2(-(best.z-q.z),best.x-q.x);tracer(q.x,q.y+2.1,q.z,best.x,best.type==='ucak'?altOf(best):unitY(UNITS[best.type],best.x,best.z)+1.2,best.z);fxAt(D,q.x,q.z,'okcu')}else D[key]=.3}}
  keepOut(D,dt);towerOut(D);tankCrush(D);
  const left=[];
  for(const u of D.units){
    if(u.done)continue;
    if(u.fall!=null){left.push(u);continue}
    if(u.type==='isci'&&u.hp<=0){bodyOf('isci',u.x,u.z,u.dir,u.from);sparks(u.x,u.z);boom(u.x,1,u.z,.8,'#d0d0d0');const t=D.towers.find(o=>o.id===u.site);if(t&&t.bt>0){t.bt+=3;t.BT=Math.max(t.BT,t.bt)}if(D===ME)tip(TL('Bir işçin öldü, yapım uzadı','A worker died, building takes longer'));continue}
    if(u.hp<=0&&!u.wkd&&!u.done){u.wkd=1;if(!u.gone&&u.sink==null){const t=u.type,gy=Math.max(heightAt(u.x,u.z),0);if(t==='koc'){wreckOf(t,u.x,unitY(UNITS.koc,u.x,u.z),u.z,u.dir,0);explode(u.x,u.z,1.7);boom(u.x,gy+2.2,u.z,4.2,'#ff8a30');fxAt(D,u.x,u.z,'bomba')}else if(t==='atli'){wreckOf(t,u.x,Math.max(unitY(UNITS.atli,u.x,u.z),.1),u.z,u.dir,u.moving===false?0:9);boom(u.x,gy+1.6,u.z,2.6,'#ff8a30');burst(u.x,gy+1.4,u.z,8,['#ffb347','#5d6650','#2a2d31'],8,1.1,.24)}else if(t==='denizalti'){wreckOf(t,u.x,-.8,u.z,u.dir,0);splash(u.x,u.z,5);boom(u.x,1,u.z,3,'#d8f2ff');puff(u.x,1,u.z,4,3,.85,1.6,1)}else if(t==='dalgic'||t==='piyade'||t==='isci')bodyOf(t,u.x,u.z,u.dir,u.from)}}
    if(u.hp<=0)bounty(D,u);     // exactly one side is paid for every kill, however many shots land in the same instant
    if(u.hp<=0&&u.fk&&!u.byHome&&u.type!=='balon'&&u.type!=='gemi'&&u.type!=='ucak'){if(!u.gone)sparks(u.x,u.z);continue}     // fell in a fight between attackers: no bounty for the land's owner
    if(u.hp<=0&&u.type==='drone'){if(TUT&&u.from===0){tutFlags.droneDown=(tutFlags.droneDown||0)+1;tutFlags.downT=now()}const y=u.alt||DRONE_ALT;boom(u.x,y,u.z,2.2,'#ff8a30');burst(u.x,y,u.z,12,['#2b2e33','#ffb347','#555'],8,1.2,.2);wreckOf('drone',u.x,y,u.z,u.hd2??u.hd??u.dir,10);fxAt(D,u.x,u.z,'dronVur');continue}
    if(u.hp<=0&&u.type==='fuze'){const y=fuzeY(u);boom(u.x,y,u.z,7,'#ff7a2a');boom(u.x,y+1.5,u.z,3.5,'#ffe08a');burst(u.x,y,u.z,24,['#ffb347','#ff7a2a','#3a3a3a','#ffe08a','#666'],15,1.5,.32,22);fxAt(D,u.x,u.z,'roketVur');continue}
    if(u.hp<=0){if(!u.gone)boom(u.x,u.type==='balon'?20:2,u.z,1.5,'#d0d0d0');
      if(u.crash)continue;if(u.type==='balon'||u.type==='ucak'||u.type==='gemi'){u.fall=0;u.y=u.type==='ucak'?u.alt:u.type==='balon'?u.balt??20:20;u.y0=u.y;if(u.type!=='balon')explode(u.x,u.z,2);left.push(u)}
      continue}
    left.push(u)}
  D.units=left;
}
// a tank fires only once its barrel has come round onto the target (after three seconds it fires anyway, if something keeps the gun from turning)
function aimed(u,dt){if(document.hidden||u.face==null||Math.abs(angD((u.dir||0)+(u.ta||0),u.face))<.2){u.aimW=0;return true}u.aimW=(u.aimW||0)+dt;if(u.aimW>3){u.aimW=0;return true}return false}
// a tank is thick in front and thin behind: what comes from the front half bounces off a little, what gets round to its back hurts it far more
function armour(o,x,z){if(o.type!=='koc')return 1;const a=Math.abs(angD(o.dir||0,Math.atan2(x-o.x,z-o.z)));if(a>2.1){if(Math.random()<.25)burst(o.x,Math.max(heightAt(o.x,o.z),0)+1.6,o.z,3,['#ffb347','#ffe08a'],5,.5,.12);return 1.7}return a<1?.8:1.15}
function bounty(D,u){const m=UNITS[u.type]&&UNITS[u.type].odul;if(!m||u.paidB)return;u.paidB=true;const ok=s=>s!=null&&P[s]&&!P[s].dead&&!allied(s,u.from);let by=null;
  if(u.from===D.seat||allied(u.from,D.seat)){if(TUT||!POP[u.type]&&u.type!=='gemi'&&u.type!=='ucak'&&u.type!=='denizalti')return;by=ok(u.hitBy)?u.hitBy:foeNear(D,u.x,u.z,60)}
  else by=!TUT&&u.fk&&!u.byHome&&ok(u.hitBy)?u.hitBy:D.seat;
  if(by!=null)spoils(by,m,u.x,u.z)}
// the bomber: rolls down its runway (crushing anyone in the way), climbs, carpets the target base, flies home and lands
function crush(u){
  const O=P[u.from];if(!O)return;
  if(local(O)){for(const o of O.units)if(fighter(o.type)&&!o.ret&&o.hp>0&&!allied(o.from,u.from)&&Math.hypot(o.x-u.x,o.z-u.z)<4.4){o.hp=0;o.fk=true;o.hitBy=u.from;o.byHome=false;sparks(o.x,o.z)}}
  else{u.ezT=(u.ezT||0)-.05;if(u.ezT<=0){u.ezT=.2;say('ez',{to:u.from,by:u.from,x:Math.round(u.x),z:Math.round(u.z)})}}
}
// a bomber's way home: if the straight line runs near an enemy castle, out to the open sea first and round the ring of water instead
// the bomber's way between two points: over open water wherever it can, wide of every castle but the one it is bombing, with no sharp turns.
// A coarse search over the map (sea cheap, land dear, castles forbidden), then straightened wherever a straight leg is no worse
const PALT=42;
// how unwelcome a spot is to a bomber: under flak worst, then inside a rocket battery's reach, then near marksmen or a castle
function airRisk(seats){const L0=[];for(const s of seats){const D=P[s];if(!D||!D.on||D.dead)continue;const c=castlePos(s);L0.push([c.x,c.z,66,5]);for(const t of D.towers){const T=TOWERS[t.type];if(T.duvar||t.bt>0&&!t.up)continue;L0.push([t.x,t.z,t.type==='roket'?T.menzil+4:t.type==='hava'?T.menzil+10:t.type==='ok'?32:20,t.type==='hava'?9:t.type==='roket'?3:3])}}
  return(x,z)=>{let r=0;for(const q of L0){const dx=x-q[0],dz=z-q[1],d2=dx*dx+dz*dz;if(d2<q[2]*q[2])r+=q[3]*(1.15-Math.sqrt(d2)/q[2])}return r}}
function skyRoute(a,b,avoid){const risk0=airRisk(avoid),RC2=new Map(),risk=(x,z)=>{const k=Math.round(x/6)*4099+Math.round(z/6);let v=RC2.get(k);if(v==null)RC2.set(k,v=risk0(x,z));return v};const G=20,E=VIEW+40,N=Math.ceil(2*E/G)+1,ix=x=>clamp(Math.round((x+E)/G),0,N-1),pt=i=>-E+i*G;
  const cs=avoid.map(s=>castlePos(s)),bad=(x,z)=>{for(const c of cs)if(Math.hypot(c.x-x,c.z-z)<52)return true;return false};
  const land=(x,z)=>!KARA&&shoreOf(x,z)>-2?1:0;
  const legCost=(x0,z0,x1,z1)=>{const l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(l/7));let c=0;for(let i=0;i<=n;i++){const k=i/n,x=x0+(x1-x0)*k,z=z0+(z1-z0)*k;if(bad(x,z))return 1e9;c+=2.2*land(x,z)+risk(x,z)}return l*(1+c/(n+1))};
  const S=[ix(a.x),ix(a.z)],T=[ix(b.x),ix(b.z)],key=(i,j)=>i+j*N,g=new Float64Array(N*N).fill(1e18),prev=new Int32Array(N*N).fill(-1),done=new Uint8Array(N*N);
  const h=(i,j)=>Math.hypot(pt(i)-b.x,pt(j)-b.z),open=[[h(S[0],S[1]),S[0],S[1]]];g[key(S[0],S[1])]=0;let it=0;
  while(open.length&&it++<6000){let bi=0;for(let q=1;q<open.length;q++)if(open[q][0]<open[bi][0])bi=q;const[,i,j]=open[bi];open[bi]=open[open.length-1];open.pop();const k=key(i,j);if(done[k])continue;done[k]=1;if(i===T[0]&&j===T[1])break;
    for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){if(!di&&!dj)continue;const ni=i+di,nj=j+dj;if(ni<0||nj<0||ni>=N||nj>=N)continue;const nk=key(ni,nj);if(done[nk])continue;
      const x=pt(ni),z=pt(nj),st=Math.hypot(di,dj)*G,c=bad(x,z)&&!(ni===T[0]&&nj===T[1])?1e7:st*(1+2.2*land(x,z)+risk(x,z)),ng=g[k]+c;if(ng<g[nk]){g[nk]=ng;prev[nk]=k;open.push([ng+h(ni,nj),ni,nj])}}}
  let k=key(T[0],T[1]);const path=[];if(prev[k]<0&&k!==key(S[0],S[1]))return[b];while(k>=0){path.unshift({x:pt(k%N),z:pt((k/N)|0)});k=prev[k]}
  path[0]={x:a.x,z:a.z};path[path.length-1]={x:b.x,z:b.z};
  // straighten: from each point jump to the farthest later one a straight leg reaches at no extra cost
  const out=[path[0]];let i=0;while(i<path.length-1){let best=i+1,acc=0;const pc=[0];for(let q=i+1;q<path.length;q++){acc+=legCost(path[q-1].x,path[q-1].z,path[q].x,path[q].z);pc.push(acc)}
    for(let q=path.length-1;q>i+1;q--){const c=legCost(path[i].x,path[i].z,path[q].x,path[q].z);if(c<1e8&&c<=pc[q-i]*1.04+2){best=q;break}}out.push(path[best]);i=best}
  return out.slice(1)}
const foesOf=s=>P.filter(O=>O.on&&!O.dead&&O.seat!==s&&!allied(O.seat,s)).map(O=>O.seat);
// the hangar at the head of every runway: just big enough for one bomber. It is built and kept in there, and comes back there after a run
const hangOf=s=>{const r=RWY[s];if(!r)return null;const ux=(r.b.x-r.a.x)/r.len,uz=(r.b.z-r.a.z)/r.len;const q=8-(r.hs||0);return{x:r.a.x+ux*q,z:r.a.z+uz*q,ux,uz,fx:r.a.x+ux*(q+21),fz:r.a.z+uz*(q+21),px:r.a.x+ux*(q+14),pz:r.a.z+uz*(q+14)}};     // px,pz: where the bomber stands ready, out on the tarmac in front of the open doors, in plain sight
function homeWay(u,AP){if(DUEL)return[];const near=(ax,az,bx,bz)=>{for(const O of P){if(!O.on||O.dead||O.seat===u.from||allied(O.seat,u.from))continue;const c=castlePos(O.seat),vx=bx-ax,vz=bz-az,l2=vx*vx+vz*vz||1,t=clamp(((c.x-ax)*vx+(c.z-az)*vz)/l2,0,1);if(Math.hypot(ax+vx*t-c.x,az+vz*t-c.z)<80)return true}return false};
  if(!near(u.x,u.z,AP.x,AP.z))return[];const R=200,a0=Math.atan2(u.z,u.x),a1=Math.atan2(AP.z,AP.x);let d=a1-a0;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
  const n=Math.max(1,Math.ceil(Math.abs(d)/.45)),out=[];for(let i=0;i<=n;i++){const a=a0+d*i/n;out.push({x:Math.cos(a)*R,z:Math.sin(a)*R})}return out}
function planeTick(D,u,dt,home){
  const U=UNITS.ucak,rw=RWY[u.from];u.t2=(u.t2||0)+dt;
  const steer=(tx,tz,rate)=>{let d=Math.atan2(tx-u.x,tz-u.z)-u.hd;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;const lo=u.alt-heightAt(u.x,u.z)<11&&u.ph==='fly'?.4:1;u.hr=lerp(u.hr||0,clamp(d*1.5,-1,1)*rate*lo,Math.min(1,dt*3.4));u.hd+=u.hr*dt},fwd=sp=>{u.x+=Math.sin(u.hd)*sp*dt;u.z+=Math.cos(u.hd)*sp*dt};
  if(u.ph==='park'){u.alt=heightAt(u.x,u.z)+1.3;u.moving=false;u.spd=0;u.ammo=PLANE_AMMO;if(u.hp<U.hp)u.hp=Math.min(U.hp,u.hp+dt*9);return}     // parked, it is patched up little by little
  if(u.ph==='back'){const H=hangOf(u.from);if(!H){u.done=true;return}u.alt=heightAt(u.x,u.z)+1.3;u.hd=Math.atan2(H.ux,H.uz);
    if(u.gate!=null&&u.gate<1.2){u.gate+=dt;u.moving=false;return}
    const d=(H.px-u.x)*H.ux+(H.pz-u.z)*H.uz;u.moving=true;if(Math.abs(d)<.12){u.x=H.px;u.z=H.pz;u.ph='park';u.moving=false;if(D===ME&&!DRV)tip(TL('✈ Uçağın hangarın önünde hazır. Yakından uçurmak için mor düğmeye bas ya da uçağa dokun.','✈ Your bomber stands ready in front of the hangar. Press the purple button or tap the plane to fly it yourself.'));return}
    const sp=clamp(d*1.4,-2.6,3.4),st=Math.abs(sp)<.35?Math.sign(d)*.35:sp;u.x+=H.ux*st*dt;u.z+=H.uz*st*dt;return}     // rolled out of the hangar, or pushed back a few steps after a landing, to its stand before the doors
  if(u.ph==='taxi'){const r=RWY[u.from],H=hangOf(u.from);if(!r||!H){u.done=true;return}const px=H.fx,pz=H.fz,d=Math.hypot(px-u.x,pz-u.z);
    u.alt=heightAt(u.x,u.z)+1.3;if(d<1.2){u.ph='turn';u.x=px;u.z=pz;u.nb=0;u.t2=0;u.via=null;u.bp=null;u.wi=0;return}
    steer(px,pz,1.6);u.spd=Math.max(Math.min(u.spd||6,Math.sqrt(2*3.6*d)+.6),1.2);if(d>16&&u.spd<5)u.spd=Math.min(5,u.spd+dt*2);if(u.spd>8&&Math.random()<dt*10)puff(u.x,u.alt-.8,u.z,1.1,1.2,.65,.4,.7);fwd(Math.min(u.spd,d/dt*.5));return}
  const from=u.from,bomb=(x,z)=>{u.bT=now();const d0=Math.hypot(x-u.x,z-u.z);shell(D,u.x,u.alt-1.2,u.z,x,z,1.1+d0*.01,0,'bomb',(x,z)=>{explode(x,z,2.4);crater(x,z,3.4);fxAt(D,x,z,'bomba');blast(D,x,z,8,175,55,from,85);if(D.seat!==from)for(const t of D.towers.slice())if(t.type==='duvar'&&Math.hypot(t.x-x,t.z-z)<7){explode(t.x,t.z,1.6);removeTower(D,t)}})};     // heavy bombs: walls under them go down outright
  const drop=()=>{u.dropT-=dt;if(u.dropT>0||u.nb>=12)return;u.dropT=.3;u.nb++;bomb(u.x+Math.sin(u.hd)*12,u.z+Math.cos(u.hd)*12)};
  const over=()=>seatAt(u.x,u.z)===D.seat&&(Math.hypot(u.x-home.x,u.z-home.z)<46||D.towers.some(t=>t.type!=='duvar'&&Math.hypot(t.x-u.x,t.z-u.z)<9));
  const treeUp=(wd=12)=>{let f=0;const sx=Math.sin(u.hd),cz=Math.cos(u.hd);for(const p of PROPS){if(!p.alive||p.k.startsWith('rock'))continue;const dx=p.x-u.x,dz=p.z-u.z,a=dx*sx+dz*cz;if(a<-9||a>26||Math.abs(dx*cz-dz*sx)>wd)continue;f=Math.max(f,p.y+(p.k==='broad'?11.9:15.2)*p.s*(p.ay||1)+2.4)}return f};
  if(u.ph==='roll'){const dx=rw.b.x-rw.a.x,dz=rw.b.z-rw.a.z,l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,g0=heightAt(u.x,u.z)+1.3;u.moving=true;
    // the doors slide open, the engines cough and run up; it rolls out slowly, then full power: the tail comes up, the nose lifts, and it leaves the ground two thirds of the way down
    if((u.gate=(u.gate??9)+dt)<1.35){u.spd=0;u.alt=g0;if(Math.random()<dt*9)for(const q of[-3.1,3.1])puff(u.x+uz*q-ux*2,g0+.3,u.z-ux*q-uz*2,.8,1.3,.45,.5,.4);return}
    const gone=(u.x-rw.a.x)*ux+(u.z-rw.a.z)*uz;u.spd=gone<13?Math.min(7,(u.spd||0)+dt*5):Math.min(U.sp*1.05,u.spd+dt*(10.5));u.x+=ux*u.spd*dt;u.z+=uz*u.spd*dt;
    const up=Math.max(0,gone-l*.62);u.alt=g0+up*up*.0085;u.nose=gone>l*.45?-.1:gone>13?.02:0;crush(u);if(gone>13&&up<=0&&Math.random()<dt*14)puff(u.x-ux*4,g0-.8,u.z-uz*4,1.3,1.5,.6,.5,1);
    if(gone>=l){u.ph='fly';u.vy=.017*(l*.38)*u.spd;u.nose=0;fxAt(D,u.x,u.z,'roket')}return}
  if(u.ph!=='land'&&u.ph!=='final'){const tf=u.alt<24?treeUp():0;u.vy=lerp(u.vy||0,clamp((PALT-u.alt)*.55,-5,7.5),Math.min(1,dt*1.3));if(u.alt<tf)u.vy=Math.max(u.vy,Math.min(13,(tf-u.alt)*2));u.alt+=u.vy*dt}
  if(u.ph==='fly'&&u.via&&(u.wi||0)<u.via.length){const wi=u.wi||0,w=u.via[wi];steer(w.x,w.z,1.1);fwd(U.sp);
    // a waypoint inside the turning circle would have the bomber circling it for ever: once it is behind, take the next one
    const dx=w.x-u.x,dz=w.z-u.z,d=Math.hypot(dx,dz)||1,ahead=(dx*Math.sin(u.hd)+dz*Math.cos(u.hd))/d;if(d<14||(d<70&&ahead<-.2))u.wi=wi+1;
    if(u.bp&&wi>=(u.vb??1)&&u.nb<u.bp.length){const dx=Math.cos(u.ln[2]),dz=Math.sin(u.ln[2]),a=u.via[u.vb??1],t=(u.x-a.x)*dx+(u.z-a.z)*dz,lead=u.alt*.2;      // released a little early so it lands on its mark
      while(u.nb<u.bp.length&&t+lead>=u.nb*RUN_L/(RUN_N-1)){const q=u.bp[u.nb++];bomb(q.x,q.z)}}
    else if(!u.bp&&wi===(u.vb??1)){const a=u.via[(u.vb??1)-1],b=u.via[u.vb??1],l2=(b.x-a.x)**2+(b.z-a.z)**2,t=((u.x-a.x)*(b.x-a.x)+(u.z-a.z)*(b.z-a.z))/l2;if(t>.26&&seatAt(u.x,u.z)===D.seat)drop()}
    if(u.wi>=u.via.length||u.t2>170)u.ph='home';return}
  if(u.ph==='fly'){steer(home.x,home.z,.9);fwd(U.sp);if(Math.hypot(u.x-home.x,u.z-home.z)<46&&seatAt(u.x,u.z)===D.seat){u.ph='bomb';u.dropT=0}return}
  if(u.ph==='bomb'){fwd(U.sp);drop();
    if(u.nb>=12||Math.hypot(u.x-home.x,u.z-home.z)>54)u.ph='home';return}
  const c=rw?rw.c:castlePos(u.from);
  if(u.ph==='home'&&D.seat!==u.from){u.done=true;const O=P[u.from];if(O&&!O.dead){if(local(O))comeHome(O,'ucak',D.seat,0,u.hp,u.x,u.z,u.hd,u.alt,undefined,u.id);else say('home',{to:u.from,type:'ucak',from:D.seat,s:0,hp:Math.round(u.hp),x:Math.round(u.x),z:Math.round(u.z),hd:+u.hd.toFixed(3),al:Math.round(u.alt),id:u.id})}return}
  // back over its own land: out past the far end of the runway on one side of it, a wide turn onto its centre line, one long steady glide, a flare, and it settles on its wheels.
  // It is flown by following the centre line, not by aiming at a point, so it never swerves at the last moment, and speed and height change only gently
  if(rw&&D.seat===u.from&&D.rwState===2&&(u.ph==='home'||u.ph==='land'||u.ph==='final')){const ux=(rw.b.x-rw.a.x)/rw.len,uz=(rw.b.z-rw.a.z)/rw.len,nx=-uz,nz=ux,out=(u.x-rw.b.x)*ux+(u.z-rw.b.z)*uz,off=(u.x-rw.b.x)*nx+(u.z-rw.b.z)*nz,gy=Math.max(heightAt(u.x,u.z),0)+1.3,W=(a,b)=>({x:rw.b.x+ux*a+nx*b,z:rw.b.z+uz*a+nz*b});
    const clr=w=>{const sx=Math.sin(u.hd),cz=Math.cos(u.hd);let f=treeUp(w);for(const k of[0,12,26])f=Math.max(f,outTop(u.x+sx*k,u.z+cz*k,7)+3);return f},climb=(want,r)=>{u.vy=lerp(u.vy||0,clamp((want-u.alt)*.9,-r,r*1.3),Math.min(1,dt*1.8));u.alt=Math.max(gy,u.alt+u.vy*dt)};     // near the ground it sinks slower and slower: that is the flare
    if(u.ph!=='final'){
      if(!u.hw){     // which side of the strip to come round on, and how far out: wherever the guns of others reach least
        const rk=airRisk(foesOf(u.from)),facing=-(Math.sin(u.hd)*ux+Math.cos(u.hd)*uz),lined=out>66&&out<140&&Math.abs(off)<out*.22&&facing>.75;let bs=null;
        for(const sd of[-1,1])for(const L1 of[64,56]){let c=(62-L1)*.05+(off*sd<0?.6:0);for(const[p,q]of[[10,44],[L1*.6,42],[L1,36],[L1+15,18],[L1,2],[L1*.6,0]]){const w=W(p,q*sd);c+=rk(w.x,w.z)*2+Math.max(0,outTop(w.x,w.z,8)-16)*.2}if(!bs||c<bs.c)bs={c,sd,L1}}
        const E1=W(6,bs.sd*44),E2=W(bs.L1,bs.sd*38);let pre=[];if(!lined)try{pre=skyRoute({x:u.x,z:u.z},E1,foesOf(u.from)).slice(0,-1)}catch(e){}u.hw=lined?[]:[...pre,E1,E2];u.spd=u.spd||U.sp;u.hT=0}
      if(u.hw.length){const w=u.hw[0],last=u.hw.length<=2;u.hT+=dt;steer(w.x,w.z,last?1.15:.85);u.spd=lerp(u.spd||U.sp,last?U.sp*.8:U.sp,Math.min(1,dt*.9));fwd(u.spd);climb(Math.max(last?18:PALT,clr()),9);
        const dx=w.x-u.x,dz=w.z-u.z,d=Math.hypot(dx,dz)||1,ah=(dx*Math.sin(u.hd)+dz*Math.cos(u.hd))/d;if(d<(last?13:20)||(d<(u.hw.length===1?20:last?40:64)&&ah<-.1)||u.hT>(u.hw.length===1?12:26)){u.hw.shift();u.hT=0}return}
      u.ph='final';u.fT=0}
    // final: it follows the centre line; whatever is left of a sideways error is taken off gently on the way in, so it is always over the strip when the wheels reach for the ground
    u.fT=(u.fT||0)+dt;const aim=W(Math.max(out-(out>40?26:20),-rw.len),0);steer(aim.x,aim.z,1.25);u.spd=lerp(u.spd||U.sp,out>50?U.sp*.76:out>16?U.sp*.66:U.sp*.56,Math.min(1,dt*.9));fwd(u.spd);
    const facing=-(Math.sin(u.hd)*ux+Math.cos(u.hd)*uz);if(facing>.55&&out<62){const k=clamp(off*.9,-5.5,5.5)*dt;u.x-=nx*k;u.z-=nz*k}
    if(out<16&&facing>.5){const want=Math.atan2(-ux,-uz);u.hd+=clamp(angD(u.hd,want),-.9*dt,.9*dt)}
    const d0=26,dd=Math.max(0,out+4),gl=dd<d0?.21*dd*dd/(2*d0):.21*(dd-d0/2);climb(facing<.3?Math.max(15,clr()):Math.max(gy+gl,out>10?clr(8.6):0),clamp((u.alt-gy)*1.15+.5,.9,out<2?12:9));
    if(out<6&&u.alt<gy+.2&&Math.abs(off)<4.5){u.alt=gy;u.vy=0;u.ph='taxi';u.hd=Math.atan2(-ux,-uz);for(const q of[-1.6,1.6])puff(u.x+nx*q,gy-.7,u.z+nz*q,1.1,1.2,.75,.4,.8)}
    else if(out<-rw.len*.62||u.fT>40){u.ph='home';u.hw=null}return}
  if(u.ph==='turn'){const r=RWY[u.from];if(!r){u.done=true;return}const want=Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z);u.hd=turnTo(u.hd,want,.9*dt);u.alt=heightAt(u.x,u.z)+1.3;if(Math.abs(angD(u.hd,want))<.02){u.hd=want;u.ph='back';u.gate=null}return}     // turns round on the spot to face down the runway, ready to go again
  if(u.ph==='home'){steer(c.x,c.z,.8);fwd(U.sp);if(Math.hypot(u.x-c.x,u.z-c.z)<70)u.ph='land';if(u.t2>140)u.done=true;return}
  const gy=Math.max(heightAt(u.x,u.z),0)+1.3;steer(c.x,c.z,1.3);fwd(U.sp*.7);u.alt=Math.max(gy,u.alt-dt*6);
  if(u.alt<=gy+.05&&Math.hypot(u.x-c.x,u.z-c.z)<34){if(rw&&D.seat===u.from&&D.rwState===2){u.ph='taxi';u.spd=U.sp*.7}else{u.done=true;refund(u.from,Math.round(U.cost/3))}}else if(u.t2>160)u.done=true;
}
// shells, bombs and guided rockets
const SHELLS=[];
// where a warship's shell leaves: the muzzle of its fore (k=0) or aft (k=1) turret, swung round to the target
const turOk=(u,k)=>{const hd=u.dir;if(hd==null||u.face==null)return true;let r=u.face-hd;while(r>Math.PI)r-=2*Math.PI;while(r<-Math.PI)r+=2*Math.PI;return k?Math.abs(r)>.7:Math.abs(r)<2.45};
// the two barrels of a turret, side by side: each fires its own shell
function shipBarrels(u,k){const m=shipMuzzle(u,k),f=u.face??u.dir??0,px=Math.cos(f)*.32,pz=-Math.sin(f)*.32;return[{x:m.x-px,z:m.z-pz,b:0},{x:m.x+px,z:m.z+pz,b:1}]}
function shipMuzzle(u,k){let hd=u.dir;if(hd==null){const q=pointOn(u.path,Math.min(u.path.len,u.s+1)),p=pointOn(u.path,Math.max(0,u.s-1));hd=Math.atan2(q.x-p.x,q.z-p.z)}
  const tz=k?-6.6:4.6,bx2=u.x+Math.sin(hd)*tz,bz=u.z+Math.cos(hd)*tz,f=u.face??hd;return{x:bx2+Math.sin(f)*4.1,z:bz+Math.cos(f)*4.1}}
// a shell with a bad number in it would never land and, piling up over a long match, crowd every new bomb out of the picture: such a shell is dropped, and the list never grows past a few hundred
function shell(D,x0,y0,z0,x1,z1,dur,arc,kind,onHit,y1){if(![x0,y0,z0,x1,z1].every(Number.isFinite))return;if(!Number.isFinite(dur)||dur<=0)dur=1;if(!Number.isFinite(arc))arc=0;if(y1!=null&&!Number.isFinite(y1))y1=undefined;
  if(SHELLS.length>360){const i=SHELLS.findIndex(s=>s.kind!=='roket');if(i>=0){const o=SHELLS.splice(i,1)[0];try{if(o.onHit)o.onHit(o.x1,o.z1)}catch(e){}}}
  SHELLS.push({D,x0,y0,z0,x1,z1,y1,t:0,dur:Math.min(dur,12),arc,kind,onHit})}
// a bomb seen on another screen: the same fall and burst, with no damage (the screen that runs the fight deals that)
function ghostBomb(x0,y0,z0,x1,z1){const gy=surfaceY(x1,z1);shell(null,x0,y0,z0,x1,z1,Math.sqrt(Math.max(1,y0-gy)/9.8*2)*.9,0,'bomb',(X,Z)=>{boom(X,gy+1.2,Z,3.4,'#ff8a30');boom(X,gy+2.2,Z,2,'#ffd27a');explode(X,Z,1.4);fxAt(ME,X,Z,'bomba')},gy)}
// the top of whatever is at a spot: a castle's keep roof or wall walk, or the ground
function surfaceY(x,z){
  for(let s=0;s<4;s++){const D=P[s];if(!D||!D.on||!SEGC[s])continue;const c=castlePos(s),dx=x-c.x,dz=z-c.z;if(dx*dx+dz*dz>(CH+2)*(CH+2)*2)continue;
    const a=CANG[s],lx=dx*Math.cos(a)+dz*Math.sin(a),lz=-dx*Math.sin(a)+dz*Math.cos(a),h0=heightAt(c.x,c.z),C=csOf(D),m=Math.max(Math.abs(lx),Math.abs(lz));
    if(Math.abs(lx)<3.9&&Math.abs(lz)<3.9)return h0+(KH+.45)*(1-C[8]*.82);
    if(m>CH-.9&&m<CH+.9)return h0+4.6*(1-.75*Math.max(...C.slice(0,8)));
    if(m<CH)return h0+.3}
  return Math.max(heightAt(x,z),0)}
// a balloon's bomber lets a bomb go: you see it fall, and it bursts on whatever it hits, roof or ground
// the blast of a balloon's bomb reaches everyone and everything close to where it lands, its own side's too
function bombSplash(D,x,z,skip,by){const pw=BLD.balon;areaOn(D,x,z,3.8,pw,by,0,skip);areaRest(D,x,z,3.8,pw,by,pw*.35);
  for(const t of D.towers.slice()){if(skip&&!skip(t))continue;const e=Math.hypot(t.x-x,t.z-z);if(e<3.2){t.hp-=BLD.balon*.35;t.shake=.25;if(t.hp<=0){explode(t.x,t.z,2);crater(t.x,t.z,3.6);removeTower(D,t)}}}
  const c=castlePos(D.seat);if(!D.dead&&Math.hypot(c.x-x,c.z-z)<CH+1.5)damageCastle(D,UNITS.balon.dmg*.6,x,z)}
function balloonBomb(D,u,x,z,y1,hit){if(u.ammo==null)u.ammo=BAL_AMMO;if(u.ammo<=0)return;u.ammo--;BTHROW.set(u.id,now());const y0=(u.balt??20)-5.3;shell(D,u.x,y0,u.z,x,z,Math.sqrt(Math.max(1,y0-y1)/9.8*2)*.9,0,'bomb',(X,Z)=>{const roof=y1>Math.max(heightAt(X,Z),0)+1.2;boom(X,y1+1.2,Z,3.4,'#ff8a30');boom(X,y1+2.2,Z,2,'#ffd27a');burst(X,y1+.6,Z,8,['#8f8a7c','#6e6a60','#3b2d24'],7,1,.3);if(!roof){explode(X,Z,1.4);crater(X,Z,3.4)}else puff(X,y1+1,Z,2.2,2.6,.6,.8,1);fxAt(D,X,Z,'bomba');hit(X,Z)},y1);u.drop=.5;u.bT=now()}
function homing(D,x,y,z,tgt,dmg){SHELLS.push({D,kind:'roket',x,y,z,tgt,dmg,vx:0,vy:26,vz:0,t:0})}
// a missile's arc: lower on short hops, so it never shoots up past a close-in camera
const fuzeH=u=>Math.min(62,12+u.path.len*.22),fuzeY=u=>{const y0=u.y0||6,t=u.t||0;return y0+((u.ey||6)-y0)*t+Math.sin(t*Math.PI)*fuzeH(u)};
const airY=o=>o.type==='drone'?(o.alt??o.deckY??DRONE_ALT):o.type==='balon'?(o.fall!=null&&o.y!=null?o.y:o.balt??20):o.type==='ucak'?(o.alt||28):unitY(UNITS[o.type],o.x,o.z)+1;
// a balloon near a castle climbs until its basket is well clear of the roof, the hut and the flag, and comes down again beyond
const balNat=(x,z)=>{let a=Math.max(20,outTop(x,z,13)+6.9);for(const p of PROPS){if(!p.alive||p.k.startsWith('rock'))continue;const dx=p.x-x,dz=p.z-z;if(dx>17||dx<-17||dz>17||dz<-17)continue;const w=(p.k==='dead'?7.2:p.k==='broad'?11.9:15.2)*p.s*(p.ay||1)+p.y+6.9;if(w>a)a=Math.max(a,lerp(w,20,smooth(4.5+3.4*p.s*(p.ax||1),17,Math.hypot(dx,dz))))}
  for(const D of P){if(!D.on||D.dead)continue;const c=castlePos(D.seat),d=Math.hypot(c.x-x,c.z-z);if(d<30)a=Math.max(a,lerp(heightAt(c.x,c.z)+KH+16.5,20,smooth(13,30,d)))}return a};
function balRise(u,dt){if(u.type!=='balon'||u.reload||u.fall!=null)return;const w=balNat(u.x,u.z);if(!u.bal0){u.bal0=1;if(u.balt==null&&w>20.05)u.balt=w}const c=u.balt??20;if(u.drive){if(c<w)u.balt=Math.min(w,c+dt*7)}else if(w>20.05||u.balt!=null){u.balt=c+clamp(w-c,-dt*3,dt*5);if(w<=20.05&&Math.abs(u.balt-20)<.05)u.balt=null}u.deckY=u.balt??null}
const altOf=u=>u.type==='drone'?(u.alt??DRONE_ALT):u.type==='ucak'?u.alt:u.type==='balon'?(u.fall!=null?u.y:u.balt??20):u.type==='fuze'?fuzeY(u):unitY(UNITS[u.type],u.x,u.z)+1.5;
function simShells(dt){
  for(let i=SHELLS.length-1;i>=0;i--){const s=SHELLS[i];s.t+=dt;
    if(s.kind==='roket'){const u=s.tgt,alive=u&&u.hp>0&&!u.done&&u.fall==null;
      if(alive){const lead=u.type==='fuze'?.25:0,ux=u.x+(u.path&&u.type==='fuze'?(pointOn(u.path,Math.min(u.path.len,u.s+UNITS.fuze.sp*lead)).x-u.x):0),uz=u.z+(u.path&&u.type==='fuze'?(pointOn(u.path,Math.min(u.path.len,u.s+UNITS.fuze.sp*lead)).z-u.z):0),ov=!losOK(s.x,s.y,s.z,ux,altOf(u),uz),dx=ux-s.x,dy=(ov?Math.max(altOf(u),22+(s.y<18?14:0)):altOf(u))-s.y,dz=uz-s.z,dh=ov&&s.y<18?.12:1,d=Math.hypot(dx*dh,dy,dz*dh)||1,k=Math.min(1,dt*5);s.vx=lerp(s.vx,dx*dh/d*75,k);s.vy=lerp(s.vy,dy/d*75,k);s.vz=lerp(s.vz,dz*dh/d*75,k);     /* with the keep in the way it climbs first, then comes down on the target from above */
        if(!ov&&Math.hypot(dx,dy,dz)<(u.type==='fuze'?6:3.2)){u.hp-=s.dmg;ours(s.D,u);boom(s.x,s.y,s.z,u.type==='fuze'?6:4,'#ff7a2a');flame(s.x,s.y,s.z,6,.35);burst(s.x,s.y,s.z,18,['#ffb347','#ff7a2a','#3a3a3a','#ffe08a'],14,1.3,.3,22);for(let j=0;j<3;j++)puff(s.x,s.y,s.z,2,2.4,.3,.5,.8);fxAt(s.D,s.x,s.z,'roketVur');SHELLS.splice(i,1);continue}}
      s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;if(s.t>4||(!alive&&s.t>1.5)){flame(s.x,s.y,s.z,4,.3);SHELLS.splice(i,1)}continue}
    if(s.t>=s.dur||!(s.t<14)){SHELLS.splice(i,1);try{if(s.onHit)s.onHit(s.x1,s.z1)}catch(e){oops(e)}}}
}
// every think: whatever the bot took from the enemy since last time is scaled by the difficulty, and it remembers when it last earned
function botThink(D){if(D.dead||TUT)return;
  if(D.lm!=null&&D.money>D.lm+.5){D.money+=(D.money-D.lm)*(DF.g-1);D.earnT=D.t}
  botThink0(D);D.lm=D.money}
function botMid(D){if(!midOn()||D.t<(DIFF?35:90)*DF.atk||D.t-(D.midT??-1e9)<(DIFF?10:25))return false;
  if(midOwn===D.seat||(midOwn>=0&&allied(midOwn,D.seat))){if(midCnt[D.seat]>=2+DIFF)return false}
  const R=D.units.filter(u=>u.from===D.seat&&u.rs!=null&&POP[u.type]&&u.type!=='balon'&&!u.done&&u.hp>(u.type==='koc'?300:30)&&(u.type!=='koc'||roadHome(D.seat)));
  const need=DIFF?3:5;if(R.length<need)return false;D.midT=D.t;
  const ids=R.slice(0,Math.min(R.length,3+DIFF*2)).map(u=>u.id),a=D.seat*1.7+Math.random();
  for(const id of ids){const u=D.units.find(q=>q.id===id);if(u)u.rs=null}
  applyCmd(D,ids,[{x:MID.x+Math.cos(a)*4,z:MID.z+Math.sin(a)*4}],D.seat);return true}
function botThink0(D){
  {const n=nArch(D);if(n<4&&D.money>=ARCH_COST+n*15&&D.t>6+n*40&&Math.random()<.35&&buyArcher(D))return}
  if((D.hp<CASTLE_HP*.6||csOf(D).some(v=>v>.5))&&!D.cfix&&D.money>=fixCost(D)+30&&Math.random()<.2&&repairCastle(D))return;
  const st=D.st||{};
  if(!D.msState&&D.t>(st.msT||110)&&D.money>=MS_COST+20&&Math.random()<.25&&buildMissileSys(D))return;
  if(D.rwState===2&&(D.hgDown||rwHpOf(D)<RW_HP*.6)&&repairRunway(D))return;
  const road=ROAD[D.seat],aa=D.towers.filter(t=>t.type==='hava').length,gr=D.towers.filter(t=>t.type==='ok'||t.type==='top').length;
  const home=castlePos(D.seat),ships=D.units.filter(u=>u.type==='gemi'&&u.from!==D.seat&&!allied(u.from,D.seat)&&u.fall==null&&!u.done&&!u.ret&&Math.hypot(u.x-home.x,u.z-home.z)<150);
  D.lost=(D.lost||[]).filter(l=>D.t-l.t<120);
  // a spot where a tower was just knocked down, or right under an enemy warship's guns, is a poor place to build again
  const bad=(x,z)=>D.lost.some(l=>Math.hypot(l.x-x,l.z-z)<9)||ships.some(u=>Math.hypot(u.x-x,u.z-z)<45);
  const place=type=>{
    for(let i=0;i<30;i++){
      const p=road[Math.random()*60|0],a=Math.random()*6.28,r=5+Math.random()*7,x=Math.round(p.x+Math.cos(a)*r),z=Math.round(p.z+Math.sin(a)*r);
      if(i<24&&bad(x,z))continue;
      if(addTower(D,type,x,z))return true}
    return false};
  // a small guard waits on the muster field and meets raiders before they reach the walls
  if(D.t>50&&D.money>25&&popOf(D.seat)<POP_CAP&&D.units.filter(u=>u.rs!=null&&u.from===D.seat).length<(D.t>300?7:4)&&Math.random()<.2){const k=Math.random()<.45?'atli':'drone';D.money-=UNITS[k].cost;muster(D,k);return}
  if(botMid(D))return;
  // a warship shelling the base: lock a missile on it, and send a ship of our own after it
  if(ships.length){const sh=ships.sort((a,b)=>a.hp-b.hp)[0];
    if(!(D.fcd>0)&&D.msState===2&&D.money>=UNITS.fuze.cost&&!D.units.some(m=>m.type==='fuze'&&m.lockT===sh.id)&&sendUnit(D,D.seat,'fuze',{at:[Math.round(sh.x),Math.round(sh.z)],lock:sh.id}))return;
    if(D.ysState===2&&!D.yard&&D.money>=UNITS.gemi.cost&&fleet(D.seat)<MAX_SHIPS&&!P[sh.from].dead&&sendUnit(D,sh.from,'gemi'))return;
    if(!D.ysState&&D.money>=YARD_COST&&D.t>60&&buildYard(D))return}
  if(D.airSeen>aa*2&&D.money>=35&&place('hava'))return;
  if(st.yardT&&!D.ysState&&D.t>st.yardT&&buildYard(D))return;if(st.rwT&&!D.rwState&&D.t>st.rwT){if(D.money>=RUNWAY_COST&&buildRunway(D))return;if(Math.random()<.7)return}     // a flyer saves up for the airfield
  if(gr>=4&&!KARA&&!D.ysState&&D.t>100){if(buildYard(D))return;if(Math.random()<.75)return}       // save up for the shipyard, then the runway
  if(gr>=5&&(D.ysState||KARA)&&!D.rwState&&D.t>200){if(buildRunway(D))return;if(Math.random()<.6)return}
  const walls=D.towers.filter(t=>t.type==='duvar').length;
  if(false&&walls<(st.walls||3)&&D.money>=30&&Math.random()<.15){const p=road[30+Math.random()*40|0];if(addTower(D,'duvar',Math.round(p.x),Math.round(p.z)))return}
  if(gr<(3+D.t/60)*(st.twr||1)&&D.money>=20&&place(gr>2&&Math.random()<.4&&D.money>=45?'top':'ok'))return;
  if(!D.rwState&&D.t>150&&D.money>RUNWAY_COST+60&&Math.random()<.06&&buildRunway(D))return;
  if(D.towers.filter(t=>t.type==='roket').length<1&&D.t>240&&D.money>90&&place('roket'))return;
  if(HB&&DUEL&&D.money>=DBR_FIX+80&&Math.random()<.02){const i=DBR.findIndex((b,k)=>b.down&&b.main!=null&&(DUEL||k===D.seat)&&now()-b.downAt>(DUEL?60000:25000));if(i>=0&&!P.some(o=>o.pw&&o.pw.i===i)){D.money-=DBR_FIX;D.pw={k:'br',i,t:9};hire(D);return}}
  if(D.money<12||D.t<(st.atkT||45)*DF.atk||gr<(st.minG==null?3:st.minG))return;      // build first, attack after the opening
  D.atk=(D.atk||0)-1;if(D.atk>0)return;D.atk=3+Math.random()*3|0;
  const foes=P.filter(p=>p.on&&!p.dead&&!allied(p.seat,D.seat));if(!foes.length)return;
  if(DF.gang&&D.t>150&&!ALLY[D.seat].some(Boolean)){const m=P.find(p=>p.bot&&p!==D&&p.on&&!p.dead&&!ALLY[p.seat].some(Boolean));if(m&&P.some(p=>p.on&&!p.dead&&!p.bot))setAlly(D.seat,m.seat,true)}
  if(!DF.gang&&DIFF>0&&D.t>300&&Math.random()<.02&&!ALLY[D.seat].some(Boolean)){                 // bots gang up on whoever is far ahead
    const top=foes.slice().sort((a,b)=>b.towers.length-a.towers.length)[0],mate=foes.find(p=>p.bot&&p!==top&&!ALLY[p.seat].some(Boolean));
    if(mate&&top.towers.length>=D.towers.length*1.5)setAlly(D.seat,mate.seat,true)}
  const call=D.join&&D.join.until>D.t&&!P[D.join.to].dead?D.join.to:null;
  // pick a foe with a plan: keep on the one we are already hurting, else the weakest castle, sometimes anyone
  if(D.foc!=null&&(P[D.foc].dead||allied(D.foc,D.seat)||Math.random()<.08))D.foc=null;
  if(D.foc==null&&DIFF>=2&&!ME.dead&&!allied(ME.seat,D.seat)&&Math.random()<(DF.gang?.8:.45))D.foc=ME.seat;     // the hard ones come for the player first
  if(D.foc==null)D.foc=Math.random()<.6?foes.slice().sort((a,b)=>a.hp+a.towers.length*25-(b.hp+b.towers.length*25))[0].seat:foes[Math.random()*foes.length|0].seat;
  const to=call!=null&&!allied(call,D.seat)?call:D.foc;
  // save up for a real wave instead of trickling soldiers in one by one
  // (no more hoarding gold before a wave: the army is raised on the muster field as the gold comes in)
  const T=P[to],tAir=T.towers.filter(t=>t.type==='hava'||t.type==='roket'||t.type==='ok').length,tGnd=T.towers.filter(t=>t.type==='ok'||t.type==='top').length,tWall=T.towers.filter(t=>t.type==='duvar').length;
  const W={drone:3,atli:3,koc:tGnd>3||tWall>2?4:1,balon:tAir<3?5:tAir<6?2:.6,fuze:T.towers.length>4?2:.5,denizalti:2,gemi:2.5,ucak:3};if(st.W)for(const k in st.W)W[k]=(W[k]||1)*st.W[k];
  const side=Math.random()<.5?-1:1,c0=castlePos(D.seat),c1=castlePos(to),mx=(c0.x+c1.x)/2,mz=(c0.z+c1.z)/2,dl=Math.hypot(c1.x-c0.x,c1.z-c0.z)||1,off=side*(25+Math.random()*55),bv=[[Math.round(mx-(c1.z-c0.z)/dl*off),Math.round(mz+(c1.x-c0.x)/dl*off)]];
  const big=T.towers.filter(t=>t.type==='top'||t.type==='roket'||t.type==='hava').sort((a,b)=>TOWERS[b.type].cost-TOWERS[a.type].cost);
  // an army is raised on the muster field first, like a player's; it marches out together once it is big enough, never straight out of the castle gate
  const wayOK=!!landRoute(D.seat,to,0);if(!wayOK)W.koc=.15;     // no bridge: hovercraft, drones and balloons carry on without the tanks
  const ts=T.towers,army=D.units.filter(u=>u.from===D.seat&&u.rs!=null&&!u.done&&u.hp>0&&u.fall==null&&CMDABLE.has(u.type)&&(u.type!=='koc'||wayOK)),N=clamp(Math.round((4+D.t/45)*DF.wave*(st.wave||1)),4,13+DIFF*3);
  const SPEC=['fuze','gemi','denizalti','ucak'],ok=k=>UNITS[k].cost<=D.money-5&&(k!=='fuze'||(D.t>150&&D.msState===2&&!(D.fcd>0)))&&((k!=='denizalti'&&k!=='gemi')||(D.t>120&&!D.yard&&D.ysState===2&&fleet(D.seat,k)<MAX_SHIPS))&&(k!=='ucak'||(D.rwState===2&&!D.hg))&&(!POP[k]||popOf(D.seat)+POP[k]<=POP_CAP);
  const pick=ks=>{const o=ks.filter(ok);if(!o.length)return null;let sum=0;for(const k of o)sum+=W[k]||1;let r=Math.random()*sum;for(const q of o){r-=W[q]||1;if(r<=0)return q}return o[0]};
  // missiles, ships and bombers go out on their own errands
  if(Math.random()<.35){const k=pick(SPEC);if(k&&sendUnit(D,to,k,k==='fuze'&&ts.length?(t=>({at:[t.x,t.z]}))(big.length&&Math.random()<.7?big[0]:ts[Math.random()*ts.length|0]):k==='ucak'?(()=>{const TT=P[to].towers.filter(t=>t.type!=='duvar'),t=TT.length&&Math.random()<.7?TT[Math.random()*TT.length|0]:castlePos(to),r=runFor(D.seat,to,t.x,t.z);r[2]+=(Math.random()-.5)*2.4;return{ln:r}})():undefined))return}
  const capped=POP.drone&&popOf(D.seat)+2>POP_CAP,stale=D.t-(D.waveT??0)>140&&army.length>=3;
  if(army.length<N&&!capped&&!stale){let m=0;for(let q=0;q<3;q++){const k=pick(['drone','atli','koc','balon']);if(!k)break;D.money-=UNITS[k].cost;muster(D,k);m++}if(m){D.atk=1;return}}
  if(army.length<3)return;
  // march: hit the costliest gun first (or the weakest point), come in from the side, keep two back as a guard
  const tgt=big.length&&Math.random()<.65?big[0]:ts.length&&Math.random()<.5?ts.slice().sort((a,b)=>Math.hypot(a.x-c0.x,a.z-c0.z)-Math.hypot(b.x-c0.x,b.z-c0.z))[0]:castlePos(to);
  const keep=army.length>6?2:0,go=army.sort((a,b)=>(b.type==='koc')-(a.type==='koc')).slice(0,army.length-keep).map(u=>u.id);
  for(const id of go){const u=D.units.find(q=>q.id===id);if(u)u.rs=null}
  D.waveT=D.t;applyCmd(D,go,[{x:tgt.x,z:tgt.z}],D.seat)
}
let botAcc=0;
let simT=0;
// whatever shoves a unit about (a crowd, a wall, a new route, the way back to the road), it only ever moves as fast as its legs or tracks could carry it
function simD(D,dt){simDefender(D,dt);
  for(const u of D.units){if(u.done||u.fall!=null||u.sink!=null||u.type==='isci'||u.type==='ucak'||u.type==='fuze'||naval(u.type))continue;
    if(u.lgT!=null&&simT-u.lgT<.5&&!u.drive){const dx=u.x-u.lgx,dz=u.z-u.lgz,d=Math.hypot(dx,dz),m=Math.max(UNITS[u.type].sp*1.7,7)*dt+.02;
      if(d>m&&d<30){const x=u.lgx+dx/d*m,z=u.lgz+dz/d*m;if(flies(UNITS[u.type])||canStand(u,x,z)){u.x=x;u.z=z}}}
    u.lgx=u.x;u.lgz=u.z;u.lgT=simT}}
function sim(dt){simT+=dt;
  if(TUT)tutTick(dt);
  simShells(dt);farFlush(dt);
  for(const D of P){if(D.dead){if(local(D)&&D.units.length&&now()-D.deadAt<90000)simD(D,dt);else{if(D.units.length&&local(D))D.units.length=0;if(D.smk)smokeTick(D,dt)}continue}if(!local(D))continue;     // smoke still clears over a fallen base; a battle there plays out
    if(D.fcd>0)D.fcd-=dt;
    if(D.hg&&D.hg.t<=0&&rwBad(D)){if(D===ME&&now()-(rwTipT||0)>6000){rwTipT=now();tip(TL('Uçak hazır ama pist bozuk: onar, sonra kalkar.','The bomber is ready but the runway is broken: repair it and it takes off.'))}}
    else if(D.hg){D.hg.t-=dt;if(D.hg.t<=0){const q=D.hg;D.hg=null;if(q.own){parkPlane(D);continue}let to=q.to;if(!P[to]||P[to].dead||allied(D.seat,to)){const f=P.filter(p=>p.on&&!p.dead&&!allied(p.seat,D.seat));to=f.length?f[Math.random()*f.length|0].seat:null}
      if(to==null||!sendUnit(D,to,'ucak',{built:true,ln:to===q.to?q.ln:runFor(D.seat,to)}))D.money+=UNITS.ucak.cost;else if(D===ME)tip(EN?`Bomber took off for ${P[to].name}`:`Uçak kalktı: ${P[to].name} üssünü bombalayacak`)}}
    if(D===ME)trainTick(dt);
    if(D.cfix){const k=jobRate(D,'cs'),C=csOf(D);let left=false;for(let i=0;i<9;i++){if(C[i]>0){C[i]=Math.max(0,C[i]-dt*.08*k);left=left||C[i]>0}}D.hp=Math.min(CASTLE_HP,D.hp+dt*14*k);if(D.msState===2&&D.msHp<MS_HP)D.msHp=Math.min(MS_HP,D.msHp+dt*10*k);if(!left&&D.hp>=CASTLE_HP){D.cfix=false;markBuilt(D);if(D===ME)tip(TL('Kale onarıldı','Castle repaired'))}}
    if(D.msState===1){D.msT-=dt*jobRate(D,'ms');if(D.msT<=0){D.msState=2;markBuilt(D);if(D===ME)tip(TL('Füze sistemi hazır! Artık füze atabilirsin.','Missile system ready! You can fire missiles now.'))}}
    if(D.pw&&D.pw.k==='nb'){const w=D.pw,b=w.b;w.t-=dt*jobRate(D,'pw');if(!b.g)buildWoodBridge(b,D.seat);w.T=w.T||9;woodGrow(b.g,clamp(1-w.t/w.T,.04,1));
      if(w.t<=0){D.pw=null;markBuilt(D);woodGrow(b.g,1);const g=b.g,seat=D.seat;FALL.push({kind:'lower',o:g,t:0,cb:()=>{addBridge(b.id,b.a,b.b,seat,false,g);tip(TL('Köprü kuruldu, askerler kısa yoldan geçer','Bridge built, troops take the shortcut'))}})}}
    else if(D.pw){const w=D.pw;w.t-=dt*jobRate(D,'pw');const b=w.k==='br'&&DBR[w.i];if(w.k==='br'&&(!b.down||b.lowering))D.pw=null;else if(w.k==='pl')D.pw=null;
      else{if(!b.g)buildWoodBridge(b,D.seat);w.T=w.T||9;woodGrow(b.g,clamp(1-w.t/w.T,.04,1));     // the timber bridge grows upright on our bank while they hammer
        if(w.t<=0){D.pw=null;markBuilt(D);fixDuelBridge(w.i,false,D.seat)}}}
    if(D.ysState===1){D.ysT-=dt*jobRate(D,'ys');if(D.ysT<=0){D.ysState=2;markBuilt(D);if(D===ME)tip(TL('Tersane hazır! Artık gemi ve denizaltı yapabilirsin.','Shipyard ready! You can build ships and submarines now.'))}}
    if(D.rwFix){D.rwHp=Math.min(RW_HP,rwHpOf(D)+RW_HP/16*dt*jobRate(D,'rw'));if(D.hgDown&&D.rwHp>RW_HP*.6){D.hgDown=false;D.hgHp=HG_HP;markBuilt(D)}if(D.rwHp>=RW_HP){D.rwFix=false;D.hgHp=HG_HP;markBuilt(D);if(D===ME)tip(TL('Pist onarıldı','Runway repaired'))}}
    if(D.rwState===1){D.rwT-=dt*jobRate(D,'rw');if(D.rwT<=0){D.rwState=2;markBuilt(D);clearRunway(D.seat);if(D===ME)tip(TL('Pist hazır! Artık uçak gönderebilirsin.','Runway ready! You can send planes now.'))}}
    if(!D.yard)continue;const q=D.yard;q.t-=dt;if(q.t>0)continue;D.yard=null;
    let to=q.to;if(!P[to]||P[to].dead||allied(D.seat,to)){const f=P.filter(p=>p.on&&!p.dead&&!allied(p.seat,D.seat));to=f.length?f[Math.random()*f.length|0].seat:null}
    if(D===ME&&q.type==='gemi'){parkShip(D,'gemi');tip(TL('Gemi hazır, limanda bekliyor! Gemiye dokun, sonra gideceği yolu çiz.','Warship ready at the dock! Tap it, then draw where it should go.'));continue}
    if(D===ME&&q.type==='denizalti'){parkShip(D,'denizalti');tip(TL('Denizaltı hazır, limanda bekliyor! Ona dokun, sonra düşman kıyısına çizgi çiz: kıyıya yanaşıp balık adamları indirir.','Submarine ready at the dock! Tap it, then draw a line to an enemy shore: it lands its frogmen there.'));continue}
    if(to==null||!sendUnit(D,to,q.type,{built:true}))D.money+=UNITS[q.type].cost;else if(D===ME)tip((EN?`${UNITS[q.type].kisa||UNITS[q.type].ad} launched, heading for ${P[to].name}`:`${UNITS[q.type].kisa||UNITS[q.type].ad} denize indi, ${P[to].name} üstüne gidiyor`))}
  for(const D of P)if(local(D))simD(D,dt);
  midTick(dt);
  botAcc+=dt;if(botAcc>=DF.t){botAcc=0;for(const D of P)if(D.bot&&local(D))botThink(D)}
}

// ---------- network ----------
let net=null,lastBuilt='';const KRQ=[],GRACE=120000;
// someone dropped out: a strip at the top counts down the two minutes they have to come back
function lostBanner(t){let el=$('lostB');const g=P.filter(D=>D.on&&D!==ME&&!D.bot&&!D.dead&&D.gone);if(!g.length){if(el)el.hidden=true;return}
  if(!el){el=document.createElement('div');el.id='lostB';el.style.cssText='position:fixed;top:calc(env(safe-area-inset-top,0px) + 54px);left:50%;transform:translateX(-50%);z-index:30;background:rgba(40,20,10,.86);color:#ffe3a8;font:600 14px system-ui,sans-serif;padding:7px 14px;border-radius:10px;pointer-events:none;text-align:center;max-width:92vw';document.body.append(el)}
  el.hidden=false;el.textContent=g.map(D=>{const left=Math.max(0,Math.ceil((GRACE-(t-D.seen))/1000)),mm=Math.floor(left/60),ss=String(left%60).padStart(2,'0');return EN?`⏳ ${D.name} disconnected · ${mm}:${ss} to come back`:`⏳ ${D.name} düştü · dönmesi için ${mm}:${ss}`}).join('   ')}
// every two seconds this screen keeps its own side of the match on the device: after a crash or a refresh the player comes back to it as it was
function saveMatch(){if(TUT||ended||ME.dead||P.every(p=>!p.on||p===ME||p.bot))return;try{
  const st={money:Math.round(ME.money),hp:Math.round(ME.hp),t:Math.round(ME.t),uid,ach:achOf(ME).slice(),cs:csOf(ME).slice(),rw:ME.rwState||0,rh:rwHpOf(ME),hh:hgHpOf(ME),ms:ME.msState||0,ys:ME.ysState||0,tq:TQ.slice(),
    ry:RALLY[ME.seat]?[RALLY[ME.seat].x,RALLY[ME.seat].z]:null,
    tw:ME.towers.filter(t=>!t.del).map(t=>[t.type,+t.x.toFixed(1),+t.z.toFixed(1),t.lvl,Math.round(t.hp),t.paid||0]),
    un:ME.units.filter(u=>!u.done&&!u.ret&&u.hp>0&&u.fall==null&&CMDABLE.has(u.type)&&u.dove==null).slice(0,140).map(u=>[u.type,u.from,Math.round(u.x),Math.round(u.z),Math.round(u.hp),u.rs!=null?1:0])};
  localStorage.setItem('cephe_mac',JSON.stringify({at:Date.now(),id:A.id,m:{room:A.room,players:A.players,duel:!!A.duel,seed:A.seed,t0:A.t0,tod:todMode},st}))}catch(e){}}
function dropMatch(){try{localStorage.removeItem('cephe_mac')}catch(e){}}
// back after a drop-out: the towers, gold, castle and army as they were saved, and the attackers that were on the way in
function restoreMatch(st){if(!st)return;try{
  if(st.uid>uid)uid=st.uid+50000;ME.money=num(st.money,ME.money);ME.hp=clamp(num(st.hp,CASTLE_HP),1,CASTLE_HP);ME.t=num(st.t);
  if(Array.isArray(st.ach))ME.ach=st.ach.map(v=>num(v));if(Array.isArray(st.cs))ME.cs=st.cs.map(v=>num(v));ME.csd=true;ARCHD=true;
  ME.rwState=st.rw|0;ME.rwHp=num(st.rh,RW_HP);ME.hgHp=num(st.hh,HG_HP);ME.hgDown=ME.rwState===2&&ME.hgHp<=0;ME.msState=st.ms|0;ME.ysState=st.ys|0;
  if(Array.isArray(st.ry)&&RALLY[ME.seat])moveRally(ME.seat,num(st.ry[0]),num(st.ry[1]),true);
  for(const a of st.tw||[]){if(!TOWERS[a[0]])continue;const t={id:tid++,type:a[0],x:num(a[1]),z:num(a[2]),lvl:clamp(a[3]|0,1,3),hp:num(a[4],100),cd:0,paid:num(a[5]),owner:ME.seat,bt:0,BT:1};clearProps(t.x,t.z,3);ME.towers.push(t);makeTowerModel(t)}
  for(const k of st.tq||[])if(UNITS[k]&&TQ.length<10)TQ.push(k);if(TQ.length)tqT=TRAIN[TQ[0]]||2;
  for(const a of st.un||[]){const type=a[0],from=a[1]|0,x=num(a[2]),z=num(a[3]),hp=num(a[4],1);if(!UNITS[type]||!P[from])continue;
    if(from===ME.seat){const u={id:uid++,type,from,path:polyPath([{x,z},{x:x+.01,z}]),s:0,hp:clamp(hp,1,UNITS[type].hp),x,z,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0,hold:true,cmd:true};ME.units.push(u);if(a[5]&&POP[type])toSlot(ME,u)}
    else if(!P[from].dead&&type!=='gemi'&&type!=='denizalti'){const c=castlePos(ME.seat);spawn(ME,type,from,{cmd:1,start:[x,z],via:[[Math.round(c.x),Math.round(c.z)]],hp})}}
  markBuilt(ME);tip(TL('Maça geri döndün! Her şey kaldığı gibi.','You are back in the match, everything as you left it.'))}catch(e){oops(e)}}
const say=(event,payload)=>{if(payload&&typeof payload==='object'&&!Array.isArray(payload)&&payload.ts==null)payload.ts=Math.round(now());if(net&&!P.every(p=>!p.on||p===ME||p.bot))net.send({type:'broadcast',event,payload})};
function markBuilt(D){D.dirty=true}
// one unit as the other screens see it: position to a tenth of a metre, its height when it is off the ground (a deck, a balloon low over the
// muster field, a missile, a bomber), and which way its hull and its guns point
const r10=v=>Math.round(v*10);
function snapU(u){const U=UNITS[u.type];let y=null;
  if(u.type==='fuze')y=fuzeY(u);else if(u.type==='ucak')y=u.fall!=null?u.y:(u.alt||PALT);else if(u.deckY!=null)y=u.deckY;else if(u.sink!=null)y=sinkY(u);else if(u.dove!=null)y=-.45-u.dove*1.5;
  const w=u.drive||naval(u.type)?u:shownAt(u),dx=u.drive&&u.vgx!=null?u.vgx:w.x,dz=u.drive&&u.vgz!=null?u.vgz:w.z;     // the others are told the spot this screen really shows, not the raw one with every little shove in it
  return[u.id,UKEYS.indexOf(u.type),r10(dx),r10(dz),Math.ceil(u.hp/U.hp*10),u.from,(u.atk?1:0)|(u.fall!=null?2:0)|(u.moving===false?4:0)|(u.bT&&now()-u.bT<900?8:0)|(u.hide?16:0)|(u.drive?32:0)|(u.type==='koc'&&now()-(u.fireT||-1e9)<520?64:0),y==null?null:r10(y),Math.round((u.dir||0)*100),Math.round((u.ta||0)*100),Math.round((u.ta2||0)*100),u.type==='balon'?(u.ammo??BAL_AMMO):0]}
// the unit you drive is sent on its own, many times a second, so the other player sees it move and aim exactly as you do
function driveSnap(){if(!DRV||!DRV.u||ME.dead)return;const u=DRV.u;say('drv',{s:A.seat,u:snapU(u),ts:Math.round(now())})}
// what has been heard about a unit run on another screen: a short list of timed reports. It is drawn a moment behind the newest report,
// gliding between two of them, so it moves smoothly however unevenly the reports arrive
function pushS(o,s){const B=o.B||(o.B=[]);if(B.length){const L0=B[B.length-1],gap=s.t-L0.t;if(gap<8){B[B.length-1]=s;return}o.iv=o.iv?lerp(o.iv,clamp(gap,30,1200),.25):clamp(gap,30,1200)}B.push(s);if(B.length>14)B.shift()}
const wrapA=d=>{while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
const lerpA=(a,b,k)=>a==null?b:b==null?a:a+wrapA(b-a)*k;
function rAt(o,tn){const B=o.B;if(!B||!B.length)return null;const want=tn-clamp((o.iv||350)*1.1+Math.min(o.jp||0,550)+60,110,950),el=clamp(tn-(o.rtN??tn),0,400);o.rtN=tn;
  // each unit is played back on its own steady clock. When the line gets worse or better the clock runs a little slower or faster until it is right again;
  // it never steps backwards, so an enemy never twitches back and forth, and it waits at the newest report instead of guessing far ahead
  if(o.rt==null||Math.abs(want-o.rt)>2500)o.rt=want;else o.rt+=el*clamp(1+(want-o.rt-el)/700,.7,1.35);
  {const ex=o.hold>tn?1100:140;if(o.rt>B[B.length-1].t+ex)o.rt=Math.max(B[B.length-1].t+ex,want-1500)}const rt=o.rt;
  while(B.length>2&&B[1].t<=rt)B.shift();const a=B[0];
  if(o.fade&&rt>B[B.length-1].t+40)return'end';
  if(B.length===1||rt<=a.t)return a;
  const b=B[1];if(rt<=b.t){const k=(rt-a.t)/Math.max(1,b.t-a.t);return{x:lerp(a.x,b.x,k),z:lerp(a.z,b.z,k),y:a.y==null||b.y==null?b.y:lerp(a.y,b.y,k),d:lerpA(a.d,b.d,k),ta:lerpA(a.ta,b.ta,k),ta2:lerpA(a.ta2,b.ta2,k)}}
  const e=Math.min((rt-b.t)/1000,o.hold>tn?1.1:.3),g=Math.max(.03,(b.t-a.t)/1000),vx=clamp((b.x-a.x)/g,-60,60),vz=clamp((b.z-a.z)/g,-60,60);return{x:b.x+vx*e,z:b.z+vz*e,y:b.y,d:b.d,ta:b.ta,ta2:b.ta2}}
// a unit that changed hands (sent from one screen's ground onto another's) keeps its place and its smooth path: nothing jumps
const STALE={};function adopt(id,not,tn){for(const D of P){if(!D.on||D===not)continue;for(const M of[D.remote,D.fading]){const o=M&&M.get(id);if(o){if(tn!=null&&M===D.remote&&!(o.hold>now())){const L0=o.B&&o.B[o.B.length-1];if(L0&&L0.t>tn+30)return STALE}M.delete(id);o.fade=0;o.hold=0;return o}}}return null}     // a late report from the screen that ran it before is never let pull it back
let LHs=null,LHt=-1;const liveHere=id=>{const t=performance.now();if(!LHs||t-LHt>40){LHt=t;LHs=new Set();for(const D of P)if(D.on&&local(D))for(const u of D.units)if(!u.done&&u.hp>0)LHs.add(u.id)}return LHs.has(id)};
function remoteUnit(R,a,sc,tn){if(!Array.isArray(a)||!UKEYS[a[1]])return null;const id=a[0],x=num(a[2])*sc,z=num(a[3])*sc,fl=num(a[6]),yy=a[7]==null||a[7]===0&&sc===1?null:num(a[7])*sc,v2=sc!==1,d=v2&&a[8]!=null?num(a[8])/100:null,ta=v2?num(a[9])/100:0,ta2=v2?num(a[10])/100:0;
  let o=R.remote.get(id);
  if(!o){if(liveHere(id))return null;o=R.fading.get(id);if(o){R.fading.delete(id);o.fade=0}else{o=adopt(id,R,tn);if(o===STALE)return null;o=o||{id,x,z,tx:x,tz:z,vx:0,vz:0,sd:Math.random(),ft:0,B:[],dir:d,ta,ta2,bomb:fl&8?1:0,y:yy}}R.remote.set(id,o)}
  {const L0=o.B&&o.B[o.B.length-1];if(L0&&tn<L0.t-5)return o}     // an older report arriving after a newer one changes nothing
  o.type=UKEYS[a[1]];o.from=clamp(num(a[5],R.seat),0,3);o.hold=0;o.hoD=0;o.jp=R.jp||0;if(o.type==='fuze'&&!o.fzs){o.fzs=1;const k=KARCH[o.from];if(k&&now()-k.fireT>3000)k.fireT=now()}
  const sdt=(tn-(o.st||tn))/1000;if(sdt>.04&&sdt<2){o.vx=(x-o.tx)/sdt;o.vz=(z-o.tz)/sdt}o.st=tn;o.tx=x;o.tz=z;o.pct=num(a[4],10)/10;if((fl&8)&&(!(o.fl&8)||o.type==='ucak'))o.bomb=1;if((fl&64)&&!(num(o.fl)&64))o.fireAt=now()+rWait(R,tn,o);o.fl=fl;if(yy!=null)o.ty=yy;if(a[11]!=null)o.am=num(a[11]);
  pushS(o,{t:tn,x,z,y:yy,d,ta,ta2});return o}
// network time: each message carries the sender's clock, so positions are placed by when they were true, not by when they happened to arrive.
// Uneven arrival (the usual Wi-Fi and mobile jitter) then no longer makes enemies jerk along pixel by pixel
function netT(R,ts){const n=now();if(ts==null||!isFinite(ts))return n;const d=n-ts;if(R.toff==null||d<R.toff||Math.abs(d-R.toff)>4000)R.toff=d;else R.toff+=(d-R.toff)*.01;
  {const late=clamp(d-R.toff,0,900),dt=n-(R.jpT||n);R.jpT=n;R.jp=Math.max(late,(R.jp||0)*Math.exp(-dt/6000))}     // how late reports have been arriving lately: the picture waits just long enough to ride over it
  return Math.min(n,ts+R.toff)}
// how long to hold back something reported from another screen, so it happens just when the units there are seen doing it
function rWait(R,tn,o){return clamp(tn+clamp(((o&&o.iv)||330)*1.1+Math.min(R.jp||0,550)+60,110,950)-now(),0,1000)}
function onDrv(m){if(!m)return;const R=P[num(m.s,-1)];if(!R||local(R)||!R.on)return;R.seen=performance.now();const o=remoteUnit(R,m.u,.1,netT(R,m.ts));if(o)o.drvT=now()}
function snapOf(ME){
  const s={s:ME.seat,h:Math.round(ME.hp),rw:ME.rwState||0,...(ME.rwState===1?{rp:Math.round(rwProg(ME)*100)}:{}),ms:ME.msState||0,ca:achOf(ME).map(h=>Math.round(h)),cs:csOf(ME).map(v=>Math.round(v*100)),rh:Math.round(rwHpOf(ME)),hh:Math.round(hgHpOf(ME)),ys:ME.ysState||0,yd:ME.yard?[UKEYS.indexOf(ME.yard.type),Math.round((1-ME.yard.t/ME.yard.T)*100)]:0,v:2,ts:Math.round(now()),u:ME.units.filter(u=>!u.done&&(u.type!=='isci'||u.hp>0)).slice(0,150).map(snapU)};
  if(ME===P[A.seat]){if(KRQ.length)s.kr=KRQ.splice(0,30);if(WKQ.length)s.wk=WKQ.splice(0,24);if(MAPQ.length)s.mq=MAPQ.splice(0,60);
  if(HB)s.br=DBR.map(b=>b.down?(b.lowering?2:1):0);if(!HB){s.sp=spanDown.map(v=>v?1:0);s.fd=fountainDown?1:0}}
  if(ME.pw&&(ME.pw.k==='nb'||ME.pw.k==='br')){const w=ME.pw,k=Math.round(clamp(1-w.t/(w.T||9),0,1)*100);s.pw=w.k==='nb'&&w.b&&w.b.a?[0,w.b.id,r10(w.b.a.x),r10(w.b.a.z),r10(w.b.b.x),r10(w.b.b.z),k]:w.k==='br'?[1,w.i,k]:null}     // a bridge being built shows on every screen, bay by bay
  if(ME===P[A.seat]){const t=now();HOQ=HOQ.filter(q=>t-q[1]<1200);if(HOQ.length)s.ho=HOQ.map(q=>q[0])}
  s.m=Math.round(ME.money);s.tt=Math.round(ME.t);if(RALLY[ME.seat])s.ry=[RALLY[ME.seat].x,RALLY[ME.seat].z];
  if(ME.dirty||Date.now()%5000<500){ME.dirty=false;s.t=ME.towers.map(t=>[t.id,TKEYS.indexOf(t.type),t.x,t.z,t.lvl,t.bt>0&&!t.up?Math.round((1-t.bt/t.BT)*100):100])}
  return s}
function snapshot(){const s=ME.dead?{s:A.seat,dz:1,ts:Math.round(now())}:snapOf(ME);
  if(BOTL){const b=[];for(const D of P)if(D.bot&&D.on&&!D.dead)b.push(snapOf(D));else if(D.bot&&D.on&&D.dead)b.push({s:D.seat,dz:1});if(b.length)s.b=b}     // the computer players' reports ride along with this screen's own
  if(ME.dead&&!s.b)return;say('snap',s)}

function pwView(R,w){const k=Array.isArray(w)?clamp(num(w[w[0]===0?6:2])/100,.04,1):0;
  if(Array.isArray(w)&&w[0]===0&&typeof w[1]==='string'&&!bridges.some(b=>b.id===w[1])){let G=R.pwG;
    if(!G||G.id!==w[1]){if(G&&G.g)scene.remove(G.g);const t={a:{x:num(w[2])/10,z:num(w[3])/10},b:{x:num(w[4])/10,z:num(w[5])/10}};buildWoodBridge(t,R.seat);G=R.pwG={id:w[1],g:t.g}}
    woodGrow(G.g,k);return}
  if(R.pwG&&!(Array.isArray(w)&&w[0]===0)){const G=R.pwG;R.pwG=null;setTimeout(()=>{if(G.g&&!bridges.some(b=>b.g===G.g))scene.remove(G.g)},4000)}
  if(HB&&Array.isArray(w)&&w[0]===1){const b=DBR[clamp(num(w[1]),0,3)];if(b&&b.down&&!b.lowering){if(!b.g||!b.wood){if(b.g)scene.remove(b.g);buildWoodBridge(b,R.seat)}woodGrow(b.g,k)}}}
function onSnap(m){
  if(!m)return;if(Array.isArray(m.b))for(const q of m.b.slice(0,3))try{if(q&&typeof q==='object'){if(q.ts==null)q.ts=m.ts;const Q=P[num(q.s,-1)];if(Q&&Q.bot)onSnap(q)}}catch(e){}
  const R=P[num(m.s,-1)];if(!R||local(R)||!R.on)return;if(m.dz){R.seen=performance.now();if(R.bot&&!R.dead)eliminate(R);return}
  if(R.gone){R.gone=false;tip(EN?`${R.name} is back in the match`:`${R.name} maça geri döndü`)}R.seen=performance.now();R.hp=clamp(num(m.h,R.hp),0,CASTLE_HP);if(m.m!=null)R.moneyV=num(m.m);if(m.tt!=null)R.tV=num(m.tt);
  {const tw=rWait(R,netT(R,m.ts)),mq=m.mq,kr=m.kr,wk=m.wk,go=()=>{try{mapRecv(mq)}catch(e){}try{wreckRecv(wk)}catch(e){oops(e)}
  if(Array.isArray(kr))for(const k of kr.slice(0,30)){if(!Array.isArray(k))continue;const x=clamp(num(k[0]),-L,L),z=clamp(num(k[1]),-L,L),r=clamp(num(k[2],3),1,8);crater(x,z,r,true);fxAt(ME,x,z,r>=6?'fuze':r>=3.3?'bomba':'gulle')}};
  if((mq&&mq.length)||(kr&&kr.length)||(wk&&wk.length)){if(tw>20)setTimeout(go,tw);else go()}}     // a crater or a fallen tree shows up when the shot that made it is seen to land
  if(HB&&Array.isArray(m.br))m.br.slice(0,4).forEach((v,i)=>{const b=DBR[i];if(!b)return;if(v===1&&!b.down&&now()-(b.upAt||-1e9)>8000)breakDuelBridge(i,true);else if(v===2&&b.down&&!b.lowering)fixDuelBridge(i,true,R.seat);else if(v===0&&b.down&&!b.lowering&&now()-(b.downAt||0)>15000)fixDuelBridge(i,true,R.seat)});     // a lost message never leaves a bridge standing on one screen and down on the other
  if(!DUEL&&Array.isArray(m.sp))m.sp.slice(0,4).forEach((v,i)=>{if(v&&!spanDown[i])try{breakSpan(i,true)}catch(e){}});if(!DUEL&&m.fd&&!fountainDown)try{breakFountain(true)}catch(e){}
  if(Array.isArray(m.ry)&&RALLY[R.seat]&&(RALLY[R.seat].x!==num(m.ry[0])||RALLY[R.seat].z!==num(m.ry[1])))moveRally(R.seat,clamp(num(m.ry[0]),-L,L),clamp(num(m.ry[1]),-L,L),true);
  R.rwState=clamp(num(m.rw),0,2);if(m.rp!=null)R.rwPV=clamp(num(m.rp)/100,0,1);R.msState=clamp(num(m.ms),0,2);if(Array.isArray(m.ca)){const a=achOf(R);for(let k=0;k<4;k++){const v=clamp(num(m.ca[k]),0,ARCH_HP);if((v>0)!==(a[k]>0))ARCHD=true;a[k]=v}}if(Array.isArray(m.cs)){const c=csOf(R);for(let k=0;k<9;k++){const v=clamp(num(m.cs[k])/100,0,1);if(v>c[k]+.005)R.csT=now();c[k]=v}}{const v=clamp(num(m.hh,HG_HP),0,HG_HP);R.hgDown=R.rwState===2&&v<=0;R.hgHp=v}R.rwHp=clamp(num(m.rh,RW_HP),0,RW_HP);{const was=R.ysState;R.ysState=clamp(num(m.ys),0,2);if(was===2&&R.ysState===0){R.ysWreck=now();const L0=DOCK[R.seat].land;explode(L0.x,L0.z,3);burst(L0.x,2,L0.z,18,['#6b4a2a','#3b2d24','#8f8a7c','#ff9a30'],12,1.4,.32)}if(R.ysState)R.ysWreck=0}
  try{pwView(R,m.pw)}catch(e){}
  {const y=Array.isArray(m.yd)&&UKEYS[m.yd[0]]?{type:UKEYS[m.yd[0]],f:clamp(num(m.yd[1])/100,0,1)}:null;R.yardV=y}
  if(Array.isArray(m.ho))for(const k of m.ho.slice(0,120))for(const D of P){if(!D.on)continue;let o=D.remote.get(k);if(!o&&(o=D.fading.get(k))&&!(o.fl&2)&&!o.hoD){D.fading.delete(k);o.fade=0;D.remote.set(k,o)}if(o&&!o.hoD){o.hoD=now();o.hold=now()+2200}}     // passed on to another screen, not dead: it flies or drives on until that screen's first report
  if(Array.isArray(m.u)){const seen=new Set(),sc=m.v===2?.1:1,tn=netT(R,m.ts);for(const a of m.u.slice(0,150)){const o=remoteUnit(R,a,sc,tn);if(o)seen.add(o.id)}
    for(const[k,o]of R.remote)if(!seen.has(k)&&!(o.hold>now())){R.remote.delete(k);o.fade=tn;R.fading.set(k,o)}}
  if(Array.isArray(m.t)){
    const keep=new Set();
    for(const a of m.t.slice(0,MAX_TOWERS)){
      if(!Array.isArray(a)||!TKEYS[a[1]])continue;const id=num(a[0]);keep.add(id);
      let t=R.towers.find(o=>o.id===id);const lvl=clamp(num(a[4],1),1,3);
      if(t&&t.lvl!==lvl){dropModel(t.mesh);R.towers=R.towers.filter(o=>o!==t);t=null}
      if(!t){t={id,type:TKEYS[a[1]],x:clamp(num(a[2]),-L,L),z:clamp(num(a[3]),-L,L),lvl,hp:100,cd:0,owner:R.seat};R.towers.push(t);makeTowerModel(t)}
      {const pr=clamp(num(a[5],100),0,100)/100,sy=pr>=1?1:.12+.88*pr;if(t.mesh&&t.mesh.sy!==sy){t.mesh.sy=sy;t.mesh.tpl.dirty=true}}}
    for(const t of R.towers.slice())if(!keep.has(t.id)){dropModel(t.mesh);R.towers=R.towers.filter(o=>o!==t)}}
}
function connect(){
  if(P.every(p=>!p.on||p===ME||p.bot))return;
  net=A.sb.channel('mac-'+A.room,{config:{broadcast:{self:false},presence:{key:A.id}}});
  net.on('broadcast',{event:'snap'},({payload})=>onSnap(payload)).on('broadcast',{event:'drv'},({payload})=>{try{onDrv(payload)}catch(e){}})
     .on('broadcast',{event:'send'},({payload})=>{const m=payload||{},D=P[num(m.to,-1)];if(D&&local(D)&&!D.dead&&UNITS[m.type]&&P[m.from])spawn(D,m.type,m.from,m.o)})
     .on('broadcast',{event:'cmd'},({payload})=>{const m=payload||{},D=P[num(m.to,-1)];if(!D||!local(D))return;if(Array.isArray(m.ids)&&m.take){takeBack(D,m.ids.slice(0,4).map(v=>num(v)),clamp(num(m.by),0,3));return}if(Array.isArray(m.ids))applyCmd(D,m.ids.slice(0,90).map(v=>num(v)),Array.isArray(m.p)?m.p.slice(0,40).map(toPt).filter(Boolean):null,clamp(num(m.by),0,3),!!m.r,typeof m.k==='number'?m.k:null,typeof m.ks==='number'?clamp(m.ks,0,3):null)})
     .on('broadcast',{event:'krater'},({payload})=>{if(Array.isArray(payload)){const x=clamp(num(payload[0]),-L,L),z=clamp(num(payload[1]),-L,L),r=clamp(num(payload[2],3),1,8);crater(x,z,r,true);fxAt(ME,x,z,r>=6?'fuze':r>=3.3?'bomba':'gulle')}})
     .on('broadcast',{event:'home'},({payload})=>{const m=payload||{},D=P[num(m.to,-1)];if(D&&local(D)&&P[m.from])comeHome(D,m.type,num(m.from),num(m.s),num(m.hp,1),m.x==null?null:num(m.x),num(m.z),m.hd==null?undefined:num(m.hd),m.al==null?undefined:num(m.al),m.am==null?undefined:num(m.am),m.id==null?undefined:num(m.id))})
     .on('broadcast',{event:'kopru'},({payload})=>{const m=payload||{};if(typeof m.id==='string'&&Array.isArray(m.a)&&Array.isArray(m.b))addBridge(m.id,toPt(m.a),toPt(m.b),clamp(num(m.o),0,3),true)})
     .on('broadcast',{event:'kopruyik'},({payload})=>{const b=bridges.find(o=>o.id===(payload&&payload.id));if(b)breakBridge(b,true)})
     .on('broadcast',{event:'chat'},({payload})=>onChat(payload))
     .on('broadcast',{event:'yenimac'},({payload})=>onNewMatch(payload))
     .on('broadcast',{event:'cesme'},()=>breakFountain(true))
     .on('broadcast',{event:'span'},({payload})=>{try{breakSpan(payload.s|0,true)}catch(e){}})
     .on('broadcast',{event:'dkopru'},({payload})=>{const i=clamp(num(payload&&payload.i,-1),-1,3);if(DBR[i]&&payload&&payload.x!=null)DBR[i].hit={x:num(payload.x),z:num(payload.z)};breakDuelBridge(i,true)})
     .on('broadcast',{event:'dkopruonar'},({payload})=>fixDuelBridge(clamp(num(payload&&payload.i,-1),-1,3),true,clamp(num(payload&&payload.s,0),0,3)))
     .on('broadcast',{event:'onar'},()=>repairPlaza(true))
     .on('broadcast',{event:'iade'},({payload})=>{const m=payload||{},D=P[num(m.to,-1)];if(D&&D!==ME&&local(D)&&!D.dead){D.money+=Math.round(clamp(num(m.m),0,500));return}if(m.to===A.seat&&!ME.dead){const g=Math.round(clamp(num(m.m),0,500));ME.money+=g;if(g&&m.x!=null){floats.push({x:num(m.x),z:num(m.z),t:0,txt:'+'+g})}SES.para()}})
     .on('broadcast',{event:'ez'},({payload})=>{const m=payload||{},D=P[num(m.to,-1)];if(!D||!local(D))return;const x=num(m.x),z=num(m.z);for(const o of D.units)if(fighter(o.type)&&!o.ret&&Math.hypot(o.x-x,o.z-z)<4.6){o.hp=0;o.fk=true;o.hitBy=num(m.by,-1);o.byHome=false;sparks(o.x,o.z)}})
     .on('broadcast',{event:'rally'},({payload})=>{const m=payload||{},s=num(m.s,-1);if(P[s]&&s!==A.seat&&Number.isFinite(+m.x)&&Number.isFinite(+m.z))moveRally(s,clamp(+m.x,-L,L),clamp(+m.z,-L,L),true)})
     .on('broadcast',{event:'ittifak'},({payload})=>{const m=payload||{};if(m.to===A.seat&&P[m.from])askAlly(m.from)})
     .on('broadcast',{event:'ittifakset'},({payload})=>{const m=payload||{};if(P[m.a]&&P[m.b])setAlly(m.a,m.b,!!m.on,true)})
     .on('broadcast',{event:'ortak'},({payload})=>{const m=payload||{};{const Q=P[num(m.a,-1)];if(Q&&Q.bot&&local(Q)&&P[m.to]){Q.join={to:num(m.to),until:Q.t+90};return}}if(m.a===A.seat&&P[m.to]&&P[m.from]){setTarget(m.to);tip((EN?`${P[m.from].name} asks for a joint attack on ${P[m.to].name}`:`${P[m.from].name} ortak saldırı istiyor: ${P[m.to].name}`))}})
     .on('broadcast',{event:'bonus'},({payload})=>{const m=payload||{},D=P[num(m.to,-1)];if(D&&local(D)&&!D.dead)payBonus(D,clamp(num(m.amt),0,KILL_BONUS),P[num(m.from,0)])})
     .on('broadcast',{event:'patla'},({payload})=>{try{onBlast(payload||{})}catch(e){oops(e)}})
     .on('broadcast',{event:'isabet'},({payload})=>{try{onFar(payload||{})}catch(e){oops(e)}})
     .on('broadcast',{event:'atis'},({payload})=>shotLater(payload))
     .on('broadcast',{event:'dead'},({payload})=>{const R=P[num(payload&&payload.s,-1)];if(R&&!local(R)&&!R.dead)eliminate(R)})
     .subscribe(s=>{if(s==='SUBSCRIBED')net.track({seat:A.seat})});
}

// ---------- scene ----------
const cv=$("game"),ov=$('ov'),oc=ov.getContext('2d');
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
// picture settings: High (default), Balanced, or Battery saver, remembered on this device
const GFX={yuksek:{dpr:[2.2,2],sh:true,cap:12},dengeli:{dpr:[1.75,1.5],sh:true,cap:12},pil:{dpr:[1.2,1.15],sh:false,cap:31}},SMALL=Math.min(innerWidth,innerHeight)<700;
const PHONE=SMALL&&matchMedia('(pointer:coarse)').matches;let gfxMode=PHONE?'dengeli':'yuksek';try{const g=localStorage.getItem('cephe_gfx');if(GFX[g])gfxMode=g}catch(e){}
let DPR=Math.min(GFX[gfxMode].dpr[SMALL?0:1],devicePixelRatio||1),DPR0=DPR,frameCap=GFX[gfxMode].cap;renderer.setPixelRatio(DPR);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.02;     // bright and colourful, like a board-game diorama, instead of a filmic grey-down
let SKYT=null,SKYU=null;const scene=new THREE.Scene();const SKY=new THREE.Color('#8ccbf0');scene.background=SKY;scene.fog=new THREE.Fog(SKY,430,1250);
const camera=new THREE.PerspectiveCamera(62,1,1,2500);
const HEMI=new THREE.HemisphereLight('#e4f4ff','#7d6a4c',1.05);scene.add(HEMI);
const FILL=new THREE.DirectionalLight('#bcd4ff',.55);FILL.position.set(160,90,-140);scene.add(FILL);     // a cool fill from the far side so shapes stay rounded in the shade
// a sky dome: deep blue overhead fading to a pale haze at the horizon, with a warm glow round the sun
{const g=new THREE.SphereGeometry(1600,32,16),m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sd:{value:new THREE.Vector3(-175,185,125).normalize()},cTop:{value:new THREE.Vector3(.33,.58,.86)},cHor:{value:new THREE.Vector3(.70,.84,.94)},cSun:{value:new THREE.Vector3(1.,.85,.6)},cCl:{value:new THREE.Vector3(1.,.99,.97)},uN:{value:0}},
  vertexShader:'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
  // soft white clouds drift slowly across it, lit from the sun's side
  fragmentShader:`uniform vec3 sd,cTop,cHor,cSun,cCl;uniform float uT,uN;varying vec3 vD;
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n2(p);p=p*2.03+vec2(4.1,2.7);a*=.5;}return v;}
    void main(){float h=clamp(vD.y,0.,1.);vec3 c=mix(cHor,cTop,pow(h,.55));float s=max(dot(vD,sd),0.);c+=cSun*(pow(s,40.)*.6+pow(s,6.)*.12+pow(s,900.)*uN*2.);
      if(uN>0.&&vD.y>0.){vec2 q=vD.xz/(vD.y+.35)*260.;float st=step(.9965,h2(floor(q)))*smoothstep(.02,.25,vD.y);c+=vec3(.9,.92,1.)*st*uN*(.6+.4*sin(uT*2.+h2(floor(q)+3.)*30.));}     // stars
      if(vD.y>0.){vec2 uv=vD.xz/(vD.y+.12)*1.3+vec2(uT*.006,uT*.0025);float cl=fb(uv),cov=smoothstep(.52,.8,cl)*smoothstep(.0,.2,vD.y);float lit=clamp(fb(uv+sd.xz*.07)-cl+.55,0.,1.);
        vec3 cc=mix(cCl*vec3(.66,.71,.79),cCl,lit)+cSun*pow(s,8.)*.3;c=mix(c,cc,cov*.85*(1.-uN*.55));}
      gl_FragColor=vec4(c,1.);}`});m.uniforms.uT={value:0};SKYT=m.uniforms.uT;SKYU=m.uniforms;
 const sky=new THREE.Mesh(g,m);sky.frustumCulled=false;sky.renderOrder=-1;sky.onBeforeRender=(r,sc,cam)=>sky.position.copy(cam.position);scene.add(sky)}
const sun=new THREE.DirectionalLight('#fff1d2',2.85);sun.position.set(-175,185,125);sun.castShadow=true;
const small=Math.min(innerWidth,innerHeight)<700;
{const lowMem=(navigator.deviceMemory||8)<=4,S0=small?(lowMem?1024:1536):2048;sun.shadow.mapSize.set(S0,S0)}scene.add(sun.target);const SUN_DIR=new THREE.Vector3(-175,185,125).normalize();
Object.assign(sun.shadow.camera,{left:-240,right:240,top:240,bottom:-240,near:10,far:680});sun.shadow.radius=2.5;sun.shadow.bias=-.0004;sun.shadow.normalBias=.18;scene.add(sun);

const KC=[new THREE.Color(),new THREE.Color(),new THREE.Color()],BURN=new THREE.Color('#3b3128'),MUD=new THREE.Color('#6b5638');
function karaCol(X,Z,c){c.setRGB(0,0,0);let ws=0;for(let s=0;s<4;s++){const w=kW(s,X,Z);if(w<1e-3)continue;const B=BIOME[s];KC[0].set(B.a);KC[1].set(B.b);const n=fbm(NOISE[s],X*.05+50,Z*.05+50),m=NOISE[s](X*.3+9,Z*.3+3);KC[0].lerp(KC[1],clamp(n*1.7-.35+m*.25,0,1));c.r+=KC[0].r*w;c.g+=KC[0].g*w;c.b+=KC[0].b*w;ws+=w}
  c.multiplyScalar(1/(ws||1));const cd=Math.min(...[0,1,2,3].map(s=>{const q=castlePos(s);return Math.hypot(X-q.x,Z-q.z)}));const far=smooth(40,70,cd);
  const mid=smooth(150,60,Math.hypot(X,Z))*.5+.5,burn=smooth(.66,.8,fbm(NOISE[3],X*.045+40,Z*.045+11))*far*mid,mud=smooth(.6,.74,fbm(NOISE[1],X*.05+3,Z*.05+77))*far*mid;c.lerp(MUD,mud*.35);c.lerp(BURN,burn*.42)}
function paintGround(){
  THREE.ColorManagement.enabled=false;      // the canvas wants plain sRGB values
  const SZ_=small?2048:4096,LO=small?720:1100,W=L*2+16,cv2=document.createElement('canvas');cv2.width=cv2.height=SZ_;const g=cv2.getContext('2d');
  const lo=document.createElement('canvas');lo.width=lo.height=LO;const lg=lo.getContext('2d'),id=lg.createImageData(LO,LO),a=new THREE.Color(),b=new THREE.Color(),c=new THREE.Color(),sand=new THREE.Color('#dcca96');
  for(let y=0;y<LO;y++)for(let x=0;x<LO;x++){
    const X=(x+.5)/LO*W-W/2,Z=(y+.5)/LO*W-W/2,isle=onIsle(X,Z),s=biomeAt(X,Z),B=BIOME[s];a.set(B.a);b.set(B.b);
    const n=fbm(NOISE[s],X*.05+50,Z*.05+50),m=NOISE[s](X*.3+9,Z*.3+3);c.copy(a).lerp(b,clamp(n*1.7-.35+m*.25,0,1));
    if(KARA)karaCol(X,Z,c);
    const h=heightAt(X,Z),k=1+clamp(h*.035,-.1,.14);c.multiplyScalar(k);
    const sh=shoreOf(X,Z);if(!isle&&sh<WL+8)c.lerp(sand,1-smooth(WL+2,WL+8,sh));if(!isle&&sh<WL+1.5)c.multiplyScalar(lerp(.66,1,smooth(WL-.5,WL+1.5,sh)));
    if(isle)c.set('#8c7a5e');
    const o=(x+y*LO)*4;id.data[o]=c.r*255;id.data[o+1]=c.g*255;id.data[o+2]=c.b*255;id.data[o+3]=255}
  lg.putImageData(id,0,0);
  // colours above are linear, so bring them to sRGB space for the canvas
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.filter='none';g.drawImage(lo,0,0,SZ_,SZ_);
  const S=SZ_/W,px=v=>(v+W/2)*S,rnd=(()=>{let d=4711;return()=>(d=(d*16807)%2147483647)/2147483647})();
  const spots=small?26000:80000;
  const paint=[
    ['#3f7a30','#6fa346','#a6c766','#2f6226'],
    ['#b48a4c','#ecd28f','#c9a464','#9d7740'],
    ['#ffffff','#c7d6e2','#9db4c7','#eef5fa'],
    ['#2a2120','#5f3d30','#8d4a30','#1d1716']];
  for(let i=0;i<spots;i++){
    const X=(rnd()-.5)*W,Z=(rnd()-.5)*W,sh=shoreOf(X,Z);if(sh<WL+2||onIsle(X,Z))continue;
    const s=biomeAt(X,Z),p=paint[s];g.fillStyle=p[rnd()*4|0];g.globalAlpha=.08+rnd()*.16;
    const l=(s===0?1.4:s===1?3.5:2)*(1+rnd()*2.4);
    if(s===0){g.fillRect(px(X),px(Z),1.1+rnd()*.8,l*1.6)}else if(s===1){g.fillRect(px(X),px(Z),l*2.2,1)}else{g.beginPath();g.arc(px(X),px(Z),l*.6,0,6.3);g.fill()}}
  g.globalAlpha=1;
  for(let i=0;i<(small?900:2600);i++){       // meadow flowers and pebbles, lava cracks glow
    const X=(rnd()-.5)*W,Z=(rnd()-.5)*W;if(shoreOf(X,Z)<WL+3||roadDist(X,Z)<4)continue;const s=biomeAt(X,Z);
    g.fillStyle=s===0?['#f5e38c','#f1a7c0','#fff','#c9b4f4'][rnd()*4|0]:s===1?'#8d6b3a':s===2?'#8ea6ba':'#ff7a2c';g.globalAlpha=s===3?.55:.8;
    g.beginPath();g.arc(px(X),px(Z),(s===3?1.4:1.6)*(1+rnd()),0,6.3);g.fill()}
  g.globalAlpha=1;g.lineCap='round';g.lineJoin='round';
  // village tracks, not paved roads: a worn strip of earth with ragged edges that fades into the grass, two wheel ruts and a little grass between them
  const along=(r,f)=>{for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<1e-3)continue;const ux=(b.x-a.x)/l,uz=(b.z-a.z)/l,n=Math.max(1,Math.ceil(l/.7));for(let k=0;k<n;k++){const t=k/n;f(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,ux,uz)}}};
  const dot=(X,Z,rad,col,al)=>{g.globalAlpha=al;g.fillStyle=col;g.beginPath();g.ellipse(px(X),px(Z),rad*S,rad*S*(.7+rnd()*.3),rnd()*3,0,6.3);g.fill()};
  const DIRT=[['#8b7a58','#9c8a64','#7a6a4b'],['#b39466','#a3845a','#c2a374'],['#9d968c','#8c857b','#aaa398'],['#5a4438','#4d3a30','#6b5242']];
  for(const r of ROAD){let w=0;along(r,(X,Z,ux,uz)=>{const bm=biomeAt(X,Z),C=DIRT[bm];w+=(rnd()-.5)*.25;w=clamp(w,-.5,.5);
      dot(X+(rnd()-.5)*1.4,Z+(rnd()-.5)*1.4,2.7+w+rnd()*.7,C[rnd()*3|0],.07);     // the trodden margin, barely there
      dot(X+(rnd()-.5)*.6,Z+(rnd()-.5)*.6,1.75+w*.6+rnd()*.45,C[rnd()*3|0],.32)})}
  g.lineCap='round';g.lineJoin='round';
  for(const r of ROAD)for(const sd of[-1,1]){g.beginPath();let first=true;along(r,(X,Z,ux,uz)=>{const o=sd*(.95+Math.sin(X*.37+Z*.29)*.12),x=px(X-uz*o),z=px(Z+ux*o);if(first){g.moveTo(x,z);first=false}else g.lineTo(x,z)});
    g.strokeStyle='rgba(70,54,36,.42)';g.lineWidth=.62*S;g.globalAlpha=1;g.stroke();g.strokeStyle='rgba(55,42,28,.3)';g.lineWidth=.28*S;g.stroke()}
  for(const r of ROAD)along(r,(X,Z)=>{if(rnd()<.55&&(DUEL||Math.hypot(X,Z)>10.5))dot(X+(rnd()-.5)*.35,Z+(rnd()-.5)*.35,.22+rnd()*.25,biomeAt(X,Z)===0?'#6f9a45':biomeAt(X,Z)===2?'#e8eef2':'#9b8458',.35)});     // grass down the middle where the wheels don't go
  for(let i=0;i<(small?2600:9000);i++){const r=ROAD[rnd()*ROAD.length|0],p=r[rnd()*r.length|0],a=rnd()*6.3,d=1.6+rnd()*1.6,X=p.x+Math.cos(a)*d,Z=p.z+Math.sin(a)*d;g.fillStyle=['#7b6848','#b7a07a','#66543a','#8f8a7c'][rnd()*4|0];g.globalAlpha=.45;g.fillRect(px(X),px(Z),.8+rnd()*1.6,.7+rnd()*1.3)}     // pebbles kicked to the side
  if(!DUEL&&!KARA){     // the old market square in the middle of the island: worn cobbles in a ring, a well-trodden circle round them
    g.globalAlpha=1;for(let i=0;i<1400;i++){const a=rnd()*6.283,d=Math.sqrt(rnd())*9.5,X=Math.cos(a)*d,Z=Math.sin(a)*d,v=125+rnd()*45|0;g.fillStyle=`rgb(${v},${v-6},${v-16})`;g.globalAlpha=.85;g.beginPath();g.ellipse(px(X),px(Z),.42*S,.36*S,rnd()*3,0,6.3);g.fill()}
    g.globalAlpha=.5;g.strokeStyle='#6e675c';g.lineWidth=.6*S;g.beginPath();g.arc(px(0),px(0),9.7*S,0,6.3);g.stroke();
    // a worn cobbled walk all round under the gold ring, and wild flowers and dry grass in the fields between
    for(let i=0;i<2600;i++){const a=rnd()*6.283,d=MID.r-2.1+rnd()*2.6,X=Math.cos(a)*d,Z=Math.sin(a)*d,v=118+rnd()*45|0;g.fillStyle=`rgb(${v},${v-8},${v-20})`;g.globalAlpha=.8;g.beginPath();g.ellipse(px(X),px(Z),.4*S,.33*S,rnd()*3,0,6.3);g.fill()}
    for(let i=0;i<900;i++){const a=rnd()*6.283,d=10.5+rnd()*(MID.r-13),X=Math.cos(a)*d,Z=Math.sin(a)*d;g.fillStyle=['#c9b26a','#a8b860','#e8d27a','#d9a0c8','#f2f0e6','#8fae4a'][rnd()*6|0];g.globalAlpha=.55;g.fillRect(px(X),px(Z),1+rnd()*2,1+rnd()*2)}}
  // each airfield site: mown, sun-dried grass and a strip of worn earth either side of where the runway lies, fading softly into the meadow,
  // so the tarmac (once it is laid) sits in a real airfield instead of ending on a hard line in the grass
  if(!KARA)for(const r of RWY){if(!r||!r.c)continue;const nx=-r.uz,nz=r.ux,L=r.len/2+6;
    for(let i=0;i<(small?2200:7000);i++){const a=(rnd()*2-1)*L,b=(rnd()*2-1)*11,ab=Math.abs(b),fa=Math.min(1,(L-Math.abs(a))/5),fb=ab<6.2?.25:Math.max(0,1-(ab-6.2)/4.8);const al=fa*fb;if(rnd()>al)continue;
      const X=r.c.x+r.ux*a+nx*b,Z=r.c.z+r.uz*a+nz*b;dot(X,Z,.55+rnd()*.9,ab<8?['#8a7c58','#9a8a62','#7b6f50','#a0905f'][rnd()*4|0]:['#93a456','#a6b062','#7f9448','#b0a868'][rnd()*4|0],.28*al+.06)}
    for(const sd of[-1,1])for(let i=0;i<(small?120:360);i++){const a=(rnd()*2-1)*(L-3),X=r.c.x+r.ux*a+nx*sd*(7+rnd()*.6),Z=r.c.z+r.uz*a+nz*sd*(7+rnd()*.6);dot(X,Z,.35+rnd()*.3,'#5d5546',.35)}}     // tyre-worn ruts along the edges
  g.globalAlpha=1;THREE.ColorManagement.enabled=true;return cv2;
}
function detailTile(){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),id=g.createImageData(256,256);let d=99;const r=()=>(d=(d*16807)%2147483647)/2147483647;
  for(let i=0;i<256*256;i++){const v=118+r()*20+(r()<.08?(r()-.5)*90:0);id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=v;id.data[i*4+3]=255}
  g.putImageData(id,0,0);g.globalCompositeOperation='overlay';g.filter='blur(1px)';g.drawImage(c,0,0);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;
}
function buildGround(){
  const N=small?260:520,geo=new THREE.PlaneGeometry(L*2+16,L*2+16,N,N);geo.rotateX(-Math.PI/2);
  const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,heightAt(p.getX(i),p.getZ(i)));geo.computeVertexNormals();geo.setAttribute('aDark',new THREE.BufferAttribute(new Float32Array(p.count),1));
  if(KARA){const uv=geo.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/34,p.getZ(i)/34);geo.setAttribute('aSand',new THREE.BufferAttribute(new Float32Array(p.count),1));geo.setAttribute('aSea',new THREE.BufferAttribute(new Float32Array(p.count),1));
    const m=new THREE.Mesh(geo,terrainMat());m.receiveShadow=true;scene.add(m);GM={geo,N,W:L*2+16};return}
  const c=paintGround(),map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=renderer.capabilities.getMaxAnisotropy();
  const mat=new THREE.MeshStandardMaterial({map,roughness:.95,metalness:0,bumpMap:map,bumpScale:small?.5:.9}),dtl=detailTile();mat.userData.gnd=1;
  mat.onBeforeCompile=sh=>{sh.uniforms.dtl={value:dtl};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aDark;varying float vDark;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDark=aDark;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D dtl;varying float vDark;')
      .replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=texture2D(dtl,vMapUv*38.).r*1.08+texture2D(dtl,vMapUv*170.).r*1.08;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.2,.16,.13)+vec3(.05,.035,.02),vDark);');};
  const m=new THREE.Mesh(geo,mat);m.receiveShadow=true;scene.add(m);GM={geo,N,W:L*2+16};
}
let waterM=null;
const waterU={pr:{value:-1},t:{value:0},fogC:{value:SKY},sun:{value:new THREE.Vector3(-175,185,125).normalize()},litC:{value:new THREE.Vector3(1,1,1)},skH:{value:new THREE.Vector3(.66,.8,.92)},skT:{value:new THREE.Vector3(.26,.48,.76)},spC:{value:new THREE.Vector3(1,.95,.82)}};
// distance to the shore, baked: the sea's edge is too uneven to write as a formula in the shader
// one random value per texel; read with a smoothed coordinate it gives the same soft value noise as hashing, at a fraction of the cost
function noiseTex(){const N=256,d=new Uint8Array(N*N*4);let r=12345;for(let i=0;i<N*N;i++){r=(r*1103515245+12345)>>>0;d[i*4]=r>>>24;d[i*4+3]=255}const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t}
function bankTex(SE=SEA,n0=0){
  const n=n0||(small?512:1024),d=new Uint16Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)d[i+j*n]=THREE.DataUtils.toHalfFloat(WL-shoreOf((i+.5)/n*SE*2-SE,(j+.5)/n*SE*2-SE));
  const t=new THREE.DataTexture(d,n,n,THREE.RedFormat,THREE.HalfFloatType);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
function buildOuter(){                 // one seamless sheet from the sea floor out to the mountains, finest near the middle
  const N=small?220:380,E=1150,geo=new THREE.PlaneGeometry(2,2,N,N).rotateX(-Math.PI/2),p=geo.attributes.position,uv=geo.attributes.uv,sa=new Float32Array(p.count),se=new Float32Array(p.count);
  const warp=u=>Math.sign(u)*E*Math.pow(Math.abs(u),1.6);
  for(let i=0;i<p.count;i++){const x=warp(p.getX(i)),z=warp(p.getZ(i)),d=outerD(x,z);p.setXYZ(i,x,KARA?outerH(x,z):landH(x,z),z);uv.setXY(i,x/34,z/34);sa[i]=KARA?0:1-smooth(4,14,d);se[i]=!KARA&&d<0?1:0}
  geo.setAttribute('aSand',new THREE.BufferAttribute(sa,1));geo.setAttribute('aSea',new THREE.BufferAttribute(se,1));geo.setAttribute('aDark',new THREE.BufferAttribute(new Float32Array(p.count),1));geo.computeVertexNormals();geo.computeBoundingSphere();
  const m=new THREE.Mesh(geo,terrainMat());m.position.y=-.02;m.receiveShadow=true;scene.add(m);if(!KARA)OUTG={N,E,a:p.array};
}
function buildWater(){
  waterU.bk={value:bankTex()};waterU.nz={value:noiseTex()};
  waterU.bk2={value:bankTex(1300,small?256:420)};const m=new THREE.Mesh(new THREE.PlaneGeometry(KARA?SEA*2:3400,KARA?SEA*2:3400).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:waterU,transparent:true,
    vertexShader:'varying vec3 w;void main(){vec4 v=modelMatrix*vec4(position,1.);w=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}',
    fragmentShader:`precision highp float;varying vec3 w;uniform float t;uniform vec3 fogC,sun,litC,spC,skH,skT;uniform sampler2D bk,bk2,nz;uniform float pr;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(nz,(i+f+.5)/256.).r;}
      float wave(vec2 p){float a=0.,s=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<${small?3:4};i++){a+=s*n(p);p=r*p*2.03+vec2(t*.35,-t*.22);s*=.5;}return a${small?'+.031':''};}
      float wave3(vec2 p){float a=0.,s=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<${small?2:3};i++){a+=s*n(p);p=r*p*2.03+vec2(t*.35,-t*.22);s*=.5;}return a+.0625;}
      vec2 fdir(vec2 q){          
        ${DUEL?'return vec2(.24,.24);':''}
        // the current: in at the north-west strait, down the two rivers, round the middle island and out at the south-east. In the open sea it is slow, in the straits it runs
        float ax=abs(q.x),az=abs(q.y),r=length(q),sf=smoothstep(95.,175.,max(ax,az));vec2 U=vec2(.7071),e=q/max(r,1.);
        vec2 arm=mix(vec2(1.,0.),vec2(0.,1.),smoothstep(-9.,9.,az-ax))*1.05,cyl=(U-(2.*dot(U,e)*e-U)*min(1.,560./max(r*r,1.)))*1.0;
        vec2 riv=mix(cyl,arm,smoothstep(34.,56.,r));float st=smoothstep(270.,320.,abs(q.x+q.y)*.7071)*(1.-smoothstep(420.,560.,abs(q.x+q.y)*.7071));
        return mix(riv,U*mix(.3,1.1,st),sf);
      }
      void main(){
        float across=abs(w.x)<abs(w.z)?abs(w.x):abs(w.z),along=abs(w.x)<abs(w.z)?w.z:w.x;
        float mb=max(abs(w.x),abs(w.z));float b0=mb<${(SEA-12).toFixed(1)}?texture2D(bk,(w.xz+${SEA.toFixed(1)})/${(SEA*2).toFixed(1)}).r:mb<1290.?texture2D(bk2,(w.xz+1300.)/2600.).r:70.;float bank=min(b0,pr>0.?length(w.xz)-pr:99.);float rv=${DUEL?'0.':'1.-smoothstep(14.,24.,across)'};
        if(bank<-1.5)discard;     // never show through a crater dug below the waterline
        vec2 fd=fdir(w.xz);float ph=fract(t*.09),ph2=fract(t*.09+.5),wb=abs(ph*2.-1.);
        vec2 pa=(w.xz-fd*ph*17.)*.42,pb=(w.xz-fd*ph2*17.)*.42+vec2(7.31,3.17);float e=.12;
        float c0=mix(wave(pa),wave(pb),wb);
        float c3=mix(wave3(pa),wave3(pb),wb);vec3 N=normalize(vec3(c3-mix(wave3(pa+vec2(e,0.)),wave3(pb+vec2(e,0.)),wb),e*2.2,c3-mix(wave3(pa+vec2(0.,e)),wave3(pb+vec2(0.,e)),wb)));
        float dst=length(cameraPosition-w),far=smoothstep(70.,280.,dst);
        // a long slow swell under the small waves: it tilts and shades the water in broad moving bands, so the sea rolls instead of lying flat
        vec2 sq=w.xz*.052+vec2(t*.085,t*.05),sr=vec2(w.x*.8-w.z*.6,w.x*.6+w.z*.8)*.021-vec2(t*.03,-t*.022);float sw=n(sq)*.62+n(sr)*.38,sx=n(sq+vec2(.35,0.))*.62+n(sr+vec2(.11,.08))*.38,open=smoothstep(3.,14.,bank);
        N=normalize(N+vec3(sw-sx,0.,(sw-.5)*.35)*.5*open);N=normalize(mix(N,vec3(0.,1.,0.),far*.78));
        vec3 V=normalize(cameraPosition-w);float fr=(.03+.97*pow(1.-max(dot(N,V),0.),5.));
        vec3 sky=mix(skH,skT,clamp(reflect(-V,N).y,0.,1.));
        float depth=smoothstep(.1,8.,bank);
        vec3 body=mix(vec3(.2,.62,.6),vec3(.03,.32,.42),smoothstep(0.,3.5,bank));
        body=mix(body,vec3(.01,.11,.2),smoothstep(3.,10.,bank));body=mix(body,vec3(.008,.07,.16),smoothstep(14.,60.,bank));
        float cau=pow(n(w.xz*.9+t*.5+N.xz*2.)*n(w.xz*.7-t*.4),1.5)*1.8;body+=cau*vec3(.3,.36,.3)*(1.-depth);
        float st=n(vec2(across*1.3+N.x*2.,along*.1-t*.7))*n(vec2(across*.5,along*.22-t*.45));
        body+=vec3(.06,.11,.13)*smoothstep(.15,.6,st)*smoothstep(.5,3.,bank)*rv*(1.-smoothstep(95.,165.,max(abs(w.x),abs(w.z))));
        body*=1.+(sw-.5)*.75*open;body+=vec3(.0,.055,.065)*smoothstep(.52,.8,sw)*open;     // crests let the light through, troughs go deep blue
        vec3 c=mix(body*litC,sky,fr*.85);
        vec3 Hv=normalize(sun+V);float sp=pow(max(dot(N,Hv),0.),420.);
        float nr=1.-smoothstep(90.,240.,dst);vec3 Ns=normalize(vec3(N.x*.35,1.,N.z*.35));c+=nr*(spC*sp*1.25+spC*smoothstep(.76,.86,n(w.xz*2.3+N.xz*7.+t*.6))*pow(max(dot(N,Hv),0.),60.)*.3)+(1.-nr)*spC*pow(max(dot(Ns,Hv),0.),38.)*.2*(.8+.4*sw);
        float wob=(n(w.xz*.55+t*.2)-.5)*1.3;
        float edge=smoothstep(.5,.0,bank-.15+wob*1.1+sin(t*.8+along*.2)*.14);
        float roll=smoothstep(.8,.98,sin(bank*2.3-t*1.25+wob*3.))*(1.-smoothstep(.3,3.6,bank))*smoothstep(.25,.6,n(w.xz*.8-t*.1)+.15);
        float fm=max(max(edge,roll),smoothstep(.72,.9,c0)*.14);
        float cap=smoothstep(.60,.76,c0)*smoothstep(.55,.78,sw)*open*(.55+.45*n(w.xz*2.1-t*.5));fm=max(fm,cap*.62*(1.-far*.55));     // white horses, only where a swell crest and a wave meet
        c=mix(c,vec3(.93,.97,.96)*litC,fm*.85);
        float f=smoothstep(430.,1250.,length(w-cameraPosition));
        gl_FragColor=vec4(mix(c,fogC,f),max(mix(.42,.97,depth)*smoothstep(-.1,.8,bank),fm*.9));
        #include <colorspace_fragment>
      }`}));
  m.position.y=0;scene.add(m);waterM=m;
}
// rings that spread out behind anything moving through the water
const RIPPLES=[],ripM=new THREE.RingGeometry(.72,1,28).rotateX(-Math.PI/2);
for(let i=0;i<46;i++){const m=new THREE.Mesh(ripM,new THREE.MeshBasicMaterial({color:'#eefaff',transparent:true,opacity:0,depthWrite:false}));m.visible=false;scene.add(m);RIPPLES.push({m,t:1})}
let ripI=0;
function ripple(x,z,size){const r=RIPPLES[ripI];ripI=(ripI+1)%RIPPLES.length;r.t=0;r.s=size;r.m.visible=true;r.m.position.set(x+(Math.random()-.5)*.8,.06,z+(Math.random()-.5)*.8)}
function drawRipples(dt){for(const r of RIPPLES){if(r.t>=1)continue;r.t+=dt/1.3;r.m.scale.setScalar(.6+r.t*r.s);r.m.material.opacity=.55*(1-r.t);if(r.t>=1)r.m.visible=false}}
const FDENS=new THREE.DataTexture(new Float32Array(256*256),256,256,THREE.RedFormat,THREE.FloatType);FDENS.magFilter=FDENS.minFilter=THREE.LinearFilter;
// rolling hills beyond the far shore

// the land beyond the sea: a beach, rolling hills, then a ring of rocky mountains with snow on the peaks
function ridged(x,z){let a=0,s=.55,f=1,w=1;for(let i=0;i<4;i++){const n=1-Math.abs(RIDGE(x*f+i*17.3,z*f+i*9.1)*2-1);a+=n*n*s*w;w=clamp(n*1.4,0,1);s*=.5;f*=2.07}return a}
function landH(x,z){
  if(KARA)return karaW(x,z);
  const d=outerD(x,z);if(d<0)return Math.max(-7,d*.6);
  const hill=Math.max(0,fbm(HILL,x*.006+7,z*.006+3)*34+fbm(HILL,x*.028+3,z*.028+9)*6-12);
  const bump=(fbm(HILL,x*.03+11,z*.03+5)-.5)*2.2*smooth(4,24,d);
  const mt=ridged(x*.0042+3.1,z*.0042+7.7)*260*smooth(130,430,d)+46*smooth(150,520,d);
  return(KARA?1.1:Math.min(.9,d*.14))+hill*smooth(6,90,d)+bump*(KARA?smooth(0,14,d):1)+mt;
}
function outerH(x,z){const m=Math.max(Math.abs(x),Math.abs(z));if(KARA)return m<L-4?landH(x,z)-30:m<L+8?landH(x,z)-.35:landH(x,z);return m<SEA-28?landH(x,z)-30:landH(x,z)}
let TERRM=null;
function terrainMat(){
  if(TERRM)return TERRM;
  const gt=grassTex(),m=new THREE.MeshStandardMaterial({map:gt,bumpMap:gt,bumpScale:.8,roughness:1});
  m.onBeforeCompile=sh=>{sh.uniforms.fd={value:FDENS};sh.uniforms.uT=WIND;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aSand,aSea,aDark;varying vec3 vW,vWN;varying float vSand,vSea,vDark;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);vSand=aSand;vSea=aSea;vDark=aDark;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D fd;uniform float uT;varying vec3 vW,vWN;varying float vSand,vSea,vDark;
float th(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y);}
float tf(vec2 p){return tn(p)*.55+tn(p*2.07+3.1)*.28+tn(p*4.3+7.7)*.17;}`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{float cl=smoothstep(.5,.72,tf((vW.xz+uT*vec2(5.,2.4))*.0055));diffuseColor.rgb*=1.-cl*.24;}     // clouds drifting over, their shadows sliding across the land
`).replace('#include <map_fragment>',`#include <map_fragment>
{vec2 q=vW.xz;float n1=tf(q*.011),n2=tf(q*.07),n3=tn(q*.9),slope=1.-clamp(normalize(vWN).y,0.,1.),H=vW.y;
 vec3 gr=diffuseColor.rgb;float pa=texture2D(map,vMapUv*.073).g*.6+texture2D(map,vMapUv*.0171+.3).g*.8;gr*=.86+pa*.17;
 gr*=mix(vec3(.95,1.16,.7),vec3(1.38,1.26,.74),smoothstep(.3,.7,n1))*mix(1.,.82,smoothstep(.45,.8,n2));                        // lush and sun-dried meadows
 gr=mix(gr,gr*vec3(1.05,.92,.66),smoothstep(25.,90.,H)*.7);                                  // thinner, browner grass up high
 {float fl=smoothstep(.62,.8,tf(q*.023+5.))*smoothstep(.72,.86,tn(q*1.7));gr=mix(gr,mix(vec3(.85,.72,.2),mix(vec3(.75,.3,.42),vec3(.8,.82,.9),step(.6,th(floor(q*.03)))),step(.45,th(floor(q*.021)+3.))),fl*.55*(1.-smoothstep(30.,60.,H)));}     // drifts of wild flowers in the open meadows
 vec3 dirt=vec3(.24,.16,.085)*(.72+.5*n3)*(.82+.36*n2);
 float dm=clamp(smoothstep(.72,.9,n2*.65+n1*.45)+smoothstep(.27,.45,slope+(n3-.5)*.08),0.,1.);
 vec3 c=mix(gr,dirt,dm*.7);
 float str=tn(vec2(H*.45+n2*3.,(q.x+q.y)*.012));
 vec3 rock=mix(vec3(.13,.12,.11),vec3(.27,.25,.22),str)*(.8+.4*n3)*(.85+.3*n1);
 float rm=smoothstep(.34,.52,slope+(n2-.5)*.18)+smoothstep(95.,150.,H+n2*30.)*.75;
 c=mix(c,rock,clamp(rm,0.,1.));
 float sm=smoothstep(150.,190.,H+n2*35.)*(1.-smoothstep(.5,.75,slope));
 c=mix(c,vec3(.82,.85,.9)*(.9+.1*n3),sm);
 float dn=texture2D(fd,(vW.xz+1000.)/2000.).r;c*=mix(vec3(1.),vec3(.5,.52,.42),smoothstep(.05,.9,dn)*(1.-clamp(rm,0.,1.)));
 vec3 sand=vec3(.69,.57,.33)*(.9+.2*n3);c=mix(c,sand,vSand);c*=mix(1.,.6,vSea);
 ${KARA?`{float sc=smoothstep(.58,.74,tf(q*.016+9.))*(1.-smoothstep(${L-30}.,${L+10}.,max(abs(q.x),abs(q.y))));c=mix(c,c*vec3(.5,.43,.34)+vec3(.02,.015,.01),sc*.55);}`:''}
 c=mix(c,c*vec3(.2,.16,.13)+vec3(.05,.035,.02),vDark);
 diffuseColor.rgb=c;}`)};
  TERRM=m;return m;
}
// the far country's mesh is coarser the farther out it goes: whatever stands on it takes its height from the mesh itself, so no house, tree or field floats above it or sinks in
let OUTG=null;
const outerY=(x,z)=>{if(!OUTG)return landH(x,z);const{N,E,a}=OUTG,g=v=>(Math.sign(v)*Math.pow(Math.abs(v)/E,1/1.6)+1)/2*N,W=q=>{const u=q/N*2-1;return Math.sign(u)*E*Math.pow(Math.abs(u),1.6)},fi=clamp(g(x),0,N-.001),fj=clamp(g(z),0,N-.001),i=fi|0,j=fj|0,x0=W(i),x1=W(i+1),z0=W(j),z1=W(j+1),u=clamp((x-x0)/(x1-x0),0,1),v=clamp((z-z0)/(z1-z0),0,1),h=(p,q)=>a[(p+q*(N+1))*3+1];
  return(u+v<1?h(i,j)+(h(i+1,j)-h(i,j))*u+(h(i,j+1)-h(i,j))*v:h(i+1,j+1)+(h(i,j+1)-h(i+1,j+1))*(1-u)+(h(i+1,j)-h(i+1,j+1))*(1-v))-.02};
const outerSlope=(x,z)=>{const a=landH(x+3,z)-landH(x-3,z),b=landH(x,z+3)-landH(x,z-3);return Math.hypot(a,b)/6};
const WIND={value:0};let TGC=null;
// a weathered boulder: a sphere pushed in and out by layered noise, flat underneath, with a few sharp breaks
function rockGeo(det,seed=0){
  const g=new THREE.IcosahedronGeometry(1,det),p=g.attributes.position,hs=(x,y,z,f)=>{const h=Math.sin(x*f*12.99+y*f*78.23+z*f*37.72+seed*17.3)*43758.5;return h-Math.floor(h)},el=[[1,.68,.92],[1.25,.5,.8],[.85,.95,.85]][seed%3];
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let r=1+.22*(hs(x,y,z,.7)-.5)+.1*(hs(x,y,z,2.3)-.5)+.05*(hs(x,y,z,6.1)-.5);
    const fy=y*r*el[1];p.setXYZ(i,x*r*el[0]*(1.1+.15*Math.sin(z*3+seed)),fy<-.25?-.25-(fy+.25)*.15:fy+(Math.abs(x+z)<.3?-.06:0),z*r*el[2])}
  g.deleteAttribute('normal');const q=g.toNonIndexed();q.computeVertexNormals();return q}
function treeGeos(){
  if(TGC)return TGC;
  const jig=(geo,amt,seed)=>{const p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),h=Math.sin(x*12.9898+y*78.233+z*37.719+seed)*43758.5453,r=(h-Math.floor(h))-.5;const l=Math.hypot(x,z)||1;p.setXYZ(i,x+x/l*r*amt,y+r*amt*.5,z+z/l*r*amt)}geo.computeVertexNormals();return geo};
  const merge=list=>{let n=0;const ng=list.map(g=>g.index?g.toNonIndexed():g);for(const g of ng)n+=g.attributes.position.count;const P3=new Float32Array(n*3),N3=new Float32Array(n*3),C3=new Float32Array(n*3),U2=new Float32Array(n*2);let o=0;
    for(const g of ng){const p=g.attributes.position,nm=g.attributes.normal,uv=g.attributes.uv;let lo=1e9,hi=-1e9;for(let i=0;i<p.count;i++){lo=Math.min(lo,p.getY(i));hi=Math.max(hi,p.getY(i))}
      for(let i=0;i<p.count;i++){P3.set([p.getX(i),p.getY(i),p.getZ(i)],(o+i)*3);N3.set([nm.getX(i),nm.getY(i),nm.getZ(i)],(o+i)*3);if(uv)U2.set([uv.getX(i)*3,uv.getY(i)*3],(o+i)*2);const k=.55+.55*(p.getY(i)-lo)/(hi-lo||1);C3.set([k,k,k],(o+i)*3)}o+=p.count}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P3,3));g.setAttribute('normal',new THREE.BufferAttribute(N3,3));g.setAttribute('color',new THREE.BufferAttribute(C3,3));g.setAttribute('uv',new THREE.BufferAttribute(U2,2));return g};
  const leafTex=needle=>{const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#9a9a9a';g.fillRect(0,0,256,256);
    for(let i=0;i<(needle?2600:1500);i++){const x=Math.random()*256,y=Math.random()*256,v=110+Math.random()*145|0;g.fillStyle=`rgb(${v},${v},${v})`;
      if(needle){g.fillRect(x,y,1.2,5+Math.random()*9)}else{g.beginPath();g.ellipse(x,y,2+Math.random()*4,1.5+Math.random()*3,Math.random()*3,0,6.3);g.fill()}}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};
  const LT=[leafTex(0),leafTex(1)];
  const droop=(g,d)=>{const p=g.attributes.position;let lo=1e9;for(let i=0;i<p.count;i++)lo=Math.min(lo,p.getY(i));for(let i=0;i<p.count;i++)if(p.getY(i)<lo+.01){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x);p.setY(i,lo-d*(.6+.4*Math.sin(a*5)));p.setX(i,x*1.08);p.setZ(i,z*1.08)}return g};
  // the green starts well above the ground on every tree: a tank, a horse or a man passes under it, never through it
  const pineN=(seg,rows,n,r0,y0,y1,j,sd)=>[...Array(n)].map((_,i)=>{const t=i/n,h=(y1-y0)/n*1.9;return jig(droop(new THREE.ConeGeometry(r0*(1-t*.8),h,seg,rows).rotateY(i*.9+sd),.42*(1-t*.6)).translate(0,y0+(y1-y0)*t+h/2,0),j*(1-t*.5),i+sd*10)});
  const soft=(g,cy,k)=>{const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const x=p.getX(i),y=(p.getY(i)-cy)*1.15+.6,z=p.getZ(i),l=Math.hypot(x,y,z)||1;let a=n.getX(i)*(1-k)+x/l*k,b=n.getY(i)*(1-k)+y/l*k,c=n.getZ(i)*(1-k)+z/l*k;const m=Math.hypot(a,b,c)||1;n.setXYZ(i,a/m,b/m,c/m)}return g};     // a crown is lit as one round mass, with only a hint of its lumps
  const shade=(g,lo,hi)=>{const p=g.attributes.position,c=g.attributes.color;for(let i=0;i<p.count;i++){const k=.58+.52*clamp((p.getY(i)-lo)/(hi-lo),0,1);c.setXYZ(i,k,k,k)}return g};
  const crown=(L,det,j,sd,cy,k)=>shade(soft(merge(L.map(([x,y,z,r],i)=>jig(new THREE.IcosahedronGeometry(r,det).scale(1,.84,1).translate(x,y,z),j,i+sd))),cy,k),5.6,11.6);
  const CR=[[0,9,0,2.7],...[0,1,2,3,4].map(i=>[Math.cos(i*1.257)*2,7.9+(i%2)*.45,Math.sin(i*1.257)*2,1.75]),[.9,10.5,.5,1.5],[-.8,10.7,-.5,1.35]];
  const pine=merge(pineN(9,2,6,3.3,4.3,14.2,.34,0)),pine2=merge(pineN(8,2,5,3.5,4.2,13.8,.42,3)),pineL=merge(pineN(6,1,4,3.2,4.3,14.2,.2,0)),pine2L=merge(pineN(6,1,3,3.4,4.2,13.8,.2,3)),
        BIR=[[0,10.2,0,1.75],[.8,11.7,.35,1.35],[-.65,12.1,-.3,1.25],[.1,13.7,.2,1.05],[-.3,9,.6,1.15]],
        broad=crown(CR,1,.42,9,8.8,.62),broadL=crown([CR[0],CR[1],CR[3],CR[4],CR[6]].map(q=>[q[0],q[1],q[2],q[3]*1.14]),0,.25,9,8.8,.7),
        birch=shade(soft(merge(BIR.map(([x,y,z,r],i)=>jig(new THREE.IcosahedronGeometry(r,1).scale(1,1.3,1).translate(x,y,z),.35,i+20))),11,.6),8,14.6),birchL=shade(soft(merge(BIR.slice(0,4).map(([x,y,z,r],i)=>jig(new THREE.IcosahedronGeometry(r*1.15,0).scale(1,1.3,1).translate(x,y,z),.25,i+20))),11,.7),8,14.6),
        dead=merge([new THREE.CylinderGeometry(.18,.42,7,7).translate(0,3.5,0),new THREE.CylinderGeometry(.06,.14,2.8,5).rotateZ(.9).translate(1,5.2,0),new THREE.CylinderGeometry(.05,.12,2.2,5).rotateZ(-1).translate(-.85,4.4,.2),new THREE.CylinderGeometry(.05,.1,1.8,5).rotateX(.9).translate(0,6,.7)]);
  const mat=(c,needle)=>{const m=new THREE.MeshStandardMaterial({color:c,map:LT[needle?1:0],roughness:.9,vertexColors:true});m.color.multiplyScalar(needle?1.75:1.5);     // (the leaf pattern is dark: this brings the green back to a sunlit one)
    m.onBeforeCompile=sh=>{sh.uniforms.uT=WIND;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.05+instanceMatrix[3].z*.07;\n#else\nfloat ph=0.;\n#endif\nfloat sw=(sin(uT*1.4+ph)+.5*sin(uT*2.9+ph*1.7))*.012*position.y*position.y/12.;transformed.x+=sw;transformed.z+=sw*.6;'+(needle?'float th=fract(sin(ph*91.7+3.1)*4375.5),tk=max(position.y-10.5,0.)/5.5;tk*=tk;transformed.x+=tk*(th-.5)*1.7;transformed.z+=tk*(fract(th*7.31)-.5)*1.7;transformed.y+=tk*(fract(th*3.7)-.45)*1.6;transformed.xz*=1.+tk*(fract(th*5.3)-.5)*.5;':''))};m.customProgramCacheKey=()=>needle?'tn':'tb';return m};
  // a bush: a few leafy lumps of different sizes, wider than tall, not one round ball
  const bush=merge([[0,.55,0,1.2],[.95,.42,.35,.9],[-.85,.42,-.3,.9]].map(([x,y,z,r],i)=>jig(new THREE.IcosahedronGeometry(r,0).scale(1,.78,1).translate(x,y,z),.28,i+40)));
  TGC={pine,pine2,pine2L,broad,birch,dead,mat,pineL,broadL,birchL,bush,trunk:new THREE.CylinderGeometry(.24,.5,8,7).translate(0,4,0),trunk2:merge([new THREE.CylinderGeometry(.36,.62,7.4,8).translate(0,3.7,0),new THREE.CylinderGeometry(.62,.95,.7,8).translate(0,.3,0),
    ...[0,2.1,4.2].map((a,i)=>new THREE.CylinderGeometry(.1,.24,3.4,6).translate(0,1.7,0).rotateZ(.75).rotateY(a+.4).translate(0,5.2+i*.6,0)),
    ...[1,3.1,5.2].map(a=>new THREE.CylinderGeometry(.08,.16,2.2,5).translate(0,1.1,0).rotateZ(.95).rotateY(a).translate(0,6.6,0))]),trunk2L:new THREE.CylinderGeometry(.42,.75,7,6).translate(0,3.5,0),rock:rockGeo(2)};return TGC;
}
function grassTex(){
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#6fa24b';g.fillRect(0,0,1024,1024);
  const R=()=>Math.random(),cols=['#5c9a43','#6fa84e','#8fb95c','#4f8a3a','#7cae52','#5a8f3f','#9cbf62','#64953f'];
  for(let i=0;i<34000;i++){const x=R()*1024,y=R()*1024,l=7+R()*20,a=-1.57+(R()-.5)*1.1,col=cols[R()*8|0];g.strokeStyle=col;g.globalAlpha=.55+R()*.4;g.lineWidth=.8+R()*1.5;
    for(const[dx,dy]of[[0,0],[1024,0],[-1024,0],[0,1024],[0,-1024]]){if(x+dx<-30||x+dx>1054||y+dy<-30||y+dy>1054)continue;g.beginPath();g.moveTo(x+dx,y+dy);g.quadraticCurveTo(x+dx+Math.cos(a)*l*.5,y+dy+Math.sin(a)*l*.5,x+dx+Math.cos(a)*l+(R()-.5)*5,y+dy+Math.sin(a)*l);g.stroke()}}
  g.globalAlpha=1;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
const FTILES=[];
const FARF=[];let farOn=null;
function forestLOD(){const fr=view.d>300&&!DRV;if(FARF.length&&fr!==farOn){farOn=fr;for(const m of FARF)m.visible=fr;for(const t of FTILES){t.near=null;for(const m of t.hi)m.visible=false;for(const m of t.lo)m.visible=false;if(t.tr)for(const m of t.tr)m.visible=!fr}}if(fr&&FARF.length)return;const cx=camera.position.x,cz=camera.position.z,R=REACH_T/2;for(const t of FTILES){const near=view.d<330&&Math.hypot(t.x-cx,t.z-cz)-R*1.4<(small?95:150);if(t.near===near)continue;t.near=near;for(const m of t.hi)m.visible=near;for(const m of t.lo)m.visible=!near}}
const REACH_T=680*2/6;
function buildForest(){
  const gm=terrainMat(),F=SEA,E=1700;
  // (the land beyond the sea is part of buildOuter's sheet)
  if(0)for(const[x,z,w,d]of[[0,-(F+E/2),E*2+F*2,E],[0,F+E/2,E*2+F*2,E],[-(F+E/2),0,E,F*2],[F+E/2,0,E,F*2]]){const g=new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/34,uv.getY(i)*d/34);const m=new THREE.Mesh(g,gm);m.position.set(x,.9,z);m.receiveShadow=true;scene.add(m)}
  {const n=small?650:2000,bush=new THREE.InstancedMesh(treeGeos().bush,treeGeos().mat('#ffffff',0),n),cc=new THREE.Color();bush.frustumCulled=false;
   let sdb=777;const Rb=()=>(sdb=(sdb*16807)%2147483647)/2147483647;let k=0;
   while(k<n){const x=(Rb()-.5)*1100,z=(Rb()-.5)*1100;if(inVill(x,z,14)||outerD(x,z)<4||landH(x,z)>120||outerSlope(x,z)>.5)continue;const sc=.55+Rb()*1.1;vp.set(x,outerY(x,z)+sc*.25,z);qt.setFromAxisAngle(UP,Rb()*6.3);vs.set(sc*1.25*(.85+Rb()*.3),sc*(.8+Rb()*.4),sc*1.25*(.85+Rb()*.3));vp.y-=sc*.25;mx.compose(vp,qt,vs);bush.setMatrixAt(k,mx);const sh=.85+Rb()*.3;cc.setRGB((.3+Rb()*.12)*sh,(.5+Rb()*.14)*sh,(.18+Rb()*.08)*sh);bush.setColorAt(k,cc);k++}
   vs.set(1,1,1);bush.count=k;scene.add(bush)}
  const TG=treeGeos(),{pine,pine2,broad,birch}=TG;
  const N=small?4800:11500,KIND=[
    {n:.31,parts:[[TG.trunk,'#4b3320',0],[pine,'#5b9d4a',1,1,TG.pineL]]},
    {n:.24,parts:[[TG.trunk,'#4b3320',0],[pine2,'#549447',1,1,TG.pine2L]]},
    {n:.33,parts:[[TG.trunk2,'#55392a',0,0,TG.trunk2L],[broad,'#79b045',1,0,TG.broadL]]},
    {n:.12,parts:[[new THREE.CylinderGeometry(.22,.34,11,7).translate(0,5.5,0),'#ddd8cb',0],[birch,'#b3cf5c',1,0,TG.birchL]]}];
  let sd=12345;const R=()=>(sd=(sd*16807)%2147483647)/2147483647,col=new THREE.Color(),grove=vnoise(91);
  const REACH=680,DN=256,dens=new Float32Array(DN*DN);
  // the forest is cut into tiles so whatever is off screen is not drawn at all
  const TS=6,tileOf=(x,z)=>clamp(Math.floor((x+REACH)/(2*REACH)*TS),0,TS-1)+clamp(Math.floor((z+REACH)/(2*REACH)*TS),0,TS-1)*TS;
  for(const K of KIND){K.mats=K.parts.map(([g,c,leafy,needle])=>leafy?TG.mat(c,needle):new THREE.MeshStandardMaterial({color:c,roughness:.93}));K.cap=Math.ceil(N*K.n);K.k=0;K.tiles=[...Array(TS*TS)].map(()=>({m:[],c:[]}))}
  let tries=0,done=0;const HS=new Map(),hk=(i,j)=>i*4099+j;     // spatial hash: no two trees grow into each other
  while(done<N&&tries<N*12){tries++;
    const x=(R()-.5)*REACH*2,z=(R()-.5)*REACH*2;if(outerD(x,z)<10||inVill(x,z,15))continue;if(KARA&&R()>smooth(10,130,outerD(x,z)))continue;{const hh=landH(x,z),sl=outerSlope(x,z);if(hh>105+R()*25||sl>.42+R()*.12)continue}
    const g=fbm(grove,x*.007+40,z*.007+40);if(R()>smooth(.22,.5,g)*.9+.1)continue;          // groves and clearings
    const r=R();let K=KIND[KIND.length-1],acc=0;for(const q of KIND){acc+=q.n;if(r<acc){K=q;break}}if(K.k>=K.cap)continue;
    const sc=.75+R()*.75*(.6+g),fm=R();let ax=1,ay=1,tr=1,tg=1,tb=1;
    {const rad=3.1*sc,ci=Math.floor(x/8),cj=Math.floor(z/8);let hit=false;for(let j=-1;j<=1&&!hit;j++)for(let i=-1;i<=1&&!hit;i++){const L=HS.get(hk(ci+i,cj+j));if(L)for(const q of L)if(Math.hypot(q[0]-x,q[1]-z)<rad+q[2]){hit=true;break}}if(hit)continue;const k0=hk(ci,cj);if(!HS.has(k0))HS.set(k0,[]);HS.get(k0).push([x,z,3.1*sc])}      // slim spruces and squat firs among the pines, broad oaks and tall poplars among the broadleaves
    if(K===KIND[0]||K===KIND[1]){if(fm<.3){ax=.66;ay=1.32;tr=.8;tg=.9;tb=.98}else if(fm<.55){ax=1.25;ay=.78;tr=1.1;tg=1.06;tb=.82}}
    else if(K===KIND[2]){if(fm<.3){ax=1.3;ay=.86;tr=.92;tg=1;tb=.82}else if(fm<.45){ax=.62;ay=1.38;tr=1.08;tg=1.08;tb=.88}
      const au=fbm(grove,x*.004-70,z*.004+15);if(au>.5&&R()<smooth(.5,.6,au)*.85){const q=R();if(q<.45){tr*=1.75;tg*=.92;tb*=.55}else if(q<.75){tr*=1.95;tg*=.62;tb*=.5}else{tr*=1.55;tg*=1.12;tb*=.5}}}     // whole groves turned gold, orange and russet
    vp.set(x,outerY(x,z)-.15,z);TEUL.set((R()-.5)*.08,R()*6.28,(R()-.5)*.08);qt.setFromEuler(TEUL);vs.set(sc*ax*(.9+R()*.2),sc*ay*(.85+R()*.35),sc*ax*(.9+R()*.2));mx.compose(vp,qt,vs);
    const sh=.78+R()*.34;col.setRGB(sh*(.92+R()*.12)*tr,sh*tg,sh*(.85+R()*.15)*tb);
    {const T=K.tiles[tileOf(x,z)];T.m.push(mx.clone());T.c.push(col.clone())}K.k++;done++;{const kk=OT_K(x,z);let L0=OTREE.get(kk);if(!L0)OTREE.set(kk,L0=[]);L0.push(x,z,3.6*sc*ax,vp.y+(K===KIND[2]?12.2:15.4)*vs.y)}
    const gx=Math.round((x+REACH)/(2*REACH)*DN),gz=Math.round((z+REACH)/(2*REACH)*DN);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=gx+i,Z=gz+j;if(X>=0&&Z>=0&&X<DN&&Z<DN)dens[X+Z*DN]=Math.min(1,dens[X+Z*DN]+(i||j?.12:.3))}}
  vs.set(1,1,1);
  for(const K of KIND)K.tiles.forEach((T,ti)=>{if(!T.m.length)return;const ft={x:-REACH+(ti%TS+.5)*2*REACH/TS,z:-REACH+((ti/TS|0)+.5)*2*REACH/TS,hi:[],lo:[]};FTILES.push(ft);
    K.parts.forEach(([g,,leafy,,gl],i)=>{const mk=geo=>{const m=new THREE.InstancedMesh(geo,K.mats[i],T.m.length);T.m.forEach((q,j)=>{m.setMatrixAt(j,q);if(leafy)m.setColorAt(j,T.c[j])});m.computeBoundingSphere();scene.add(m);return m};
      const h=mk(g);if(gl){const l=mk(gl);l.visible=false;ft.hi.push(h);ft.lo.push(l)}else(ft.tr||(ft.tr=[])).push(h)})});
  KIND.forEach((K,ki)=>{let n=0;for(const T of K.tiles)n+=T.m.length;if(!n)return;const g=ki<2?new THREE.ConeGeometry(3.5,11.5,5,1,true).translate(0,9,0):ki===2?new THREE.IcosahedronGeometry(3.8,0).scale(1,.86,1).translate(0,8.8,0):new THREE.IcosahedronGeometry(2.1,0).scale(1,2,1).translate(0,11.4,0),gn=g.index?g.toNonIndexed():g;gn.computeVertexNormals();
    const im=new THREE.InstancedMesh(gn,new THREE.MeshLambertMaterial({color:new THREE.Color(K.parts[1][1]).multiplyScalar(ki<2?.86:.92)}),n);let k=0;for(const T of K.tiles)T.m.forEach((q,j)=>{im.setMatrixAt(k,q);im.setColorAt(k++,T.c[j])});im.frustumCulled=false;im.visible=false;scene.add(im);FARF.push(im)});
  // boulders strewn over the hills beyond the sea, more of them on the steep ground
  for(let rv=0;rv<3;rv++){const n=small?75:175,rk=new THREE.InstancedMesh(rockGeo(1,rv),new THREE.MeshStandardMaterial({color:'#fff',roughness:.93,flatShading:true}),n),cc=new THREE.Color();rk.receiveShadow=true;let k=0,t2=0;
    while(k<n&&t2++<n*30){const x=(R()-.5)*REACH*2.6,z=(R()-.5)*REACH*2.6;if(outerD(x,z)<6||inVill(x,z,15))continue;const sl=outerSlope(x,z),hh=landH(x,z);if(R()>.25+sl*1.6||hh>170)continue;
      const sc=(.7+R()*2.2)*(1+sl);vp.set(x,outerY(x,z)-.2*sc,z);qt.setFromAxisAngle(UP,R()*6.28);vs.set(sc*(.8+R()*.5),sc*(.6+R()*.5),sc*(.8+R()*.5));mx.compose(vp,qt,vs);rk.setMatrixAt(k,mx);
      const v=.42+R()*.22;cc.setRGB(v*1.02,v,v*(.9+R()*.12));rk.setColorAt(k,cc);k++}
    vs.set(1,1,1);rk.count=k;rk.computeBoundingSphere();scene.add(rk)}
  forestLOD();
  {const big=new Float32Array(256*256);for(let j=0;j<256;j++)for(let i=0;i<256;i++){const x=i/256*2000-1000,z=j/256*2000-1000,I=Math.round((x+REACH)/(2*REACH)*DN),J=Math.round((z+REACH)/(2*REACH)*DN);big[i+j*256]=I>=0&&J>=0&&I<DN&&J<DN?dens[I+J*DN]:.6}FDENS.image.data.set(big)}FDENS.needsUpdate=true;
}
const TEUL=new THREE.Euler();
function buildDetail(){
  const TG=treeGeos(),rock=TG.rock;
  const cap=80,mk=(geo,mat)=>{const m=new THREE.InstancedMesh(geo,mat,cap);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;m.count=cap;mx.makeScale(0,0,0);for(let i=0;i<cap;i++)m.setMatrixAt(i,mx);scene.add(m);return m};
  PROPM={
    pine:[mk(TG.trunk,new THREE.MeshStandardMaterial({color:'#654630',roughness:.95})),mk(TG.pine,TG.mat('#58a04a',1))],
    pine2:[mk(TG.trunk,new THREE.MeshStandardMaterial({color:'#654630',roughness:.95})),mk(TG.pine2,TG.mat('#519544',1))],
    broad:[mk(TG.trunk2,new THREE.MeshStandardMaterial({color:'#6d4a32',roughness:.95})),mk(TG.broad,TG.mat('#72ad42',0))],
    dead:[mk(TG.dead,new THREE.MeshStandardMaterial({color:'#3b2d24',roughness:1}))],
    rock:[mk(rock,new THREE.MeshStandardMaterial({color:'#fff',roughness:.92,flatShading:true}))],rock2:[mk(rockGeo(2,1),new THREE.MeshStandardMaterial({color:'#fff',roughness:.92,flatShading:true}))],rock3:[mk(rockGeo(2,2),new THREE.MeshStandardMaterial({color:'#fff',roughness:.92,flatShading:true}))]};
  const n={pine:0,pine2:0,broad:0,dead:0,rock:0,rock2:0,rock3:0},col=new THREE.Color(),RC=['#8b8a80','#c2a571','#aeb8bf','#3b322e'];
  let sd=4242;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;let tries=0;
  while(tries++<6000&&PROPS.length<(KARA?160:DUEL?72:120)){     // (the same number on a phone and on a computer: every screen must hold the very same trees)
        // the four islands are kept clearer: fewer trees and rocks to fight round
    const x=(R()-.5)*L*2,z=(R()-.5)*L*2,s=seatAt(x,z),c=castlePos(s);
    if(shoreOf(x,z)<WL+5||roadDist(x,z)<7.5||Math.hypot(x-c.x,z-c.z)<20||reserved(s,x,z)||Math.hypot(x,z)<30||offBridge(x,z))continue;
    if(PROPS.some(p=>Math.hypot(p.x-x,p.z-z)<(KARA?9:DUEL?13:12.5)))continue;
    const r=R(),bm=biomeAt(x,z),k0=bm===0?(r<.09?'broad':r<.17?'pine':r<.42?'rock':null):bm===1?(r<.18?'dead':'rock'):bm===2?(r<.1?'pine':r<.26?'rock':null):(r<.45?'dead':'rock');if(!k0)continue;const k=k0==='rock'?['rock','rock2','rock3'][R()*3|0]:k0==='pine'&&R()<.45?'pine2':k0,isR=k0==='rock';
    if(n[k]>=cap)continue;const i=n[k]++,y=baseHeight(x,z),sc=isR?.9+R()*1.6:.55+R()*.35,rot=R()*6.28,fm=R(),ax=isR?1:k.startsWith('pine')?(fm<.3?.68:fm<.55?1.22:1):k==='broad'?(fm<.3?1.28:fm<.45?.65:1):1,ay=isR?.8+R()*.5:k.startsWith('pine')?(fm<.3?1.3:fm<.55?.8:1):k==='broad'?(fm<.3?.86:fm<.45?1.35:1):1;
    TEUL.set(isR?0:(R()-.5)*.08,rot,isR?0:(R()-.5)*.08);qt.setFromEuler(TEUL);vp.set(x,y-(isR?.25*sc:.1),z);vs.set(sc*ax,sc*ay,sc*ax);mx.compose(vp,qt,vs);
    if(isR)col.set(RC[bm]).multiplyScalar(.8+R()*.35);else if(bm===2)col.setRGB(1.3,1.42,1.5);else col.setRGB(.8+R()*.3,.85+R()*.25,.8+R()*.2);
    for(const m of PROPM[k]){m.setMatrixAt(i,mx);if(isR||m.material.vertexColors)m.setColorAt(i,col)}
    const EL=k==='rock'?[1,.68]:k==='rock2'?[1.25,.5]:[.85,.95];PROPS.push({k,i,x,z,y,s:sc,ax,ay,rot,col:col.clone(),alive:true,rh:isR?Math.max(.15,(EL[1]*1.08*ay-.25)*sc):0,rr:isR?EL[0]*1.12*sc:0})}     // a rock's real height and spread, so a tank sits on its top, not on air beside it
  vs.set(1,1,1);for(const k in PROPM)for(const m of PROPM[k]){m.count=n[k];m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
}
// builders swing hammers while a ship, submarine or runway is under way
const WKM={tr:new THREE.MeshStandardMaterial({color:'#2d3a52'}),sh:new THREE.MeshStandardMaterial({color:'#ee7d22',roughness:.7}),bt:new THREE.MeshStandardMaterial({color:'#2a2622'}),hat:new THREE.MeshStandardMaterial({color:'#f4c430',roughness:.5})};
function worker(){
  const G=new THREE.Group(),g=new THREE.Group(),arm0=new THREE.Group(),arm=new THREE.Group(),TRM=WKM.tr,SHM2=WKM.sh,BOOTM=WKM.bt;
  for(const x of[-.18,.18]){add(g,new THREE.CapsuleGeometry(.15,.6,3,8),TRM,x,.5,0);add(g,new THREE.BoxGeometry(.24,.16,.38),BOOTM,x,.08,.06)}
  add(g,new THREE.CylinderGeometry(.4,.34,1.05,10),SHM2,0,1.42,0);add(g,new THREE.CylinderGeometry(.37,.37,.1,10),DARK,0,1.0,0);add(g,new THREE.BoxGeometry(.26,.24,.14),WOOD,-.3,.98,.24);
  add(g,new THREE.CylinderGeometry(.09,.1,.14,8),SKINM,0,2.0,0);add(g,new THREE.SphereGeometry(.26,10,8),SKINM,0,2.2,0);
  for(const x of[-.09,.09])add(g,new THREE.SphereGeometry(.035,5,4),DARK,x,2.24,.23);
  add(g,new THREE.SphereGeometry(.3,10,6,0,6.3,0,1.6),WKM.hat,0,2.3,0);add(g,new THREE.CylinderGeometry(.4,.4,.04,14),WKM.hat,0,2.3,0);
  // the free arm steadies the work, the other swings the hammer
  const la=add(g,new THREE.CapsuleGeometry(.1,.5,3,8),SHM2,-.48,1.5,.15);la.rotation.x=-.7;add(g,new THREE.SphereGeometry(.11,6,5),SKINM,-.48,1.25,.42);
  add(arm0,new THREE.CapsuleGeometry(.1,.55,4,8).translate(0,-.35,0),SHM2,0,0,0);add(arm0,new THREE.SphereGeometry(.11,6,5),SKINM,0,-.7,0);
  add(arm0,new THREE.CylinderGeometry(.04,.04,.75,6).rotateX(Math.PI/2).translate(0,-.72,.3),WOOD,0,0,0);add(arm0,new THREE.BoxGeometry(.18,.18,.38),IRONM,0,-.72,.68);
  G.add(mergeModel(g));arm.add(mergeModel(arm0));arm.position.set(.48,1.82,0);G.add(arm);
  return{g:G,arm,ph:Math.random()*6};
}
function drape(c,ux,uz,len,w,mat,yoff){
  const nl=18,nw=3,P3=[],UV=[],ix=[];
  for(let i=0;i<=nl;i++)for(let j=0;j<=nw;j++){const a=-len/2+len*i/nl,b=-w/2+w*j/nw,x=c.x+ux*a-uz*b,z=c.z+uz*a+ux*b;P3.push(x,baseHeight(x,z)+yoff,z);UV.push(j/nw,i/nl*len/9)}
  for(let i=0;i<nl;i++)for(let j=0;j<nw;j++){const k=i*(nw+1)+j;ix.push(k,k+1,k+nw+1,k+1,k+nw+2,k+nw+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P3,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));g.setIndex(ix);g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat);m.receiveShadow=true;scene.add(m);return m;
}
let SHM_=null;function shoulderMat(){if(SHM_)return SHM_;const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d'),R=()=>Math.random();
  for(let i=0;i<9000;i++){const x=R()*128,y=R()*256,ex=Math.min(x,128-x)/34,a=Math.min(1,ex)*(.55+R()*.45);if(a<.05||R()>a+.15)continue;const v=88+R()*60|0;g.fillStyle=`rgba(${v+8},${v},${v-14},${(a*.85).toFixed(2)})`;g.fillRect(x,y,1+R()*2.2,1+R()*2.2)}
  for(let i=0;i<40;i++){const y=R()*256,x=R()<.5?R()*30:98+R()*30;g.fillStyle='rgba(70,62,48,.35)';g.beginPath();g.ellipse(x,y,6+R()*8,3+R()*5,R()*3,0,6.3);g.fill()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapT=THREE.RepeatWrapping;return SHM_=new THREE.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})}
// the runway's paint, laid out over its whole length at once so the ends carry their own markings
function runwayTex(len,seat){const AP=20-((RWY[seat]||{}).hs||0);     // how much of this end is the hangar and its apron: plain tarmac with the yellow taxi line, the markings begin after it
  const W=256,H=2048,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),R=Math.random,py=m=>m/len*H,px=m=>m/12*W;
  g.fillStyle='#34373b';g.fillRect(0,0,W,H);for(let i=0;i<26000;i++){const v=38+R()*34|0;g.fillStyle=`rgb(${v},${v+1},${v+4})`;g.fillRect(R()*W,R()*H,1+R(),1+R())}
  for(let i=0;i<70;i++){g.globalAlpha=.05+R()*.07;g.fillStyle=R()<.5?'#5a5d61':'#202326';g.beginPath();g.ellipse(R()*W,R()*H,10+R()*40,20+R()*90,R()*3,0,6.3);g.fill()}
  g.globalAlpha=.2;g.fillStyle='#151515';for(let i=0;i<30;i++){const x=px(4+R()*4),y=py(len*(R()<.5?.15+R()*.2:.65+R()*.2));g.fillRect(x,y,4,40+R()*120);g.fillRect(x+px(1),y+6,4,40+R()*110)}
  g.globalAlpha=1;g.fillStyle='#efeee6';g.fillRect(px(.5),0,px(.3),H);g.fillRect(px(11.2),0,px(.3),H);
  for(let m=9;m<len-AP-17;m+=6)g.fillRect(px(5.85),H-py(m+3.2),px(.3),py(3.2));
  for(const e of[0,1]){const o=e?0:AP,y0=e?H-py(4.5+o):py(.8+o);for(let k=0;k<8;k++)g.fillRect(px(1.2+k*1.3),y0,px(.75),py(3.6));
    g.save();g.translate(W/2,e?H-py(10.5+o):py(10.5+o));if(!e)g.rotate(Math.PI);g.font=`bold ${Math.round(py(4.2))}px Arial`;g.textAlign='center';g.textBaseline='middle';g.scale(1,1);g.fillText(e?'27':'09',0,0);g.restore();
    for(const sx of[2.4,8.4])for(const k of[0,1])g.fillRect(px(sx),e?H-py(16+k*3+o)-py(1.6):py(16+k*3+o),px(1.3),py(1.6))}
  g.fillStyle='#e0b53a';g.fillRect(px(5.92),0,px(.16),py(AP));     // the yellow line a plane follows out of the hangar
  for(let i=0;i<14;i++){g.globalAlpha=.1+R()*.12;g.fillStyle='#2a2622';g.beginPath();g.ellipse(px(2+R()*8),py(R()*AP),6+R()*16,8+R()*26,R()*3,0,6.3);g.fill()}
  g.globalAlpha=.3;g.fillStyle='#34373b';for(let i=0;i<220;i++)g.fillRect(R()*W,R()*H,2+R()*5,2+R()*5);g.globalAlpha=1;
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function asphaltTex(){const c=document.createElement('canvas');c.width=128;c.height=512;const g=c.getContext('2d'),R=Math.random;
  // a military airstrip of poured concrete slabs: pale grey panels with dark joints, each slab a shade different, weather staining, tyre rubber down the middle
  for(let y=0;y<512;y+=64)for(let x=0;x<128;x+=32){const v=150+R()*18|0;g.fillStyle=`rgb(${v},${v-1},${v-6})`;g.fillRect(x,y,32,64)}
  for(let i=0;i<4200;i++){const v=120+R()*70|0;g.fillStyle=`rgba(${v},${v},${v-6},.5)`;g.fillRect(R()*128,R()*512,1,1)}
  for(let i=0;i<26;i++){g.globalAlpha=.07+R()*.07;g.fillStyle=R()<.6?'#6e6a5e':'#b8b6ae';g.beginPath();g.ellipse(R()*128,R()*512,6+R()*16,10+R()*30,R()*3,0,6.3);g.fill()}
  g.globalAlpha=.14;g.fillStyle='#2a2a2a';for(let i=0;i<8;i++){const x=40+R()*48,y=R()*512;g.fillRect(x,y,3,50+R()*90);g.fillRect(x+10,y+5,3,50+R()*80)}
  g.globalAlpha=1;g.fillStyle='#5f5d57';for(let y=0;y<=512;y+=64)g.fillRect(0,y-1,128,2);for(let x=0;x<=128;x+=32)g.fillRect(x-1,0,2,512);
  g.fillStyle='#f2f1ea';g.fillRect(6,0,4,512);g.fillRect(118,0,4,512);for(let y=0;y<512;y+=128)g.fillRect(62,y+20,4,64);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
const SITES=[];
// broken tarmac: a dark hole of torn asphalt with jagged cracks running out of it
const CRM=[];
function crackMat(k){if(CRM[k])return CRM[k];const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');let sd=31+k*97;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
  g.translate(128,128);g.fillStyle='rgba(18,16,14,.95)';g.beginPath();for(let i=0;i<14;i++){const a=i/14*6.283,r=26+R()*26;g.lineTo(Math.cos(a)*r,Math.sin(a)*r)}g.closePath();g.fill();
  g.fillStyle='rgba(90,84,76,.9)';for(let i=0;i<9;i++){const a=R()*6.283,r=30+R()*22;g.beginPath();g.ellipse(Math.cos(a)*r,Math.sin(a)*r,4+R()*6,3+R()*4,R()*3,0,6.3);g.fill()}
  g.strokeStyle='rgba(14,12,10,.92)';g.lineCap='round';
  const br=(x,y,a,len,w,d)=>{if(d>3||len<6)return;g.lineWidth=w;g.beginPath();g.moveTo(x,y);let X=x,Y=y;for(let t=0;t<len;t+=7){a+=(R()-.5)*.9;X+=Math.cos(a)*7;Y+=Math.sin(a)*7;g.lineTo(X,Y)}g.stroke();br(X,Y,a+(R()-.5)*1.6,len*.55,w*.6,d+1);if(R()<.6)br(x+(X-x)*.5,y+(Y-y)*.5,a+(R()<.5?1:-1)*(.6+R()*.6),len*.5,w*.55,d+1)};
  for(let i=0;i<7;i++){const a=R()*6.283;br(Math.cos(a)*40,Math.sin(a)*40,a,50+R()*40,3.5,0)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return CRM[k]=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})}
function buildSites(){
  const asph=new THREE.MeshStandardMaterial({map:asphaltTex(),roughness:.9}),dirt=new THREE.MeshStandardMaterial({color:'#7a6347',roughness:1});
  for(let s=0;s<4;s++){if(!P[s].on)continue;const S={};SITES[s]=S;
    // the dock: a pier out to sea, a slipway, a crane and a shed
    const d=DOCK[s],g=new THREE.Group(),y0=Math.max(baseHeight(d.land.x,d.land.z),.6);
    add(g,new THREE.BoxGeometry(7,.5,20),PLANK,0,1.1,6);for(let k=0;k<5;k++)for(const x of[-3,3])add(g,new THREE.CylinderGeometry(.3,.3,6,8),WOOD,x,-1.6,-2+k*4.5);
    {const ca=Math.cos(d.ang),sa=Math.sin(d.ang),gl=(lx,lz)=>heightAt(d.land.x+lx*ca+lz*sa,d.land.z-lx*sa+lz*ca)-(y0-1);     // slipway between two stone walls: built in short lengths that ride over the ground wherever an island's shore is higher, so they are never buried
      for(let k=0;k<11;k++){const z=-4+k*2,dz=(z-5)*.12;
        {const top=Math.max(-.05-dz,gl(-7,z)+.08,gl(-5.5,z)+.08,gl(-8.5,z)+.08),bot=Math.min(-.35-dz,top-.3);add(g,new THREE.BoxGeometry(5,top-bot,2.08).rotateX(.12),DARK,-7,(top+bot)/2,z)}
        for(const x of[-9.7,-4.3]){const top=Math.max(.8-dz,gl(x,z)+.4),bot=Math.min(-.3-dz,top-1.1);add(g,new THREE.BoxGeometry(.5,top-bot,2.08).rotateX(.12),STONE,x,(top+bot)/2,z)}}}
    // quay and pier are one level floor, with a plank ramp up to it from the grass; along the slipway a staging reaches right up to the hull
    add(g,new THREE.BoxGeometry(9,1.4,9),STONE,8,.6,-3);add(g,new THREE.BoxGeometry(9.2,.14,9.2),PLANK,8,1.29,-3);
    for(const[x,w]of[[0,7],[8,9]]){const z=x?-7.5:-4,rp=add(g,new THREE.BoxGeometry(w,.16,2.6),PLANK,x,.86,z-1.15);rp.rotation.x=-.42}
    add(g,new THREE.BoxGeometry(1.35,.18,19.4),PLANK,-4.1,1.26,5.4);for(let k=0;k<7;k++)add(g,new THREE.CylinderGeometry(.09,.09,3.6,6),WOOD,-4.66,-.5,-3.6+k*3);
    // the shed: plank walls, windows, a big door and a pitched roof in the team colour, standing on the quay
    add(g,new THREE.BoxGeometry(7,4,6),PLANK,8,3.35,-3.9);for(const sd of[-1,1]){const rf=add(g,new THREE.BoxGeometry(7.6,.22,3.6),teamM[s],8,6.1,-3.9+sd*1.55);rf.rotation.x=sd*.55}
    {const pr=new THREE.CylinderGeometry(0,3.06,1.62,4,1).rotateY(Math.PI/4);for(const x of[4.62,11.38]){const t=new THREE.BufferGeometry();t.setAttribute('position',new THREE.Float32BufferAttribute([0,5.3,-6.9,0,5.3,-.9,0,7,-3.9],3));t.setIndex([0,1,2,0,2,1]);t.computeVertexNormals();add(g,t.toNonIndexed(),PLANK,x,0,0)}}     // the gable ends are closed
    add(g,new THREE.BoxGeometry(2.6,2.8,.12),GATEM,8,2.75,-.86);for(const x of[5.6,10.4])add(g,new THREE.BoxGeometry(1,.8,.1),DARK,x,3.9,-.88);
    // the travelling crane: two tall frames with rails along the top, high enough for a finished mast to pass under; its girder and hook move (S.crane)
    for(const x of[-11.3,-2.9]){for(const z of[-3,4,11]){add(g,new THREE.BoxGeometry(.46,14.4,.46),STEEL,x,6.6,z)}add(g,new THREE.BoxGeometry(.6,.6,15.4),teamM[s],x,13.9,4);
      for(const z of[.5,7.5])for(const q of[-1,1]){const b=add(g,new THREE.BoxGeometry(.16,.16,8.9),STEEL,x,10,z);b.rotation.x=q*.66}}
    for(const x of[-11.3])for(const z of[-3,4,11])add(g,new THREE.BoxGeometry(1.1,1.6,1.1),STONE,x,-.2,z);
    // (no loose crates, lamps or bollards: nothing small that a vehicle would pass through)
    const dk=mergeModel(g);dk.position.set(d.land.x,y0-1,d.land.z);dk.rotation.y=d.ang;scene.add(dk);S.dk=dk;
    S.yRes=softMark(s,10);S.yRes.position.set(d.land.x,0,d.land.z);rallyLay(S.yRes);S.yRes.renderOrder=1;scene.add(S.yRes);
    const hull=new THREE.Group();hull.visible=false;dk.add(hull);S.hull=hull;S.hz=5;
    // the crane's moving parts: a girder that runs along the rails, a trolley on it, and a hook that lowers steel plates onto the hull
    {const G=new THREE.Group(),tr=new THREE.Group(),hk=new THREE.Group();add(G,new THREE.BoxGeometry(9.4,.7,.5),STEEL,-7.1,14.5,-.55);add(G,new THREE.BoxGeometry(9.4,.7,.5),STEEL,-7.1,14.5,.55);for(const x of[-11.3,-2.9])add(G,new THREE.BoxGeometry(.8,.5,2.2),DARK,x,14.35,0);
      add(tr,new THREE.BoxGeometry(1.5,.6,1.7),teamM[s],0,15,0);add(tr,new THREE.BoxGeometry(.9,.7,.8),DARK,0,15.55,0);const cb=add(tr,new THREE.CylinderGeometry(.035,.035,1,4),DARK,0,0,0);add(hk,new THREE.BoxGeometry(.5,.45,.35),teamM[s],0,.2,0);add(hk,new THREE.TorusGeometry(.17,.05,5,10,4.4),STEEL,0,-.18,0);
      const pl=add(hk,new THREE.BoxGeometry(1.5,.09,2.2),STEEL,0,-1.5,0);for(const x of[-.6,.6])for(const z of[-.9,.9]){const w=add(hk,new THREE.CylinderGeometry(.018,.018,1.55,3),DARK,x*.5,-.85,z*.5);w.rotation.z=x*.62;w.rotation.x=-z*.62}
      tr.add(hk);G.add(tr);dk.add(G);S.crane={G,tr,hk,cb,pl,z:0,x:-7,h:9}}
    // open timber staging on both sides of the slipway while a hull is on it: poles, two levels of planks, a rail. It stands clear of the hull and goes no higher than the deckhouse
    {const sc=new THREE.Group();for(const[x,o]of[[-10.35,-1],[-3.7,1]]){for(let k=0;k<7;k++){add(sc,new THREE.CylinderGeometry(.09,.09,7.6,6),WOOD,x+o*.5,2.5,-3.6+k*3);if(o<0)add(sc,new THREE.CylinderGeometry(.09,.09,7.6,6),WOOD,x-o*.55,2.5,-3.6+k*3)}
        for(const y of o<0?[1.3,3.7,5.6]:[3.7,5.6]){add(sc,new THREE.BoxGeometry(1.15,.1,18.6),PLANK,x,y,5.4)}for(const y of[4.6,6.5])add(sc,new THREE.BoxGeometry(.07,.07,18.6),WOOD,x+o*.55,y,5.4);
        for(let k=0;k<3;k++){const b=add(sc,new THREE.BoxGeometry(.07,.07,7.4),WOOD,x+o*.58,2.6,-.6+k*6);b.rotation.x=(k%2?1:-1)*.75}}
      for(let k=0;k<5;k++)add(sc,new THREE.BoxGeometry(2.6,.5,.5),WOOD,-7,.55-k*.42,-1.5+k*3.6);     // keel blocks
      sc.visible=false;dk.add(sc);S.scaf=sc}
    (YARDS||(YARDS=[]))[s]={x:d.land.x,z:d.land.z,ca:Math.cos(d.ang),sa:Math.sin(d.ang),y:y0-1,D:P[s],S};
    S.dw=[];
    {        // the muster field of every player: a trodden patch with the team's banners at its edge
      rallyField(s)}
    // the runway strip: marked out, then dirt while it is built, then tarmac
    const r=RWY[s];if(!r)continue;
    S.rRes=drape(r.c,r.ux,r.uz,r.len,12,new THREE.MeshBasicMaterial({color:TEAM[s],transparent:true,opacity:TODS[todMode].glow>.9?.09:.2,depthWrite:false}),.18);
    S.rDirt=drape(r.c,r.ux,r.uz,r.len,12,dirt,.12);S.rDirt.visible=false;
    // the finished airstrip is a real slab laid on the levelled ground: a dark tarmac runway with its markings painted end to end (threshold bars,
    // runway numbers, touchdown blocks, the centre line), a kerb of pale concrete all round it and a gravel verge either side
    {const h=(RWF.find(q=>q.c===r.c)||{h:baseHeight(r.c.x,r.c.z)}).h,g=new THREE.Group();g.position.set(r.c.x,h,r.c.z);g.rotation.y=Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z);     // always laid from the hangar end outwards: on two of the four lands it used to lie the wrong way round, hangar doors and all
      const top=new THREE.MeshStandardMaterial({map:runwayTex(r.len,s),roughness:.88}),kerb=new THREE.MeshStandardMaterial({color:'#b9b5aa',roughness:.9}),grav=new THREE.MeshStandardMaterial({color:'#8d8676',roughness:1});
      const slab=new THREE.Mesh(new THREE.BoxGeometry(12,.5,r.len),[kerb,kerb,top,kerb,kerb,kerb]);slab.position.y=.06;slab.receiveShadow=true;g.add(slab);
      for(const sx of[-1,1]){const k=new THREE.Mesh(new THREE.BoxGeometry(.5,.56,r.len+.5),kerb);k.position.set(sx*6.2,.07,0);k.receiveShadow=true;g.add(k);const v=new THREE.Mesh(new THREE.BoxGeometry(2.2,.36,r.len+3),grav);v.position.set(sx*7.5,-.02,0);v.receiveShadow=true;g.add(v)}
      for(const e of[-1,1]){const k=new THREE.Mesh(new THREE.BoxGeometry(12.9,.56,.5),kerb);k.position.set(0,.07,e*(r.len/2+.25));g.add(k)}
      g.visible=false;scene.add(g);S.rAsph=g;
      // the hangar at its head: a small round-roofed shed of corrugated steel, only as big as the bomber, with sliding doors toward the runway
      {const H=hangOf(s),hg=new THREE.Group(),hh=heightAt(H.x,H.z);hg.position.set(H.x,h+.3,H.z);hg.rotation.y=Math.atan2(H.ux,H.uz);
        const tx=(rx,ry)=>{const c=document.createElement('canvas');c.width=64;c.height=8;const q=c.getContext('2d');for(let i=0;i<64;i++){const v=212+Math.round(Math.sin(i/64*Math.PI*16)*30);q.fillStyle=`rgb(${v},${v+6},${v+10})`;q.fillRect(i,0,1,8)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.repeat.set(rx,ry);return t};     // fine ribs of corrugated steel
        const MW=new THREE.MeshStandardMaterial({map:tx(3,1),color:'#e3e8ea',roughness:.6,metalness:.12,side:THREE.DoubleSide}),MR=new THREE.MeshStandardMaterial({map:tx(1,6),color:'#d5dbde',roughness:.55,metalness:.15,side:THREE.DoubleSide}),MD=new THREE.MeshStandardMaterial({map:tx(2,1),color:'#a9b3b8',roughness:.65,metalness:.12}),CON=new THREE.MeshStandardMaterial({color:'#b7b3a8',roughness:.95});
        const W=8.5,LH=7.2,WH=3.3,RY=.3;
        add(hg,new THREE.BoxGeometry(2*W+1.2,2.2,2*LH+1.6),CON,0,-1,-.1);     // the concrete floor, no wider than the shed itself: the runway's own tarmac begins at the doors
        for(const sx of[-1,1]){const w=new THREE.Mesh(new THREE.BoxGeometry(.25,WH,2*LH),MW);w.position.set(sx*W,WH/2,0);w.castShadow=w.receiveShadow=true;hg.add(w);add(hg,new THREE.BoxGeometry(.32,.5,2*LH+.2),teamM[s],sx*(W+.03),WH-.6,0)}
        {const b=new THREE.Mesh(new THREE.BoxGeometry(2*W,WH,.25),MW);b.position.set(0,WH/2,-LH);b.castShadow=true;hg.add(b)}
        {const rf=new THREE.Mesh(new THREE.CylinderGeometry(W+.25,W+.25,2*LH+.6,24,1,true,-Math.PI/2,Math.PI).rotateX(-Math.PI/2),MR);rf.scale.set(1,RY,1);rf.position.set(0,WH,0);rf.castShadow=true;hg.add(rf);
          for(const ez of[-1,1]){const ar=new THREE.Mesh(new THREE.CircleGeometry(W,24,0,Math.PI),MW);ar.scale.set(1,RY,1);ar.position.set(0,WH,ez*LH);hg.add(ar)}
          for(let k=-2;k<=2;k++){const rib=new THREE.Mesh(new THREE.TorusGeometry(W+.3,.09,5,24,Math.PI),MD);rib.scale.set(1,RY,1);rib.position.set(0,WH,k*LH*.45);hg.add(rib)}
          add(hg,new THREE.BoxGeometry(1.6,.7,1.2),MD,2.6,WH+W*RY-.2,-2);add(hg,new THREE.CylinderGeometry(.18,.18,1.1,8),MD,-3,WH+W*RY,-3)}     // a roof vent and a stove pipe
        const dL=new THREE.Group(),dR=new THREE.Group();for(const[dg,sx]of[[dL,-1],[dR,1]]){const p2=new THREE.Mesh(new THREE.BoxGeometry(W,WH-.1,.22),MD);p2.position.set(0,(WH-.1)/2,0);p2.castShadow=true;dg.add(p2);add(dg,new THREE.BoxGeometry(W,.45,.26),teamM[s],0,WH*.62,0);add(dg,new THREE.BoxGeometry(.12,WH-.3,.3),DARK,-sx*W/2+.15,(WH-.1)/2,0);dg.position.set(sx*W/2,0,LH+.3);hg.add(dg)}
        add(hg,new THREE.BoxGeometry(2*W+2.4,.22,.3),DARK,0,WH+.05,LH+.42);for(const sx of[-1,1])add(hg,new THREE.BoxGeometry(.3,WH+.2,.3),DARK,sx*(W+.1),WH/2,LH+.4);     // the door track and its posts
        hg.visible=false;scene.add(hg);S.hang=hg;S.hDoor=[dL,dR];S.hOpen=0}}

    // cracks that open up in the tarmac as it is bombed, and close again as it is mended
    {let sd=77+s*13;const R2=()=>(sd=(sd*16807)%2147483647)/2147483647;S.cr=[...Array(12)].map((_,i)=>{const a=(((i*7)%12)/11-.5)*r.len*.86,b=(R2()-.5)*2.4,an=R2()*6.28,c={x:r.c.x+r.ux*a+r.uz*b,z:r.c.z+r.uz*a-r.ux*b},m=drape(c,Math.cos(an),Math.sin(an),5+R2()*1.6,5+R2()*1.6,crackMat(i%3),.2+i*.002);m.visible=false;m.renderOrder=2;m.userData.c=c;return m})}
    S.rw=[];
  }
}
const FLAGM=[];function flagM(s){return FLAGM[s]||(FLAGM[s]=clothMat(new THREE.MeshStandardMaterial({color:TEAM[s],side:THREE.DoubleSide,roughness:.85})))}
// thin cloth lets the daylight through, so a flag keeps its side's bright colour from either face; after dark it dims with everything else
function clothMat(m){m.onBeforeCompile=sh=>{sh.uniforms.litC=waterU.litC;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 litC;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*litC*.42;')};m.customProgramCacheKey=()=>'cloth';return m}
// the muster flags ripple in the wind, the free end most; only those near enough to see are moved
let CLOTH=[];
function waveFlags(){const t=now()/1000;
  for(const C of CLOTH){const U=CSU[C.s];C.m.visible=!(U&&U.uSeg.value[C.seg]>.5)&&!(P[C.s]&&P[C.s].dead);if(!C.m.visible||camera.position.distanceToSquared(vp.set(C.x,0,C.z))>170*170)continue;const m=C.m,p=m.geometry.attributes.position;const w=windG(t+C.x*.01),sp=2.5+5*w,am=.05+.18*w;for(let i=0;i<p.count;i++){const x=p.getX(i),k=x/C.L;p.setZ(i,(Math.sin(t*sp-x*3+m.userData.ph)*am+Math.sin(t*sp*1.7-x*5+m.userData.ph*2)*am*.3)*k-(1-w)*.25*k*k);p.setY(i,p.getY(i))}p.needsUpdate=true;m.geometry.computeVertexNormals()}for(const O of P){const SG=SITES[O.seat]&&SITES[O.seat].rallyG;if(!SG||!SG.userData.cloth)continue;const R=RALLY[O.seat];if(!R||camera.position.distanceToSquared(vp.set(R.x,0,R.z))>170*170)continue;
  for(const m of SG.userData.cloth){const p=m.geometry.attributes.position;const w=windG(t+(R.x||0)*.01),sp=2.3+5*w,am=.06+.2*w;for(let i=0;i<p.count;i++){const x=p.getX(i),k=x/1.9;p.setZ(i,(Math.sin(t*sp-x*2.6+m.userData.ph)*am+Math.sin(t*sp*1.6-x*4+m.userData.ph*2)*am*.3)*k-(1-w)*.3*k*k)}p.needsUpdate=true;m.geometry.computeVertexNormals()}}}
function rallyField(s){const S=SITES[s],old=S?S.rallyG:RALLYG&&RALLYG[s];if(old){scene.remove(old);old.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
  const R=RALLY[s],G=new THREE.Group(),cm=softMark(s,13);cm.position.set(R.x,0,R.z);cm.renderOrder=1;G.add(cm);G.userData.mark=cm;rallyLay(cm);
  G.userData.poles=[];for(let i=0;i<5;i++){const a=i/5*6.283+.4,x=R.x+Math.cos(a)*13,z=R.z+Math.sin(a)*13,fg=new THREE.Group();fg.position.set(x,heightAt(x,z),z);add(fg,new THREE.CylinderGeometry(.3,.38,.35,8),STONE,0,.12,0);add(fg,new THREE.CylinderGeometry(.045,.06,5.2,8),IRONM,0,2.7,0);add(fg,new THREE.SphereGeometry(.11,10,8),GOLD,0,5.35,0);add(fg,new THREE.CylinderGeometry(.008,.008,4.6,3),DARK,.07,2.9,0);     // a stone footing, a steel pole, a gilt finial and the halyard
    const cl=new THREE.PlaneGeometry(1.9,1.15,9,4);cl.translate(.95,0,0);const cm2=new THREE.Mesh(cl,flagM(s));cm2.position.set(.05,4.62,0);cm2.rotation.y=-a;cm2.castShadow=true;cm2.userData.ph=i*1.3;fg.userData.col=TEAM[s];fg.add(cm2);(G.userData.cloth||(G.userData.cloth=[])).push(cm2);G.add(fg);G.userData.poles.push(fg)}
  scene.add(G);if(S)S.rallyG=G;else(RALLYG||(RALLYG=[]))[s]=G}
let RALLYG=null,RALTX=null;
function softMark(s,Rm){
  const NR=22,NA=56,P3=[],UV=[],ix=[];     // a fine web of points laid on the ground as it really is, craters and all, so no part of the mark is ever buried
  for(let i=0;i<=NR;i++)for(let k=0;k<=NA;k++){const r=i/NR*Rm,a=k/NA*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r;P3.push(x,0,z);UV.push(.5+Math.cos(a)*.5*i/NR,.5+Math.sin(a)*.5*i/NR);if(i<NR&&k<NA){const q=i*(NA+1)+k;ix.push(q,q+NA+1,q+1,q+1,q+NA+1,q+NA+2)}}
  const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(P3,3));cg.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));cg.setIndex(ix);
  if(!RALTX){const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d'),gr=q.createRadialGradient(128,128,0,128,128,127);gr.addColorStop(0,'rgba(255,255,255,.10)');gr.addColorStop(.55,'rgba(255,255,255,.17)');gr.addColorStop(.84,'rgba(255,255,255,.30)');gr.addColorStop(.915,'rgba(255,255,255,.62)');gr.addColorStop(.945,'rgba(255,255,255,.62)');gr.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=gr;q.fillRect(0,0,256,256);RALTX=new THREE.CanvasTexture(c)}
  return new THREE.Mesh(cg,new THREE.MeshBasicMaterial({map:RALTX,color:TEAM[s],transparent:true,opacity:(s===A.seat?.8:.55)*(TODS[todMode].glow>.9?.55:1),side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6}));}
function rallyLay(m){const p=m.geometry.attributes.position,X=m.position.x,Z=m.position.z;for(let i=0;i<p.count;i++)p.setY(i,Math.max(groundAt(X+p.getX(i),Z+p.getZ(i)),0)+.09);p.needsUpdate=true;m.geometry.computeBoundingSphere()}
// the player may move the muster field anywhere on their own land, a fair way from the castle and clear of every building
function rallyOk(s,x,z){const c=castlePos(s),d=Math.hypot(x-c.x,z-c.z);if(d<CH+9||d>150)return false;
  for(let a=0;a<6.28;a+=.79)for(const rr of[0,4.5,8]){const X=x+Math.cos(a)*rr,Z=z+Math.sin(a)*rr;if(seatAt(X,Z)!==s||shoreOf(X,Z)<WL+1.5||Math.max(Math.abs(X),Math.abs(Z))>L-3||(rr<5&&roadDist(X,Z)<2.5))return false}
  const D=P[s];if(D&&D.towers.some(t=>Math.hypot(t.x-x,t.z-z)<(t.type==='duvar'?6:10)))return false;
  const rw=RWY[s];if(rw){const dx=x-rw.c.x,dz=z-rw.c.z;if(Math.abs(dx*rw.ux+dz*rw.uz)<rw.len/2+6+(rw.hs||0)&&Math.abs(-dx*rw.uz+dz*rw.ux)<12)return false}
  const dk=DOCK[s];return Math.hypot(x-dk.land.x,z-dk.land.z)>16}
// the nearest good spot to where the player tapped: the field goes there instead of a flat 'not here'
function rallyNear(s,x,z){if(rallyOk(s,x,z))return{x,z};for(let r=3;r<=40;r+=3)for(let a=0;a<6.283;a+=Math.max(.2,2.4/r)){const X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;if(rallyOk(s,X,Z))return{x:X,z:Z}}return null}
function moveRally(s,x,z,remote){const R=RALLY[s];if(!R)return;R.x=Math.round(x);R.z=Math.round(z);tuftsOff(R.x,R.z,13);
  rallyField(s);
  const D=P[s];if(D&&local(D))for(const u of D.units)if(u.from===s&&u.rs!=null&&!u.done&&u.hp>0&&u.fall==null){const k=u.rs;setRoute(u,D,[slotAt(s,k)]);u.rs=k;u.hold=true}
  if(!remote)say('rally',{s,x:R.x,z:R.z})}
// how far along the runway is: known exactly on the screen that builds it, sent to the others
const rwProg=D=>local(D)?clamp(1-(D.rwT||0)/RUNWAY_T,0,1):(D.rwPV??.5);
// the airfield is laid in one pass by a train of machines that starts at the hangar end: a bulldozer strips the turf, a tipper lorry spreads gravel, a paver lays tarmac, a roller presses it, a line-marker paints it.
// Each layer ends exactly where its machine is standing. Past the end they turn off, drive back along the verge and go in at the hangar doors: nothing is there before its machine has been, and nothing vanishes
const FM=[[0,'dozer'],[13,'lorry'],[27,'paver'],[37,'roller'],[47,'liner']],FTAIL=50;
function edgeMat(m,U,r,paint){const ax=r.a.x,az=r.a.z,ux=(r.b.x-r.a.x)/r.len,uz=(r.b.z-r.a.z)/r.len;m.onBeforeCompile=sh=>{sh.uniforms.uEd=U.e;sh.uniforms.uPt=U.p;sh.uniforms.uAx={value:new THREE.Vector4(ax,az,ux,uz)};
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vEw;').replace('#include <project_vertex>','#include <project_vertex>\nvEw=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vEw;uniform float uEd,uPt;uniform vec4 uAx;').replace('#include <map_fragment>','{float al=dot(vEw.xz-uAx.xy,uAx.zw),nz=sin(vEw.x*3.1)*.14+sin(vEw.z*4.3+vEw.x)*.12;if(al>uEd+nz)discard;}\n#include <map_fragment>\n'+(paint?'if(dot(vEw.xz-uAx.xy,uAx.zw)>uPt){float g=fract(sin(dot(floor(vEw.xz*7.),vec2(12.9,78.2)))*43758.5);diffuseColor.rgb=vec3(.033,.036,.041)*(.85+.3*g);}':''))};m.customProgramCacheKey=()=>'edge'+(paint?1:0);return m}
let FMK=null;
function fieldKit(){if(FMK)return FMK;const Y=new THREE.MeshStandardMaterial({color:'#e2a81e',roughness:.55}),K=new THREE.MeshStandardMaterial({color:'#25272a',roughness:.75}),G=new THREE.MeshStandardMaterial({color:'#8b9196',roughness:.5,metalness:.3}),W=new THREE.MeshStandardMaterial({color:'#e9e6dc',roughness:.7}),GR=new THREE.MeshStandardMaterial({color:'#a39a86',roughness:1}),GL=new THREE.MeshStandardMaterial({color:'#2f4656',roughness:.2}),B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),C=(r,w,n=16)=>new THREE.CylinderGeometry(r,r,w,n).rotateZ(Math.PI/2);
  const track=(g,x,l)=>{add(g,B(.62,.8,l),K,x,.46,0);for(const z of[-1,1])add(g,C(.4,.62,12),K,x,.46,z*l/2);for(let k=0;k<4;k++)add(g,C(.2,.66,10),G,x,.3,-l/2+.4+k*(l-.8)/3)},cab=(g,y,z,w=1.7)=>{add(g,B(w,1.25,1.5),GL,0,y+.62,z);for(const x of[-1,1])for(const q of[-1,1])add(g,B(.1,1.3,.1),Y,x*w/2,y+.65,z+q*.75);add(g,B(w+.3,.13,1.85),Y,0,y+1.34,z)},wh=(g,x,z,r)=>{const m=add(g,C(r,.5,16),K,x,r,z);m.userData.r=r;m.name='w';add(g,C(r*.45,.54,10),G,x,r,z)};
  const mk={
    dozer(){const g=new THREE.Group();for(const x of[-1.35,1.35])track(g,x,3.4);add(g,B(2,1,3.1),Y,0,1.25,.1);add(g,B(1.5,.75,1.5),Y,0,1.75,1);cab(g,1.7,-.6);add(g,C(.09,.9,8).rotateZ(Math.PI/2),K,.5,2.5,1.2);const b=add(g,B(5.6,1.35,.22),Y,0,.72,2.6);b.rotation.x=-.18;add(g,B(5.7,.2,.34),G,0,.14,2.72);for(const x of[-1.2,1.2])add(g,B(.2,.24,2.2),K,x,.7,1.6);for(const x of[-1,1]){const w=add(g,B(3.4,1.2,.2),Y,x*4,.66,2.1);w.rotation.y=x*.42;w.name='wing'}return g},
    lorry(){const g=new THREE.Group();add(g,B(1.7,.35,6),K,0,.95,0);for(const z of[2.1,-1,-2.3])for(const x of[-1,1])wh(g,x*1.05,z,.58);add(g,B(2.2,1.5,1.6),Y,0,1.9,2.35);add(g,B(2.24,.7,.9),GL,0,2.25,2.75);const t=new THREE.Group();t.position.set(0,1.2,-2.9);t.name='tip';add(t,B(2.4,.14,4.2),Y,0,.1,2);for(const x of[-1,1])add(t,B(.12,1.05,4.2),Y,x*1.2,.6,2);add(t,B(2.4,1.2,.12),Y,0,.68,4.1);const h=add(t,new THREE.ConeGeometry(1.35,1,7,1),GR,0,1,2.2);h.scale.set(.8,1,1.35);h.name='load';g.add(t);add(g,B(8.6,.35,.4),Y,0,.55,-3.6);add(g,B(9,.45,.12),G,0,.28,-3.85);for(const x of[-1,1])add(g,B(.16,.16,2.2),K,x*2.2,.7,-2.7).rotation.y=x*.9;return g},
    paver(){const g=new THREE.Group();for(const x of[-1.35,1.35])track(g,x,3);add(g,B(2.5,1.1,3),Y,0,1.35,0);const h=add(g,new THREE.CylinderGeometry(1.75,1.1,1,4,1,true).rotateY(Math.PI/4),Y,0,1.35,2.2);h.material=Y;add(g,B(2,.4,1.6),K,0,1.3,2.2);cab(g,1.9,-.4,2);add(g,B(11.2,.5,1),Y,0,.5,-2.2);add(g,B(11.4,.14,1.2),K,0,.2,-2.2);add(g,B(11.2,.08,.9),G,0,.8,-2.5);for(const x of[-5.2,5.2])add(g,B(.08,.9,.08),K,x,1.1,-2.6);add(g,B(10.6,.06,.06),K,0,1.5,-2.6);return g},
    roller(){const g=new THREE.Group();add(g,B(2,1,3),Y,0,1.45,-.4);cab(g,1.9,-.7);const d=add(g,C(.95,3,24),G,0,.95,2);d.userData.r=.95;d.name='w';for(const x of[-1,1]){add(g,B(.16,.5,2),Y,x*1.62,1,1.3)}const e=add(g,C(.85,2.6,22),G,0,.85,-1.9);e.userData.r=.85;e.name='w';return g},
    liner(){const g=new THREE.Group();add(g,B(1.5,.6,3),W,0,.95,0);for(const z of[-1,1])for(const x of[-1,1])wh(g,x*.75,z,.4);add(g,C(.5,1.2,14).rotateY(Math.PI/2),W,0,1.65,-.4);add(g,B(1.2,.9,.8),Y,0,1.6,1);add(g,B(11.6,.12,.12),K,0,.6,-1.7);for(const x of[-5.5,0,5.5])add(g,B(.4,.4,.3),W,x,.4,-1.7);return g}};
  return FMK=mk}
function buildField(S,D,s,st,dt){const r=RWY[s];if(!r||!S.rRes)return;const ux=(r.b.x-r.a.x)/r.len,uz=(r.b.z-r.a.z)/r.len;
  if(st===0||S.fOff){S.hk=0;if(S.fS!=null){S.fS=null;if(S.fV)for(const v of S.fV)v.visible=false;for(const q of['fD','fG','fA'])if(S[q])S[q].e.value=1e4;if(S.fA)S.fA.p.value=1e4;if(S.fGr)S.fGr.visible=false;if(S.hang)for(const c of S.hang.children)if(c.userData.sy0!=null){if(!c.userData.door)c.scale.y=c.userData.sy0;c.visible=true}}if(st===0)S.fOff=0;return}
  if(st===2&&S.fS==null){S.fOff=1;return}
  if(!S.fGr){S.fD={e:{value:-9},p:{value:0}};S.fG={e:{value:-9},p:{value:0}};S.fA={e:{value:-9},p:{value:-9}};
    S.rDirt.material=edgeMat(S.rDirt.material.clone(),S.fD,r);S.fGr=drape(r.c,r.ux,r.uz,r.len,11.8,edgeMat(new THREE.MeshStandardMaterial({color:'#a39a86',roughness:1}),S.fG,r),.2);
    S.rAsph.traverse(o=>{if(!o.isMesh)return;const f=m=>m.userData.ed?m:(m.userData.ed=1,edgeMat(m,S.fA,r,!!m.map),m.needsUpdate=true,m);if(Array.isArray(o.material))o.material.forEach(f);else f(o.material)});
    S.fV=FM.map(([,k])=>{const g=fieldKit()[k]();g.traverse(o=>{if(o.isMesh)o.castShadow=true});g.visible=false;scene.add(g);return g});if(TODS[todMode].glow)lampMats()}
  // first the workers raise the hangar; then its doors open and the machines drive out one behind the other, lay the strip, and come back in the same way
  const tot=r.len+FTAIL,H=hangOf(s),q0=7-(r.hs||0),HK=.3,pr=rwProg(D),goal=q0+(tot-q0)*clamp((pr-HK)/(1-HK),0,1);
  S.hk=st===2?1:Math.max(S.hk||0,Math.min(clamp(pr/(HK*.86),0,1),(S.hk||0)+dt*(TUT?9:.5)));
  if(S.fS==null)S.fS=goal;
  if(st===1)S.fS=Math.max(S.fS,Math.min(goal,S.fS+dt*(TUT?26:9)));else S.fS+=dt*7.5;
  const q=S.fS,k=q/tot,lat=[0,0,0,0,0];
  S.rDirt.visible=q>q0+.5;S.fD.e.value=Math.min(r.len+3,q+2.4);S.fGr.visible=true;S.fG.e.value=q-13-3.6;S.rAsph.visible=true;S.fA.e.value=q-27-2.2>r.len-.5?1e4:q-27-2.2;S.fA.p.value=q-47-1.7>r.len?1e4:q-47-1.7;
  // where each machine is: on the strip, round the end, back down the verge, and in at the hangar doors
  const door=15.6-(r.hs||0),inH=8-(r.hs||0),end=r.len-2,R=5.2,V=R*2;let busy=0;
  // one smooth line for each machine: straight out along the strip, a half circle past its end, back beside the kerb, and a long gentle curve in through the doors. It always points the way it is going
  const way=(d,kind,sd)=>{if(d<=end){if(kind!=='roller')return[d,0];const e=smooth(door+4,door+16,d)*smooth(end,end-10,d);return[d+Math.sin(d*.33)*1.1*e,Math.sin(d*.16)*2.7*e]}
    const e=d-end;if(e<Math.PI*R){const w=e/R;return[end+Math.sin(w)*R,sd*(R-Math.cos(w)*R)]}const a=end-(e-Math.PI*R);return[a,sd*V*smooth(door+5,door+30,a)]};
  FM.forEach(([o,kind],i)=>{const g=S.fV[i];const e0=end+Math.PI*R;let d=q-o;if(d>e0)d=e0+(d-e0)*1.35;const sd=i%2?1:-1,tn=d>end?1:0,[a,b]=way(d,kind,sd),[a2,b2]=way(d+.6,kind,sd),gone=d>e0&&a<inH+1;
    g.visible=d>inH-.5&&!gone&&(st===1||st===2);if(!gone&&st===2)busy=1;if(!g.visible){g.userData.on=0;return}
    const x=r.a.x+ux*a-uz*b,z=r.a.z+uz*a+ux*b;const ox=g.position.x,oz=g.position.z,mv=Math.hypot(x-ox,z-oz);let y=groundAt(x,z)+.08;if(Math.abs(b)<6.4&&a>-1&&a<r.len+1){if(a<S.fA.e.value+.5)y=Math.max(y,S.rAsph.position.y+.33);else if(a<S.fG.e.value)y+=.1}
    g.position.set(x,g.userData.on?lerp(g.position.y,y,Math.min(1,dt*8)):y,z);const da=a2-a,db=b2-b,want=Math.atan2(ux*da-uz*db,uz*da+ux*db);g.rotation.y=g.userData.on?angLerp(g.rotation.y,want,Math.min(1,dt*9)):want;g.userData.on=1;
    for(const c of g.children){if(c.name==='wing')c.visible=!tn;if(c.name==='w')c.rotation.x+=(mv/c.userData.r);if(c.name==='tip'){const up=d>door&&d<end?.62*smooth(door,door+6,d):0;c.rotation.x=lerp(c.rotation.x,-up,Math.min(1,dt*3));const ld=c.getObjectByName?c.getObjectByName('load'):null;if(ld)ld.scale.y=Math.max(.08,1-clamp(d/r.len,0,1))}}
    if(mv>.002&&camera.position.distanceToSquared(g.position)<230*230){const P0=(la,lb)=>[x+Math.sin(g.rotation.y)*la+Math.cos(g.rotation.y)*lb,z+Math.cos(g.rotation.y)*la-Math.sin(g.rotation.y)*lb],on=d>door&&d<r.len;if(Math.random()<dt*3)puff(x,g.position.y+2.8,z,.45,1.1,.3,1.1,.2);
      if(on&&i<2&&Math.random()<dt*9){const[X,Z]=P0(i?-4:3,(Math.random()-.5)*9);puff(X,g.position.y+.4,Z,1.4,1.7,i?.7:.55,.5,.9)}if(on&&i===2&&Math.random()<dt*6){const[X,Z]=P0(-3,(Math.random()-.5)*10);puff(X,g.position.y+.5,Z,.9,1.6,.9,1,.3)}}
    if(st===1&&i===0&&local(D))for(const p of PROPS)if(p.alive&&Math.abs(p.x-x)<8&&Math.abs(p.z-z)<8){const al=(p.x-x)*ux+(p.z-z)*uz,ac=-(p.x-x)*uz+(p.z-z)*ux;if(Math.abs(al)<3.4&&Math.abs(ac)<7)breakProp(p,x,z)}});
  S.fBusy=busy;if(st===2&&!busy&&q>tot){S.fOff=1;S.fS=0;return}
  // the hangar goes up piece by piece at the head of the strip while the machines are out on it
  if(S.hang){const hk=S.hk;S.hang.children.forEach((c,i,A)=>{if(c.userData.sy0==null)c.userData.sy0=c.scale.y;const v=clamp((hk-.86*i/A.length)/.14,0,1),e=v*v*(3-2*v);if(v>0&&!c.userData.up){c.userData.up=1;if(H&&hk<1){const sd=Math.random()<.5?-1:1,a=(Math.random()-.5)*11;sparks(H.x+H.ux*a-H.uz*8.4*sd,H.z+H.uz*a+H.ux*8.4*sd)}}if(!(v>0))c.userData.up=0;c.visible=v>0;if(!c.userData.door||v<1)c.scale.y=(c.userData.door?1:c.userData.sy0)*Math.max(.02,e)})}}
function updateSites(dt){
  const swing=(ws,on)=>{for(const w of ws){w.g.visible=on;if(on){w.arm.rotation.x=-1.3+Math.sin(now()*.011+w.ph)*1.05;if(Math.sin(now()*.011+w.ph)>.97&&Math.random()<.3){const p=new THREE.Vector3();w.arm.getWorldPosition(p);sparks(p.x,p.z)}}}};
  for(let s=0;s<4;s++){const S=SITES[s],D=P[s];if(!S)continue;
    const st=D.dead?0:(D.rwState||0);
    if(S.hang){if(D.hgShake>0)D.hgShake-=dt;if(S.hx0==null)S.hx0=S.hang.position.x;S.hang.position.x=S.hx0+(D.hgShake>0?(Math.random()-.5)*.16:0);S.hang.visible=!D.hgDown&&(st===2||st===1||!!D.dead&&(D.rwState||0)===2);if(st===2&&!D.hgDown&&hgHpOf(D)<HG_HP*.5&&Math.random()<dt*(hgHpOf(D)<HG_HP*.25?5:2)){const p=S.hang.localToWorld(tv.set((Math.random()-.5)*9,5.4,(Math.random()-.5)*9));puff(p.x,p.y,p.z,1.3,3,.16,1.6,.4);if(hgHpOf(D)<HG_HP*.25)flame(p.x,p.y-.4,p.z,1.1,.3)}if(S.hang.visible){const H=hangOf(s);let want=0;     // the doors slide open for a plane coming or going, and while one is about to be rolled out
        for(const E of P){if(!E.on)continue;for(const o of(local(E)?E.units:E.remote.values())){if(o.type!=='ucak'||o.from!==s||o.fl&2)continue;if(Math.hypot(o.x-H.x,o.z-H.z)<36)want=1}}
        if(local(D)&&D.hg&&D.hg.t<2.5||S.fBusy||st===1&&(S.hk||0)>.92)want=1;S.hOpen=clamp(S.hOpen+clamp(want-S.hOpen,-dt*.7,dt*.95),0,1);for(const d of S.hDoor){d.userData.door=1;const o=smooth(0,1,S.hOpen);d.scale.y=1-o*.93;d.position.y=3.2*o*.93}     // a steel shutter that rolls up under the roof: nothing swings out past the walls
        
        if(local(D)&&D.hg&&Math.random()<dt*3){const p=S.hang.localToWorld(tv.set(2.6,7,-2));puff(p.x,p.y,p.z,.5,1.2,.75,.2,.4);if(Math.random()<.3)sparks(H.x+(Math.random()-.5)*6,H.z+(Math.random()-.5)*6)}}}     // smoke from the roof while the bomber is put together inside
    if(S.rRes){S.rRes.visible=st===0&&!D.dead;S.rDirt.visible=false;if(S.fGr)S.fGr.visible=false;S.rAsph.visible=st===2;const nc=st===2?Math.round((1-rwHpOf(D)/RW_HP)*12):0;S.cr.forEach((m,i)=>m.visible=i<nc)}
    try{buildField(S,D,s,st,dt)}catch(e){oops(e)}
    const y=local(D)?(D.yard?{type:D.yard.type,f:1-D.yard.t/D.yard.T}:null):D.yardV;
    S.hull.visible=false;if(D.launchT>0)D.launchT-=dt;
    if(S.crane){const C=S.crane,on=!!y&&!D.dead,T=now()/1000,ph=(T*.115+s*.3)%1,go=ph<.5?ph*2:2-ph*2;     // it takes a plate from the quay end, carries it out over the hull, lowers it, and comes back empty
      const wz=on?lerp(-2.4,10,smooth(.12,.8,go)):-2.4,wx=on&&ph>.12&&ph<.85?-7:-3.9,hb=on?1.6+y.f*7.5:9,dn=on?Math.max(smooth(.42,.49,ph)*(1-smooth(.53,.6,ph)),(1-smooth(.02,.09,ph)),smooth(.94,1,ph)):0,wh=lerp(12,ph>.3&&ph<.7?hb+2.2:3.4,dn);
      C.z=lerp(C.z,wz,Math.min(1,dt*1.6));C.x=lerp(C.x,wx,Math.min(1,dt*1.6));C.h=lerp(C.h,wh,Math.min(1,dt*2.2));C.G.position.z=C.z;C.tr.position.x=C.x;C.hk.position.y=C.h;C.hk.rotation.y=Math.sin(T*.5)*.12;C.cb.scale.y=Math.max(.1,14.8-C.h-.4);C.cb.position.y=C.h+.4+C.cb.scale.y/2;C.pl.visible=on&&ph>.05&&ph<.51;for(const c of C.hk.children)if(c.geometry.type==='CylinderGeometry')c.visible=C.pl.visible}
    if(S.scaf){const on=!!(D.yard||y)&&!(D.launchT>0);if(on){S.scaf.visible=true;S.scaf.scale.y=1;S.scafT=0}else if(S.scaf.visible){S.scafT=(S.scafT||0)+dt;S.scaf.scale.y=Math.max(.02,1-S.scafT/1.4);if(S.scafT>1.4){S.scaf.visible=false;S.scaf.scale.y=1}}}     // when the hull is done the canvas and poles come down, and it slides out
    const ys=D.dead?0:(D.ysState||0),wr=ys===0&&D.ysWreck;S.yRes.visible=!KARA&&ys===0&&!D.dead&&!wr;S.dk.visible=ys>0||!!wr;
    // a shelled shipyard stays as a broken, half-sunk wreck that smoulders for a while, until it is built again
    if(S.dk0==null){S.dk0=S.dk.position.y;S.dkr=S.dk.rotation.z}const tgY=wr?S.dk0-1.5:S.dk0;S.dk.position.y+=(tgY-S.dk.position.y)*Math.min(1,dt*1.5);S.dk.rotation.z=S.dkr+(wr?.07:0);S.dk.rotation.x=wr?-.04:0;
    if(wr){const age=(now()-D.ysWreck)/1000,L0=DOCK[s].land;if(age<25&&Math.random()<dt*(age<8?6:2))puff(L0.x+(Math.random()-.5)*8,1.5,L0.z+(Math.random()-.5)*8,2.6,3.2,.22,1.6,1.1);if(age<8&&Math.random()<dt*5)flame(L0.x+(Math.random()-.5)*6,1,L0.z+(Math.random()-.5)*6,1.8,.35)}
    if(S.crane)S.crane.G.visible=!wr&&(ys===2);{const k=ys===1?clamp(1-(local(D)?D.ysT/YARD_T:.5),0,1):1,sy=ys===1?.15+.85*k:1;if(S.dk.scale.y!==sy){S.dk.scale.y=sy;for(const w of S.dw)w.g.scale.y=1/sy}}
    swing(S.dw,(!!y||ys===1)&&!D.dead)}
}
// trees and rocks scattered over the bases; a blast or a new building knocks them down
const PROPS=[];let PROPM=null;
// tufts of grass and wild flowers over the meadow, dry grass in the desert: thousands of tiny clumps, swaying a little in the wind
let TUFT=null,TUFTP=null;
function buildTufts(){const blades=[],col=[];const C=new THREE.Color();
  for(let b=0;b<6;b++){const a=b/6*Math.PI*2+.3,r=.08+(b%2)*.06,h=.45+(b%3)*.18,lean=.18;const x0=Math.cos(a)*r,z0=Math.sin(a)*r,tx=x0+Math.cos(a)*lean,tz=z0+Math.sin(a)*lean,px=-Math.sin(a)*.08,pz=Math.cos(a)*.08;
    blades.push(x0-px,0,z0-pz, x0+px,0,z0+pz, tx,h,tz, x0+px,0,z0+pz, x0-px,0,z0-pz, tx,h,tz);col.push(.75,.75,.75, .75,.75,.75, 1.25,1.25,1.25, .75,.75,.75, .75,.75,.75, 1.25,1.25,1.25)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Array(blades.length/3).fill(0).flatMap(()=>[0,1,0]),3));     // lit like the ground under them, never black on the shadow side
  const m=new THREE.MeshLambertMaterial({vertexColors:true});m.onBeforeCompile=sh=>{sh.uniforms.uT=WIND;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','#include <begin_vertex>\n{vec4 wp=instanceMatrix*vec4(0.,0.,0.,1.);float s=sin(uT*1.7+wp.x*.21+wp.z*.17)*.12*position.y;transformed.x+=s;transformed.z+=s*.6;}')};
  const N=SMALL?2600:4200,M=new THREE.InstancedMesh(g,m,N);M.receiveShadow=true;let n=0,sd=777;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;TUFTP=[];
  for(let t=0;t<N*4&&n<N;t++){const x=(R()-.5)*L*2.1,z=(R()-.5)*L*2.1,bm=biomeAt(x,z);if(bm>1||offBridge(x,z))continue;if(shoreOf(x,z)<WL+2.5||roadDist(x,z)<4.2)continue;if(!DUEL&&Math.hypot(x,z)<28)continue;if(P.some(D=>reserved(D.seat,x,z)))continue;     // no grass on the runway, the dock or the muster field
    let near=false;for(const D of P){const c=castlePos(D.seat);if(Math.hypot(x-c.x,z-c.z)<14){near=true;break}}if(near||(bm===1&&R()<.55))continue;
    const sc=.7+R()*.8;mt.compose(vp.set(x,heightAt(x,z),z),qr.setFromAxisAngle(UP,R()*6.28),vs.set(sc,sc*(.8+R()*.5),sc));M.setMatrixAt(n,mt);
    if(bm===0){const fl=R();C.set(fl<.06?'#f4e27a':fl<.1?'#e9a3c9':fl<.13?'#ffffff':'#5fae3f').offsetHSL((R()-.5)*.04,0,(R()-.5)*.08)}else C.set('#c7a45e').offsetHSL(0,0,(R()-.5)*.1);M.setColorAt(n,C);TUFTP.push([x,z,n]);n++}
  vs.set(1,1,1);M.count=n;M.instanceMatrix.needsUpdate=true;if(M.instanceColor)M.instanceColor.needsUpdate=true;scene.add(M);TUFT=M}
// the small things that make each land itself: prickly pears and dry scrub in the desert, snow-capped bushes and ice on the snow, basalt columns and cinder plants on the volcano, bushes in flower and toadstools in the meadow.
// Nothing here stops anyone; whatever drives over or builds on it flattens it
let DECO=null;
function buildDeco(){const c=new THREE.Color();
  const kit=L0=>{let n=0;const G=L0.map(([g,col,top])=>{g=g.index?g.toNonIndexed():g;g.computeVertexNormals();n+=g.attributes.position.count;return[g,col,top]}),p=new Float32Array(n*3),q=new Float32Array(n*3),k=new Float32Array(n*3);let o=0;for(const[g,col,top]of G){const A=g.attributes.position,B=g.attributes.normal;for(let i=0;i<A.count;i++){p.set([A.getX(i),A.getY(i),A.getZ(i)],o);q.set([B.getX(i),B.getY(i),B.getZ(i)],o);c.set(top&&B.getY(i)>.35?top:col);const v=.82+.36*Math.min(1,Math.max(0,A.getY(i)))*.6;k.set([c.r*v,c.g*v,c.b*v],o);o+=3}}
    const e=new THREE.BufferGeometry();e.setAttribute('position',new THREE.BufferAttribute(p,3));e.setAttribute('normal',new THREE.BufferAttribute(q,3));e.setAttribute('color',new THREE.BufferAttribute(k,3));return e};
  const blob=(r,x,y,z,sy=.8)=>new THREE.IcosahedronGeometry(r,1).scale(1,sy,1).translate(x,y,z),cap=(r,h,x,y,z,rx=0,rz=0)=>new THREE.CapsuleGeometry(r,h,3,7).rotateX(rx).rotateZ(rz).translate(x,y,z),hex=(r,h,x,z)=>new THREE.CylinderGeometry(r,r*1.06,h,6).translate(x,h/2-.1,z);
  const twigs=(n,h,col)=>[...Array(n)].map((_,i)=>{const a=i/n*6.283;return[new THREE.CylinderGeometry(.012,.03,h,4).translate(0,h/2,0).rotateX(.55+.2*(i%2)).rotateY(a),col]});
  const K=[[1,kit([[cap(.17,.75,0,.5,0),'#5f8a45'],[cap(.11,.3,.3,.62,0,0,-.35),'#6b9950'],[cap(.1,.24,-.27,.5,.05,0,.4),'#64914a'],[blob(.07,.02,1.06,.03),'#e2638a']])],
    [1,kit([...twigs(9,.62,'#a08050'),...twigs(5,.42,'#b99762')])],
    [2,kit([[blob(.42,0,.26,0,.75),'#3f6b52','#f4f8fc'],[blob(.3,.36,.18,.12,.75),'#456f56','#eef5fb'],[blob(.26,-.3,.17,-.14,.75),'#3c6850','#f4f8fc']])],
    [2,kit([[new THREE.ConeGeometry(.16,.95,5).rotateZ(.12).translate(0,.42,0),'#bfe2f4','#eaf7ff'],[new THREE.ConeGeometry(.12,.6,5).rotateZ(-.35).translate(.24,.24,.06),'#a9d4ec','#eaf7ff'],[new THREE.ConeGeometry(.1,.5,5).rotateX(.35).translate(-.1,.2,.2),'#c9e8f7','#f2fbff']])],
    [3,kit([[hex(.24,.95,0,0),'#3c3836','#5b5552'],[hex(.22,.66,.42,.05),'#36322f','#544e4b'],[hex(.22,.5,.18,.38),'#423d3a','#5f5956'],[hex(.2,.34,-.34,.2),'#38332f','#57514d']])],
    [3,kit([...twigs(8,.5,'#7a3b22'),[blob(.13,0,.42,0),'#c4572c'],[blob(.09,.2,.3,.08),'#d8713a'],[blob(.08,-.16,.28,-.1),'#b84c28']])],
    [0,kit([[blob(.44,0,.28,0,.8),'#3f7d33','#5f9f45'],[blob(.32,.38,.2,.1,.8),'#478a39','#68a94c'],[blob(.28,-.33,.18,-.12,.8),'#3b7630','#5b9a42'],[blob(.06,.12,.62,.1),'#ffe9f2'],[blob(.06,-.14,.56,.2),'#f7a8c4'],[blob(.055,.4,.44,.2),'#ffe9f2'],[blob(.055,-.3,.4,.06),'#f7a8c4']])],
    [0,kit([[new THREE.CylinderGeometry(.05,.07,.26,6).translate(0,.13,0),'#f1e8d6'],[new THREE.SphereGeometry(.17,9,5,0,6.283,0,1.6).translate(0,.24,0),'#c8402f'],[new THREE.CylinderGeometry(.035,.05,.18,6).translate(.24,.09,.08),'#f1e8d6'],[new THREE.SphereGeometry(.11,8,5,0,6.283,0,1.6).translate(.24,.16,.08),'#d24a36']]),20]];
  const mat=new THREE.MeshLambertMaterial({vertexColors:true}),NB=SMALL?46:80;let sd=9091;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;DECO=[];
  for(const[bm,g,nk]of K){const N=nk||NB,M=new THREE.InstancedMesh(g,mat,N);M.castShadow=true;M.receiveShadow=true;let n=0;
    for(let t=0;t<N*60&&n<N;t++){const x=(R()-.5)*L*2.1,z=(R()-.5)*L*2.1;if(biomeAt(x,z)!==bm||shoreOf(x,z)<WL+3.5||roadDist(x,z)<4.8||offBridge(x,z)||!DUEL&&Math.hypot(x,z)<28||P.some(D=>reserved(D.seat,x,z))||[0,1,2,3].some(s=>P[s]&&P[s].on&&Math.hypot(x-castlePos(s).x,z-castlePos(s).z)<15)||PROPS.some(p=>Math.abs(p.x-x)<3&&Math.abs(p.z-z)<3))continue;
      const s=.75+R()*.75;mt.compose(vp.set(x,heightAt(x,z)-.03,z),qr.setFromAxisAngle(UP,R()*6.28),vs.set(s,s*(.85+R()*.35),s));M.setMatrixAt(n,mt);DECO.push([x,z,n,M,0]);n++}
    vs.set(1,1,1);M.count=n;M.computeBoundingSphere();scene.add(M)}}
function decoOff(x,z,r,flat){if(!DECO)return;for(const q of DECO){if(q[4]>(flat?0:1)||q[0]-x>r||x-q[0]>r||q[1]-z>r||z-q[1]>r||Math.hypot(q[0]-x,q[1]-z)>r)continue;q[4]=flat?1:2;q[3].getMatrixAt(q[2],mt);if(flat){const e=mt.elements;e[4]*=.16;e[5]*=.16;e[6]*=.16}else mt.makeScale(0,0,0);q[3].setMatrixAt(q[2],mt);q[3].instanceMatrix.needsUpdate=true}}
function tuftsOff(x,z,r){decoOff(x,z,r);if(!TUFT)return;let ch=false;for(const q of TUFTP){if(q[3])continue;if(Math.abs(q[0]-x)<r&&Math.abs(q[1]-z)<r&&Math.hypot(q[0]-x,q[1]-z)<r){mt.makeScale(0,0,0);TUFT.setMatrixAt(q[2],mt);q[3]=1;ch=true}}if(ch)TUFT.instanceMatrix.needsUpdate=true}
function clearProps(x,z,r){for(const p of PROPS)if(p.alive&&Math.hypot(p.x-x,p.z-z)<r)breakProp(p,x,z)}
// every change to the map (a tree felled, a rock broken, a pole snapped) is told to the other players, so everyone sees the same battlefield
const MAPQ=[];let mapRx=false;
function breakProp(p,fx,fz){
  if(!mapRx&&!TUT&&P.some(o=>o.on&&!o.bot&&o!==ME)){const i=PROPS.indexOf(p);if(i>=0)MAPQ.push([i,Math.round(fx*10),Math.round(fz*10)])}
  p.alive=false;const k=PROPM[p.k];mx.makeScale(0,0,0);for(const m of k)m.setMatrixAt(p.i,mx),m.instanceMatrix.needsUpdate=true;
  if(p.k.startsWith('rock')){burst(p.x,p.y+.6,p.z,9,['#8b8a80','#6e6c66','#a7a49a'],6,1.2,.35);puff(p.x,p.y+.5,p.z,1.6,1.8,.55,.6,.5);try{debris(p.x,p.z,Math.min(2.4,p.s*1.1))}catch(e){}return}
  // a falling tree reuses its own forest material, so knocking one down never builds a new shader
  let dx=p.x-fx,dz=p.z-fz;const l=Math.hypot(dx,dz)||1;
  // a felled tree stays where it fell for the rest of the match (until a tank crushes it), so it gets its own slot in the pool for good
  const pk=p.k,i=FALLN[pk]=(FALLN[pk]||0);if(i>=FALLCAP){burst(p.x,p.y+1,p.z,10,['#6b4a2c','#8a6440'],5,1.2,.2);return}FALLN[pk]++;const f={p,t:0,i,ax:new THREE.Vector3(dz/l,0,-dx/l)};stump(p);
  FALLP.push(f);addLog(p.x,p.z,dx/l,dz/l,6.2*p.s,(p.k==='broad'?.42:.32)*p.s+.06,f);burst(p.x,p.y+6*p.s,p.z,10,['#3f6d2e','#5f9440','#2d5223'],5,1.4,.22);
}
const FALLP=[],FALLCAP=400,FALLM={},FALLN={},qa=new THREE.Quaternion();
// what is left of a crushed tree: a few split lengths of trunk lying askew, and broken branches and leaves strewn round them
const CHK=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,7).rotateZ(Math.PI/2),new THREE.MeshStandardMaterial({color:'#6b4a2c',roughness:.95}),900),LVS=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:1,flatShading:true}),1800);
for(const m of[CHK,LVS]){m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m)}
// the stump stays in the ground, splintered on top
function chkAt(x,y,z,q,l,r){const i=CHK.userData.i=((CHK.userData.i??-1)+1)%900;mx.compose(vt.set(x,y,z),q,vs.set(l,r,r));CHK.setMatrixAt(i,mx);CHK.count=Math.max(CHK.count,i+1);vs.set(1,1,1);CHK.instanceMatrix.needsUpdate=true}
function stump(p){const s=p.s*(p.ax||1),r=(p.k==='broad'?.5:.4)*s,g=heightAt(p.x,p.z);chkAt(p.x,g+.28*s,p.z,qt.setFromAxisAngle(ZA,Math.PI/2),.75*s,r);for(let k=0;k<3;k++){const a=k*2.1+p.rot;chkAt(p.x+Math.cos(a)*r*.55,g+.72*s,p.z+Math.sin(a)*r*.55,qt.setFromEuler(TEUL.set(0,a,Math.PI/2-.25)),.4*s,r*.2)}}
// a tank rolling over a felled tree first snaps the trunk into lengths that stay lying in line, and presses the crown flat; each further pass only grinds it in deeper
function treeSnap(g,f){const p=f.p,s=p.s,ms=fallPool(p.k),R=Math.random,bare=p.k==='dead';layTree(f,1.5,.3*s);if(bare){mx.makeScale(0,0,0);ms[0].setMatrixAt(f.i,mx)}else{mx.makeScale(0,0,0);ms[0].setMatrixAt(f.i,mx);crownFlat(f,.13);g.cf=1}for(const m of ms)m.instanceMatrix.needsUpdate=true;const j=FALLP.indexOf(f);if(j>=0)FALLP.splice(j,1);
  const n=5,L0=g.len*(bare?1:.92),w=Math.atan2(g.ux,g.uz)-Math.PI/2;for(let k=0;k<n;k++){const a=(k+.5)/n*L0+.5,o=(R()-.5)*.5,x=g.x+g.ux*a-g.uz*o,z=g.z+g.uz*a+g.ux*o,r=(p.k==='broad'?.42:.33)*s*(1-k/n*.45),l=L0/n*(.8+R()*.14),sl=(heightAt(x+g.ux*l/2,z+g.uz*l/2)-heightAt(x-g.ux*l/2,z-g.uz*l/2))/l;
    chkAt(x,heightAt(x,z)+r*.72,z,qt.setFromEuler(TEUL.set(0,w+(R()-.5)*.34,Math.atan(sl)+(R()-.5)*.06,'YXZ')),l,r)}
  for(let k=0;k<5;k++){const a=R()*L0,o=(R()-.5)*2.4,x=g.x+g.ux*a-g.uz*o,z=g.z+g.uz*a+g.ux*o;chkAt(x,heightAt(x,z)+.06,z,qt.setFromEuler(TEUL.set(0,R()*6,0)),.5+R()*.5,.05+R()*.05)}TEUL.order='XYZ';
  if(!bare)leafLitter(g,p,7)}
function crownFlat(f,k){const ms=fallPool(f.p.k),y=heightAt(f.p.x,f.p.z);for(let i=1;i<ms.length;i++){const m=ms[i];m.getMatrixAt(f.i,mx);mo.makeTranslation(0,y+.32*f.p.s*k/.34*(k>.5?0:1)+.03,0).multiply(mt.makeScale(1,k,1)).multiply(mb.makeTranslation(0,-y,0));mx.premultiply(mo);m.setMatrixAt(f.i,mx);m.instanceMatrix.needsUpdate=true}}
function leafLitter(g,p,n){const R=Math.random,s=p.s||1,c=new THREE.Color();for(let k=0;k<n;k++){const i=LVS.userData.i=((LVS.userData.i??-1)+1)%1800,a=g.len*(.4+R()*.7),x=g.x+g.ux*a+(R()-.5)*4*s,z=g.z+g.uz*a+(R()-.5)*4*s,w=(.3+R()*.45)*s;mx.compose(vt.set(x,heightAt(x,z)+.08,z),qt.setFromEuler(TEUL.set(0,R()*6,0)),vs.set(w,w*.25,w*1.2));LVS.setMatrixAt(i,mx);LVS.setColorAt(i,c.set('#4f7a34').multiplyScalar(.75+R()*.3));LVS.count=Math.max(LVS.count,i+1)}
  vs.set(1,1,1);LVS.instanceMatrix.needsUpdate=true;if(LVS.instanceColor)LVS.instanceColor.needsUpdate=true}
function treeDebris(g,p){const R=Math.random,s=p.s||1,leafy=!p.k.startsWith('dead'),c=new THREE.Color();
  for(let k=0;k<3&&CHK.count<900;k++){const a=(k+.3+R()*.4)/3*g.len*.8,x=g.x+g.ux*a+(R()-.5)*1.4,z=g.z+g.uz*a+(R()-.5)*1.4,r=(.18+R()*.1)*s,l=(.9+R()*.9)*s;
    mx.compose(vt.set(x,heightAt(x,z)+r*.8,z),qt.setFromEuler(new THREE.Euler(R()*.3,Math.atan2(g.ux,g.uz)+Math.PI/2+(R()-.5)*1.2,0)),vs.set(l,r,r));CHK.setMatrixAt(CHK.count++,mx)}
  if(leafy)for(let k=0;k<9&&LVS.count<1800;k++){const a=g.len*(.45+R()*.6),x=g.x+g.ux*a+(R()-.5)*3.2*s,z=g.z+g.uz*a+(R()-.5)*3.2*s,w=(.35+R()*.5)*s;
    mx.compose(vt.set(x,heightAt(x,z)+.08,z),qt.setFromEuler(new THREE.Euler(0,R()*6,0)),vs.set(w,w*.3,w*1.2));LVS.setMatrixAt(LVS.count,mx);LVS.setColorAt(LVS.count++,c.set(p.col||'#4f7a34').multiplyScalar(.8+R()*.25))}
  vs.set(1,1,1);CHK.instanceMatrix.needsUpdate=LVS.instanceMatrix.needsUpdate=true;if(LVS.instanceColor)LVS.instanceColor.needsUpdate=true}
function felledFlat(f){const ms=fallPool(f.p.k);for(const m of ms){m.getMatrixAt(f.i,mx);const y=f.p.y;mo.makeTranslation(0,y,0).multiply(mt.makeScale(1,.38,1)).multiply(mb.makeTranslation(0,-y,0));mx.premultiply(mo);m.setMatrixAt(f.i,mx);m.instanceMatrix.needsUpdate=true}}
function felledHide(f){const ms=fallPool(f.p.k);mx.makeScale(0,0,0);for(const m of ms){m.setMatrixAt(f.i,mx);m.instanceMatrix.needsUpdate=true}const j=FALLP.indexOf(f);if(j>=0)FALLP.splice(j,1)}
function fallPool(k){
  if(!FALLM[k])FALLM[k]=PROPM[k].map(m=>{const f=new THREE.InstancedMesh(m.geometry,m.material,FALLCAP);f.castShadow=true;f.receiveShadow=true;f.frustumCulled=false;f.count=0;f.visible=false;if(m.instanceColor)f.setColorAt(0,new THREE.Color(1,1,1));scene.add(f);return f});
  return FALLM[k];
}
function layTree(f,a,bo){const p=f.p;qa.setFromAxisAngle(f.ax,a);qt.setFromAxisAngle(UP,p.rot).premultiply(qa);vp.set(p.x,p.y+bo,p.z);vs.set(p.s*(p.ax||1),p.s*(p.ay||1),p.s*(p.ax||1));mx.compose(vp,qt,vs);vs.set(1,1,1);
  const ms=fallPool(p.k);for(const m of ms){m.setMatrixAt(f.i,mx);if(m.instanceColor){m.setColorAt(f.i,p.col);m.instanceColor.needsUpdate=true}m.count=FALLN[p.k];m.visible=true;m.instanceMatrix.needsUpdate=true}}
function animProps(dt){
  if(!FALLP.length)return;
  for(let i=FALLP.length-1;i>=0;i--){const f=FALLP[i];f.t+=dt;const p=f.p,T1=1.15,e=Math.min(1,f.t/T1),q=f.t-T1,a=(e<1?1.5*(.12*e+.88*e*e*e):1.5-(q<.9?Math.abs(Math.sin(q*7))*.075*Math.exp(-q*4):0)),bo=.3*p.s*e;     // it tips slowly, then crashes down faster and lies flat on the ground
    if(f.t>T1&&!f.hit){f.hit=true;const g=LOGS.find(g=>g.f===f);for(let k=0;k<4;k++){const d=g?g.len*(.35+k*.2):2;puff(p.x+(g?g.ux*d:0),p.y+.6,p.z+(g?g.uz*d:0),2,2,.55,.6,1.4)}if(g)leafLitter(g,p,p.k==='dead'?0:4);quake=Math.max(quake,g&&DRV&&Math.hypot(DRV.u.x-p.x,DRV.u.z-p.z)<14?.25:0)}
    layTree(f,a,bo);
    if(f.t>T1+.9)FALLP.splice(i,1)}
  vs.set(1,1,1);
}
function cobble(){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#6b6458';g.fillRect(0,0,512,512);
  for(let y=0;y<16;y++)for(let x=-1;x<17;x++){const v=120+Math.random()*48|0;g.fillStyle=`rgb(${v},${v-6},${v-18})`;g.beginPath();g.roundRect((x+(y%2)*.5)*32+1.5,y*32+1.5,29,29,7);g.fill()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
let plaza=null;
function buildBridges(rise){
  if(DUEL){buildDuelBridges();return}
  if(!KARA){plaza={G:new THREE.Group(),pieces:[],spans:[],fountain:new THREE.Group(),col:new THREE.Group()};buildDuelBridges();return}
  const tex=cobble(),top=tex.clone();top.repeat.set(3,3);top.needsUpdate=true;const deckT=tex.clone();deckT.repeat.set(1.5,4);deckT.needsUpdate=true;
  const paved=new THREE.MeshStandardMaterial({map:top,bumpMap:top,bumpScale:.25,roughness:.85}),deck=new THREE.MeshStandardMaterial({map:deckT,bumpMap:deckT,bumpScale:.25,roughness:.85}),side=new THREE.MeshStandardMaterial({color:'#8f8a7c',roughness:.9});
  const Y=1.06,G=new THREE.Group();scene.add(G);const pieces=[],spans=[],fountain=new THREE.Group(),col=new THREE.Group();
  const a0=BR_A0,a1=BR_A1,len=a1-a0;     // from the middle island to the base's island, measured along the diagonal
  for(let s=0;s<4;s++){
    const g=new THREE.Group();g.rotation.y=Math.atan2(SX[s],SZ[s]);G.add(g);const pv=new THREE.Group();pv.position.z=a1;g.add(pv);
    const m=new THREE.Mesh(new THREE.BoxGeometry(9.4,.5,len),[side,side,deck,side,side,side]);m.position.set(0,Y-.25,a0+len/2-a1);m.castShadow=m.receiveShadow=true;pv.add(m);
    for(const sx of[-1,1]){const r=new THREE.Mesh(new THREE.BoxGeometry(.42,.62,len),side);r.position.set(sx*4.6,Y+.3,a0+len/2-a1);r.castShadow=true;pv.add(r);
      for(let k=0;k<3;k++){const q=new THREE.Mesh(new THREE.CylinderGeometry(.55,.75,3.4,10),side);q.position.set(sx*3.4,Y-2,a0+2.5+k*(len-5)/2-a1);q.castShadow=true;pv.add(q)}}
    {const ab=new THREE.Mesh(new THREE.BoxGeometry(11,3.4,2.4),side);ab.position.set(0,Y-1.5,-.6);ab.castShadow=ab.receiveShadow=true;pv.add(ab);     // the stone bridgehead, with two lamp posts
      for(const sx of[-1,1]){const p0=new THREE.Mesh(new THREE.BoxGeometry(.8,1.6,.8),side);p0.position.set(sx*5.1,Y+.8,-.6);p0.castShadow=true;pv.add(p0);const l=new THREE.Mesh(new THREE.CylinderGeometry(.08,.1,2.2,6),new THREE.MeshStandardMaterial({color:'#2c2c2c',roughness:.5,metalness:.5}));l.position.set(sx*5.1,Y+2.7,-.6);pv.add(l);
        const lm=new THREE.Mesh(new THREE.SphereGeometry(.28,10,8),new THREE.MeshStandardMaterial({color:'#ffe9a8',emissive:'#ffcf60',emissiveIntensity:.7}));lm.position.set(sx*5.1,Y+3.9,-.6);pv.add(lm)}}
    {const ab=new THREE.Mesh(new THREE.BoxGeometry(11,3.4,2.4),side);ab.position.set(0,Y-1.5,a0-a1+.6);ab.castShadow=ab.receiveShadow=true;pv.add(ab);
      for(const sx of[-1,1]){const p0=new THREE.Mesh(new THREE.BoxGeometry(.8,1.6,.8),side);p0.position.set(sx*5.1,Y+.8,a0-a1+.6);p0.castShadow=true;pv.add(p0)}}
    spans.push(pv)}
  plaza={G,pieces,spans,fountain,col};
  if(rise){G.position.y=-9;FALL.push({kind:'rise',o:G,t:0})}
}
let DBM=null;
function buildDuelBridges(){for(const b of DBR)buildDuelBridge(b)}
function buildDuelBridge(b){
  if(!DBM){const tex=cobble(),deckT=tex.clone();deckT.repeat.set(1.5,6);deckT.needsUpdate=true;DBM={deck:new THREE.MeshStandardMaterial({map:deckT,roughness:.9}),side:new THREE.MeshStandardMaterial({color:'#c3b89f',roughness:.92})}}
  const{deck,side}=DBM,Y=1.06;
  // a pale stone arch bridge: it rises in a gentle hump, on three round arches, between low solid parapets.
  // Its ends follow the bank up so neither is buried. (Deck, parapets and arches are what falls when it is blown; the piers stay)
  {const g=new THREE.Group(),l=Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z),ux=(b.b.x-b.a.x)/l,uz=(b.b.z-b.a.z)/l,cx=(b.a.x+b.b.x)/2,cz=(b.a.z+b.b.z)/2;g.position.set(cx,0,cz);g.rotation.y=Math.atan2(ux,uz);
    if(!DBM.cap){const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d');q.fillStyle='#8d8371';q.fillRect(0,0,256,256);     // dressed blocks of pale limestone, no two alike
      for(let y=0,r=0;y<256;y+=32,r++)for(let x=-(r%2)*32;x<256;x+=64){const v=196+Math.random()*38|0;q.fillStyle=`rgb(${v},${v-9},${v-30})`;q.fillRect(x+1.5,y+1.5,61,29);q.fillStyle='rgba(255,255,255,.14)';q.fillRect(x+1.5,y+1.5,61,3);q.fillStyle='rgba(60,45,25,.14)';q.fillRect(x+1.5,y+27,61,3.5)}
      const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.anisotropy=4;tx.repeat.set(.22,.22);DBM.face=new THREE.MeshStandardMaterial({map:tx,roughness:.92});
      const pv=(a,b)=>{const t=new THREE.CanvasTexture(cobble().image);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=6;t.repeat.set(a,b);return new THREE.MeshStandardMaterial({map:t,color:new THREE.Color(1.75,1.62,1.36),roughness:.95})};DBM.pave=pv(.5,.5);DBM.pave2=pv(1,.5);
      DBM.cap=new THREE.MeshStandardMaterial({color:'#e6dcc4',roughness:.85})}
    const gr=z=>{let h=-9;for(const w of[-BRW,0,BRW])h=Math.max(h,heightAt(cx+ux*z+uz*w,cz+uz*z-ux*w));return Math.max(deckAt(b,z/l+.5)-.02,h+.1)},W=BRW*2+1,N=36,zs=[...Array(N+1)].map((_,i)=>-l/2+i*l/N),D=o=>{o.userData.deck=1;o.castShadow=o.receiveShadow=true;g.add(o);return o};
    // a slab whose top and bottom follow the bridge's curve, laid out along it and as thick as asked across it
    const along=(shape,th,xc,mat)=>{const e=new THREE.ExtrudeGeometry(shape,{depth:th,bevelEnabled:false,curveSegments:14}).rotateY(-Math.PI/2).translate(xc+th/2,0,0);return D(new THREE.Mesh(e,mat))};
    const band=(lo,hi,th,xc,mat)=>{const q=new THREE.Shape();zs.forEach((z,i)=>i?q.lineTo(z,gr(z)+hi):q.moveTo(z,gr(z)+hi));for(let i=N;i>=0;i--)q.lineTo(zs[i],gr(zs[i])+lo);q.closePath();return along(q,th,xc,mat)};
    // the body: one block of masonry from bank to bank with three round arches cut through it
    {const q=new THREE.Shape();q.moveTo(-l/2,-3);zs.forEach(z=>q.lineTo(z,gr(z)-.12));q.lineTo(l/2,-3);q.closePath();
      for(const[zc,rw]of l<30?[[0,6.6]]:[[0,5.6],[-12.2,4.6],[12.2,4.6]]){const top=gr(zc)-.95,h=new THREE.Path(),sp=-.9;h.moveTo(zc-rw,-2.9);h.lineTo(zc+rw,-2.9);h.lineTo(zc+rw,sp);for(let k=1;k<=16;k++){const a=k/16*Math.PI;h.lineTo(zc+Math.cos(a)*rw,sp+Math.sin(a)*(top-sp))}h.lineTo(zc-rw,-2.9);q.holes.push(h);
        // a ring of paler wedge stones round each arch, on both faces
        for(const sx of[-1,1]){const n=13,rg=new THREE.Group();for(let k=0;k<n;k++){const a=(k+.5)/n*Math.PI,X=Math.cos(a)*(rw+.24),Yy=sp+Math.sin(a)*(top-sp+.24),b0=new THREE.Mesh(new THREE.BoxGeometry(.16,.62,Math.PI*(rw+top-sp)/2/n*.93),DBM.cap);b0.position.set(sx*(W/2+.03),Yy,zc+X);b0.rotation.x=-Math.atan2(Math.cos(a)*(top-sp),-Math.sin(a)*rw)+Math.PI;rg.add(b0)}const m=mergeModel(rg);D(m);m.traverse(o=>{o.castShadow=false;o.receiveShadow=true})}}
      along(q,W,0,DBM.face)}
    // the paving
    {const P3=[],UV=[],ix=[];zs.forEach((z,i)=>{for(const x of[-BRW-.1,BRW+.1]){P3.push(x,gr(z)+.02,z);UV.push(x<0?0:2,(z+l/2)/4.6)}if(i<N){const k=i*2;ix.push(k,k+2,k+1,k+1,k+2,k+3)}});const e=new THREE.BufferGeometry();e.setAttribute('position',new THREE.Float32BufferAttribute(P3,3));e.setAttribute('uv',new THREE.Float32BufferAttribute(UV,2));e.setIndex(ix);e.computeVertexNormals();D(new THREE.Mesh(e,DBM.pave)).castShadow=false}
    for(const sx of[-1,1]){band(-.2,.62,.42,sx*(BRW+.26),DBM.face);band(.62,.76,.62,sx*(BRW+.26),DBM.cap)}
    // a square stone post at each corner, a short paved ramp down to the road, and the piers' footings, which stay when the rest is blown
    for(const e of[-1,1]){const z=e*l/2,y=gr(z);for(const sx of[-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(.95,3.4,.95),side);p.position.set(sx*(BRW+.26),y-.55,z-e*.4);p.castShadow=p.receiveShadow=true;g.add(p);const c=new THREE.Mesh(new THREE.ConeGeometry(.78,.42,4).rotateY(Math.PI/4),DBM.cap);c.position.set(sx*(BRW+.26),y+1.36,z-e*.4);c.castShadow=true;g.add(c)}
      const zr=z+e*4.5,yr=Math.min(y,Math.min(...[-BRW*.7,0,BRW*.7].map(w=>heightAt(cx+ux*zr+uz*w,cz+uz*zr-ux*w)))-.05),ln=Math.hypot(4.5,y-yr),rp=new THREE.Mesh(new THREE.BoxGeometry(BRW*2+.2,1.6,ln+.3),[side,side,DBM.pave2,side,side,side]);rp.position.set(0,(y+yr)/2-.79,z+e*2.2);rp.rotation.x=e*Math.atan2(y-yr,4.5);rp.receiveShadow=true;g.add(rp)}
    for(const z of l<30?[-7.8,7.8]:[-6.6,6.6]){const p=new THREE.Mesh(new THREE.BoxGeometry(W+.5,3.2,1.7),side);p.position.set(0,-1.9,z);p.receiveShadow=true;g.add(p);for(const sx of[-1,1]){const c=new THREE.Mesh(new THREE.CylinderGeometry(.95,1.1,3.1,14),side);c.position.set(sx*(W/2+.25),-1.75,z);g.add(c)}}
    scene.add(g);b.g=g}
}
// a fallen stone bridge is never rebuilt in stone: the castle's workers knock together a timber bridge at the water's edge,
// standing it up on their own bank as it grows, then let it drop across to the far bank
function buildWoodBridge(b,seat){if(b.ruin){for(const o of b.ruin){scene.remove(o);o.traverse(q=>{if(q.geometry)q.geometry.dispose()})}b.ruin=null}const c=castlePos(seat),A=Math.hypot(b.a.x-c.x,b.a.z-c.z)<=Math.hypot(b.b.x-c.x,b.b.z-c.z),e=A?b.a:b.b,o=A?b.b:b.a,l=Math.hypot(o.x-e.x,o.z-e.z),W=BRW*2-.6;
  const g=new THREE.Group();g.rotation.order='YXZ';const ye=(A?b.ea:b.eb)??1.08,yo=(A?b.eb:b.ea)??1.08;g.position.set(e.x,ye-.02,e.z);g.rotation.y=Math.atan2(o.x-e.x,o.z-e.z);g.userData.tilt=-Math.atan2(yo-ye,l);g.rotation.x=g.userData.tilt;const n=10,cl=l/n;
  for(let i=0;i<n;i++){const sec=new THREE.Group();sec.position.z=cl*(i+.5);g.add(sec);add(sec,new THREE.BoxGeometry(W,.4,cl-.12),WOOD,0,-.2,0);for(const sx of[-1,1])add(sec,new THREE.BoxGeometry(.3,.85,cl-.1),WOOD,sx*W/2,.38,0);
    add(sec,new THREE.BoxGeometry(W+.5,.22,.32),WOOD,0,-.45,cl/2-.2);if(i%2)for(const sx of[-1,1])add(sec,new THREE.CylinderGeometry(.42,.5,4,8),WOOD,sx*(W/2-.6),-2.2,0)}
  for(const sx of[-1,1]){add(g,new THREE.BoxGeometry(.4,2.8,.4),teamM[seat],sx*(W/2+.1),1.3,.3);add(g,new THREE.BoxGeometry(.4,2.8,.4),WOOD,sx*(W/2+.1),1.3,l-.3)}
  g.userData.n=n;scene.add(g);b.g=g;b.wood=true;b.from=seat;b.e=e;b.o=o;return g}
// the timber bridge is built out over the water from our own bank, one bay at a time: each new bay swings down from the workers into place
function woodGrow(g,k){const n=g.userData.n||10,ch=g.children;g.userData.flat=true;g.rotation.x=g.userData.tilt||0;g.scale.z=1;for(let i=0;i<ch.length;i++){const c=ch[i];if(i<n){const f=clamp(k*n-i,0,1);c.visible=f>0;c.position.y=(1-f)*2.2;c.rotation.x=-(1-f)*.9}else c.visible=i<n+2||k>=1}}
// the 1v1 stone bridges go down like the plaza: any blast on them, and they can be rebuilt for gold
function breakDuelBridge(i,remote){
  const b=DBR[i];if(!b||b.down)return;const wd=!!b.wood;b.down=true;b.downAt=now();navLand=null;const g=b.g;b.g=null;b.wood=false;
  if(g){if(wd)collapseWood(g,b);else collapseStone(g,b)}
  const hp=b.hit||{x:(b.a.x+b.b.x)/2,z:(b.a.z+b.b.z)/2},mx0=hp.x,mz0=hp.z;b.hit=null;explode(mx0,mz0,3);quake=Math.max(quake,1.6*clamp(1-Math.hypot(mx0-view.x,mz0-view.z)/(view.d*1.4),0,1));
  for(let k=0;k<=8;k++){const x=lerp(b.a.x,b.b.x,k/8),z=lerp(b.a.z,b.b.z,k/8);burst(x,1.5,z,7,wd?['#6d4b2c','#4b3320','#a08560']:['#8f8a7c','#6e6a60','#b0ab9c'],9,1.4,.35);puff(x,2,z,3.4,3.6,.72,1.6,1.4);if(k%2)splash(x,z,2.4)
    setTimeout(()=>{splash(x+(Math.random()-.5)*4,z+(Math.random()-.5)*4,3.4);ripple(x,z,8);if(k%3===0)burst(x,.6,z,6,['#d8eef5','#ffffff','#9fc6d6'],8,1.2,.3)},420+k*90+Math.random()*250)}     // the spans crash down one after another and throw up the sea
  fxAt(ME,mx0,mz0,'bomba');tip(TL('Köprü yıkıldı! Köprü düğmesiyle işçilerin tahta köprü kurabilir.','A bridge fell! Use the Bridge button and your workers build a timber one.'));
  for(const D of P)if(local(D))for(const u of D.units){
    if(!fighter(u.type)||u.ret||UNITS[u.type].yol!=='kara')continue;
    if(segD(u.x,u.z,b)<BRW+.6){u.sink=Math.random()*-.25;continue}     // they drop off the broken deck into the sea and go under
    {let hit=false;for(let q=u.s;q<=u.path.len&&!hit;q+=2){const p=pointOn(u.path,q);if(segD(p.x,p.z,b)<BRW+1.5)hit=true}if(!hit)continue}
    const e=u.path.pts[u.path.pts.length-1],n=nav({x:u.x,z:u.z},e)||nav({x:u.x,z:u.z},castlePos(seatAt(u.x,u.z)));
    if(n){u.path=polyPath(n);u.s=0;u.end=u.path.len-(u.cmd?0:7+u.id%5);u.off=false;u.reS=false}else{u.path=polyPath([{x:u.x,z:u.z},{x:u.x+.01,z:u.z}]);u.s=0;u.end=0;u.cmd=true;u.hold=true;u.brk={x:e.x,z:e.z}}}
  if(!remote)say('dkopru',b.hit?{i,x:Math.round(b.hit.x),z:Math.round(b.hit.z)}:{i});
}
function fixDuelBridge(i,remote,seat){
  const b=DBR[i];if(!b||!b.down||b.lowering)return;if(!b.g||!b.wood){if(b.g)scene.remove(b.g);buildWoodBridge(b,seat??ME.seat);b.g.rotation.x=-1.42}if(b.g.userData.flat)woodGrow(b.g,1);else b.g.scale.z=1;b.lowering=true;
  FALL.push({kind:'lower',o:b.g,t:0,b});tip(TL('Tahta köprü karşı kıyıya indiriliyor…','The timber bridge is being lowered across…'));if(!remote)say('dkopruonar',{i,s:seat??ME.seat});
}
const duelBridgeAt=p=>{let bi=-1,bd=10;DBR.forEach((b,i)=>{const d=segD(p.x,p.z,b);if(d<bd){bd=d;bi=i}});return bi};
function brickTex(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#7a7266';g.fillRect(0,0,256,256);     // warm, light sandstone blocks
  for(let y=0;y<8;y++)for(let x=-1;x<6;x++){const v=175+Math.random()*45|0;g.fillStyle=`rgb(${v},${v-10},${v-28})`;g.fillRect(x*51+(y%2)*25+2,y*32+2,47,28)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,1.5);t.anisotropy=8;return t}
const brick=brickTex();
const STONE=new THREE.MeshStandardMaterial({map:brick,bumpMap:brick,bumpScale:.4,roughness:.9}),DARK=new THREE.MeshStandardMaterial({color:'#5b5d60',roughness:.8}),WOOD=new THREE.MeshStandardMaterial({color:'#6d4b2c',roughness:.8}),STEEL=new THREE.MeshStandardMaterial({color:'#3e4750',roughness:.4,metalness:.6});
function plankTex(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#7a5432';g.fillRect(0,0,128,128);
  for(let x=0;x<128;x+=16){g.fillStyle=`rgb(${100+Math.random()*30|0},${68+Math.random()*20|0},${40+Math.random()*12|0})`;g.fillRect(x+1,0,14,128);g.fillStyle='rgba(40,25,12,.5)';g.fillRect(x,0,1.5,128)}
  for(let i=0;i<260;i++){g.fillStyle=`rgba(50,32,16,${Math.random()*.35})`;g.fillRect(Math.random()*128,Math.random()*128,1,6+Math.random()*20)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t}
const plk=plankTex(),PLANK=new THREE.MeshStandardMaterial({map:plk,bumpMap:plk,bumpScale:.3,roughness:.85}),SKINM=new THREE.MeshStandardMaterial({color:'#e8c9a0',roughness:.7}),IRONM=new THREE.MeshStandardMaterial({color:'#6b747d',roughness:.45,metalness:.5});
const teamM=TEAM.map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.55}));
function mergeModel(g){
  g.updateMatrixWorld(true);const by=new Map();
  g.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;let a=by.get(o.material);if(!a)by.set(o.material,a=[]);const q=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());q.applyMatrix4(o.matrixWorld);a.push(q)});
  const out=new THREE.Group();
  for(const[mat,list]of by){let n=0;for(const q of list)n+=q.attributes.position.count;const P3=new Float32Array(n*3),N3=new Float32Array(n*3),U2=new Float32Array(n*2);let o=0;
    for(const q of list){P3.set(q.attributes.position.array,o*3);N3.set(q.attributes.normal.array,o*3);if(q.attributes.uv)U2.set(q.attributes.uv.array,o*2);o+=q.attributes.position.count;q.dispose()}
    const mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.BufferAttribute(P3,3));mg.setAttribute('normal',new THREE.BufferAttribute(N3,3));mg.setAttribute('uv',new THREE.BufferAttribute(U2,2));mg.computeBoundingSphere();
    const m=new THREE.Mesh(mg,mat);m.castShadow=m.receiveShadow=true;out.add(m)}
  return out;
}
// towers are instanced too: one template per type and level, so a full base costs a handful of draw calls
const TEAM_W=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.55}),GOLD=new THREE.MeshStandardMaterial({color:'#ffd24a',metalness:.7,roughness:.3}),TPL=new Map(),TCAP=200;
function bakeIms(g){
  g.updateMatrixWorld(true);const by=new Map(),ims=[];
  g.traverse(o=>{if(!o.isMesh)return;let a=by.get(o.material);if(!a)by.set(o.material,a=[]);const q=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());q.applyMatrix4(o.matrixWorld);a.push(q)});
  for(const[mat,list]of by){let n=0;for(const q of list)n+=q.attributes.position.count;const P3=new Float32Array(n*3),N3=new Float32Array(n*3),U2=new Float32Array(n*2);let o=0;
    for(const q of list){P3.set(q.attributes.position.array,o*3);N3.set(q.attributes.normal.array,o*3);if(q.attributes.uv)U2.set(q.attributes.uv.array,o*2);o+=q.attributes.position.count;q.dispose()}
    const mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.BufferAttribute(P3,3));mg.setAttribute('normal',new THREE.BufferAttribute(N3,3));mg.setAttribute('uv',new THREE.BufferAttribute(U2,2));mg.computeBoundingBox();mg.computeBoundingSphere();
    const m=new THREE.InstancedMesh(mg,mat,TCAP);m.castShadow=m.receiveShadow=true;m.count=0;m.visible=false;m.frustumCulled=false;if(mat===TEAM_W)m.setColorAt(0,tc[0]);scene.add(m);ims.push(m)}
  g.traverse(o=>{if(o.geometry)o.geometry.dispose()});return ims}
// every tower but the wall has a head (archer, gun, launcher) that swings round to face what it shoots at
const SANDM=new THREE.MeshStandardMaterial({color:'#9a8a62',roughness:.95}),BAGM=new THREE.MeshStandardMaterial({color:'#8a7b58',roughness:1}),CRATEM=new THREE.MeshStandardMaterial({color:'#5d6b3a',roughness:.85}),CRATEL=new THREE.MeshStandardMaterial({color:'#3f4a28',roughness:.8}),CONM=new THREE.MeshStandardMaterial({color:'#a8a49a',roughness:.95}),LAMPM=new THREE.MeshStandardMaterial({color:'#ffe9a8',emissive:'#ffcf60',emissiveIntensity:.6});
const HEAD={ok:{rate:7,mz:1.2},top:{rate:2.6,mz:4.4},hava:{rate:5,mz:2.2},roket:{rate:2.4,mz:1.4}};
// modelled tower bodies (KayKit medieval pack, CC0): a crenellated stone tower whose banners take the owner's colour; the old turning heads stand on top
let KKT=null,KKM=null;
function kkMat(){const t=new THREE.TextureLoader().load('model/hexagons_medieval.png?v='+VER);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;const m=new THREE.MeshStandardMaterial({map:t,roughness:.8});
  m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aTeam;varying float vTeam;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTeam=aTeam;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vTeam;').replace('#include <color_fragment>','#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.4,.2)))*vColor.rgb*2.4,vTeam);\n#endif')};
  // a tower going up is drawn only to the height built so far (aCut, per tower): it rises course by course inside its scaffolding
  const ob=m.onBeforeCompile;m.onBeforeCompile=sh=>{ob(sh);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aCut;varying float vCut;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCut=position.y-aCut;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vCut;').replace('void main() {','void main() {\nif(vCut>0.)discard;')};
  m.customProgramCacheKey=()=>'kkteam2';return m}
async function loadKK(){try{const g=await loadGeo('k_tower');const r=await fetch('model/k_tower.bin?v='+VER),buf=await r.arrayBuffer(),dv=new DataView(buf),jl=dv.getUint32(0,true),pad=a=>a+((4-a%4)%4),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,jl)));
    const o=4+pad(jl)+pad(h.ni*(h.big?4:2))+h.nv*8;g.setAttribute('aTeam',new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf,o,h.nv)),1));g.computeBoundingBox();KKT=g;KKM=kkMat();
    for(const[key,T]of TPL){const[type,lvl]=[key.replace(/\d+$/,''),+key.match(/\d+$/)[0]];if(type==='duvar'||!HEAD[type])continue;for(const m of[...T.ims,...T.hims]){scene.remove(m);m.geometry.dispose();m.dispose&&m.dispose()}const N=mkTpl(type,lvl);T.top=N.top;T.ims=N.ims;T.hims=N.hims;T.dirty=T.mem=true;T.hdirty=true}for(const D of P)for(const t of D.towers){const T=TPL.get(t.type+t.lvl);if(T&&T.top!=null)t.top=T.top}}catch(e){console.warn('kk',e)}}
// what an upgrade looks like: iron bands and the side's banners at the second level; a gilded crown, a dressed stone plinth and lamps at the third.
// The marksman's post gets sandbags, then steel shields, then a searchlight and an aerial; the flak and rocket sites a radar
function towerDeco(type,lvl,col,bb,sy){const g=new THREE.Group(),Ht=bb.max.y*sy,R=Math.max(bb.max.x,-bb.min.x,bb.max.z,-bb.min.z)*.8;let any=false;const A=(...a)=>{any=true;return add(g,...a)};
  if(type==='ok'){for(let j=0;j<2;j++)for(let i=0;i<14;i++){const a=(i+j*.5)/14*6.283;A(new THREE.BoxGeometry(.52,.2,.3).rotateY(-a+Math.PI/2),BAGM,Math.cos(a)*R*.95,Ht+.12+j*.2,Math.sin(a)*R*.95)}     // a parapet of flat sandbags round the top
    // nothing stands round its foot: everything it has is on the tower itself
    for(const sx of[-.3,.3])A(new THREE.BoxGeometry(.07,Ht+.4,.07),WOOD,sx,Ht/2,R*1.08);for(let k=1;k<Ht/.45;k++)A(new THREE.BoxGeometry(.6,.05,.06),WOOD,0,k*.45,R*1.08);     // the ladder
    A(new THREE.BoxGeometry(.5,.28,.3),new THREE.MeshStandardMaterial({color:'#4a5a2e',roughness:.8}),R*.45,Ht+.2,-R*.35);
    if(lvl>=2)for(let i=0;i<4;i++){const a=i/4*6.283+.4,p=A(new THREE.BoxGeometry(.9,.75,.1),STEEL,Math.cos(a)*R*1.02,Ht+.55,Math.sin(a)*R*1.02);p.rotation.y=-a+Math.PI/2}
    if(lvl>=3){A(new THREE.CylinderGeometry(.05,.05,1.6,6),DARK,-R*.7,Ht+.9,R*.5);const l=A(new THREE.CylinderGeometry(.28,.2,.4,12).rotateZ(1.3),IRONM,-R*.7,Ht+1.75,R*.5);A(new THREE.CylinderGeometry(.25,.25,.04,12).rotateZ(1.3),LAMPM,-R*.48,Ht+1.8,R*.5);A(new THREE.CylinderGeometry(.02,.02,2.2,4),DARK,R*.6,Ht+1.2,-R*.6)}}
  if(lvl>=2){for(const f of[.3,.6])A(new THREE.TorusGeometry(R*1.12,.09,5,22).rotateX(Math.PI/2),IRONM,0,Ht*f,0);
  }
  if(lvl>=3){A(new THREE.CylinderGeometry(R*1.32,R*1.45,.55,20),STONE,0,.27,0);A(new THREE.TorusGeometry(R*1.12,.11,6,24).rotateX(Math.PI/2),GOLD,0,Ht*.9,0);
    for(let i=0;i<4;i++){const a=i/4*6.283;A(new THREE.CylinderGeometry(.06,.06,.8,6),DARK,Math.cos(a)*R*1.5,.95,Math.sin(a)*R*1.5);A(new THREE.SphereGeometry(.16,8,6),LAMPM,Math.cos(a)*R*1.5,1.4,Math.sin(a)*R*1.5)}}
  if((type==='hava'||type==='roket')&&lvl>=3){A(new THREE.CylinderGeometry(.06,.06,1.8,6),DARK,R*.9,Ht+.9,-R*.9);A(new THREE.CylinderGeometry(.6,.6,.06,14).rotateX(1.15),IRONM,R*.9,Ht+1.9,-R*.9)}
  return any?g:null}
function mkTpl(type,lvl){const t={type,lvl,owner:-1};const g=new THREE.Group(),hg=new THREE.Group();buildTower(g,t,TEAM_W,HEAD[type]?hg:null);
  if(KKT&&HEAD[type]){g.traverse(o=>{if(o.geometry)o.geometry.dispose()});const sy=(type==='hava'||type==='roket'?.5:1)*(.82+lvl*.18),base=new THREE.Group(),m=new THREE.Mesh(KKT,KKM);m.scale.set(1,sy,1);base.add(m);
    hg.updateMatrixWorld(true);{const b0=new THREE.Box3().setFromObject(hg),w=Math.max(b0.max.x-b0.min.x,b0.max.z-b0.min.z),f=Math.min(1,3.6/w);hg.scale.setScalar(f);hg.updateMatrixWorld(true);t.top*=1}     // the head fits on the tower top
    const bb=new THREE.Box3().setFromObject(hg),dy=KKT.boundingBox.max.y*sy-(type==='ok'?bb.min.y+.1:bb.min.y)-(type==='ok'?.35:.15);hg.position.y+=dy;t.top+=dy;
    const kg=KKT.clone();{const tm=kg.attributes.aTeam,ps=kg.attributes.position;for(let i=0;i<tm.count;i++)if(tm.getX(i)>.5)ps.setXYZ(i,0,.01,0);ps.needsUpdate=true}     // the stiff painted banners go: the towers carry no flags     // the marksman tower carries no hanging banners: sandbag barricades stand at its foot instead
    kg.setAttribute('aCut',new THREE.InstancedBufferAttribute(new Float32Array(TCAP).fill(1e4),1));const ims=[new THREE.InstancedMesh(kg,KKM,TCAP)];ims[0].frustumCulled=false;ims[0].castShadow=ims[0].receiveShadow=true;ims[0].count=0;ims[0].visible=false;ims[0].setColorAt(0,tc[0]);ims[0].userData.sy=sy;scene.add(ims[0]);
    {const dg=towerDeco(type,lvl,TEAM_W,KKT.boundingBox,sy);if(dg)ims.push(...bakeIms(dg))}
    const hims=bakeIms(hg);if(type==='ok'){for(const m of hims){scene.remove(m);m.geometry.dispose()}return{top:t.top,ims,hims:[]}}return{top:t.top,ims,hims}}
  const hims=HEAD[type]?bakeIms(hg):[];if(type==='ok'){for(const m of hims){scene.remove(m);m.geometry.dispose()}return{top:t.top,ims:bakeIms(g),hims:[]}}
  return{top:t.top,ims:bakeIms(g),hims}}
function towerTpl(type,lvl){
  const key=type+lvl;let T=TPL.get(key);if(T)return T;
  T={...mkTpl(type,lvl),list:[],dirty:true};TPL.set(key,T);return T;
}
function drawTowers(){
  for(const T of TPL.values()){
    let shaking=false;for(const h of T.list)if(h.shake>0){shaking=true;break}
    if(!T.dirty&&!shaking&&!T.hdirty)continue;
    let k=0,kh=0,anim=false;for(const h of T.list){if(!h.visible||k>=TCAP)continue;
      if(h.shake>0){const a=h.shake*.55;vp.set(h.x+Math.sin(now()*.07)*a,h.y,h.z+Math.cos(now()*.09)*a);qt.setFromAxisAngle(ZF,Math.sin(now()*.05)*a*.12)}else{vp.set(h.x,h.y,h.z);qt.identity()}
      const sy=h.sy||1,done=sy>=.999;if(done&&!h.built){h.built=true;h.upT=h.seen0?now():-1e9}if(!done)h.built=false;h.seen0=true;
      if(T.dirty||shaking){for(const m of T.ims){const cut=m.geometry.attributes.aCut;if(cut){cut.array[k]=done?1e4:Math.max(.05,(sy-.12)/.88)*KKT.boundingBox.max.y;vs.set(1,m.userData.sy||1,1)}else vs.set(1,sy*(m.userData.sy||1),1);mo.compose(vp,qt,vs);m.setMatrixAt(k,mo);if(m.instanceColor)m.setColorAt(k,tc[h.owner])}vs.set(1,1,1)}
      if(T.hims.length&&done){const e=clamp((now()-(h.upT||-1e9))/600,0,1);if(e<1)anim=true;qr.setFromAxisAngle(UP,(h.yaw||0)+(1-e)*1.2);qt.multiply(qr);vp.y-=(1-e*e)*1.6;if(h.kick>0){const r=h.kick*.5;vp.x-=Math.cos(h.yaw||0)*r;vp.z+=Math.sin(h.yaw||0)*r}vs.set(1,.4+.6*e,1);mx.compose(vp,qt,vs);vs.set(1,1,1);for(const m of T.hims){m.setMatrixAt(kh,mx);if(m.instanceColor)m.setColorAt(kh,tc[h.owner])}kh++}
      k++}
    vs.set(1,1,1);
    for(const m of T.ims){m.count=k;m.visible=k>0;if(T.dirty||shaking){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;const cut=m.geometry.attributes.aCut;if(cut)cut.needsUpdate=true;if(T.mem&&k)m.computeBoundingSphere()}}
    for(const m of T.hims){m.count=kh;m.visible=kh>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;if(T.mem&&kh)m.computeBoundingSphere()}
    T.dirty=false;T.mem=false;T.hdirty=anim}
  drawScaffolds();
}
// scaffolding round a tower going up: poles, rails and braces one storey at a time, a plank deck where the masons work, stone and timber piled at the foot
const SCAF=[];let scafSig='';
function scafTpl(n){if(SCAF[n])return SCAF[n];const g=new THREE.Group(),S=2.75,H=n*1.5;
  for(const[x,z]of[[-S,-S],[S,-S],[-S,S],[S,S]])add(g,new THREE.CylinderGeometry(.09,.11,H+.9,6),WOOD,x,(H+.9)/2,z);
  for(let i=1;i<=n;i++){const y=i*1.5;for(let s=0;s<4;s++){const a=s*Math.PI/2,gs=new THREE.Group();gs.rotation.y=a;g.add(gs);add(gs,new THREE.BoxGeometry(S*2+.2,.09,.09),WOOD,0,y,S);
      if((i+s)%2){const br=add(gs,new THREE.BoxGeometry(Math.hypot(S*2,1.5),.07,.07),WOOD,0,y-.75,S);br.rotation.z=Math.atan2(1.5,S*2)*(s%2?1:-1)}}}
  add(g,new THREE.BoxGeometry(1.1,.5,.8),STONE,S+1,.25,-1.2);add(g,new THREE.BoxGeometry(.8,.4,.7),STONE,S+1.2,.62,-1.1);for(let i=0;i<3;i++)add(g,new THREE.CylinderGeometry(.13,.13,2.4,6).rotateZ(Math.PI/2),WOOD,-S-.9,.14+i*.24,1+i*.06);
  return SCAF[n]={ims:bakeIms(g)}}
let DECK=null;
function drawScaffolds(){const L0=[];for(const D of P)for(const t of D.towers){const h=t.mesh;if(!h||!h.visible||t.type==='duvar'||t.del)continue;const sy=h.sy||1;if(sy>=.999)continue;
    const H=(t.top||6)*1.05,cur=Math.max(.3,(sy-.12)/.88*H);L0.push([h,clamp(Math.ceil((cur+.4)/1.5),1,7),cur])}
  const sig=L0.map(([h,n,c])=>h.x.toFixed(1)+','+h.z.toFixed(1)+','+n+','+c.toFixed(1)).join('|');if(sig===scafSig)return;scafSig=sig;
  if(!DECK){const g=new THREE.Group();for(let i=-2;i<=2;i++)add(g,new THREE.BoxGeometry(1,.12,5.4),PLANK,i*1.08,0,0);add(g,new THREE.BoxGeometry(5.6,.14,.2),WOOD,0,-.1,0);DECK={ims:bakeIms(g)}}
  const cnt=new Map();let dk=0;
  for(const[h,n,cur]of L0){const S=scafTpl(n),i=cnt.get(n)||0;if(i>=TCAP)continue;cnt.set(n,i+1);vp.set(h.x,h.y,h.z);qt.setFromAxisAngle(UP,h.yaw||0);mx.compose(vp,qt,vs.set(1,1,1));for(const m of S.ims)m.setMatrixAt(i,mx);
    vp.y=h.y+cur+.08;mx.compose(vp,qt,vs);for(const m of DECK.ims)m.setMatrixAt(dk,mx);dk++}
  for(let n=1;n<SCAF.length;n++){const S=SCAF[n];if(!S)continue;const c=cnt.get(n)||0;for(const m of S.ims){m.count=c;m.visible=c>0;m.instanceMatrix.needsUpdate=true;if(c)m.computeBoundingSphere()}}
  for(const m of DECK.ims){m.count=dk;m.visible=dk>0;m.instanceMatrix.needsUpdate=true;if(dk)m.computeBoundingSphere()}}
const dropModel=h=>{if(!h)return;if(h.tpl){const T=h.tpl,i=T.list.indexOf(h);if(i>=0)T.list.splice(i,1);T.dirty=T.mem=true;return}scene.remove(h);h.traverse(o=>{if(o.geometry)o.geometry.dispose()})};
const add=(g,geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m};
// the castle: a walled square with a gate on every side, corner towers, and the tall keep in the middle with its archers
const PLASTER=new THREE.MeshStandardMaterial({color:'#e8dcc0',roughness:.9}),ROOFM=new THREE.MeshStandardMaterial({color:'#a8452c',roughness:.75}),WINM=new THREE.MeshStandardMaterial({color:'#3a2a10',emissive:'#ffb347',emissiveIntensity:.55,roughness:.6}),WATM=new THREE.MeshStandardMaterial({color:'#3d8fb0',roughness:.1,metalness:.2});
const K_IN=4.8;     // half-width of the keep
const CH=7.2,CWALL=.75,KH=12.5,GATEM=new THREE.MeshStandardMaterial({color:'#2a1d12',roughness:.9}),BOWM=new THREE.MeshStandardMaterial({color:'#6b4426',roughness:.8});     // half the width of the castle wall
function castleAng(s){const c=castlePos(s),r=ROAD[s];if(r)for(const p of r)if(Math.hypot(p.x-c.x,p.z-c.z)>14)return Math.atan2(p.z-c.z,p.x-c.x);return 0}
const CANG=[0,1,2,3].map(castleAng);
function gates(s){const c=castlePos(s),a=CANG[s];return[0,1,2,3].map(i=>{const b=a+i*Math.PI/2;return{x:c.x+Math.cos(b)*(CH+2),z:c.z+Math.sin(b)*(CH+2)}})}
const gateApproach=(s,p)=>{const g=gateNear(s,p.x,p.z),c=castlePos(s),k=(CH+3.6)/(CH+2),o=((Math.random()-.5)*2.4);const dx=g.x-c.x,dz=g.z-c.z,l=Math.hypot(dx,dz)||1;return{x:c.x+dx*k-dz/l*o,z:c.z+dz*k+dx/l*o}};
const gateNear=(s,x,z)=>{let b=null,bd=1e9;for(const q of gates(s)){const d=Math.hypot(q.x-x,q.z-z);if(d<bd){bd=d;b=q}}return b};
function buildCastle(s){
  const g=new THREE.Group(),c=castlePos(s),t=teamM[s],h0=heightAt(c.x,c.z),a=CANG[s];g.rotation.y=-a;
  const gy=(lx,lz)=>{const X=c.x+lx*Math.cos(a)-lz*Math.sin(a),Z=c.z+lx*Math.sin(a)+lz*Math.cos(a);return Math.max(heightAt(X,Z),h0-1.2)-h0};
  const H=CH,WH=4.2,TH=1.3,gap=1.9;
  // the castle is cut into parts that are damaged one by one: 0-3 corner towers, 4-7 walls with their gates, 8 the keep, 9 the floor; 10-18 the rubble each part leaves
  const SG=[...Array(19)].map((_,i)=>{const q=new THREE.Group();q.userData.seg=i;g.add(q);return q}),PEN=[];
  add(SG[9],new THREE.BoxGeometry(H*2,.5,H*2),STONE,0,.05,0);for(const[x,z,w,d]of[[0,0,1.2,H*2-.4],[0,0,H*2-.4,1.2]])add(SG[9],new THREE.BoxGeometry(w,.12,d),PLANK,x,.34,z);     // a paved yard crossed by plank walks between the gates
  // curtain walls, each split by a gate in its middle
  for(let k=0;k<4;k++){const sg=new THREE.Group();sg.rotation.y=k*Math.PI/2;SG[4+k].add(sg);
    for(const sd of[-1,1]){const l=H-gap-1.2,mx=sd*(gap+1.2+l/2);const y=gy(H,mx);
      add(sg,new THREE.BoxGeometry(TH,WH,l),STONE,H,y+WH/2,mx);add(sg,new THREE.CylinderGeometry(.72,1.05,1,4,1).rotateY(Math.PI/4).scale(1,1,l/1.2),STONE,H,y+.45,mx);add(sg,new THREE.BoxGeometry(TH+.5,.3,l),DARK,H,y+WH+.15,mx);
      for(let m=-l/2+.45;m<l/2;m+=1.1)add(sg,new THREE.BoxGeometry(TH+.3,.7,.55),STONE,H+.15,y+WH+.65,mx+m);
      add(sg,new THREE.CylinderGeometry(.95,1.1,WH+2.6,16),STONE,H,y+(WH+2.6)/2,sd*(gap+.6));add(sg,new THREE.CylinderGeometry(1.12,1.4,1.1,16),STONE,H,y+.5,sd*(gap+.6));add(sg,new THREE.CylinderGeometry(1.08,1.08,.22,16),DARK,H,y+WH+2.5,sd*(gap+.6));     // gatehouse towers
      for(let i=0;i<6;i++){const b=i/6*6.283;add(sg,new THREE.BoxGeometry(.4,.5,.4),STONE,H+Math.cos(b)*.9,y+WH+2.85,sd*(gap+.6)+Math.sin(b)*.9)}}
    const y=gy(H,0);
    add(sg,new THREE.BoxGeometry(TH+.6,1.4,gap*2+.2),STONE,H,y+WH+.4,0);     // the arch over the gate
    add(sg,new THREE.BoxGeometry(.06,1.1,.8),t,H+.95,y+WH-.2,0)}
  // corner towers
  const CT=[];
  [[H,H],[-H,H],[H,-H],[-H,-H]].forEach(([x,z],ci)=>{const g=SG[ci];const y=gy(x,z);add(g,new THREE.CylinderGeometry(1.55,1.8,WH+3.6,18),STONE,x,y+(WH+3.6)/2,z);add(g,new THREE.CylinderGeometry(1.85,2.3,1.4,18),STONE,x,y+.6,z);
    add(g,new THREE.CylinderGeometry(1.85,1.55,.5,18),STONE,x,y+WH+3.55,z);add(g,new THREE.CylinderGeometry(1.62,1.62,.12,18),DARK,x,y+WH+3.62,z);
    for(let i=0;i<10;i++){const b=i/10*6.283;add(g,new THREE.BoxGeometry(.5,.62,.42),STONE,x+Math.cos(b)*1.66,y+WH+4.1,z+Math.sin(b)*1.66).rotation.y=-b}
    {const ox=x+Math.sign(x)*1.15,oz=z+Math.sign(z)*1.15;add(g,new THREE.CylinderGeometry(.06,.07,3,6),WOOD,ox,y+WH+5.4,oz);PEN.push([g,ox,y+WH+6.6,oz]);add(g,new THREE.SphereGeometry(.11,8,6),GOLD,ox,y+WH+6.95,oz)}     // a pennant on every corner tower
    CT.push([x,y+WH+3.68,z])});
  // the keep: a plain, broad square donjon with a crenellated parapet round an open roof, where the launcher is built
  const K=K_IN;
  add(SG[8],new THREE.BoxGeometry(K*2+.6,1.2,K*2+.6),STONE,0,.6,0);add(SG[8],new THREE.BoxGeometry(K*2,KH,K*2),STONE,0,KH/2,0);
  add(SG[8],new THREE.BoxGeometry(K*2+.9,.4,K*2+.9),DARK,0,KH+.1,0);
  for(let k=0;k<4;k++){const sg=new THREE.Group();sg.rotation.y=k*Math.PI/2;SG[8].add(sg);
    for(let m=-K+.2;m<=K-.2;m+=1.15)add(sg,new THREE.BoxGeometry(.5,.9,.62),STONE,K+.18,KH+.75,m);
  }
  add(SG[8],new THREE.BoxGeometry(1.6,2.6,.3),GATEM,K+.1,1.3,0).rotation.y=Math.PI/2;add(SG[8],new THREE.BoxGeometry(2.2,.4,.6),STONE,K+.2,2.75,0).rotation.y=Math.PI/2;
  // a tall watch turret on one corner of the roof, flying the team flag
  // the stair-head on the roof: a squat stone hut with a low door the workers come out of to tend the launcher
  add(SG[8],new THREE.BoxGeometry(2.6,3.1,2.4),STONE,-K+1.5,KH+1.75,-K+1.4);add(SG[8],new THREE.BoxGeometry(2.85,.22,2.65),DARK,-K+1.5,KH+3.4,-K+1.4);     // tall enough for a man to walk out upright
  add(SG[8],new THREE.BoxGeometry(1.55,2.55,.08),DARK,-K+1.5,KH+1.48,-K+2.58);add(SG[8],new THREE.BoxGeometry(.1,2.55,.2),WOOD,-K+.68,KH+1.48,-K+2.64);add(SG[8],new THREE.BoxGeometry(.1,2.55,.2),WOOD,-K+2.32,KH+1.48,-K+2.64);add(SG[8],new THREE.BoxGeometry(1.95,.2,.18),STONE,-K+1.5,KH+2.85,-K+2.66);     // a wide open doorway: the workers walk straight out of it
  add(SG[8],new THREE.CylinderGeometry(.06,.06,2.6,6),WOOD,-K+.4,KH+4.7,-K+.4);add(SG[8],new THREE.SphereGeometry(.1,8,6),GOLD,-K+.4,KH+6.05,-K+.4);PEN.push([SG[8],-K+.4,KH+5.6,-K+.4]);
  {let sd=91+s*7;const R=()=>(sd=(sd*16807)%2147483647)/2147483647,pile=(q,x,z,rad,n)=>{for(let k=0;k<n;k++){const a=R()*6.283,r=Math.sqrt(R())*rad,sz=.35+R()*.8,b=add(q,new THREE.BoxGeometry(sz*(1+R()),sz*(.6+R()*.5),sz*(1+R())),R()<.8?STONE:DARK,x+Math.cos(a)*r,sz*.3,z+Math.sin(a)*r);b.rotation.set(R()*.6,R()*3,R()*.6)}};
    [[H,H],[-H,H],[H,-H],[-H,-H]].forEach(([x,z],ci)=>pile(SG[10+ci],x*1.05,z*1.05,2.8,14));
    for(let k=0;k<4;k++){const q=new THREE.Group();q.rotation.y=k*Math.PI/2;SG[14+k].add(q);pile(q,H+.6,-3.5,2,8);pile(q,H+.6,3.5,2,8);pile(q,H+1,0,1.6,5)}
    pile(SG[18],0,0,5.2,26)}
  const mg=mergeCastle(g,s);mg.position.set(c.x,h0,c.z);scene.add(mg);
  // the corner pennants are real cloth that ripples in the wind, like the muster flags
  for(const C of CLOTH.filter(q=>q.s===s)){scene.remove(C.m);C.m.geometry.dispose()}CLOTH=CLOTH.filter(q=>q.s!==s);g.updateMatrixWorld(true);
  for(const[gr,lx,ly,lz]of PEN){let p=gr,sg=9;while(p){if(p.userData&&p.userData.seg!=null){sg=p.userData.seg;break}p=p.parent}const w=new THREE.Vector3(lx,ly,lz).applyMatrix4(gr.matrixWorld).add(mg.position);
    const cl=new THREE.PlaneGeometry(1.5,.9,8,3);cl.translate(.75,0,0);const m=new THREE.Mesh(cl,flagM(s));m.position.copy(w);m.rotation.y=Math.atan2(w.z-c.z,-(w.x-c.x))+Math.PI;m.castShadow=true;m.userData.ph=Math.random()*6;scene.add(m);CLOTH.push({m,s,seg:sg,x:w.x,z:w.z,L:1.5})}
  {g.updateMatrixWorld(true);const bb=new THREE.Box3();SEGC[s]=[...Array(9)].map((_,i)=>{bb.setFromObject(SG[i]);const ce=bb.getCenter(new THREE.Vector3());CSU[s].uTop.value[i]=bb.max.y;return{x:c.x+ce.x,z:c.z+ce.z,y:h0+bb.max.y}})}
  // the missile launcher on the keep roof: a turntable, a launcher box and two missiles ready on the rails. Built from the Defence menu
  // the missile silo let into the keep roof: a round concrete collar with hazard rings and two armoured doors. The missile waits inside;
  // when it is fired the doors swing open, it climbs out and goes, the doors shut, and a new one is slowly raised from below
  const ag=new THREE.Group(),CON=new THREE.MeshStandardMaterial({color:'#a19d93',roughness:.9}),HZ=new THREE.MeshStandardMaterial({color:'#e8b62a',roughness:.6});
  add(ag,new THREE.CylinderGeometry(1.95,2.15,.55,32),CON,0,.27,0);add(ag,new THREE.CylinderGeometry(1.45,1.45,.04,32),DARK,0,.56,0);add(ag,new THREE.TorusGeometry(1.72,.07,6,40).rotateX(Math.PI/2),HZ,0,.56,0);
  for(let k=0;k<8;k++){const q=k/8*Math.PI*2;add(ag,new THREE.BoxGeometry(.3,.08,.16).rotateY(-q),DARK,Math.cos(q)*1.72,.6,Math.sin(q)*1.72)}
  for(const sx of[-1,1]){add(ag,new THREE.BoxGeometry(.25,.5,.5),STEEL,sx*1.85,.75,-.6);add(ag,new THREE.BoxGeometry(.25,.5,.5),STEEL,sx*1.85,.75,.6);add(ag,new THREE.CylinderGeometry(.12,.12,1.6,10).rotateX(Math.PI/2),STEEL,sx*1.85,.95,0)}     // the hinges
  add(ag,new THREE.BoxGeometry(.5,.9,.5),DARK,-1.6,.45,1.6);add(ag,new THREE.SphereGeometry(.13,8,6),new THREE.MeshStandardMaterial({color:'#ff3a2a',emissive:'#ff2a1a',emissiveIntensity:.8}),-1.6,1,1.6);     // the warning beacon
  const am=mergeModel(ag);am.position.set(c.x+.5*Math.cos(a)-.5*Math.sin(a),h0+KH+.3,c.z+.5*Math.sin(a)+.5*Math.cos(a));am.rotation.y=-a;am.visible=false;scene.add(am);
  const doors=[-1,1].map(sx=>{const pv=new THREE.Group();pv.position.set(sx*1.85,.95,0);am.add(pv);const dg=new THREE.Group();add(dg,new THREE.BoxGeometry(1.8,.16,3.1),STEEL,-sx*.92,0,0);add(dg,new THREE.BoxGeometry(.9,.05,.2),HZ,-sx*.92,.1,0);for(const z of[-1,0,1])add(dg,new THREE.BoxGeometry(1.6,.06,.08),DARK,-sx*.92,.1,z);const d=mergeModel(dg);pv.add(d);return pv});
  const mgg=new THREE.Group(),MW=new THREE.MeshStandardMaterial({color:'#e9ecef',roughness:.35});add(mgg,new THREE.CylinderGeometry(.5,.5,4.4,32),MW,0,2.2,0);add(mgg,new THREE.LatheGeometry([...Array(13)].map((_,k)=>{const q=k/12;return new THREE.Vector2(.5*Math.sqrt(Math.max(0,1-q*q)),q*2)}),32),t,0,4.4,0);
  for(const y of[1.2,3.4])add(mgg,new THREE.CylinderGeometry(.515,.515,.2,32),DARK,0,y,0);for(let k=0;k<4;k++){const q=k*Math.PI/2+Math.PI/4,f=new THREE.BoxGeometry(.06,1.3,.95);f.translate(0,.65,.95);add(mgg,f.rotateY(q),STEEL,0,0,0)}
  const msl=mergeModel(mgg);msl.scale.setScalar(.82);msl.position.y=-4;am.add(msl);
  // the stair-head door: a real plank door on hinges that swings open whenever a worker comes out onto the roof or goes back in
  const rd=new THREE.Group(),rdl=new THREE.Mesh(new THREE.BoxGeometry(1.45,2.45,.09).translate(.72,0,0),new THREE.MeshStandardMaterial({color:'#6b4a2c',roughness:.85}));rd.add(rdl);
  for(const y of[-.8,.8]){const b=new THREE.Mesh(new THREE.BoxGeometry(1.3,.12,.04).translate(.72,y,.06),DARK);rd.add(b)}
  rd.position.set(c.x+(-K+.78)*Math.cos(a)-(-K+2.66)*Math.sin(a),h0+KH+1.47,c.z+(-K+.78)*Math.sin(a)+(-K+2.66)*Math.cos(a));rd.rotation.y=-a;rd.userData.a0=-a;rdl.castShadow=true;scene.add(rd);
  KARCH[s]={m:am,yaw:-a,want:-a,draw:0,doors,ms:msl,fireT:-1e9,rd,rdo:0};
  CARCH[s]=CT.map(([lx,ly,lz])=>{const X=c.x+lx*Math.cos(a)-lz*Math.sin(a),Z=c.z+lx*Math.sin(a)+lz*Math.cos(a),yw=Math.atan2(-(Z-c.z),X-c.x);return{x:X,z:Z,y:h0+ly,yaw:yw,want:yw,s}});ARCHD=true;
}
const KARCH=[],CARCH=[],SEGC=[],CSU=[];
// the portcullises: down when no one is about, they rise for your own people going in or out and drop again behind them; never for the enemy
let PORT=null,portAcc=0;const PORTO=[0,1,2,3].map(()=>[0,0,0,0]),PORTW=[0,1,2,3].map(()=>[0,0,0,0]);
function drawGates(dt){
  if(!PORT){PORT=new THREE.InstancedMesh(new THREE.BoxGeometry(.28,3.9,3.5),GATEM,16);PORT.castShadow=true;PORT.frustumCulled=false;scene.add(PORT)}
  portAcc+=dt;if(portAcc>.15){portAcc=0;
    for(let s=0;s<4;s++){const D=P[s];if(!D||!D.on||D.dead)continue;const G=gates(s),lo=local(D),src=lo?D.units:D.remote.values();PORTW[s].fill(0);
      for(const u of src){const f=lo?u.from:num(u.from,s);if(f!==s&&!allied(f,s))continue;if(u.type&&(naval(u.type)||flies(UNITS[u.type]||{})))continue;if(lo&&(u.done||u.hp<=0))continue;
        for(let k=0;k<4;k++)if(Math.abs(u.x-G[k].x)<6&&Math.abs(u.z-G[k].z)<6)PORTW[s][k]=1}}}
  let n=0;
  for(let s=0;s<4;s++){const D=P[s];if(!D||!D.on||D.dead||!SEGC[s])continue;const c=castlePos(s),G=gates(s),h0=heightAt(c.x,c.z),C=csOf(D);
    for(let k=0;k<4;k++){const o=PORTO[s][k]=clamp(PORTO[s][k]+(PORTW[s][k]?dt*2.2:-dt*1.6),0,1),b=Math.atan2(G[k].z-c.z,G[k].x-c.x),r=CH+.55;
      vp.set(c.x+Math.cos(b)*r,h0+1.95+o*3.1-Math.max(0,.2-o)*0,c.z+Math.sin(b)*r);qt.setFromAxisAngle(UP,-b);vs.set(1,1,1);mx.compose(vp,qt,vs);PORT.setMatrixAt(n++,mx)}}
  PORT.count=n;PORT.instanceMatrix.needsUpdate=true}
// the castle's materials learn to crumble: every vertex knows its part, and a part that is hurt is sheared off to a jagged stump,
// blackened, while its rubble rises round its foot. All of it in the vertex shader, so a ruin costs nothing extra to draw
const CRUMBLE=`int si=int(aSeg+.5);float cd=0.;
  if(si>=10){cd=uSeg[si-10];transformed.y=cd<.22?-8.:transformed.y*min(1.,(cd-.22)*2.2);cd=0.;}
  else if(si<9){cd=uSeg[si];if(cd>0.){float top=uTop[si];float cut=top-(top-.5)*cd*.86+(sin(position.x*2.1+position.z*1.3)*.9+sin(position.x*4.7-position.z*3.9)*.6+sin(position.x*9.3+position.z*7.1)*.35)*cd*1.4;if(transformed.y>cut)transformed.y=cut;}}`;
function crumbleMat(m,U,depth){const q=depth?new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}):m.clone();
  q.onBeforeCompile=sh=>{sh.uniforms.uSeg=U.uSeg;sh.uniforms.uTop=U.uTop;
    sh.vertexShader='attribute float aSeg;\nuniform float uSeg[10];\nuniform float uTop[10];\nvarying float vCD;varying vec3 vLP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{'+CRUMBLE+'vCD=cd;}vLP=transformed;');
    // weathering: stone darkens and greens toward the ground where rain and moss collect, and every block gets a slightly different shade
    if(!depth)sh.fragmentShader='varying float vCD;varying vec3 vLP;\nfloat hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.9898,78.233,37.719)))*43758.5453);}\n'+sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=1.-.55*vCD;{float g=smoothstep(0.,3.2,vLP.y);diffuseColor.rgb*=mix(vec3(.62,.66,.55),vec3(1.),g);diffuseColor.rgb*=.9+.2*hh(vLP*vec3(1.6,2.4,1.6));float st=smoothstep(.55,1.,hh(vLP*.35+3.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.78,.74),st*.5);}')};
  q.customProgramCacheKey=()=>'crumble'+(depth?'d':'');return q}
function mergeCastle(g,s){
  const U=CSU[s]={uSeg:{value:new Array(10).fill(0)},uTop:{value:new Array(10).fill(20)}};
  g.updateMatrixWorld(true);const by=new Map();
  g.traverse(o=>{if(!o.isMesh)return;let p=o,sg=9;while(p){if(p.userData&&p.userData.seg!=null){sg=p.userData.seg;break}p=p.parent}
    let a=by.get(o.material);if(!a)by.set(o.material,a=[]);const q=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone());q.applyMatrix4(o.matrixWorld);q.userData.seg=sg;a.push(q)});
  const out=new THREE.Group(),dm=crumbleMat(null,U,true);
  for(const[mat,list]of by){let n=0;for(const q of list)n+=q.attributes.position.count;const P3=new Float32Array(n*3),N3=new Float32Array(n*3),U2=new Float32Array(n*2),S1=new Float32Array(n);let o=0;
    for(const q of list){const c=q.attributes.position.count;P3.set(q.attributes.position.array,o*3);N3.set(q.attributes.normal.array,o*3);if(q.attributes.uv)U2.set(q.attributes.uv.array,o*2);S1.fill(q.userData.seg,o,o+c);o+=c;q.dispose()}
    const mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.BufferAttribute(P3,3));mg.setAttribute('normal',new THREE.BufferAttribute(N3,3));mg.setAttribute('uv',new THREE.BufferAttribute(U2,2));mg.setAttribute('aSeg',new THREE.BufferAttribute(S1,1));mg.computeBoundingSphere();
    const m=new THREE.Mesh(mg,crumbleMat(mat,U));m.customDepthMaterial=dm;m.castShadow=m.receiveShadow=true;out.add(m)}
  return out}let ARCHD=true,ARCHI=null;
// the castles' corner archers share one instanced model, so sixteen of them cost a handful of draw calls
function drawArchers(dt){
  if(!ARCHI){const g=new THREE.Group();archerFig(g,TEAM_W,0,0,0,1.25);ARCHI=bakeIms(g)}
  for(let i=0;i<CARCH.length;i++){const A=CARCH[i];if(!A)continue;for(const q of A)if(q.yaw!==q.want){q.yaw=angLerp(q.yaw,q.want,Math.min(1,dt*8));if(Math.abs(angD(q.yaw,q.want))<.01)q.yaw=q.want;ARCHD=true}}
  let sig=0;for(let i=0;i<P.length;i++)if(P[i].on&&!P[i].dead)sig+=(1+nArch(P[i]))*Math.pow(6,i);if(sig!==drawArchers.sig){drawArchers.sig=sig;ARCHD=true}
  if(CHR.dalgic){if(ARCHI&&ARCHI[0].count){for(const m of ARCHI){m.count=0;m.visible=false}}return}
  if(!ARCHD)return;ARCHD=false;let k=0;
  for(let i=0;i<CARCH.length;i++){const A=CARCH[i],D=P[i];if(!A||!D||!D.on||D.dead)continue;for(let j=0;j<4;j++){if(achOf(D)[j]<=0)continue;const q=A[j];vp.set(q.x,q.y,q.z);qt.setFromAxisAngle(UP,q.yaw);vs.set(1,1,1);mx.compose(vp,qt,vs);for(const m of ARCHI){m.setMatrixAt(k,mx);if(m.instanceColor)m.setColorAt(k,tc[i])}k++}}
  for(const m of ARCHI){m.count=k;m.visible=k>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere()}}
// a missile leaving the keep: the launcher swings round, fire and smoke burst out of its rails
function launchFx(s,at){const k=KARCH[s],c=castlePos(s),y=Math.max(heightAt(c.x,c.z),0)+KH+2.4;if(k)k.fireT=now();
  flame(c.x,y,c.z,4,.4);for(let j=0;j<6;j++)puff(c.x+(Math.random()-.5)*3,y,c.z+(Math.random()-.5)*3,2.4,2.6,.75,1.2,1.2);fxAt(P[s],c.x,c.z,'fuzeCik')}
function makeTowerModel(t){
  const T=towerTpl(t.type,t.lvl);if(T.top!=null)t.top=T.top;
  if(t.yaw==null)t.yaw=CANG[t.owner]!=null?-CANG[t.owner]:0;const h={tpl:T,x:t.x,y:heightAt(t.x,t.z),z:t.z,owner:t.owner,shake:0,yaw:t.yaw,kick:0,_v:true,get visible(){return this._v},set visible(v){if(v!==this._v){this._v=v;T.dirty=T.mem=true}}};
  T.list.push(h);T.dirty=T.mem=true;t.mesh=h;
}
// an archer in a brimmed hat with a feather, bow raised and string drawn, looking down +x
function archerFig(p,col,x,y,z,s=1){
  const a=new THREE.Group();a.position.set(x,y,z);a.scale.setScalar(s);p.add(a);
  const cap=(r,l,m,px,py,pz,rx=0,rz=0)=>{const o=add(a,new THREE.CapsuleGeometry(r,l,3,7),m,px,py,pz);o.rotation.set(rx,0,rz);return o};
  // legs in a firm stance: thigh, shin and a rounded boot each
  for(const sz of[-.15,.15]){cap(.105,.3,DARK,.02,.66,sz,sz*.6);cap(.09,.28,DARK,-.02,.3,sz*1.15,sz*.5);cap(.085,.18,WOOD,.07,.08,sz*1.2,0,Math.PI/2)}
  add(a,new THREE.CylinderGeometry(.27,.37,.38,10),col,0,.86,0);add(a,new THREE.CylinderGeometry(.23,.28,.55,10),col,0,1.25,0);      // tunic skirt and body
  add(a,new THREE.CylinderGeometry(.285,.285,.08,10),WOOD,0,1.03,0);add(a,new THREE.BoxGeometry(.06,.09,.1),GOLD,.27,1.03,0);
  add(a,new THREE.SphereGeometry(.3,10,6,0,6.3,0,1.3).scale(1,.55,1.1),DARK,-.01,1.42,0);       // shoulder cape
  add(a,new THREE.CylinderGeometry(.08,.09,.12,10),SKINM,0,1.57,0);add(a,new THREE.SphereGeometry(.17,10,8).scale(.95,1.08,.95),SKINM,0,1.74,0);
  add(a,new THREE.ConeGeometry(.035,.08,6).rotateZ(-Math.PI/2),SKINM,.18,1.72,0);for(const sz of[-.06,.06])add(a,new THREE.SphereGeometry(.022,6,4),DARK,.15,1.77,sz);
  add(a,new THREE.CylinderGeometry(.36,.36,.03,14),WOOD,0,1.86,0);add(a,new THREE.CylinderGeometry(.13,.17,.24,10),WOOD,0,1.98,0);add(a,new THREE.CylinderGeometry(.172,.172,.05,10),col,0,1.89,0);
  const fe=add(a,new THREE.CapsuleGeometry(.025,.3,3,6),col,-.13,2.06,.15);fe.rotation.z=.75;
  // a crossbow held to the shoulder: both arms forward on the stock, the steel prod across its nose, a bolt in the groove
  cap(.07,.2,col,.2,1.4,-.14,0,-Math.PI/2);cap(.06,.2,SKINM,.42,1.38,-.1,0,-Math.PI/2);add(a,new THREE.SphereGeometry(.06,8,6),SKINM,.56,1.39,-.05);
  cap(.07,.18,col,.16,1.42,.16,0,-Math.PI/2.3);cap(.06,.18,SKINM,.3,1.43,.06,0,-Math.PI/2);add(a,new THREE.SphereGeometry(.06,8,6),SKINM,.38,1.44,-.02);
  add(a,new THREE.BoxGeometry(.85,.09,.08),WOOD,.42,1.47,-.03);add(a,new THREE.BoxGeometry(.18,.16,.09),WOOD,.06,1.43,-.03);
  {const pr=add(a,new THREE.TorusGeometry(.42,.025,4,12,1.9),IRONM,.62,1.49,-.03);pr.rotation.set(Math.PI/2,0,Math.PI/2+.95)}
  for(const sz of[-1,1]){const o=add(a,new THREE.CylinderGeometry(.008,.008,.42,3),SKINM,.6,1.5,-.03+sz*.19);o.rotation.set(sz*1.1,0,Math.PI/2)}
  add(a,new THREE.CylinderGeometry(.014,.014,.45,4).rotateZ(-Math.PI/2),WOOD,.62,1.53,-.03);add(a,new THREE.ConeGeometry(.03,.08,4).rotateZ(-Math.PI/2),IRONM,.88,1.53,-.03);
  const q=add(a,new THREE.CylinderGeometry(.09,.075,.4,10),WOOD,-.2,1.0,.24);q.rotation.x=.2;     // a bolt case at the hip
  for(const dz of[-.03,.03])add(a,new THREE.ConeGeometry(.03,.08,4),IRONM,-.2,1.24,.26+dz);
  return a}
const GUNM=new THREE.MeshStandardMaterial({color:'#2a2e33',roughness:.45,metalness:.6});
function buildTower(g,t,col,hg){
  const H=hg||g;
  if(t.type==='ok'){
    const h=4.2+t.lvl*1.1,b0=1.1,top=b0+h,w=1.25;t.top=top+1.6;
    add(g,new THREE.CylinderGeometry(1.95,2.2,b0,10),STONE,0,b0/2,0);add(g,new THREE.CylinderGeometry(2.05,2.05,.18,10),DARK,0,b0+.05,0);
    for(const[x,z]of[[-w,-w],[w,-w],[-w,w],[w,w]]){const p=add(g,new THREE.CylinderGeometry(.17,.24,h,7),PLANK,x*.92,b0+h/2,z*.92);p.rotation.set(z*.03,0,-x*.03)}
    for(let side=0;side<4;side++){const gs=new THREE.Group();gs.rotation.y=side*Math.PI/2;g.add(gs);
      for(let k=0;k<Math.max(2,t.lvl+1);k++){const y0=b0+.3+k*h/(t.lvl+1.4),y1=y0+h/(t.lvl+1.4)-.25,l=Math.hypot(2*w,y1-y0);
        for(const sg of[1,-1]){const br=add(gs,new THREE.BoxGeometry(l,.13,.12),WOOD,0,(y0+y1)/2,w*.92);br.rotation.z=sg*Math.atan2(y1-y0,2*w)}}
      add(gs,new THREE.BoxGeometry(2*w+.3,.16,.16),WOOD,0,b0+h*.5,w*.92)}
    add(g,new THREE.BoxGeometry(3.7,.32,3.7),PLANK,0,top+.16,0);
    for(let side=0;side<4;side++){const gs=new THREE.Group();gs.rotation.y=side*Math.PI/2;g.add(gs);
      add(gs,new THREE.BoxGeometry(3.7,.42,.16),PLANK,0,top+.52,1.77);
      for(const x of[-1.45,-.48,.48,1.45])add(gs,new THREE.BoxGeometry(.5,.55,.18),PLANK,x,top+1,1.77)}
    for(const[x,z]of[[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]])add(g,new THREE.CylinderGeometry(.11,.11,2.6,6),WOOD,x,top+1.45,z);
    const roof=add(g,new THREE.ConeGeometry(2.6,2.3,10,1),col,0,top+3.85,0);
    add(g,new THREE.CylinderGeometry(2.62,2.75,.22,10,1,true),WOOD,0,top+2.76,0);
    add(g,new THREE.CylinderGeometry(.05,.05,1.8,6),WOOD,0,top+5.5,0);const fl=add(g,new THREE.BoxGeometry(.9,.55,.04),col,.47,top+6.05,0);fl.castShadow=false;
    for(let i=0;i<14;i++){const a=i/14*6.283;add(g,new THREE.CapsuleGeometry(.2,.5,3,6).rotateZ(Math.PI/2).rotateY(-a),SANDM,Math.cos(a)*1.45,top+.5,Math.sin(a)*1.45)}     // a ring of sandbags round the marksman
    add(H,new THREE.BoxGeometry(.2,.2,.2),DARK,.25,top+.42,0);     // where the marksman's feet go (he is drawn on his own, animated)
    if(t.lvl>=2)add(g,new THREE.CylinderGeometry(2.25,2.25,.2,10),IRONM,0,b0*.55,0);
    if(t.lvl>=3)add(g,new THREE.SphereGeometry(.3,10,8),GOLD,0,top+4.9,0);
  }
  else if(t.type==='top'){const h=2.6+t.lvl,L=t.lvl;add(g,new THREE.CylinderGeometry(1.95,2.35,h,10),STONE,0,h/2,0);add(g,new THREE.CylinderGeometry(2.12,2.12,.24,10),DARK,0,h+.1,0);
    for(let i=0;i<8;i++){const b=i/8*6.283+.39;add(g,new THREE.BoxGeometry(.62,.62,.5),STONE,Math.cos(b)*1.9,h+.52,Math.sin(b)*1.9).rotation.y=-b}
    // an armoured artillery turret that turns on its ring: sloped steel faces, the team colour round it, a mantlet and a long gun with a muzzle brake.
    // Upgraded it gains side armour, smoke dischargers and a longer, thicker gun; at the top level a radar and a gilded rim
    const y=h+.24;add(H,new THREE.CylinderGeometry(1.32,1.4,.3,20),STEEL,0,y+.15,0);
    add(H,new THREE.BoxGeometry(2.3,.95,1.9),STEEL,-.15,y+.78,0);add(H,new THREE.BoxGeometry(1.1,.8,1.7).rotateZ(-.62),STEEL,.95,y+.72,0);add(H,new THREE.BoxGeometry(2.0,.5,1.6).rotateZ(.35),STEEL,-1.15,y+.9,0);
    add(H,new THREE.BoxGeometry(2.36,.16,1.96),col,-.15,y+.62,0);add(H,new THREE.BoxGeometry(2.1,.1,1.75),DARK,-.2,y+1.3,0);
    add(H,new THREE.CylinderGeometry(.32,.36,.3,12),DARK,-.55,y+1.48,.45);add(H,new THREE.CylinderGeometry(.34,.34,.06,12),STEEL,-.55,y+1.66,.45);     // commander's cupola
    add(H,new THREE.BoxGeometry(.5,.72,1.0),DARK,1.35,y+.85,0);
    const gl=3.1+L*.35,gr=.27+L*.03,dz=0;{add(H,new THREE.CylinderGeometry(gr,gr*1.3,gl,14).rotateZ(-Math.PI/2),GUNM,1.55+gl/2,y+.9,dz);add(H,new THREE.CylinderGeometry(gr*1.7,gr*1.7,.6,14).rotateZ(-Math.PI/2),STEEL,1.85,y+.9,dz);     // one heavy gun, never two: a howitzer, not a machine gun
      add(H,new THREE.CylinderGeometry(gr*1.45,gr*1.45,.5,14).rotateZ(-Math.PI/2),GUNM,1.55+gl*.62,y+.9,dz);     // bore evacuator
      add(H,new THREE.BoxGeometry(.5,gr*2.3,gr*2.3),GUNM,1.55+gl+.14,y+.9,dz);add(H,new THREE.BoxGeometry(.14,gr*2.6,gr*2.7),DARK,1.55+gl-.06,y+.9,dz)}
    if(L>=2){for(const sd of[-1,1]){add(H,new THREE.BoxGeometry(2.2,.75,.12),STEEL,-.1,y+.72,sd*1.04);add(H,new THREE.BoxGeometry(2.2,.1,.14),col,-.1,y+1.05,sd*1.05);for(let k=0;k<3;k++)add(H,new THREE.CylinderGeometry(.08,.08,.3,6).rotateX(sd*1.2),DARK,.4+k*.18,y+1.3,sd*.9)}}
    if(L>=3){add(H,new THREE.CylinderGeometry(.05,.05,1.3,6),DARK,-1.1,y+1.9,-.5);const dish=add(H,new THREE.CylinderGeometry(.55,.55,.06,14).rotateX(1.2),IRONM,-1.1,y+2.5,-.5);dish.rotation.y=.6;add(H,new THREE.TorusGeometry(1.36,.08,6,24).rotateX(Math.PI/2),GOLD,0,y+.32,0);add(H,new THREE.CylinderGeometry(.02,.02,1.6,4),DARK,-1.3,y+2.1,.6)}
    t.top=h+1.3}
  else if(t.type==='roket'){
    add(g,new THREE.CylinderGeometry(2.1,2.4,1,10),DARK,0,.5,0);
    const hh=new THREE.Group();hh.rotation.y=Math.PI/2;H.add(hh);const rack=new THREE.Group();rack.position.y=2.55;rack.rotation.x=-.55;hh.add(rack);
    // turntable, a yoke on either side, and a pod of six launch tubes held in a team-coloured frame
    add(hh,new THREE.CylinderGeometry(1.15,1.3,.42,16),STEEL,0,1.05,0);add(hh,new THREE.CylinderGeometry(.95,1.05,.2,16),col,0,1.33,0);add(hh,new THREE.SphereGeometry(.7,14,8,0,6.283,0,1.4),IRONM,0,1.38,0);
    for(const x of[-1.35,1.35]){add(hh,new THREE.BoxGeometry(.22,1.5,.7),STEEL,x,1.9,0);add(hh,new THREE.CylinderGeometry(.3,.3,.3,12).rotateZ(Math.PI/2),IRONM,x,2.55,0)}
    for(const x of[-.62,0,.62])for(const y of[-.32,.32]){add(rack,new THREE.CylinderGeometry(.27,.27,3,12).rotateX(Math.PI/2),STEEL,x,y,.1);add(rack,new THREE.CylinderGeometry(.2,.2,.05,10).rotateX(Math.PI/2),DARK,x,y,1.62);add(rack,new THREE.CylinderGeometry(.2,.2,.5,12).rotateX(Math.PI/2),'#e8e4dc',x,y,1.62);add(rack,new THREE.ConeGeometry(.2,.75,12).rotateX(Math.PI/2),'#c0392b',x,y,2.24)}
    add(rack,new THREE.BoxGeometry(2.1,1.4,.2),col,0,0,-1.35);for(const z of[-.6,.6]){add(rack,new THREE.BoxGeometry(2.15,.12,.18),col,0,.66,z);add(rack,new THREE.BoxGeometry(2.15,.12,.18),col,0,-.66,z);for(const x of[-1.04,1.04])add(rack,new THREE.BoxGeometry(.12,1.44,.18),col,x,0,z)}
    add(g,new THREE.BoxGeometry(.2,1.6,.2),STEEL,1.6,1.8,-1);add(g,new THREE.TorusGeometry(.5,.06,6,16).rotateY(.6),STEEL,1.6,2.8,-1);t.top=3.4}
  else if(t.type==='duvar'){const h=1.35+t.lvl*.3;add(g,new THREE.BoxGeometry(WALL,.35,WALL),DARK,0,.17,0);add(g,new THREE.BoxGeometry(WALL-.15,h,WALL-.15),STONE,0,h/2+.1,0);for(const[x,z]of[[-1,-1],[1,-1],[-1,1],[1,1]])add(g,new THREE.BoxGeometry(.5,.45,.5),STONE,x*1.05,h+.32,z*1.05)}     // a low stretch of curtain wall, knee-to-chest high, not a tower
  else{add(g,new THREE.BoxGeometry(3,1.2,3),DARK,0,.6,0);add(g,new THREE.CylinderGeometry(1.3,1.45,.3,12),STEEL,0,1.32,0);
    // a round gun turret: armoured dome in team colour, a curved shield, twin long barrels with flash hiders, ammunition drums at the sides
    const e=t.lvl*.2;add(H,new THREE.CylinderGeometry(1.2,1.3,.35,18),STEEL,0,1.35,0);add(H,new THREE.SphereGeometry(1.05,18,10,0,6.283,0,1.45),col,0,1.5,0);add(H,new THREE.CylinderGeometry(1.08,1.08,.12,18),DARK,0,1.55,0);
    {const sh=new THREE.CylinderGeometry(1.3,1.3,1.1,16,1,true,-.9,1.8);const m=add(H,sh,col,0,2.1+e,0);m.rotation.y=Math.PI/2}
    for(const dz of[-.42,.42]){const g2=new THREE.Group();g2.position.set(.15,2.35+e,dz);g2.rotation.z=-.65;H.add(g2);add(g2,new THREE.CylinderGeometry(.24,.28,.9,10),IRONM,0,.3,0);add(g2,new THREE.CylinderGeometry(.11,.13,3.6,10),GUNM,0,2.3,0);for(let k=0;k<3;k++)add(g2,new THREE.CylinderGeometry(.16,.16,.14,10),GUNM,0,4.05-k*.16,0);add(g2,new THREE.CylinderGeometry(.12,.16,.35,10),col,0,1.1,0);
      add(H,new THREE.CylinderGeometry(.42,.42,.3,14).rotateX(Math.PI/2),DARK,-.55,2.1+e,dz*2.55)}
    t.top=3.6+t.lvl*.3}
}
// units are instanced: thousands of triangles, very few draw calls
const CAP=320,SKIN='#e8c9a0',IRON='#59626c',LEATH='#5a3a22',HORSE='#6b4426';
const bx=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),cy=(a,b,h,x,y,z,n=8)=>new THREE.CylinderGeometry(a,b,h,n).translate(x,y,z),sp=(r,x,y,z)=>new THREE.SphereGeometry(r,10,8).translate(x,y,z);
const cp=(r,l,x,y,z)=>new THREE.CapsuleGeometry(r,l,4,10).translate(x,y,z);
const LEG=(p,a,ph,k)=>({p,a,ph,k}),BOOT='#2a2622',TROU='#3b3a34';
// people are built from smooth limbs: thigh, shin, boot; upper arm, forearm, hand; a proper head with a face
const cq=(r,l,x,y,z)=>new THREE.CapsuleGeometry(r,l,3,8).translate(x,y,z),sq=(r,x,y,z,w=10,h=8)=>new THREE.SphereGeometry(r,w,h).translate(x,y,z),cyl=(a,b,h,x,y,z,n=12)=>new THREE.CylinderGeometry(a,b,h,n).translate(x,y,z);
function figure(o){const P=[],{pants,shirt,sleeve,boot,glove,hx=.22}=o,face=o.face!==false;
  for(const sd of[-1,1]){const sw=LEG([sd*hx,1.22,0],.7,sd<0?0:3.14);
    P.push([cq(.17,.36,sd*hx,.98,0),pants,sw],[cq(.145,.36,sd*hx,.52,.02),o.shin||pants,sw],[new THREE.CapsuleGeometry(.13,.22,3,8).rotateX(Math.PI/2).translate(sd*hx,.13,.09),boot,sw])}
  P.push([cyl(.4,.47,.42,0,1.34,0,14),o.hips||pants],[cyl(.43,.37,.92,0,1.98,0,14),shirt],[sq(.42,0,2.36,0,14,8).scale(1,.42,1).translate(0,1.36,0),shirt],[cyl(.43,.43,.11,0,1.56,0,14),o.belt||LEATH],[cyl(.12,.14,.2,0,2.6,0,8),SKIN]);
  for(const sd of[-1,1]){const sw=sd<0?LEG([-.62,2.5,0],.55,3.14):LEG([.62,2.5,0],.55,0,'arm');if(o.armsFixed)continue;
    P.push([cq(.135,.36,sd*.62,2.18,0),sleeve||shirt,sw],[cq(.12,.3,sd*.64,1.76,.04),o.fore||sleeve||shirt,sw],[sq(.12,sd*.66,1.5,.06,8,6),glove||SKIN,sw])}
  if(face){P.push([sq(.29,0,2.95,.02,16,12).scale(1,1.08,1).translate(0,-.24,0),SKIN],[sq(.045,-.1,2.99,.25,6,4),'#1c1712'],[sq(.045,.1,2.99,.25,6,4),'#1c1712'],[new THREE.ConeGeometry(.05,.13,6).rotateX(Math.PI/2).translate(0,2.9,.31),SKIN],
    [bx(.15,.025,.03,0,2.79,.26),'#9a5a48'],[bx(.11,.03,.04,-.1,3.035,.26),'#3a2a1c'],[bx(.11,.03,.04,.1,3.035,.26),'#3a2a1c'],[sq(.07,-.29,2.93,0,6,4),SKIN],[sq(.07,.29,2.93,0,6,4),SKIN])}
  return P}
// a warship hull lofted through cross-sections: fine raked bow, full midships, a slightly narrower stern, a sheer that rises to the bow,
// red below the waterline. Returns {top, boot, deck} geometries
function hullGeos(sc=1){
  const W=z=>z>2?2.2*Math.sqrt(Math.max(0,(11-z)/9)):z<-7?2.2-(-7-z)*.16:2.2,DY=z=>1+Math.max(0,z-3)*.07,N=30,z0=-9.6,z1=11;
  const sec=z=>{const w=W(z),d=DY(z);return[[-w,d],[-w*.98,.3],[-w*.62,-1.1],[0,-1.6],[w*.62,-1.1],[w*.98,.3],[w,d]]};
  const top=[],boot=[],deck=[];
  for(let i=0;i<N;i++){const za=z0+(z1-z0)*i/N,zb=z0+(z1-z0)*(i+1)/N,A=sec(za),B=sec(zb);
    for(let k=0;k<6;k++){const q=k===0||k===5?top:boot,a0=A[k],a1=A[k+1],b0=B[k],b1=B[k+1];
      q.push(a0[0],a0[1],za,b0[0],b0[1],zb,a1[0],a1[1],za, a1[0],a1[1],za,b0[0],b0[1],zb,b1[0],b1[1],zb)}
    const wa=W(za),wb=W(zb),da=DY(za),db=DY(zb);deck.push(-wa,da,za,wa,da,za,-wb,db,zb, wa,da,za,wb,db,zb,-wb,db,zb)}
  {const A=sec(z0);for(let k=0;k<6;k++){const q=k===0||k===5?top:boot;q.push(0,(A[0][1]+A[3][1])/2,z0,A[k+1][0],A[k+1][1],z0,A[k][0],A[k][1],z0)}}     // the transom
  const mk=a=>{for(let i=0;i<a.length;i+=9)for(let j=0;j<3;j++){const t=a[i+3+j];a[i+3+j]=a[i+6+j];a[i+6+j]=t}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a.map(v=>v*sc),3));g.computeVertexNormals();return g};
  return{top:mk(top),boot:mk(boot),deck:mk(deck),W,DY}}
// a cloth flag with folds in it (a thin box rippled along its length), flying from a pole at (px,py,pz) towards -z
// the wind: it rises and falls in long, uneven gusts, so a flag streams hard, flaps, then hangs slack for a while, never the same beat twice
const windG=t=>{const a=.5+.5*Math.sin(t*.083)*Math.sin(t*.037+2.1),b=.5+.5*Math.sin(t*.29+1.3);return clamp(.15+.7*a+.15*b*a,0,1)};
function clothFlag(w,h,px,py,pz){const g=new THREE.BoxGeometry(.035,h,w,1,3,12);g.translate(0,0,-w/2);const v=g.attributes.position;for(let i=0;i<v.count;i++){const z=-v.getZ(i),k=z/w;v.setX(i,v.getX(i)+Math.sin(z*4.2)*.11*k+Math.sin(z*7+v.getY(i)*2)*.03*k);v.setY(i,v.getY(i)-k*k*h*.12)}g.computeVertexNormals();g.translate(px,py,pz);return g}
const PARTS={
  piyade:[...figure({pants:TROU,shirt:null,sleeve:'#7a7f86',shin:LEATH,boot:BOOT,fore:LEATH}),
    [new THREE.SphereGeometry(.335,16,8,0,6.3,0,1.62).translate(0,3.07,0),IRON],[cyl(.37,.37,.05,0,3.07,0,18),IRON],[bx(.07,.3,.06,0,2.94,.32),IRON],[new THREE.ConeGeometry(.06,.22,8).translate(0,3.47,0),IRON],
    [new THREE.SphereGeometry(.25,10,6,0,6.3,0,1.6).translate(-.6,2.47,0),IRON],[new THREE.SphereGeometry(.25,10,6,0,6.3,0,1.6).translate(.6,2.47,0),IRON],
    [new THREE.CylinderGeometry(.44,.4,.6,14,1,true).translate(0,2.1,0),'#8a9097'],[bx(.18,.15,.06,0,1.56,.44),'#d9b34a'],
    [new THREE.BoxGeometry(.84,1.25,.05).rotateX(.08).translate(0,1.98,-.47),null],[bx(.9,.1,.1,0,2.58,-.42),LEATH],
    [new THREE.CylinderGeometry(.04,.05,.95,6).rotateZ(.35).translate(-.46,1.25,.22),LEATH],
    [new THREE.CylinderGeometry(.62,.62,.09,20).rotateX(1.57).translate(-.84,2.05,.28),null,LEG([-.68,2.55,0],.3,3.14)],[new THREE.TorusGeometry(.6,.05,5,20).translate(-.84,2.05,.33),'#8a6a3a',LEG([-.68,2.55,0],.3,3.14)],[sq(.15,-.84,2.05,.36),'#c9ced4',LEG([-.68,2.55,0],.3,3.14)],
    [cy(.045,.045,3.6,.76,2.3,.28,6),'#6d4b2c',LEG([.68,2.55,0],.18,0,'spear')],[new THREE.ConeGeometry(.12,.55,6).translate(.76,4.35,.28),'#c9ced4',LEG([.68,2.55,0],.18,0,'spear')]],
  // the Akıncı: a fast raiding hovercraft. A black rubber skirt, a low armoured hull with the team colour down its flanks, a glazed cab,
  // twin ducted fans at the back that spin as it goes, rudders behind them, and a machine gun on a ring mount that turns on its own ('tur')
  atli:(()=>{const SK='#1d1f21',HL='#5d6650',HD='#465040',GL='#9fc8dc',MT='#2a2d31',A=[],T={p:[0,1.62,.35],k:'tur'};
    A.push([new THREE.CapsuleGeometry(1.32,2.9,6,16).rotateX(Math.PI/2).scale(1,.34,1).translate(0,.46,0),SK]);     // the skirt
    A.push([new THREE.CapsuleGeometry(1.2,2.7,4,14).rotateX(Math.PI/2).scale(1,.2,1).translate(0,.78,0),HD]);     // the hull's belly band
    A.push([bx(2.3,.34,4.2,0,.98,-.05),HL],[new THREE.BoxGeometry(2.1,.3,1).rotateX(-.42).translate(0,.95,2.3),HL]);     // deck and bow ramp
    for(const sd of[-1,1])A.push([bx(.06,.24,3.9,sd*1.16,.98,-.05),null],[bx(.14,.1,3.9,sd*1.1,1.18,-.05),HD]);     // team stripes and rubbing strakes
    A.push([bx(1.55,.72,1.5,0,1.5,.55),HL],[new THREE.BoxGeometry(1.5,.36,.35).rotateX(-.5).translate(0,1.66,1.36),GL],[bx(1.56,.32,.06,0,1.66,-.2),GL],[bx(1.62,.08,1.58,0,1.89,.55),HD]);     // the cab with its windscreen
    for(const sd of[-1,1])A.push([bx(.06,.3,.9,sd*.79,1.62,.6),GL]);
    // the gun ring on the cab roof, the machine gun and its ammunition box, a shield plate
    A.push([cy(.42,.46,.16,0,1.99,.45,14),MT,T],[bx(.62,.36,.08,0,2.24,.86),HD,T],[new THREE.CylinderGeometry(.06,.06,1.25,8).rotateX(Math.PI/2).translate(0,2.2,1.38),MT,T],[new THREE.CylinderGeometry(.09,.09,.32,8).rotateX(Math.PI/2).translate(0,2.2,1.95),'#111',T],[bx(.2,.22,.5,0,2.16,.62),MT,T],[bx(.18,.18,.22,.2,2.08,.6),'#4a4f36',T]);
    // twin ducted fans at the stern, their guards, and rudders
    for(const sd of[-1,1]){const x=sd*.68,pr={p:[x,1.62,-1.95],k:'prop'};
      A.push([new THREE.TorusGeometry(.62,.1,8,20).translate(x,1.62,-1.95),MT],[new THREE.CylinderGeometry(.66,.66,.42,20,1,true).rotateX(Math.PI/2).translate(x,1.62,-1.95),HD],[cy(.1,.12,.5,x,1.15,-1.95,6),MT]);
      for(let k=0;k<5;k++)A.push([new THREE.BoxGeometry(.14,.55,.04).translate(0,.3,0).rotateZ(k*Math.PI*2/5).translate(x,1.62,-1.92),'#2b2b2b',pr]);
      A.push([cy(.11,.11,.12,x,1.62,-1.9,8),null,pr]);
      A.push([bx(.05,.85,.42,x,1.6,-2.45),HD])}
    A.push([bx(1.4,.06,.06,0,1.62,-1.95),MT],[bx(2.2,.12,.5,0,1.12,-2.1),HD]);
    A.push([new THREE.CylinderGeometry(.1,.1,.12,8).rotateX(Math.PI/2).translate(-.6,1.15,2.15),'#f2ecd0'],[new THREE.CylinderGeometry(.1,.1,.12,8).rotateX(Math.PI/2).translate(.6,1.15,2.15),'#f2ecd0']);     // headlights
    for(let k=0;k<26;k++){const t=k/26*Math.PI*2,x=Math.sin(t)*1.36,z=Math.cos(t)*2.75;A.push([new THREE.BoxGeometry(.42,.26,.12).rotateY(t).translate(x*.98,.2,z*.98+(z>0?.05:0)),'#141516'])}     // the skirt's rubber fingers
    A.push([new THREE.BoxGeometry(2.2,.08,1.2).rotateX(-.55).translate(0,1.3,1.55),HD],[bx(.08,.5,.08,-.62,1.95,-.35),MT],[bx(.08,.5,.08,.62,1.95,-.35),MT],[bx(1.3,.06,.06,0,2.2,-.35),MT]);     // a sloped glacis over the bow, and the roll bar behind the cab
    for(const sd of[-1,1]){A.push([bx(.32,.42,.24,sd*.82,1.36,-1.05),'#4a5a2e'],[bx(.08,.06,.18,sd*.82,1.6,-1.05),'#2f3a1e'],[bx(.5,.3,.5,sd*.72,1.3,-.55),'#6a5a3a'],[cy(.06,.08,.62,sd*.95,1.55,-1.55,6),'#2a2a2a'],[cy(.08,.08,.06,sd*.95,1.88,-1.55,6),'#111']);     // jerrycans, a crate, the exhaust stacks
      A.push([bx(.04,.04,3.6,sd*1.2,1.3,-.05),'#8a8f96']);for(let k=0;k<4;k++)A.push([bx(.04,.2,.04,sd*1.2,1.2,-1.6+k*1.05),'#8a8f96'])}     // grab rails along the deck edge
    A.push([cy(.012,.015,1.6,-.6,2.7,-.1,4),'#111'],[sp(.04,-.6,3.5,-.1),'#c33']);     // the whip aerial
    // the gunner standing in the ring behind his shield, turning with it; twin guns with their shield wings
    A.push([cy(.58,.62,.5,0,1.62,.35,16),'#2a2e33',T],[new THREE.TorusGeometry(.6,.07,6,20).rotateX(Math.PI/2).translate(0,1.88,.35),'#1c1f22',T]);     // the gunner's hatch ring: he stands in it, only his upper body out (the gunner himself is a real character model, see atliGunner)
    for(const sd of[-1,1])A.push([bx(.07,.26,.07,sd*.16,2.08,.98),'#1a1a1a',T],[bx(.3,.06,.06,sd*.16,2.2,1.0),'#2a2a2a',T]);     // the spade grips his hands close on
    for(const sd of[-1,1])A.push([new THREE.BoxGeometry(.3,.4,.06).rotateY(sd*.5).translate(sd*.42,2.26,.8),HD,T],[new THREE.CylinderGeometry(.045,.05,1.15,8).rotateX(Math.PI/2).translate(sd*.14,2.3,1.42),MT,T],[new THREE.CylinderGeometry(.07,.06,.22,8).rotateX(Math.PI/2).translate(sd*.14,2.3,2.04),'#111',T]);
    A.push([cy(.02,.02,1.4,-.62,2.5,-.1,4),'#1c1c1c']);     // aerial
    return A})(),
  // the kamikaze drone: a racing quad with its warhead slung under the frame, a camera at the nose, four motors and props that spin ('rot')
  drone:(()=>{const CF='#22262a',MT='#3a3f45',A=[];
    // a carbon X frame: a centre stack with a team-coloured battery strapped on top, four tapered arms, motor bells, two-blade props inside thin guards
    A.push([bx(.46,.12,.78,0,0,0),CF],[bx(.42,.035,.7,0,.08,0),'#15181b'],[bx(.34,.16,.46,0,.19,-.05),null],[bx(.36,.03,.06,0,.29,.05),'#111'],[bx(.36,.03,.06,0,.29,-.16),'#111']);
    A.push([bx(.24,.17,.2,0,.06,.46),'#121416'],[new THREE.CylinderGeometry(.065,.075,.07,12).rotateX(Math.PI/2.4).translate(0,.06,.57),'#0b0d10'],[new THREE.CylinderGeometry(.045,.045,.02,10).rotateX(Math.PI/2.4).translate(0,.05,.605),'#7fd4ff']);     // the FPV camera in its cage, tilted up
    for(const[sx,sz]of[[-1,1],[1,1],[-1,-1],[1,-1]]){const x=sx*.74,z=sz*.66,ang=Math.atan2(sx,sz);
      A.push([new THREE.BoxGeometry(.13,.05,1.02).rotateY(ang).translate(sx*.37,.0,sz*.33),CF],[new THREE.BoxGeometry(.09,.03,.9).rotateY(ang).translate(sx*.37,.035,sz*.33),'#30353a']);
      A.push([cy(.11,.12,.08,x,.04,z,12),'#1a1c1f'],[cy(.1,.1,.12,x,.14,z,12),sz>0?'#b8862a':'#6e7680'],[cy(.03,.03,.06,x,.22,z,6),'#ccc']);     // motor stator and bell (front pair bronze, rear pair steel, so its heading reads)
      A.push([new THREE.TorusGeometry(.5,.018,4,24).rotateX(Math.PI/2).translate(x,.24,z),'#2b2f33']);     // the prop guard
      for(const q of[0,1]){const rt={p:[x,.25,z],k:'rot'};A.push([new THREE.BoxGeometry(.86,.012,.1).rotateY(q*Math.PI+.3).translate(x,.25+q*.006,z),q?'#a4abb3':'#d2d6db',rt])}
      A.push([sp(.03,x+sx*.12,.0,z+sz*.12),sz>0?'#3aff6a':'#ff3a3a'])}     // nav lights: green at the front, red behind
    // the warhead: an RPG round under the frame, fins at the back, the fuse at the nose; zip-ties and a little arming board
    A.push([new THREE.CylinderGeometry(.12,.12,.74,12).rotateX(Math.PI/2).translate(0,-.2,.08),'#5b6340'],[new THREE.ConeGeometry(.12,.34,12).rotateX(-Math.PI/2).translate(0,-.2,.62),'#4a5034'],[new THREE.CylinderGeometry(.028,.02,.14,6).rotateX(Math.PI/2).translate(0,-.2,.85),'#b38a3a'],[sp(.035,0,-.2,.93),'#c0392b']);
    for(const r of[0,1,2,3])A.push([new THREE.BoxGeometry(.015,.12,.16).translate(0,.07,0).rotateZ(r*Math.PI/2).translate(0,-.2,-.38),'#3e4430']);
    A.push([new THREE.TorusGeometry(.13,.012,4,14).translate(0,-.2,.22),'#111'],[new THREE.TorusGeometry(.13,.012,4,14).translate(0,-.2,-.12),'#111'],[bx(.14,.04,.1,.12,-.08,-.25),'#2a6a3a']);
    A.push([cy(.008,.008,.42,-.16,.42,-.3,4),'#111'],[sp(.028,-.16,.64,-.3),'#ff5a3a'],[cy(.008,.008,.3,.16,.36,-.3,4),'#111']);     // the radio aerials
    return A.map(([g,c,w])=>[g.scale(1.7,1.7,1.7).translate(0,0,0),c,w&&{p:w.p.map(v=>v*1.7),k:w.k}])})(),
  // a heavy battle tank: a long welded hull on two tracks with six road wheels a side and sprockets, side skirts in the
  // team colour, a big cast turret with a commander's cupola, a hatch and an aerial, and a long gun with a muzzle brake.
  // The turret ('tur') turns on its ring, the gun ('tkg') turns with it and kicks back when it fires, the track cleats ('trd') run as it drives
  koc:(()=>{const OL='#56633a',OD='#3d4729',OK='#6b7a48',TR='#26251f',ST='#4a4c4a',RB='#2f302c',A=[],T={p:[0,0,-.35],k:'tur'},G={p:[0,0,-.35],k:'tkg'},C={p:[0,0,0],k:'trd'};
    // tracks: the belt (a long rounded box) and its idler and sprocket ends
    for(const x of[-1.62,1.62]){A.push([bx(.86,.78,5.6,x,.72,0),TR],[new THREE.CylinderGeometry(.5,.5,.86,14).rotateZ(Math.PI/2).translate(x,.72,2.78),TR],[new THREE.CylinderGeometry(.5,.5,.86,14).rotateZ(Math.PI/2).translate(x,.72,-2.78),TR]);
      for(let k=0;k<6;k++){const z=-2.2+k*.88;A.push([new THREE.CylinderGeometry(.4,.4,.2,14).rotateZ(Math.PI/2).translate(x+Math.sign(x)*.38,.62,z),RB],[new THREE.CylinderGeometry(.16,.16,.24,8).rotateZ(Math.PI/2).translate(x+Math.sign(x)*.4,.62,z),ST])}
      A.push([new THREE.CylinderGeometry(.46,.46,.24,10).rotateZ(Math.PI/2).translate(x+Math.sign(x)*.37,.78,-2.78),ST],[new THREE.CylinderGeometry(.42,.42,.22,12).rotateZ(Math.PI/2).translate(x+Math.sign(x)*.37,.78,2.8),RB]);
      // cleats on the top run: they slide back along the belt as the tank rolls (drawn on a band shorter than the belt by one cleat, so the wrap never shows)
      for(let k=0;k<10;k++)A.push([bx(.88,.08,.2,x,1.13,-2.35+k*.52),'#1b1a16',C])}
    // the hull: belly, sloped glacis, flat deck, engine deck with grilles, rear plate
    A.push([bx(2.5,.7,5.2,0,1.0,0),OD],[bx(3.2,.42,5.0,0,1.5,-.1),OL],[new THREE.BoxGeometry(3.1,.42,1.5).rotateX(-.42).translate(0,1.36,2.86),OL],[new THREE.BoxGeometry(2.4,.5,.9).rotateX(.5).translate(0,1.0,2.95),OD]);
    A.push([bx(2.6,.12,1.7,0,1.77,-1.7),OD]);for(let k=0;k<5;k++)A.push([bx(2.2,.05,.12,0,1.84,-2.4+k*.32),'#2b3120']);
    A.push([bx(3.0,.6,.18,0,1.35,-2.62),OD],[new THREE.CylinderGeometry(.14,.16,.5,8).rotateX(Math.PI/2).translate(-1.0,1.6,-2.78),'#2a2a28'],[new THREE.CylinderGeometry(.14,.16,.5,8).rotateX(Math.PI/2).translate(1.0,1.6,-2.78),'#2a2a28']);
    // side skirts in the team colour, with dark trim and tool boxes on the fenders
    for(const x of[-1.72,1.72]){A.push([bx(.1,.5,4.9,x*1.02,1.3,.05),null],[bx(.12,.08,4.9,x*1.02,1.58,.05),OD],[bx(.5,.26,.9,x*.86,1.84,-.6),OK]);A.push([bx(.2,.2,.2,x*1.02,1.08,2.4),'#ffd76a'])}
    // headlights and a tow hook
    A.push([new THREE.CylinderGeometry(.12,.12,.12,8).rotateX(Math.PI/2).translate(-1.2,1.78,2.42),'#f2ecd0'],[new THREE.CylinderGeometry(.12,.12,.12,8).rotateX(Math.PI/2).translate(1.2,1.78,2.42),'#f2ecd0']);
    // turret: a sloped cast shell on a ring, the team band round it, cupola, hatch, aerial, smoke dischargers
    A.push([cy(1.15,1.2,.25,0,1.85,-.35,20),ST,T],[cy(1.5,1.6,.74,0,2.3,-.45,8).scale(1,1,1.18).translate(0,0,.08),OL,T],[cy(1.32,1.5,.22,0,2.78,-.45,8).scale(1,1,1.18).translate(0,0,.08),OK,T],[bx(2.9,.16,.9,0,2.32,-1.45),null,T]);
    A.push([bx(1.9,.5,1.0,0,2.42,-1.95),OD,T],[cy(.42,.46,.36,-.55,3.05,-.75,12),OD,T],[cy(.44,.44,.08,-.55,3.26,-.75,12),OK,T],[cy(.34,.34,.08,.6,2.93,-.2,10),OD,T],[cy(.025,.025,2.4,.75,4.1,-1.9,4),'#1c1c1c',T]);
    for(const x of[-1.25,1.25])for(let k=0;k<3;k++)A.push([new THREE.CylinderGeometry(.09,.09,.34,6).rotateX(-1.1).translate(x,2.5+k*.15,.35),'#2b2b28',T]);
    // the commander's machine gun on the cupola, a stowage basket on the turret bustle, spare track links on the glacis, jerrycans and a tow cable at the back
    A.push([bx(.08,.08,1.1,-.55,3.45,-.45),'#1c1c1c',T],[bx(.14,.2,.3,-.55,3.38,-.85),'#2b2b28',T],[bx(.2,.18,.12,-.55,3.34,-.62),'#3d4729',T]);
    A.push([bx(2.4,.06,.9,0,2.78,-2.0),'#2b3120',T]);for(const x of[-1.15,1.15])A.push([bx(.05,.36,.9,x,2.95,-2.0),'#2b3120',T]);A.push([bx(.9,.3,.6,-.4,2.95,-2.0),'#6a5a3a',T],[bx(.6,.25,.5,.55,2.92,-1.95),'#4a5a2e',T]);
    for(let k=0;k<4;k++)A.push([new THREE.BoxGeometry(.6,.08,.22).rotateX(-.42).translate(-.8+k*.53,1.62,2.55),'#1b1a16']);
    for(const x of[-.7,-.2,.3])A.push([bx(.38,.5,.2,x,1.9,-2.82),'#4a5a2e'],[bx(.08,.08,.08,x,2.18,-2.82),'#2f3a1e']);
    A.push([new THREE.TorusGeometry(.32,.04,4,14).rotateY(Math.PI/2).translate(1.05,1.95,-2.2),'#2a2a26'],[new THREE.TorusGeometry(.32,.04,4,14).rotateY(Math.PI/2).translate(-1.05,1.95,-2.2),'#2a2a26']);
    // the gun: mantlet, barrel, fume extractor, muzzle brake
    A.push([bx(1.15,.7,.55,0,2.38,.75),OD,G],[new THREE.CylinderGeometry(.2,.2,1.0,12).rotateX(Math.PI/2).translate(0,2.38,1.45),ST,G]);
    A.push([new THREE.CylinderGeometry(.15,.17,4.4,12).rotateX(Math.PI/2).translate(0,2.38,3.3),ST,G],[new THREE.CylinderGeometry(.25,.25,.7,12).rotateX(Math.PI/2).translate(0,2.38,2.6),OD,G],[new THREE.CylinderGeometry(.24,.24,.55,10).rotateX(Math.PI/2).translate(0,2.38,5.55),'#2c2e2c',G],[new THREE.BoxGeometry(.56,.16,.36).translate(0,2.38,5.6),'#2c2e2c',G]);
    return A})(),
  // a proper hot-air balloon: a teardrop envelope sewn from gores in the team colour and cream, load lines down to a wicker basket,
  // a burner with its flame, and the bomber: dark leather coat and flying cap, goggles, one hand on the rim, a bomb in the other
  balon:(()=>{const prof=new THREE.SplineCurve([[.35,-.7],[1.1,-.35],[2.2,.6],[3.15,2.1],[3.6,3.8],[3.55,5.3],[3,6.6],[2,7.6],[.9,8.15],[0,8.3]].map(([r,y])=>new THREE.Vector2(r,y))).getPoints(26),G=[],seg=(a,b,r,c)=>{const d=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),L=d.length(),g=new THREE.CylinderGeometry(r,r,L,4);g.translate(0,L/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()));g.translate(a[0],a[1],a[2]);return[g,c]};
    for(let k=0;k<12;k++)G.push([new THREE.LatheGeometry(prof,6,k*Math.PI/6,Math.PI/6),k%2?'#efe3c2':null]);G.push([new THREE.CylinderGeometry(.62,.9,.22,16).translate(0,8.2,0),'#8a6a3a'],[new THREE.TorusGeometry(3.42,.16,6,40).rotateX(1.57).translate(0,5.6,0),null],[new THREE.TorusGeometry(2.25,.1,6,32).rotateX(1.57).translate(0,.75,0),'#c9a443']);for(let k=0;k<12;k++){const a=k*Math.PI/6;G.push([new THREE.LatheGeometry(prof.map(v=>new THREE.Vector2(v.x+.03,v.y)),1,a-.012,.024),'#8a6a3a'])}     // the seams between the gores
    G.push([new THREE.TorusGeometry(3.57,.09,6,36).rotateX(1.57).translate(0,3.8,0),'#c9a443'],[new THREE.CylinderGeometry(.42,.8,.75,16,1,true).translate(0,-.48,0),'#7a2a20']);
    const WK='#8a6239',WD='#5a3f22',COAT='#262321',CAP='#3a2a1c';
    // a roomy wicker basket hung well below the burner, so the balloonist stands in it with headroom to spare
    const BW=1.42,BY=-4.45;
    return[...G,[new THREE.TorusGeometry(.42,.07,6,16).rotateX(1.57).translate(0,-.68,0),'#3b2614'],
      ...[[-1,-1],[1,-1],[-1,1],[1,1]].flatMap(([x,z])=>[seg([x*.36,-.68,z*.36],[x*BW,BY+.48,z*BW],.025,'#2a1d10'),seg([x*.36,-.68,z*.36],[x*1.72,1.1,z*1.72],.02,'#2a1d10')]),
      [cy(.17,.2,.3,0,-1.2,0,8),'#59626c'],[new THREE.ConeGeometry(.11,.42,8).translate(0,-.85,0),'#ff9a3a'],[new THREE.ConeGeometry(.05,.26,6).translate(0,-.8,0),'#fff2b0'],[bx(1.3,.05,.05,0,-1.36,0),'#59626c'],[bx(.05,.05,1.3,0,-1.36,0),'#59626c'],
      ...[-1,1].flatMap(sd=>[[bx(.1,.9,BW*2,sd*BW,BY,0),WK],[bx(BW*2,.9,.1,0,BY,sd*BW),WK],[bx(.16,.14,BW*2+.14,sd*BW,BY+.46,0),WD],[bx(BW*2+.14,.14,.16,0,BY+.46,sd*BW),WD]]),[bx(BW*2,.1,BW*2,0,BY-.45,0),WD],
      ...[-1,1].flatMap(sx=>[-1,1].map(sz=>[bx(.12,1,.12,sx*BW,BY,sz*BW),WD])),
      [bx(.34,.22,.26,0,BY+.58,BW*.85),'#3a3f45'],[sq(.08,0,BY+.72,BW*.85,8,6),'#d62a1e'],[bx(.04,.55,.9,-BW-.04,BY+.25,0),null],
            ...[0,1,2,3].map(sd=>[new THREE.BoxGeometry(sd%2?.06:2*BW-.3,.06,sd%2?2*BW-.3:.06).translate(sd===1?BW-.2:sd===3?-BW+.2:0,BY+.02,sd===0?-BW+.2:sd===2?BW-.2:0),WD]),     // the bomb rack in a back corner: their fused noses show over the rim
      [sq(.34,0,BY-.87,0,14,10),'#232427'],[cyl(.35,.35,.09,0,BY-.87,0,14),'#5b4a32'],[cyl(.1,.12,.14,0,BY-.54,0,8),'#3a3f45'],[cy(.02,.02,.22,0,BY-.37,0,4),'#c9a443'],     // one bomb hangs ready under the basket
      ...[[-BW-.12,.6],[BW+.12,.6],[-BW-.12,-.6],[BW+.12,-.6],[0,-BW-.12]].map(([x,z])=>[new THREE.SphereGeometry(.19,8,6).scale(1,1.35,1).translate(x,BY-.05,z),'#b8956a'])]})(),
  dalgic:[...figure({pants:'#16191d',shirt:'#16191d',boot:'#16191d',hips:'#16191d',belt:'#3a3f45',armsFixed:true,face:false}),
    ...[-1,1].map(sd=>[new THREE.BoxGeometry(.42,.05,1).translate(sd*.22,.04,.36),'#e8c23a',LEG([sd*.22,1.22,0],.7,sd<0?0:3.14)]),
    [cyl(.22,.22,1.05,0,2.05,-.52,12),'#c9b23a'],[cyl(.24,.24,.06,0,2.57,-.52,12),'#59626c'],[cyl(.07,.07,.4,0,2.75,-.52,6),'#59626c'],[cyl(.47,.47,.18,0,2.25,0,14),null],
    [new THREE.CapsuleGeometry(.14,.55,3,8).translate(0,-.42,0).rotateX(-1.3).rotateY(.55).translate(-.6,2.45,0),'#16191d'],[new THREE.CapsuleGeometry(.14,.55,3,8).translate(0,-.42,0).rotateX(-1.3).rotateY(-.55).translate(.6,2.45,0),'#16191d'],
    [sq(.13,-.2,2.22,.68,8,6),'#16191d'],[sq(.13,.2,2.22,.68,8,6),'#16191d'],
    [sq(.3,0,2.9,.02,16,12),'#16191d'],[new THREE.CylinderGeometry(.24,.24,.16,14).scale(1.15,1,1).rotateX(Math.PI/2).translate(0,2.95,.27),'#22272c'],[new THREE.CylinderGeometry(.21,.21,.04,14).scale(1.15,1,1).rotateX(Math.PI/2).translate(0,2.95,.35),'#8fe0ff'],[cyl(.05,.05,.8,.24,3.25,.05,6),'#e8c23a'],
    [bx(.2,.28,1.15,0,2.18,.86),'#1d2024',LEG([0,0,0],0,0,'gun')],[new THREE.CylinderGeometry(.055,.055,.75,8).rotateX(1.57).translate(0,2.23,1.8),'#0e0f11',LEG([0,0,0],0,0,'gun')],
    [bx(.12,.42,.2,0,1.88,.88),'#0e0f11',LEG([0,0,0],0,0,'gun')],[bx(.15,.24,.42,0,2.14,.14),'#3b2a1c',LEG([0,0,0],0,0,'gun')],[bx(.06,.12,.3,0,2.38,.95),'#0e0f11',LEG([0,0,0],0,0,'gun')]],
  isci:[...figure({pants:'#2d3a52',shirt:'#ee7d22',boot:BOOT,glove:'#8a5a2a',belt:LEATH}),
    [bx(.86,.95,.06,0,2.02,.42),'#3b5f86'],[bx(.1,.7,.05,-.27,2.52,.41),'#3b5f86'],[bx(.1,.7,.05,.27,2.52,.41),'#3b5f86'],[bx(.1,.7,.05,-.27,2.52,-.41),'#3b5f86'],[bx(.1,.7,.05,.27,2.52,-.41),'#3b5f86'],
    [new THREE.SphereGeometry(.24,10,6,0,6.3,1.6,1.3).scale(1.15,1,1).translate(0,2.86,.08),'#7a4a2a'],
    [new THREE.SphereGeometry(.33,16,8,0,6.3,0,1.6).translate(0,3.08,0),'#f4c430'],[cyl(.44,.44,.05,0,3.08,.04,18),'#f4c430'],
    [bx(.3,.3,.18,-.45,1.5,.36),LEATH],[bx(.22,.26,.16,.42,1.5,.38),LEATH],[cyl(.05,.05,.5,.5,1.55,.4,5),'#59626c'],
    [new THREE.CylinderGeometry(.05,.05,1.05,6).rotateX(1.57).translate(.66,1.5,.5),'#6d4b2c',LEG([.62,2.5,0],.55,0,'arm')],[bx(.24,.24,.5,.66,1.5,1.05),'#59626c',LEG([.62,2.5,0],.55,0,'arm')],
    [bx(.7,.16,.5,0,.95,-.45),'#8a6a3a'],[cy(.04,.04,1.2,0,1.6,-.62,5),'#6d4b2c']],
  // a diesel attack boat: a tapered pressure hull dark above and red below, a flat casing deck with hatches, a rounded sail with diving planes, periscope, snorkel and radar, torpedo doors in the bow, a cross of rudders and a seven-bladed screw
  denizalti:(()=>{const U='#2c353d',Ud='#232a31',R='#6a2a24',ST='#6d767e',A=[],pf=[[0,-7.6],[.16,-7.3],[.42,-6.4],[.82,-5],[1.2,-3.2],[1.42,-1],[1.46,2],[1.44,4.4],[1.3,5.9],[1,6.9],[.55,7.5],[0,7.7]].map(([r,y])=>new THREE.Vector2(r,y));
    A.push([new THREE.LatheGeometry(pf,11,Math.PI/2,Math.PI).rotateX(Math.PI/2),U],[new THREE.LatheGeometry(pf,11,-Math.PI/2,Math.PI).rotateX(Math.PI/2),R]);
    A.push([new THREE.CylinderGeometry(.62,.95,.42,8,1).scale(.95,1,6.4).translate(0,1.42,.6),Ud],[bx(.05,.5,8.2,.98,.95,.6),'#1b2126'],[bx(.05,.5,8.2,-.98,.95,.6),'#1b2126']);
    A.push([new THREE.CylinderGeometry(.62,.74,1.95,16).scale(.92,1,2.05).translate(0,2.45,1.1),U],[new THREE.CylinderGeometry(.63,.63,.1,16).scale(.92,1,2.05).translate(0,3.44,1.1),Ud],[new THREE.CylinderGeometry(.655,.67,.3,16).scale(.92,1,2.05).translate(0,2.98,1.1),null],[new THREE.CylinderGeometry(.5,.5,.2,12).scale(.8,1,.9).translate(0,3.42,1.75),'#11161a']);
    for(const sd of[-1,1]){A.push([new THREE.BoxGeometry(1.35,.09,.72).translate(sd*1.2,2.5,1.5),Ud],[bx(.03,.16,.34,sd*.55,3.12,1.9),'#9fc4d8'],[bx(1.25,.1,.8,sd*.98,.05,-6.3),Ud],[new THREE.BoxGeometry(.9,.08,.6).translate(sd*1.55,.35,5.3),Ud]);
      for(const y of[-.28,.28])A.push([new THREE.CylinderGeometry(.2,.2,.06,10).rotateX(1.25).rotateY(sd*.42).translate(sd*.5,y,7.06),'#151a1e']);
      for(let k=0;k<9;k++)A.push([bx(.04,.1,.34,sd*1.0,1.28,-2.6+k*.85),'#10151a']);for(let k=0;k<4;k++)A.push([bx(.03,.05,.22,sd*(1.33-k*.02),.25-k*.2,5.6),'#e8e6dc'])}
    A.push([bx(.1,1.35,.85,0,.95,-6.3),Ud],[bx(.1,1.1,.8,0,-.85,-6.3),Ud]);
    A.push([cy(.055,.055,1.7,.12,4.2,1.35,7),ST],[bx(.12,.2,.16,.12,5.05,1.4),'#1a2026'],[cy(.045,.045,1.25,-.14,4,1,6),ST],[cy(.11,.11,.5,0,3.75,.35,8),Ud],[bx(.8,.12,.07,0,4.05,.35),ST],[cy(.02,.02,1.9,0,4.2,-.1,4),ST]);
    for(const z of[-2.4,-.9,3.9])A.push([cy(.3,.3,.09,0,1.66,z,12),'#3a454e']);for(const z of[-3.9,5.3])A.push([bx(.1,.2,.26,.3,1.6,z),ST],[bx(.1,.2,.26,-.3,1.6,z),ST]);
    const pr={p:[0,0,-7.55],k:'prop2'};A.push([new THREE.ConeGeometry(.2,.5,10).rotateX(-Math.PI/2).translate(0,0,-7.75),'#a9803a',pr]);for(let k=0;k<7;k++)A.push([new THREE.BoxGeometry(.26,.82,.05).rotateY(.6).translate(0,.5,0).rotateZ(k*Math.PI*2/7).translate(0,0,-7.55),'#b98d42',pr]);
    return A})(),
  // a destroyer: sharp raked bow, red boot-topping, a bridge with windows, raked funnel, mast, boats, rails, and two gun turrets that turn on their own
  gemi:(()=>{const G='#59636d',Gd='#3d464e',Gl='#8b959e',W='#c3cad0',K='#1b2126',MT='#4f5962',T1={p:[0,1.25,4.6],k:'tur'},T2={p:[0,1.25,-6.6],k:'tur2'},H=hullGeos(),A=[];
    // a block whose walls lean in: half widths at the foot and at the roof, z of the back and the front at the foot and at the roof
    const blk=(y0,y1,w0,w1,b0,f0,b1,f1)=>{const v=[[-w0,y0,b0],[w0,y0,b0],[w0,y0,f0],[-w0,y0,f0],[-w1,y1,b1],[w1,y1,b1],[w1,y1,f1],[-w1,y1,f1]],a=[];for(const[p,q,r,t]of[[3,2,6,7],[1,0,4,5],[2,1,5,6],[0,3,7,4],[7,6,5,4]])a.push(...v[p],...v[q],...v[r],...v[p],...v[r],...v[t]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.computeVertexNormals();return g};
    const tur=(z,sw,f)=>{const L=[[cy(1.12,1.2,.34,0,1.2,z,18),Gd,sw],[cy(1.02,1.1,.2,0,1.44,z,18),null,sw]],g=blk(1.5,2.32,.92,.62,-1.05,1.1,-.8,.45);if(f<0)g.rotateY(Math.PI);g.translate(0,0,z);L.push([g,Gl,sw],[bx(.5,.14,.5,.18,2.38,z-f*.35),Gd,sw]);
      for(const x of[-.32,.32])L.push([new THREE.CylinderGeometry(.19,.22,.7,10).rotateX(Math.PI/2).translate(x,1.9,z+f*1.05),Gd,sw],[new THREE.CylinderGeometry(.095,.14,2.3,10).rotateX(f*Math.PI/2).translate(x,1.9,z+f*2.35),'#2a3036',sw],[new THREE.CylinderGeometry(.14,.14,.22,10).rotateX(Math.PI/2).translate(x,1.9,z+f*3.5),K,sw]);return L};
    A.push([H.top,G],[H.boot,'#7a2a22'],[H.deck,'#6b5d4c']);
    // the guard rail: posts with two wires, following the edge of the deck
    for(const sd of[-1,1]){const P0=k=>{const z=-9.3+18.9*k/15;return[sd*(H.W(z)-.09),H.DY(z),z]};for(let k=0;k<=15;k++){const p=P0(k);A.push([bx(.045,.5,.045,p[0],p[1]+.25,p[2]),W])}
      for(let k=0;k<15;k++){const p=P0(k),q=P0(k+1),l=Math.hypot(q[0]-p[0],q[2]-p[2]);for(const h of[.26,.49])A.push([new THREE.BoxGeometry(.028,.028,l).rotateX(-Math.atan2(q[1]-p[1],l)).rotateY(Math.atan2(q[0]-p[0],q[2]-p[2])).translate((p[0]+q[0])/2,(p[1]+q[1])/2+h,(p[2]+q[2])/2),W])}
      for(let k=0;k<9;k++){const z=-7+k*1.6;A.push([new THREE.CylinderGeometry(.1,.1,.05,8).rotateZ(Math.PI/2).translate(sd*(H.W(z)+.005),H.DY(z)-.33,z),K])}
      for(const[z,w]of[[6.2,.24],[6.55,.24],[6.9,.1]])A.push([new THREE.BoxGeometry(.05,.34,w).rotateY(-sd*Math.atan2(H.W(z-.2)-H.W(z+.2),.4)).translate(sd*(H.W(z)*.995+.01),H.DY(z)-.42,z),W]);
      A.push([new THREE.BoxGeometry(.1,.42,.34).rotateY(-sd*.5).translate(sd*(H.W(9)*.99+.02),.98,9),K],[new THREE.BoxGeometry(.05,.04,1.1).rotateY(-sd*.1).translate(sd*.42,H.DY(8.3)+.03,8.35),K]);     // anchor in its hawse, chain on the deck
      A.push([new THREE.BoxGeometry(1.5,.34,.07).rotateY(sd*.55).translate(sd*.62,H.DY(6.9)+.17,6.75),Gl])}     // breakwater ahead of the gun
    A.push([cy(.17,.21,.34,0,H.DY(7.7)+.17,7.75,10),Gd],[bx(.22,.2,.22,-.62,H.DY(8.7)+.1,8.75),K],[bx(.22,.2,.22,.62,H.DY(8.7)+.1,8.75),K],[cy(.025,.03,1.1,0,H.DY(10)+.55,10.15,5),MT]);
    // the deckhouse, with doors, vents and portholes; on it the bridge, whose walls lean and whose windows run right round
    A.push([blk(.98,2.2,1.42,1.32,-5.1,2.75,-5,2.45),Gl],[bx(2.72,.07,7.6,0,2.22,-1.27),Gd]);
    for(const sd of[-1,1]){for(const z of[-4.2,.2])A.push([new THREE.BoxGeometry(.05,.86,.5).rotateZ(sd*.08).translate(sd*1.385,1.5,z),Gd]);for(const z of[-2.9,-2.2,-1.5,1.1,1.8])A.push([new THREE.CylinderGeometry(.11,.11,.05,9).rotateZ(Math.PI/2).translate(sd*1.37,1.72,z),K]);
      for(let k=0;k<3;k++)A.push([new THREE.CylinderGeometry(.17,.17,.56,10).rotateX(Math.PI/2).translate(sd*1.78,1.3,-2.7+k*.68),'#e6e2d6'],[bx(.3,.16,.1,sd*1.78,1.08,-2.7+k*.68),Gd])}
    A.push([blk(2.24,3.2,1.18,1.12,-.9,2.05,-.85,1.9),Gl],[blk(3.2,3.62,1.13,1.2,-.86,1.92,-.86,2.08),K],[blk(3.62,3.78,1.24,1.2,-.92,2.14,-.88,2.04),Gl],[bx(3.5,.08,.8,0,3.16,1),Gd]);
    for(let k=0;k<5;k++)A.push([new THREE.BoxGeometry(.05,.43,.05).rotateX(.36).translate(-.8+k*.4,3.41,2.02),Gl]);
    for(const sd of[-1,1]){for(const z of[-.3,.4,1.1])A.push([bx(.04,.42,.05,sd*1.185,3.41,z),Gl]);A.push([bx(.05,.4,.8,sd*1.73,3.38,1),Gl],[bx(.55,.4,.05,sd*1.47,3.38,1.4),Gl],[new THREE.CylinderGeometry(.14,.14,.16,10).rotateX(Math.PI/2).translate(sd*1.55,3.72,1.18),'#ffe9a0'],[cy(.03,.03,.24,sd*1.55,3.55,1.1,5),MT]);
      A.push([new THREE.CylinderGeometry(.36,.36,.05,8).rotateY(Math.PI/8).rotateX(Math.PI/2).rotateX(-.15).translate(sd*.62,2.72,2.0),'#a3abb2'])}
    A.push([cy(.34,.4,.3,0,3.93,1.05,12),Gd],[new THREE.SphereGeometry(.4,12,7,0,6.3,0,1.6).translate(0,4.08,1.05),W]);     // gun director
    // a tripod mast: three legs that meet, a lookout's platform, yards, the turning radar and the ensign at the top
    const rod=(a,b,r,c)=>{const v=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=v.length(),g=new THREE.CylinderGeometry(r*.8,r,l,6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize())).translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);A.push([g,c||MT])};
    rod([0,3.75,.1],[0,7,-.42],.09);rod([-.62,3.75,-.72],[0,6.3,-.36],.065);rod([.62,3.75,-.72],[0,6.3,-.36],.065);rod([-.42,4.6,-.62],[.42,4.6,-.62],.035);rod([0,7,-.42],[0,8.6,-.42],.045);
    A.push([bx(.9,.07,.75,0,5.6,-.3),Gd],[bx(2.5,.06,.06,0,6.55,-.42),MT],[bx(1.5,.05,.05,0,7.75,-.42),MT],[cy(.16,.18,.2,0,5.75,-.02,10),W],[bx(1.9,.1,.1,0,7.08,-.42),MT,{k:'radar',p:[0,7.08,-.42]}],[bx(1.75,.36,.05,0,7.26,-.36),Gd,{k:'radar',p:[0,7.08,-.42]}],[clothFlag(1.3,.75,0,8.25,-.46),null,{k:'flag',p:[0,8.25,-.46]}]);
    for(const x of[-1.15,1.15])A.push([cy(.018,.018,.9,x,7,-.42,4),MT]);
    // one raked funnel, oval, with the side's colour round it, a black cap and two pipes in its mouth
    const fu=(r0,r1,h,y,c)=>A.push([new THREE.CylinderGeometry(r1,r0,h,16).scale(.72,1,1.25).applyMatrix4(new THREE.Matrix4().makeShear(0,0,0,-.2,0,0)).translate(0,y,-2.35-(y-2.2)*.2),c]);
    A.push([blk(2.24,2.62,.82,.72,-3.35,-1.3,-3.2,-1.45),Gd]);fu(.8,.7,1.9,3.4,Gl);fu(.775,.755,.34,3.72,null);fu(.7,.72,.34,4.5,K);for(const z of[-.3,.3])A.push([cy(.17,.17,.3,0,4.74,-2.86+z,8),'#0d0f11']);
    // a boat on each side in its cradle, under a davit whose arm reaches over it
    for(const sd of[-1,1]){A.push([new THREE.CapsuleGeometry(.24,1.15,4,10).rotateX(Math.PI/2).scale(1,.8,1).translate(sd*1.06,2.6,-2.4),'#d8743a'],[bx(.34,.1,1.05,sd*1.06,2.76,-2.4),'#2b3036']);for(const z of[-2.85,-1.95])A.push([bx(.42,.2,.08,sd*1.06,2.36,z),Gd]);A.push([cy(.05,.06,1.2,sd*.98,2.84,-1.32,6),MT]);rod([sd*.98,3.42,-1.32],[sd*1.2,3.62,-2.15],.04);A.push([cy(.012,.012,.72,sd*1.2,3.27,-2.15,3),K])}
    // missile canisters, crossed over the deckhouse roof behind the funnel, and the close-in gun looking aft
    for(const sd of[-1,1]){for(const o of[0,.34])A.push([new THREE.CylinderGeometry(.15,.15,1.5,10).rotateZ(Math.PI/2-sd*.26).translate(0,2.62+(sd>0?0:.02),-3.72-(sd>0?0:.38)-o*0).translate(0,o?.3:0,0),'#76808a'])}
    A.push([bx(.7,.2,.8,0,2.34,-3.9),Gd],[cy(.3,.36,.26,0,2.36,-4.65,12),Gd],[cy(.2,.22,.52,0,2.72,-4.65,10),W],[new THREE.SphereGeometry(.21,10,8).translate(0,3,-4.65),W],[new THREE.CylinderGeometry(.045,.045,.62,6).rotateX(Math.PI/2).translate(0,2.72,-5.12),K]);
    A.push(...tur(4.6,T1,1),...tur(-6.6,T2,-1));
    // the quarterdeck: bollards, a hatch, smoke floats against the rail
    for(const sd of[-1,1]){A.push([bx(.2,.2,.2,sd*1.2,1.1,-9.1),K]);for(let k=0;k<3;k++)A.push([cy(.15,.15,.3,sd*1.45,1.15,-8.6+k*.36,9),'#2a2f33'])}A.push([bx(.8,.1,.7,0,1.05,-8.85),Gd]);
    return A})(),
  // a twin-engined bomber: a smooth tapered fuselage with a glazed nose and a cockpit canopy, tapered wings with a little dihedral,
  // two engines with spinners and three-bladed propellers, twin tail fins, a dorsal gun turret, a tail gunner's glass and the wheels
  ucak:(()=>{const OL='#343c2a',OM='#3f4832',UN='#6f786b',GL='#9fd4f2',MT='#3a3d40',ST='#7c858c',A=[];
    // the fuselage in two tones: olive drab above, pale grey-green below, like the real thing
    const prof=[[0,-5.9],[.32,-5.6],[.55,-4.4],[.82,-2.4],[1,0],[1,2.6],[.92,3.9],[.7,4.9],[.38,5.55],[0,5.75]].map(([r,y])=>new THREE.Vector2(r,y));
    A.push([new THREE.LatheGeometry(prof,12,Math.PI/2,Math.PI).rotateX(Math.PI/2),OL],[new THREE.LatheGeometry(prof,12,-Math.PI/2,Math.PI).rotateX(Math.PI/2),UN]);
    A.push([new THREE.SphereGeometry(.72,16,10,0,6.283,0,1.4).rotateX(Math.PI/2).scale(1,1,.9).translate(0,0,5.05),GL]);     // the glazed nose
    A.push([new THREE.SphereGeometry(.62,14,8,0,6.283,0,1.5).scale(.9,.7,1.8).translate(0,.72,2.9),GL],[new THREE.CylinderGeometry(.05,.05,1.6,6).rotateX(Math.PI/2).translate(0,1.16,2.9),MT],[new THREE.TorusGeometry(.55,.035,4,12,Math.PI).translate(0,.7,2.4),MT],[new THREE.TorusGeometry(.55,.035,4,12,Math.PI).translate(0,.7,3.4),MT]);     // cockpit canopy and its frame
    const wing=(sd,span,root,tip,y,z,dih,col,th)=>{const s=new THREE.Shape();s.moveTo(0,-root/2);s.lineTo(sd*span,-tip/2+.35);s.lineTo(sd*span,tip/2+.35);s.lineTo(0,root/2);s.closePath();     // drawn on its own side, not mirrored, so both wings face the light
      const g=new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:false}).rotateX(Math.PI/2).translate(0,th/2,0).rotateZ(sd*dih);return[g.translate(sd*.75,y,z),col]};
    for(const sd of[-1,1]){A.push(wing(sd,7.2,3,1.35,-.17,.6,.06,OM,.2),wing(sd,7.2,2.96,1.31,-.29,.6,.06,UN,.04));     // wings: olive on top, pale underneath
      A.push([new THREE.CylinderGeometry(.62,.62,.03,18).translate(sd*5.6,.2,.95),'#f1ede2'],[new THREE.CylinderGeometry(.42,.42,.04,18).translate(sd*5.6,.21,.95),null]);     // a roundel in the team colour on each wing
      A.push(wing(sd,2.9,1.6,.9,.15,-5.1,0,OM,.16))}     // tailplane
    for(const sd of[-1,1]){const f=new THREE.Shape();f.moveTo(-.8,0);f.lineTo(.6,0);f.lineTo(.35,1.9);f.lineTo(-.35,1.9);f.closePath();
      A.push([new THREE.ExtrudeGeometry(f,{depth:.14,bevelEnabled:false}).rotateY(Math.PI/2).translate(sd*3.6-.07,.15,-5.1),OL],[bx(.16,.5,.95,sd*3.6,1.55,-5.15),null])}     // twin fins, their tops in the team colour
    for(const sd of[-1,1]){const x=sd*3.1;
      A.push([new THREE.CylinderGeometry(.5,.62,3.4,14).rotateX(Math.PI/2).translate(x,-.25,1.2),OL],[new THREE.CylinderGeometry(.63,.63,.4,14).rotateX(Math.PI/2).translate(x,-.25,2.82),ST],
        [new THREE.ConeGeometry(.36,.75,12).rotateX(Math.PI/2).translate(x,-.25,3.4),null],[new THREE.CylinderGeometry(.18,.3,1,8).rotateX(Math.PI/2).translate(x,-.25,-.95),OL],
        [new THREE.CylinderGeometry(.07,.07,.9,6).rotateX(Math.PI/2).translate(x+sd*.55,-.35,1.7),MT]);     // nacelle, metal cowl ring, spinner in the team colour, exhaust
      const pr={p:[x,-.25,3.15],k:'prop'};for(let k=0;k<3;k++){const a=k*Math.PI*2/3;A.push([new THREE.BoxGeometry(.24,1.7,.07).translate(0,.95,0).rotateZ(a).translate(x,-.25,3.15),'#26282a',pr],[new THREE.BoxGeometry(.25,.18,.08).translate(0,1.72,0).rotateZ(a).translate(x,-.25,3.15),'#d8b23a',pr])}     // three-bladed propellers with yellow tips
      A.push([cy(.06,.06,1.1,x,-1.2,1.4,6),MT],[new THREE.CylinderGeometry(.34,.34,.24,14).rotateZ(Math.PI/2).translate(x,-1.75,1.4),'#1a1a1a'],[new THREE.CylinderGeometry(.16,.16,.26,10).rotateZ(Math.PI/2).translate(x,-1.75,1.4),ST])}     // the main wheels under the engines
    A.push([new THREE.CylinderGeometry(.16,.16,.12,10).rotateZ(Math.PI/2).translate(0,-.55,-5),'#1a1a1a']);
    A.push([new THREE.SphereGeometry(.5,14,8,0,6.283,0,1.5).translate(0,.85,.2),GL],[cy(.5,.55,.25,0,.82,.2,14),OL]);for(const sd of[-1,1])A.push([new THREE.CylinderGeometry(.04,.04,1.3,6).rotateX(Math.PI/2).translate(sd*.14,1.05,-.6),MT]);     // dorsal turret and its guns
    A.push([new THREE.SphereGeometry(.34,12,8).scale(1,1,1.3).translate(0,.12,-5.75),GL],[cy(.03,.02,.9,0,1.2,-1.6,4),MT]);     // tail gunner, radio mast
    A.push([new THREE.CylinderGeometry(.84,.84,.45,18,1,true).rotateX(Math.PI/2).translate(0,0,-2.6),null]);     // team band round the fuselage
    A.push([bx(1.1,.3,2.4,0,-.86,.4),UN],[bx(.9,.08,2.1,0,-1.02,.4),MT]);     // bomb bay
    return A})(),
  // a ballistic missile: a pale body with an ogive nose in the team colour, a black-and-white roll pattern, small canards, four swept tail fins and the glowing nozzle
  fuze:(()=>{const N=32,A=[[new THREE.CylinderGeometry(.5,.5,4.4,N).rotateX(1.57),'#e9ecef'],     // a smooth white body with an ogive nose in the side's colour, a dark seeker tip, black roll bands, a cable raceway, swept tail fins and canards
      [new THREE.LatheGeometry([...Array(13)].map((_,k)=>{const t=k/12;return new THREE.Vector2(.5*Math.sqrt(Math.max(0,1-t*t))*(1-.04*t),t*2)}),N).rotateX(1.57).translate(0,0,2.2),null],
      [new THREE.SphereGeometry(.12,12,8).translate(0,0,4.15),'#1c2a36'],[new THREE.CylinderGeometry(.515,.515,.22,N).rotateX(1.57).translate(0,0,1.3),'#1a1d21'],[new THREE.CylinderGeometry(.515,.515,.22,N).rotateX(1.57).translate(0,0,-.6),'#1a1d21'],
      [new THREE.CylinderGeometry(.51,.51,.5,N).rotateX(1.57).translate(0,0,.35),null],[new THREE.BoxGeometry(.14,.1,3.6).translate(0,.52,.1),'#b8bec4'],
      [new THREE.CylinderGeometry(.46,.34,.55,20).rotateX(1.57).translate(0,0,-2.45),'#3a3f45'],[new THREE.CylinderGeometry(.3,.3,.08,20).rotateX(1.57).translate(0,0,-2.74),'#111'],
      [new THREE.ConeGeometry(.34,1.8,14).rotateX(-1.57).translate(0,0,-3.6),'#ff9a30'],[new THREE.ConeGeometry(.2,1.2,12).rotateX(-1.57).translate(0,0,-3.3),'#fff3c0']];
    for(let k=0;k<4;k++){const a=k*Math.PI/2+Math.PI/4;const f=new THREE.BoxGeometry(.06,.95,1.3);f.translate(0,.95,0);const v=f.attributes.position;for(let i=0;i<v.count;i++)if(v.getY(i)>1)v.setZ(i,v.getZ(i)-.6);f.rotateZ(a).translate(0,0,-1.75);A.push([f,'#59626c']);
      const c=new THREE.BoxGeometry(.05,.42,.5);c.translate(0,.68,0);const w=c.attributes.position;for(let i=0;i<w.count;i++)if(w.getY(i)>.8)w.setZ(i,w.getZ(i)-.18);c.rotateZ(a).translate(0,0,1.75);A.push([c,'#59626c'])}
    return A})()
};
// faces, capes, belts and harness: small details so the figures read as people, not pegs
{const sl=(r,x,y,z)=>new THREE.SphereGeometry(r,6,4).translate(x,y,z),EYE='#1c1712',GOLDC='#d9b34a';
  const face=(y,z,sk)=>[[sl(.05,-.12,y,z),EYE],[sl(.05,.12,y,z),EYE],[bx(.07,.13,.1,0,y-.1,z+.03),sk||SKIN],[bx(.2,.035,.04,0,y-.22,z-.02),'#9a5a48']];
  }
// one shared material for every unit part: fixed colours ride in the vertices, team parts take the instance colour
const UNIT_M=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.7,vertexColors:true});
UNIT_M.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aTeam;').replace('#include <color_vertex>',THREE.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;','vColor.rgb *= mix(vec3(1.0),instanceColor.rgb,aTeam);'))};
UNIT_M.customProgramCacheKey=()=>'unitTeam';
const IM={};
function buildUnits(){
  const c=new THREE.Color();
  for(const k of UKEYS){
    const groups=new Map();      // parts that move together are drawn together
    for(const[geo,col,swing]of PARTS[k]){const key=swing?JSON.stringify(swing):'';let g=groups.get(key);if(!g)groups.set(key,g={swing:swing||null,list:[]});g.list.push([geo,col])}
    IM[k]=[...groups.values()].map(({swing,list})=>{
      let n=0;const ng=list.map(([geo,col])=>{const q=geo.index?geo.toNonIndexed():geo;n+=q.attributes.position.count;return[q,col]});
      const P3=new Float32Array(n*3),N3=new Float32Array(n*3),C3=new Float32Array(n*3),T1=new Float32Array(n);let o=0;
      for(const[q,col]of ng){const cnt=q.attributes.position.count;P3.set(q.attributes.position.array,o*3);N3.set(q.attributes.normal.array,o*3);c.set(col||'#ffffff');
        for(let i=0;i<cnt;i++){C3[(o+i)*3]=c.r;C3[(o+i)*3+1]=c.g;C3[(o+i)*3+2]=c.b;T1[o+i]=col?0:1}o+=cnt}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P3,3));g.setAttribute('normal',new THREE.BufferAttribute(N3,3));g.setAttribute('color',new THREE.BufferAttribute(C3,3));g.setAttribute('aTeam',new THREE.BufferAttribute(T1,1));
      const m=new THREE.InstancedMesh(g,UNIT_M,CAP);m.castShadow=k!=='balon'&&k!=='ucak';     // fliers get a soft shadow right under them instead of a long one far off across the ground
      m.frustumCulled=false;m.count=0;m.visible=false;m.userData.swing=swing;
      m.setColorAt(0,c.set('#fff'));scene.add(m);return m})}
}
// ---- real 3D characters (KayKit, CC0) and an animated horse (three.js, MIT): their animations are baked into frames
// offline (model/*.bin), so each frame is one instanced mesh and hundreds of soldiers still cost only a few draw calls.
// Until they load (or if they cannot) the old figures are used; far away the old light figures take over again (LOD).
const BTHROW=new Map(),BOFF=new Map();
const CHR={},CHR_CAP=200,CHR_FAR=175;let curId=0,chrOn=true,curSY=1;
const CHR_DEF={dalgic:{tex:'rogue'},isci:{tex:'barbarian'},balonci:{tex:'knight'}};     // no more knights, horses or bows: their models are not even loaded
// a soft warm rim of light round every figure, so they stand out from the ground like painted miniatures
const RIM='{float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);outgoingLight+=rim*.38*vec3(1.,.93,.8)*(.5+.5*diffuseColor.rgb);outgoingLight=mix(vec3(dot(outgoingLight,vec3(.299,.587,.114))),outgoingLight,1.12);}\n';
function chrMat(tex,cut){const m=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.72,metalness:.05,vertexColors:!tex});
  if(tex){const t=new THREE.TextureLoader().load('model/'+tex+'_texture.png?v='+VER);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;m.map=t}
  if(tex)m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aTeam;varying float vTeam;varying vec3 vTint;varying float vOY;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTeam=min(aTeam,1.);vOY=position.y;if(aTeam>1.5)transformed*=0.;\n#ifdef USE_INSTANCING_COLOR\nvTint=instanceColor.rgb;\n#else\nvTint=vec3(1.);\n#endif\n');
    sh.fragmentShader=sh.fragmentShader.replace('void main() {','void main() {'+(cut?'\nif(vOY<.62)discard;':'')).replace('#include <common>','#include <common>\nvarying float vTeam;varying vec3 vTint;varying float vOY;').replace('#include <color_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,.25)*vTint*1.9,vTeam);').replace('#include <opaque_fragment>',RIM+'#include <opaque_fragment>')};     // only the cloak takes the team colour
  m.customProgramCacheKey=()=>cut?'chr5-cut':'chr5';return m}
// one static model (KayKit nature, CC0) from the same baked format: first frame only
async function loadGeo(key){const r=await fetch('model/'+key+'.bin?v='+VER);if(!r.ok)throw new Error(key);const buf=await r.arrayBuffer(),dv=new DataView(buf),jl=dv.getUint32(0,true),pad=a=>a+((4-a%4)%4);
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,jl)));let o=4+pad(jl);const nv=h.nv;const IA=h.big?new Uint32Array(buf,o,h.ni):new Uint16Array(buf,o,h.ni);o+=pad(IA.byteLength);const UV=new Float32Array(buf,o,nv*2);o+=UV.byteLength;o+=pad(nv);if(h.hasCol)o+=pad(nv*3);
  const a=new Int16Array(buf,o,nv*3),P3=new Float32Array(nv*3);for(let i=0;i<P3.length;i++)P3[i]=a[i]*h.q;const g=new THREE.BufferGeometry();g.setIndex(new THREE.BufferAttribute(new (h.big?Uint32Array:Uint16Array)(IA),1));g.setAttribute('position',new THREE.BufferAttribute(P3,3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(UV),2));g.computeVertexNormals();g.computeBoundingSphere();return g}
// swap the hand-built trees and rocks for the modelled ones once they have loaded (the old ones stay if anything fails)
async function nicerProps(){try{const[pi,br]=await Promise.all(['t_pine','t_broad'].map(loadGeo));
  const t=new THREE.TextureLoader().load('model/hexagons_medieval.png?v='+VER);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;const M=new THREE.MeshStandardMaterial({map:t,roughness:.85});
  const set=(k,g)=>{const ms=PROPM[k];if(!ms)return;ms[ms.length-1].geometry=g;ms[ms.length-1].material=M;for(let i=0;i<ms.length-1;i++)ms[i].visible=false;if(FALLM[k])FALLM[k].forEach((f,i)=>{f.geometry=ms[i].geometry;f.material=ms[i].material;f.visible=i===ms.length-1&&f.count>0})};
  set('pine',pi);set('pine2',pi);set('broad',br)}catch(e){console.warn('props',e)}}
// the rifle in a frogman's (or a marksman's) hands: the baked model only had a plain stick of a gun, so we find where that stick lies in
// every frame (its two barrel ends and its stock) and draw a real rifle there: stock, receiver, curved magazine, grip, handguard, barrel, sights, a small scope
function rifleFrame(P3){const cen=(a,b)=>{let x=0,y=0,z=0;for(let i=a;i<=b;i++){x+=P3[i*3];y+=P3[i*3+1];z+=P3[i*3+2]}const n=b-a+1;return new THREE.Vector3(x/n,y/n,z/n)};
  const M=cen(3218,3238),R=cen(3239,3259),S=cen(3260,3331),Z=M.clone().sub(R).normalize(),d=S.clone().sub(R),Y=d.sub(Z.clone().multiplyScalar(d.dot(Z))).normalize().negate(),X=new THREE.Vector3().crossVectors(Y,Z).normalize();
  return new THREE.Matrix4().makeBasis(X,Y,Z).setPosition(R)}
// the frogman's diving kit: an air bottle on his back and a mask over his eyes. The model has no bones to hang them on, so the parts of
// the mesh they sit on (torso, hood, belt buckle) are found once, and where those parts are in each frame tells us where the kit goes
function bodyParts(IA,nv){const par=new Int32Array(nv);for(let i=0;i<nv;i++)par[i]=i;const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
  for(let t=0;t<IA.length;t+=3){const a=f(IA[t]),b=f(IA[t+1]),c=f(IA[t+2]);par[b]=a;par[f(c)]=a}
  const grp=v=>{const r=f(v),o=[];for(let i=0;i<nv;i++)if(f(i)===r)o.push(i);return o};return{T:grp(1725),H:grp(2288),B:grp(1889)}}
function bodyFrame(P3,BC){const cen=L=>{const v=new THREE.Vector3();for(const i of L)v.add(new THREE.Vector3(P3[i*3],P3[i*3+1],P3[i*3+2]));return v.multiplyScalar(1/L.length)};
  const T=cen(BC.T),H=cen(BC.H),B=cen(BC.B),Y=H.clone().sub(T).normalize(),f=B.clone().sub(T),Z=f.sub(Y.clone().multiplyScalar(f.dot(Y))).normalize(),X=new THREE.Vector3().crossVectors(Y,Z).normalize();
  return new THREE.Matrix4().makeBasis(X,Y,Z).setPosition(T)}
let KIT=null,OKP=.42;
function kitMesh(){if(KIT)return;const A=[],add=(g,c)=>A.push([g,c]);
  for(const sx of[-.13,.13]){add(new THREE.CylinderGeometry(.12,.12,.62,10).translate(sx,.05,-.36),'#e0b829');add(new THREE.SphereGeometry(.12,10,6,0,6.3,0,1.6).translate(sx,.36,-.36),'#e0b829')}     // twin air bottles
  add(new THREE.CylinderGeometry(.05,.05,.12,8).translate(0,.44,-.36),'#59626c');add(new THREE.BoxGeometry(.34,.08,.06).translate(0,-.2,-.3),'#222');add(new THREE.BoxGeometry(.06,.6,.05).translate(-.2,.05,-.25),'#222');add(new THREE.BoxGeometry(.06,.6,.05).translate(.2,.05,-.25),'#222');     // valve and harness
  add(new THREE.TorusGeometry(.16,.025,6,12,Math.PI).rotateZ(Math.PI/2).rotateY(Math.PI/2).translate(.12,.52,-.2),'#222');     // the hose over his shoulder
  add(new THREE.BoxGeometry(.4,.16,.08).translate(0,.72,.3),'#16191c');add(new THREE.BoxGeometry(.34,.11,.02).translate(0,.72,.345),'#7fd4ff');add(new THREE.CylinderGeometry(.03,.03,.42,6).translate(.2,.84,.24),'#e0b829');     // mask with its glass, and a snorkel
  let n=0;const ng=A.map(([g,c])=>{const q=g.toNonIndexed();n+=q.attributes.position.count;return[q,c]});const P3=new Float32Array(n*3),N3=new Float32Array(n*3),C3=new Float32Array(n*3),c=new THREE.Color();let o=0;
  for(const[q,col]of ng){const k=q.attributes.position.count;P3.set(q.attributes.position.array,o*3);N3.set(q.attributes.normal.array,o*3);c.set(col);for(let i=0;i<k;i++){C3[(o+i)*3]=c.r;C3[(o+i)*3+1]=c.g;C3[(o+i)*3+2]=c.b}o+=k}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P3,3));g.setAttribute('normal',new THREE.BufferAttribute(N3,3));g.setAttribute('color',new THREE.BufferAttribute(C3,3));
  KIT=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.3}),CHR_CAP);KIT.castShadow=true;KIT.frustumCulled=false;KIT.count=0;KIT.userData.n=0;scene.add(KIT)}
let RIFLE=null;const rM=new THREE.Matrix4();
function rifleMesh(){if(RIFLE)return;const A=[],MT='#2b2e32',PL='#17181a',MG='#3b352b',add=(g,c)=>A.push([g,c]);
  add(new THREE.BoxGeometry(.09,.2,.62).rotateX(.08).translate(0,-.07,-.36),PL);add(new THREE.BoxGeometry(.1,.26,.08).translate(0,-.1,-.68),'#0e0f10');     // stock and butt pad
  add(new THREE.BoxGeometry(.11,.15,.56).translate(0,-.01,.24),MT);add(new THREE.BoxGeometry(.07,.2,.09).rotateX(-.35).translate(0,-.16,.1),PL);     // receiver, pistol grip
  add(new THREE.BoxGeometry(.07,.3,.12).rotateX(.32).translate(0,-.22,.42),MG);     // the curved magazine
  add(new THREE.BoxGeometry(.11,.12,.44).translate(0,-.02,.74),PL);add(new THREE.CylinderGeometry(.024,.024,.62,8).rotateX(Math.PI/2).translate(0,.01,1.2),MT);     // handguard and barrel
  add(new THREE.CylinderGeometry(.04,.04,.12,8).rotateX(Math.PI/2).translate(0,.01,1.52),'#111');add(new THREE.BoxGeometry(.02,.09,.03).translate(0,.08,1.36),MT);     // muzzle brake, front sight
  add(new THREE.CylinderGeometry(.045,.045,.3,10).rotateX(Math.PI/2).translate(0,.13,.28),'#101113');add(new THREE.CylinderGeometry(.05,.05,.03,10).rotateX(Math.PI/2).translate(0,.13,.44),'#2f6f8f');add(new THREE.BoxGeometry(.06,.04,.14).translate(0,.08,.28),MT);     // a small scope on its mount
  add(new THREE.BoxGeometry(.012,.04,.5).translate(.06,-.06,-.1),'#3a3f45');     // sling
  let n=0;const ng=A.map(([g,c])=>{const q=g.toNonIndexed();n+=q.attributes.position.count;return[q,c]});const P3=new Float32Array(n*3),N3=new Float32Array(n*3),C3=new Float32Array(n*3),c=new THREE.Color();let o=0;
  for(const[q,col]of ng){const k=q.attributes.position.count;P3.set(q.attributes.position.array,o*3);N3.set(q.attributes.normal.array,o*3);c.set(col);for(let i=0;i<k;i++){C3[(o+i)*3]=c.r;C3[(o+i)*3+1]=c.g;C3[(o+i)*3+2]=c.b}o+=k}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P3,3));g.setAttribute('normal',new THREE.BufferAttribute(N3,3));g.setAttribute('color',new THREE.BufferAttribute(C3,3));
  g.translate(0,.16,-.1);g.scale(.55,.55,.55);g.translate(0,-.16,.1);     // scaled about the grip, so it stays in his hand
  RIFLE=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.45}),CHR_CAP*2);RIFLE.castShadow=true;RIFLE.frustumCulled=false;RIFLE.count=0;RIFLE.userData.n=0;scene.add(RIFLE)}
async function loadChr(key){try{
  const r=await fetch('model/'+(key==='binici'?'binici_m':key==='okcu'?'m_okcu':key)+'.bin?v='+VER);if(!r.ok)return;const buf=await r.arrayBuffer(),dv=new DataView(buf),jl=dv.getUint32(0,true),pad=a=>a+((4-a%4)%4);
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,jl)));let o=4+pad(jl);const nv=h.nv;
  const IA=h.big?new Uint32Array(buf,o,h.ni):new Uint16Array(buf,o,h.ni);o+=pad(IA.byteLength);const UV=new Float32Array(buf,o,nv*2);o+=UV.byteLength;const TM=new Uint8Array(buf,o,nv);o+=pad(nv);
  let CL=null;if(h.hasCol){CL=new Uint8Array(buf,o,nv*3);o+=pad(nv*3)}
  const RIF=key==='dalgic'&&nv===3384,TMf=Float32Array.from(TM);if(RIF)for(let i=3196;i<nv;i++)TMf[i]=2;
  const iA=new THREE.BufferAttribute(new (h.big?Uint32Array:Uint16Array)(IA),1),uvA=new THREE.BufferAttribute(new Float32Array(UV),2),tA=new THREE.BufferAttribute(TMf,1),cA=CL?new THREE.BufferAttribute(Float32Array.from(CL,v=>v/255),3):null;
  const mat=chrMat(CHR_DEF[key].tex,key==='binici'),clips={},gunM=RIF?{}:null,bodyM=RIF?{}:null,BC=RIF?bodyParts(IA,nv):null;
  for(const k of h.order){const c=h.clips[k],ms=[];if(gunM){gunM[k]=[];bodyM[k]=[]}for(let f=0;f<c.n;f++){const a=new Int16Array(buf,o,nv*3);o+=pad(nv*6);const P3=new Float32Array(nv*3);for(let i=0;i<P3.length;i++)P3[i]=a[i]*h.q;if(gunM){gunM[k].push(rifleFrame(P3));bodyM[k].push(bodyFrame(P3,BC))}
      const g=new THREE.BufferGeometry();g.setIndex(iA);g.setAttribute('position',new THREE.BufferAttribute(P3,3));g.setAttribute('uv',uvA);g.setAttribute('aTeam',tA);if(cA)g.setAttribute('color',cA);g.computeVertexNormals();g.computeBoundingSphere();
      const m=new THREE.InstancedMesh(g,mat,CHR_CAP);m.castShadow=true;m.receiveShadow=false;m.frustumCulled=false;m.count=0;m.visible=false;m.setColorAt(0,new THREE.Color('#fff'));m.userData.n=0;scene.add(m);ms.push(m)}
    clips[k]=ms}
  const foot={};if(key==='okcu')for(const k in clips){let mn=1e9;for(const m of clips[k]){const p=m.geometry.attributes.position.array;for(let i=1;i<p.length;i+=3)if(p[i]<mn)mn=p[i]}foot[k]=mn}     // this model stands a little above its own origin
  CHR[key]={clips,ok:true,foot,gunM,bodyM};if(gunM){rifleMesh();kitMesh()}}catch(e){console.warn('model',key,e)}}
let HZ=null;
function loadChars(){for(const k of Object.keys(CHR_DEF))loadChr(k)}
// ---- our own horse, modelled here in code (no outside files): a smooth body, arched neck, long head, mane and tail, and four jointed legs.
// A gallop cycle and a resting pose are baked into frames like the soldiers.
function horseGeo(ph,run){
  let keep=0;const parts=[],col=new THREE.Color(),V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const put=(g,c,kp)=>{if(!g.attributes.normal)g.computeVertexNormals();g=g.index?g.toNonIndexed():g;col.set(c);kp=kp??keep;const n=g.attributes.position.count,C=new Float32Array(n*4);for(let i=0;i<n;i++){C[i*4]=col.r;C[i*4+1]=col.g;C[i*4+2]=col.b;C[i*4+3]=kp}g.setAttribute('color',new THREE.BufferAttribute(C,4));g.deleteAttribute('uv');parts.push(g)};
  const limb=(a,b,r0,r1,c,sg=8)=>{const d=b.clone().sub(a),L=d.length(),g=new THREE.CylinderGeometry(r1,r0,L,sg,1);g.translate(0,L/2,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate(a.x,a.y,a.z);put(g,c);const j=new THREE.SphereGeometry(r1*1.02,sg,5);j.translate(b.x,b.y,b.z);put(j,c)};
  const blob=(x,y,z,sx,sy,sz,c,rx=0)=>{const g=new THREE.SphereGeometry(1,16,12);g.scale(sx,sy,sz);if(rx)g.rotateX(rx);g.translate(x,y,z);put(g,c)};
  const COAT='#ffffff',DK='#2a1c12',HOOF='#1b1714',LIGHT='#f2ece2',PT='#5a4a40';     // PT: the darker 'points' of the lower legs     // the coat colour comes from each horse's own tint
  const T=ph*Math.PI*2,bob=run?Math.sin(T*2)*.06:0,pit=run?Math.sin(T*2+.6)*.035:0;
  const Y=y=>y+bob;
  // a smooth tube along a path, with an elliptical section at every point (side half-width rx, other half-depth ry): one continuous skin, no lumps
  const tube=(pts,rad,c,seg=14,side=V(1,0,0))=>{const n=pts.length,P=[],I=[];for(let i=0;i<n;i++){const t=pts[Math.min(n-1,i+1)].clone().sub(pts[Math.max(0,i-1)]).normalize(),sd=side.clone().sub(t.clone().multiplyScalar(side.dot(t))).normalize(),nm=V(0,0,0).crossVectors(sd,t).normalize();
      for(let k=0;k<=seg;k++){const a=k/seg*Math.PI*2,[rx,ry,ry2]=rad[i],q=pts[i].clone().addScaledVector(sd,Math.cos(a)*rx).addScaledVector(nm,Math.sin(a)*(Math.sin(a)>0?ry:(ry2??ry)));P.push(q.x,q.y,q.z)}}
    for(let i=0;i<n-1;i++)for(let k=0;k<seg;k++){const a=i*(seg+1)+k,b=a+seg+1;I.push(a,b,a+1,a+1,b,b+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();put(g,c);
    if(c===COAT){const q=parts[parts.length-1],N=q.attributes.normal,C=q.attributes.color;for(let k=0;k<C.count;k++){const ny=N.getY(k),sh=.8+.2*Math.min(1,Math.max(0,.5-ny*.6))+.05*Math.sin(q.attributes.position.getX(k)*9+q.attributes.position.getZ(k)*7);C.setXYZ(k,C.getX(k)*sh,C.getY(k)*sh,C.getZ(k)*sh)}}};     // a coat darker along the back, paler under the belly, faintly dappled
  // body: one loft from the dock of the tail to the breast. Sections: z, centre height, half width, half height above, half height below
  {const S=[[-1.7,2.03,.05,.05,.05],[-1.62,2.06,.26,.24,.3],[-1.47,2.08,.42,.37,.46],[-1.2,2.09,.51,.43,.56],[-.88,2.04,.5,.4,.5],[-.45,1.98,.48,.37,.56],[0,1.97,.5,.39,.63],[.45,2.02,.53,.43,.69],[.85,2.1,.5,.48,.67],[1.1,2.13,.44,.48,.6],[1.3,2.06,.36,.41,.5],[1.45,1.97,.2,.22,.3],[1.52,1.95,.04,.04,.04]];
    const pts=S.map(([z,y])=>{const k=Math.cos(z*1.2)*pit*0;return V(0,Y(y+z*pit*-1),z)}),br=run?1:1+Math.sin(T)*.03,rad=S.map(([,,rx,ru,rd])=>[rx*br,ru,rd*br]);     // at rest the barrel swells and settles with each breath
    // a loft along z: section 'up' is +y, so the path frame is built with side = x
    tube(pts,rad,COAT,30);
    // shoulder and haunch muscle under the coat, so the body isn't a plain barrel
    for(const sd of[-1,1]){const sh=new THREE.SphereGeometry(1,14,10);sh.scale(.16,.46,.3);sh.rotateX(-.35);sh.translate(sd*.36,Y(2.0),.95);put(sh,COAT);const hq=new THREE.SphereGeometry(1,14,10);hq.scale(.2,.44,.42);hq.rotateX(.25);hq.translate(sd*.33,Y(1.98),-1.15);put(hq,COAT)}}
  // the neck sweeps up from the withers and arches forward; the head hangs from the poll, deep at the cheek, long to a soft muzzle
  const nk=run?.09*Math.sin(T*2+1.2):-.24*Math.max(0,Math.sin(T))**2+.05*Math.sin(T*3)+.02,poll=V(0,Y(2.88+nk),1.98+nk*.4);
  {const N=[[V(0,Y(2.05),.95),.4,.62],[V(0,Y(2.34),1.33),.31,.48],[V(0,Y(2.58+nk*.5),1.66+nk*.2),.22,.34],[V(0,Y(2.8+nk),1.88+nk*.35),.17,.25],[poll,.15,.2]];tube(N.map(a=>a[0]),N.map(a=>[a[1],a[2]*.8,a[2]*1.1]),COAT,16)}
  {const hd=V(0,-.62,.62).normalize(),H=[[0,.15,.2],[.12,.17,.25],[.3,.15,.24],[.5,.12,.18],[.68,.1,.14],[.82,.1,.13],[.9,.07,.08],[.94,.02,.02]].map(([t,rx,ry])=>[poll.clone().add(V(0,.04,.02)).addScaledVector(hd,t),rx,ry]);
    tube(H.map(a=>a[0]),H.map(a=>[a[1],a[2]*.85,a[2]*1.05]),COAT,14);
    const jaw=new THREE.SphereGeometry(1,14,10);jaw.scale(.15,.16,.19);jaw.translate(0,poll.y-.2,poll.z+.02);put(jaw,COAT);
    const mz=poll.clone().addScaledVector(hd,.86),mzG=new THREE.SphereGeometry(1,12,8);mzG.scale(.11,.1,.12);mzG.translate(mz.x,mz.y-.01,mz.z+.02);put(mzG,'#c9bdb0');
    for(const sd of[-1,1]){const ns=new THREE.SphereGeometry(.03,6,4);ns.translate(sd*.06,mz.y+.02,mz.z+.1);put(ns,DK);const ey=new THREE.SphereGeometry(.04,8,6);ey.translate(sd*.15,poll.y-.08,poll.z+.18);put(ey,'#0d0b0a');
      const ear=new THREE.ConeGeometry(.05,.22,6);ear.rotateX(-.2);ear.rotateZ(-sd*.18);ear.translate(sd*.08,poll.y+.2,poll.z-.02);put(ear,COAT)}
    // mane: a crest of hair along the top of the neck, falling to one side, and a forelock
    const M=[];for(let k=0;k<=6;k++){const t=k/6,p=V(0,Y(2.32+t*.52+nk*t),1.12+t*.8+nk*.3*t);M.push([p.clone().add(V(.04,.06,-.05)),.05,.09])}tube(M.map(a=>a[0]),M.map(a=>[a[1],a[2]]),DK,6);
    const fl=new THREE.BoxGeometry(.12,.22,.05);fl.rotateX(.5);fl.translate(0,poll.y+.02,poll.z+.18);put(fl,DK)}
  // tail: a full switch of hair from the dock, swinging as the horse moves
  {const sw=run?Math.sin(T*2)*.18:Math.sin(T*2)*.28,lift=run?.35:0,TT=[[0,1.98,-1.6,.1],[sw*.2,1.92+lift*.2,-1.78-lift*.15,.13],[sw*.5,1.6+lift*.4,-1.92-lift*.3,.16],[sw*.8,1.2+lift*.55,-1.98-lift*.45,.15],[sw,.8+lift*.7,-1.95-lift*.55,.08],[sw*1.1,.6+lift*.75,-1.9-lift*.6,.02]];
    tube(TT.map(([x,y,z])=>V(x,Y(y),z)),TT.map(a=>[a[3],a[3]*.8]),DK,8)}
  // legs: shoulder and forearm, knee, slim cannon, fetlock, sloping pastern and hoof; behind: thigh, gaskin, the hock's backward angle
  const legs=[[.3,1,.42],[-.3,1,.52],[.3,-1,0],[-.3,-1,.1]];     // a transverse gallop: hind left, hind right, fore left, fore right, then a moment of suspension
  for(const[x,f,o]of legs){const front=f>0,T2=(ph+o)*Math.PI*2;
    const sw=run?(front?.6:.5)*Math.sin(T2):0,fold=run?Math.max(0,Math.sin(T2+(front?1.5:-1.3))):0;
    const ang=(p,a,l)=>p.clone().add(V(0,-Math.cos(a)*l,Math.sin(a)*l));
    if(front){const top=V(x,Y(1.95),1.0),el=ang(top,-.3+sw*.6,.52),kn=ang(el,sw-fold*.15,.62),fe=ang(kn,sw-fold*1.6,.5),hf=ang(fe,sw-fold*1.9+.55,.2);
      tube([top,el,el.clone().lerp(kn,.45),kn,kn.clone().lerp(fe,.3)],[[.2,.3],[.17,.19],[.13,.15],[.1,.1],[.085,.09]],COAT,10,V(0,0,1));tube([kn.clone().lerp(fe,.25),fe,hf],[[.085,.09],[.075,.08],[.085,.085]],PT,10,V(0,0,1));
      const k=new THREE.SphereGeometry(.1,8,6);k.translate(kn.x,kn.y,kn.z);put(k,COAT);const fk=new THREE.SphereGeometry(.09,8,6);fk.translate(fe.x,fe.y,fe.z-.02);put(fk,PT);
      const h=new THREE.CylinderGeometry(.085,.12,.16,10);h.translate(hf.x,hf.y-.06,hf.z+.02);put(h,HOOF);const so=new THREE.CylinderGeometry(.09,.092,.08,10);so.translate(hf.x,hf.y+.04,hf.z+.01);put(so,LIGHT)}
    else{const top=V(x,Y(1.98),-1.12),st=ang(top,.55+sw*.7,.58),hk=ang(st,-.5+sw*.9-fold*.4,.66),fe=ang(hk,.08+sw*.6+fold*1.2,.58),hf=ang(fe,.5+sw*.4+fold*1.4,.2);
      tube([top.clone().add(V(0,.05,.1)),top.clone().lerp(st,.5),st,hk,hk.clone().lerp(fe,.3)],[[.26,.42],[.24,.34],[.17,.22],[.09,.12],[.08,.09]],COAT,10,V(0,0,1));tube([hk.clone().lerp(fe,.25),fe,hf],[[.08,.09],[.075,.08],[.085,.085]],PT,10,V(0,0,1));
      const hb=new THREE.SphereGeometry(.1,8,6);hb.translate(hk.x,hk.y,hk.z-.02);put(hb,COAT);const fk=new THREE.SphereGeometry(.09,8,6);fk.translate(fe.x,fe.y,fe.z-.02);put(fk,PT);
      const h=new THREE.CylinderGeometry(.085,.12,.16,10);h.translate(hf.x,hf.y-.06,hf.z+.02);put(h,HOOF);const so=new THREE.CylinderGeometry(.09,.092,.08,10);so.translate(hf.x,hf.y+.04,hf.z+.01);put(so,LIGHT)}}
  // bridle: headstall, noseband and reins to the rider's hands
  {const hd=V(0,-.62,.62).normalize(),nb=poll.clone().addScaledVector(hd,.62),R1=new THREE.TorusGeometry(.13,.018,4,14);R1.scale(1,1,1.1);R1.rotateX(Math.PI/2-.8);R1.translate(nb.x,nb.y,nb.z);put(R1,'#3a2416',1);
    const hs=new THREE.TorusGeometry(.17,.018,4,14);hs.rotateY(Math.PI/2);hs.translate(poll.x,poll.y-.02,poll.z+.03);put(hs,'#3a2416',1);
    limb(nb.clone().add(V(.12,0,0)),V(.22,Y(2.55),.75),.015,.015,'#3a2416',4);limb(nb.clone().add(V(-.12,0,0)),V(-.22,Y(2.55),.75),.015,.015,'#3a2416',4)}
  // the rider's legs hang down both flanks into the stirrups (painted in their own colours, not the coat's)
  keep=1;for(const sd of[-1,1]){const hp=V(sd*.36,Y(2.34),.22),kn=V(sd*.62,Y(1.98),.5),an=V(sd*.6,Y(1.46),.36);
    limb(hp,kn,.17,.15,'#6d727a',8);limb(kn,an,.14,.12,'#5b6068',8);blob(kn.x,kn.y,kn.z+.04,.15,.15,.15,'#8a8f97');
    const bt=new THREE.BoxGeometry(.2,.2,.38);bt.translate(an.x,an.y-.06,an.z+.08);put(bt,'#3b2f28',1);
    const st=new THREE.TorusGeometry(.12,.025,4,8);st.translate(an.x,an.y-.16,an.z+.06);put(st,'#9a9aa2',1)}keep=0;
  // the rider's lance, couched under his right arm and carried forward past the horse's head, with a small pennon
  {keep=1;const a0=V(-.52,Y(2.75),-.55),a1=V(-.52,Y(2.45),2.75);limb(a0,a1,.05,.04,'#7a5a3a',8);const tp=new THREE.ConeGeometry(.07,.42,8);tp.rotateX(Math.PI/2-.09);tp.translate(a1.x,a1.y-.02,a1.z+.2);put(tp,'#c8ccd2');
    const gd=new THREE.ConeGeometry(.16,.4,10,1,true);gd.rotateX(Math.PI/2-.09);gd.translate(-.5,Y(2.86),-.1);put(gd,'#9aa0a8');
    const pn=new THREE.BufferGeometry();const px=a1.x,py=a1.y+.03,pz=a1.z-.35,fl=run?Math.sin(T*4)*.06:0;pn.setAttribute('position',new THREE.Float32BufferAttribute([px,py,pz, px,py+.32,pz-.08, px+fl,py+.16,pz-.6],3));put(pn,'#e8e2d0');keep=0}
  // war harness after the old barding: a steel chanfron down the face, a peytral plate round the breast, a  all edged in brass
  {keep=1;const ST='#b9c0c8',BR='#c9a443',hd=V(0,-.62,.62).normalize(),up=V(0,.62,.62).normalize();
    {const c=new THREE.BoxGeometry(.27,.04,.66);c.rotateX(Math.PI/4);const p0=poll.clone().addScaledVector(hd,.42).addScaledVector(up,.15);c.translate(p0.x,p0.y,p0.z);put(c,ST);
     for(const sd of[-1,1]){const ch=new THREE.BoxGeometry(.03,.2,.36);ch.rotateX(Math.PI/4);const q=poll.clone().addScaledVector(hd,.3).add(V(sd*.16,-.02,0));ch.translate(q.x,q.y,q.z);put(ch,ST)}
     const sp=new THREE.ConeGeometry(.045,.16,6);sp.rotateX(-Math.PI/4);const q=poll.clone().addScaledVector(hd,.28).addScaledVector(up,.2);sp.translate(q.x,q.y,q.z);put(sp,BR)}
    {const pe=new THREE.CylinderGeometry(.52,.56,.42,24,1,true,-1.15,2.3);pe.scale(1,1,.95);pe.translate(0,Y(1.86),.92);put(pe,ST);for(const y of[2.07,1.65]){const r=new THREE.CylinderGeometry(.535,.545,.05,24,1,true,-1.17,2.34);r.scale(1,1,.95);r.translate(0,Y(y),.92);put(r,BR)}
     const boss=new THREE.SphereGeometry(.08,10,8);boss.translate(0,Y(1.86),1.42);put(boss,BR)}
    keep=0}
  // a long mane falling to one side of the neck, in locks
  for(let k=0;k<9;k++){const t=k/8,p0=V(.05,Y(2.36+t*.5+nk*t),1.1+t*.82+nk*.3*t),sw=run?Math.sin(T*2+k*.7)*.05:0;tube([p0,p0.clone().add(V(.14,-.2,.02+sw)),p0.clone().add(V(.2,-.42+t*.1,.05+sw*1.6))],[[.045,.08],[.04,.065],[.012,.02]],DK,5)}
  // saddle and blanket under the rider
  {keep=1;const bl=new THREE.CylinderGeometry(.57,.57,1.05,20,1,true,-1.15,2.3);bl.rotateX(Math.PI/2);bl.rotateZ(Math.PI/2);bl.scale(1,1.1,1);bl.translate(0,Y(1.93),.18);put(bl,'#7a2a20');
    const tr=new THREE.CylinderGeometry(.575,.575,.06,20,1,true,-1.15,2.3);tr.rotateX(Math.PI/2);tr.rotateZ(Math.PI/2);tr.scale(1,1.1,1);for(const z of[-.33,.69]){const t2=tr.clone();t2.translate(0,Y(1.93),z);put(t2,'#c9a443')}
    const se=new THREE.SphereGeometry(1,16,8,0,6.283,0,1.4);se.scale(.36,.12,.5);se.translate(0,Y(2.35),.15);put(se,'#4a2814');
    const pm=new THREE.SphereGeometry(.12,10,6);pm.scale(1.2,1,.8);pm.translate(0,Y(2.43),.6);put(pm,'#4a2814');const ca=new THREE.CylinderGeometry(.24,.24,.1,12,1,false,0,Math.PI);ca.rotateZ(Math.PI/2);ca.rotateY(Math.PI/2);ca.translate(0,Y(2.37),-.3);put(ca,'#4a2814');keep=0}
  // merge
  let n=0;for(const g of parts)n+=g.attributes.position.count;const P3=new Float32Array(n*3),N3=new Float32Array(n*3),C3=new Float32Array(n*3),K1=new Float32Array(n);let o=0;
  for(const g of parts){P3.set(g.attributes.position.array,o*3);N3.set(g.attributes.normal.array,o*3);const ca=g.attributes.color.array;for(let i=0;i<g.attributes.position.count;i++){C3[(o+i)*3]=ca[i*4];C3[(o+i)*3+1]=ca[i*4+1];C3[(o+i)*3+2]=ca[i*4+2];K1[o+i]=ca[i*4+3]}o+=g.attributes.position.count;g.dispose()}
  let mn=1e9;for(let i=1;i<P3.length;i+=3)mn=Math.min(mn,P3[i]);if(!run)for(let i=1;i<P3.length;i+=3)P3[i]-=mn;     // standing: hooves on the ground
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P3,3));g.setAttribute('normal',new THREE.BufferAttribute(N3,3));g.setAttribute('color',new THREE.BufferAttribute(C3,3));g.setAttribute('aKeep',new THREE.BufferAttribute(K1,1));g.computeBoundingSphere();return g}
function horseClips(){const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:0,side:THREE.DoubleSide});mat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aKeep;').replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb=mix(vColor.rgb,color.rgb,aKeep);');sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',RIM+'#include <opaque_fragment>')};
  const mk=g=>{const m=new THREE.InstancedMesh(g,mat,CHR_CAP);m.castShadow=true;m.frustumCulled=false;m.count=0;m.visible=false;m.setColorAt(0,new THREE.Color('#fff'));m.userData.n=0;scene.add(m);return m};
  const walk=[];for(let f=0;f<12;f++)walk.push(mk(horseGeo(f/12,true)));const idle=[];for(let f=0;f<8;f++)idle.push(mk(horseGeo(f/8,false)));return{walk,idle}}
const COATS=['#7a4524','#5a3018','#8f5a2e','#2b2420','#b9a48a','#6b4a33','#a06a3a','#ece6dc'].map(c=>new THREE.Color(c));
const CHS={piyade:1.2,isci:1.32,dalgic:1.38};     // everyone in proportion: the baked models come in different heights
const HRS={s:1.3,rot:0,ry:2.27,rz:.14,rs:1.05,hx:1.22,hy:.06,hz:.24};window.HRS=HRS;
const chrReady=t=>t==='atli'?!!((HZ||CHR.at)&&CHR.binici):!!CHR[t];
// put one character into the frame mesh for its pose: walking, idle or striking, each soldier a little out of step with the next
function chrPush(key,clip,ph,m4,from,tint,kit){const C=CHR[key];const ck=C.clips[clip]?clip:C.clips.idle?'idle':'walk',cl=C.clips[ck];const f=Math.min(cl.length-1,Math.floor(((ph%1)+1)%1*cl.length)),m=cl[f];const i=m.userData.n;if(i>=CHR_CAP)return;m.userData.n++;m.setMatrixAt(i,m4);m.setColorAt(i,tint||(from<0?WHITE_C:tc[from]));
  if(C.gunM&&RIFLE&&RIFLE.userData.n<CHR_CAP*2){const G=C.gunM[ck];if(G&&G[f]&&!NORIF){rM.multiplyMatrices(m4,G[f]);if(RIFX)rM.multiply(RIFX);RIFLE.setMatrixAt(RIFLE.userData.n++,rM)}}
  if(kit&&C.bodyM&&KIT&&KIT.userData.n<CHR_CAP){const B=C.bodyM[ck];if(B&&B[f])KIT.setMatrixAt(KIT.userData.n++,rM.multiplyMatrices(m4,B[f]))}}
const WHITE_C=new THREE.Color('#ffffff'),SUITC=TEAM.map(c=>new THREE.Color('#1d2731').lerp(new THREE.Color(c),.16)),SOLC=TEAM.map(c=>new THREE.Color('#56603a').lerp(new THREE.Color(c),.18));     // frogmen wear plain black wetsuits with just a hint of their side's colour
let BLOB=null,blobN=0;
function blobAt(x,z,r){if(!BLOB){const t=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,2,32,32,31);gr.addColorStop(0,'rgba(0,0,0,.55)');gr.addColorStop(.6,'rgba(0,0,0,.25)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
    BLOB=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),120);BLOB.frustumCulled=false;BLOB.count=0;BLOB.renderOrder=2;scene.add(BLOB)}
  if(blobN>=120)return;mt.compose(vp.set(x,Math.max(heightAt(x,z),WL)+.12,z),qr.identity(),vs.set(r,1,r));BLOB.setMatrixAt(blobN++,mt);vs.set(1,1,1)}
const ARS=1.05;
// the raider's gunner: a real soldier standing on the turret ring, turning with the guns, braced and leaning into them, his body rocking with the craft
const ATP=[0,1.62,.35],GNRM=new THREE.Matrix4();
function atliGunner(from,atk){mt.makeTranslation(ATP[0],ATP[1],ATP[2]);mr.makeRotationY(curTA);mb.makeTranslation(-ATP[0],-ATP[1],-ATP[2]);const M=GNRM.copy(mx).multiply(mt).multiply(mr).multiply(mb);
  // he has no rifle of his own: both hands are on the spade grips of the twin guns, and he only shakes with them when they fire
  const t=now()/1000,fr=atk!=null,jx=fr?(Math.random()-.5)*.03:0;mt.compose(vt.set(Math.sin(t*1.3+curId)*.015+jx,.6,.36+(fr?-Math.random()*.03:0)),qr.setFromAxisAngle(XA,.06),vs.setScalar(.74));vs.set(1,1,1);M.multiply(mt);NORIF=true;chrPush('dalgic','idle',.1,M,from,SOLC[clamp(from|0,0,3)]);NORIF=false}
let RIFX=null,NORIF=false;const RIFP=new THREE.Matrix4();
function okcuAt(x,y,z,yaw,from,shoot,ph){const C=CHR.dalgic;if(!C)return;const lowR=(window.RM??'idle')==='low',cl=shoot||lowR?'atk':'idle';     // a marksman on watch holds his rifle at the low ready, muzzle down at the ground ahead; he brings it up only to fire
  if(!shoot){if(lowR)ph=OKP;RIFP.makeRotationX(window.RA??3.1);RIFX=RIFP}
  // firing he holds the rifle shouldered and steady; each shot only kicks him back a touch (no flapping of the arms)
  let rc=0;if(shoot){rc=ph<140?1-ph/140:0;ph=OKP}
  vp.set(x,y,z);qt.setFromAxisAngle(UP,yaw+Math.PI/2);mx.compose(vp,qt,vs.set(1.12,1.12,1.12));vs.set(1,1,1);if(rc){mt.makeTranslation(0,0,-rc*.09);mr.makeRotationX(-rc*.06);mx.multiply(mt).multiply(mr)}chrPush('dalgic',cl,ph,mx,from,SOLC[clamp(from|0,0,3)]);RIFX=null}
function pushArchers(){if(!CHR.dalgic)return;const T=now();
  for(const D of P)for(const t of D.towers){if(t.type!=='ok'||t.del)continue;const h=t.mesh;if(!h||!h.visible||(h.sy||1)<.999||!h.built)continue;
    if(h.kick>0||(!local(D)&&t.rt))h.shT=T;     // only real shots (or, for another player's tower, a live target in range) raise his rifle; a stale target no longer leaves him miming fire
    const sh=T-(h.shT||-1e9)<1400,e=clamp((T-(h.upT||-1e9))/900,0,1),yw=h.yaw||0,top=(h.tpl&&h.tpl.top)||t.top||6;
    const sa=h.shake>0?h.shake*.55:0,sx=sa?Math.sin(now()*.07)*sa-top*Math.sin(Math.sin(now()*.05)*sa*.12):0,sz=sa?Math.cos(now()*.09)*sa:0;     // when the tower is hit he rocks with it and ducks a little
    okcuAt(h.x+Math.cos(yw)*.2+sx,h.y+top-1.28-(1-e)*2.2-(sa?.12:0),h.z-Math.sin(yw)*.2+sz,yw,h.owner,sh,sh?T-(t.fT||-1e9):T/2600+t.id*.37)}     // he climbs up through the hatch when the tower is done
  for(let i=0;i<CARCH.length;i++){const A=CARCH[i],D=P[i];if(!A||!D||!D.on||D.dead)continue;const H=achOf(D);for(let j=0;j<4;j++){if(H[j]<=0)continue;const q=A[j],sh=T-(q.shT||-1e9)<900;okcuAt(q.x,q.y,q.z,q.yaw,i,sh,sh?T-(q.shT||-1e9):T/2600+j*.3)}}}
function chrFlush(){pushArchers();if(KIT){const n=KIT.userData.n,was=KIT.count;KIT.count=n;KIT.visible=n>0;if(n||was)KIT.instanceMatrix.needsUpdate=true;KIT.userData.n=0}if(RIFLE){const n=RIFLE.userData.n,was=RIFLE.count;RIFLE.count=n;RIFLE.visible=n>0;if(n||was)RIFLE.instanceMatrix.needsUpdate=true;RIFLE.userData.n=0}if(HZ)HZ.flush();if(BLOB){BLOB.count=blobN;BLOB.instanceMatrix.needsUpdate=true;blobN=0}for(const k in CHR)for(const cl of Object.values(CHR[k].clips))for(const m of cl){const n=m.userData.n,was=m.count;m.count=n;m.visible=n>0;if(n||was){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}m.userData.n=0}}
const turnTo=(a,b,m)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return a+Math.max(-m,Math.min(m,d))};
let curTA=0,curTA2=0,curRoll=0,curRC=0,curTRD=0,curAm=20;
// ---- tanks: tracks pressed into the ground behind them, dust and exhaust as they drive, the gun's kick
// track marks: one instanced strip per step of the way; each fades out by itself over half a minute (its birth time is in the instance)
// ground marks (tank tracks, hoof prints): one instanced strip per step of the way; each fades out by itself (its birth time is in the instance)
function decalPool(N,w,l,life,frag){return{N,w,l,life,frag,i:0,m:null}}
const TRK=decalPool(6000,4.1,.95,1e5,'float x=vUv.x,b=step(x,.21)+step(.79,x);if(b<.5)discard;float c=step(.42,fract(vUv.y*3.));float e=smoothstep(0.,.05,min(x,1.-x))*smoothstep(0.,.04,abs(x-.21)*step(x,.21)+abs(x-.79)*step(.79,x));gl_FragColor=vec4(vec3(.17,.14,.1)*(.85+.3*c),vA*(.30+.22*c)*(.55+.45*e));');
const HOOF=decalPool(900,1.1,1.3,16,'vec2 q=vUv-.5;float a=0.;for(int k=0;k<2;k++){vec2 o=vec2(k==0?-.22:.22,k==0?.18:-.18);vec2 d=(q-o)*vec2(4.,3.2);float r=length(d);a=max(a,smoothstep(1.,.75,r)*smoothstep(.25,.55,r+.3*d.y));}if(a<.02)discard;gl_FragColor=vec4(.2,.16,.11,vA*.34*a);');
function decal(D,x,z,a){
  if(!D.m){const g=new THREE.PlaneGeometry(D.w,D.l).rotateX(-Math.PI/2);const at=new THREE.InstancedBufferAttribute(new Float32Array(D.N).fill(-1e4),1);g.setAttribute('aT',at);
    const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:{uNow:{value:0}},
      vertexShader:`attribute float aT;uniform float uNow;varying vec2 vUv;varying float vA;void main(){vUv=uv;vA=clamp(1.-(uNow-aT)/${D.life.toFixed(1)},0.,1.)*clamp((uNow-aT)*6.,0.,1.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 vUv;varying float vA;void main(){${D.frag}}`});
    D.m=new THREE.InstancedMesh(g,mat,D.N);D.m.frustumCulled=false;D.m.renderOrder=1;D.at=at;for(let i=0;i<D.N;i++){mx.makeTranslation(0,-999,0);D.m.setMatrixAt(i,mx)}scene.add(D.m)}
  const i=D.i;D.i=(i+1)%D.N;const y=Math.max(heightAt(x,z),0)+.07,ax=Math.cos(a),az=Math.sin(a),dh=heightAt(x+Math.sin(a)*1.2,z+Math.cos(a)*1.2)-heightAt(x-Math.sin(a)*1.2,z-Math.cos(a)*1.2),sh=heightAt(x+ax*1.8,z-az*1.8)-heightAt(x-ax*1.8,z+az*1.8);
  qt.setFromAxisAngle(UP,a);qr.setFromAxisAngle(XA,-Math.atan2(dh,2.4));qt.multiply(qr);qr.setFromAxisAngle(ZA,Math.atan2(sh,3.6));qt.multiply(qr);mx.compose(vp.set(x,y,z),qt,vs.set(1,1,1));
  D.m.setMatrixAt(i,mx);D.m.instanceMatrix.needsUpdate=true;D.at.array[i]=now()/1000;D.at.needsUpdate=true}
const trackMark=(x,z,a)=>decal(TRK,x,z,a);
function decalTick(){const t=now()/1000;if(TRK.m)TRK.m.material.uniforms.uNow.value=t;if(HOOF.m)HOOF.m.material.uniforms.uNow.value=t}
// a galloping horse kicks up dust and leaves hoof prints on dry ground
function hoofTick(o,x,z,dir,rdt,moving){if(o.hfx==null){o.hfx=x;o.hfz=z}const d=Math.hypot(x-o.hfx,z-o.hfz);if(d<1.5)return;const far=d>8;o.hfx=x;o.hfz=z;if(far||!moving)return;const h=heightAt(x,z);if(h<.15||onDeck(x,z))return;
  decal(HOOF,x,z,dir);if(camera.position.distanceToSquared(vp.set(x,0,z))<170*170&&Math.random()<.55)puff(x-Math.sin(dir)*1.6,h+.3,z-Math.cos(dir)*1.6,.8,1,.62,.5,.5)}
// a hovercraft on open water rides the swell: it rises and falls and rocks a little
const atliBob=(id,x,z)=>heightAt(x,z)>.2?0:(Math.sin(now()/430+(id|0)*.7)*.1+Math.sin(now()/260+x*.3)*.05);
const tankG=(X,Z)=>{const h=heightAt(X,Z);return h>=.2||onDeck(X,Z)||nearDeck(X,Z)?unitY(UNITS.koc,X,Z):Math.max(h,-1.25)};     // in the shallows the tank goes down into the water instead of riding on top of it
function tankLie(x,z,dir){const fx=Math.sin(dir),fz=Math.cos(dir),U0=UNITS.koc,h=(a,b)=>{const X=x+fx*a+fz*b,Z=z+fz*a-fx*b;return tankG(X,Z)+bumpAt(X,Z)};
  // nine points under the hull: the corners and the middle of each side carry the tracks, the centre the belly, so a log lying across under the middle lifts the tank too
  const fl=h(2.6,-1.5),fc=h(2.6,0),fr=h(2.6,1.5),ml=h(0,-1.6),mc=h(0,0),mr=h(0,1.6),bl=h(-2.6,-1.5),bc=h(-2.6,0),br=h(-2.6,1.5),f1=h(1.3,-1.5),f2=h(1.3,1.5),b1=h(-1.3,-1.5),b2=h(-1.3,1.5);
  const hf=Math.max(fl,fr,fc-.3,f1-.2,f2-.2),hb=Math.max(bl,br,bc-.3,b1-.2,b2-.2),hl=Math.max(fl,bl,ml,f1,b1),hr=Math.max(fr,br,mr,f2,b2),hm=Math.max(ml,mr,mc-.35);
  return{y:Math.max((hf+hb)/2,(hl+hr)/2,hm,tankG(x,z)),p:clamp(Math.atan2(hf-hb,5.2),-.5,.5),r:clamp(Math.atan2(hr-hl,3),-.45,.45)}}
// the ground exactly as it is drawn (the mesh, craters and all): far cheaper than working the height out again, and nothing that lies on it ever dips under it
function groundAt(x,z){if(!GM)return heightAt(x,z);const{geo,N,W}=GM,a=geo.attributes.position.array,fx=clamp((x+W/2)/W*N,0,N-.001),fz=clamp((z+W/2)/W*N,0,N-.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=i+j*(N+1),h=q=>a[q*3+1];
  return u+v<1?h(k)+(h(k+1)-h(k))*u+(h(k+N+1)-h(k))*v:h(k+N+2)+(h(k+N+1)-h(k+N+2))*(1-u)+(h(k+1)-h(k+N+2))*(1-v)}
// a raider's hovercraft lies on the slope under its whole skirt, nose, stern and both sides, so no part of it runs into rising ground
function atliLie(x,z,dir){const fx=Math.sin(dir),fz=Math.cos(dir),dk=onDeck(x,z)||nearDeck(x,z),h=(a,b)=>{const X=x+fx*a+fz*b,Z=z+fz*a-fx*b;let y=dk?Math.max(unitY(UNITS.atli,X,Z),groundAt(X,Z)):groundAt(X,Z);{const q=yardY(X,Z);if(q!=null&&q>y)y=q}
    for(const g of LOGS){const dx=X-g.x,dz=Z-g.z;if(dx>9||dx<-9||dz>9||dz<-9)continue;const t=clamp(dx*g.ux+dz*g.uz,0,g.len),d=Math.hypot(dx-g.ux*t,dz-g.uz*t),R=g.r+.9;if(d<R)y=Math.max(y,heightAt(X,Z)+g.r*2*(1-d/R*d/R))}
    if(WREST.length)y+=wreckBump(X,Z);return Math.max(y,.05)};
  const fl=h(2.7,-1.3),fr=h(2.7,1.3),ml=h(0,-1.5),mr=h(0,1.5),mc=h(0,0),bl=h(-2.6,-1.3),br=h(-2.6,1.3),f1=h(1.4,0),b1=h(-1.4,0),hf=Math.max(fl,fr),hb=Math.max(bl,br),hl=Math.max((fl+bl)/2,ml),hr=Math.max((fr+br)/2,mr);
  return{y:Math.max((hf+hb)/2,(hl+hr)/2,mc,(f1+b1)/2,f1-(hf-hb)*.26,b1+(hf-hb)*.26),p:clamp(Math.atan2(hf-hb,5.3),-.55,.55),r:clamp(Math.atan2(hr-hl,2.9),-.45,.45)}}
// how a plane sits in the air: it banks into its turns, lifts its nose to climb and drops it to come down, and rolls over as it falls out of the sky
function planePose(o,x,y,z,dir,rdt,fall){const dt=Math.max(rdt,.001),g=y-Math.max(heightAt(x,z),0),low=g<1.75&&fall==null;
  if(o.ppx==null||Math.hypot(x-o.ppx,z-o.ppz)>12){o.pvy=0;o.ptr=0;o.psp=20}else{o.psp=lerp(o.psp||0,Math.hypot(x-o.ppx,z-o.ppz)/dt,Math.min(1,dt*3));o.pvy=lerp(o.pvy||0,clamp((y-o.ppy)/dt,-30,30),Math.min(1,dt*4));o.ptr=lerp(o.ptr||0,clamp(angD(o.ppd,dir)/dt,-2,2),Math.min(1,dt*4))}
  o.ppx=x;o.ppy=y;o.ppz=z;o.ppd=dir;const wp=fall!=null?clamp(.1+fall*.45,0,1):low?(o.nose||0):-Math.atan2(o.pvy,Math.max(o.psp,18))*.85-.03+(g<5&&o.pvy<-.5?-.12:0),wr=fall!=null?fall*1.5*(((o.id|0)%2)?1:-1):low?0:clamp(o.ptr*.8,-.8,.8),k=Math.min(1,dt*4);
  o.pit=lerp(o.pit??wp,wp,k);o.rll=lerp(o.rll??wr,wr,k);curRoll=o.rll;return o.pit}
function atliRide(o,x,z,dir,rdt){if(o.dcx==null||Math.abs(o.dcx-x)+Math.abs(o.dcz-z)>1.3){o.dcx=x;o.dcz=z;decoOff(x,z,1.7,true)}const T=atliLie(x,z,dir),k=Math.min(1,rdt*11);o.tlt=lerp(o.tlt||0,T.p,k);o.rol=lerp(o.rol||0,T.r,k);o.tly=o.tly==null||T.y>o.tly||Math.abs(o.tly-T.y)>4?T.y:lerp(o.tly,T.y,Math.min(1,rdt*9));return o.tly+.1+atliBob(o.id,x,z)}
function tankTick(o,x,z,dir,rdt,moving){
  if(o.tkx==null){o.tkx=x;o.tkz=z;o.odo=0;o.tmx=x;o.tmz=z}
  const d=Math.hypot(x-o.tkx,z-o.tkz);o.tkx=x;o.tkz=z;if(d<3)o.odo+=d;curTRD=(o.odo%.52);
  const md=Math.hypot(x-o.tmx,z-o.tmz);if(md>.9){if(md<6)decoOff(x,z,2.3,true);if(md<6&&heightAt(x,z)>.05)trackMark((x+o.tmx)/2,(z+o.tmz)/2,dir);o.tmx=x;o.tmz=z}
  const near=camera.position.distanceToSquared(vp.set(x,0,z))<200*200;if(!near)return;
  const sx=Math.sin(dir),sz=Math.cos(dir),gy=Math.max(heightAt(x,z),0);
  if(moving&&d>.004){if(Math.random()<rdt*7){const k=Math.random()<.5?-1:1;puff(x-sx*2.9+sz*1.6*k,gy+.4,z-sz*2.9-sx*1.6*k,1.1,1.4,.6,.5,.5)}     // dust thrown up off the tracks
    if(Math.random()<rdt*3)puff(x-sx*2.9+sz*1.0,gy+1.8,z-sz*2.9-sx*1.0,.8,1.6,.22,1.2,.15)}     // a dark breath of exhaust
  else if(Math.random()<rdt*.8)puff(x-sx*2.9+sz*1.0,gy+1.8,z-sz*2.9-sx*1.0,.5,1.2,.35,.8,.08)}     // idling
// the gun's kick: it slams back into the turret and runs out again, and the whole tank rocks on its tracks
function tankKick(t){if(!(t>=0)||t>1.2)return[0,0];const r=t<.06?t/.06:Math.max(0,1-(t-.06)/.7);return[.85*r*r,-.075*Math.sin(Math.min(1,t/.9)*Math.PI*2.2)*(1-Math.min(1,t/.9))]}
const angD=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d};
const angLerp=(a,b,t)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return a+d*t};
const vt=new THREE.Vector3(),mt=new THREE.Matrix4(),mr=new THREE.Matrix4(),mb=new THREE.Matrix4(),mo=new THREE.Matrix4(),qr=new THREE.Quaternion(),XA=new THREE.Vector3(1,0,0),ZA=new THREE.Vector3(0,0,1),mx=new THREE.Matrix4(),qt=new THREE.Quaternion(),UP=new THREE.Vector3(0,1,0),vp=new THREE.Vector3(),vs=new THREE.Vector3(1,1,1),tc=TEAM.map(c=>new THREE.Color(c));
// a ship on the slipway is put together from the keel up: the finished hull is cut off by a level that rises as the yard works
const YARDM={};
const slipB=(s,t)=>Math.max(baseHeight(DOCK[s].land.x,DOCK[s].land.z),.6)+(t==='gemi'?.95:1.05);
// a new ship rides down the slip on her cradle, bow last lifting as the stern takes the water: how high she sits, or null once she is afloat
function slipAt(from,t,x,z){const L0=LAUNCH[from];if(!L0||!P[from]||!P[from].on)return null;const dx=L0.mid.x-L0.st.x,dz=L0.mid.z-L0.st.z,l=Math.hypot(dx,dz)||1,a=((x-L0.st.x)*dx+(z-L0.st.z)*dz)/l,b=Math.abs(-(x-L0.st.x)*dz+(z-L0.st.z)*dx)/l;if(b>1.6||a<-1||a>17)return null;const k=smooth(0,16,a);return{y:lerp(slipB(from,t),-.45,k),p:.12*(1-smooth(7,16,a)),k}}
function yardShip(seat,t,i,yb,f){let Y=YARDM[seat+t];if(!Y){const pl=new THREE.Plane(new THREE.Vector3(0,-1,0),0);let lo=1e9,hi=-1e9;for(const m of IM[t]){m.geometry.computeBoundingBox();lo=Math.min(lo,m.geometry.boundingBox.min.y);hi=Math.max(hi,m.geometry.boundingBox.max.y)}
    const mat=UNIT_M.clone();mat.onBeforeCompile=UNIT_M.onBeforeCompile;mat.customProgramCacheKey=()=>'unitTeamClip';mat.clippingPlanes=[pl];mat.side=THREE.DoubleSide;renderer.localClippingEnabled=true;
    Y=YARDM[seat+t]={pl,lo,hi,ms:IM[t].map(m=>{const q=new THREE.InstancedMesh(m.geometry,mat,1);q.frustumCulled=false;q.castShadow=false;q.setColorAt(0,new THREE.Color(TEAM[seat]));scene.add(q);return q})}}
  Y.on=true;const e=f<.1?.02+f*.4:Math.pow(f,1.5);Y.pl.constant=yb+Y.lo+(Y.hi-Y.lo)*e+.02;
  for(let j=0;j<IM[t].length;j++){IM[t][j].getMatrixAt(i,mo);const q=Y.ms[j];q.setMatrixAt(0,mo);q.count=1;q.visible=true;q.instanceMatrix.needsUpdate=true;q.instanceColor.needsUpdate=true}
  if(Math.random()<.04)sparks(mo.elements[12]+(Math.random()-.5)*6,mo.elements[14]+(Math.random()-.5)*6)}
function drawUnits(rdt){decalTick();for(const k in YARDM){const Y=YARDM[k];if(!Y.on)for(const q of Y.ms)q.visible=false;Y.on=false}
  const n={};for(const k of UKEYS)n[k]=0;
  const turn=(p,a)=>{mt.makeTranslation(p[0],p[1],p[2]);mr.makeRotationX(a);mb.makeTranslation(-p[0],-p[1],-p[2]);return mo.copy(mx).multiply(mt).multiply(mr).multiply(mb)};
  // atk: 0..1 through one blow. f: pulled back (-.5) to fully struck (1)
  // balloons are drawn apart from one another whatever the simulation says (local or a friend's over the net): each gets a smooth sideways offset out of any crowd
  {const B=[];for(const D of P){for(const u of D.units)if(u.type==='balon'&&u.fall==null&&!u.done)B.push([u.id,u.x,u.z]);for(const o of D.remote.values())if(o.type==='balon'&&!(o.fl&2)){if(o.sd==null)o.sd=Math.random()*1e3;B.push([o.id!=null?o.id:o.sd,o.x,o.z])}}
    const seen=new Set();for(const[id,x,z]of B){let o=BOFF.get(id);if(!o){o={x:0,z:0};BOFF.set(id,o)}seen.add(id);let fx=0,fz=0;
      for(const[id2,x2,z2]of B){if(id2===id)continue;const o2=BOFF.get(id2)||{x:0,z:0},dx=(x+o.x)-(x2+o2.x),dz=(z+o.z)-(z2+o2.z),d=Math.hypot(dx,dz);if(d<8){const e=d<.05?[Math.cos(id*2.4),Math.sin(id*2.4)]:[dx/d,dz/d];fx+=e[0]*(8-d);fz+=e[1]*(8-d)}}
      const k=Math.min(1,rdt*2.2);o.x+=(fx*.5-o.x*.2)*k;o.z+=(fz*.5-o.z*.2)*k;const l=Math.hypot(o.x,o.z);if(l>7){o.x*=7/l;o.z*=7/l}}
    for(const id of BOFF.keys())if(!seen.has(id))BOFF.delete(id)}
  // a warship goes down in one of four ways: bow up, stern up, rolled over on her side, or broken in two
  const shipSink=(o,x,z,dir,f,from)=>{const m=((o.id|0)*7+3)%4,k=Math.max(0,f-.6);if(m===3){if(f<1.5){put('gemi',x,z,from,dir,false,-.45-k*.3,0)}else if(!o.brk){o.brk=1;spawnWreck(6,x,-.5,z,dir,0,((o.id|0)%2)+8*3);boom(x,2,z,5,'#ff7a2a');splash(x,z,6)}return}
    if(m===2)curRoll=Math.min(1.5,k*k*.17)*((o.id|0)%2?1:-1);put('gemi',x,z,from,dir,false,-.45-k**1.6*(m===2?.62:.9),m===0?Math.min(.55,f*.16):m===1?-Math.min(.5,f*.15):.04*k)};
  const put=(type,x,z,from,dir,moving=true,pitchY=null,pitch=0,atk=null)=>{
    if(type==='balon'){const o=BOFF.get(curId);if(o){x+=o.x;z+=o.z}}
    if(chrOn&&type!=='atli'&&type!=='drone'&&chrReady(type)&&camera.position.distanceToSquared(vp.set(x,0,z))<CHR_FAR*CHR_FAR){     // the real model, close enough to be seen
      const T=now()/1000,sd=(curId*.6180339)%1,y=(pitchY??unitY(UNITS[type],x,z));vp.set(x,y,z);qt.setFromAxisAngle(UP,dir);if(pitch){qr.setFromAxisAngle(XA,pitch);qt.multiply(qr)}mx.compose(vp,qt,vs.setScalar(CHS[type]||1));vs.set(1,1,1);
      if(type==='atli'&&HZ){if(HRS.fi)moving=false;const hs=1.37,rs=HRS.rs;mt.makeScale(hs,hs,hs);mo.copy(mx).multiply(mt);const coat=COATS[Math.floor(sd*97)%COATS.length];
        const g=moving?'run':'idle',st=HZ.push(g,moving?T*1.15+sd:T/6.25+sd,mo,coat);     // a ridden horse stands with its head up, it does not graze under its rider
        mt.compose(vp.set(0,st[0]*hs-rs*.745+HRS.hy,st[1]*hs+HRS.hz),qr.setFromAxisAngle(XA,st[2]),vs.set(rs*HRS.hx,rs,rs));mo.copy(mx).multiply(mt);vs.set(1,1,1);chrPush('binici',atk!=null?'atk':'idle',atk!=null?atk:.15,mo,from);return}
      if(type==='atli'){if(HRS.fi)moving=false;const H=HRS,br=moving?0:Math.sin(T*2.2+sd*6.28),bob=moving?Math.sin((((T*1.25+sd)%1+1)%1)*Math.PI*4)*.07*H.s+.03:0;     // standing still the horse breathes and shifts a little, galloping it rocks the rider
        mt.compose(vp.set(0,0,0),qr.setFromAxisAngle(UP,H.rot+(moving?0:Math.sin(T*.7+sd*9)*.04)),vs.set(H.s,H.s*(1+br*.012),H.s*(1-br*.004)));mo.copy(mx).multiply(mt);vs.set(1,1,1);
        const coat=COATS[Math.floor(sd*97)%COATS.length];if(moving)chrPush('at','walk',T*1.25+sd,mo,-1,coat);else chrPush('at','idle',T*.22+sd,mo,-1,coat);
        mt.compose(vp.set(0,H.ry+bob+br*.02,H.rz),qr.setFromAxisAngle(XA,moving?.12:0),vs.set(H.rs,H.rs,H.rs));mo.copy(mx).multiply(mt);vs.set(1,1,1);chrPush('binici',atk!=null?'atk':'idle',atk!=null?atk:T*.3+sd,mo,from);return}
      // two ways to swing, in turn: the cut across, and a rising backhand with a twist of the body and a step in
      if(atk!=null&&type==='piyade'&&(curId+Math.floor(now()/1300))%2){const k=Math.sin(atk*Math.PI);mt.compose(vt.set(0,0,.3*k),qr.setFromAxisAngle(UP,.5*k),vs.set(1,1,1));mo.copy(mx).multiply(mt);chrPush(type,'atk',.999-atk*.94,mo,from);return}
      chrPush(type,atk!=null?'atk':moving?'walk':'idle',atk!=null?atk:moving?T*(type==='dalgic'?1.6:1.05)+sd:T*.35+sd,mx,from,type==='dalgic'?SUITC[from]:undefined,type==='dalgic');return}
    if(type==='balon'||type==='ucak'){const sx=x,sz=z;blobAt(sx,sz,type==='balon'?3.4:3)}
    const i=n[type];if(i>=CAP)return;n[type]++;
    let f=0,lunge=0;
    if(atk!=null){moving=false;f=atk<.2?1-atk/.2:atk<.8?-(atk-.2)/.6*.5:lerp(-.5,1,(atk-.8)/.2);
      lunge=type==='piyade'?.38*f:0;
      if(type==='piyade')pitch=.06+.2*Math.max(f,0)}
    const walk=(type==='atli'?.0125:.0075)*now()+curId*1.7,inW=type==='atli'&&heightAt(x,z)<.2;
    const hop=type==='balon'?Math.sin(now()/600+curId*1.3)*.8:type==='atli'?Math.sin(now()/260+curId*1.9)*.05:type==='drone'?Math.sin(now()/330+curId*2.3)*.12:type==='koc'||type==='fuze'||type==='denizalti'||type==='gemi'||type==='ucak'?0:moving?Math.abs(Math.sin(walk))*(inW?.08:.2):0;
    vp.set(x+Math.sin(dir)*lunge,(pitchY??unitY(UNITS[type],x,z))+hop,z+Math.cos(dir)*lunge);qt.setFromAxisAngle(UP,dir);
    if(pitch){qr.setFromAxisAngle(XA,pitch);qt.multiply(qr)}
    if(curRoll){qr.setFromAxisAngle(ZA,curRoll);qt.multiply(qr);curRoll=0}
    if(curSY!==1)vs.set(1,curSY,1);mx.compose(vp,qt,vs);vs.set(1,1,1);
    if(type==='balon')basketBombs(mx);
    if(type==='atli'&&chrOn&&CHR.dalgic&&camera.position.distanceToSquared(vp.set(x,0,z))<CHR_FAR*CHR_FAR)atliGunner(from,atk);
    if(type==='balon'&&chrOn&&CHR.balonci){mt.compose(vt.set(0,-4.89,.15),qr.setFromAxisAngle(UP,Math.sin(now()/2300+curId)*.45+Math.sin(now()/870+curId*2)*.08),vs.set(1,1,1));mo.copy(mx).multiply(mt);const th=BTHROW.get(curId);if(th&&now()-th<900)chrPush('balonci','atk',(now()-th)/900,mo,from);else chrPush('balonci','idle',now()/3000+curId*.3,mo,from)}     // the balloonist stands empty-handed and heaves each bomb over the side     // a knight stands in the basket
    const arm=-1.15-.35*f;
    for(const m of IM[type]){
      const sw=m.userData.swing;
      if(sw&&(sw.k==='tur'||sw.k==='tur2')){mt.makeTranslation(sw.p[0],sw.p[1],sw.p[2]);mr.makeRotationY(sw.k==='tur2'?curTA2:curTA);mb.makeTranslation(-sw.p[0],-sw.p[1],-sw.p[2]);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}
      else if(sw&&sw.k==='tkg'){mt.makeTranslation(sw.p[0],sw.p[1],sw.p[2]);mr.makeRotationY(curTA);mb.makeTranslation(-sw.p[0],-sw.p[1],-sw.p[2]-curRC);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}
      else if(sw&&sw.k==='trd'){mt.makeTranslation(0,0,curTRD);m.setMatrixAt(i,mo.copy(mx).multiply(mt))}
      else if(sw&&sw.k==='flag'){mt.makeTranslation(sw.p[0],sw.p[1],sw.p[2]);{const t=now()/1000,w=windG(t),ph=curId*1.7+sw.p[2];mr.makeRotationY((w-.45)*.35+Math.sin(t*(1.6+2.4*w)+ph)*(.05+.2*w)+Math.sin(t*(6+5*w)+ph*2)*.03*w)}mb.makeTranslation(-sw.p[0],-sw.p[1],-sw.p[2]);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}     // a ship's flag streams and flutters on its pole
      else if(sw&&sw.k==='radar'){mt.makeTranslation(sw.p[0],sw.p[1],sw.p[2]);mr.makeRotationY(now()*.0017+curId);mb.makeTranslation(-sw.p[0],-sw.p[1],-sw.p[2]);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}
      else if(sw&&sw.k==='rot'){mt.makeTranslation(sw.p[0],sw.p[1],sw.p[2]);mr.makeRotationY(now()*.07+sw.p[0]);mb.makeTranslation(-sw.p[0],-sw.p[1],-sw.p[2]);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}
      else if(sw&&sw.k==='prop2'){mt.makeTranslation(sw.p[0],sw.p[1],sw.p[2]);mr.makeRotationZ(moving?now()*.012:curId);mb.makeTranslation(-sw.p[0],-sw.p[1],-sw.p[2]);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}
      else if(sw&&sw.k==='prop'){mt.makeTranslation(sw.p[0],sw.p[1],sw.p[2]);mr.makeRotationZ(now()*.045);mb.makeTranslation(-sw.p[0],-sw.p[1],-sw.p[2]);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}
      else if(sw&&atk!=null){
        if(sw.k==='arm')m.setMatrixAt(i,turn(sw.p,arm));
        else if(sw.k==='spear'){mt.makeTranslation(.76,2.55-1.07*Math.cos(arm),-1.07*Math.sin(arm)+.5*f);mr.makeRotationX(1.45);mb.makeTranslation(-.76,-1.75,-.28);m.setMatrixAt(i,mo.copy(mx).multiply(mt).multiply(mr).multiply(mb))}
        else if(sw.k==='gun'){mt.makeTranslation(0,0,-.16*Math.max(0,Math.sin(atk*Math.PI*6)));m.setMatrixAt(i,mo.copy(mx).multiply(mt))}
        else if(sw.k==='ram'){mt.makeTranslation(0,0,1.0*f-.3);m.setMatrixAt(i,mo.copy(mx).multiply(mt))}
        else if(type==='piyade')m.setMatrixAt(i,turn(sw.p,(sw.ph<1?1:-1)*sw.a*.45));
        else if(type==='atli'&&sw.p[2]>0)m.setMatrixAt(i,turn(sw.p,Math.sin(atk*12.6)*.8));
        else m.setMatrixAt(i,mx)}
      else if(sw&&moving)m.setMatrixAt(i,turn(sw.p,Math.sin(walk+sw.ph)*sw.a));
      else m.setMatrixAt(i,mx);
      m.setColorAt(i,tc[from])}
    if(type==='koc'){curRC=0;curTRD=0;curTA=0}};
  for(const D of P){
    if(!D.on||D.dead&&!D.units.length)continue;
    {const yd=local(D)?D.yard&&{type:D.yard.type,f:clamp(1-D.yard.t/D.yard.T,0,1)}:D.yardV;if(yd&&D.ysState===2&&LAUNCH[D.seat]&&IM[yd.type]){const L0=LAUNCH[D.seat],st=L0.st;curTA=curTA2=0;curId=D.seat;const yb=slipB(D.seat,yd.type);put(yd.type,st.x,st.z,D.seat,Math.atan2(L0.mid.x-st.x,L0.mid.z-st.z),false,yb,.12);if(n[yd.type]>0){n[yd.type]--;yardShip(D.seat,yd.type,n[yd.type],yb,yd.f)}}}     // the hull grows up from the keel between its stagings as the yard works, seen the same on every screen
    for(const u of D.units){if(u.hide)continue;
      if(u.type==='fuze'){const a=u.path.pts[0],e=u.path.pts[u.path.pts.length-1];u.dir=Math.atan2(e.x-a.x,e.z-a.z);const t=u.t||0,H=fuzeH(u),y=fuzeY(u),pt=-Math.atan2(Math.cos(t*Math.PI)*H*Math.PI,Math.max(u.path.len,1));put('fuze',u.x,u.z,u.from,u.dir,false,y,pt);
        {const b=Math.sin(u.dir),c=Math.cos(u.dir),far=camera.position.distanceToSquared(vp.set(u.x,y,u.z))>400;if(far&&Math.random()<.7)puff(u.x-b*3,y,u.z-c*3,1.3,2.2,.88,.3,.25);flame(u.x-b*3.2,y,u.z-c*3.2,1.6,.12)}continue}
      // face the way they actually move, turning smoothly, so nobody runs sideways
      let want=u.dir;
      if(u.type==='ucak')want=u.hd;
      else if(u.atk&&u.face!=null&&u.type!=='gemi'&&u.type!=='koc')want=u.sh??u.face;
      else if(u.type==='gemi'&&!u.moving&&u.face!=null&&(u.atk||u.foeS)&&u.dir!=null){const a=u.face+Math.PI/2,b=u.face-Math.PI/2,da=Math.abs(angLerp(u.dir,a,1)-u.dir),dd=(x)=>{let d=x-u.dir;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return Math.abs(d)};want=dd(a)<dd(b)?a:b}
      else if(naval(u.type)&&u.moving&&u.path&&u.s<u.end){const q=pointOn(u.path,Math.min(u.end,u.s+4));if(Math.hypot(q.x-u.x,q.z-u.z)>.5)want=Math.atan2(q.x-u.x,q.z-u.z)}     // a hull points down its course, it does not twitch with every nudge
      else if(u.px!=null){const dx=u.x-u.px,dz=u.z-u.pz;if(dx*dx+dz*dz>(naval(u.type)?4e-3:u.moving===false?.09:2.5e-3))want=Math.atan2(dx,dz);else if(u.dir!=null)want=u.dir}
      else{const q=pointOn(u.path,u.s+.5);want=Math.atan2(q.x-u.x,q.z-u.z)}
      if(u.drive&&u.hd2!=null)want=u.hd2;const turn0=u.dir==null?0:(()=>{let d=want-u.dir;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d})();if(Math.hypot(u.x-u.px,u.z-u.pz)>.05||u.px==null){u.px=u.x;u.pz=u.z}u.dir=u.dir==null?want:u.drive?angLerp(u.dir,want,Math.min(1,rdt*14)):u.type==='gemi'&&!u.moving?turnTo(u.dir,want,rdt*.45):u.type==='ucak'?angLerp(u.dir,want,Math.min(1,rdt*20)):turnTo(u.dir,want,rdt*(u.type==='gemi'?.9:u.type==='denizalti'?1.1:u.type==='koc'?2.4:u.type==='atli'?2.6:3.4)*(1+Math.min(2,Math.abs(turn0))));     // bodies swing round at a steady rate, they don't snap
      if(u.type==='ucak'){const X=u.drive&&u.vgx!=null?u.vgx:u.x,Z=u.drive&&u.vgz!=null?u.vgz:u.z,Y=u.fall!=null?u.y:u.alt,pt=planePose(u,X,Y,Z,u.dir,rdt,u.fall);if(u.drive&&u.fall==null)curRoll=u.bank||0;if(u.fall!=null&&u.y<=heightAt(u.x,u.z)+1.6){curRoll=0}put('ucak',X,Z,u.from,u.dir,true,Y,pt);
        if(u.hp<UNITS.ucak.hp*.4&&Math.random()<rdt*8)puff(u.x,u.alt,u.z,1.4,2,.2,.4,.2);continue}
      if(u.type==='gemi'){{const on=u.face!=null&&(u.foeS||u.atk||u.c2>0||u.drive);let d=(on?u.face:u.dir)-u.dir;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;let d2=d+Math.PI;while(d2>Math.PI)d2-=2*Math.PI;const m=rdt*1.6,t1=clamp(d,-2.45,2.45),t2=on?clamp(d2,-2.44,2.44):0;u.ta=(u.ta||0)+clamp(t1-(u.ta||0),-m,m);u.ta2=(u.ta2||0)+clamp(t2-(u.ta2||0),-m,m)}      // a turret never swings round into the ship's own superstructure
        curTA=u.ta;curTA2=u.ta2;{const T=now();u.heel=lerp(u.heel||0,u.moving?clamp(-turn0*.9,-.13,.13):0,Math.min(1,rdt*2));curRoll=u.fall!=null?0:u.heel+Math.sin(T/1100+u.id*2.1)*.035}     // a ship heels into its turns and rolls and pitches on the swell
        if(u.fall!=null){shipSink(u,u.x,u.z,u.dir||0,u.fall,u.from);continue}
        const sl=u.drive?null:slipAt(u.from,'gemi',u.x,u.z);if(sl){curRoll=0;curTA=curTA2=0;put('gemi',u.x,u.z,u.from,u.dir,false,sl.y,sl.p);if(sl.k>.35&&Math.random()<rdt*9){const q=6+Math.random()*4;splash(u.x+Math.sin(u.dir)*q,u.z+Math.cos(u.dir)*q,2.2)}continue}
        put('gemi',u.drive&&u.vgx!=null?u.vgx:u.x,u.drive&&u.vgz!=null?u.vgz:u.z,u.from,u.dir,false,u.fall!=null?-.45-Math.max(0,u.fall-.6)**1.6*.9:-.45+Math.sin(now()/700+u.id)*.12,u.fall!=null?Math.min(.55,u.fall*.16):Math.sin(now()/820+u.id)*.022+(u.moving?-.018:0));
        if(u.moving&&Math.random()<rdt*3)ripple(u.x-Math.sin(u.dir)*7,u.z-Math.cos(u.dir)*7,7);continue}
      if(u.fall!=null){put('balon',u.x,u.z,u.from,u.dir||0,false,u.y,u.fall*1.1);continue}
      let hid=false;if(u.type==='denizalti'){hid=!subSeen(u.x,u.z,u.from);u.dy=lerp(u.dy==null?-.45:u.dy,u.under||hid?-2.9:u.moving!==false?-1.25:-.7,Math.min(1,rdt*1.5))}
      // what we draw glides after the simulated spot, so shoves and lane changes don't jerk the figure
      let gx=u.x,gz=u.z;if(u.drive&&u.vgx!=null){gx=u.vgx;gz=u.vgz;u.gx=gx;u.gz=gz}else if(!naval(u.type)){const ho=u.hoT&&now()-u.hoT<2500;if(u.hoT&&!ho)u.hoT=0;if(u.gx==null||Math.hypot(u.x-u.gx,u.z-u.gz)>(ho?40:5)){u.gx=u.x;u.gz=u.z}else{let k=Math.min(1,rdt*(ho||u.type==='koc'?4:u.type==='balon'?3.5:7));const e=Math.hypot(u.x-u.gx,u.z-u.gz);if(!ho&&u.moving===false&&e<.45)k=0;else if(!ho&&e>1e-3)k=Math.min(k,Math.max(UNITS[u.type].sp*2,6)*rdt/e);u.gx+=(u.x-u.gx)*k;u.gz+=(u.z-u.gz)*k}u.gT=now();if(u.gx!=null){gx=u.gx;gz=u.gz}}
      let tkP=0;if(u.type==='balon'&&u.fall==null)tkP=Math.sin(now()/1500+u.id*1.7)*.035-(u.drive?clamp((u.spd||0)*.006,0,.06):0);     // the basket swings gently under the envelope
      if(u.type==='koc'){const aim=u.face!=null&&(u.atk||u.drive||now()-(u.fireT||0)<3500);let d=(aim?u.face-(u.dir||0):0)-(u.ta||0);while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;{const nt=(u.ta||0)+clamp(d,-rdt*(u.drive?3:1.5),rdt*(u.drive?3:1.5));if(!(local(D)&&Math.abs(nt-(u.ta||0))>1e-4&&barrelHit(u,u.x,u.z,(u.dir||0)+nt)&&!barrelHit(u,u.x,u.z,(u.dir||0)+(u.ta||0))))u.ta=nt}curTA=u.ta;
        const k=tankKick((now()-(u.fireT||-1e6))/1000);curRC=k[0];tkP=k[1]*Math.cos(u.ta);tankTick(u,gx,gz,u.dir||0,rdt,u.moving!==false);if(u.sink!=null){tkP-=sinkTilt(u)}else{const T=tankLie(gx,gz,u.dir||0),k=Math.min(1,rdt*8);u.tlt=lerp(u.tlt||0,T.p,k);u.rol=lerp(u.rol||0,T.r,k);u.tly=lerp(u.tly??T.y,T.y,Math.min(1,rdt*12));tkP-=u.tlt;curRoll=u.rol}}
      else if(u.sink!=null)tkP-=sinkTilt(u);
      if(u.type==='atli'){const aim=u.face!=null&&(u.drive||u.atk||u.foe||u.tgt);let d=(aim?u.face-(u.dir||0):0)-(u.ta||0);while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;u.ta=(u.ta||0)+clamp(d,-rdt*(u.drive?7:4),rdt*(u.drive?7:4));curTA=u.ta;
        // it leans out of a turn and lifts its nose as it speeds up, settles nose-down as it slows
        const dd=u.pdir==null?0:angD(u.dir||0,u.pdir),sp=u.ppx==null?0:Math.hypot(gx-u.ppx,gz-u.ppz)/Math.max(rdt,.001);u.pdir=u.dir||0;u.ppx=gx;u.ppz=gz;u.asp=lerp(u.asp??sp,sp,Math.min(1,rdt*4));const ac=(sp-(u.asp0??sp));u.asp0=u.asp;
        u.lean=lerp(u.lean||0,clamp(-dd/Math.max(rdt,.001)*.09,-.2,.2),Math.min(1,rdt*5));u.nose=lerp(u.nose||0,clamp(-ac*.012,-.09,.07),Math.min(1,rdt*3));const wv=heightAt(u.x,u.z)<.2;curRoll=u.lean+(wv?Math.sin(now()/520+u.id)*.05:0);tkP=(u.moving!==false?-.035:0)+u.nose+(wv?Math.sin(now()/380+u.id*1.3)*.035:Math.sin(now()/260+u.id)*.006);if(u.sink==null){u.ay=atliRide(u,gx,gz,u.dir||0,rdt);tkP-=u.tlt;curRoll+=u.rol}}
      if(u.type==='drone'){tkP=u.drive?(u.pitchD||0)+(u.dv?.35:0):u.dv?.55:u.moving!==false?.2:0;if(u.drive)curRoll=u.bank||0}
      curId=u.id;curAm=u.ammo??BAL_AMMO;put(u.type,gx,gz,u.from,u.dir||0,u.moving!==false,u.deckY!=null?u.deckY:u.sink!=null?sinkY(u):u.dove!=null?-.45-u.dove*1.5:u.type==='denizalti'&&slipAt(u.from,'denizalti',u.x,u.z)?slipAt(u.from,'denizalti',u.x,u.z).y:u.type==='denizalti'&&u.dy<-.5?u.dy:u.emerge>0?unitY(UNITS[u.type],u.x,u.z)-u.emerge*1.3:u.type==='atli'?u.ay:u.type==='piyade'?hopY(u,gx,gz,rdt):u.type==='koc'?Math.max(hopY(u,gx,gz,rdt),u.tly??-9):null,tkP,u.atk&&u.type!=='koc'?clamp(1-u.cd/(u.cdM||1.2),0,1):null);
      if(u.type==='atli'){curTA=0;curRoll=0;if(u.moving!==false&&heightAt(u.x,u.z)<.2&&Math.random()<rdt*10){const f=u.dir||0,sd=Math.random()<.5?-1:1,x=u.x+Math.cos(f)*1.5*sd,z=u.z-Math.sin(f)*1.5*sd;puff(x,.5,z,1,1.6,.95,.35,.5)}     // spray thrown off the skirt
        if(u.moving!==false&&Math.random()<rdt*(heightAt(u.x,u.z)<.2?9:3)){const bx2=u.x-Math.sin(u.dir||0)*2.6,bz2=u.z-Math.cos(u.dir||0)*2.6;if(heightAt(u.x,u.z)<.2)ripple(bx2,bz2,3.2);else puff(bx2,heightAt(bx2,bz2)+.4,bz2,1,1.2,.72,.3,.6)}}
      if((u.type==='dalgic'||u.type==='denizalti'&&!hid)&&heightAt(u.x,u.z)<.2&&Math.random()<rdt*7){ripple(u.x,u.z,4.5);if(Math.random()<.5)boom(u.x,.3-heightAt(u.x,u.z),u.z,.45,'#eaf7ff')}}
    const tn0=now();for(const M of[D.remote,D.fading])for(const o of M.values()){if(o.sd==null)o.sd=Math.random()*1e3;curId=o.type==='balon'&&o.id!=null?o.id:o.sd;curAm=o.am??BAL_AMMO;const ox=o.x,oz=o.z;
      // drawn a moment behind the newest report, gliding between reports: smooth, and the hull and the guns turn just as they did on the other screen
      {const S=rAt(o,tn0);if(S==='end'){M.delete(o.id);continue}if(S){const jx=S.x-o.x,jz=S.z-o.z,jd=jx*jx+jz*jz;if(o.drawn&&jd<64&&jd>1e-4){const k=Math.min(1,rdt*16,Math.max(UNITS[o.type].sp*2.2,12)*rdt/Math.sqrt(jd));o.x+=jx*k;o.z+=jz*k}else if(o.drawn&&jd<1600){const k=Math.min(1,rdt*7,Math.max(UNITS[o.type].sp*2.2,12)*rdt/Math.sqrt(jd));o.x+=jx*k;o.z+=jz*k}else{o.x=S.x;o.z=S.z}o.drawn=1;     // small corrections are eased in over a few frames instead of snapping
        if(S.y!=null){const oy=o.y==null?S.y:o.y;o.y=S.y;o.vy=(o.y-oy)/Math.max(rdt,1e-3)}else o.y=null;o.sD=S.d;o.ta=S.ta||0;o.ta2=S.ta2||0}}
      if(o.fl&16)continue;curTA=o.type==='koc'||o.type==='gemi'||o.type==='atli'?o.ta||0:0;curTA2=o.type==='gemi'?o.ta2||0:0;
      if(o.bomb){o.bomb=0;if(o.type==='balon'){BTHROW.set(curId,now());const of2=BOFF.get(curId)||{x:0,z:0};ghostBomb(o.x+of2.x,20-5.3,o.z+of2.z,o.x+of2.x+(Math.random()-.5)*3,o.z+of2.z+(Math.random()-.5)*3)}
        else if(o.type==='ucak'){const d0=o.dir||0;for(let k=0;k<2;k++)setTimeout(()=>{const y=(o.y||PALT)-1.2;ghostBomb(o.x,y,o.z,o.x+Math.sin(o.dir||d0)*12+(Math.random()-.5)*3,o.z+Math.cos(o.dir||d0)*12+(Math.random()-.5)*3)},k*250)}}if(o.sD!=null)o.dir=o.sD;else{const mv=Math.hypot(o.x-ox,o.z-oz);if(mv>(naval(o.type)?.03:.01)){const w=Math.atan2(o.x-ox,o.z-oz);o.dir=o.dir==null?w:angLerp(o.dir,w,Math.min(1,rdt*(naval(o.type)?2.5:12)))}}let tkP=0;if(o.type==='koc'&&!(o.fl&2)){if(o.fireAt){if(now()>=o.fireAt){o.fireAt=0;o.fireT=now();const ga=(o.dir||0)+(o.ta||0),y0=unitY(UNITS.koc,o.x,o.z),m=tankBlast(o.x,o.z,ga,y0,camera.position.distanceToSquared(vp.set(o.x,y0,o.z))>260*260);fxAt(ME,o.x,o.z,'gemiTop');const tx=m.x+Math.sin(ga)*TANK_R*.8,tz=m.z+Math.cos(ga)*TANK_R*.8;tracer(m.x,m.y,m.z,tx,Math.max(heightAt(tx,tz),0)+2,tz,.07)}}
        const k=tankKick((now()-(o.fireT||-1e6))/1000);curRC=k[0];tkP=k[1]*Math.cos(o.ta||0);tankTick(o,o.x,o.z,o.dir||0,rdt,!(o.fl&4));{const T=tankLie(o.x,o.z,o.dir||0),k=Math.min(1,rdt*8);o.tlt=lerp(o.tlt||0,T.p,k);o.rol=lerp(o.rol||0,T.r,k);tkP-=o.tlt;curRoll=o.rol;if(o.y==null)o.ry=T.y}}
        if(o.type==='atli'){o.ay=atliRide(o,o.x,o.z,o.dir||0,rdt);tkP-=o.tlt;curRoll=o.rol}
        const of=num(o.from,D.seat),oh=o.type==='denizalti'&&!subSeen(o.x,o.z,of);if(o.fl&2){o.ft+=rdt;if(o.type==='gemi'){curTA=curTA2=0;shipSink(o,o.x,o.z,o.dir||0,o.ft,of)}else if(naval(o.type)){curTA=0;put(o.type,o.x,o.z,of,o.dir||0,false,-.45-Math.max(0,o.ft-.6)**1.6*.9,Math.min(.55,o.ft*.16));if(o.ft<3&&Math.random()<rdt*2)boom(o.x+(Math.random()-.5)*8,2.5,o.z+(Math.random()-.5)*8,3,'#ff7a2a')}else if(o.type==='ucak'){const y=Math.max(heightAt(o.x,o.z)+1,o.y??PALT);put('ucak',o.x,o.z,of,o.dir||0,true,y,planePose(o,o.x,y,o.z,o.dir||0,rdt,o.ft));if(Math.random()<rdt*14){puff(o.x,y,o.z,1.8,2.4,.14,.5,.3);flame(o.x,y,o.z,2,.25)}}else put(o.type,o.x,o.z,of,o.dir||0,false,Math.max(1,20-13*o.ft*o.ft),o.ft*1.1)}else if(o.type==='fuze'&&o.y!=null){const sp=Math.hypot(o.vx||0,o.vz||0)||UNITS.fuze.sp,pt=-Math.atan2(o.vy||0,sp);put('fuze',o.x,o.z,of,o.dir||0,false,o.y,clamp(pt,-1.3,1.3));const b=Math.sin(o.dir||0),c=Math.cos(o.dir||0);flame(o.x-b*3.2,o.y,o.z-c*3.2,1.6,.12);if(Math.random()<.6)puff(o.x-b*3,o.y,o.z-c*3,1.3,2.2,.88,.3,.25)}
        else put(o.type,o.x,o.z,of,o.dir||0,!(o.fl&4),o.type==='denizalti'?(slipAt(of,o.type,o.x,o.z)?.y??(oh?-2.9:-1.25)):o.type==='gemi'&&slipAt(of,o.type,o.x,o.z)?slipAt(of,o.type,o.x,o.z).y:o.type==='atli'?o.ay:o.y!=null?o.y:o.type==='koc'&&o.ry!=null?o.ry:null,o.type==='ucak'?planePose(o,o.x,o.y??PALT,o.z,o.dir||0,rdt,null):o.type==='drone'?(o.fl&4?0:.25):tkP,o.fl&1&&o.type!=='koc'?(now()/1200+o.sd)%1:null);if(o.type==='atli')curRoll=0;if(o.type==='atli'&&!(o.fl&2)&&!(o.fl&4)&&heightAt(o.x,o.z)<.2&&Math.random()<rdt*6)ripple(o.x-Math.sin(o.dir||0)*2.6,o.z-Math.cos(o.dir||0)*2.6,3.2);if((o.type==='dalgic'||o.type==='denizalti'&&!oh)&&heightAt(o.x,o.z)<.2&&Math.random()<rdt*7)ripple(o.x,o.z,4.5)}
  }
  for(const k of UKEYS)for(const m of IM[k]){const was=m.count;m.count=n[k];m.visible=n[k]>0;if(n[k]||was){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}
  drawBodies();chrFlush();
}
// effects
const SHOTS=240,shotPos=new Float32Array(SHOTS*6),shotLife=new Float32Array(SHOTS);let shotI=0;
const shotGeo=new THREE.BufferGeometry();shotGeo.setAttribute('position',new THREE.BufferAttribute(shotPos,3));
const shotLine=new THREE.LineSegments(shotGeo,new THREE.LineBasicMaterial({color:'#fff0b0'}));shotLine.frustumCulled=false;scene.add(shotLine);
function tracer(ax,ay,az,bx2,by,bz,life=.09){const i=shotI;shotI=(shotI+1)%SHOTS;shotPos.set([ax,ay,az,bx2,by,bz],i*6);shotLife[i]=life}
function shot(t,u){tracer(t.x,heightAt(t.x,t.z)+(t.top||5),t.z,u.x,unitY(UNITS[u.type],u.x,u.z)+1.2,u.z)}
// the tank's gun: a flash and a ring of smoke at the muzzle, dust blown off the ground round the hull, the whole tank rocks back,
// and a shell streaks to the target and bursts there (the damage itself is dealt by the caller, at once)
const tankMuzzle=(x,z,a,y0)=>({x:x+Math.sin(a)*5.7,y:y0+2.38,z:z+Math.cos(a)*5.7});
function tankBlast(x,z,a,y0,far){const m=tankMuzzle(x,z,a,y0),sx=Math.sin(a),sz=Math.cos(a);
  flame(m.x+sx*.6,m.y,m.z+sz*.6,3.2,.1);flame(m.x+sx*1.6,m.y+.1,m.z+sz*1.6,2.2,.12,sx*9,1,sz*9);flame(m.x,m.y,m.z,1.6,.08,-sz*6,0,sx*6);flame(m.x,m.y,m.z,1.6,.08,sz*6,0,-sx*6);
  if(!far){for(let k=0;k<4;k++)puff(m.x+sx*(1+k*.9),m.y,m.z+sz*(1+k*.9),1.3+k*.25,1.8+k*.3,.72,.5,.5);
    const gy=Math.max(heightAt(x,z),0)+.35;for(let k=0;k<10;k++){const b=k/10*6.283;puff(x+Math.cos(b)*3,gy,z+Math.sin(b)*3,1.4,1.3,.55,.3,1.6)}
    burst(m.x,m.y,m.z,5,['#ffe9a0','#ffb050','#fff'],9,.25,.12,4)}
  return m}
function tankFire(D,u,tx,ty,tz){u.fireT=now();u.face=Math.atan2(tx-u.x,tz-u.z);const y0=unitY(UNITS.koc,u.x,u.z),far=camera.position.distanceToSquared(vp.set(u.x,y0,u.z))>260*260,m=tankBlast(u.x,u.z,u.face,y0,far);
  fxAt(D,u.x,u.z,'gemiTop');tracer(m.x,m.y,m.z,tx,ty,tz,.07);const d=Math.hypot(tx-m.x,tz-m.z);
  const hf=u.foe&&(u.foe.ref||u.foe);shell(D,m.x,m.y,m.z,tx,tz,Math.max(.1,d/110),0,'tankm',(x,z)=>{areaOn(D,x,z,2.8,14,u.from,0,o=>o!==hf&&!allied(o.from,u.from));explode(x,z,.85);boom(x,Math.max(0,ty-heightAt(x,z)),z,1.4,'#ff8a30');fxAt(D,x,z,'gemiVur')},ty)}
function gunFx(D,u,x,y,z){
  const mg=u.type==='atli',s=Math.sin(u.face||0),c=Math.cos(u.face||0),mx0=u.x+s*(mg?2.9:2.2),my=mg?Math.max(unitY(UNITS.atli,u.x,u.z),.05)+2.3:unitY(UNITS.dalgic,u.x,u.z)+2.33,mz=u.z+c*(mg?2.9:2.2);
  tracer(mx0,my,mz,x+(Math.random()-.5)*1.2,y+(Math.random()-.5),z+(Math.random()-.5)*1.2,.06);
  if(Math.random()<.6)flame(mx0,my,mz,.9,.07);fxAt(D,u.x,u.z,mg?'mg':'tufek');
}
// debris and smoke share one instanced pool, so a big blast costs a single draw call
const PN=420,pts=[],pGeo=new THREE.IcosahedronGeometry(1,0),pMesh=new THREE.InstancedMesh(pGeo,new THREE.MeshBasicMaterial({color:'#fff'}),PN),pc=new THREE.Color();pMesh.frustumCulled=false;pMesh.setColorAt(0,pc);pMesh.count=0;scene.add(pMesh);
function burst(x,y,z,n,col,sp,life,size,grav=26,rise=0){
  for(let i=0;i<n&&pts.length<PN;i++){const a=Math.random()*6.28,e=Math.random(),s=sp*(.35+Math.random()*.75);pts.push({x,y,z,vx:Math.cos(a)*s*(1-e*.5),vy:s*(.4+e)+rise,vz:Math.sin(a)*s*(1-e*.5),t:0,l:life*(.6+Math.random()*.6),s:size*(.6+Math.random()*.8),g:grav,c:Array.isArray(col)?col[Math.random()*col.length|0]:col})}
}
function drawParts(dt){
  let k=0;for(let i=pts.length-1;i>=0;i--){const p=pts[i];p.t+=dt;if(p.t>=p.l){pts.splice(i,1);continue}
    p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.1&&p.g>0){p.y=.1;p.vy*=-.3;p.vx*=.6;p.vz*=.6}
    const q=1-p.t/p.l,sz=p.g<0?p.s*(1+p.t*2.2):p.s*Math.min(1,q*2);
    qt.setFromAxisAngle(UP,p.t*5);vp.set(p.x,p.y,p.z);vs.setScalar(sz);mx.compose(vp,qt,vs);pMesh.setMatrixAt(k,mx);pMesh.setColorAt(k,pc.set(p.c).multiplyScalar(p.g<0?.45+q*.55:1));k++}
  vs.set(1,1,1);pMesh.count=k;pMesh.instanceMatrix.needsUpdate=true;if(pMesh.instanceColor)pMesh.instanceColor.needsUpdate=true;
}
// a ring of pressure along the ground, plus a shake of the camera if it is close
const SHOCK=[];for(let i=0;i<8;i++){const m=new THREE.Mesh(new THREE.RingGeometry(.84,1,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffe2b0',transparent:true,opacity:0,depthWrite:false}));m.visible=false;scene.add(m);SHOCK.push({m,t:1,r:1})}
let shockI=0,quake=0;
function explode(x,z,big){
  const y=Math.max(heightAt(x,z),.2),wet=shoreOf(x,z)<WL;if(big>=1&&FLASH.length)flashAt(x,y,z,Math.min(2.4,big));
  if(wet){splash(x,z,big*1.6);const q=sndAt(x,z);if(q){if(big>1.2)SES.suBomba(.8*q.v,q.p);else SES.cup(.8*q.v,q.p,clamp(big*.6,.2,1))}}else{
    flame(x,y+1,z,4+big*3,.35);
    for(let i=0;i<Math.round(3+big*2);i++){const a=Math.random()*6.28,s=big*(2+Math.random()*3);flame(x,y+1,z,1.8+big*.9,.5,Math.cos(a)*s,s*.8,Math.sin(a)*s)}
    burst(x,y+1,z,Math.round(9*big),['#5b4a38','#3a2f26','#7a6650'],big*3,1.1,.28+big*.05);
    burst(x,y+1,z,Math.round(3*big),['#ffd27a','#ff9a30'],big*4,.6,.12,18);
    for(let i=0;i<Math.round(3+big*2.5);i++)puff(x+(Math.random()-.5)*big*2,y+1.5+Math.random()*big,z+(Math.random()-.5)*big*2,1.6+big*.9,3.4+big*.6,.13+Math.random()*.12,2.4+big*.5,big*.6);
    for(let i=0;i<Math.round(2+big);i++)puff(x,y+.5,z,1.2+big*.6,2.2,.42,.8,big*1.4)}
  const s=SHOCK[shockI];shockI=(shockI+1)%SHOCK.length;s.t=0;s.r=big*5;s.m.visible=true;s.m.position.set(x,y+.5,z);
  quake=Math.max(quake,big*.35*clamp(1-Math.hypot(x-view.x,z-view.z)/(view.d*1.4),0,1));
}
function splash(x,z,big){burst(x,.3,z,Math.round(8*big),['#ffffff','#d8f2ff','#9fdcf0'],big*2.4,.9,.22+big*.04,22);ripple(x,z,big*2.5);ripple(x,z,big*1.4)}
function sparks(x,z){const y=Math.max(heightAt(x,z),.2)+2;burst(x,y,z,4,['#ffe9a0','#fff','#ffb050'],7,.28,.09,20)}
function smokeTex(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.scale(2,2);
  for(let i=0;i<22;i++){const a=Math.random()*6.28,d=Math.random()*24,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,r=16+Math.random()*22,gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(.6,'rgba(255,255,255,.22)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128)}
  const id=g.getImageData(0,0,256,256);for(let i=0;i<id.data.length;i+=4){const k=.86+Math.random()*.14;id.data[i]*=k;id.data[i+1]*=k;id.data[i+2]*=k}g.putImageData(id,0,0);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
function fireTex(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,235,170,.9)');gr.addColorStop(.6,'rgba(255,140,40,.35)');gr.addColorStop(1,'rgba(255,80,0,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const LIGHT_V=new THREE.Vector3(0,1,0);
function spritePool(tex,cap,additive){
  const q=new THREE.PlaneGeometry(1,1),geo=new THREE.InstancedBufferGeometry();geo.index=q.index;geo.setAttribute('position',q.attributes.position);geo.setAttribute('uv',q.attributes.uv);
  const P3=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3),C4=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4),S2=new THREE.InstancedBufferAttribute(new Float32Array(cap*2),2);
  for(const a of[P3,C4,S2])a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('iPos',P3);geo.setAttribute('iCol',C4);geo.setAttribute('iSR',S2);geo.instanceCount=0;
  const mat=new THREE.ShaderMaterial({uniforms:{map:{value:tex},fogC:{value:SKY},lv:{value:LIGHT_V}},transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
    vertexShader:`attribute vec3 iPos;attribute vec4 iCol;attribute vec2 iSR;varying vec2 vUv,vQ;varying vec4 vC;varying float vSh,vF;
      void main(){vUv=uv;vC=iCol;vec4 mv=modelViewMatrix*vec4(iPos,1.);float c=cos(iSR.y),s=sin(iSR.y);vec2 q=mat2(c,s,-s,c)*position.xy;vQ=q;vSh=.72+.5*(q.y+.5);mv.xy+=q*iSR.x;vF=smoothstep(430.,1250.,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D map;uniform vec3 fogC,lv;varying vec2 vUv,vQ;varying vec4 vC;varying float vSh,vF;
      void main(){vec4 t=texture2D(map,vUv);vec2 d=vQ*2.;vec3 nn=normalize(vec3(d,sqrt(max(0.,1.-dot(d,d)))+.35));float lit=.42+.78*max(dot(nn,lv),0.);vec3 c=vC.rgb*t.rgb*${additive?'1.':'lit'};gl_FragColor=vec4(${additive?'c':'mix(c,fogC,vF)'},t.a*vC.a);
      #include <colorspace_fragment>
      }`});
  const m=new THREE.Mesh(geo,mat);m.frustumCulled=false;m.renderOrder=additive?4:3;scene.add(m);
  return{list:[],cap,cap0:cap,geo,P3,C4,S2};
}
const SMOKE=spritePool(smokeTex(),small?260:450,false),FIRE=spritePool(fireTex(),small?120:240,true);
function puff(x,y,z,size,life,grey,vy=2.6,spread=1){if(SMOKE.list.length>=SMOKE.cap)SMOKE.list.shift();
  SMOKE.list.push({x,y,z,vx:(Math.random()-.5)*spread*2+.6,vy:vy*(.6+Math.random()*.6),vz:(Math.random()-.5)*spread*2+.25,t:0,l:life*(.75+Math.random()*.5),s:size*(.7+Math.random()*.5),g:size*(1.2+Math.random()),r:Math.random()*6.28,w:(Math.random()-.5)*.6,c:grey})}
function flame(x,y,z,size,life,vx=0,vy=0,vz=0){if(FIRE.list.length>=FIRE.cap)FIRE.list.shift();FIRE.list.push({x,y,z,vx,vy,vz,t:0,l:life*(.8+Math.random()*.4),s:size*(.8+Math.random()*.4),r:Math.random()*6.28})}
function drawSprites(dt){
  LIGHT_V.copy(SUN_DIR).transformDirection(camera.matrixWorldInverse);
  {const L0=SMOKE.list;let k=0;for(let i=L0.length-1;i>=0;i--){const p=L0[i];p.t+=dt;if(p.t>=p.l){L0.splice(i,1);continue}}
   for(const p of L0){const f=p.t/p.l,dmp=Math.exp(-dt*.9);p.vx*=dmp;p.vz*=dmp;p.vy*=Math.exp(-dt*.35);p.x+=(p.vx+.7)*dt;p.y+=p.vy*dt;p.z+=(p.vz+.3)*dt;p.r+=p.w*dt;
     const g=p.c+(1-p.c)*f*.5,a=Math.min(1,p.t/.25)*Math.pow(1-f,1.6)*.72;
     SMOKE.P3.setXYZ(k,p.x,p.y,p.z);SMOKE.C4.setXYZW(k,g,g*.98,g*.95,a);SMOKE.S2.setXY(k,p.s+p.g*Math.sqrt(p.t),p.r);k++}
   SMOKE.geo.instanceCount=k;for(const a of[SMOKE.P3,SMOKE.C4,SMOKE.S2])a.needsUpdate=true}
  {const L0=FIRE.list;let k=0;for(let i=L0.length-1;i>=0;i--){const p=L0[i];p.t+=dt;if(p.t>=p.l)L0.splice(i,1)}
   for(const p of L0){const f=p.t/p.l;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=.9;p.vz*=.9;p.vy=p.vy*.9+dt*6;
     FIRE.P3.setXYZ(k,p.x,p.y,p.z);FIRE.C4.setXYZW(k,1,lerp(.95,.4,f),lerp(.75,.08,f),(1-f)*(1-f));FIRE.S2.setXY(k,p.s*(.6+f*.9),p.r);k++}
   FIRE.geo.instanceCount=k;for(const a of[FIRE.P3,FIRE.C4,FIRE.S2])a.needsUpdate=true}
}
// every flash in the game goes through here: fire for blasts, soft puffs for dust, trails and splashes
function boom(x,y,z,r,col){
  const yy=y+heightAt(x,z);
  if(col==='#eaf7ff'||col==='#ffffff'){burst(x,Math.max(yy,.2),z,3,['#ffffff','#d8f2ff'],r*3,.6,.12,22);return}
  if(col==='#c9c9c9'){puff(x,yy,z,1.4,2.4,.86,.4,.3);return}
  if(col==='#d0d0d0'){puff(x,yy,z,1.6,1.4,.62,1.4,.6);return}
  if(col==='#9a8468'){puff(x,yy,z,1.1,1.1,.5,.8,.4);return}
  flame(x,yy,z,r*2.4,.32);if(r>1.2)flame(x+(Math.random()-.5)*r,yy+r*.4,z+(Math.random()-.5)*r,r*1.7,.45,0,2,0);
  const n=r<1.1?(Math.random()<.3?1:0):Math.min(4,Math.round(r*.7));for(let i=0;i<n;i++)puff(x+(Math.random()-.5)*r,yy+r*.3,z+(Math.random()-.5)*r,r*.9,2.2+r*.35,.18+Math.random()*.12,2+r*.3,r*.4);
}
const SHM=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,10,8),new THREE.MeshStandardMaterial({color:'#24272a',roughness:.5,metalness:.4}),220);SHM.frustumCulled=false;SHM.count=0;scene.add(SHM);
// the bombs in a balloon's basket: twenty racked round the inside of the wall, fuzes over the rim, one fewer for every one dropped
const BOMBI=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.11,.34,3,8),new THREE.MeshStandardMaterial({color:'#2a2c2f',roughness:.5,metalness:.4}),800),BOMBF=new THREE.InstancedMesh(new THREE.ConeGeometry(.06,.16,6).translate(0,.3,0),new THREE.MeshStandardMaterial({color:'#c9a443',roughness:.4,metalness:.6}),800);
for(const m of[BOMBI,BOMBF]){m.frustumCulled=false;m.count=0;m.castShadow=true;scene.add(m)}let bombN=0;const BOMBP=[...Array(20)].map((_,k)=>{const sd=k/5|0,t=((k%5)-2)*.5,R0=1.42-.22;return[sd===0?t:sd===1?R0:sd===2?-t:-R0,-4.45+.12,sd===0?-R0:sd===1?t:sd===2?R0:-t]});
function basketBombs(M){for(let k=0;k<Math.min(curAm,20)&&bombN<800;k++){const p=BOMBP[k];mt.makeTranslation(p[0],p[1],p[2]);mo.copy(M).multiply(mt);BOMBI.setMatrixAt(bombN,mo);BOMBF.setMatrixAt(bombN,mo);bombN++}}
function bombsFlush(){for(const m of[BOMBI,BOMBF]){m.count=bombN;m.instanceMatrix.needsUpdate=true}bombN=0}
const MRM=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.5,1,3,8).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:'#8a7a4a',roughness:.4,metalness:.6}),120);MRM.frustumCulled=false;MRM.count=0;scene.add(MRM);     // a pointed shell, sized to the gun that fired it
const RKM=new THREE.InstancedMesh(new THREE.CylinderGeometry(.2,.2,1.8,8).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:'#e8eaec',roughness:.4}),80);RKM.frustumCulled=false;RKM.count=0;scene.add(RKM);
const ZF=new THREE.Vector3(0,0,1),tv=new THREE.Vector3();
function drawShells(dt){
  let a=0,b=0,c2=0;
  for(let i=SHELLS.length-1;i>=0;i--){const s=SHELLS[i];     // newest first: a fresh bomb is always drawn, even in the thick of a battle
    if(s.kind==='roket'){tv.set(s.vx,s.vy,s.vz).normalize();qt.setFromUnitVectors(ZF,tv);vp.set(s.x,s.y,s.z);mx.compose(vp,qt,vs);if(b<80)RKM.setMatrixAt(b++,mx);puff(s.x,s.y,s.z,.9,1.6,.9,.2,.15);flame(s.x-tv.x,s.y-tv.y,s.z-tv.z,1.4,.08);continue}
    const k=Math.min(1,s.t/s.dur),gy=s.y1!=null?s.y1:Math.max(heightAt(s.x1,s.z1),0),x=lerp(s.x0,s.x1,k),z=lerp(s.z0,s.z1,k),y=s.kind==='bomb'?lerp(s.y0,gy,k*k):lerp(s.y0,gy,k)+s.arc*4*k*(1-k);
    if(s.kind==='mermi'||s.kind==='tankm'||s.kind==='art'||s.kind==='gemim'){const k2=Math.min(1,k+.02),x2=lerp(s.x0,s.x1,k2),z2=lerp(s.z0,s.z1,k2),y2=lerp(s.y0,gy,k2)+s.arc*4*k2*(1-k2);tv.set(x2-x,y2-y,z2-z);if(tv.lengthSq()<1e-8)tv.set(0,0,1);tv.normalize();qt.setFromUnitVectors(ZF,tv);const sz2=s.kind==='mermi'?.06:s.kind==='tankm'?.15:s.kind==='gemim'?.24:.17;vp.set(x,y,z);vs.set(sz2,sz2,sz2*3.2);mx.compose(vp,qt,vs);if(c2<120)MRM.setMatrixAt(c2++,mx);if(Math.random()<dt*22)puff(x,y,z,.3,.6,.85,0,.05);continue}
    const sz=s.kind==='bomb'?.8:s.kind==='frag'?.28:s.kind==='tank'?.3:.62;qt.identity();vp.set(x,y,z);vs.set(sz,sz,s.kind==='bomb'?1.8:sz);mx.compose(vp,qt,vs);if(a<220)SHM.setMatrixAt(a++,mx);
    if(s.kind==='top'){if(Math.random()<dt*28)puff(x,y,z,.45,.9,.8,0,.08);if(k<.25&&Math.random()<dt*20)flame(x,y,z,.7,.06)}
    else if(s.kind==='frag'&&Math.random()<dt*10)puff(x,y,z,.4,.8,.4,0,.1)}
  vs.set(1,1,1);SHM.count=a;RKM.count=b;MRM.count=c2;SHM.instanceMatrix.needsUpdate=true;RKM.instanceMatrix.needsUpdate=true;MRM.instanceMatrix.needsUpdate=true;
}
let MIDV=null;const vc=new THREE.Color();
function midVis(){const g=new THREE.Group(),N=192,r0=MID.r-1.6,r1=MID.r,pos=new Float32Array((N+1)*2*3),idx=[];
  const yAt=(x,z)=>Math.max(onDeck(x,z)?dkH(x,z):heightAt(x,z),.2)+.035;
  for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,c=Math.cos(a),sn=Math.sin(a);for(let k=0;k<2;k++){const r=k?r1:r0,x=MID.x+c*r,z=MID.z+sn*r;pos.set([x,yAt(x,z),z],(i*2+k)*3)}if(i<N){const a0=i*2;idx.push(a0,a0+1,a0+2,a0+1,a0+3,a0+2)}}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setIndex(idx);
  const mat=new THREE.MeshBasicMaterial({color:'#ffd84a',transparent:true,opacity:.75,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});const ring=new THREE.Mesh(geo,mat);ring.renderOrder=3;ring.frustumCulled=false;g.add(ring);
  if(false){const sm=new THREE.MeshStandardMaterial({color:'#6b5232',roughness:.8}),gm=new THREE.MeshStandardMaterial({color:'#ffd84a',metalness:.5,roughness:.35,emissive:'#5a4210'});for(let k=0;k<16;k++){const a=k/16*Math.PI*2,x=MID.x+Math.cos(a)*(MID.r+.4),z=MID.z+Math.sin(a)*(MID.r+.4),y=yAt(x,z);const st=new THREE.Mesh(new THREE.CylinderGeometry(.1,.13,1.6,6),sm);st.position.set(x,y+.7,z);st.castShadow=true;g.add(st);const tp=new THREE.Mesh(new THREE.SphereGeometry(.2,8,6),gm);tp.position.set(x,y+1.55,z);g.add(tp)}}     // gilded stakes mark the ring
  if(false){     // the old standing stones round the middle island, some fallen, between the four roads
    const st=new THREE.MeshStandardMaterial({color:'#a49c8c',roughness:.95});for(let k=0;k<12;k++){const a=k/12*Math.PI*2+.26;if(Math.abs(((a%(Math.PI/2))+Math.PI/2)%(Math.PI/2)-Math.PI/4)<.28)continue;const r=MID.r+2.6,x=Math.cos(a)*r,z=Math.sin(a)*r,y=heightAt(x,z),hgt=k%3===1?1.4:3+(k%2)*1.2;
      const m=new THREE.Mesh(new THREE.BoxGeometry(1.1,hgt,.8),st);m.position.set(x,y+hgt/2-.15,z);m.rotation.y=-a;if(k%3===1){m.rotation.z=1.45;m.position.y=y+.45}m.castShadow=m.receiveShadow=true;g.add(m)}
    const b=new THREE.Mesh(new THREE.CylinderGeometry(1.7,2.1,.7,10),st);b.position.set(0,heightAt(0,0)+.3,0);b.receiveShadow=true;g.add(b)}
  let flag=null;if(DUEL||!KARA){const y0=heightAt(MID.x,MID.z)+(DUEL?0:.6),pole=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,9,8),new THREE.MeshStandardMaterial({color:'#5a4630',roughness:.8}));pole.position.set(MID.x,y0+4.5,MID.z);pole.castShadow=true;g.add(pole);var mpole=[pole];
    const top=new THREE.Mesh(new THREE.SphereGeometry(.32,10,8),new THREE.MeshStandardMaterial({color:'#ffd84a',metalness:.6,roughness:.3}));top.position.set(MID.x,y0+9.1,MID.z);g.add(top);mpole.push(top);
    const fg=new THREE.PlaneGeometry(3.4,2.1,12,4);fg.translate(1.7,0,0);flag=new THREE.Mesh(fg,new THREE.MeshStandardMaterial({color:'#efe3c2',side:THREE.DoubleSide,roughness:.9}));flag.position.set(MID.x+.1,y0+7.6,MID.z);flag.castShadow=true;g.add(flag);mpole.push(flag)}
  scene.add(g);return{g,ring,mat,flag,pole:typeof mpole!=='undefined'?mpole:null}}
function drawMid(dt){if(!midOn()){if(MIDV)MIDV.g.visible=false;return}if(!MIDV)MIDV=midVis();MIDV.g.visible=true;
  const t=now()/1000,col=midOwn>=0?TEAM[midOwn]:midOwn===-2?'#ff5a3a':'#ffd84a';MIDV.mat.color.lerp(vc.set(col),Math.min(1,dt*4));MIDV.mat.opacity=.78+.17*Math.sin(t*(midOwn===-2?9:2.2));
  if(MIDV.flag){MIDV.flag.material.color.lerp(vc.set(midOwn>=0?TEAM[midOwn]:'#efe3c2'),Math.min(1,dt*3));const p=MIDV.flag.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);{const w=windG(t),sp=2+4.5*w;p.setZ(i,((Math.sin(t*sp-x*1.7)*.32+Math.sin(t*sp*1.75-x*3)*.08)*(.35+.65*w)-(1-w)*.5*x/3.4)*x/3.4)}}p.needsUpdate=true;MIDV.flag.geometry.computeVertexNormals()}}
function drawFx(dt){drawWreck(dt);bombsFlush();drawMid(dt);poleUp();waveFlags();
  drawShells(dt);updateSites(dt);
  drawParts(dt);
  for(const s of SHOCK){if(s.t>=1)continue;s.t+=dt/.55;s.m.scale.setScalar(.5+s.t*s.r);s.m.material.opacity=.7*(1-s.t);if(s.t>=1)s.m.visible=false}
  debTick(dt);
  for(let i=wreck.length-1;i>=0;i--){const w=wreck[i];w.t+=dt;w.g.position.y-=dt*(1+w.t*7);w.g.rotation.x+=dt*w.r;w.g.rotation.z-=dt*w.r*.6;if(w.t>1.5){scene.remove(w.g);w.g.traverse(o=>{if(o.geometry)o.geometry.dispose()});wreck.splice(i,1)}}
  for(let i=0;i<SHOTS;i++)if(shotLife[i]>0){shotLife[i]-=dt;if(shotLife[i]<=0)shotPos.fill(0,i*6,i*6+6)}
  shotGeo.attributes.position.needsUpdate=true;
  for(const D of P)for(const t of D.towers){const h=t.mesh;if(!h)continue;if(t.shake>0){t.shake-=dt;h.shake=Math.max(t.shake,0);if(t.shake<=0)h.tpl.dirty=true}
    if(t.yaw!=null&&h.yaw!==t.yaw){h.yaw=angLerp(h.yaw,t.yaw,Math.min(1,dt*14));if(Math.abs(h.yaw-t.yaw)<.002)h.yaw=t.yaw;h.tpl.hdirty=true}
    if(t.kick>0){t.kick=Math.max(0,t.kick-dt*2.5);h.kick=t.kick;h.tpl.hdirty=true}}
  aimRemote(dt);drawSmoke(dt);drawRuin(dt);drawGates(dt);
  drawArchers(dt);
  for(let i=0;i<KARCH.length;i++){const k=KARCH[i];if(!k)continue;const D=P[i];
    if(k.rd){const want=D&&D.on&&!D.dead&&(now()-(D.roofDoorT||-1e9)<2200||D.msState===1&&!local(D))?1:0;k.rdo+=(want-k.rdo)*Math.min(1,dt*5);k.rd.rotation.y=k.rd.userData.a0-k.rdo*1.75;k.rd.visible=!(D&&D.dead)&&csOf(D)[8]<=.5}     // the stair-head door swings open for the workers
    k.m.visible=!!(D&&D.on&&!D.dead&&D.msState&&csOf(D)[8]<=.5);if(!k.m.visible)continue;
    // while the workers build it the silo collar rises course by course out of the roof; nothing appears all at once
    {const pr=D.msState===1?clamp(1-(local(D)?D.msT/MS_T:.5),0,1):1,sy=.04+.96*pr;if(k.m.scale.y!==sy){k.m.scale.y=sy;k.m.position.y=k.y0??(k.y0=k.m.position.y)}for(const d of k.doors)d.visible=pr>=.92}
    // the silo's cycle: ready (doors open, the nose just showing), fired (the missile climbs out, the doors shut), reloading (a new one is raised), ready again
    const T=(now()-k.fireT)/1000,CD=FUZE_CD,built=D.msState===2;let open,my;
    if(!built){open=0;my=-5.6}else if(T<.7){open=1;my=-3.6+T*T/.49*7}else if(T<1.8){open=1-(T-.7)/1.1;my=-5.6}else if(T<CD-1.4){open=0;my=-5.6}else if(T<CD){const e=(T-CD+1.4)/1.4;open=Math.min(1,e*2);my=-5.6+2*e}else{open=1;my=-3.6}
    k.ms.visible=built&&my>-5.5&&!(T>=.7&&T<1.8);k.ms.position.y=my;const op=open*open*(3-2*open);k.doors[0].rotation.z=op*1.9;k.doors[1].rotation.z=-op*1.9;if(!built)k.ms.visible=false}
  drawTowers();
  drawSprites(dt);animPlaza(dt);animProps(dt);WIND.value=now()/1000;drawBirds();drawWorld(dt);
}
const wreck=[];
// ---------- wreckage: whatever is destroyed breaks up where everyone can see it ----------
// the burnt-out parts are cut from the very model that was standing there: they are thrown, tumble, come to rest, burn, smoke, and in the end sink into the ground (or the sea)
const CHARM=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.97,vertexColors:true,side:THREE.DoubleSide}),WKG={},WRK=[],WKQ=[],CORPS=[],WKT=['koc','atli','ucak','drone','balon','denizalti','gemi'],WRK_MAX=SMALL?56:110;
// every kind of machine comes apart in several ways: where it splits is picked anew each time it is destroyed (the number travels to the other screens, so all see the same one)
const TUR=k=>k==='tur'||k==='tkg',WCUT={
  koc:[(c,k)=>TUR(k)?1:0,(c,k)=>TUR(k)?1:c.x<-1.05?2:0,(c,k)=>k==='tkg'?1:k==='tur'?2:0,(c,k)=>TUR(k)?1:c.z>.2?0:2,(c,k)=>k==='tkg'?1:c.x>1.05?2:0],
  atli:[(c,k)=>k==='tur'?1:c.z>0?0:2,(c,k)=>k==='tur'?1:c.x>0?0:2,(c,k)=>k==='tur'?1:0,(c,k)=>c.z>1?0:c.z<-1.2?1:2,(c,k)=>k==='tur'?1:c.x+c.z*.5>.3?0:2],
  ucak:[c=>c.x<-1.75?0:c.x>1.75?1:c.z>2.2?2:c.z<-2.4?3:4,c=>c.x<-1.75?0:c.x>1.75?1:2,c=>c.x>1.75?0:c.z<-2.4?1:2,c=>c.x<-4.2?0:c.x>4.2?1:c.z<-2.4?2:3,c=>c.z<-1.2?0:c.x<-1.75?1:2],
  drone:[c=>c.x<0?0:1,c=>(c.x<0?0:1)+(c.z<0?0:2),c=>Math.hypot(c.x,c.z)<.55?0:c.x>0&&c.z>0?1:c.x<0&&c.z<0?2:0,c=>c.z<0?0:1,c=>Math.hypot(c.x,c.z)<.55?0:1+(c.x<0?0:1)+(c.z<0?0:2),c=>c.x>0&&c.z>0?1:0],
  balon:[c=>c.y<-3.4?0:-1,c=>c.y<-3.4?c.x<0?0:1:-1,c=>c.y<-3.4?0:c.y<-1.5&&c.x>.4?1:-1],
  denizalti:[c=>c.z<0?0:1,c=>c.z<-2?0:c.z>2.4?1:2,c=>0,c=>c.y>1.2?1:c.z>1.5?0:2],
  gemi:[c=>c.z>-.4?0:1,c=>c.z>2.4?0:c.z<-3?1:2]};
function wreckGeo(t,v=0){const K=t+v;if(WKG[K])return WKG[K];const B=[],c=new THREE.Vector3(),cut=WCUT[t][v%WCUT[t].length];
  for(const m of IM[t]){const g=m.geometry,p=g.attributes.position.array,n=g.attributes.normal.array,co=g.attributes.color.array,k=m.userData.swing?m.userData.swing.k:'',cs=g.attributes.color.itemSize,fresh=t==='gemi'||t==='denizalti';
    for(let i=0;i+8<p.length;i+=9){c.set((p[i]+p[i+3]+p[i+6])/3,(p[i+1]+p[i+4]+p[i+7])/3,(p[i+2]+p[i+5]+p[i+8])/3);const b=cut(c,k);if(b<0)continue;const Q=B[b]||(B[b]={p:[],n:[],c:[]});
      for(let q=0;q<9;q++){Q.p.push(p[i+q]);Q.n.push(n[i+q])}
      for(let q=0;q<3;q++){const w=i/3+q,x=p[i+q*3],y=p[i+q*3+1],z=p[i+q*3+2],so=.5+.5*Math.sin(x*2.3+z*1.7+y*3.1)*Math.sin(z*3.9-x*1.3),d=fresh?.45+.45*so:.16+.3*so;for(let e=0;e<3;e++)Q.c.push(co[w*cs+e]*d+(e===0?.025:e===1?.018:.012))}}}     // sooty, with a little of the old paint still showing
  return WKG[K]=B.map(Q=>{if(!Q)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(Q.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(Q.c,3));
    g.computeBoundingBox();const b=g.boundingBox,ce=b.getCenter(new THREE.Vector3());g.translate(-ce.x,-ce.y,-ce.z);return{g,c:ce,hh:(b.max.y-b.min.y)/2,r:Math.max(b.max.x-b.min.x,b.max.z-b.min.z)/2,hx:(b.max.x-b.min.x)/2,hz:(b.max.z-b.min.z)/2}}).filter(Boolean)}
function addPiece(geo,mat,x,y,z,o){while(WRK.length>=WRK_MAX){let q=WRK.findIndex(w=>w.bit);if(q<0)q=0;const w=WRK.splice(q,1)[0];scene.remove(w.m)}
  const m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;m.rotation.order='YXZ';m.position.set(x,y,z);m.rotation.set(o.rx||0,o.ry||0,o.rz||0);if(o.sc)m.scale.set(...o.sc);scene.add(m);const w=Object.assign({m,t:0,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,hh:.3,r:1,life:24,burn:0,rest:0},o);WRK.push(w);return w}
// t: what it was, at x,y,z facing d; sp: how fast it was going
function spawnWreck(t,x,y,z,d,sp,v=0){const R=Math.random,sn=Math.sin(d),cn=Math.cos(d),far=camera.position.distanceToSquared(vp.set(x,y,z))>330*330;if(far)return;
  if(t===102){hangRuin(x,z,d);return}if(t>=100){rubble(x,z,t);return}
  const k=WKT[t];if(!k||!IM[k])return;const wet=heightAt(x,z)<-.35&&!onDeck(x,z),nv=WCUT[k].length,V=v%nv,F=.65+((v>>3)%8)/7*.9;     // F: how violently this one goes up
  wreckGeo(k,V).forEach((P0,i)=>{const c=P0.c,wx=x+c.x*cn+c.z*sn,wz=z-c.x*sn+c.z*cn,o={ry:d,hh:P0.hh,r:P0.r,hx:P0.hx,hz:P0.hz,vx:sn*sp*(.45+R()*.3),vz:cn*sp*(.45+R()*.3),vy:(2+R()*3)*F,burn:8+R()*10,life:26+R()*8,k};
    const ox=c.x*cn+c.z*sn,oz=-c.x*sn+c.z*cn,ol=Math.hypot(ox,oz)||1,kick=f=>{o.vx+=ox/ol*f*(.5+R())*F;o.vz+=oz/ol*f*(.5+R())*F};
    if(k==='koc'){if(i===0){o.vy=1.2*F;o.life=36;o.burn=22;o.lie=1;if(V===3){kick(3);o.vy=3;o.wx=(R()-.5)*1.4}else if(V===4)o.lean=.22;else if(V===1)o.lean=-.2}
      else if(V===2&&i===2){o.vy=2.6;kick(.6);o.wz=(R()-.5)*1.2;o.life=34;o.burn=16;o.tiltX=.35}     // this time the turret only slumps off its ring
      else{const up=V===3?12:9;o.vy=(up+R()*3)*F;o.vx=(R()-.5)*8;o.vz=(R()-.5)*8;o.wx=(R()-.5)*6;o.wy=(R()-.5)*5;o.wz=(R()<.5?-1:1)*(2+R()*3);o.life=32;if(V===1&&i===2||V===4&&i===2){o.vy=3;kick(5);o.wx*=.3}}}     // the ammunition goes up: the turret is blown clean off the hull
    else if(k==='atli'&&V===2&&i===0){o.vy=6.5*F;o.wz=(R()<.5?-1:1)*(2.4+R()*1.4);o.wx=(R()-.5);o.lie=0;kick(1.5);o.life=32}     // flipped right over in one piece
    else if(k==='gemi'||k==='denizalti'){o.vy=.6;o.burn=k==='gemi'?5:0;o.life=30;o.wx=(c.z>0?-1:1)*(.1+R()*.12)*(V===2?1.6:1);o.wz=(R()-.5)*.16;o.wy=(R()-.5)*.1;o.vx*=.3;o.vz*=.3;o.slow=1}
    else{kick(k==='ucak'?6:k==='atli'?4.5:k==='drone'?6:2.5);o.vy=(k==='ucak'?3+R()*4:k==='drone'?1+R()*4:3+R()*3)*F;const w=k==='drone'?14:k==='ucak'&&V===2?6:4;o.wx=(R()-.5)*w;o.wy=(R()-.5)*w;o.wz=(R()-.5)*w;if(k==='drone'){o.life=9+R()*3;o.burn=V===5||V===2?5:2+R()*2}}
    if(wet&&k!=='ucak'&&!o.slow){o.vy*=.5}addPiece(P0.g,CHARM,wx,y+c.y,wz,o)});
  // small bits of its own colour rain down round it, a different handful every time
  const bits=k==='drone'?4+(v>>5)%5:k==='balon'?0:6+(v>>5)%8;for(let q=0;q<bits;q++){const a=R()*6.283,g=RUBG[4+(R()*3|0)],sc=(k==='drone'?.35:.8)*(.6+R()*.9);addPiece(g,SCRAP,x+Math.cos(a)*.8,y+1+R(),z+Math.sin(a)*.8,{hh:.06,r:.3,hx:.2,hz:.2,sc:[sc,sc,sc],ry:R()*6,rx:R()*3,vx:Math.cos(a)*(3+R()*7)*F+sn*sp*.4,vz:Math.sin(a)*(3+R()*7)*F+cn*sp*.4,vy:(4+R()*7)*F,wx:(R()-.5)*16,wy:(R()-.5)*12,wz:(R()-.5)*16,life:10+R()*10,burn:R()<.25?2.5:0,bit:1})}
  if(k==='koc'&&F>1.1&&!wet)for(let q=0;q<7;q++)setTimeout(()=>{flame(x,y+2+q*.5,z,1.7-q*.1,.4);if(q===3)boom(x,y+2.4,z,2.6,'#ffb347')},500+q*130);     // the worst of them cook off a second time
  if(k==='balon'){const C0=new THREE.Color(TEAM[0]);for(let q=0;q<5+(v>>4)%4;q++){const a=R()*6.283,r=1+R()*3;addPiece(RUBG[7+(R()*2|0)],ragM(),x+Math.cos(a)*r,y+5+R()*5,z+Math.sin(a)*r,{hh:.05,r:1,hx:.8,hz:.6,ry:R()*6,rx:R()*2,vx:Math.cos(a)*2.4,vz:Math.sin(a)*2.4,vy:1+R()*2,wx:(R()-.5)*3,wy:(R()-.5)*3,wz:(R()-.5)*3,life:15+R()*8,burn:R()<.6?5:0,fl:1,bit:1,sc:[1+R(),1,1+R()]})}}
  if(wet){splash(x,z,k==='ucak'?6:3.4);ripple(x,z,9)}}
let RAGM=null;const ragM=()=>RAGM||(RAGM=new THREE.MeshStandardMaterial({color:'#8a7f72',roughness:1,side:THREE.DoubleSide}));
const SCRAP=new THREE.MeshStandardMaterial({color:'#3b3a38',roughness:.8,metalness:.25});
// a hangar comes down: sheets of bent roof, ribs and wall panels fall in on themselves and lie there smoking
function hangRuin(x,z,d){const R=Math.random,sn=Math.sin(d),cn=Math.cos(d),y=heightAt(x,z)+.4,n=SMALL?13:20;for(let i=0;i<n;i++){const a=(R()-.5)*15,b=(R()-.5)*13,rib=i%4===3,g=rib?RUBG[9]:RUBG[10+(i%2)];
    addPiece(g,rib?STEEL:SCRAPS,x+a*cn+b*sn,y+1.5+R()*4,z-a*sn+b*cn,{hh:.12,r:1.6,hx:1.4,hz:1.2,ry:R()*6,rx:(R()-.5)*1.6,rz:(R()-.5),vx:(R()-.5)*5,vz:(R()-.5)*5,vy:1+R()*5,wx:(R()-.5)*4,wy:(R()-.5)*2,wz:(R()-.5)*4,life:50+R()*25,burn:i<4?16:0,tilt:.7})}
  for(let i=0;i<(SMALL?7:14);i++)puff(x+(R()-.5)*14,y+R()*3,z+(R()-.5)*12,3.4,3.6,.5,1.2,2)}
const SCRAPS=new THREE.MeshStandardMaterial({color:'#a9b1b4',roughness:.7,metalness:.15,side:THREE.DoubleSide});
const RUBG=[new THREE.BoxGeometry(1,.7,.8),new THREE.BoxGeometry(1.5,.4,.6),new THREE.BoxGeometry(.28,.28,2.7),new THREE.BoxGeometry(.7,.24,.42),new THREE.BoxGeometry(.55,.05,.35),new THREE.CylinderGeometry(.05,.07,.7,5),new THREE.BoxGeometry(.3,.16,.22),
  new THREE.PlaneGeometry(1.4,1.1,3,2).rotateX(-1.57),new THREE.PlaneGeometry(.9,1.5,2,3).rotateX(-1.57),new THREE.TorusGeometry(3,.11,5,9,1.5),...[1,2].map(q=>{const g=new THREE.PlaneGeometry(3.4,2.6,5,4).rotateX(-1.57),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i)*1.3*q+q)*.32+Math.cos(p.getZ(i)*1.7)*.16);g.computeVertexNormals();return g})];
{const p=RUBG[7].attributes.position;for(let i=0;i<p.count;i++)p.setY(i,Math.sin(i*2.1)*.12);RUBG[7].computeVertexNormals()}
function rubble(x,z,t){const R=Math.random,n=t===101?6:SMALL?8:11,y=Math.max(heightAt(x,z),0);for(let i=0;i<n;i++){const g=t===101?(R()<.7?0:1):i%4,a=R()*6.283,d=R()*1.5,s=.75+R()*.6,G=RUBG[g],p=G.parameters;
    addPiece(G,g===2?WOOD:g===3?BAGM:STONE,x+Math.cos(a)*d,y+1+R()*3.5,z+Math.sin(a)*d,{hh:p.height*s/2,r:.6*s,sc:[s,s,s],ry:R()*6,rx:(R()-.5)*2,vx:Math.cos(a)*(2+R()*4),vz:Math.sin(a)*(2+R()*4),vy:3+R()*4,wx:(R()-.5)*8,wy:(R()-.5)*6,wz:(R()-.5)*8,life:22+R()*8,burn:i<2?9:0,tilt:.3})}
  for(let i=0;i<(SMALL?4:7);i++)puff(x+(R()-.5)*3,y+1+R()*2,z+(R()-.5)*3,2.4,3,.55,1.2,1.4)}
// the side that runs the unit says what broke up and where; the others see it from the next snapshot
function wreckOf(t,x,y,z,d,sp){if(TUT&&t===100)return;const i=typeof t==='number'?t:WKT.indexOf(t);if(i<0)return;const v=Math.random()*1024|0;spawnWreck(i,x,y,z,d||0,sp||0,v);if(net&&WKQ.length<24&&!P.every(p=>!p.on||p===ME||p.bot))WKQ.push([i,+x.toFixed(1),+y.toFixed(1),+z.toFixed(1),+(d||0).toFixed(2),Math.round(sp||0),v])}
function wreckRecv(L0){if(!Array.isArray(L0))return;for(const q of L0.slice(0,24))if(Array.isArray(q)){const x=clamp(num(q[1]),-VIEW,VIEW),z=clamp(num(q[3]),-VIEW,VIEW);spawnWreck(clamp(num(q[0])|0,0,102),x,clamp(num(q[2]),-3,95),z,num(q[4]),clamp(num(q[5]),0,40),clamp(num(q[6])|0,0,1023))}}
// a wreck is a thing in the way: a tank climbs onto it and crushes it flat under its tracks, a raider rides up over it, men step over it, and the lighter pieces are shoved aside
const WREST=[];
function wreckBump(x,z){let h=0;for(const w of WREST){const p=w.m.position,dx=x-p.x,dz=z-p.z,R=w.wr;if(dx>R||dx<-R||dz>R||dz<-R)continue;const q=(dx*dx+dz*dz)/(R*R);if(q<1)h=Math.max(h,w.wt*Math.sqrt(1-q))}return h}
function wreckTouch(dt){WREST.length=0;for(const w of WRK){if(!w.rest||w.wet||w.t>w.life-4)continue;w.wt=Math.min(1.5,w.hh*1.9*(w.cr?w.cy??1:1));w.wr=clamp(Math.min(w.hx??w.r,w.hz??w.r)*1.15,.4,2.6);if(w.wt>.16&&!w.bit)WREST.push(w)}
  if(!WRK.length)return;for(const w of WRK)if(w.cr&&w.cy>w.cr){w.cy=Math.max(w.cr,w.cy-dt*2.6);const b=w.sy0??(w.sy0=w.m.scale.y);w.m.scale.y=b*w.cy;w.m.position.y-=dt*w.hh*1.6;if(!w.h0)w.h0=w.hh;w.hh=w.h0*w.cy}
  for(const D of P){if(!D.on)continue;for(const u of local(D)?D.units:D.remote.values()){const t=u.type;if(t!=='koc'&&t!=='atli'||u.sink!=null||u.done)continue;const ux=u.gx??u.x,uz=u.gz??u.z,d=u.dir||0,sn=Math.sin(d),cn=Math.cos(d),hl=t==='koc'?3.2:2.7,hw=t==='koc'?1.9:1.6;
    for(const w of WRK){if(!w.rest||w.wet)continue;const p=w.m.position,dx=p.x-ux,dz=p.z-uz;if(Math.abs(dx)>7||Math.abs(dz)>7)continue;const a=dx*sn+dz*cn,b=dx*cn-dz*sn,m=Math.min(1.3,w.r*.55);if(Math.abs(a)>hl+m||Math.abs(b)>hw+m)continue;
      const heavy=w.k==='koc'&&w.lie||w.k==='ucak'&&w.r>2.6||w.k==='atli'&&w.r>1.7,mv=u.moving!==false&&!(u.fl&4);if(!mv)continue;
      if(!heavy&&(t==='atli'||Math.abs(b)>hw-.4)){const s=b<0?-1:1;w.vx+=(cn*s*3+sn*1.2)*Math.min(1,dt*9);w.vz+=(-sn*s*3+cn*1.2)*Math.min(1,dt*9);w.m.rotation.y+=s*dt*1.6;if(!w.sc0||now()-w.sc0>500){w.sc0=now();sparks(p.x,p.z);if(!w.bit)fxAt(ME,p.x,p.z,'vur')}continue}
      if(t==='koc'&&Math.abs(a)<hl&&!w.cr){w.cr=w.bit?.6:.34;w.cy=1;w.ex*=.4;w.ez*=.4;if(!w.bit){burst(p.x,p.y+.5,p.z,9,['#3b3a38','#6a625a','#ffb347'],5,1,.18);puff(p.x,p.y+.4,p.z,1.4,1.6,.35,.8,.8);sparks(p.x,p.z);fxAt(ME,p.x,p.z,'vur');if(DRV&&DRV.u===u)quake=Math.max(quake,.35)}}}}}}
function drawWreck(dt){wreckTouch(dt);for(let i=WRK.length-1;i>=0;i--){const w=WRK[i],m=w.m,p=m.position;w.t+=dt;const gy=onDeck(p.x,p.z)?unitY(UNITS.koc,p.x,p.z):groundAt(p.x,p.z),wet=gy<-.35;
    if(!w.rest){w.vy-=(wet&&p.y<w.hh*.4?0:w.fl?6:19)*dt;if(w.fl){w.vy=Math.max(w.vy,-2.6);w.vx+=Math.sin(w.t*3+w.r*9)*dt*3}
      if(wet&&p.y<.2){if(!w.wet){w.wet=1;splash(p.x,p.z,Math.min(5,1.5+w.r));ripple(p.x,p.z,4+w.r*2);w.burn=Math.min(w.burn,w.t+1.5)}w.vy=lerp(w.vy,w.slow?-.28-w.t*.13:-1.1,Math.min(1,dt*4));w.vx*=1-dt*2;w.vz*=1-dt*2;if(!w.slow){w.wx*=1-dt*1.5;w.wz*=1-dt*1.5;w.wy*=1-dt}else{if(Math.random()<dt*7)puff(p.x+(Math.random()-.5)*w.r*1.4,.2,p.z+(Math.random()-.5)*w.r*1.4,.8,.9,.95,.6,.5);if(Math.abs(m.rotation.x)>1.1)w.wx=0}if(Math.random()<dt*3)ripple(p.x,p.z,3)}     // in the sea it floats a moment, fills and goes down
      p.x+=w.vx*dt;p.y+=w.vy*dt;p.z+=w.vz*dt;m.rotation.x+=w.wx*dt;m.rotation.y+=w.wy*dt;m.rotation.z+=w.wz*dt;
      const base=gy+w.hh*(w.lie?1:.8);if(p.y<=base&&!(wet&&gy<-1.5)){p.y=base;if(w.vy<-3&&w.vy>-60&&!wet){puff(p.x,gy+.4,p.z,Math.min(2.6,.8+w.r*.5),1.6,.55,.6,.9)}
        if(w.vy<-2.5){w.vy*=-.28;w.vx*=.55;w.vz*=.55;w.wx*=.5;w.wy*=.5;w.wz*=.5}else{w.rest=.001;w.ex=Math.round(m.rotation.x/Math.PI)*Math.PI+(w.tilt?(Math.random()-.5)*w.tilt:w.lie?0:(Math.random()-.5)*.16)+(w.tiltX||0);w.ez=Math.round(m.rotation.z/Math.PI)*Math.PI+(w.tilt?(Math.random()-.5)*w.tilt:w.lie?0:(Math.random()-.5)*.2)+(w.lean||0);
          if(!wet){const f=m.rotation.y,hx=groundAt(p.x+Math.sin(f)*1.4,p.z+Math.cos(f)*1.4)-groundAt(p.x-Math.sin(f)*1.4,p.z-Math.cos(f)*1.4),hz=groundAt(p.x+Math.cos(f)*1.4,p.z-Math.sin(f)*1.4)-groundAt(p.x-Math.cos(f)*1.4,p.z+Math.sin(f)*1.4);w.ex-=Math.atan2(hx,2.8);w.ez+=Math.atan2(hz,2.8)}}}
      if(p.y<-7){scene.remove(m);WRK.splice(i,1);continue}}
    else{const k=Math.min(1,dt*7);w.vx*=1-Math.min(1,dt*4);w.vz*=1-Math.min(1,dt*4);p.x+=w.vx*dt;p.z+=w.vz*dt;m.rotation.x=lerp(m.rotation.x,w.ex,k);m.rotation.z=lerp(m.rotation.z,w.ez,k);const base=gy+w.hh*(w.lie?1:.85);if(w.t<w.life-4)p.y=lerp(p.y,base,k);else p.y-=dt*(w.hh*.55+.12)}     // at the end it settles into the earth, slowly, in full view
    if(w.t<w.burn&&p.y>-.4){const q=1-w.t/w.burn;if(Math.random()<dt*(SMALL?5:9)*q)flame(p.x+(Math.random()-.5)*w.r,p.y+w.hh*.7,p.z+(Math.random()-.5)*w.r,(.7+Math.min(1.6,w.r*.5))*(.5+q*.6),.35);if(Math.random()<dt*(SMALL?2.5:5)*(.35+q))puff(p.x+(Math.random()-.5)*w.r*.6,p.y+w.hh+.4,p.z+(Math.random()-.5)*w.r*.6,1+Math.min(1.6,w.r*.45),3,.14+Math.random()*.08,2.1,.5)}
    else if(w.burn&&w.t<w.life-4&&p.y>-.4&&Math.random()<dt*1.3)puff(p.x,p.y+w.hh,p.z,.9,2.6,.3,1.5,.3);
    if(w.t>w.life){scene.remove(m);WRK.splice(i,1)}}}
// a man who falls lies where he fell for a while before he is gone
function bodyOf(t,x,z,d,from){if(CORPS.length>40)CORPS.shift();CORPS.push({t,x,z,d:d||0,from,b:now(),s:Math.random()<.5?-1:1})}
function drawBodies(){if(!chrOn||!CORPS.length)return;const T=now();for(let i=CORPS.length-1;i>=0;i--){const b=CORPS[i],a=(T-b.b)/1000;if(a>9){CORPS.splice(i,1);continue}if(!CHR[b.t]||camera.position.distanceToSquared(vp.set(b.x,0,b.z))>CHR_FAR*CHR_FAR)continue;const wet=heightAt(b.x,b.z)<-.2,f=Math.min(1,a/.55),e=f*f,g=Math.max(heightAt(b.x,b.z),wet?-.5:-9),y=g+(wet?-a*.35:0)+.22*e-(a>7?(a-7)*.35:0);
    qt.setFromAxisAngle(UP,b.d);qr.setFromAxisAngle(XA,-b.s*1.5*e);qt.multiply(qr);mx.compose(vp.set(b.x,y,b.z),qt,vs.setScalar(CHS[b.t]||1));vs.set(1,1,1);chrPush(b.t,'idle',.2,mx,b.from,b.t==='dalgic'?SUITC[b.from]:undefined,b.t==='dalgic')}}
// towers of a base simulated on another screen: turn them toward the nearest attacker we can see, so they look alive too
let aimAcc=0;
function aimRemote(dt){
  aimAcc+=dt;const scan=aimAcc>.3;if(scan)aimAcc=0;
  for(const D of P){if(!D.on||D.dead||local(D))continue;
    if(scan){const home=castlePos(D.seat);let kb=null,kd=KEEP.menzil+4;
      for(const t of D.towers){if(!HEAD[t.type])continue;const r=TOWERS[t.type].menzil+(t.lvl-1)*3+4;let b=null,bd=r;
        for(const o of D.remote.values()){if(o.fl&2||now()-(o.st||0)>900)continue;const of=num(o.from,D.seat);if(of===D.seat||allied(of,D.seat))continue;const d=Math.hypot(o.x-t.x,o.z-t.z);if(d<bd){bd=d;b=o}}
        t.rt=b?{x:b.x,z:b.z}:null}
      for(const o of D.remote.values()){if(o.fl&2||now()-(o.st||0)>900)continue;const of=num(o.from,D.seat);if(of===D.seat||allied(of,D.seat))continue;const d=Math.hypot(o.x-home.x,o.z-home.z);if(d<kd){kd=d;kb=o}}
      if(kb&&CARCH[D.seat])for(const q of CARCH[D.seat])q.want=Math.atan2(-(kb.z-q.z),kb.x-q.x),q.shT=now(),ARCHD=true;
}
    for(const t of D.towers)if(t.rt&&HEAD[t.type])t.yaw=turnTo(t.yaw||0,Math.atan2(-(t.rt.z-t.z),t.rt.x-t.x),HEAD[t.type].rate*dt)}
}
// ---------- the world beyond the sea ----------
// villages in clearings on the far shore: cottages with chimneys that smoke, fields in rows, windmills turning,
// sheep grazing; and high above the map, clouds drifting by when the view is pulled far out
const VILL=(()=>{const out=[];for(let i=0;i<10;i++){const a=i/10*6.283+.31;
  for(let r=300;r<680;r+=5){const x=Math.cos(a)*r,z=Math.sin(a)*r;if(outerD(x,z)<82||landH(x,z)>60||outerSlope(x,z)>.14)continue;let ok=true;
    for(let k=0;k<10&&ok;k++){const b=k/10*6.283;for(const d of[14,28]){const X=x+Math.cos(b)*d,Z=z+Math.sin(b)*d;if(outerSlope(X,Z)>.24||outerD(X,Z)<14||landH(X,Z)>70){ok=false;break}}}
    if(ok){out.push({x,z,r:26,seed:i*977+13});break}}}return out})();
const inVill=(x,z,pad=0)=>{for(const v of VILL)if((x-v.x)**2+(z-v.z)**2<(v.r+pad)**2)return true;return false};
const WMILLS=[],SHEEP=[],CHIM=[],HOUSES=[];let SHEEPM=null,CLOUDS=null;
function fieldTex(kind){const c=document.createElement('canvas');c.width=64;c.height=256;const g=c.getContext('2d');
  const C=[['#c9a547','#a8862f','#e0c062'],['#6f9a3a','#557d2c','#86b24a'],['#7a5636','#5e4128','#8c6644'],['#a6b84a','#8a9c38','#c0d060']][kind];
  g.fillStyle=C[0];g.fillRect(0,0,64,256);for(let y=0;y<256;y+=16){g.fillStyle=C[1];g.fillRect(0,y,64,6);g.fillStyle=C[2];g.fillRect(0,y+9,64,3)}
  for(let i=0;i<400;i++){g.fillStyle=`rgba(0,0,0,${Math.random()*.08})`;g.fillRect(Math.random()*64,Math.random()*256,2,2)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
const VMAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88});
function buildVillages(){if(!VILL.length)return;let sd=4242;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
  // every village is laid out, not scattered: a lane that bends a little, cottages along both sides with their doors to it, gardens behind low fences, a well where the way widens, a chapel or a windmill,
  // a barn by its haystacks, and beyond the back gardens fenced plots in the same line as the lane. Sheep graze only in the pasture, never in the corn
  const B=(w,h,d,x=0,y=0,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),FT=[0,1,2,3].map(fieldTex),FG=[[],[],[],[]],WC=['#efe4cc','#e6d6b4','#f3ead8','#d8c6a2','#e9dcc4','#dccaa4'],RC=['#a4452f','#8e3a28','#7b4a2e','#a85a38','#6d5a46','#94512f'],pk=a=>a[Math.floor(R()*a.length)];
  const treeBy=(x,z,r)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const L0=OTREE.get(OT_K(x+i*8,z+j*8));if(L0)for(let k=0;k<L0.length;k+=4)if(Math.hypot(L0[k]-x,L0[k+1]-z)<r+1)return true}return false};
  VILL.forEach((v,vi)=>{const P3=[],N3=[],C3=[],c=new THREE.Color(),nm=new THREE.Matrix3(),q3=new THREE.Vector3(),OCC=[],free=(x,z,r)=>!OCC.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+r);
    const put=(g,col,M)=>{g=g.index?g.toNonIndexed():g;if(!g.attributes.normal)g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal;c.set(col);nm.getNormalMatrix(M);for(let i=0;i<p.count;i++){q3.fromBufferAttribute(p,i).applyMatrix4(M);P3.push(q3.x,q3.y,q3.z);q3.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();N3.push(q3.x,q3.y,q3.z);C3.push(c.r,c.g,c.b)}};
    const at=(x,y,z,yaw,k=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(UP,yaw),new THREE.Vector3(k,k,k));
    const la=Math.atan2(v.x,v.z)+Math.PI/2+(R()-.5)*.5,dx=Math.sin(la),dz=Math.cos(la),bend=(R()<.5?-1:1)*(2+R()*2.5),W=(t,b)=>{const o=b+Math.sin(t*.075+vi)*bend;return[v.x+dx*t+dz*o,v.z+dz*t-dx*o]};
    const flat=(x,z,r)=>{let lo=1e9,hi=-1e9;for(let a=0;a<6.28;a+=.785){const h=outerY(x+Math.cos(a)*r,z+Math.sin(a)*r);lo=Math.min(lo,h);hi=Math.max(hi,h)}return[hi-lo,lo,hi]};
    // the lane: trodden earth, wider in the middle, its edges uneven
    {const n=54,rows=[];for(let i=0;i<=n;i++){const t=-31+62*i/n,w=1.35+.9*Math.exp(-t*t*.02)+Math.sin(i*1.9)*.16,row=[];for(const b of[-1,-.4,.4,1]){const[x,z]=W(t,b*w*Math.min(1,(31.5-Math.abs(t))*.3));row.push([x,outerY(x,z)+(Math.abs(b)===1?.02:.09),z])}rows.push(row)}
      const a=[];for(let i=0;i<n;i++)for(let k=0;k<3;k++){const p=rows[i][k],q=rows[i][k+1],r=rows[i+1][k],s2=rows[i+1][k+1];a.push(...p,...q,...r,...q,...s2,...r)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.computeVertexNormals();if(g.attributes.normal.getY(0)<0){for(let i=0;i<a.length;i+=9)for(let j2=0;j2<3;j2++){const t=a[i+3+j2];a[i+3+j2]=a[i+6+j2];a[i+6+j2]=t}g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.computeVertexNormals()}put(g,'#8d7350',new THREE.Matrix4())}
    // a gabled roof of two real slopes with an overhang, and the triangle of wall under it
    const roof=(M,w,d,y,h,col,wall)=>{const l=Math.hypot(w/2+.45,h*(w/2+.45)/(w/2)),an=Math.atan2(h,w/2);for(const sd2 of[-1,1]){const g=B(l,.16,d+.9);g.rotateZ(-sd2*an);g.translate(sd2*(w/2+.45)/2,y+h-h*(w/2+.45)/w+.06,0);put(g,col,M)}put(B(.26,.16,d+1,0,y+h+.1,0),'#5a3a28',M);
      const t=new THREE.BufferGeometry(),z=d/2;t.setAttribute('position',new THREE.Float32BufferAttribute([-w/2,y,z,w/2,y,z,0,y+h,z,w/2,y,-z,-w/2,y,-z,0,y+h,-z],3));t.computeVertexNormals();put(t,wall,M)};
    const windowAt=(M,x,y,z,side,sh)=>{const o=side?B(.1,.86,.76,x,y,z):B(.76,.86,.1,x,y,z),g=side?B(.13,.62,.52,x,y,z):B(.52,.62,.13,x,y,z);put(o,'#f4efe2',M);put(g,'#33505f',M);if(sh)for(const q of[-1,1])put(side?B(.09,.84,.3,x,y,z+q*.56):B(.3,.84,.09,x+q*.56,y,z),sh,M)};
    const house=(x,z,yaw,sc,kind)=>{const w=kind?6:4.2,d=kind?4.6:5.4,h=2.7,wall=pk(WC),rf=pk(RC),sh=pk(['#4f6b4a','#7a3a30','#43596b','#6b5232']),f=flat(x,z,3.2*sc),y=f[1]+(f[2]-f[1])*.55,M=at(x,y,z,yaw,sc),z1=d/2;
      put(B(w+.25,2.4,d+.25,0,-.85,0),'#7d7368',M);put(B(w,h,d,0,h/2+.2,0),wall,M);
      if(!kind){roof(M,w,d,h+.2,2.05,rf,wall)}else{const M2=M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI/2));roof(M2,d,w,h+.2,1.9,rf,wall)}
      if(R()<.5){for(const x2 of[-1,1])for(const z2 of[-1,1])put(B(.2,h,.2,x2*(w/2-.06),h/2+.2,z2*(d/2-.06)),'#5b4030',M);for(const z2 of[-1,1]){put(B(w,.18,.14,0,h+.1,z2*(d/2)),'#5b4030',M);put(B(w,.14,.12,0,1.05,z2*d/2),'#5b4030',M)}}     // timber frame
      put(B(1.25,2.05,.12,0,1.2,z1),'#f4efe2',M);put(B(1,1.9,.18,0,1.13,z1),'#5a3a24',M);put(B(1.5,.24,.8,0,.12,z1+.45),'#8b8378',M);put(B(.08,.08,.1,.33,1.1,z1+.12),'#c9a443',M);
      for(const x2 of[-1,1]){windowAt(M,x2*(kind?2:1.45),1.75,z1,false,kind||1?sh:null);windowAt(M,x2*w/2,1.75,-.6,true,sh)}windowAt(M,0,1.75,-z1,false,sh);
      put(B(.72,2.4,.72,w*.27,kind?4.2:4.05,-d*.22),'#8a7d70',M);put(B(.92,.16,.92,w*.27,kind?5.4:5.25,-d*.22),'#6e6358',M);
      if(R()<.45){const lx=(R()<.5?-1:1);put(B(1.9,1.7,2.6,lx*(w/2+.9),.95,-d*.18),pk(['#8a6a45','#7b5c3c']),M);const g=B(2.2,.13,3,0,0,0);g.rotateZ(-lx*.32);g.translate(lx*(w/2+.95),2.05,-d*.18);put(g,rf,M)}     // a lean-to shed
      const sn=Math.sin(yaw),cn=Math.cos(yaw);CHIM.push({x:x+(w*.27*cn-d*.22*sn)*sc,z:z+(-w*.27*sn-d*.22*cn)*sc,y:y+5.5*sc,t:R()*3});HOUSES.push({x,z,y,sc,yaw,fd:z1,fo:kind?2:1.45});OCC.push({x,z,r:3.9*sc});
      // a low fence round the front garden, open at the path, and a few flowers or a woodpile
      if(R()<.7){for(const q of[-1,1]){put(B(w*.36,.08,.06,q*(w*.33+.3),.55,z1+1.9),'#d9cfb8',M);put(B(w*.36,.08,.06,q*(w*.33+.3),.28,z1+1.9),'#d9cfb8',M);for(let k=0;k<4;k++)put(B(.09,1.2,.09,q*(.62+k*w*.12+.1),.25,z1+1.9),'#cfc4aa',M);for(let k=0;k<4;k++)put(new THREE.IcosahedronGeometry(.16+R()*.1,0).translate(q*(.9+R()*w*.3),.32,z1+.5+R()),pk(['#d86a7a','#e6c95a','#f1ece0','#6f9a45','#5b8a3c']),M)}}
      else{for(let k=0;k<5;k++)put(new THREE.CylinderGeometry(.13,.13,1,6).rotateZ(Math.PI/2).translate(w*.3,.33+(k>2?.24:0),z1+.35+(k%3)*.26),'#8a6440',M)}};
    // the well and a bench where the lane is widest
    {const[x,z]=W(0,3.7),y=outerY(x,z),M=at(x,y,z,la);put(new THREE.CylinderGeometry(.85,.9,1.6,12).translate(0,.15,0),'#8b8378',M);put(new THREE.CylinderGeometry(.62,.62,.05,12).translate(0,.96,0),'#22303a',M);for(const q of[-1,1])put(B(.13,2.2,.13,q*.8,1.7,0),'#6b4a2c',M);put(new THREE.CylinderGeometry(.07,.07,1.6,6).rotateZ(Math.PI/2).translate(0,2,0),'#6b4a2c',M);for(const q of[-1,1]){const g=B(2.3,.09,.95);g.rotateX(q*.6);g.translate(0,2.95,q*.38);put(g,'#8e3a28',M)}put(new THREE.CylinderGeometry(.16,.13,.28,8).translate(.1,1.35,0),'#7a5a36',M);OCC.push({x,z,r:2})}
    // along the lane
    let n=0;for(const side of[-1,1]){let t=-26+(side>0?3:0);while(t<27){const kind=R()<.38?1:0,sc=.92+R()*.2,off=side*(6.4+R()*1.3),[x,z]=W(t,off),yaw=Math.atan2(-side*dz,side*dx)+(R()-.5)*.14,r=3.9*sc;
        if(!(side>0&&Math.abs(t)<4.5)&&outerD(x,z)>9&&flat(x,z,3.4)[0]<1.7&&free(x,z,r)&&!treeBy(x,z,3.6)){house(x,z,yaw,sc,kind);n++;t+=9.2+R()*2.2}else t+=2.4}}
    v.houses=n;
    // a chapel at one end of the lane, in two villages out of three
    if(vi%3!==1)for(const[t,b]of[[33,1.5],[-33,-1.5],[30,-14],[-30,14]]){const[x,z]=W(t,b);if(outerD(x,z)<10||flat(x,z,5)[0]>2.4||!free(x,z,6)||treeBy(x,z,5))continue;const f=flat(x,z,5),y=f[1]+(f[2]-f[1])*.5,M=at(x,y,z,Math.atan2(v.x-x,v.z-z)),ST='#cfc8b8',SR='#5d6468';
      put(B(5,2.6,8.6,0,-.9,-1),'#8b8378',M);put(B(4.6,3.6,8.2,0,2,-1),ST,M);{const M2=M.clone().multiply(new THREE.Matrix4().makeTranslation(0,0,-1));roof(M2,4.6,8.2,3.8,2.7,SR,ST)}
      put(B(2.5,8.4,2.5,0,3.4,4),ST,M);for(const h of[2.6,5.4,7.6])put(B(2.66,.16,2.66,0,h,4),'#b3ab99',M);put(new THREE.ConeGeometry(1.95,4.4,4).rotateY(Math.PI/4).translate(0,9.8,4),SR,M);put(new THREE.SphereGeometry(.13,8,6).translate(0,12.1,4),'#c9a443',M);
      put(B(1.2,2.2,.2,0,1.3,5.26),'#5a3a24',M);put(new THREE.CylinderGeometry(.6,.6,.2,12,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2).translate(0,2.4,5.26),'#5a3a24',M);for(const q of[-1,1]){for(const z2 of[-3.6,-1.2,1.2])put(B(.12,1.7,.62,q*2.31,2.5,z2),'#3b5a74',M);put(B(.1,1,.6,q*1.26,6.5,4),'#2b2f33',M)}put(B(.6,1,.1,0,6.5,5.26),'#2b2f33',M);OCC.push({x,z,r:6});break}
    // plots behind the gardens
    const plots=[];let past=false;for(const side of[-1,1])for(const t of[-19,-3,13,27]){const w=14,d=11.5,[x,z]=W(t,side*20.5);if(outerD(x,z)<14)continue;const f=flat(x,z,7.5);if(f[0]>5)continue;let ok=free(x,z,6.4);for(const[a,b]of[[-6,-5],[6,-5],[-6,5],[6,5],[0,0]])if(treeBy(x+dx*a+dz*b,z+dz*a-dx*b,1.6)||outerSlope(x+dx*a+dz*b,z+dz*a-dx*b)>.34)ok=false;if(ok)plots.push({x,z,w,d,side})}
    plots.forEach((f,fi)=>{const pas=!past&&(fi===plots.length-1||R()<.3),k=pas?3:Math.floor(R()*3);if(pas)past=true;OCC.push({x:f.x,z:f.z,r:7.4});const T=(a,b)=>[f.x+dx*a+dz*b,f.z+dz*a-dx*b];
      if(!pas){const g=new THREE.PlaneGeometry(f.w-1.2,f.d-1.2,12,10).rotateX(-Math.PI/2),pp=g.attributes.position;for(let i=0;i<pp.count;i++){const[X,Z]=T(pp.getZ(i)*f.w/f.d,pp.getX(i)*f.d/f.w);pp.setXYZ(i,X,outerY(X,Z)+.1,Z)}
        {const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t}}g.computeVertexNormals();if(g.attributes.normal.getY(20)<0){const ix=g.index.array;for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t}g.computeVertexNormals()}const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*f.w/12,uv.getY(i)*f.d/6);FG[k].push(g.toNonIndexed());
        if(k===0)for(let q=0;q<4;q++){const[X,Z]=T((R()-.5)*9,(R()-.5)*7);put(new THREE.ConeGeometry(.62,1.25,7).translate(0,.62,0),'#d8b45a',at(X,outerY(X,Z)+.05,Z,R()*6,.9+R()*.4))}}     // stooks of cut corn
      else for(let q=0;q<4+Math.floor(R()*3);q++){const a=(R()-.5)*(f.w-3),b=(R()-.5)*(f.d-3),[X,Z]=T(a,b);SHEEP.push({f,dx,dz,x:X,z:Z,tx:X,tz:Z,a:R()*6.28,w:R()*4,s:.85+R()*.3})}
      // a post-and-rail fence round the pasture, a clipped hedge or stones round the rest
      const hedge=!pas&&R()<.55;for(const[a0,b0,a1,b1]of[[-.5,-.5,.5,-.5],[.5,-.5,.5,.5],[.5,.5,-.5,.5],[-.5,.5,-.5,-.5]]){const m=9;for(let q=0;q<m;q++){const u=q/m,u2=(q+1)/m,[X,Z]=T(lerp(a0,a1,u)*f.w,lerp(b0,b1,u)*f.d),[X2,Z2]=T(lerp(a0,a1,u2)*f.w,lerp(b0,b1,u2)*f.d),y=outerY(X,Z),y2=outerY(X2,Z2),l=Math.hypot(X2-X,Z2-Z),ya=Math.atan2(X2-X,Z2-Z);if(!pas&&!hedge&&q%2)continue;
          const M=new THREE.Matrix4().compose(new THREE.Vector3((X+X2)/2,(y+y2)/2,(Z+Z2)/2),new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(y2-y,l),ya,0,'YXZ')),new THREE.Vector3(1,1,1));
          if(pas){put(B(.13,1.5,.13,0,.35,-l/2),'#7b5c3c',M);if(!(a0===.5&&a1===.5&&q===4)){put(B(.06,.11,l,0,.85,0),'#8f7049',M);put(B(.06,.11,l,0,.45,0),'#8f7049',M)}}
          else if(hedge)put(new THREE.IcosahedronGeometry(.62,1).scale(.75,.95+R()*.25,l*.95).translate(0,.4,0),pk(['#3f6b2e','#477534','#3a642b']),M);else put(new THREE.IcosahedronGeometry(.26+R()*.14,0).translate(0,.08,0),'#9a948a',M)}}});
    // a barn with haystacks beside it
    for(let t=0;t<40;t++){const a=R()*6.283,r=13+R()*20,x=v.x+Math.cos(a)*r,z=v.z+Math.sin(a)*r;if(outerD(x,z)<12||flat(x,z,4.6)[0]>1.9||!free(x,z,5.6)||treeBy(x,z,5))continue;const f=flat(x,z,4.6),y=f[1]+(f[2]-f[1])*.5,M=at(x,y,z,Math.atan2(v.x-x,v.z-z));
      put(B(6.4,2,8.2,0,-.75,0),'#7d7368',M);put(B(6.2,3.4,8,0,1.9,0),'#7a3d2c',M);roof(M,6.2,8,3.6,2.6,'#5b4a3c','#6e3527');for(let k=-3;k<=3;k++)put(B(.08,3.4,.06,k*.95,1.9,4.03),'#642f22',M);put(B(2.8,2.8,.14,0,1.6,4.03),'#4a2a1e',M);for(const q of[-1,1]){const g=B(.18,3.5,.1);g.rotateZ(q*.75);g.translate(0,1.6,4.13);put(g,'#e6ddca',M)}for(const q of[-1,1])put(B(.18,2.9,.12,q*1.45,1.65,4.12),'#e6ddca',M);put(B(3.1,.18,.12,0,3.05,4.12),'#e6ddca',M);
      OCC.push({x,z,r:5.6});for(let k=0;k<3;k++){const X=x+Math.cos(a+1.4+k*.5)*7.6,Z=z+Math.sin(a+1.4+k*.5)*7.6;if(!free(X,Z,1.4)||outerD(X,Z)<8||treeBy(X,Z,1.5))continue;const M3=at(X,outerY(X,Z)-.1,Z,R()*6,.9+R()*.4);put(new THREE.CylinderGeometry(1.25,1.4,1.3,11).translate(0,.65,0),'#cfa84e',M3);put(new THREE.ConeGeometry(1.45,1.5,11).translate(0,2,0),'#d9b65e',M3);OCC.push({x:X,z:Z,r:1.6})}break}
    // the windmill stands apart, on the highest free ground, its sails clear of every roof and tree
    if(vi%3===1||vi===0){let b=null;for(let t=0;t<120;t++){const a=R()*6.283,r=22+R()*13,x=v.x+Math.cos(a)*r,z=v.z+Math.sin(a)*r;if(outerD(x,z)<12||flat(x,z,3)[0]>1.6||!free(x,z,8.4)||treeBy(x,z,8))continue;const h=outerY(x,z);if(!b||h>b.h)b={x,z,h}}if(b){v.mill=b;OCC.push({x:b.x,z:b.z,r:8})}}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(P3,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(N3,3));G.setAttribute('color',new THREE.Float32BufferAttribute(C3,3));G.computeBoundingSphere();const m=new THREE.Mesh(G,VMAT);m.castShadow=m.receiveShadow=true;scene.add(m)});
  // all the fields of one crop are one shape
  FG.forEach((L,k)=>{if(!L.length)return;let n=0;for(const g of L)n+=g.attributes.position.count;const P3=new Float32Array(n*3),N3=new Float32Array(n*3),U2=new Float32Array(n*2);let o=0;
    for(const g of L){P3.set(g.attributes.position.array,o*3);N3.set(g.attributes.normal.array,o*3);U2.set(g.attributes.uv.array,o*2);o+=g.attributes.position.count;g.dispose()}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P3,3));G.setAttribute('normal',new THREE.BufferAttribute(N3,3));G.setAttribute('uv',new THREE.BufferAttribute(U2,2));G.computeBoundingSphere();
    const m=new THREE.Mesh(G,new THREE.MeshStandardMaterial({map:FT[k],roughness:.95,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));m.receiveShadow=true;scene.add(m)});
  // windmills: a tapered stone tower with a gallery and little windows, a boarded cap, four lattice sails half covered in canvas
  VILL.forEach((v,i)=>{if(!v.mill)return;const x=v.mill.x,z=v.mill.z,y=outerY(x,z),G=new THREE.Group();G.position.set(x,y-.2,z);
    const st=new THREE.MeshStandardMaterial({color:'#e8e0cf',roughness:.9}),wd=new THREE.MeshStandardMaterial({color:'#6b4a2c',roughness:.85}),sail=new THREE.MeshStandardMaterial({color:'#f4efe2',roughness:.9,side:THREE.DoubleSide});
    const t=new THREE.Mesh(new THREE.CylinderGeometry(1.75,2.7,10.4,14).translate(0,4.2,0),st),cap=new THREE.Mesh(new THREE.SphereGeometry(2.05,14,7,0,6.283,0,1.6).scale(1,1.05,1.15).translate(0,9.35,0),new THREE.MeshStandardMaterial({color:'#7b4a2e',roughness:.8,flatShading:true}));
    G.add(t,cap,new THREE.Mesh(new THREE.BoxGeometry(1.1,1.8,.3).translate(0,1.05,2.5),wd),new THREE.Mesh(new THREE.CylinderGeometry(3.1,3.1,.16,16).translate(0,3.6,0),wd),new THREE.Mesh(new THREE.TorusGeometry(3.05,.05,4,20).rotateX(Math.PI/2).translate(0,4.45,0),wd),new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,1.4,8).rotateX(Math.PI/2).translate(0,9.5,2.2),wd));
    for(let k=0;k<10;k++){const a=k*.628;G.add(new THREE.Mesh(new THREE.BoxGeometry(.07,.9,.07).translate(Math.cos(a)*3.05,4.05,Math.sin(a)*3.05),wd))}for(const h of[5.4,7.4])G.add(new THREE.Mesh(new THREE.BoxGeometry(.55,.75,.2).translate(0,h,2.35-(h-3)*.09),wd));
    const hub=new THREE.Group();hub.position.set(0,9.5,2.95);for(let k=0;k<4;k++){const arm=new THREE.Group();arm.rotation.z=k*Math.PI/2+.4;arm.add(new THREE.Mesh(new THREE.BoxGeometry(.2,6.9,.16).translate(0,3.45,0),wd),new THREE.Mesh(new THREE.BoxGeometry(1.3,5.2,.04).rotateY(.16).translate(.78,4.05,.03),sail),new THREE.Mesh(new THREE.BoxGeometry(.07,5.4,.07).translate(1.42,4.05,.05),wd));for(let q=0;q<6;q++)arm.add(new THREE.Mesh(new THREE.BoxGeometry(1.5,.06,.07).translate(.7,1.5+q*1.02,.07),wd));hub.add(arm)}
    G.add(hub);G.rotation.y=Math.atan2(-x,-z);
    // everything that does not turn is one shape, the sails another: two draw calls a mill, not fifty
    const flatM=(root,skip)=>{root.updateMatrixWorld(true);const by=new Map(),inv=new THREE.Matrix4().copy(root.matrixWorld).invert();root.traverse(o=>{if(!o.isMesh)return;for(let q=o;q&&q!==root;q=q.parent)if(q===skip)return;const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));if(!by.has(o.material))by.set(o.material,[]);by.get(o.material).push(g)});const out=[];for(const[mt2,L]of by){let n=0;for(const g of L)n+=g.attributes.position.count;const a=new Float32Array(n*3),b=new Float32Array(n*3);let o=0;for(const g of L){a.set(g.attributes.position.array,o);b.set(g.attributes.normal.array,o);o+=g.attributes.position.array.length}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));g.setAttribute('normal',new THREE.BufferAttribute(b,3));const m=new THREE.Mesh(g,mt2);m.castShadow=m.receiveShadow=true;out.push(m)}return out};
    const A=flatM(G,hub),H=flatM(hub,null),G2=new THREE.Group(),h2=new THREE.Group();G2.position.copy(G.position);G2.rotation.copy(G.rotation);h2.position.copy(hub.position);G2.add(...A,h2);h2.add(...H);scene.add(G2);WMILLS.push(h2)});
  if(SHEEP.length){const body=new THREE.SphereGeometry(.62,10,7).scale(1,.78,1.35).translate(0,.75,0),head=new THREE.SphereGeometry(.28,8,6).scale(1,1.05,1.3).translate(0,.95,.95),legs=[-1,1].flatMap(x=>[-1,1].map(z=>new THREE.CylinderGeometry(.08,.08,.5,5).translate(x*.3,.25,z*.45)));
    SHEEPM=[new THREE.InstancedMesh(body,new THREE.MeshStandardMaterial({color:'#f2efe6',roughness:1}),SHEEP.length),new THREE.InstancedMesh(head,new THREE.MeshStandardMaterial({color:'#2e2a26',roughness:.9}),SHEEP.length),...legs.map(g=>new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({color:'#2e2a26'}),SHEEP.length))];
    for(const m of SHEEPM){m.castShadow=true;m.frustumCulled=false;scene.add(m)}}
  // clouds: soft white heaps of the smoke sprite, high up, drifting with the wind
  CLOUDS=spritePool(smokeTex(),small?60:110,false);CLOUDS.c=[];for(let i=0;i<(small?10:18);i++){const n=5+Math.floor(R()*3),cx=(R()-.5)*1700,cz=(R()-.5)*1700,cy=150+R()*40,sz=26+R()*22;for(let k=0;k<n&&CLOUDS.c.length<CLOUDS.cap;k++)CLOUDS.c.push({ox:cx+(R()-.5)*sz*1.8,oz:cz+(R()-.5)*sz*.9,y:cy+(R()-.5)*8,s:sz*(.7+R()*.6),r:R()*6.28})}
}
const CLT=TODS[todMode].cl.map((v,i)=>v*Math.min(1,TODS[todMode].lit[i]*1.15));
function drawWorld(dt){const T=now()/1000;
  for(const h of WMILLS)h.rotation.z-=dt*.85;
  if(SHEEPM)for(const m of SHEEPM)m.visible=view.d<330;if(SHEEPM&&view.d<330){const M=SHEEPM;SHEEP.forEach((q,i)=>{q.w-=dt;if(q.w<=0){if(Math.hypot(q.tx-q.x,q.tz-q.z)<.3){const a=(Math.random()-.5)*(q.f.w-3),b=(Math.random()-.5)*(q.f.d-3);q.tx=q.f.x+q.dx*a+q.dz*b;q.tz=q.f.z+q.dz*a-q.dx*b;q.w=3+Math.random()*7}else q.w=0}
      const d=Math.hypot(q.tx-q.x,q.tz-q.z);let walk=0;if(q.w<=0&&d>.3){const k=Math.min(d,dt*.9);q.x+=(q.tx-q.x)/d*k;q.z+=(q.tz-q.z)/d*k;q.a=angLerp(q.a,Math.atan2(q.tx-q.x,q.tz-q.z),Math.min(1,dt*3));walk=1}
      const graze=!walk&&Math.sin(T*.7+i)>.2;vp.set(q.x,outerY(q.x,q.z)-.03+(walk?Math.abs(Math.sin(T*7+i))*.06:0),q.z);qt.setFromAxisAngle(UP,q.a);if(graze){qr.setFromAxisAngle(XA,.28);qt.multiply(qr)}mx.compose(vp,qt,vs.setScalar(q.s));for(const m of M)m.setMatrixAt(i,mx)});vs.set(1,1,1);for(const m of M){m.count=SHEEP.length;m.instanceMatrix.needsUpdate=true}}
  // chimney smoke only where it can be seen up close, so the battle's own smoke always has room
  if(view.d<360){const cx=view.x,cz=view.z,R2=(view.d*1.1+60)**2;for(const c of CHIM){if((c.x-cx)**2+(c.z-cz)**2>R2)continue;c.t-=dt;if(c.t<=0){c.t=1.1+Math.random()*1.2;puff(c.x,c.y,c.z,.9,3.6,.82,1.4,.25)}}}
  if(CLOUDS){const C=CLOUDS,show=smooth(250,480,view.d);let n=0;if(show>0)for(const q of C.c){let x=((q.ox+T*4.2+900)%1800+1800)%1800-900,z=q.oz;const cd=camera.position.distanceTo(vp.set(x,q.y,z)),fade=smooth(330,470,BOX(x,z))*show*smooth(240,420,cd);if(fade<.02)continue;
      C.P3.array.set([x,q.y,z],n*3);C.C4.array.set([CLT[0],CLT[1],CLT[2],.42*fade],n*4);C.S2.array.set([q.s,q.r],n*2);n++}
    C.geo.instanceCount=n;C.P3.needsUpdate=C.C4.needsUpdate=C.S2.needsUpdate=true}}
// ---------- bridges and the fountain ----------
// a bridge's two ends are pulled in until they rest on the bank at deck height, so neither end runs into the ground
function trimSpan(sp){const {a,b}=sp,l=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;let ta=0,tb=0;
  const H=(x,z)=>Math.max(heightAt(x,z),heightAt(x-dz*2.6,z+dx*2.6),heightAt(x+dz*2.6,z-dx*2.6));
  while(ta<l*.42&&H(a.x+dx*ta,a.z+dz*ta)>1.0)ta+=.4;while(tb<l*.42&&H(b.x-dx*tb,b.z-dz*tb)>1.0)tb+=.4;ta=Math.max(0,ta-.6);tb=Math.max(0,tb-.6);
  return{a:{x:+(a.x+dx*ta).toFixed(1),z:+(a.z+dz*ta).toFixed(1)},b:{x:+(b.x-dx*tb).toFixed(1),z:+(b.z-dz*tb).toFixed(1)}}}
function bridgeSpot(p){const r=bridgeSpot0(p);return r?trimSpan(r):null}
function bridgeSpot0(p){
  if(DUEL){const c=p.x<0?-48:48;if(Math.abs(p.x-c)>18||Math.abs(p.z)>64)return null;const a={x:c-24,z:Math.round(p.z)},b={x:c+24,z:a.z};
    if(shoreOf(a.x,a.z)<WL+3||shoreOf(b.x,b.z)<WL+3||DBR.some(o=>Math.abs(o.a.z-a.z)<14&&Math.sign(o.a.x)===Math.sign(c))||bridges.some(o=>Math.min(segD(a.x,a.z,o),segD(b.x,b.z,o))<16))return null;return{a,b}}
  const hor=Math.abs(p.x-rvW(p.z))<RIVER+WL+22&&Math.abs(p.z)>30,ver=Math.abs(p.z-rvW(-p.x))<RIVER+WL+22&&Math.abs(p.x)>30;if(!hor&&!ver)return null;
  // the span reaches out from the channel's middle until it finds firm ground on both banks, however wide the water is there
  const z0=Math.round(p.z),x0=Math.round(p.x),wh=hor?rvW(z0):rvW(-x0),at=o=>hor?{x:Math.round(wh+o),z:z0}:{x:x0,z:Math.round(wh+o)},firm=q=>shoreOf(q.x,q.z)>=WL+3;
  let oa=-10,ob=10;while(oa>-60&&!firm(at(oa)))oa-=1;while(ob<60&&!firm(at(ob)))ob+=1;const a=at(oa-2),b=at(ob+2);
  if(!firm(a)||!firm(b)||ob-oa>110)return null;
  if(bridges.some(o=>Math.min(segD(a.x,a.z,o),segD(b.x,b.z,o))<16))return null;
  return{a,b};
}
function addBridge(id,a,b,owner,remote,g0){
  if(!a||!b||bridges.some(o=>o.id===id)){if(g0)scene.remove(g0);return}
  if(remote&&!g0&&owner!=null&&P[owner]&&P[owner].pwG&&P[owner].pwG.id===id){g0=P[owner].pwG.g;P[owner].pwG=null;woodGrow(g0,1)}     // the bridge seen growing here is the one that now stands
  if(!g0&&owner!=null&&P[owner]){const t={a,b};buildWoodBridge(t,owner);g0=t.g;woodGrow(g0,1)}
  if(g0){scene.add(g0);bridges.push({id,a,b,owner,g:g0});if(!remote)say('kopru',{id,a:[a.x,a.z],b:[b.x,b.z],o:owner});return}
  const g=new THREE.Group(),l=Math.hypot(b.x-a.x,b.z-a.z),n=9,c=l/n;g.position.set((a.x+b.x)/2,1.06,(a.z+b.z)/2);g.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
  for(let i=0;i<n;i++){const z=-l/2+c*(i+.5),sec=new THREE.Group();sec.position.z=z;g.add(sec);add(sec,new THREE.BoxGeometry(6.6,.4,c-.1),WOOD,0,-.2,0);add(sec,new THREE.BoxGeometry(.3,.8,c-.1),WOOD,3.2,.35,0);add(sec,new THREE.BoxGeometry(.3,.8,c-.1),WOOD,-3.2,.35,0);if(i%2)for(const x of[-2.6,2.6])add(sec,new THREE.CylinderGeometry(.4,.5,4,8),WOOD,x,-2.2,0)}
  add(g,new THREE.BoxGeometry(.3,2.4,.3),teamM[owner],3.2,1.2,-l/2+.5);add(g,new THREE.BoxGeometry(.3,2.4,.3),teamM[owner],-3.2,1.2,l/2-.5);
  scene.add(g);bridges.push({id,a,b,owner,g});
  if(!remote)say('kopru',{id,a:[a.x,a.z],b:[b.x,b.z],o:owner});
}
function breakBridge(b,remote){
  const i=bridges.indexOf(b);if(i<0)return;bridges.splice(i,1);
  collapseWood(b.g,b);const hp=b.hit||{x:(b.a.x+b.b.x)/2,z:(b.a.z+b.b.z)/2};b.hit=null;
  explode(hp.x,hp.z,3);fxAt(ME,(b.a.x+b.b.x)/2,(b.a.z+b.b.z)/2,'bomba');tip(TL('Köprü yıkıldı!','Bridge destroyed!'));
  for(const D of P)if(local(D))for(const u of D.units){
    if(!fighter(u.type)||u.ret)continue;
    if(segD(u.x,u.z,b)<4&&UNITS[u.type].yol==='kara'){u.sink=Math.random()*-.25;continue}
    if(UNITS[u.type].yol==='kara'&&u.path.pts.some(p=>segD(p.x,p.z,b)<4||false)){const h=castlePos(D.seat),n=nav({x:u.x,z:u.z},h);if(n){u.path=polyPath(n);u.s=0;u.end=u.path.len-(7+u.id%5)}}}
  if(!remote)say('kopruyik',{id:b.id});
}
const FALL=[];
// ---------- a bridge coming down ----------
// the bay nearest the blast lets go first, the rest one after another outwards; each tips towards the gap, drops, hits the water with a splash and goes under.
// Stone sinks; timber floats a while, rocking and drifting, before it soaks through. The stone stumps of the ends hang down from the banks and the piers stay standing
const BDEB=[];
function hitAlong(b){const dx=b.b.x-b.a.x,dz=b.b.z-b.a.z,l2=dx*dx+dz*dz||1,h=b.hit||{x:(b.a.x+b.b.x)/2,z:(b.a.z+b.b.z)/2};return clamp(((h.x-b.a.x)*dx+(h.z-b.a.z)*dz)/l2,.12,.88)}
function addDeb(o,s,h,wood,l,extra){const side=s<h?1:-1,dd=Math.abs(s-h)*l;
  BDEB.push(Object.assign({o,t:-(dd/26+Math.random()*.12),vy:0,wx:side*(wood?.9:.65)*(.7+Math.random()*.6),wz:(Math.random()-.5)*(wood?.9:.4),vx:(Math.random()-.5)*(wood?.8:.3),vz:(Math.random()-.5)*(wood?.8:.3),wood,x0:o.position.x,z0:o.position.z,life:wood?7+Math.random()*4:0},extra||{}))}
function collapseStone(g,b){const{deck,side}=DBM,Y=1.06,l=Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z),ang=Math.atan2(b.b.x-b.a.x,b.b.z-b.a.z),N=8,cl=l/N,h=hitAlong(b),W=BRW*2+.6;
  // the piers and the end posts stay where they stand; the deck and its parapets go
  for(const m of[...g.children])if(m.userData.deck||m.geometry&&m.geometry.parameters&&m.geometry.parameters.depth>=l-.01){g.remove(m);m.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
  b.ruin=[g];
  const chunk=len=>{const c=new THREE.Group();const m=new THREE.Mesh(new THREE.BoxGeometry(W,.6,len-.1),[side,side,deck,side,side,side]);m.position.y=-.3;m.castShadow=m.receiveShadow=true;c.add(m);
    for(const sx of[-1,1]){const r=new THREE.Mesh(new THREE.BoxGeometry(.42,.62,len-.1),side);r.position.set(sx*(BRW+.1),.3,0);r.castShadow=true;c.add(r)}
    // the broken faces: a few loose blocks hang off the ends
    for(let k=0;k<3;k++){const q=new THREE.Mesh(new THREE.BoxGeometry(.5+Math.random()*.6,.35+Math.random()*.3,.4+Math.random()*.4),side);q.position.set((Math.random()-.5)*W*.8,-.45,(Math.random()<.5?-1:1)*(len/2-.1));q.rotation.set(Math.random(),Math.random(),Math.random());c.add(q)}return c};
  for(let i=0;i<N;i++){const s=(i+.5)/N,cx=lerp(b.a.x,b.b.x,s),cz=lerp(b.a.z,b.b.z,s);
    if(i===0||i===N-1){const end=i===0?b.a:b.b,dir=i===0?1:-1,pv=new THREE.Group();pv.rotation.order='YXZ';pv.position.set(end.x,deckAt(b,i===0?0:1)-.02,end.z);pv.rotation.y=ang;const c=chunk(cl);c.position.z=dir*cl/2;pv.add(c);scene.add(pv);b.ruin.push(pv);
      BDEB.push({o:pv,t:-(Math.abs(s-h)*l/26+.15),stub:dir,a:0,amax:.32+Math.random()*.25});continue}     // the ends tear and hang down from the bank
    const c=chunk(cl);c.rotation.order='YXZ';c.position.set(cx,deckAt(b,s)-.02,cz);c.rotation.y=ang;scene.add(c);addDeb(c,s,h,false,l)}}
function collapseWood(g,b){g.updateMatrixWorld(true);const l=Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z),h=hitAlong(b),A=b.e||b.a,ux=(b.b.x-b.a.x)/(l||1),uz=(b.b.z-b.a.z)/(l||1);
  for(const m of[...g.children]){const v=new THREE.Vector3(),q=new THREE.Quaternion();m.getWorldPosition(v);m.getWorldQuaternion(q);const w=new THREE.Group();w.position.copy(v);w.quaternion.copy(q);w.rotation.reorder('YXZ');m.position.set(0,0,0);m.quaternion.identity();m.visible=true;w.add(m);scene.add(w);
    const s=clamp(((v.x-b.a.x)*ux+(v.z-b.a.z)*uz)/(l||1),0,1);addDeb(w,s,h,true,l)}
  scene.remove(g)}
function debTick(dt){
  for(let i=BDEB.length-1;i>=0;i--){const d=BDEB[i],o=d.o;d.t+=dt;
    if(d.t<0){if(d.stub==null&&d.t>-.5){o.position.x=d.x0+(Math.random()-.5)*.12;o.position.z=d.z0+(Math.random()-.5)*.12}continue}     // it shudders a moment before it goes
    if(d.stub!=null){d.a=Math.min(d.amax,d.a+dt*(1.2+d.t*4));o.rotation.x=d.a*d.stub;if(d.a>=d.amax){const p=o.position;burst(p.x,.8,p.z,8,['#8f8a7c','#6e6a60','#b0ab9c'],7,1,.3);BDEB.splice(i,1)}continue}
    if(d.t<.02&&!d.cr){d.cr=1;const p=o.position;burst(p.x,1.2,p.z,d.wood?8:14,d.wood?['#6d4b2c','#4b3320','#a08560']:['#8f8a7c','#6e6a60','#b0ab9c'],8,1.2,.32);if(!d.wood)puff(p.x,1.4,p.z,2.6,3,.7,1.2,1)}
    const wet=o.position.y<.15,k=wet?.25:1;
    if(!wet)d.vy-=16*dt;
    else{if(!d.wet){d.wet=1;splash(o.position.x,o.position.z,d.wood?2.2:3.4);ripple(o.position.x,o.position.z,d.wood?5:8);if(!d.wood)burst(o.position.x,.4,o.position.z,12,['#d8eef5','#ffffff','#9fc6d6'],9,1.2,.3);d.vy*=d.wood?.15:.35}
      if(d.wood&&d.t<d.life){d.vy+=((-.2+Math.sin(d.t*2.1+d.x0)*.06-o.position.y)*9-d.vy*4)*dt;o.rotation.x*=1-dt*1.2;o.rotation.z*=1-dt*1.2;d.wx*=1-dt*2;d.wz*=1-dt*2;o.position.x+=d.vx*dt;o.position.z+=d.vz*dt}     // timber bobs on the surface and drifts
      else{d.vy=Math.max(d.vy-dt*2,d.wood?-.5:-1.7);if(!d.wood&&Math.random()<dt*4)ripple(o.position.x+(Math.random()-.5)*3,o.position.z+(Math.random()-.5)*3,2.4)}}
    o.position.y+=d.vy*dt;o.rotation.x+=d.wx*dt*k;o.rotation.z+=d.wz*dt*k;if(!wet){o.position.x+=d.vx*dt;o.position.z+=d.vz*dt}
    if(o.position.y<-9||d.t>30){scene.remove(o);o.traverse(q=>{if(q.geometry)q.geometry.dispose()});BDEB.splice(i,1)}}}
function animPlaza(dt){
  for(let i=FALL.length-1;i>=0;i--){const f=FALL[i];f.t+=dt;
    if(f.kind==='lower'){const k=Math.min(1,f.t/(f.o.userData.flat?.35:1.5));if(!f.o.userData.flat)f.o.rotation.x=(f.o.userData.tilt||0)-1.42*(1-k*k);else if(k<1)continue;     // it tips over and drops across, faster and faster, then slams down
      if(k>=1&&f.cb){FALL.splice(i,1);const g=f.o;g.updateMatrixWorld(true);const v=new THREE.Vector3(0,0,g.children.length?g.children[g.children.length-3]?.position.z||0:0);g.localToWorld(v);burst(v.x,1.4,v.z,14,['#6d4b2c','#4b3320','#a08560'],10,1.3,.35);splash(v.x,v.z,2.4);quake=Math.max(quake,.4);SES.para();f.cb();continue}
      if(k>=1){FALL.splice(i,1);const b=f.b;b.lowering=false;b.down=false;b.upAt=now();navLand=null;for(const D of P)if(local(D))for(const u of D.units)if(u.brk){const e=u.brk;u.brk=null;if(u.hp>0&&!u.done&&u.sink==null&&u.hold&&!u.drive&&nav({x:u.x,z:u.z},e)){setRoute(u,D,[e]);u.hold=false}}delete wear['duel'+DBR.indexOf(b)];const o=b.o||b.b;burst(o.x,1.4,o.z,14,['#6d4b2c','#4b3320','#a08560'],10,1.3,.35);puff(o.x,1.5,o.z,3,3.4,.7,1.4,1.2);splash(o.x,o.z,2.6);ripple(o.x,o.z,6);quake=Math.max(quake,.5);fxAt(ME,o.x,o.z,'dalga');SES.para();tip(TL('Tahta köprü kuruldu, yol açık!','The timber bridge is down, the way is open!'))}continue}
    if(f.kind==='rise2'){const k=Math.min(1,f.t/1.8),e=1-Math.pow(1-k,3);for(const m of f.o.children)m.position.y=m.userData.y-9*(1-e);if(k>=1)FALL.splice(i,1);continue}
    if(f.kind==='rise'){const k=Math.min(1,f.t/2.2),e=1-Math.pow(1-k,3);f.o.position.y=-9*(1-e);
      if(Math.random()<dt*14){const a=Math.random()*6.28,r=10+Math.random()*5;puff(Math.cos(a)*r,1,Math.sin(a)*r,2.2,2.4,.62,1.4,.8);if(k<.7)splash(Math.cos(a)*r,Math.sin(a)*r,1.2)}
      if(k>=1){f.o.position.y=0;FALL.splice(i,1)}continue}
    if(f.t<0){if(f.o.position){f.o.position.x=f.x0+(Math.random()-.5)*.25;f.o.position.z=f.z0+(Math.random()-.5)*.25}continue}
    if(!f.go){f.go=true;f.o.position.x=f.x0;f.o.position.z=f.z0}
    f.vy+=dt*(f.kind==='span'?7:9);f.o.position.y-=f.vy*dt;
    if(f.kind==='span'){f.o.rotation.x=Math.max(-.85,f.o.rotation.x-dt*(.6+f.t*1.4))}
    else{f.a=Math.min(f.amax,f.a+dt*f.spin);f.o.quaternion.setFromAxisAngle(f.ax,f.a);f.o.position.x+=f.ox*dt;f.o.position.z+=f.oz*dt}
    if(!f.wet&&f.o.position.y<-1.2){f.wet=true;const p=new THREE.Vector3();f.o.getWorldPosition(p);splash(p.x,p.z,f.kind==='span'?3:2.6);puff(p.x,.6,p.z,2.4,2.8,.85,1.2,.6)}
    if(f.o.position.y<-16){f.o.visible=false;FALL.splice(i,1)}}
}
// one of the plaza's four stone bridges breaks and falls into the river; the plaza and the other bridges stand
function breakSpan(s,remote){if(!DUEL)return;     // the middle island and its bridges stand whatever hits them
  if(fountainDown||!plaza||spanDown[s])return;spanDown[s]=1;navLand=null;const sp=plaza.spans[s],p=new THREE.Vector3();sp.getWorldPosition(p);const mx=SX[s]*12.5,mz=SZ[s]*12.5;
  explode(mx,mz,3);quake=Math.max(quake,1.4);burst(mx,2,mz,40,['#8f8a7c','#6e6a60','#b0ab9c'],12,1.5,.35,14);for(let i=0;i<5;i++)puff(mx+(Math.random()-.5)*8,1.5,mz+(Math.random()-.5)*8,3,3.6,.6,1.4,1);
  FALL.push({kind:'span',o:sp,t:-.3,x0:sp.position.x,z0:sp.position.z,vy:0});
  for(const D of P)if(local(D))for(const u of D.units){if(!fighter(u.type)||u.ret||UNITS[u.type].yol!=='kara')continue;const r=Math.hypot(u.x,u.z);
    if(r>11&&r<27&&spanOf(u.x,u.z)===s&&roadDist(u.x,u.z)<6){u.sink=Math.random()*-.25;continue}
    if(!u.path.pts.some((q,i)=>u.path.c[i]>u.s&&Math.hypot(q.x,q.z)<26&&Math.hypot(q.x,q.z)>11&&spanOf(q.x,q.z)===s))continue;
    const h=castlePos(D.seat),n=seatAt(u.x,u.z)===D.seat?nav({x:u.x,z:u.z},h):null;if(n){u.path=polyPath(n);u.s=0;u.end=u.path.len-(7+u.id%5);u.off=false;continue}
    u.done=true;const O=P[u.from];if(O&&!O.dead){if(local(O))comeHome(O,u.type,D.seat,0,u.hp,u.x,u.z);else say('home',{to:u.from,type:u.type,from:D.seat,s:0,hp:Math.round(u.hp),x:Math.round(u.x),z:Math.round(u.z)})}}
  fxAt(ME,mx,mz,'bomba');tip(s===ME.seat?TL('Meydana giden köprün yıkıldı! Kara askerlerin oradan geçemez.','Your bridge to the plaza is down! Your land troops cannot cross there.'):TL('Meydan köprülerinden biri yıkıldı.','One of the plaza bridges is down.'));if(!remote)say('span',{s})}
// the fountain gives way and takes the whole plaza and its four bridges into the river
function breakFountain(remote){if(!DUEL)return;     // the middle island and its bridges stand whatever hits them
  
  if(fountainDown||!plaza)return;fountainDown=true;navLand=null;downAt=now();
  const{pieces,spans,col,fountain}=plaza;
  explode(0,0,4);quake=Math.max(quake,2.2);
  burst(0,3,0,80,['#ffffff','#bfeaff','#7fd0ee'],17,1.7,.28,20);
  for(let i=0;i<10;i++)puff((Math.random()-.5)*14,1.5,(Math.random()-.5)*14,3+Math.random()*2,4.2,.58,1.6,1.2);
  for(const p of pieces){const ax=new THREE.Vector3(Math.cos(p.dir),0,-Math.sin(p.dir));
    FALL.push({kind:'piece',o:p.o,t:-.35-Math.random()*.55,x0:p.o.position.x,z0:p.o.position.z,vy:0,a:0,amax:.6+Math.random()*.6,spin:.7+Math.random()*.6,ax,ox:Math.sin(p.dir)*1.2,oz:Math.cos(p.dir)*1.2})}
  FALL.push({kind:'piece',o:col,t:0,x0:0,z0:0,vy:-2,a:0,amax:1.5,spin:2.2,ax:new THREE.Vector3(1,0,.3).normalize(),ox:.4,oz:.2});
  FALL.push({kind:'piece',o:fountain,t:-.2,x0:0,z0:0,vy:0,a:0,amax:.3,spin:.4,ax:new THREE.Vector3(0,0,1),ox:0,oz:0});
  spans.forEach((sp,k)=>{if(!spanDown[k])FALL.push({kind:'span',o:sp,t:-.6-Math.random()*.5,x0:sp.position.x,z0:sp.position.z,vy:0});spanDown[k]=1});
  for(let k=0;k<14;k++){const a=Math.random()*6.28,r=Math.random()*11;burst(Math.cos(a)*r,1.5,Math.sin(a)*r,4,['#8f8a7c','#6e6a60','#b0ab9c'],9,1.4,.4)}
  waterU.pr.value=-1;
  // whoever stood on the plaza goes into the river; anyone still heading for it turns round
  for(const D of P)if(local(D))for(const u of D.units){
    if(!fighter(u.type)||u.ret||UNITS[u.type].yol!=='kara')continue;
    if(Math.hypot(u.x,u.z)<26&&(Math.hypot(u.x,u.z)<13.5||roadDist(u.x,u.z)<5)){u.sink=Math.random()*-.25;continue}
    if(!u.path.pts.some((p,i)=>u.path.c[i]>u.s&&Math.hypot(p.x,p.z)<14))continue;
    const h=castlePos(D.seat),n=seatAt(u.x,u.z)===D.seat?nav({x:u.x,z:u.z},h):null;
    if(n){u.path=polyPath(n);u.s=0;u.end=u.path.len-(7+u.id%5);u.off=false;continue}
    u.done=true;const O=P[u.from];if(O&&!O.dead){if(local(O))comeHome(O,u.type,D.seat,0,u.hp,u.x,u.z);else say('home',{to:u.from,type:u.type,from:D.seat,s:0,hp:Math.round(u.hp),x:Math.round(u.x),z:Math.round(u.z)})}}
  fxAt(ME,0,0,'bomba');tip(TL('Orta meydan çöktü! Kara askerleri köprü kurulana ya da meydan onarılana kadar geçemez.',"The central plaza collapsed! Land troops can't cross until a bridge is built or the plaza is repaired."));if(!remote)say('cesme',{});
}
function repairPlaza(remote){
  if(!fountainDown)return;
  if(plaza){scene.remove(plaza.G);for(let i=FALL.length-1;i>=0;i--)if(FALL[i].kind!=='rise')FALL.splice(i,1)}
  fountainDown=false;spanDown.fill(0);for(const k in wear)delete wear[k];navLand=null;waterU.pr.value=12.5;buildBridges(true);SES.para();
  tip(TL('Orta meydan onarıldı. Kara yolu yeniden açık.','The plaza is repaired. The land road is open again.'));if(!remote)say('onar',{});
}
const ring=new THREE.Mesh(new THREE.RingGeometry(.96,1,64).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:.7,side:THREE.DoubleSide,depthTest:false}));ring.visible=false;ring.renderOrder=5;scene.add(ring);
const ring2=ring.clone();ring2.material=ring.material.clone();ring2.material.color.set('#7fd0ff');ring2.visible=false;scene.add(ring2);

// craters
let GM=null;const craterDepth=r=>(KARA?2.6:1.5)*Math.min(1.3,r/4),CRMAX=KARA?5.5:2.2;
function sinkGround(x,z,r){
  if(!GM)return;if(!GM.y0){const q=GM.geo.attributes.position;GM.y0=new Float32Array(q.count);for(let i=0;i<q.count;i++)GM.y0[i]=q.getY(i)}const{geo,N,W}=GM,dk=geo.attributes.aDark,p=geo.attributes.position,n=geo.attributes.normal,st=W/N,ix=Math.round((x+W/2)/st),iz=Math.round((z+W/2)/st),R=Math.ceil(r*1.3/st)+1;
  const at=(i,j)=>clamp(i,0,N)+clamp(j,0,N)*(N+1);
  for(let j=iz-R;j<=iz+R;j++)for(let i=ix-R;i<=ix+R;i++){if(i<0||j<0||i>N||j>N)continue;const k=at(i,j),d=Math.hypot(p.getX(k)-x,p.getZ(k)-z)/r;if(d>1.3)continue;
    {const y0=GM.y0[k],y=p.getY(k);p.setY(k,d<1?Math.max(y0-CRMAX,KARA?y0-CRMAX:y0>.3?.3:y0,Math.min(y,y-craterDepth(r)*(1-d*d)*(1-.7*clamp((y0-y)/CRMAX,0,1)))):Math.min(Math.max(y,y0+.3),y+.28*(1.3-d)/.3))}     // holes deepen ever more slowly and stop at CRMAX; rims never pile up
    dk.setX(k,Math.max(dk.getX(k),clamp((1.25-d)/.55,0,1)*(.72+Math.random()*.28)))}
  for(let j=iz-R-1;j<=iz+R+1;j++)for(let i=ix-R-1;i<=ix+R+1;i++){if(i<1||j<1||i>=N||j>=N)continue;const k=at(i,j),dx=p.getY(at(i-1,j))-p.getY(at(i+1,j)),dz=p.getY(at(i,j-1))-p.getY(at(i,j+1)),l=Math.hypot(dx,2*st,dz);n.setXYZ(k,dx/l,2*st/l,dz/l)}
  const r0=clamp(iz-R-1,0,N),r1=clamp(iz+R+1,0,N),st0=r0*(N+1),cnt=(r1-r0+1)*(N+1);
  for(const[a,k]of[[p,3],[n,3],[dk,1]]){if(a.addUpdateRange)a.addUpdateRange(st0*k,cnt*k);a.needsUpdate=true}
}
// clods of earth and broken stone thrown out round a fresh crater; they stay (the oldest are reused)
let DEB=null,debI=0;const DEB_N=3000;
function debris(x,z,r){if(!DEB){DEB=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.5,0),new THREE.MeshStandardMaterial({roughness:.95,flatShading:true}),DEB_N);DEB.castShadow=DEB.receiveShadow=true;DEB.count=0;DEB.frustumCulled=false;scene.add(DEB);DEB.setColorAt(0,new THREE.Color('#fff'))}
  const n=Math.round(7+r*3),c=new THREE.Color();for(let k=0;k<n;k++){const a=Math.random()*6.283,d=r*(.85+Math.random()*.8),X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d;if(shoreOf(X,Z)<WL)continue;const sc=.18+Math.random()*.38*(1.3-d/r/2);
    mt.compose(vp.set(X,heightAt(X,Z)+sc*.25,Z),qr.setFromEuler(new THREE.Euler(Math.random()*3,Math.random()*3,Math.random()*3)),vs.set(sc,sc*(.6+Math.random()*.4),sc));DEB.setMatrixAt(debI,mt);vs.set(1,1,1);
    c.set(Math.random()<.6?'#5b4a38':Math.random()<.5?'#3a332c':'#8a8478').multiplyScalar(.85+Math.random()*.3);DEB.setColorAt(debI,c);debI=(debI+1)%DEB_N;DEB.count=Math.max(DEB.count,debI)}
  DEB.instanceMatrix.needsUpdate=true;DEB.instanceColor.needsUpdate=true}
// herring gulls. One smooth body whose wings bend along their whole length in the shader, so a wingbeat rolls out from shoulder to tip and never jumps from pose to pose.
// Each bird lives its own life: it wheels round a patch of water leaning into the turn, climbs with slow beats, then hangs on the wind; some tail the warships, some sit on the swell with wings folded
let BIRDS=null;const GSC=[];
// a gun or a burst frightens every gull that hears it: they turn away from it, climb hard and stay away a good while
function gullScare(x,z,r){if(!BIRDS)return;const T=now()/1000;if(GSC.length>10)GSC.shift();GSC.push([x,z,r,T])}
function gullGeo(){const P=[],C=[],W=[],col=new THREE.Color(),tri=(a,b,c,k,w)=>{col.set(k);for(const q of[a,b,c]){P.push(q[0],q[1],q[2]);C.push(col.r,col.g,col.b);W.push(q[3]===undefined?0:q[3]||1e-4)}},add2=(g,k)=>{g=g.index?g.toNonIndexed():g;const p=g.attributes.position;for(let i=0;i<p.count;i+=3)tri([p.getX(i),p.getY(i),p.getZ(i)],[p.getX(i+1),p.getY(i+1),p.getZ(i+1)],[p.getX(i+2),p.getY(i+2),p.getZ(i+2)],k)};
  const prof=[[0,-.6],[.05,-.5],[.1,-.3],[.145,-.05],[.15,.14],[.115,.32],[.09,.4],[.098,.48],[.07,.57],[0,.61]].map(([r,y])=>new THREE.Vector2(r,y));add2(new THREE.LatheGeometry(prof,10).rotateX(Math.PI/2).scale(1,.94,1),'#f4f4f1');
  add2(new THREE.LatheGeometry(prof.slice(1,6).map(v=>new THREE.Vector2(v.x*1.03,v.y)),8,Math.PI/2+.5,Math.PI-1).rotateX(Math.PI/2).scale(1,.94,1),'#a9b2ba');     // the grey mantle on its back
  add2(new THREE.ConeGeometry(.03,.17,6).rotateX(Math.PI/2+.12).translate(0,-.012,.67),'#e8b62c');add2(new THREE.SphereGeometry(.013,4,3).translate(0,-.03,.7),'#c8321c');for(const sd of[-1,1])add2(new THREE.SphereGeometry(.014,5,4).translate(sd*.074,.035,.5),'#15171a');
  tri([-.05,.01,-.45],[-.12,.012,-.82],[0,.012,-.88],'#f7f7f4');tri([.05,.01,-.45],[0,.012,-.88],[.12,.012,-.82],'#f7f7f4');tri([-.05,.01,-.45],[0,.012,-.88],[.05,.01,-.45],'#f7f7f4');
  for(const sd of[-1,1]){tri([sd*.155,.03,.16,2],[sd*.11,.1,.1,2],[sd*.1,.075,-.5,2],'#9aa4ad');tri([sd*.155,.03,.16,2],[sd*.1,.075,-.5,2],[sd*.13,-.02,-.3,2],'#a9b2ba');tri([sd*.12,.075,-.42,2],[sd*.02,.085,-.42,2],[-sd*.03,.07,-.95,2],'#1b1d21')}
  // the wing: nine strips from shoulder to tip; leading edge bent forward at the wrist, trailing edge white, the outermost feathers black with a white mirror
  const N=9,le=t=>t<.45?.17+t*.16:.242-(t-.45)*.62,ch=t=>.38*(1-t*.38)-Math.max(0,t-.7)*.72;
  for(const sd of[-1,1])for(let i=0;i<N;i++){const t0=i/N,t1=(i+1)/N,x0=sd*(.08+t0*1.28),x1=sd*(.08+t1*1.28),a=le(t0),b=le(t1),c0=Math.max(.02,ch(t0)),c1=Math.max(.012,ch(t1)),k=t0>.83?'#1b1d21':t0>.72?'#4a4e55':'#a9b2ba',m=.74,q=(x,z,t)=>[x,.045,z,sd*t],F=(A,B2,C2,D,kk)=>{if(sd>0){tri(A,B2,C2,kk);tri(C2,B2,D,kk)}else{tri(A,C2,B2,kk);tri(C2,D,B2,kk)}};
    F(q(x0,a,t0),q(x0,a-c0*m,t0),q(x1,b,t1),q(x1,b-c1*m,t1),k);F(q(x0,a-c0*m,t0),q(x0,a-c0,t0),q(x1,b-c1*m,t1),q(x1,b-c1,t1),t0>.83?(i===N-1?'#f4f4f1':'#1b1d21'):'#f4f4f1')}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('aW',new THREE.Float32BufferAttribute(W,1));g.computeVertexNormals();return g}
function drawBirds(){const T=now()/1000;if(!BIRDS){const NB=SMALL?26:44,g=gullGeo(),mt2=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),fl=new THREE.InstancedBufferAttribute(new Float32Array(NB*3),3);fl.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aF',fl);
    mt2.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aW;attribute vec3 aF;').replace('#include <begin_vertex>',`vec3 transformed=position;{float t=abs(aW);if(t>1.5)transformed=mix(vec3(0.,0.,-.2),position,aF.z);else if(t>0.){float sd=sign(position.x),th=.2-.3*t+aF.y*sin(aF.x-t*1.15)*(.45+.7*t),l=t*1.28;
        vec3 o=vec3(sd*(.08+l*cos(th)*(1.-aF.y*.1*max(0.,-cos(aF.x)))),.045+l*sin(th),position.z-t*t*.1*aF.y);     // open wing
        transformed=mix(o,vec3(sd*.02,.02,.05-t*.2),smoothstep(0.,1.,aF.z));     // folded away under the mantle, whose crossed black tips then show over the tail
        }}`);sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*dot(reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02)),vec3(.333)),.75)*2.7;')};mt2.customProgramCacheKey=()=>'gull';
    const m=new THREE.InstancedMesh(g,mt2,NB);m.frustumCulled=false;m.count=0;scene.add(m);
    const spots=[];for(let k=0;k<900&&spots.length<10;k++){const a=Math.random()*6.283,r=150+Math.random()*90,x=Math.cos(a)*r,z=Math.sin(a)*r,h=shoreOf(x,z);if(h<-4&&h>-16)spots.push([x,z])}
    // the open ring of water between the battlefield's coast and the far shore: for every direction, how far out its middle lies
    const ring=[...Array(72)].map((_,i)=>{const a=i/72*6.283;let bv=1e9,br=190;for(let r=150;r<250;r+=5){const h=shoreOf(Math.cos(a)*r,Math.sin(a)*r)+Math.abs(r-195)*.04;if(h<bv){bv=h;br=r}}return br});for(let k=0;k<4;k++){const c=ring.slice();for(let i=0;i<72;i++)ring[i]=(c[(i+71)%72]+c[i]*2+c[(i+1)%72])/4}
    BIRDS={ring,m,fl,b:[...Array(NB)].map((_,i)=>{const G=i%6,sit=i%7===6&&spots.length,q=sit?spots[i%spots.length]:null;return{G,sit:!!sit,x:q?q[0]+Math.random()*5:0,z:q?q[1]+Math.random()*5:0,y:20,hd:Math.random()*6.28,ph:Math.random()*9,rk:0,am:.2,r:9+Math.random()*13,dir:Math.random()<.75?1:-1,w:.42+Math.random()*.24,o:Math.random()*6.28,h:9+Math.random()*24,cl:0,s:1.05+Math.random()*.3,ox:(Math.random()-.5)*26,oz:(Math.random()-.5)*26,up:0,T0:0}})}}
  const B=BIRDS,ships=[];for(const D of P){for(const u of D.units)if(naval(u.type)&&!u.done&&u.fall==null)ships.push(u);for(const o of D.remote.values())if(naval(o.type))ships.push(o)}
  while(GSC.length&&T-GSC[0][3]>1.5)GSC.shift();
  B.m.visible=view.d<430||!!DRV;if(!B.m.visible){drawWind(T);return}const dt=clamp(T-(B.T||T),0,.1);B.T=T;let n=0;
  for(const b of B.b){let bank=0,pit=0;for(const q of GSC){if(b.sq===q)continue;const d=Math.hypot(b.x-q[0],b.z-q[1]);if(d<q[2]&&T-q[3]>d/160){b.sq=q;const a=Math.atan2(b.x-q[0],b.z-q[1])+(b.ph%1-.5)*.7;b.fa=a;b.fu=T+7+b.ph*.7;if(b.sit)b.fly=b.fu+4}}
    b.fr=lerp(b.fr||0,(b.fu||0)>T?1:0,Math.min(1,dt*((b.fu||0)>T?2.6:.35)));
    if(b.sit){const near=ships.some(s2=>Math.hypot(s2.x-b.x,s2.z-b.z)<34);if(near&&!b.fly)b.fly=T+14+Math.random()*10;if(!b.fly||T>b.fly+4){b.fly=0;b.am=lerp(b.am,0,Math.min(1,dt*3));b.fo=lerp(b.fo??1,1,Math.min(1,dt*2.5));b.y=lerp(b.y,Math.sin(T*1.1+b.o)*.07+.06,Math.min(1,dt*3));b.hd+=Math.sin(T*.2+b.o)*dt*.12;b.x+=dt*.12;b.z+=dt*.12;if(shoreOf(b.x,b.z)>-2){b.x-=6;b.z-=6}bank=Math.sin(T*1.3+b.o)*.05}}
    if(!b.sit||b.fly){let cx,cz;const F=b.G,t=T*(.012+F*.003)+F*1.7;
      if(b.sit){cx=b.x;cz=b.z}else{const a=((T*(.006+F*.0014)*(F%2?1:-1)+F*1.05)%6.283+6.283)%6.283,k=a/6.283*72,i0=Math.floor(k)%72,r=lerp(B.ring[i0],B.ring[(i0+1)%72],k%1);cx=Math.cos(a)*r;cz=Math.sin(a)*r;     // each flock drifts slowly round the open water, never in over the islands
        for(const s2 of ships){const dx=cx-s2.x,dz=cz-s2.z,d=Math.hypot(dx,dz)||1;if(d<46){cx+=dx/d*(46-d);cz+=dz/d*(46-d)}}}
      if(b.sit){b.hd=b.fr>.2?angLerp(b.hd,b.fa,Math.min(1,dt*2)):b.hd+b.dir*dt*.35;const sp=5.5+b.fr*7;b.x+=Math.sin(b.hd)*sp*dt;b.z+=Math.cos(b.hd)*sp*dt;b.up=T<b.fly-4?1:-1;b.y=clamp(b.y+b.up*dt*2.4,.1,12);bank=-b.dir*.3;b.am=lerp(b.am,.85,Math.min(1,dt*3));b.fo=lerp(b.fo||0,0,Math.min(1,dt*4))}
      else{b.o+=b.dir*b.w*dt;const tx=lerp(cx+b.ox+Math.cos(b.o)*b.r,b.x+Math.sin(b.fa||0)*14,b.fr),tz=lerp(cz+b.oz+Math.sin(b.o)*b.r,b.z+Math.cos(b.fa||0)*14,b.fr);if(b.px==null){b.x=tx;b.z=tz;b.px=1}const vx=(tx-b.x)*1.6,vz=(tz-b.z)*1.6,v=Math.hypot(vx,vz)||1,k=Math.min(1,(12+b.fr*8)/v);if(b.fr>.3){b.cl=1;b.T0=1}b.x+=vx*k*dt;b.z+=vz*k*dt;const h0=b.hd;b.hd=angLerp(b.hd,Math.atan2(vx,vz),Math.min(1,dt*2.4));bank=clamp(angD(h0,b.hd)/Math.max(dt,.004)*.62,-.75,.75);
        b.T0-=dt;if(b.T0<=0){b.cl=b.cl?0:1;b.T0=b.cl?1.6+Math.random()*2.6:3+Math.random()*6}     // beat, beat, then a long glide
        b.h2=lerp(b.h2??b.h,b.h+b.fr*16+Math.sin(T*.21+b.ph)*4,Math.min(1,dt*(.6+b.fr*2)));b.y+=((b.cl?1.1+b.fr*4:-.5)*(b.y<b.h2-3?1.6:b.y>b.h2+3&&b.cl?.1:1))*dt;b.y=Math.max(b.y,Math.max(heightAt(b.x,b.z),0)+5.5);for(const D of P)if(D.on){const c=castlePos(D.seat);if(Math.hypot(c.x-b.x,c.z-b.z)<17)b.y=Math.max(b.y,KH+9)}b.am=lerp(b.am,b.cl?.72+b.fr*.2:.05,Math.min(1,dt*3));pit=b.cl?-.14:.05;b.fo=0}}
    b.bk=lerp(b.bk||0,bank,Math.min(1,dt*3));b.rk+=dt*(b.am>.3?8.4+b.fr*5:3);const s0=1.15*b.s;TEUL.set(pit,b.hd,b.bk,'YXZ');qr.setFromEuler(TEUL);TEUL.order='XYZ';mt.compose(vp.set(b.x,b.y,b.z),qr,vs.set(s0,s0,s0));B.m.setMatrixAt(n,mt);B.fl.array.set([b.rk,b.am,b.fo||0],n*3);n++}
  vs.set(1,1,1);B.m.count=n;B.m.instanceMatrix.needsUpdate=true;B.fl.needsUpdate=true;drawWind(T)}
// from high up the wind shows: straight thin streaks of air in a few gusts that drift across the map; now and then a gust leans a little to one side
let WINDM=null;
function drawWind(T){const far=clamp((view.d-120)/140,0,1);if(!WINDM){const g=new THREE.PlaneGeometry(1,1,1,10).rotateX(-Math.PI/2);{const P=g.attributes.position;for(let i=0;i<P.count;i++){const z=P.getZ(i);P.setX(i,P.getX(i)*(1-Math.abs(z*2)**2))}}
    const m=new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});WINDM=new THREE.InstancedMesh(g,m,72);WINDM.frustumCulled=false;scene.add(WINDM)}
  WINDM.visible=far>0;if(!far)return;WINDM.material.opacity=(TODS[todMode].glow>.9?.05:TODS[todMode].glow?.12:.2)*far;const W0=.6,span=760;let n=0;
  for(let gst=0;gst<6;gst++){const lean=.32*Math.sin(T*.11+gst*1.9)**3,ang=W0+lean,wx=Math.cos(ang),wz=Math.sin(ang),ph=(T*(14+gst*3)+gst*211)%span-span/2,side=((gst*263+40)%span)-span/2,
      cx=Math.cos(W0)*ph-Math.sin(W0)*side,cz=Math.sin(W0)*ph+Math.cos(W0)*side,life=Math.sin(Math.PI*((ph+span/2)/span));
    for(let k=0;k<12;k++){const ox=Math.sin(k*12.9+gst)*55,oz=Math.cos(k*7.3+gst*2)*28,run=((T*(30+k%5*6)+k*37)%90)-45,x=cx-wz*ox+wx*(oz+run),z=cz+wx*ox+wz*(oz+run),a=life*Math.sin(Math.PI*((run+45)/90));if(a<.05)continue;
      qr.setFromAxisAngle(UP,Math.atan2(wx,wz));mt.compose(vp.set(x,26+(k%4)*5,z),qr,vs.set(.5+a*.5,1,(18+k%3*10)*a));WINDM.setMatrixAt(n++,mt)}}
  vs.set(1,1,1);WINDM.count=n;WINDM.instanceMatrix.needsUpdate=true}
// every blast is felt by the land around it: trees are thrown down away from it, big ones break rocks, flag poles snap, felled trunks are split.
// (It runs wherever the crater is made, and craters are shared, so every screen sees the same damage)
function blastProps(x,z,r){const mr=mapRx;mapRx=true;try{
  for(const p of PROPS){if(!p.alive||Math.abs(p.x-x)>r+2||Math.abs(p.z-z)>r+2)continue;const d=Math.hypot(p.x-x,p.z-z);if(p.k.startsWith('rock')){if(r>=2.3&&d<r*.55+(p.rr||p.s)*.5)breakProp(p,x,z)}else if(d<r+.9)breakProp(p,x,z)}
  for(const O of P){const SG=SITES[O.seat]&&SITES[O.seat].rallyG;if(!SG||!SG.userData.poles)continue;for(const fg of SG.userData.poles)if(fg&&!fg.userData.down&&Math.hypot(fg.position.x-x,fg.position.z-z)<r+.6)poleSmash(fg,fg.position.x,fg.position.z)}
  if(MIDV&&!MIDV.down&&Math.hypot(MID.x-x,MID.z-z)<r+1)midPoleKnock({x:MID.x,z:MID.z});
  for(const g of LOGS){if(g.flat)continue;const dx=x-g.x,dz=z-g.z,a=dx*g.ux+dz*g.uz;if(a<-r||a>g.len+r)continue;if(Math.hypot(dx-g.ux*clamp(a,0,g.len),dz-g.uz*clamp(a,0,g.len))<r)logCrush({x:g.x+g.ux*clamp(a,0,g.len),z:g.z+g.uz*clamp(a,0,g.len)},true)}
  OBST=null}finally{mapRx=mr}}
function crater(x,z,r,remote){
  try{blastProps(x,z,r)}catch(e){}
  if(shoreOf(x,z)<WL-1.2||onDeck(x,z))return;
  for(let k=0;k<4;k++){const w=RWY[k];if(!w)continue;const dx=x-w.c.x,dz=z-w.c.z;if(Math.abs(dx*w.ux+dz*w.uz)<w.len/2+r&&Math.abs(-dx*w.uz+dz*w.ux)<6+r)return}     // a runway cracks (its own decals) instead of the ground under it caving in     // on a beach the hole goes below the waterline and the sea runs into it
  sinkGround(x,z,r);anyCrater=true;for(let k=0;k<4;k++){const S=SITES[k],m=S&&S.rallyG&&S.rallyG.userData.mark;if(S&&S.yRes&&S.yRes.visible&&Math.hypot(S.yRes.position.x-x,S.yRes.position.z-z)<11+r*1.3)rallyLay(S.yRes);if(m&&Math.hypot(m.position.x-x,m.position.z-z)<14+r*1.3)rallyLay(m)}clearProps(x,z,r+1.6);tuftsOff(x,z,r+1.2);debris(x,z,r);
  const R=Math.ceil(r),cx=Math.round(x),cz=Math.round(z),D=craterDepth(r);
  for(let j=cz-R;j<=cz+R;j++)for(let i=cx-R;i<=cx+R;i++){const X=i+L,Z=j+L;if(X<0||Z<0||X>=GN||Z>=GN)continue;const d=Math.hypot(i-x,j-z)/r;if(d<1)CRD[X+Z*GN]=Math.min(CRMAX,Math.max(0,KARA?CRMAX:baseHeight(i,j)-.3),CRD[X+Z*GN]+D*(1-d*d)*(1-.7*Math.min(1,CRD[X+Z*GN]/CRMAX)))}
  if(!remote&&!P.every(p=>!p.on||p===ME||p.bot)&&KRQ.length<60)KRQ.push([x|0,z|0,+r.toFixed(1)]);     // sent with the next snapshot: a bombing run must not use up the messages orders and bridges need
}

// ---------- close-up: the player takes the controls of one tank, horse, balloon or warship ----------
// the stick moves it the way the camera looks, a drag anywhere else turns the camera, the big button fires where the crosshair points
const DRIVE={
  koc:{sp:8,turn:1.7,cam:16,h:5.5,cd:1.9,rng:115,min:9,ur:2.6,ic:'💥',lb:TL('Ateş','Fire')},
  atli:{sp:17,turn:3,cam:12,h:4.6,cd:.55,rng:48,min:3,ur:1.6,ic:'🎯',lb:TL('Ateş','Fire')},
  drone:{sp:24,turn:2.2,cam:9,h:2.6,cd:.3,rng:0,ur:0,ic:'💥',lb:TL('Patlat','Detonate')},
  piyade:{sp:7.5,turn:7,cam:7.5,h:2.9,cd:.65,rng:0,ur:.55,ic:'⚔️',lb:TL('Vur','Strike')},
  balon:{sp:10,turn:1.8,cam:24,h:10,cd:1.6,rng:0,ur:0,ic:'💣',lb:TL('Bomba','Bomb')},
  gemi:{sp:12,turn:1,cam:34,h:9,cd:2.4,rng:125,min:16,ur:0,ic:'💥',lb:TL('Ateş','Fire')},
  ucak:{sp:34,turn:1.25,cam:30,h:7,cd:.45,rng:0,ur:0,ic:'💣',lb:TL('Bomba','Bomb')}};
const PLANE_AMMO=16;
const MELEE=t=>t==='piyade';
// what one hit does: radius, damage to soldiers, to towers, to a castle
const SHOT={drone:{r:4.4,u:60,t:75,c:28},ucak:{r:6.5,u:140,t:170,c:60},koc:{r:4.5,u:100,t:110,c:24},gemi:{r:4,u:24,t:34,c:13},balon:{r:4.4,u:65,t:95,c:35},atli:{r:1.9,u:16,t:5,c:1.2},piyade:{r:2.2,u:22,t:0,c:0}};
const BAL_AMMO=20;
// a balloon coming down to load bombs: sinks to the grass, waits while it is filled, rises again; true while this is going on
function balloonReload(u,dt){if(!u.reload)return false;let gy=surfaceY(u.x,u.z)+6.2;const cur=u.balt??20;for(const p of PROPS)if(p.alive&&!p.k.startsWith('rock')&&Math.hypot(p.x-u.x,p.z-u.z)<4+3.4*p.s*(p.ax||1))gy=Math.max(gy,p.y+(p.k==='broad'?11.9:15.2)*p.s*(p.ay||1)+6.9);u.spd=lerp(u.spd||0,0,Math.min(1,dt*3));u.moving=false;
  if(u.reload===1){u.balt=Math.max(gy,cur-dt*5);if(u.balt<=gy+.05){u.reload=2;u.rlT=0;fxAt(ME,u.x,u.z,'para')}}
  else if(u.reload===2){u.balt=gy;u.rlT+=dt;if(u.rlT>2.5){u.ammo=BAL_AMMO;u.goAmmo=0;u.reload=3;if(DRV&&DRV.u===u)tip(TL(`${BAL_AMMO} bomba yüklendi, balon yükseliyor`,`${BAL_AMMO} bombs loaded, the balloon is rising`))}}
  else if(u.reload===3){u.balt=Math.min(20,cur+dt*5);if(u.balt>=20){u.reload=0;u.balt=null}}
  u.deckY=u.balt??null;return!!u.reload}let DRV=null,DRV0=null,drvJoy=null,drvLook=null,drvUI=null;let DRVZ=1;try{DRVZ=clamp(+localStorage.getItem('dc_drvz')||1,.6,2.2)}catch(e){}
const canDrive=t=>!!DRIVE[t];
// the unit picked on the map, if it is one you can take over here
function driveCand(){if(SEL.length!==1||ME.dead||DRV)return null;const id=SEL[0];
  for(const D of P){if(!D.on)continue;if(local(D)){const u=D.units.find(o=>o.id===id);if(u&&u.from===ME.seat&&canDrive(u.type)&&!u.done&&!u.ret&&u.hp>0&&u.fall==null&&u.sink==null&&(u.type!=='ucak'||D===ME&&RWY[ME.seat]))return{u,D}}
    else{const o=D.remote.get(id);if(o&&o.from===ME.seat&&canDrive(o.type)&&o.type!=='ucak'&&!(o.fl&2)&&!D.gone)return{far:true,id,D}}}     // out on the enemy's ground (run on the other screen): it is called back to this screen first
  return null}
// taking the controls of a unit of yours that the other screen runs: it is handed back here, where it stands, then the close-up opens
let DRVwant=null;
function takeBack(R,ids,by){for(const u of R.units){if(!ids.includes(u.id)||u.from!==by||u.done||u.ret||u.hp<=0||u.fall!=null||!canDrive(u.type))continue;
  u.done=true;handOff(u,by);const o={start:[+u.x.toFixed(1),+u.z.toFixed(1)],via:[[+(u.x+.02).toFixed(2),+u.z.toFixed(1)]],hp:Math.round(u.hp),cmd:1,keep:u.id,take:1,dir:+(u.dir||0).toFixed(2)};if(u.type==='balon')o.ammo=u.ammo??BAL_AMMO;
  if(local(P[by]))spawn(P[by],u.type,by,o);else say('send',{to:by,from:by,type:u.type,o})}}
let drvHint=false;
function syncDrive(){if(!drvUI)return;const c=driveCand(),pk=!c&&!DRV&&!ME.dead&&!SEL.length&&!TUT&&RWY[ME.seat]&&ME.rwState===2?parked(ME):null;drvUI.go.hidden=!c&&!pk;if(pk)drvUI.go.textContent=TL('✈ Uçağı uçur','✈ Fly the bomber');if(c){drvUI.go.textContent=TL('🎮 Yakın bakış','🎮 Close-up');if(!drvHint){drvHint=true;setTimeout(()=>{if(!DRV&&driveCand())tip(TL('Yeni: 🎮 Yakın bakış ile bu birliği kendin sürüp ateş edebilirsin','New: with 🎮 Close-up you can drive this unit and fire it yourself'))},900)}}}
function enterDrive(){if(!DRV&&!SEL.length&&!ME.dead){const pk=parked(ME);if(pk)SEL=[pk.id]}const c=driveCand();if(!c)return;if(c.far){DRVwant={id:c.id,t:now()};say('cmd',{to:c.D.seat,by:ME.seat,ids:[c.id],p:null,take:1});tip(TL('Birliğin geri çağrılıyor, yakın bakış birazdan açılacak…','Calling your unit back to this screen, the close-up opens in a moment…'));return}const{u,D}=c;
  const go=u.s<u.end-1&&u.path&&u.path.pts.length?u.path.pts[u.path.pts.length-1]:null;DRV0={id:u.id,dest:go?{x:go.x,z:go.z}:null,march:!!u.march,lock:u.lock};
  if(u.type==='ucak'){const gnd=u.ph==='park'||u.ph==='taxi'||u.ph==='turn'||u.ph==='roll';u.ph='drv';u.gate=0;u.vy=0;u.hr=0;u.toT=gnd?0:9;u.spd=gnd?0:DRIVE.ucak.sp;if(gnd){u.alt=heightAt(u.x,u.z)+1.3;const r=RWY[u.from];if(r)u.hd=Math.atan2(r.b.x-r.a.x,r.b.z-r.a.z)}if(u.ammo==null)u.ammo=PLANE_AMMO;u.bank=0}
  else standHere(u);if(u.type==='balon'&&u.ammo==null)u.ammo=BAL_AMMO;u.drive=true;if(u.type==='ucak')u.hd2=u.hd;u.foe=null;u.lock=null;u.march=false;u.goRally=false;u.tgt=null;u.foeS=null;u.atk=false;u.hd2=u.dir||0;u.vgx=u.x;u.vgz=u.z;
  DRV={u,D,type:u.type,yaw0:view.tyaw,yaw:(u.dir||0)+Math.PI,pitch:u.type==='balon'?.7:u.type==='drone'?.12:.3,jx:0,jy:0,cd:0,T:null,cam:null};
  SEL=[];syncCmd();setBuild(null);setAim(null);pick(null);document.body.classList.add('drv');document.body.classList.toggle('dronedrv',u.type==='drone'||u.type==='balon');drvUI.box.hidden=false;
  const C=DRIVE[u.type];drvUI.fire.querySelector('b').textContent=C.ic;drvUI.fire.querySelector('small').textContent=C.lb;
  if(u.type==='drone')tip(document.body.classList.contains('touch')?TL('Drone senin elinde! Bırakınca havada durur. Çubuğu ileri it: uçar, geri: geri gider, sağa sola: döner. ▲ ▼ düğmeleri: yüksel / alçal. Bir şeye çarpınca ya da büyük düğmeye basınca patlar.','The drone is yours! Let go and it hovers. Stick forward: fly, back: reverse, left or right: turn. ▲ ▼ buttons: climb / sink. It blows up when it hits something, or when you press the big button.'):TL('Drone senin elinde! Bırakınca havada durur. W / S: ileri / geri · A / D: dön · R / F: yüksel / alçal · Boşluk: patlat.','The drone is yours! It hovers when you let go. W / S: forward / back · A / D: turn · R / F: climb / sink · Space: detonate.'));
  else if(u.type==='ucak')tip(document.body.classList.contains('touch')?TL('Uçak kalkıyor! Çubuğu sağa sola it: döner. Yukarı: tırmanır, aşağı: alçalır. Büyük düğme: bomba.','Taking off! Push the stick left or right to turn, up to climb, down to dive. Big button: bomb.'):TL('Uçak kalkıyor! A / D: dön · W: tırman · S: alçal · Boşluk: bomba','Taking off! A / D: turn · W: climb · S: dive · Space: bomb'));
  else tip(document.body.classList.contains('touch')?TL('Yakın bakış: soldaki çubukla sür, ekranı sürükleyip etrafa bak, büyük düğmeyle ateş et.','Close-up: drive with the stick on the left, drag the screen to look around, fire with the big button.'):TL('Yakın bakış: WASD ile sür, fareyi sürükleyip etrafa bak, Boşluk ile ateş et.','Close-up: drive with WASD, drag the mouse to look around, fire with Space.'))}
function exitDrive(why){if(!DRV)return;document.body.classList.remove('dronedrv');const u=DRV.u,y0=DRV.yaw0||0,DD=DRV.D;DRV=null;view.yaw=view.tyaw=y0;drvJoy=drvLook=null;
  if(u&&u.type==='ucak'){u.drive=false;u.bank=0;if(u.hp>0&&!u.done&&u.fall==null){u.ph='home';u.hw=null;u.t2=0;u.hr=0;u.vy=u.vy||0;u.alt=Math.max(u.alt,heightAt(u.x,u.z)+8);SEL=[u.id];selSeen.clear();selSeen.set(u.id,now())}view.tx=view.x=u.x;view.tz=view.z=u.z;view.td=view.d=110}
  else if(u){u.drive=false;if(u.hp>0&&!u.done&&u.fall==null){standHere(u);const o=DRV0&&DRV0.id===u.id?DRV0:null;     // an order it had before the player took over is carried on
      if(o&&o.dest&&Math.hypot(o.dest.x-u.x,o.dest.z-u.z)>6){try{setRoute(u,DD,[o.dest]);u.march=o.march}catch(e){}}
      SEL=[u.id];selSeen.clear();selSeen.set(u.id,now())}view.tx=view.x=u.x;view.tz=view.z=u.z;view.td=view.d=95}
  document.body.classList.remove('drv');if(drvUI){drvUI.box.hidden=true;drvUI.knob.style.transform='translate(-50%,-50%)'}syncCmd();if(why)tip(why)}
// the stick (or WASD) turned into a way to go on the ground
function driveInput(){let jx=DRV.jx,jy=DRV.jy;
  if(keys.has('w')||keys.has('arrowup'))jy=-1;else if(keys.has('s')||keys.has('arrowdown'))jy=1;
  if(keys.has('a')||keys.has('arrowleft'))jx=-1;else if(keys.has('d')||keys.has('arrowright'))jx=1;
  const fx=-Math.sin(DRV.yaw),fz=-Math.cos(DRV.yaw);return{x:fx*-jy+-fz*jx,z:fz*-jy+fx*jx}}
const WB=VIEW-14,WBA=VIEW+70;     // what flies may go on past the edge of the battlefield, out over the far country
function driveOk(u,x,z){const wb=u.type==='balon'||u.type==='drone'?WBA:WB;if(Math.abs(x)>wb||Math.abs(z)>wb)return false;if(u.type==='balon')return true;
  if(u.type==='gemi'){const s=shoreOf(x,z);return s<-2.5||s<shoreOf(u.x,u.z)-.02}
  if(u.type==='atli')return true;     // anywhere on the map, land or open sea, like a ship
  if(u.type==='koc'&&Math.abs(x)<L-3&&Math.abs(z)<L-3&&(shoreOf(x,z)>-1.3||onDeckFixed(x,z)||bridges.some(b=>segD(x,z,b)<3)))return true;     // a tank wades a little way into the shallows, no further
  return canStand(u,x,z)&&Math.abs(x)<L-3&&Math.abs(z)<L-3}
// what a driven unit cannot pass through: trees, rocks, castles, towers, the shipyard, banner poles and lamp posts
let OBST=null,obstT=-1e9;
function obstacles(){if(OBST&&now()-obstT<1200)return OBST;obstT=now();const o=[];
  for(const p of PROPS)if(p.alive){const rk=p.k.startsWith('rock');o.push({p,tree:!rk,x:p.x,z:p.z,r:rk?p.s*1.05:p.k==='broad'?.75:.6,h:rk?p.s*1.4:(p.k==='dead'?7:p.k==='broad'?11.8:15)*p.s*(p.ay||1),cr:rk?p.s*1.2:(p.k==='dead'?1.3:3.6)*p.s*(p.ax||1)})}
  for(const D of P){if(!D.on)continue;for(const t of D.towers)o.push({x:t.x,z:t.z,r:t.type==='duvar'?WALL*.62:t.type==='ok'?2.3:2.6,h:t.type==='duvar'?2.5:(t.top||6)+3});
    const c=castlePos(D.seat);o.push({x:c.x,z:c.z,r:0,cs:D.seat});{const a=CANG[D.seat];for(const[lx,lz]of[[CH,CH],[-CH,CH],[CH,-CH],[-CH,-CH]])o.push({x:c.x+lx*Math.cos(a)-lz*Math.sin(a),z:c.z+lx*Math.sin(a)+lz*Math.cos(a),r:2.35,h:9,ct:1})}     // the round corner towers stand out past the walls
    const R=RALLY[D.seat],SG=SITES[D.seat]&&SITES[D.seat].rallyG;if(R)for(let i=0;i<5;i++){const fg=SG&&SG.userData.poles&&SG.userData.poles[i];if(fg&&fg.userData.down)continue;const a=i/5*6.283+.4;o.push({x:R.x+Math.cos(a)*13,z:R.z+Math.sin(a)*13,r:.3,h:4.2,pole:fg})}
    if(LMP&&D===ME)for(const l of LMP.list)if((l.k==='post'||l.k==='fire')&&!l.down&&!l.off)o.push({x:l.x,z:l.z,r:.32,h:l.k==='fire'?1.7:4.2,lamp:1});
    {const H=hangOf(D.seat);if(H&&D.rwState===2&&!D.hgDown)o.push({x:H.x,z:H.z,r:11,rect:[8.8,7.5,Math.atan2(H.ux,H.uz)],h:5.9})}     // the hangar
    const S=SITES[D.seat],d=DOCK[D.seat];if(S&&S.dk&&S.dk.visible&&d){const ca=Math.cos(d.ang),sa=Math.sin(d.ang),w=(lx,lz,r,sea)=>o.push({x:d.land.x+lx*ca+lz*sa,z:d.land.z-lx*sa+lz*ca,r,sea});
      o.push({x:d.land.x+8*ca-3.9*sa,z:d.land.z-8*sa-3.9*ca,r:4.8,rect:[3.55,3.05,d.ang],h:7});     // the shed, exactly its walls
      for(const x of[-11.3,-2.9])for(const z of[-3,4,11])w(x,z,.45);for(const x of[-9.7,-4.3])for(const z of[-1,3,7,11,15])w(x,z,.55,true);
      for(const z of[-2,2.5,7,11.5,16])w(0,z,3.7,true)}}
  return OBST=o}
// a tank's gun is as solid as the rest of it: the barrel cannot pass into a tower, a wall, the castle or a building.
// Swung or driven into one it stops; a tree in its way is knocked flat
function barrelHit(u,x,z,a){const sa=Math.sin(a),ca=Math.cos(a),y0=(u.tly??unitY(UNITS.koc,x,z))+2.38;
  for(const k of[3.3,4.6,5.8]){const px=x+sa*k,pz=z+ca*k;
    for(const o of obstacles()){if(o.sea)continue;
      if(o.cs!=null){const cc=castlePos(o.cs),an=CANG[o.cs],dx=px-cc.x,dz=pz-cc.z;if(Math.max(Math.abs(dx*Math.cos(an)+dz*Math.sin(an)),Math.abs(-dx*Math.sin(an)+dz*Math.cos(an)))<CH+.4&&y0<heightAt(cc.x,cc.z)+KH+2)return true;continue}
      if(o.rect){if(rectIn(o,px,pz,.15)&&y0<heightAt(o.x,o.z)+o.h)return true;continue}
      if(o.p&&!o.tree)continue;if(Math.abs(px-o.x)>4||Math.abs(pz-o.z)>4)continue;const d=Math.hypot(px-o.x,pz-o.z);
      if(o.tree){if(d<o.r+.25&&o.p.alive){breakProp(o.p,x,z);OBST=null;fxAt(ME,o.x,o.z,'vur')}continue}
      if(o.pole||o.lamp||!o.h)continue;if(d<o.r+.2&&y0<heightAt(o.x,o.z)+o.h)return true}}
  return false}
// a driven vehicle is as big as it looks: its hull is a chain of circles from tail to bow, and none of them may pass into a wall, a tower,
// a building, a rock or a tree trunk. A tank snaps poles and climbs rocks; everything else simply stops it
// a rectangular building (hw × hd, turned by ang): is a point within m of it, and where is the nearest point outside
function rectIn(o,x,z,m){const[hw,hd,a]=o.rect,c=Math.cos(a),s=Math.sin(a),dx=x-o.x,dz=z-o.z,lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<hw+m&&Math.abs(lz)<hd+m}
function rectOut(o,x,z,m){const[hw,hd,a]=o.rect,c=Math.cos(a),s=Math.sin(a),dx=x-o.x,dz=z-o.z;let lx=dx*c-dz*s,lz=dx*s+dz*c;const ex=hw+m,ez=hd+m;if(Math.abs(lx)>=ex||Math.abs(lz)>=ez)return null;
  if(ex-Math.abs(lx)<ez-Math.abs(lz))lx=Math.sign(lx||1)*ex;else lz=Math.sign(lz||1)*ez;return{x:o.x+lx*c+lz*s,z:o.z-lx*s+lz*c}}
const BODY={koc:[[-2.2,1.55],[-.75,1.7],[.75,1.7],[2.2,1.55],[3.1,.9]],atli:[[-1.9,1.25],[-.6,1.4],[.6,1.4],[1.9,1.2],[2.75,.7]],piyade:[[0,.55]]};
function pushOut(u,x,z,dt=.05){const ur=DRIVE[u.type].ur;if(!ur&&u.type!=='gemi')return{x,z};const sea=u.type==='gemi';
  const B=sea?[[-6,4.6],[0,5],[6,4.6]]:BODY[u.type]||[[0,ur]],h=u.hd2??u.dir??0,fx=Math.sin(h),fz=Math.cos(h),obs=obstacles();
  for(let it=0;it<3;it++){let moved=false;
    for(const[off,R0]of B){let cx=x+fx*off,cz=z+fz*off;const c0x=cx,c0z=cz;
      for(const o of obs){
        if(o.cs!=null){if(sea)continue;const a=CANG[o.cs],dx=cx-o.x,dz=cz-o.z,lx=dx*Math.cos(a)+dz*Math.sin(a),lz=-dx*Math.sin(a)+dz*Math.cos(a),E=CH+CWALL+R0;     // the castle: a square of walls with round towers at its corners
          if(Math.abs(lx)<E&&Math.abs(lz)<E){let nx=lx,nz=lz;if(E-Math.abs(lx)<E-Math.abs(lz))nx=Math.sign(lx||1)*E;else nz=Math.sign(lz||1)*E;cx=o.x+nx*Math.cos(a)-nz*Math.sin(a);cz=o.z+nx*Math.sin(a)+nz*Math.cos(a)}continue}
        if(o.sea&&!sea)continue;if(sea&&!o.sea)continue;
        if(o.rect){const q=rectOut(o,cx,cz,R0);if(q){cx=q.x;cz=q.z}continue}
        if(Math.abs(cx-o.x)>o.r+R0+.5||Math.abs(cz-o.z)>o.r+R0+.5)continue;
        if((o.tree||o.lamp)&&u.type==='koc')continue;     // a tank knocks a tree down (driveRam) instead of stopping at it
        if(o.pole&&u.type==='koc'){if(Math.hypot(cx-o.x,cz-o.z)<R0+.4)poleKnock({x:cx,z:cz});continue}
        if(o.p&&!o.tree&&u.type==='koc')continue;     // a rock: the tank climbs it and breaks it
        const dx=cx-o.x,dz=cz-o.z,m=o.r+R0,d=Math.hypot(dx,dz);if(d<m&&d>1e-4){cx=o.x+dx/d*m;cz=o.z+dz/d*m}}
      if(cx!==c0x||cz!==c0z){x+=cx-c0x;z+=cz-c0z;moved=true}}
    if(!moved)break}
  return{x,z}}
// one bomb of a stick from a plane under your hands: it falls ahead, as fast as the plane is flying
function planeBomb(u,last){if(!(u.ammo>0))return;u.ammo--;const h=Math.max(1,u.alt-1.2-Math.max(heightAt(u.x,u.z),0)),ft=Math.sqrt(2*h/9.8),x=u.x+Math.sin(u.hd2)*u.spd*ft*.95,z=u.z+Math.cos(u.hd2)*u.spd*ft*.95,y1=surfaceY(x,z),y0=u.alt-1.2;u.bT=now();
  const D=DRV&&DRV.u===u?DRV.D:P[u.from];shell(D,u.x,y0,u.z,x,z,ft,0,'bomb',(X,Z)=>{shotLand(u.from,'ucak',X,Z,true);crater(X,Z,3.8)},y1);if(last&&!(u.ammo>0)&&u.from===ME.seat)tip(TL('Bombalar bitti: kuşbakışına dön, uçak hangarına döner ve yeniden dolar','Out of bombs: go back to the map view, the plane flies home to its hangar and reloads'))}
// a plane under your hands hits what is in its way: the ground, trees, towers, castles, buildings, another plane
function planeHit(u){const y=u.alt;if(y<Math.max(heightAt(u.x,u.z),WL-.6)+.7)return true;if(droneCrash(null,{x:u.x,z:u.z,alt:y-.4,from:u.from}))return true;
  {const h=u.hd2??u.hd??0,s=Math.sin(h),c=Math.cos(h),tl=Math.sin(u.bank||0);     // its nose, tail and both wings hit things too, not just its middle
   for(const[a,b]of[[5.4,0],[-5.4,0],[0,3.6],[0,-3.6],[.5,7],[.5,-7]]){const x=u.x+s*a+c*b,z=u.z+c*a-s*b,Y=y+tl*b;if(Y<surfaceY(x,z)+.2)return true;for(const p of PROPS){if(!p.alive||Math.abs(p.x-x)>6||Math.abs(p.z-z)>6)continue;if(p.k.startsWith('rock')?Math.hypot(p.x-x,p.z-z)<p.s*1.1&&Y<p.y+p.s*1.2:treeSolid(p,x,Y,z,.35))return true}
     if(castleSolid(x,Y,z,.25))return true;for(const E of P)if(E.on)for(const t of E.towers)if(Math.hypot(t.x-x,t.z-z)<(t.type==='duvar'?1.5:2)&&Y<heightAt(t.x,t.z)+(t.type==='duvar'?2.6:(t.top||5)+.8))return true}}
  for(let s=0;s<4;s++){const H=hangOf(s);if(!H||!P[s].on||P[s].rwState!==2||P[s].hgDown)continue;const dx=u.x-H.x,dz=u.z-H.z,al=dx*H.ux+dz*H.uz,ac=-dx*H.uz+dz*H.ux;if(Math.abs(al)<8&&Math.abs(ac)<9&&y<heightAt(H.x,H.z)+6.2)return true}
  for(const E of P){if(!E.on)continue;for(const o of(local(E)?E.units:E.remote.values())){if(o===u||o.type!=='ucak'&&o.type!=='balon'&&o.type!=='drone')continue;const oy=o.type==='ucak'?(local(E)?o.alt:o.y):o.type==='balon'?(local(E)?(o.balt??20):(o.y??20))+4:(local(E)?o.alt:o.y)??DRONE_ALT;if(oy==null)continue;if(Math.hypot(o.x-u.x,o.z-u.z)<(o.type==='balon'?4.5:o.type==='ucak'?6:2.2)&&Math.abs(oy-y)<(o.type==='balon'?5:2.5))return true}}
  return false}
function planeCrash(D,u){const y=u.alt;wreckOf('ucak',u.x,Math.max(y,.8),u.z,u.hd2??u.hd,(u.spd||20)*.7);explode(u.x,u.z,2.6);boom(u.x,y,u.z,7,'#ff7a2a');boom(u.x,y+1,u.z,4,'#ffe08a');burst(u.x,y,u.z,28,['#343c2a','#ffb347','#3a3a3a','#6f786b'],18,1.8,.4,y);fxAt(D,u.x,u.z,'bomba');
  if(y<heightAt(u.x,u.z)+12){shotLand(u.from,'ucak',u.x,u.z,true)}     // it goes in with whatever bombs it still carries
  u.ammo=0;u.salvo=0;u.hp=0;u.fk=false;u.byHome=true;u.crash=true;if(u.from===ME.seat)tip(TL('Uçak çarptı ve patladı!','The bomber crashed and blew up!'))}
function planeDrive(D,u,dt){const C=DRIVE.ucak,me=DRV&&DRV.u===u;let jx=me?DRV.jx:0,jy=me?DRV.jy:0;
  if(me){if(keys.has('a')||keys.has('arrowleft'))jx=-1;else if(keys.has('d')||keys.has('arrowright'))jx=1;if(keys.has('w')||keys.has('arrowup'))jy=-1;else if(keys.has('s')||keys.has('arrowdown'))jy=1;DRV.cd=Math.max(0,DRV.cd-dt);if(keys.has(' ')&&DRV.cd<=0)driveFire();driveThreat(D,u,dt)}
  const gy=Math.max(heightAt(u.x,u.z),0);u.moving=true;u.atk=false;u.foe=null;u.lock=null;u.tgt=null;
  if(u.toT<3&&u.toT<=0&&(u.gate=(u.gate||0)+dt)<1.35){u.spd=0;u.vgx=u.x;u.vgz=u.z;return}     // the doors open first
  if(u.toT<3){const r=RWY[u.from],g=r?((u.x-r.a.x)*(r.b.x-r.a.x)+(u.z-r.a.z)*(r.b.z-r.a.z))/r.len:99,off=g>(r?r.len:0)*.6;u.toT=Math.min(2.99,u.toT+dt*.7);u.spd=g<13&&r?Math.min(9,(u.spd||0)+dt*8):Math.min(C.sp,(u.spd||0)+dt*13);u.nose=g>(r?r.len:0)*.42?-.1:0;     // out of the hangar, then full power down the runway, and up
    if(off){u.vy=Math.min(9.5,(u.vy||0)+dt*9);u.alt=Math.max(gy+1.3,u.alt+u.vy*dt);u.hr=lerp(u.hr||0,-jx*C.turn*.4,Math.min(1,dt*3));u.hd2+=u.hr*dt}else{u.vy=0;u.alt=gy+1.3;if(g>13&&Math.random()<dt*14)puff(u.x-Math.sin(u.hd2)*4,gy+.5,u.z-Math.cos(u.hd2)*4,1.3,1.5,.6,.5,1)}
    if(off&&u.alt>gy+9){u.toT=3;u.nose=0;fxAt(D,u.x,u.z,'roket')}}
  else{u.hr=lerp(u.hr||0,-jx*C.turn,Math.min(1,dt*4.5));u.hd2+=u.hr*dt;u.vy=lerp(u.vy||0,-jy*18,Math.min(1,dt*3.6));u.alt+=u.vy*dt;u.spd=lerp(u.spd||C.sp,C.sp*(jy>.3?1.18:jy<-.3?.93:1),Math.min(1,dt))}     // it answers the stick with a little weight, like a heavy aeroplane
  // the edge of the map turns the plane back in by itself
  const ex=Math.abs(u.x)>WBA-10||Math.abs(u.z)>WBA-10;if(ex){const w=Math.atan2(-u.x,-u.z);u.hd2=turnTo(u.hd2,w,1.4*dt);if(me&&now()-(u.edgeT||0)>4000){u.edgeT=now();tip(TL('Haritanın sınırı: uçak geri dönüyor','The edge of the map: the plane turns back'))}}
  if(u.toT>=3)u.alt=clamp(u.alt,gy-2,90);
  if(u.salvo>0){u.salT=(u.salT||0)-dt;if(u.salT<=0){u.salT=.13;u.salvo--;planeBomb(u,u.salvo===0)}}     // a stick of bombs, one after another, as on a bombing run
  if(u.toT>=3){const s=Math.sin(u.hd2),c=Math.cos(u.hd2);let f=-9;for(const a of[0,14,30])f=Math.max(f,outTop(u.x+s*a,u.z+c*a,8.5)+2.6-(a>20?4:0));if(f>0&&u.alt<f){u.vy=Math.max(u.vy||0,Math.min(22,(f-u.alt)*3));u.alt=Math.max(u.alt+Math.min(f-u.alt,dt*6),outTop(u.x,u.z,6)+1)}}     // over the far woods it is lifted clear of the treetops
  if(u.alt>=90)u.vy=Math.min(u.vy||0,0);u.x+=Math.sin(u.hd2)*u.spd*dt;u.z+=Math.cos(u.hd2)*u.spd*dt;u.x=clamp(u.x,-WBA,WBA);u.z=clamp(u.z,-WBA,WBA);
  if(u.toT>=3&&planeHit(u)){planeCrash(D,u);return}u.hd=u.hd2;u.bank=lerp(u.bank||0,u.toT<3?0:(u.hr||0)/C.turn*.72,Math.min(1,dt*5));
  u.path=polyPath([{x:u.x,z:u.z},{x:u.x+.01,z:u.z}]);u.s=0;u.end=0}
// a driven drone: the stick turns it and climbs or dives it; it flies on all the time and blows up on whatever it meets, or when the button is pressed
// can a gun at one point see a target at another? a castle (its walls, corner towers and keep) stands in the way; nothing shoots through it
const tgtY=u=>u.type==='balon'?(u.balt??20)+4:u.type==='drone'?(u.alt??DRONE_ALT):u.type==='ucak'?(u.alt||PALT):u.type==='fuze'?fuzeY(u):heightAt(u.x,u.z)+1.2;
// only the keep, the tall block in the middle of a castle, hides what is behind it. A gun on a wall or a corner tower always fires over its own battlements
function losOK(x0,y0,z0,x1,y1,z1){const dx=x1-x0,dz=z1-z0;
  for(const E of P){if(!E.on)continue;const cc=castlePos(E.seat),L2=dx*dx+dz*dz||1,q=clamp(((cc.x-x0)*dx+(cc.z-z0)*dz)/L2,0,1);if(Math.hypot(x0+dx*q-cc.x,z0+dz*q-cc.z)>K_IN*1.5)continue;
    const an=CANG[E.seat],ca=Math.cos(an),sa=Math.sin(an),top=heightAt(cc.x,cc.z)+(E.dead?3:KH+.2),n=Math.max(4,Math.ceil(Math.sqrt(L2)/.8));
    for(let i=1;i<n;i++){const k=i/n;if(y0+(y1-y0)*k>top)continue;const X=x0+dx*k-cc.x,Z=z0+dz*k-cc.z;if(Math.abs(X*ca+Z*sa)<K_IN-.1&&Math.abs(-X*sa+Z*ca)<K_IN-.1)return false}}
  return true}
// is a point inside the stonework of a castle? walls, gate towers, corner towers, the keep and the hut on its roof: nothing that flies goes through any of it
// the country beyond the sea is wooded too: how high its treetops and roofs reach round a spot. Whatever flies out there is carried over them
const OTREE=new Map(),OT_K=(x,z)=>Math.floor(x/8)*4099+Math.floor(z/8);
function outTop(x,z,r){if(Math.max(Math.abs(x),Math.abs(z))<190||outerD(x,z)<-r-4)return-9;let h=outerY(x,z)+(outerD(x,z)>0?7:0);const n=Math.ceil((r+4)/8);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const L0=OTREE.get(OT_K(x+i*8,z+j*8));if(L0)for(let k=0;k<L0.length;k+=4)if(L0[k+3]>h&&Math.hypot(L0[k]-x,L0[k+1]-z)<r+L0[k+2])h=L0[k+3]}return h}
function castleSolid(x,y,z,b=.45){for(const E of P){if(!E.on)continue;const cc=castlePos(E.seat),dx=x-cc.x,dz=z-cc.z;if(Math.abs(dx)>13||Math.abs(dz)>13)continue;const an=CANG[E.seat],lx=dx*Math.cos(an)+dz*Math.sin(an),lz=-dx*Math.sin(an)+dz*Math.cos(an),h=y-heightAt(cc.x,cc.z),ax=Math.abs(lx),az=Math.abs(lz),m=Math.max(ax,az),o=Math.min(ax,az),C=csOf(E),low=E.dead;
    if(low){if(m<CH+1.5&&h<2.5)return true;continue}
    if(m<K_IN+.35+b&&h<KH+1.2+b&&C[8]<.98)return true;
    if(Math.abs(lx+K_IN-1.5)<1.4+b&&Math.abs(lz+K_IN-1.4)<1.3+b&&h<KH+3.6+b)return true;
    if(Math.hypot(ax-CH,az-CH)<2+b&&h<9+b)return true;
    if(m>CH-.95-b&&m<CH+.95+b&&(h<5.3+b||Math.abs(o-2.5)<1.15+b&&h<7.4+b))return true}
  return false}
function treeSolid(p,x,y,z,b=.5){const d=Math.hypot(p.x-x,p.z-z),sx=p.s*(p.ax||1),sy=p.s*(p.ay||1),h=y-p.y;if(p.k==='dead')return d<.5*sx+b&&h<7*sy||d<1.3*sx+b&&h>3.6*sy&&h<7*sy;
  if(d<.5*sx+b&&h<7*sy)return true;if(p.k==='broad')return Math.hypot(d/(3.7*sx+b),(h-8.6*sy)/(3.1*sy+b))<1;     // the crown is as solid as it looks
  const t=(h-4.1*sy)/(11*sy);return t>-.04&&t<1&&d<3.4*sx*(1-t*.9)+b}
function droneCrash(D,u){const y=u.alt,gnd=surfaceY(u.x,u.z);if(y<gnd+.35)return true;
  for(const E of P){if(!E.on)continue;for(const t of E.towers){if(Math.abs(t.x-u.x)>3||Math.abs(t.z-u.z)>3)continue;if(Math.hypot(t.x-u.x,t.z-u.z)<(t.type==='duvar'?1.6:2.3)&&y<heightAt(t.x,t.z)+(t.type==='duvar'?2.6:(t.top||5)+1))return true}}
  // nothing is passed through: a tree's trunk and its crown, felled trunks, castles, buildings and poles all stop a drone
  for(const p of PROPS){if(!p.alive||Math.abs(p.x-u.x)>6||Math.abs(p.z-u.z)>6)continue;if(p.k.startsWith('rock')){if(Math.hypot(p.x-u.x,p.z-u.z)<p.s*1.1+.4&&y<p.y+p.s*1.3+.4)return true;continue}if(treeSolid(p,u.x,y,u.z))return true}
  if(castleSolid(u.x,y,u.z))return true;
  for(const g of LOGS){const dx=u.x-g.x,dz=u.z-g.z,a=clamp(dx*g.ux+dz*g.uz,0,g.len);if(Math.hypot(dx-g.ux*a,dz-g.uz*a)<g.r+1.4&&y<heightAt(u.x,u.z)+g.r*2+(g.f?1.6:.4))return true}
  for(const o of obstacles()){if(o.sea)continue;if(o.cs!=null||o.ct||o.tree)continue;     // the walls and the keep are solid; the open yard between them is not
    if(o.rect){if(rectIn(o,u.x,u.z,.4)&&y<heightAt(o.x,o.z)+o.h)return true;continue}
    if(o.p||Math.abs(o.x-u.x)>6||Math.abs(o.z-u.z)>6)continue;const d=Math.hypot(o.x-u.x,o.z-u.z);if(o.pole){if(d<.6&&y<heightAt(o.x,o.z)+5.4)return true;continue}if(o.h&&d<o.r+.3&&y<heightAt(o.x,o.z)+o.h+.3)return true}
  for(const E of P){if(!E.on)continue;const lo=local(E);for(const o of lo?E.units:E.remote.values()){if(o===u||(lo?o.done||o.hp<=0:o.fl&2)||allied(o.from,u.from))continue;const ox=lo?o.x:o.x,oz=lo?o.z:o.z;if(Math.abs(ox-u.x)>6||Math.abs(oz-u.z)>6)continue;
    if(naval(o.type)){if(o.type!=='denizalti'&&Math.hypot(ox-u.x,oz-u.z)<4.6&&y<5)return true;continue}if(o.type==='balon'){const by=(lo?(o.balt??20):(o.y??20))+4.2;if(Math.hypot(ox-u.x,oz-u.z,(by-y)*.8)<3.9||Math.hypot(ox-u.x,oz-u.z)<1.6&&y<by-3.5&&y>by-9.5)return true;continue}if(o.type==='drone'){const oy=lo?(o.alt??DRONE_ALT):(o.y??DRONE_ALT);if(Math.hypot(ox-u.x,oz-u.z,oy-y)<1.6)return true;continue}if(flies(UNITS[o.type]))continue;if(Math.hypot(ox-u.x,oz-u.z)<(o.type==='koc'?3:1.6)&&y<Math.max(heightAt(ox,oz),0)+(o.type==='koc'?3.4:2.6))return true}}
  return false}
function droneDrive(D,u,dt){const C=DRIVE.drone,me=DRV&&DRV.u===u;let jx=me?DRV.jx:0,jy=me?DRV.jy:0;
  if(me){if(keys.has('a')||keys.has('arrowleft'))jx=-1;else if(keys.has('d')||keys.has('arrowright'))jx=1;if(keys.has('w')||keys.has('arrowup'))jy=-1;else if(keys.has('s')||keys.has('arrowdown'))jy=1;DRV.cd=Math.max(0,DRV.cd-dt);if(keys.has(' ')&&DRV.cd<=0)driveFire();driveThreat(D,u,dt)}
  const gy=Math.max(heightAt(u.x,u.z),0);if(u.alt==null)u.alt=gy+2;u.foe=null;u.lock=null;u.tgt=null;u.ftgt=null;u.siege=false;u.moving=true;u.atk=false;
  let up=me?(DRV.up||0):0;if(me){if(keys.has('r')||keys.has('pageup')||keys.has('e'))up=1;else if(keys.has('f')||keys.has('pagedown')||keys.has('q'))up=-1}
  if(Math.abs(jx)<.15)jx=0;if(Math.abs(jy)<.15)jy=0;     // a dead zone, so a thumb resting on the stick does not set it drifting
  u.yr=lerp(u.yr||0,-jx*C.turn*(.55+.45*Math.min(1,Math.abs(jx)*1.3)),Math.min(1,dt*6));u.hd2+=u.yr*dt;u.alt=Math.min(u.alt+up*8*dt,gy+38);const want=jy<-.15?C.sp*Math.min(1,-jy*1.15):jy>.15?-C.sp*.4*Math.min(1,jy*1.15):0;u.spd=lerp(u.spd||0,want,Math.min(1,dt*(want?1.8:3)));u.dv=up<0&&u.spd>8;u.pitchD=lerp(u.pitchD||0,clamp(u.spd/C.sp,-.5,1)*.32,Math.min(1,dt*4));
  {const f=outTop(u.x+Math.sin(u.hd2)*8,u.z+Math.cos(u.hd2)*8,3)+1.6;if(u.alt<f)u.alt=Math.min(f,u.alt+dt*16);const g=outTop(u.x,u.z,1)+.8;if(u.alt<g)u.alt=g}
  const ex=Math.abs(u.x)>WBA-6||Math.abs(u.z)>WBA-6;if(ex){const w=Math.atan2(-u.x,-u.z);u.hd2=turnTo(u.hd2,w,2*dt)}
  u.x+=Math.sin(u.hd2)*u.spd*dt;u.z+=Math.cos(u.hd2)*u.spd*dt;u.x=clamp(u.x,-WBA,WBA);u.z=clamp(u.z,-WBA,WBA);u.hd=u.hd2;u.bank=lerp(u.bank||0,-jx*.35,Math.min(1,dt*4));u.deckY=u.alt;
  u.path=polyPath([{x:u.x,z:u.z},{x:u.x+.01,z:u.z}]);u.s=0;u.end=0;
  if(droneCrash(D,u))droneHit(D,u,u.x,u.z,Math.max(u.alt,surfaceY(u.x,u.z)),true)}
function driveTick(D,u,dt){
  if(u.type==='ucak'){planeDrive(D,u,dt);return}
  if(u.type==='drone'){droneDrive(D,u,dt);return}
  const C=DRIVE[u.type];u.foe=null;u.lock=null;u.tgt=null;u.foeS=null;u.march=false;u.siege=false;u.atk=(MELEE(u.type)||u.type==='atli')&&now()-(u.atkT||0)<C.cd*1000+300;u.hold=true;
  if(DRV&&DRV.u===u){DRV.cd=Math.max(0,DRV.cd-dt);if(keys.has(' ')&&DRV.cd<=0)driveFire();driveThreat(D,u,dt)}
  const m=DRV&&DRV.u===u?driveInput():{x:0,z:0};if(u.type==='balon'&&!(u.ammo>0)&&!u.reload&&RALLY[u.from]){const R=RALLY[u.from],dd=Math.hypot(R.x-u.x,R.z-u.z)||1;m.x=(R.x-u.x)/dd;m.z=(R.z-u.z)/dd}const k=Math.min(1,Math.hypot(m.x,m.z));
  if(k<.08){u.moving=false;u.spd=lerp(u.spd||0,0,Math.min(1,dt*5));}
  else{let want=Math.atan2(m.x,m.z),d=want-u.hd2;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
    let back=false;if(u.type==='koc'&&Math.abs(d)>2.3){back=true;want+=Math.PI;d=want-u.hd2;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI}     // a tank backs up instead of swinging round
    u.hd2=turnTo(u.hd2,want,C.turn*dt*(u.type==='gemi'?1:1+Math.min(1,Math.abs(d))));
    const go=Math.max(0,Math.cos(d))**(u.type==='koc'?3:1.5)*(u.type==='koc'?drag(u,dt):1);u.spd=lerp(u.spd||0,C.sp*k*go*(back?-.6:1),Math.min(1,dt*(u.type==='gemi'?1.4:3)))}
  if(u.jumpT>0)u.jumpT-=dt;
  if(u.type==='balon'&&!(u.ammo>0)&&!u.reload){const R=RALLY[u.from];if(R){const dx=R.x-u.x,dz=R.z-u.z,dd=Math.hypot(dx,dz);if(dd<7){u.reload=1;u.rlT=0}else{if(!u.autoTip&&DRV&&DRV.u===u){u.autoTip=1;tip(TL('Bombalar bitti: balon kendiliğinden birlik alanına dönüp dolduruyor','Out of bombs: the balloon flies itself back to the muster field to load up'))}}}}     // out of bombs: it flies itself home
  if(u.type==='balon'){u.autoTip=u.ammo>0?0:u.autoTip;
    if(balloonReload(u,dt))return;
    if(DRV&&DRV.u===u){let up=DRV.up||0;if(keys.has('r')||keys.has('pageup')||keys.has('e'))up=1;else if(keys.has('f')||keys.has('pagedown')||keys.has('q'))up=-1;     // climb or sink the balloon: lower bombs land truer, higher it is safer from guns
      if(up){const lo=Math.max(surfaceY(u.x,u.z)+10,balNat(u.x,u.z)>20.1?balNat(u.x,u.z):0);u.balt=clamp((u.balt??20)+up*4*dt,lo,42);u.deckY=u.balt}}}
  if(false&&u.type==='atli'&&!(u.jumpT>0)&&(u.spd||0)>6){const fx=Math.sin(u.hd2),fz=Math.cos(u.hd2);for(const o of obstacles()){if(o.h==null||o.h>2.7||o.cs!=null||o.sea)continue;const dx=o.x-u.x,dz=o.z-u.z,a=dx*fx+dz*fz,b=Math.abs(dx*fz-dz*fx);if(a>0&&a<o.r+3.2&&b<o.r+1){u.jumpT=.75;u.jv=8.5;fxAt(ME,u.x,u.z,'atli');break}}}
  if(u.type==='atli'){const wet=heightAt(u.x,u.z)<.2,k=Math.min(1,dt*(wet?1.3:4.5));u.dvx=lerp(u.dvx??0,Math.sin(u.hd2)*(u.spd||0),k);u.dvz=lerp(u.dvz??0,Math.cos(u.hd2)*(u.spd||0),k)}     // on water it slides through its turns, on land it grips
  if(Math.abs(u.spd||0)>.05||u.type==='atli'&&Math.hypot(u.dvx||0,u.dvz||0)>.3){const sx=u.type==='atli'?u.dvx*dt:Math.sin(u.hd2)*u.spd*dt,sz=u.type==='atli'?u.dvz*dt:Math.cos(u.hd2)*u.spd*dt,ok=(x,z)=>driveOk(u,x,z),
      go=(x,z)=>{const q=pushOut(u,x,z,dt);if(u.type==='koc'&&barrelHit(u,q.x,q.z,(u.dir??u.hd2)+(u.ta||0))&&!barrelHit(u,u.x,u.z,(u.dir??u.hd2)+(u.ta||0)))return false;if(ok(q.x,q.z)){const moved=Math.hypot(q.x-u.x,q.z-u.z);u.x=q.x;u.z=q.z;return moved>Math.hypot(sx,sz)*.15}return false};
    if(!go(u.x+sx,u.z+sz)){if(!(go(u.x+sx,u.z)||go(u.x,u.z+sz))){u.spd*=.3;if(u.dvx!=null){u.dvx*=.3;u.dvz*=.3}}else u.spd*=.85}     // slide along a shore, a wall or a tree rather than stick to it
    u.moving=Math.abs(u.spd)>.3;if(u.type==='koc'&&u.moving)driveRam(D,u,dt);if(u.type==='atli')midPoleKnock(u)}
  u.path=polyPath([{x:u.x,z:u.z},{x:u.x+.01,z:u.z}]);u.s=0;u.end=0;u.off=false}
// a driven tank knocks trees flat and runs men down: whoever it hits is hurt and thrown aside, a horse too
function driveRam(D,u,dt){const sp=Math.abs(u.spd||0),fx=Math.sin(u.hd2)*Math.sign(u.spd||1),fz=Math.cos(u.hd2)*Math.sign(u.spd||1);
  for(const p of PROPS){if(!p.alive||p.k.startsWith('rock')||Math.abs(p.x-u.x)>6||Math.abs(p.z-u.z)>6)continue;const dx=p.x-u.x,dz=p.z-u.z,al=clamp(dx*fx+dz*fz,-2.6,3.6),q=Math.hypot(dx-fx*al,dz-fz*al);if(q<1.9+.25*p.s+(p.k.startsWith('pine')&&4.1*p.s*(p.ay||1)<3.3?1.3*p.s*(p.ax||1):0)){breakProp(p,u.x-fx*1.5,u.z-fz*1.5);OBST=null;fxAt(ME,p.x,p.z,'vur')}}     // the bow plate meets the tree first: it goes over the moment the hull touches it, away from the tank
  if(sp<1.2)return;
  for(const E of P){if(!E.on||!local(E))continue;for(const o of E.units){if(o===u||o.done||o.hp<=0||o.fall!=null||o.ret||allied(o.from,u.from)||flies(UNITS[o.type])||naval(o.type))continue;
    const dx=o.x-u.x,dz=o.z-u.z,d=Math.hypot(dx,dz),ahead=dx*fx+dz*fz;if(d>3.6||ahead<-.5)continue;
    o.ramT=(o.ramT||0)-dt;if(o.ramT>0)continue;o.ramT=.45;o.hp-=sp*(o.type==='koc'?3:o.type==='atli'?6:7);{const h=E.seat===u.from;o.byHome=h;o.fk=!h};if(o.type==='koc'){u.spd*=.4;continue}o.kb=.35;o.kx=(dx/(d||1)+fx)*6;o.kz=(dz/(d||1)+fz)*6;sparks(o.x,o.z);fxAt(ME,o.x,o.z,'vur')}}}
// a unit you drive is still under fire: enemy towers shoot at it and enemy soldiers from other screens strike back
function driveThreat(D,u,dt){const Y=UNITS[u.type].yol,uy=u.type==='ucak'||u.type==='drone'?u.alt:u.type==='balon'?u.balt??20:unitY(UNITS[u.type],u.x,u.z)+1.2;
  for(const E of P){if(!E.on||E===D||E.dead||allied(E.seat,u.from))continue;
    for(const t of E.towers){const T=TOWERS[t.type];if(!T||T.duvar||(t.bt>0&&!t.up)||(t.mesh&&t.mesh.sy<1))continue;
      if(u.type==='gemi'?!T.gemi:Y==='ucak'?!T.ucak:Y==='hava'?!T.hava:!T.yer)continue;
      const r=u.type==='gemi'?shipR(t):T.menzil+(t.lvl-1)*3,d=Math.hypot(u.x-t.x,u.z-t.z);if(d>r)continue;if(!T.gudumlu&&t.type!=='top'&&!losOK(t.x,heightAt(t.x,t.z)+(t.top||5)+.6,t.z,u.x,uy,u.z))continue;
      t.dcd=(t.dcd||0)-dt;t.yaw=turnTo(t.yaw||0,Math.atan2(-(u.z-t.z),u.x-t.x),(HEAD[t.type]?HEAD[t.type].rate:6)*dt);t.rt={x:u.x,z:u.z};if(t.dcd>0)continue;t.dcd=1/T.hiz;t.kick=t.type==='ok'?.25:.4;t.fT=now();const dmg=T.dmg*(1+.6*(t.lvl-1)),gy=heightAt(t.x,t.z)+(t.top||5);
      if(t.type==='top'){const dur=.35+d/55;shell(null,t.x,gy,t.z,u.x,u.z,dur,.4+d*.07,'art',(x,z)=>{if(Math.hypot(u.x-x,u.z-z)<5)u.hp-=dmg;explode(x,z,1.1)},u.type==='gemi'?.6:null)}
      else if(TOWERS[t.type].gudumlu){homing(D,t.x,gy+.6,t.z,u,dmg);fxAt(ME,t.x,t.z,'roket')}     // a rocket you can watch come for you, smoke trail and all
      else{tracer(t.x,gy,t.z,u.x,uy,u.z,.08);u.hp-=dmg;fxAt(ME,t.x,t.z,t.type==='hava'?'flak':'okcu');fxAt(ME,u.x,u.z,t.type==='ok'?'okcu':'flak');if(t.type!=='ok')boom(u.x,uy,u.z,1.2,'#ffb060')}}
    {const A=CARCH[E.seat],H=achOf(E);if(A&&u.type!=='denizalti'&&Y!=='ucak')for(let k=0;k<4;k++){if(H[k]<=0)continue;const q=A[k];if(Math.hypot(u.x-q.x,u.z-q.z)>KEEP.menzil||!losOK(q.x,q.y+2.1,q.z,u.x,uy,u.z))continue;const key='dk'+k;E[key]=(E[key]||0)-dt;if(E[key]>0)continue;     // the marksmen on the castle walls fire at a unit you drive too
      E[key]=1/KEEP.hiz;u.hp-=KEEP.dmg;q.shT=now();q.want=Math.atan2(-(u.z-q.z),u.x-q.x);tracer(q.x,q.y+2.1,q.z,u.x,uy,u.z);fxAt(ME,q.x,q.z,'okcu');sparks(u.x,u.z)}}
    if(local(E))continue;     // soldiers on a screen run here already fight the driven unit themselves
    for(const o of E.remote.values()){if(o.fl&2||allied(o.from,u.from)||!fighter(o.type)||o.type==='isci'||naval(o.type)!==(u.type==='gemi'))continue;
      const reach=o.type==='koc'?TANK_R:o.type==='dalgic'?11:o.type==='atli'?12:(u.type==='koc'?4.2:2.8)+(o.type==='atli'?1.2:0),ox=o.x??o.tx,oz=o.z??o.tz;if(Y==='hava'||Math.hypot(ox-u.x,oz-u.z)>reach)continue;
      if(o.type!=='koc'&&o.type!=='dalgic'&&o.type!=='atli'&&o.dir!=null&&Math.abs(angD(o.dir,Math.atan2(u.x-ox,u.z-oz)))>1.1)continue;     // a man with his back turned cannot strike
      o.dcd=(o.dcd||0)-dt;if(o.dcd>0)continue;o.dcd=o.type==='koc'?TANK_CD:o.type==='atli'?.3:1.2;u.hp-=UNITS[o.type].dmg*(UV[o.type]||5)*.5;sparks(u.x,u.z);fxAt(ME,u.x,u.z,o.type==='koc'?'gemiVur':'vur')}}}
// where the crosshair points, within the gun's reach
// the crosshair stops at the first castle wall or tower it meets, so a shot hits the wall, not the ground behind it
const aimRC=new THREE.Raycaster(),aimND=new THREE.Vector2();
function aimBlock(){aimND.set(0,1-2*.44);aimRC.setFromCamera(aimND,camera);const o=aimRC.ray.origin,dv=aimRC.ray.direction,near=[];
  for(const D of P){if(!D.on)continue;const c=castlePos(D.seat);near.push({cs:D.seat,x:c.x,z:c.z,top:heightAt(c.x,c.z)+14});for(const t of D.towers)if(t.type!=='duvar'||1)near.push({x:t.x,z:t.z,r:t.type==='duvar'?1.8:2.5,top:heightAt(t.x,t.z)+(t.type==='duvar'?3:(t.top||6)+2)})}
  for(let t=3;t<420;t+=1.1){const x=o.x+dv.x*t,y=o.y+dv.y*t,z=o.z+dv.z*t;if(y<Math.max(heightAt(x,z),0))return null;
    for(const q of near){if(y>q.top)continue;if(q.cs!=null){const dx=x-q.x,dz=z-q.z;if(Math.abs(dx)>CH+3||Math.abs(dz)>CH+3)continue;const a=CANG[q.cs];if(Math.max(Math.abs(dx*Math.cos(a)+dz*Math.sin(a)),Math.abs(-dx*Math.sin(a)+dz*Math.cos(a)))<CH+1.2)return{x,z,y}}
      else if(Math.abs(x-q.x)<q.r&&Math.abs(z-q.z)<q.r&&Math.hypot(x-q.x,z-q.z)<q.r)return{x,z,y}}}
  return null}
function driveAim(){const u=DRV.u,C=DRIVE[DRV.type];if(!C.rng)return null;const p=worldAt(innerWidth/2,innerHeight*.44),hx=-Math.sin(DRV.yaw),hz=-Math.cos(DRV.yaw);
  let x,z,hy=null;if(p&&(p.x-u.x)*hx+(p.z-u.z)*hz>0){x=p.x;z=p.z}else{x=u.x+hx*C.rng;z=u.z+hz*C.rng}
  const bk=aimBlock();if(bk&&Math.hypot(bk.x-u.x,bk.z-u.z)<=Math.hypot(x-u.x,z-u.z)+.5&&Math.hypot(bk.x-u.x,bk.z-u.z)<=C.rng&&Math.hypot(bk.x-u.x,bk.z-u.z)>=C.min){x=bk.x;z=bk.z;hy=bk.y;return{x,z,y:hy}}
  let d=Math.hypot(x-u.x,z-u.z);if(d>C.rng){x=u.x+(x-u.x)/d*C.rng;z=u.z+(z-u.z)/d*C.rng;d=C.rng}if(d<C.min){const a=d>.5?Math.atan2(x-u.x,z-u.z):Math.atan2(hx,hz);x=u.x+Math.sin(a)*C.min;z=u.z+Math.cos(a)*C.min}
  return{x:clamp(x,-VIEW,VIEW),z:clamp(z,-VIEW,VIEW)}}
function driveFire(){if(!DRV||DRV.cd>0||DRV.ko)return;const u=DRV.u,t=DRV.type,C=DRIVE[t];if(!u||u.hp<=0)return;
  if(t==='drone'){droneHit(DRV.D,u,u.x,u.z,u.alt??surfaceY(u.x,u.z),true);return}
  if(t==='atli'){const T=DRV.T||driveAim();DRV.cd=C.cd;if(!T)return;u.face=Math.atan2(T.x-u.x,T.z-u.z);u.atkT=now();fxAt(DRV.D,u.x,u.z,'mg');
    for(let k=0;k<4;k++)setTimeout(()=>{if(!DRV||DRV.u!==u||u.hp<=0)return;const x=T.x+(Math.random()-.5)*1.8,z=T.z+(Math.random()-.5)*1.8,y=(T.y??surfaceY(x,z))+.4,f=u.face,gy=Math.max(unitY(UNITS.atli,u.x,u.z),.05)+2.3,mx0=u.x+Math.sin(f)*2.9,mz=u.z+Math.cos(f)*2.9;
      tracer(mx0,gy,mz,x,y,z,.06);flame(mx0,gy,mz,.8,.06);shotLand(ME.seat,'atli',x,z,true);say('atis',{by:ME.seat,u:u.id,k:'atli',a:[+x.toFixed(1),0,+z.toFixed(1),+x.toFixed(1),+z.toFixed(1),0],t:0,h:0})},k*85);return}
  if(t==='koc'||t==='gemi'){if(driveAimed(u,t))fireGun(u,t);else DRV.pend=DRV.pend||now();return}     // the gun swings onto the crosshair first, then fires
  DRV.cd=C.cd;
  if(MELEE(t)){const a=u.hd2,f=t==='atli'?2.6:1.6,x=u.x+Math.sin(a)*f,z=u.z+Math.cos(a)*f;u.face=a;u.atkT=now();u.cd=u.cdM=C.cd;sparks(x,z);fxAt(DRV.D,x,z,'vur');shotLand(ME.seat,t,x,z,true);say('atis',{by:ME.seat,u:u.id,k:t,a:[x|0,0,z|0,x|0,z|0,0],t:0,h:0});return}
  if(t==='ucak'){if(u.toT<3){DRV.cd=0;return}if(!(u.ammo>0)){DRV.cd=0;tip(TL('Bombalar bitti: kuşbakışına dön, uçak piste inip yeniden dolar','Out of bombs: go back to the map view, the plane lands and reloads'));return}
    if(u.salvo>0){DRV.cd=0;return}if(TUT)tutFlags.flyBomb=1;u.salvo=Math.min(u.ammo,8);u.salT=0;DRV.cd=u.salvo*.13+.5;
    {const n=u.salvo,h=Math.max(1,u.alt-1.2-Math.max(heightAt(u.x,u.z),0)),ft=Math.sqrt(2*h/9.8),sx=Math.sin(u.hd2)*u.spd*.13,sz=Math.cos(u.hd2)*u.spd*.13,x=u.x+Math.sin(u.hd2)*u.spd*ft*.95,z=u.z+Math.cos(u.hd2)*u.spd*ft*.95;     // one message for the whole stick
      say('atis',{by:ME.seat,u:u.id,k:'ucak',a:[+u.x.toFixed(1),+(u.alt-1.2).toFixed(1),+u.z.toFixed(1),+x.toFixed(1),+z.toFixed(1),+surfaceY(x,z).toFixed(1)],t:+ft.toFixed(2),h:0,sv:[n,+sx.toFixed(2),+sz.toFixed(2),130]})}
    return}
  if(t==='balon'&&u.reload)return;
  if(t==='balon'&&!(u.ammo>0)){DRV.cd=0;tip(TL('Bombalar bitti: balon birlik alanına dönüp dolduruyor','Out of bombs: the balloon is flying back to the muster field to load up'));return}
  if(t==='balon'){const x=u.x+Math.sin(u.hd2)*(u.spd||0)*.7,z=u.z+Math.cos(u.hd2)*(u.spd||0)*.7,y1=surfaceY(x,z);quake=Math.max(quake,.25);
    balloonBomb(DRV.D,u,x,z,y1,(X,Z)=>shotLand(ME.seat,t,X,Z,true));u.bT=0;const dur=Math.sqrt(Math.max(1,(u.balt??20)-5.3-y1)/9.8*2)*.9;say('atis',{by:ME.seat,u:u.id,k:t,a:[+u.x.toFixed(1),+((u.balt??20)-5.3).toFixed(1),+u.z.toFixed(1),+x.toFixed(1),+z.toFixed(1),+y1.toFixed(1)],t:+dur.toFixed(2),h:0});return}
}
// is the barrel on the crosshair yet? (a warship: either of its turrets)
function turAim(u,k){return k?u.dir+Math.PI+(u.ta2||0):u.dir+(u.ta||0)}
function driveAimed(u,t){if(u.face==null||u.dir==null)return true;if(t==='koc')return Math.abs(angD(turAim(u,0),u.face))<.09;return[0,1].some(k=>turOk(u,k)&&Math.abs(angD(turAim(u,k),u.face))<.14)}
function fireGun(u,t){const C=DRIVE[t];DRV.cd=C.cd;DRV.pend=0;if(TUT)tutFlags.drvShot=1;const T=DRV.T||driveAim();if(!T)return;
  if(t==='koc'){u.fireT=now();const gy=unitY(UNITS.koc,u.x,u.z),a=turAim(u,0),m=tankBlast(u.x,u.z,a,gy,false);fxAt(DRV.D,u.x,u.z,'gemiTop');lob(m.x,m.y,m.z,T.x,T.z,0,T.y);return}
  let n=0;fxAt(DRV.D,u.x,u.z,'gemiTop');
  for(let k=0;k<2;k++){if(!turOk(u,k)||Math.abs(angD(turAim(u,k),u.face))>.3)continue;for(const mz of shipBarrels(u,k)){const tx=T.x+(n?(Math.random()-.5)*4:0),tz=T.z+(n?(Math.random()-.5)*4:0);flame(mz.x,2.1,mz.z,1.8,.16);puff(mz.x,2.4,mz.z,1.5,2,.72,1,.4);lob(mz.x,2.1,mz.z,n?tx:T.x,n?tz:T.z,n*.12,n?undefined:T.y);n++}}
  if(!n){const mz=shipMuzzle(u,0);lob(mz.x,2.1,mz.z,T.x,T.z,0,T.y)}}
// one shell on its way, here and on every other screen
function lob(x0,y0,z0,x1,z1,late,yHit){const t=DRV.type,y1=yHit??surfaceY(x1,z1),d=Math.hypot(x1-x0,z1-z0),dur=.3+d/85+late,arc=1.5+d*.075;     // the further it goes, the higher it arcs and the longer it flies
  shell(DRV.D,x0,y0,z0,x1,z1,dur,arc,t==='koc'?'tankm':t==='gemi'?'gemim':'mermi',(X,Z)=>shotLand(ME.seat,t,X,Z,true),y1);
  say('atis',{by:ME.seat,u:DRV.u&&DRV.u.id,k:t,a:[+x0.toFixed(1),+y0.toFixed(1),+z0.toFixed(1),+x1.toFixed(1),+z1.toFixed(1),+y1.toFixed(1)],t:+dur.toFixed(2),h:+arc.toFixed(1)})}
// a shell (or a blow) lands: every screen hurts what it runs itself, so each unit and building is hit exactly once
let shotAir=null;
function shotLand(by,k,x,z,mine){const S=SHOT[k];if(!S||!isFinite(x)||!isFinite(z))return;
  if(k==='drone'){}else if(k==='atli'){sparks(x,z)}else if(!MELEE(k)){const wet=shoreOf(x,z)<WL,bb=k==='balon'||k==='ucak',big=k==='ucak'?2.1:k==='balon'?1.45:1.15;explode(x,z,big);if(!wet){boom(x,surfaceY(x,z)+1,z,k==='ucak'?4.2:k==='balon'?3:2,'#ff8a30');if(mine)crater(x,z,k==='ucak'?3.6:k==='balon'?2.8:2.2)}fxAt(ME,x,z,wet?(bb?'suBomba':'dalga'):bb?'bomba':'gemiVur');if(mine)try{hitWorld(x,z,S.r*.8)}catch(e){}}     // a hit on the plaza or a bridge can bring it down, as a missile can
  for(const D of P)if(D.on&&local(D))try{shotHurt(D,by,k,x,z)}catch(e){oops(e)}}
function shotHurt(D,by,k,x,z){const S=SHOT[k],ff=k==='balon'||k==='drone';     // a bomb or a drone hurts whoever is under it, your own side too
  for(const o of D.units){if(o.done||o.hp<=0||o.fall!=null||o.dove!=null||o.drive&&o.from===by||(k==='atli'||k==='piyade')&&allied(o.from,by)||!lowNow(o)||o.type==='denizalti'&&!ff&&k!=='ucak')continue;
    const R=S.r+(naval(o.type)?3.5:o.type==='koc'?1.4:0),d=Math.hypot(o.x-x,o.z-z);if(d>=R)continue;
    o.hp-=S.u*(1-d/R*.5)*(allied(o.from,by)?.6:1);o.hitBy=by;{const h=D.seat===by;o.byHome=h;o.fk=!h};if(k==='koc'&&!naval(o.type)&&o.type!=='koc'&&d>.3){o.kb=.3;o.kx=(o.x-x)/d*7;o.kz=(o.z-z)/d*7}}
  if(k==='drone'&&shotAir!=null)for(const o of D.units){if(o.done||o.hp<=0||o.fall!=null||(o.type!=='balon'&&o.type!=='drone')||o.drive&&o.from===by)continue;     // a drone that goes off in the air catches a balloon or another drone beside it
    const oy=o.type==='balon'?(o.balt??20)+4.2:(o.alt??DRONE_ALT),d=Math.hypot(o.x-x,o.z-z,(oy-shotAir)*.8);if(d<(o.type==='balon'?6:3.5)){o.hp-=o.type==='balon'?1e4:UNITS.drone.dmg*1.5;o.hitBy=by;{const h=D.seat===by;o.byHome=h;o.fk=!h}}}
  if(!S.t||D.dead)return;const own=D.seat===by||allied(D.seat,by);if(own&&!(ff||k==='koc'||k==='gemi'||k==='ucak'||k==='art'))return;     // a shell or bomb that lands on your own runway, shipyard or towers wrecks them as well: nothing is shell-proof just because it is yours
  noHW=true;try{blast(D,x,z,S.r+2.5,S.t*(own?.7:1),own?S.c*.4:S.c,own?null:by,0)}finally{noHW=false}}     // the plaza and bridges were already dealt with where the shell landed
// a shot from another screen is played out as late as that player's units are drawn here, so the flash leaves the barrel you see
function shotLater(m){if(!m)return;const R=P[num(m.by,-1)],o=R&&m.u!=null?R.remote.get(m.u):null,dl=R?rWait(R,netT(R,m.ts),o):0;
  setTimeout(()=>{try{if(o){o.fireT=now();if(o.type==='koc'&&m.ta!=null)o.ta=num(m.ta)}onShot(m)}catch(e){}},dl)}
// a shot fired on another screen: the same flight and burst here, and the hurt to whatever this screen runs
function onShot(m){if(!m||!Array.isArray(m.a)||m.a.length<6)return;const by=num(m.by,-1),k=m.k;if(!P[by]||by===ME.seat||!SHOT[k])return;
  const a=m.a.map(v=>num(v)),[x0,y0,z0]=a,x1=clamp(a[3],-VIEW,VIEW),z1=clamp(a[4],-VIEW,VIEW),y1=clamp(a[5],-5,60),dur=clamp(num(m.t,1),0,8),arc=clamp(num(m.h,0),0,20);
  if(MELEE(k)||dur<=0){sparks(x1,z1);fxAt(ME,x1,z1,'vur');if(k==='drone')shotAir=y1;try{shotLand(by,k,x1,z1,false)}finally{shotAir=null}return}
  if(k==='koc'){const q=sndAt(x0,z0);if(q)flame(x0,y0,z0,2.6,.1);fxAt(ME,x0,z0,'gemiTop')}
  if(k==='ucak'&&Array.isArray(m.sv)){const n=clamp(num(m.sv[0])|0,1,16),sx=clamp(num(m.sv[1]),-8,8),sz=clamp(num(m.sv[2]),-8,8),st=clamp(num(m.sv[3],130),40,400);     // a whole stick of bombs from one message
    for(let i=0;i<n;i++)setTimeout(()=>{const X=x1+sx*i,Z=z1+sz*i;shell(null,x0+sx*i,y0,z0+sz*i,X,Z,dur,0,'bomb',(A,B)=>shotLand(by,k,A,B,false),surfaceY(X,Z))},i*st);return}
  shell(null,x0,y0,z0,x1,z1,dur,arc,k==='balon'||k==='ucak'?'bomb':k==='koc'?'tankm':k==='gemi'?'gemim':'mermi',(X,Z)=>shotLand(by,k,X,Z,false),y1)}
// keeps the close-up alive: the unit may have died, sunk, or the match ended
function driveFrame(){if(!DRV)return;const u=DRV.u;
  if(u&&(DRV.type==='koc'||DRV.type==='gemi'||DRV.type==='atli')){const T=driveAim();if(T){DRV.T=T;u.face=Math.atan2(T.x-u.x,T.z-u.z)}if(DRV.pend&&DRV.cd<=0&&(driveAimed(u,DRV.type)||now()-DRV.pend>1500))fireGun(u,DRV.type)}
  if(!ME.dead&&!ended&&u&&(u.hp<=0||u.fall!=null||u.done&&DRV.ko)&&u.sink==null&&u.type!=='drone'){if(!DRV.ko){DRV.ko=now();drvUI.fire.classList.add('wait');tip(TL('Birliğin vuruldu!','Your unit is hit!'))}if(u.fall!=null&&!u.done)DRV.ko=now();if(now()-DRV.ko<2700)return}     // you see it go down and burn before the view goes back up
  if(ME.dead||ended||!u||u.done||u.hp<=0||u.fall!=null||u.sink!=null||!DRV.D.units.includes(u)){exitDrive(u&&u.type==='drone'&&u.done?TL('Drone patladı, kuşbakışına dönüldü','The drone has gone off: back to the map view'):u&&(u.hp<=0||u.fall!=null||u.sink!=null)?TL('Birliğin düştü, kuşbakışına dönüldü','Your unit fell: back to the map view'):null);return}
  const C=DRIVE[DRV.type],f=drvUI.fire,r=DRV.cd/C.cd;f.style.setProperty('--cd',(r*360).toFixed(0)+'deg');f.classList.toggle('wait',r>0||!!u.reload);
  if(DRV.type==='ucak'){const lb=u.toT<3?TL('Kalkıyor','Taking off'):u.ammo>0?`${TL('Bomba','Bomb')} ${u.ammo}/${PLANE_AMMO}`:TL('Bomba bitti','No bombs'),sm=f.querySelector('small');if(sm.textContent!==lb)sm.textContent=lb;f.classList.toggle('wait',r>0||u.toT<3||!(u.ammo>0))}
  if(DRV.type==='balon'){const lb=u.reload?TL('Yükleniyor','Loading'):u.ammo>0?`${TL('Bomba','Bomb')} ${u.ammo}/${BAL_AMMO}`:TL('Dolduruluyor','Going to load'),ic=u.ammo>0||u.reload?'💣':'🔄',sm=f.querySelector('small'),b=f.querySelector('b');if(sm.textContent!==lb)sm.textContent=lb;if(b.textContent!==ic)b.textContent=ic}}
// the chase camera sits behind and above the unit, looking past it to where the crosshair points
function driveCam(dt){const u=DRV.u,C=DRIVE[DRV.type],k=Math.min(1,dt*14);if((DRV.type==='ucak'||DRV.type==='drone')&&!drvLook)DRV.yaw=angLerp(DRV.yaw,u.hd2+Math.PI,Math.min(1,dt*(DRV.type==='drone'?7:2.2)));
  u.vgx=u.vgx==null?u.x:lerp(u.vgx,u.x,k);u.vgz=u.vgz==null?u.z:lerp(u.vgz,u.z,k);
  const ZM=DRVZ,gx=u.vgx,gz=u.vgz,gy=DRV.type==='ucak'||DRV.type==='drone'?(u.alt??10):DRV.type==='balon'?(u.balt??20):DRV.type==='gemi'?0:unitY(UNITS[DRV.type],gx,gz),p=(()=>{if(DRV.type!=='ucak'||!(u.toT<3))return DRV.pitch;const H=hangOf(u.from);if(!H)return DRV.pitch;const f=(gx-H.x)*H.ux+(gz-H.z)*H.uz;return lerp(Math.max(DRV.pitch,1.02),DRV.pitch,smooth(20,44,f))})(),d=C.cam*ZM,sy=Math.sin(DRV.yaw),cy=Math.cos(DRV.yaw);
  let dd=d;{const O=obstacles(),cp=Math.cos(p),spn=Math.sin(p);for(let k=2;k<=d;k+=.75){const x=gx+sy*cp*k,z=gz+cy*cp*k,y=gy+C.h+spn*k-.6;let hit=false;
      for(const o of O){if(o.cs!=null){if(y>heightAt(o.x,o.z)+15)continue;const a=CANG[o.cs],dx=x-o.x,dz=z-o.z;if(Math.max(Math.abs(dx*Math.cos(a)+dz*Math.sin(a)),Math.abs(-dx*Math.sin(a)+dz*Math.cos(a)))<CH+2.2){hit=true;break}continue}
        if(o.sea||!o.h||y>heightAt(o.x,o.z)+o.h)continue;const rr=(o.cr||o.r)+.6;if((x-o.x)**2+(z-o.z)**2<rr*rr){hit=true;break}}
      if(hit){dd=Math.max(3.5,k-1.2);break}}}
  DRV.cd2=DRV.cd2==null?dd:dd<DRV.cd2?lerp(DRV.cd2,dd,Math.min(1,dt*12)):lerp(DRV.cd2,dd,Math.min(1,dt*2));const dn=DRV.cd2;     // quick to pull in, slow to back out
  let cx=gx+sy*Math.cos(p)*dn,cz=gz+cy*Math.cos(p)*dn,ch=gy+C.h*(.55+.45*ZM)*(.45+.55*dn/d)+Math.sin(p)*dn;const gnd=Math.max(heightAt(cx,cz),0)+2;if(ch<gnd)ch=gnd;
  quake*=Math.max(0,1-dt*6);const q=quake?(Math.random()-.5)*quake*.5:0;
  camera.position.set(cx+q,ch,cz+q);{const f=DRV.type==='drone'?clamp((ZM-.6)/1.1,0,1):1;camera.lookAt(gx-sy*12*f,gy+C.h*.55*f+(DRV.type==='drone'?.35*(1-f):0),gz-cy*12*f)}     // a drone at the nearest zoom sits right in the middle of the screen
  view.x=view.tx=gx;view.z=view.tz=gz;view.d=view.td=80;view.yaw=view.tyaw=DRV.yaw;followSun()}
// the landing ring and the reach of the gun, drawn on the overlay
function driveOverlay(){if(!DRV)return;const u=DRV.u,T=driveAim();
  if(T){const y=(T.y??surfaceY(T.x,T.z))+.2,c=scrOf(T.x,y,T.z);if(c){const e=scrOf(T.x+2.5,y,T.z),r=e?clamp(Math.hypot(e[0]-c[0],e[1]-c[1]),6,60):14;oc.lineWidth=3;oc.strokeStyle=DRV.cd>0?'rgba(255,255,255,.45)':'rgba(255,214,90,.95)';oc.beginPath();oc.ellipse(c[0],c[1],r,r*.55,0,0,Math.PI*2);oc.stroke();
    oc.beginPath();oc.moveTo(c[0]-r*.4,c[1]);oc.lineTo(c[0]+r*.4,c[1]);oc.moveTo(c[0],c[1]-r*.25);oc.lineTo(c[0],c[1]+r*.25);oc.stroke()}}
  else if(DRV.type==='ucak'&&u.toT>=3){const h=Math.max(1,u.alt-1.2-Math.max(heightAt(u.x,u.z),0)),ft=Math.sqrt(2*h/9.8),x=u.vgx+Math.sin(u.hd2)*u.spd*ft*.95,z=u.vgz+Math.cos(u.hd2)*u.spd*ft*.95,c=scrOf(x,surfaceY(x,z)+.25,z),e=scrOf(x+SHOT.ucak.r,surfaceY(x,z)+.25,z);
    if(c){const r=e?clamp(Math.hypot(e[0]-c[0],e[1]-c[1]),10,90):22,ready=DRV.cd<=0&&u.ammo>0;oc.fillStyle=ready?'rgba(255,90,40,.2)':'rgba(255,255,255,.1)';oc.beginPath();oc.ellipse(c[0],c[1],r,r*.55,0,0,Math.PI*2);oc.fill();oc.lineWidth=2.5;oc.strokeStyle=ready?'rgba(255,214,90,1)':'rgba(255,255,255,.6)';oc.stroke();oc.beginPath();oc.moveTo(c[0]-r*.35,c[1]);oc.lineTo(c[0]+r*.35,c[1]);oc.moveTo(c[0],c[1]-r*.2);oc.lineTo(c[0],c[1]+r*.2);oc.stroke()}}
  else if(DRV.type==='balon'){const lead=(u.spd||0)*.7,x=u.vgx+Math.sin(u.hd2)*lead,z=u.vgz+Math.cos(u.hd2)*lead,gy=surfaceY(x,z)+.25,c=u.reload?null:scrOf(x,gy,z),e=scrOf(x+SHOT.balon.r,gy,z),top=scrOf(u.vgx,(u.balt??20)-4.5,u.vgz);
    if(c){const r=e?clamp(Math.hypot(e[0]-c[0],e[1]-c[1]),12,90):22,ready=DRV.cd<=0;
      if(top){oc.setLineDash([5,7]);oc.lineWidth=2;oc.strokeStyle='rgba(255,236,170,.75)';oc.beginPath();oc.moveTo(top[0],top[1]);oc.lineTo(c[0],c[1]);oc.stroke();oc.setLineDash([])}
      oc.fillStyle=ready?'rgba(255,90,40,.22)':'rgba(255,255,255,.12)';oc.beginPath();oc.ellipse(c[0],c[1],r,r*.55,0,0,Math.PI*2);oc.fill();
      oc.lineWidth=4;oc.strokeStyle='rgba(0,0,0,.55)';oc.stroke();oc.lineWidth=2.5;oc.strokeStyle=ready?'rgba(255,214,90,1)':'rgba(255,255,255,.6)';oc.stroke();
      oc.beginPath();oc.moveTo(c[0]-r*.35,c[1]);oc.lineTo(c[0]+r*.35,c[1]);oc.moveTo(c[0],c[1]-r*.2);oc.lineTo(c[0],c[1]+r*.2);oc.stroke()}}}
function mkDrive(){
  const st=document.createElement('style');st.textContent=`
#drvGo{position:fixed;right:calc(8px + env(safe-area-inset-right,0px));bottom:calc(200px + env(safe-area-inset-bottom,0px));z-index:7;padding:8px 10px;max-width:128px;line-height:1.15;border-radius:10px;background:#6b3fa0;border:2px solid #d7b8ff;color:#fff;font:700 13.5px Georgia,serif;box-shadow:0 3px 12px rgba(0,0,0,.45);pointer-events:auto}
#drvGo[hidden],body.drv #drvGo,body.aiming #drvGo{display:none!important}
body.drv #bar,body.drv #actBox,body.drv #cmdBar,body.drv #rivals,body.drv #tools,body.drv #rot,body.drv #sel,body.drv #csel,body.drv #rsel,body.drv #aimBar,body.drv #laneBar,body.drv #rallyP,body.drv #eye{display:none!important}
body.drv #tutP{bottom:auto!important;top:calc(104px + env(safe-area-inset-top,0px))!important;left:8px!important;transform:none!important;width:min(380px,62vw)!important;z-index:31}
#dRing.tglow{border-color:#ffd76a;box-shadow:0 0 18px #ffd76a}
body:not(.touch) #dRing{display:none}body.touch #dHint{display:none}
#drv{position:fixed;inset:0;z-index:30;touch-action:none;user-select:none;-webkit-user-select:none}
#drv[hidden]{display:none}
#dRing{position:absolute;left:calc(96px + env(safe-area-inset-left,0px));bottom:calc(96px + env(safe-area-inset-bottom,0px));width:124px;height:124px;border-radius:50%;border:2px dashed rgba(255,255,255,.45);background:rgba(0,0,0,.12);transform:translate(-50%,50%);pointer-events:none}
#dKnob{position:absolute;left:50%;top:50%;width:54px;height:54px;border-radius:50%;background:rgba(255,240,200,.6);transform:translate(-50%,-50%)}
#dFire{position:absolute;right:calc(26px + env(safe-area-inset-right,0px));bottom:calc(34px + env(safe-area-inset-bottom,0px));width:96px;height:96px;border-radius:50%;border:3px solid #ffd76a;color:#fff;font:700 13px Georgia,serif;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;--cd:0deg;background:conic-gradient(rgba(0,0,0,.55) var(--cd),rgba(170,50,30,.88) 0);box-shadow:0 3px 12px rgba(0,0,0,.45)}
#dFire b{font-size:30px;line-height:1}#dFire.wait{border-color:#888}
#dExit{position:absolute;left:calc(10px + env(safe-area-inset-left,0px));top:calc(58px + env(safe-area-inset-top,0px));padding:8px 14px;border-radius:8px;border:2px solid #d7b8ff;background:rgba(40,20,70,.9);color:#fff;font:700 14px Georgia,serif}
#dHint{position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);color:#fff;font:600 12px Georgia,serif;text-shadow:0 1px 3px #000;opacity:.85;pointer-events:none;white-space:nowrap}
#dZoom{position:absolute;right:calc(10px + env(safe-area-inset-right,0px));top:calc(58px + env(safe-area-inset-top,0px));display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:10px;background:rgba(20,16,30,.72);color:#fff;font:600 12px Georgia,serif}#dZoom input{width:110px;accent-color:#ffd76a}
#dAlt{position:absolute;right:calc(136px + env(safe-area-inset-right,0px));bottom:calc(30px + env(safe-area-inset-bottom,0px));display:none;flex-direction:column;gap:8px}body.dronedrv #dAlt{display:flex}#dAlt button{width:62px;height:50px;border-radius:12px;border:2px solid #9fd0ff;background:rgba(20,40,70,.82);color:#fff;font:700 20px Georgia,serif;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}#dAlt small{font-size:10px}
body.drv #tip{top:calc(104px + env(safe-area-inset-top,0px))!important;max-width:min(86vw,520px)!important}
@media (max-width:620px){#dFire{width:84px;height:84px}#dAlt{right:calc(116px + env(safe-area-inset-right,0px))}#dRing{left:calc(82px + env(safe-area-inset-left,0px));bottom:calc(82px + env(safe-area-inset-bottom,0px))}#dHint{display:none}}`;
  document.head.append(st);
  const go=document.createElement('button');go.id='drvGo';go.hidden=true;go.onclick=e=>{e.stopPropagation();enterDrive()};document.body.append(go);     // its own big button at the right, above Erase / Select / Army, where no tip or panel covers it
  const box=document.createElement('div');box.id='drv';box.hidden=true;
  box.innerHTML=`<div id="dRing"><div id="dKnob"></div></div><button id="dFire"><b></b><small></small></button><button id="dExit">${TL('✕ Kuşbakışına dön','✕ Back to map view')}</button><div id="dHint">${TL('WASD: sür · sürükle: bak · Boşluk: ateş · Esc: çık','WASD: drive · drag: look · Space: fire · Esc: leave')}</div><label id="dZoom"><span>${TL('Yakın','Near')}</span><input type="range" min="60" max="220" step="5"><span>${TL('Uzak','Far')}</span></label><div id="dAlt"><button data-u="1">▲<small>${TL('Yüksel','Up')}</small></button><button data-u="-1">▼<small>${TL('Alçal','Down')}</small></button></div>`;
  document.body.append(box);const ring=box.querySelector('#dRing'),knob=box.querySelector('#dKnob'),fire=box.querySelector('#dFire');
  drvUI={go,box,knob,fire};
  {const zr=box.querySelector('#dZoom input');zr.value=Math.round(DRVZ*100);for(const ev of['pointerdown','pointermove'])zr.addEventListener(ev,e=>e.stopPropagation());zr.addEventListener('input',()=>{DRVZ=clamp(+zr.value/100,.6,2.2);try{localStorage.setItem('dc_drvz',DRVZ)}catch(er){}})
   for(const b of box.querySelectorAll('#dAlt button')){const on=e=>{e.stopPropagation();e.preventDefault();if(DRV)DRV.up=+b.dataset.u},off=e=>{e.stopPropagation();if(DRV)DRV.up=0};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off)}}
  fire.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();try{SES.init()}catch(er){}driveFire()});
  {const x=box.querySelector('#dExit');x.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault()});x.addEventListener('click',e=>{e.stopPropagation();exitDrive()});x.addEventListener('pointerup',e=>{e.stopPropagation();if(DRV)exitDrive()})}
  // the stick is for touch screens: with a mouse and keyboard the close-up is driven with WASD and no stick is drawn
  {const tc=v=>document.body.classList.toggle('touch',v);tc(matchMedia('(pointer:coarse)').matches);addEventListener('pointerdown',e=>{if(e.pointerType==='touch')tc(true);else if(e.pointerType==='mouse')tc(false)},true)}
  const ringC=()=>{const r=ring.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}};
  const joyTo=(e)=>{if(!DRV||!drvJoy)return;let dx=e.clientX-drvJoy.x,dy=e.clientY-drvJoy.y;const M=50,l=Math.hypot(dx,dy);if(l>M){dx*=M/l;dy*=M/l}knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;DRV.jx=l>6?dx/M:0;DRV.jy=l>6?dy/M:0};
  box.addEventListener('pointerdown',e=>{if(!DRV||e.target&&e.target.closest&&e.target.closest('button'))return;e.preventDefault();try{box.setPointerCapture(e.pointerId)}catch(er){}
    const c=ringC();if(e.pointerType!=='mouse'&&!drvJoy&&(Math.hypot(e.clientX-c.x,e.clientY-c.y)<95||e.clientX<innerWidth*.4&&e.clientY>innerHeight*.35)){drvJoy={id:e.pointerId,x:c.x,y:c.y};joyTo(e);return}
    if(!drvLook)drvLook={id:e.pointerId,x:e.clientX,y:e.clientY}});
  box.addEventListener('pointermove',e=>{if(!DRV)return;if(drvJoy&&e.pointerId===drvJoy.id){joyTo(e);return}
    if(drvLook&&e.pointerId===drvLook.id){const dx=e.clientX-drvLook.x,dy=e.clientY-drvLook.y;drvLook.x=e.clientX;drvLook.y=e.clientY;const s=e.pointerType==='mouse'?.0055:.0075;DRV.yaw-=dx*s;DRV.pitch=clamp(DRV.pitch+dy*s*.7,.02,DRV.type==='balon'?1.1:.85)}});
  const end=e=>{if(drvJoy&&e.pointerId===drvJoy.id){drvJoy=null;if(DRV){DRV.jx=DRV.jy=0}knob.style.transform='translate(-50%,-50%)'}if(drvLook&&e.pointerId===drvLook.id)drvLook=null};
  box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);box.addEventListener('lostpointercapture',end);
  box.addEventListener('wheel',e=>{if(!DRV)return;e.preventDefault();DRV.pitch=clamp(DRV.pitch+Math.sign(e.deltaY)*.05,.02,DRV.type==='balon'?1.1:.85)},{passive:false});
  addEventListener('keydown',e=>{if(!DRV||e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'))return;const k=e.key.toLowerCase();if(k===' '){e.preventDefault();driveFire()}else if(k==='escape')exitDrive()});
  document.addEventListener('visibilitychange',()=>{drvJoy=drvLook=null;if(DRV){DRV.jx=DRV.jy=0}knob.style.transform='translate(-50%,-50%)'})}

// ---------- camera and input ----------
const home=castlePos(A.seat),view={x:home.x*.72,z:home.z*.72,d:150,tx:home.x*.72,tz:home.z*.72,td:150,yaw:0,tyaw:0};
// pan in screen directions, whichever way the map has been turned
const panBy=(sx,sz)=>{const c=Math.cos(view.yaw),n=Math.sin(view.yaw);view.tx=clamp(view.tx+sx*c+sz*n,-VIEW,VIEW);view.tz=clamp(view.tz-sx*n+sz*c,-VIEW,VIEW)};
function turnMap(dir){view.tyaw+=dir*Math.PI/4}
const DMIN=30,DMAX=560;
function followSun(){
  const ext=clamp(view.d*1.05,45,260),tex=2*ext/sun.shadow.mapSize.x,x=Math.round(view.x/tex)*tex,z=Math.round(view.z/tex)*tex;
  sun.target.position.set(x,0,z);sun.position.set(x+SUN_DIR.x*320,SUN_DIR.y*320,z+SUN_DIR.z*320);
  const c=sun.shadow.camera;if(Math.abs(c.right-ext)>.5){c.left=c.bottom=-ext;c.right=c.top=ext;c.near=40;c.far=720;c.updateProjectionMatrix()}
}
function applyCam(dt){
  if(DRV&&DRV.u){driveCam(dt);return}
  const k=Math.min(1,dt*9);view.x=lerp(view.x,view.tx,k);view.z=lerp(view.z,view.tz,k);view.d=lerp(view.d,view.td,k);view.yaw=lerp(view.yaw,view.tyaw,Math.min(1,dt*6));
  quake*=Math.max(0,1-dt*6);const qx=quake?(Math.random()-.5)*quake:0,qz=quake?(Math.random()-.5)*quake:0;
  camera.position.set(view.x+qx+Math.sin(view.yaw)*view.d*.58,view.d*.82,view.z+Math.cos(view.yaw)*view.d*.58+qz);camera.lookAt(view.x+qx,0,view.z+qz);followSun();
}
const OPR=Math.min(2,devicePixelRatio||1);
function size(){
  const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  if(ov.width!==Math.round(w*OPR)||ov.height!==Math.round(h*OPR)){ov.width=Math.round(w*OPR);ov.height=Math.round(h*OPR)}oc.setTransform(OPR,0,0,OPR,0,0);     // names and markers are always drawn sharp, whatever the 3D picture runs at
}
addEventListener('resize',size);
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),groundP=new THREE.Plane(new THREE.Vector3(0,1,0),-1),hit=new THREE.Vector3();
// where a tap lands on the ground: start on the flat, then follow the hills so a tap on a raised spot hits that spot
function worldAt(sx,sy){ndc.set(sx/innerWidth*2-1,1-sy/innerHeight*2);ray.setFromCamera(ndc,camera);const o=ray.ray.origin,d=ray.ray.direction;
  if(d.y>-1e-4)return ray.ray.intersectPlane(groundP,hit)?{x:hit.x,z:hit.z}:null;
  const g=t=>o.y+d.y*t-Math.max(0,heightAt(o.x+d.x*t,o.z+d.z*t));     // above the ground while > 0
  let a=Math.max(0,(40-o.y)/d.y),b=(-1-o.y)/d.y;const N=40,st=(b-a)/N;let t0=a,hitT=b;
  for(let k=1;k<=N;k++){const t=a+st*k;if(g(t)<=0){let lo=t-st,hi=t;for(let i=0;i<7;i++){const m=(lo+hi)/2;if(g(m)>0)lo=m;else hi=m}hitT=hi;break}}
  return{x:o.x+d.x*hitT,z:o.z+d.z*hitT}}
const ptr=new Map();let press=null,pinch=0,twist=null;
let lastDown={t:0,x:0,y:0},boxS=null,cmdDraft=null,tapT=0;
cv.addEventListener('pointerdown',e=>{if(e.isPrimary||e.pointerType==='mouse'){for(const k of [...ptr.keys()])if(k!==e.pointerId)ptr.delete(k)}     // a finger whose 'up' was lost must never leave the map stuck in pinch-zoom
  for(const[k,o]of ptr)if(now()-(o.t||0)>4000)ptr.delete(k);
  ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,t:now()});cv.setPointerCapture(e.pointerId);press=ptr.size===1?{x:e.clientX,y:e.clientY,moved:false}:null;pinch=0;twist=null;paintAt=null;
  {const t=now(),dbl=t-lastDown.t<330&&Math.hypot(e.clientX-lastDown.x,e.clientY-lastDown.y)<45;lastDown={t,x:e.clientX,y:e.clientY};
   if(ptr.size===1&&build==='sil'){press=null;boxS={x0:e.clientX,y0:e.clientY,x1:e.clientX,y1:e.clientY,del:true};return}     // Erase: draw a frame round what should come down
   if(ptr.size===1&&!build&&(aim==='sec'||(!aim&&dbl))){clearTimeout(tapT);press=null;cmdDraft=null;boxS={x0:e.clientX,y0:e.clientY,x1:e.clientX,y1:e.clientY};lastDown.t=0;return}
   if(ptr.size===1&&!build&&!aim&&SEL.length){const p=worldAt(e.clientX,e.clientY);cmdDraft=p?[clampV(p)]:null}
   if(ptr.size===2){boxS=null;cmdDraft=null;runDrag=null}
   if(ptr.size===1&&laneTo!=null&&RUN){const h=RUN_L/2,dx=Math.cos(RUN.a),dz=Math.sin(RUN.a),c=scrOf(RUN.x,heightAt(RUN.x,RUN.z)+.3,RUN.z),en=scrOf(RUN.x+dx*(h+10),heightAt(RUN.x+dx*(h+10),RUN.z+dz*(h+10))+.3,RUN.z+dz*(h+10)),mx=e.clientX,my=e.clientY;
     runDrag=en&&Math.hypot(en[0]-mx,en[1]-my)<34?'rot':c&&Math.hypot(c[0]-mx,c[1]-my)<38?'move':null;if(runDrag)press=null}}
  if(ptr.size===1&&build==='duvar'){press=null;paintTo(e.clientX,e.clientY)}else if(ptr.size===1&&aim==='rota'){press=null;draft=[];drawRoute(e.clientX,e.clientY)}else if(ptr.size===2){paintAt=null;draft=null}});
cv.addEventListener('pointermove',e=>{
  const o=ptr.get(e.pointerId);
  if(!o){if(build||aim==='fuze')hover(e.clientX,e.clientY);return}
  const dx=e.clientX-o.x,dy=e.clientY-o.y;o.x=e.clientX;o.y=e.clientY;o.t=now();
  if(boxS&&ptr.size===1){boxS.x1=e.clientX;boxS.y1=e.clientY;return}
  if(runDrag&&ptr.size===1&&RUN){bozShow(e);const p=worldAt(e.clientX,e.clientY);if(p){if(runDrag==='move')runMove(p);else{const a=Math.atan2(p.z-RUN.z,p.x-RUN.x);if(Math.hypot(p.x-RUN.x,p.z-RUN.z)>4)RUN.a=a}}return}
  if(cmdDraft&&ptr.size===1&&press){if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)press.moved=true;if(press.moved){bozShow(e);const p=worldAt(e.clientX,e.clientY);if(p){const q=clampV(p),l=cmdDraft[cmdDraft.length-1];if(Math.hypot(q.x-l.x,q.z-l.z)>=4)cmdDraft.push(q)}}return}
  if(draft&&ptr.size===1){bozShow(e);drawRoute(e.clientX,e.clientY);return}
  if(paintAt&&ptr.size===1){paintTo(e.clientX,e.clientY);if(build!=='sil')hover(e.clientX,e.clientY);return}
  if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a.x-b.x,a.y-b.y),an=Math.atan2(b.y-a.y,b.x-a.x);if(pinch)view.td=clamp(view.td*pinch/d,DMIN,DMAX);pinch=d;

    const s=view.d/innerHeight*1.3*.5;panBy(-dx*s,-dy*s*1.25);return}
  if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>9)press.moved=true;
  if(press&&press.moved){const s=view.d/innerHeight*1.3;panBy(-dx*s,-dy*s*1.25)}
  if(build||aim==='fuze')hover(e.clientX,e.clientY);
});
const up=e=>{ptr.delete(e.pointerId);twist=null;pinch=0;const pr=press;press=null;paintAt=null;const rd=runDrag;runDrag=null;
  // a line dragged onto the Cancel box at the top is thrown away
  const boz=bozOn(e);bozHide();if(boz){cmdDraft=null;if(draft)endRoute(false);if(rd&&laneTo!=null)laneAsk(null);tip(TL('Çizgi bozuldu','Line cancelled'));return}
  try{
  if(boxS){const b=boxS;boxS=null;if(e.type==='pointerup')endBox(b);return}
  if(cmdDraft){const d=cmdDraft;cmdDraft=null;if(pr&&pr.moved&&e.type==='pointerup'&&d.length>1){order(d,[e.clientX,e.clientY]);return}}
  if(draft)endRoute(e.type==='pointerup');if(pr&&!pr.moved&&e.type==='pointerup')tap(e.clientX,e.clientY);
  }catch(err){oops(err)}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('lostpointercapture',e=>{if(ptr.has(e.pointerId))up(Object.assign({},{pointerId:e.pointerId,type:'pointercancel',clientX:e.clientX,clientY:e.clientY}))});
// every finger lifted (or the app sent to the background): nothing stays held
addEventListener('touchend',e=>{if(!e.touches||!e.touches.length){if(ptr.size)ptr.clear();pinch=0;twist=null}},{passive:true});addEventListener('touchcancel',()=>{ptr.clear();pinch=0;twist=null;press=null},{passive:true});document.addEventListener('visibilitychange',()=>{ptr.clear();pinch=0;press=null});
cv.addEventListener('wheel',e=>{e.preventDefault();view.td=clamp(view.td*(e.deltaY>0?1.12:.89),DMIN,DMAX)},{passive:false});
const keys=new Set();
addEventListener('keydown',e=>{if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'))return;const k=e.key.toLowerCase();keys.add(k);if(k==='h')toggleHud();if(k==='escape'){setBuild(null);setAim(null);pick(null);SEL=[];syncCmd()}});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
const snap=v=>build==='duvar'?Math.round(v/WALL)*WALL:Math.round(v);
function paintTo(sx,sy){
  const p=worldAt(sx,sy);if(!p)return;const cx=Math.round(p.x/WALL),cz=Math.round(p.z/WALL);
  if(!paintAt)paintAt={x:cx,z:cz,first:true};
  // walk the grid cell by cell so a fast drag leaves no gaps
  let n=0;while((paintAt.first||paintAt.x!==cx||paintAt.z!==cz)&&n++<80){
    if(!paintAt.first){const dx=cx-paintAt.x,dz=cz-paintAt.z;if(Math.abs(dx)>=Math.abs(dz))paintAt.x+=Math.sign(dx);else paintAt.z+=Math.sign(dz)}
    paintAt.first=false;
    if(build==='sil')eraseAt(paintAt.x*WALL,paintAt.z*WALL);else addTower(ME,'duvar',paintAt.x*WALL,paintAt.z*WALL)}
}
function eraseAt(x,z){let best=null,bd=2.6;for(const t of ME.towers){if(t.type!=='duvar')continue;const d=Math.hypot(t.x-x,t.z-z);if(d<bd){bd=d;best=t}}if(best)sellTower(best)}
function sellTower(t){const back=Math.floor(t.paid/2);ME.money+=back;floats.push({x:t.x,z:t.z,t:0,txt:'+'+back});SES.para();removeTower(ME,t)}
function hover(sx,sy){
  const p=worldAt(sx,sy);if(p&&aim==='fuze'){ring.visible=true;ring.position.set(p.x,Math.max(heightAt(p.x,p.z),0)+.4,p.z);ring.scale.setScalar(9);ring.material.color.set(fuzeTo(p)!=null?'#ff5a3a':'#888');return}
  if(p&&build==='kopru'&&HB){const i=duelBridgeAt(p);if(i>=0&&DBR[i].down){const b=DBR[i];ring.visible=true;ring.position.set((b.a.x+b.b.x)/2,1.2,(b.a.z+b.b.z)/2);ring.scale.setScalar(DUEL?16:10);ring.material.color.set(ME.money>=DBR_FIX?'#8dff9a':'#ff7a6a');return}}
  if(p&&build==='kopru'){const b=bridgeSpot(p);ring.visible=true;ring.position.set(p.x,1.2,p.z);ring.scale.setScalar(6);ring.material.color.set(b&&ME.money>=BRIDGE_COST?'#8dff9a':'#ff7a6a');return}
  if(!p||!build||build==='sil')return;const x=snap(p.x),z=snap(p.z);
  ring.visible=true;ring.position.set(x,heightAt(x,z)+.4,z);ring.scale.setScalar(Math.max(2.5,TOWERS[build].menzil));ring.material.color.set(canBuild(ME,x,z,build)&&ME.money>=TOWERS[build].cost?'#8dff9a':'#ff7a6a');
}
// ---------- picking units and giving orders ----------
let SEL=[],selSeen=new Map(),cmdShow=null,infoU=null,infoT=0;
const clampV=p=>({x:Math.round(clamp(p.x,-VIEW,VIEW)),z:Math.round(clamp(p.z,-VIEW,VIEW))});
const SUB_LAND=26;
const URANGE={piyade:2.5,drone:3,atli:12,koc:4.6,dalgic:12,balon:3,gemi:105,denizalti:34,ucak:6.5,fuze:9,isci:1.5};
function myUnits(){const out=[];for(const D of P){if(!D.on)continue;
  if(local(D)){for(const u of D.units)if(u.from===ME.seat&&CMDABLE.has(u.type)&&!u.ret&&!u.done&&u.fall==null&&u.hp>0&&u.dove==null)out.push({id:u.id,x:u.x,z:u.z,type:u.type,D})}
  else for(const[id,o]of D.remote)if(o.from===ME.seat&&CMDABLE.has(o.type)&&!(o.fl&2))out.push({id,x:o.x,z:o.z,type:o.type,D})}return out}
function scrOf(x,y,z){vp.set(x,y,z).project(camera);return vp.z>1?null:[(vp.x+1)/2*innerWidth,(1-vp.y)/2*innerHeight]}
function unitAtScreen(sx,sy){let best=null,bd=22;
  for(const D of P){if(!D.on)continue;const list=local(D)?D.units.filter(u=>!u.done&&u.fall==null&&u.dove==null).map(u=>({id:u.id,x:u.x,z:u.z,type:u.type,from:u.from,pct:u.hp/UNITS[u.type].hp,sim:D.seat,dir:u.dir,y:u.type==='ucak'||u.type==='drone'?u.alt:u.type==='balon'?(u.fall!=null?u.y:(u.balt??20))+.5:null})):[...D.remote].filter(([,o])=>!(o.fl&2)).map(([id,o])=>({id,x:o.x,z:o.z,type:o.type,from:o.from,pct:o.pct,sim:D.seat,dir:o.dir,y:o.type==='ucak'||o.type==='drone'?o.y:o.type==='balon'&&o.y!=null?o.y+.5:null}));
    for(const c of list){if(c.type==='isci'&&c.from!==ME.seat)continue;if(c.type==='denizalti'&&!subSeen(c.x,c.z,num(c.from,D.seat)))continue;const q=scrOf(c.x,c.y!=null?c.y:unitY(UNITS[c.type],c.x,c.z)+1.5,c.z);if(!q)continue;let d=Math.hypot(q[0]-sx,q[1]-sy);if(c.type==='ucak'&&aim==='fuze')d*=.45;if(c.type==='balon')d*=.55;
      if(naval(c.type)){const L=c.type==='gemi'?8:5.5,a=c.dir||0,y=unitY(UNITS[c.type],c.x,c.z)+1.5,q1=scrOf(c.x+Math.sin(a)*L,y,c.z+Math.cos(a)*L),q2=scrOf(c.x-Math.sin(a)*L,y,c.z-Math.cos(a)*L);     // a warship is long: a tap anywhere on the hull counts
        if(q1&&q2){const vx=q2[0]-q1[0],vy=q2[1]-q1[1],l2=vx*vx+vy*vy||1,t=clamp(((sx-q1[0])*vx+(sy-q1[1])*vy)/l2,0,1);d=Math.min(d,Math.hypot(q1[0]+vx*t-sx,q1[1]+vy*t-sy)*.7)}}
      if(d<bd){bd=d;best=c}}}
  return best}
function unitInfo(c){
  const U=UNITS[c.type],r=URANGE[c.type]||3;infoU=c.id;infoT=5;ring2.visible=false;
  ring.visible=true;ring.position.set(c.x,Math.max(heightAt(c.x,c.z),0)+.4,c.z);ring.scale.setScalar(Math.max(2.5,r));ring.material.color.set(c.from===ME.seat?'#9df0b4':'#ff8a6a');
  const note=c.type==='gemi'?TL('kıyıdaki kuleleri uzaktan döver','shells coastal towers from afar'):c.type==='denizalti'?TL('kıyıya yakın dalar, balık adam çıkarır','dives near a shore and lands frogmen'):c.type==='dalgic'?TL('tüfekle uzaktan ateş eder','fires a rifle from range'):r<5?TL('yakın dövüş','melee'):'';
  tip(`${U.ad} · ${TL('Menzil','Range')} ${r}${note?' · '+note:''}${c.pct!=null?' · '+TL('Can','HP')+' %'+Math.round(clamp(c.pct,0,1)*100):''}`)}
function towerInfo(t){
  const T=TOWERS[t.type],r=T.menzil+(t.lvl-1)*3;infoU=null;infoT=t.owner===ME.seat?1e9:5;
  ring.visible=!T.duvar;ring.position.set(t.x,heightAt(t.x,t.z)+.4,t.z);ring.scale.setScalar(Math.max(2.5,r));ring.material.color.set(t.owner===ME.seat?'#fff':'#ff8a6a');
  ring2.visible=!!T.gemi;if(T.gemi){ring2.position.set(t.x,heightAt(t.x,t.z)+.45,t.z);ring2.scale.setScalar(shipR(t))}
  tip(T.duvar?`${T.ad} · ${TL('Dayanıklılık','Toughness')} ${maxHp(t)}`:`${T.ad} ${TL('Sv','Lv')}${t.lvl} · ${TL('Menzil','Range')} ${r} · ${TL('Hasar','Damage')} ${Math.round(T.dmg*(1+.6*(t.lvl-1)))}${T.gemi?' · '+TL('Gemilere','Ships')+' '+shipR(t)+TL(' (mavi halka)',' (blue ring)'):''}`)}
function syncCmd(){syncDrive();const n=SEL.length,pl=n===1&&ME.units.some(u=>u.id===SEL[0]&&u.type==='ucak');$('cmdBar').hidden=!n||pl||ME.dead||laneTo!=null||!$('rallyP').hidden;if(n)$('cmdTxt').textContent=innerWidth<620?(EN?`${n} picked · draw or tap`:`${n} seçili · çiz ya da dokun`):EN?`${n} selected · drag a path or tap a spot (enemy = attack, empty = wait)`:`${n} birlik seçili · yol çiz ya da bir yere dokun (düşman = saldır, boş yer = bekle)`}
function endBox(b){
  if(b.del){const x0=Math.min(b.x0,b.x1)-12,x1=Math.max(b.x0,b.x1)+12,y0=Math.min(b.y0,b.y1)-12,y1=Math.max(b.y0,b.y1)+12;let n=0;
    for(const t of ME.towers){if(t.del)continue;const q=scrOf(t.x,heightAt(t.x,t.z)+1.5,t.z);if(q&&q[0]>=x0&&q[0]<=x1&&q[1]>=y0&&q[1]<=y1){demolish(ME,t);n++}}
    tip(n?(EN?`${n} marked: workers are pulling ${n>1?'them':'it'} down`:`${n} yapı işaretlendi, işçiler söküyor`):TL('Silmek istediğin duvar ya da kuleyi çerçeve içine al','Draw a frame round the walls or towers to remove'));return}
  if(aim==='sec')setAim(null);
  const x0=Math.min(b.x0,b.x1),x1=Math.max(b.x0,b.x1),y0=Math.min(b.y0,b.y1),y1=Math.max(b.y0,b.y1);
  if(x1-x0<14&&y1-y0<14&&SEL.length){const p=worldAt(b.x1,b.y1);if(p)order([clampV(p)],[b.x1,b.y1]);return}   // a double tap with units picked is just an order
  if(x1-x0<14&&y1-y0<14){tip(TL('Seçmek için çift dokunup sürükleyerek kare çiz','Double-tap and drag to draw a box'));return}
  SEL=[];for(const c of myUnits()){const q=scrOf(c.x,unitY(UNITS[c.type],c.x,c.z)+1,c.z);if(q&&q[0]>=x0&&q[0]<=x1&&q[1]>=y0&&q[1]<=y1)SEL.push(c.id)}
  selSeen.clear();const t=now();for(const id of SEL)selSeen.set(id,t);syncCmd();
  tip(SEL.length?(EN?`${SEL.length} selected`:`${SEL.length} birlik seçildi`):TL('Karede senin birliğin yok','None of your units in the box'))}
// the finger lands near a tower or castle on screen: aim at that building, not at the ground behind it
function snapTarget(pts,scr){if(!pts||!scr)return pts;let best=null,bd=48;
  for(const D of P){if(D===ME||!D.on||D.dead||allied(D.seat,ME.seat))continue;
    for(const t of D.towers){if(t.type==='duvar')continue;const q=scrOf(t.x,heightAt(t.x,t.z)+3,t.z);if(!q)continue;const d=Math.hypot(q[0]-scr[0],q[1]-scr[1]);if(d<bd){bd=d;best=t}}
    const c=castlePos(D.seat),q=scrOf(c.x,heightAt(c.x,c.z)+10,c.z);if(q){const d=Math.hypot(q[0]-scr[0],q[1]-scr[1])*.55;if(d<bd){bd=d;best=c}}}
  if(best){pts=pts.slice();pts[pts.length-1]={x:Math.round(best.x),z:Math.round(best.z)}}return pts}
function order(pts,scr){
  if(!SEL.length)return;{const sel=myUnits().filter(c=>SEL.includes(c.id)),e=pts&&pts[pts.length-1];if(!(sel.length&&sel.every(c=>naval(c.type))&&e&&shoreOf(e.x,e.z)<-3))pts=snapTarget(pts,scr)}const want=new Set(SEL),g=new Map();     // a ship sent out to sea goes to that water, not to the castle beside it
  for(const c of myUnits())if(want.has(c.id)){if(!g.has(c.D))g.set(c.D,[]);g.get(c.D).push(c.id)}
  if(pts&&pts.length>18){const n=18,q=[];for(let i=0;i<n;i++)q.push(pts[Math.round(i*(pts.length-1)/(n-1))]);pts=q}
  for(const[D,ids]of g){if(local(D))applyCmd(D,ids,pts,ME.seat);else say('cmd',{to:D.seat,by:ME.seat,ids,p:pts?pts.map(p=>[p.x,p.z]):null})}
  if(pts){const e=pts[pts.length-1],R=P[seatAt(e.x,e.z)],subs=myUnits().filter(c=>want.has(c.id)),onlySub=subs.length&&subs.every(c=>c.type==='denizalti');let foe=!midIsle(e.x,e.z)&&R&&R.on&&!R.dead&&!allied(R.seat,ME.seat);
    const onlyShip=subs.length&&subs.every(c=>c.type==='gemi');
    if(onlySub){const cc=coastCross(ME.seat,pts);if(cc)foe=true;else if(foe){const l=shoreOf(e.x,e.z)>WL+2?e:landNear(e.x,e.z,shoreOf(e.x,e.z)>-9?46:SUB_LAND);foe=!!(l&&seatAt(l.x,l.z)===R.seat)}}
    if(onlyShip&&foe){const c=castlePos(R.seat);foe=Math.hypot(c.x-e.x,c.z-e.z)<40||(R.ysState&&Math.hypot(DOCK[R.seat].land.x-e.x,DOCK[R.seat].land.z-e.z)<30)||(local(R)?R.towers:[]).some(t=>Math.hypot(t.x-e.x,t.z-e.z)<26)||(!local(R)&&Math.hypot(c.x-e.x,c.z-e.z)<70)}
    const lu=subs.find(c=>UNITS[c.type].yol==='kara');let shown=pts;if(lu){try{const r=tidyRoute([{x:lu.x,z:lu.z},...(pts.length>1?pts.slice(1):pts)]);const e=pts[pts.length-1],re=r&&r[r.length-1];if(r&&r.length>=2)shown=Math.hypot(re.x-e.x,re.z-e.z)<8?r:[...r,{x:e.x,z:e.z}];else shown=[{x:lu.x,z:lu.z},e]}catch(e){}}     // the mark always sits where they were sent, never on the unit itself     // show the way they will really walk: over the middle of the bridge
    cmdShow={pts:shown,t:3,col:foe?'#ff7a5a':'#9df0b4'};tip(onlyShip&&!foe?TL('Gemi orada bekleyecek, menziline gireni vurur','The ship will wait there and shell whatever comes in range'):onlySub?(foe?TL('Denizaltı kıyıya yanaşıp balık adamları indirecek','The submarine will close the shore and land its frogmen'):TL('Denizaltı orada bekleyecek. Balık adam indirmesi için çizgiyi düşman kıyısında bitir.','The submarine will wait there. End the line at an enemy shore to land frogmen.')):foe?TL('Saldırı emri verildi','Attack order given'):TL('Gidip orada bekleyecekler','They will go and wait there'))}
  else tip(TL('Birlikler olduğu yerde bekliyor','Units are holding position'))}
// who can go for what: soldiers fight on foot (ships only from the shore), balloons bomb anything below them, warships shell anything afloat or on a shore
const canLock=(m,c)=>m==='drone'&&(c.type==='balon'||c.type==='drone')||!flies(UNITS[c.type])&&c.type!=='denizalti'&&(m==='balon'||m==='gemi'||m==='drone'||fighter(m));
function lockOrder(c){
  const want=new Set(SEL),g=new Map(),pts=[{x:Math.round(c.x),z:Math.round(c.z)}];
  for(const m of myUnits())if(want.has(m.id)&&canLock(m.type,c)){if(!g.has(m.D))g.set(m.D,[]);g.get(m.D).push(m.id)}
  if(!g.size){tip(flies(UNITS[c.type])?TL('Uçanları sadece kuleler ve füze vurur','Only towers and missiles can hit fliers'):TL('Seçili birliklerin buna saldıramaz','Your picked units cannot attack that'));return}
  const at=c.sim!=null?c.sim:null;
  for(const[D,ids]of g){if(local(D))applyCmd(D,ids,pts,ME.seat,false,c.id,at);else say('cmd',{to:D.seat,by:ME.seat,ids,p:pts.map(p=>[p.x,p.z]),k:c.id,ks:at})}
  cmdShow={pts,t:2.5,col:'#ff5a3a',lock:c.id};tip(TL('Saldır! Birliklerin o düşmana kilitlendi','Attack! Your units are locked on that enemy'))}
// pull the picked units back to the muster field, where they heal
function orderRally(){
  if(!SEL.length)return;const want=new Set(SEL),g=new Map();
  for(const c of myUnits())if(want.has(c.id)&&!naval(c.type)){if(!g.has(c.D))g.set(c.D,[]);g.get(c.D).push(c.id)}
  for(const[D,ids]of g){if(local(D))applyCmd(D,ids,null,ME.seat,true);else say('cmd',{to:D.seat,by:ME.seat,ids,p:null,r:1})}
  {const L0=LAUNCH[ME.seat],sg=new Map();if(L0)for(const c of myUnits())if(want.has(c.id)&&naval(c.type)){if(!sg.has(c.D))sg.set(c.D,[]);sg.get(c.D).push(c.id)}
    for(const[D,ids]of sg){const pts=[{x:Math.round(L0.park.x),z:Math.round(L0.park.z)}];if(local(D))applyCmd(D,ids,pts,ME.seat);else say('cmd',{to:D.seat,by:ME.seat,ids,p:pts.map(p=>[p.x,p.z])})}
    if(sg.size&&!g.size){cmdShow={pts:[L0.park],t:3,col:'#9df0b4'};tip(TL('Gemiler tersanenin önüne dönüyor','The ships are heading back to the front of the shipyard'));SEL=[];syncCmd();return}}
  cmdShow={pts:[RALLY[ME.seat]],t:3,col:'#9df0b4'};tip(TL('Birlik alanına dönüyorlar, orada yavaş yavaş iyileşecekler','Heading back to the muster field to heal'));SEL=[];syncCmd()}
// the army panel: how many of each kind to send from the muster field
const RSEL={drone:0,atli:0,koc:0,balon:0};
function mkRally(){const p=$('rallyP');p.textContent='';
  const top=document.createElement('div');top.id='rTop';p.append(top);
  for(const k in RSEL){const r=document.createElement('div');r.className='rrow';r.dataset.k=k;
    const n=document.createElement('span');n.className='rn';const m=document.createElement('button');m.textContent='−';const c=document.createElement('b');const pl=document.createElement('button');pl.textContent='+';const al=document.createElement('button');al.textContent=TL('Hepsi','All');
    m.onclick=()=>{RSEL[k]=Math.max(0,RSEL[k]-1);drawRally()};pl.onclick=()=>{RSEL[k]++;drawRally()};al.onclick=()=>{RSEL[k]=1e3;drawRally()};r.append(n,m,c,pl,al);p.append(r)}
  const f=document.createElement('div');f.className='rfoot';
  const go=document.createElement('button');go.className='go';go.textContent=TL('Seç ve gönder','Pick and send');go.onclick=()=>{const R=atRally(),ids=[];for(const k in RSEL)for(const u of R[k].slice(0,RSEL[k]))ids.push(u.id);
    if(!ids.length){tip(TL('Birlik alanında seçili asker yok','No troops picked on the muster field'));return}
    SEL=ids;selSeen.clear();const t=now();for(const id of ids)selSeen.set(id,t);openRally(false);syncCmd();tip(EN?`${ids.length} picked: draw a path or tap an enemy tower or castle`:`${ids.length} asker seçildi: yol çiz ya da düşman kulesine / kalesine dokun`)};
  const all=document.createElement('button');all.textContent=TL('Hepsini seç','Pick all');all.onclick=()=>{for(const k in RSEL)RSEL[k]=1e3;drawRally()};
  const x=document.createElement('button');x.textContent=TL('Kapat','Close');x.onclick=()=>openRally(false);
  f.append(all,go,x);p.append(f)}
function openRally(on){$('rallyP').hidden=!on;syncCmd();if(on){const R=atRally();for(const k in RSEL)RSEL[k]=R[k].length;drawRally();view.tx=RALLY[ME.seat].x;view.tz=RALLY[ME.seat].z;view.td=Math.min(view.td,120)}}
function drawRally(){const p=$('rallyP');if(p.hidden)return;const R=atRally();
  for(const r of p.querySelectorAll('.rrow')){const k=r.dataset.k,have=R[k].length;RSEL[k]=clamp(RSEL[k],0,have);r.querySelector('.rn').textContent=UNITS[k].ad;r.querySelector('b').textContent=`${RSEL[k]} / ${have}`;r.classList.toggle('none',!have)}
  const q=TQ.length?(EN?` · training ${TQ.length}`:` · eğitimde ${TQ.length}`):'';$('rTop').textContent=(EN?`Army ${popOf(ME.seat)}/${POP_CAP}`:`Ordu ${popOf(ME.seat)}/${POP_CAP}`)+q}
// the bomber's run: across the top, the middle or the bottom of the enemy island
let laneTo=null;
// four-player match: which enemy the bomber is for, picked from a small list with each side's colour
function pickFoe(fs,go){let el=$('pickFoe');if(el)el.remove();el=document.createElement('div');el.id='pickFoe';
  el.style.cssText='position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:60;background:rgba(18,24,30,.94);color:#fff;border-radius:14px;padding:14px 14px 10px;min-width:230px;box-shadow:0 8px 30px rgba(0,0,0,.45);font:600 15px system-ui,sans-serif;text-align:center';
  const h=document.createElement('div');h.textContent=TL('Uçak kimi bombalasın?','Which enemy should the bomber hit?');h.style.marginBottom='10px';el.append(h);
  for(const q of fs){const b=document.createElement('button');b.style.cssText=`display:flex;align-items:center;gap:10px;width:100%;margin:5px 0;padding:10px 12px;border:0;border-radius:10px;background:#2b3540;color:#fff;font:600 15px system-ui,sans-serif;cursor:pointer`;
    b.innerHTML=`<i style="width:14px;height:14px;border-radius:50%;background:${TEAM[q]};display:inline-block"></i>${P[q].name}<small style="margin-left:auto;opacity:.7">${Math.round(P[q].hp/CASTLE_HP*100)}%</small>`;b.onclick=()=>{el.remove();go(q)};el.append(b)}
  const x=document.createElement('button');x.textContent=TL('Vazgeç','Cancel');x.style.cssText='margin-top:6px;padding:7px 14px;border:0;border-radius:9px;background:transparent;color:#bcc6cf;font:600 14px system-ui,sans-serif;cursor:pointer';x.onclick=()=>el.remove();el.append(x);document.body.append(el)}
let RUN=null,runDrag=null;
function laneAsk(to){laneTo=to;queueMicrotask(()=>document.body.classList.toggle('aiming',laneTo!=null||(!!aim&&aim!=='sec'&&aim!=='alan')));$('laneBar').hidden=to==null;syncCmd();RUN=null;if(to!=null){setAim(null);setBuild(null);const r=runFor(ME.seat,to);RUN={x:r[0],z:r[1],a:r[2]};view.tx=r[0];view.tz=r[1];view.td=clamp(view.td,110,170)}}
function runMove(p){if(!RUN||!p)return;if(seatAt(p.x,p.z)!==laneTo||shoreOf(p.x,p.z)<-30){if(now()-(rwTipT||0)>1500){rwTipT=now();tip(TL('Hattı düşman üssünün üstüne koy','Put the run over the enemy base'))}return}RUN.x=p.x;RUN.z=p.z}
function runSend(){const to=laneTo;if(to==null||!RUN)return;const ln=[Math.round(RUN.x),Math.round(RUN.z),+RUN.a.toFixed(3)];laneAsk(null);if(sendUnit(ME,to,'ucak',{ln}))tip(EN?`Building a bomber: ${PLANE_T} s, then it bombs your line`:`Uçak yapılıyor: ${PLANE_T} sn, sonra çizdiğin hattı bombalar`);else tip(TL('Altının yetmiyor','Not enough gold'))}
function runOwn(){const to=laneTo;if(to==null)return;const pk=parked(ME);laneAsk(null);if(pk){SEL=[pk.id];selSeen.clear();selSeen.set(pk.id,now());syncCmd();enterDrive();return}if(sendUnit(ME,to,'ucak',{own:1})){const H=hangOf(ME.seat);if(H){view.tx=H.x;view.tz=H.z;view.td=90}tip(EN?`Your bomber is being built: ${PLANE_T} s. It rolls out in front of the hangar and waits for you.`:`Uçağın yapılıyor: ${PLANE_T} sn. Hangarın önüne çıkıp seni bekleyecek.`)}else tip(TL('Altının yetmiyor','Not enough gold'))}
function laneLine(to,l){const a=castlePos(ME.seat),b=castlePos(to),side=Math.sign(b.x-a.x)||-SX[to],z=laneZ(to,l);return[{x:b.x-side*75,z},{x:b.x+side*80,z}]}
const bozShow=e=>{const z=$('bozZ');if(z.hidden)z.hidden=false;z.classList.toggle('on',bozOn(e))},bozHide=()=>{const z=$('bozZ');z.hidden=true;z.classList.remove('on')},
  bozOn=e=>{const z=$('bozZ');if(z.hidden||!e||e.clientX==null)return false;const r=z.getBoundingClientRect();return e.clientX>r.left-12&&e.clientX<r.right+12&&e.clientY>r.top-12&&e.clientY<r.bottom+12};
function tap(sx,sy){
  const p=worldAt(sx,sy);if(!p||ME.dead)return;
  if(laneTo!=null){runMove(p);return}
  const wasC=castleSel;if(castleSel){castleSel=false;$('csel').hidden=true}
  if(aim==='fuze'){const c=unitAtScreen(sx,sy);fireAt(c&&!allied(c.from,ME.seat)&&c.type!=='isci'&&c.type!=='fuze'?c:p,!!c&&!allied(c.from,ME.seat)&&c.type!=='isci'&&c.type!=='fuze');return}
  if(aim==='rota')return;
  if(aim==='alan'){const q=rallyNear(ME.seat,p.x,p.z);if(q){moveRally(ME.seat,q.x,q.z);setAim(null);tip(TL('Birlik alanı taşındı','Muster field moved'))}else tip(TL('Burası kendi bölgende değil ya da çok uzak: kendi adanda boş bir yere dokun','That is not on your land or too far: tap an open spot on your own island'));return}
  if(!build){const c=unitAtScreen(sx,sy);
    if(c&&SEL.length&&!allied(c.from,ME.seat)&&c.type!=='isci'){lockOrder(c);return}   // picked units go for the enemy tapped
    if(c&&!(SEL.length&&c.from!==ME.seat)){if(c.from===ME.seat&&(CMDABLE.has(c.type)||c.type==='ucak'&&c.sim===ME.seat)){SEL=[c.id];selSeen.clear();selSeen.set(c.id,now());syncCmd()}pick(null);unitInfo(c);return}
    {const H=ME.rwState===2&&hangOf(ME.seat),pk=H&&parked(ME);if(pk&&!SEL.length&&Math.hypot(p.x-H.x,p.z-H.z)<11){SEL=[pk.id];selSeen.clear();selSeen.set(pk.id,now());syncCmd();pick(null);return}}
    if(SEL.length){clearTimeout(tapT);const q=clampV(p);tapT=setTimeout(()=>order([q],[sx,sy]),320);return}}
  for(const D of P)if(D.on&&D!==ME&&!D.dead&&!build){const c=castlePos(D.seat);if(Math.hypot(p.x-c.x,p.z-c.z)<16){setTarget(D.seat);return}}
  if(!build){const c=castlePos(ME.seat);if(Math.hypot(p.x-c.x,p.z-c.z)<CH*1.45){pick(null);castleSel=!wasC;$('csel').hidden=!castleSel;return}}
  {const wasR=rallySel;rallySel=false;$('rsel').hidden=true;if(!build){const R=RALLY[ME.seat];if(Math.hypot(p.x-R.x,p.z-R.z)<12.5&&!ME.towers.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<4.5)){pick(null);rallySel=!wasR;$('rsel').hidden=!rallySel;return}}}
  if(build==='sil'){eraseAt(p.x,p.z);return}
  if(build==='kopru'&&fountainDown&&Math.hypot(p.x,p.z)<16){tip(TL('Yıkılan meydan bir daha yapılmaz. Suyun üstünde başka bir yere tahta köprü kur.','A fallen plaza is never rebuilt. Lay a timber bridge somewhere else over the water.'));return}
  if(build==='kopru'&&HB){const i=duelBridgeAt(p);if(i>=0&&DBR[i].down){if(!DUEL&&i!==ME.seat){tip(TL('Bu köprü senin değil: işçilerin yalnız kendi köprünü onarabilir','That bridge is not yours: your workers can only mend your own'));return}if(ME.money<DBR_FIX){tip((EN?`Rebuilding costs ${DBR_FIX} gold`:`Onarmak: ${DBR_FIX} {au}`));return}if(ME.pw){tip(TL('İşçilerin zaten bir onarımda','Your workers are already on a repair job'));return}ME.money-=DBR_FIX;ME.pw={k:'br',i,t:9};hire(ME);tip(TL('İşçiler köprüyü onarmaya gidiyor','Your workers are off to rebuild the bridge'));setBuild(null);return}}
  if(build==='kopru'){const b=bridgeSpot(p);
    if(!b)tip(TL('Köprü için nehrin üstüne dokun (ortadan biraz uzakta)','Tap on the river to build a bridge (a bit away from the middle)'));
    else if(seatAt(b.a.x,b.a.z)!==ME.seat&&seatAt(b.b.x,b.b.z)!==ME.seat)tip(TL('Köprü bir ucuyla senin kıyına değmeli','One end of the bridge must touch your shore'));
    else if(ME.money<BRIDGE_COST)tip(TL('Altının yetmiyor','Not enough gold'));
    else if((HB?DBR.filter(o=>!DUEL||!o.down||o.lowering):[]).concat(bridges).some(o=>segD((b.a.x+b.b.x)/2,(b.a.z+b.b.z)/2,o)<14||segD(o.a.x,o.a.z,b)<8||segD(o.b.x,o.b.z,b)<8)||P.some(o=>o.pw&&o.pw.k==='nb'&&segD((b.a.x+b.b.x)/2,(b.a.z+b.b.z)/2,o.pw.b)<14))tip(TL('Burada zaten bir köprü var, biraz öteye kur','There is a bridge here already, build it a little further along'));     // bridges never overlap
    else if(ME.pw)tip(TL('İşçilerin zaten bir işte, bitince kurarlar','Your workers are busy, try again when they finish'));
    else{ME.money-=BRIDGE_COST;ME.pw={k:'nb',b:{a:b.a,b:b.b,id:A.seat+'k'+(uid++)},t:9};hire(ME);SES.para();setBuild(null);tip(TL('İşçiler köprüyü kurmaya gidiyor','Your workers are off to build the bridge'))}
    return}
  if(build){
    let x=snap(p.x),z=snap(p.z);
    // a finger is wider than the grid: if the exact spot is taken, use the nearest free one right next to it
    if(TOWERS[build]&&!canBuild(ME,x,z,build)){const st=build==='duvar'?WALL:1,rm=build==='duvar'?2:7;let bd=1e9;for(let dx=-rm;dx<=rm;dx++)for(let dz=-rm;dz<=rm;dz++){if(dx*dx+dz*dz>rm*rm)continue;const X=snap(p.x+dx*st),Z=snap(p.z+dz*st);if(canBuild(ME,X,Z,build)){const d=Math.hypot(X-p.x,Z-p.z);if(d<bd){bd=d;x=X;z=Z}}}}     // a finger is not a pin: the nearest free spot within a few steps
    if(ME.money<TOWERS[build].cost)tip(TL('Altının yetmiyor','Not enough gold'));
    else if(!addTower(ME,build,x,z))tip(TL('Buraya kurulamaz. Kendi bölgende, yolun ve kıyının dışında bir yer seç.',"Can't build here. Pick a spot in your area, off the road and shore."));
    if(TOWERS[build]&&ME.money<TOWERS[build].cost)setBuild(null);
    return}
  let best=null,bd=4.5;for(const t of ME.towers){const d=Math.hypot(t.x-p.x,t.z-p.z);if(d<bd){bd=d;best=t}}
  pick(best);if(best)return;
  for(const D of P){if(D===ME||!D.on||D.dead)continue;for(const t of D.towers){const d=Math.hypot(t.x-p.x,t.z-p.z);if(d<bd){bd=d;best=t}}}
  if(best)towerInfo(best);
}
// a missile can land anywhere on the map, sea, fountain and bridges included
function fuzeTo(p){
  if(Math.max(Math.abs(p.x),Math.abs(p.z))>VIEW)return null;
  const R=P[seatAt(p.x,p.z)];if(R&&R!==ME&&allied(R.seat,ME.seat)&&R.on&&!R.dead)return null;
  return R&&R.on&&!R.dead&&R!==ME?R.seat:ME.seat;
}
function fireAt(p,locked){
  // tapped on an enemy unit: the missile locks on and follows it, at sea or on the move
  const to=locked&&P[p.sim]&&P[p.sim].on&&!P[p.sim].dead?p.sim:fuzeTo(p);if(to==null){tip(TL('Müttefikine füze atamazsın',"You can't fire at an ally"));return}
  const x=Math.round(p.x),z=Math.round(p.z);
  if(!sendUnit(ME,to,'fuze',locked?{at:[x,z],lock:p.id}:{at:[x,z]})){tip(TL('Altının yetmiyor','Not enough gold'));setAim(null);return}
  tutFlags.fuze=1;const c=castlePos(ME.seat);if(!locked)marks.push({x,z,t:Math.hypot(x-c.x,z-c.z)/UNITS.fuze.sp});else cmdShow={pts:[{x,z}],t:2.5,col:'#ff5a3a',lock:p.id};setAim(null);
  tip(locked?(EN?`Missile locked on the ${UNITS[p.type].ad}!`:`Füze ${UNITS[p.type].ad} hedefine kilitlendi!`):TL('Füze yolda!','Missile on its way!'));
}
// the route: drag a line, and every soldier and rider sent afterwards follows it
const clampPt=p=>({x:Math.round(clamp(p.x,-L,L)),z:Math.round(clamp(p.z,-L,L))});
function tidyRoute(pts){
  const m=navMask(),wetAt=p=>!m[clamp(Math.round((p.x+L)/NC),0,NN-1)+clamp(Math.round((p.z+L)/NC),0,NN-1)*NN];
  // the end of a line drawn onto a castle or a tower (which no route walks into) is moved to the nearest open ground beside it, so the route still goes there by the bridges
  {const e=pts[pts.length-1];if(pts.length>=2&&wetAt(e)&&deepAt&&!deepAt(e.x,e.z)){const n=navIdx(m,e);if(n>=0){pts=pts.slice();pts[pts.length-1]={x:(n%NN)*NC-L,z:Math.floor(n/NN)*NC-L}}}}
  // the route always starts where the unit stands. Standing on a spot routes avoid (beside a tower or a castle wall, at the water's edge, on a
  // bridge end) it first steps to the nearest open ground; it is never moved to the far end of its route in one go
  const s0=pts[0],stay=[s0,{x:s0.x+.01,z:s0.z}];let s1=s0;
  if(wetAt(s0)){const n=navIdx(m,s0);if(n<0)return stay;s1={x:(n%NN)*NC-L,z:Math.floor(n/NN)*NC-L};if(Math.hypot(s1.x-s0.x,s1.z-s0.z)>16)return stay}
  const dry=[s1,...pts.slice(1).filter(p=>!wetAt(p))];
  if(dry.length<2)return stay;
  let out=(navRoute(dry)||[]).filter(Boolean);if(out.length<2)return stay;if(s1!==s0)out.unshift(s0);
  for(let pass=0;pass<3;pass++){const k=[out[0]];for(let i=1;i<out.length-1;i++){const a=k[k.length-1],b=out[i+1],c=out[i];
      if(clearLine(m,a,b)&&segD(c.x,c.z,{a,b})<7)continue;k.push(c)}k.push(out[out.length-1]);out=k}
  return alignBridges(out);
}
// a route over a bridge runs straight down its middle, from one end to the other, instead of grazing a railing
function alignBridges(out){
  const B=[...(HB?DBR.filter(b=>!b.down):[]),...bridges];if(!B.length||out.length<2)return out;
  const near=(p)=>{let best=null;for(let i=0,c=0;i<out.length-1;i++){const a=out[i],b=out[i+1],l=Math.hypot(b.x-a.x,b.z-a.z)||1e-6;let t=((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/(l*l);t=clamp(t,0,1);const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,d=Math.hypot(p.x-x,p.z-z);if(!best||d<best.d)best={d,s:c+t*l};c+=l}return best};
  for(const br of B){const mid={x:(br.a.x+br.b.x)/2,z:(br.a.z+br.b.z)/2},m=near(mid);if(!m||m.d>7)continue;
    const L0=Math.hypot(br.b.x-br.a.x,br.b.z-br.a.z)||1,ux=(br.b.x-br.a.x)/L0,uz=(br.b.z-br.a.z)/L0,A={x:br.a.x-ux*4,z:br.a.z-uz*4},Bq={x:br.b.x+ux*4,z:br.b.z+uz*4};
    const na=near(A),nb=near(Bq);if(!na||!nb||na.d>14||nb.d>14)continue;const[p1,s1,p2,s2]=na.s<nb.s?[A,na.s,Bq,nb.s]:[Bq,nb.s,A,na.s];
    const res=[];for(let i=0,c=0;i<out.length;i++){if(i>0)c+=Math.hypot(out[i].x-out[i-1].x,out[i].z-out[i-1].z);if(c<s1-.5||c>s2+.5||i===0||i===out.length-1)res.push({p:out[i],c})}
    const k=res.filter(r=>r.c<s1-.5).map(r=>r.p);k.push(p1,p2);for(const r of res)if(r.c>s2+.5)k.push(r.p);if(k[0]!==out[0])k.unshift(out[0]);if(k[k.length-1]!==out[out.length-1])k.push(out[out.length-1]);out=k}
  return out}
function routeFor(k,to){
  if(!route)return undefined;const via=k==='atli'?route:tidyRoute([castlePos(ME.seat),...route,castlePos(to)]).slice(1,-1);
  return{via:via.slice(0,48).map(p=>[Math.round(p.x),Math.round(p.z)])};
}
function drawRoute(sx,sy){
  const p=worldAt(sx,sy);if(!p||!draft)return;const q=clampPt(p),e=draft[draft.length-1];
  if(!e||Math.hypot(q.x-e.x,q.z-e.z)>=4)draft.push(q);
}
function endRoute(ok){
  const d=draft;draft=null;if(!ok||!d||d.length<2){if(ok)tip(TL('Rota için parmağını veya fareyi sürükle','Drag your finger or mouse to draw a route'));return}
  const n=Math.min(14,d.length),pts=[];for(let i=0;i<n;i++)pts.push(d[Math.round(i*(d.length-1)/Math.max(1,n-1))]);
  route=pts;const e=pts[pts.length-1],R=P[seatAt(e.x,e.z)];if(R&&R.on&&!R.dead&&R!==ME)setTarget(R.seat);
  setAim(null);tip(TL('Rota hazır. Askerler, atlılar ve uçaklar bu yoldan gider.','Route ready. Troops, riders and planes will follow it.'));
}
function setAim(k){
  aim=k;draft=null;ring.visible=false;ring2.visible=false;if(k){setBuild(null);pick(null);if(k!=='sec'&&k!=='alan'){view.tx=0;view.tz=0;view.td=Math.max(view.td,DMAX*.8)}}
  document.body.classList.toggle('aiming',!!k&&k!=='sec'&&k!=='alan');     // picking a target: the buttons at the bottom fold away, the whole map is free to pan and zoom
  $('aimBar').hidden=!k;if(k)$('aimTxt').textContent=k==='fuze'?TL('FÜZE: Bir yere ya da düşman birliğine dokun (birliğe kilitlenir)','MISSILE: tap a spot, or an enemy unit to lock on'):k==='sec'?TL('SEÇ: birliklerinin etrafına sürükleyerek kare çiz','SELECT: drag a box around your units'):k==='alan'?TL('ALAN: birlik alanının yeni yerine dokun','FIELD: tap the new spot for your muster field'):TL('ROTA: Askerlerin ve uçakların gideceği yolu parmağınla çiz','ROUTE: draw the path for troops and planes');
  const f=$('gAtk').querySelector('[data-k=fuze]');if(f)f.classList.toggle('on',k==='fuze');
  {const s=$('bSec');if(s)s.classList.toggle('on',k==='sec')}const b=$('bRota');if(b){b.classList.toggle('on',k==='rota');b.innerHTML=k==='rota'?TL('Vazgeç<small>rota</small>','Cancel<small>route</small>'):route?TL('Rotayı sil<small>asker</small>','Clear route<small>troops</small>'):TL('Rota çiz<small>asker</small>','Draw route<small>troops</small>')}
}
let castleSel=false,castleTip=false,rallySel=false;
function pick(t){picked=t;if(t){castleSel=false;$('csel').hidden=true}if(!t){ring.visible=build?ring.visible:false;ring2.visible=false;infoU=null}$('sel').hidden=!t;if(t)towerInfo(t)}

// ---------- settings ----------
// time of day: bright day, a warm low evening sun, or night under the moon with torches and runway lights glowing and every blast lighting up the ground
let FLASH=[],flashI=0;
function setTod(m){if(!TODS[m])return;todMode=m;const T=TODS[m];
  SUN_DIR.set(...T.dir).normalize();sun.color.set(T.sun[0]);sun.intensity=T.sun[1];HEMI.color.set(T.hemi[0]);HEMI.groundColor.set(T.hemi[1]);HEMI.intensity=T.hemi[2];FILL.color.set(T.fill[0]);FILL.intensity=T.fill[1];
  if(SKYU){SKYU.sd.value.copy(SUN_DIR);SKYU.cTop.value.set(...T.top);SKYU.cHor.value.set(...T.hor);SKYU.cSun.value.set(...T.sc);SKYU.cCl.value.set(...T.cl);SKYU.uN.value=T.n}
  SKY.set(T.sky);scene.fog.color.copy(SKY);waterU.sun.value.copy(SUN_DIR);waterU.litC.value.set(...T.lit);waterU.skH.value.set(...T.wh);waterU.skT.value.set(...T.wt);waterU.spC.value.set(...T.sp);renderer.toneMappingExposure=T.ex;
  // a pool of light on the ground under the biggest blasts. (Real lamps would make every shader be rebuilt: that froze phones for seconds)
  if(T.glow&&!FLASH.length){const c=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),gr=q.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,190,110,1)');gr.addColorStop(.35,'rgba(255,140,60,.45)');gr.addColorStop(1,'rgba(255,110,40,0)');q.fillStyle=gr;q.fillRect(0,0,64,64);const tx=new THREE.CanvasTexture(c);for(let i=0;i<4;i++){const L=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0,fog:false}));L.position.set(0,-50,0);scene.add(L);FLASH.push({L,t:0})}}
  if(!T.glow&&FLASH.length){for(const f of FLASH)scene.remove(f.L);FLASH=[]}
  try{lampBuild()}catch(e){oops(e)}
  drawSettings()}
function flashAt(x,y,z,p){if(!FLASH.length)return;const f=FLASH[flashI++%FLASH.length];f.L.position.set(x,y+.7,z);f.L.scale.setScalar(26*p);f.p=p;f.t=0}
function flashTick(dt){for(const f of FLASH){if(f.p==null)continue;f.t+=dt;const k=Math.max(0,1-f.t/.45);f.L.material.opacity=k*k*TODS[todMode].glow*.9;if(k<=0){f.p=null;f.L.position.y=-50}}
  lampTick(dt)}
// ---------- light after dark ----------
// every light has a real thing it comes from: an iron fire basket by a gate, a lamp post on the road, the lamp over the hangar doors, the low lamps along a finished runway, a lantern on a bridge post.
// What they light is baked into one small picture laid over the map; the ground, walls, soldiers and machines all read it, so whoever walks past a lamp is lit by it. No real lamps: those froze phones
let LMP=null;
const LMU={uLM:{value:null},uLS:{value:1},uLK:{value:0},uEq:{value:0}};
function lampMat(m){if(!m||!m.userData||m.userData.lmp||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial)||m.transparent&&m.opacity<.5)return;const f=m.onBeforeCompile,key=m.customProgramCacheKey.call(m)+'|lamp'+(m.userData.gnd?1:0),gnd=!!m.userData.gnd;m.userData.lmp=1;
  m.onBeforeCompile=function(sh,r){f.call(m,sh,r);Object.assign(sh.uniforms,LMU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLW;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 lq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlq=instanceMatrix*lq;\n#endif\nvLW=(modelMatrix*lq).xyz;}');
    // the dark volcanic land and the white snow are drawn closer together after sundown, so nobody's army hides better than anybody else's
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uLM;uniform float uLS,uLK,uEq;varying vec3 vLW;').replace('#include <emissivemap_fragment>',(gnd?'{float gl=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb*=mix(1.,clamp(.27/max(gl,.03),.68,3.6),uEq);}\n':'')+'#include <emissivemap_fragment>\n{vec2 lq=vLW.xz/uLS+.5;if(lq.x>0.&&lq.y>0.&&lq.x<1.&&lq.y<1.)totalEmissiveRadiance+=(diffuseColor.rgb*.9+.03)*texture2D(uLM,vec2(lq.x,1.-lq.y)).rgb*(uLK*smoothstep(13.,2.5,vLW.y));}')};
  m.customProgramCacheKey=()=>key;m.needsUpdate=true}
function lampMats(){if(!TODS[todMode].glow)return;scene.traverse(o=>{if(!o.material||o.isSprite)return;for(const m of Array.isArray(o.material)?o.material:[o.material])lampMat(m)});lampMat(CHARM);lampMat(UNIT_M);lampMat(SCRAP);lampMat(SCRAPS)}
// the list of everything that can shine: where, how wide a pool, and when it is on
function lampList(){const Lq=[],put=(k,x,y,z,r,i,on,o)=>Lq.push(Object.assign({k,x,y,z,r,i,on,down:0},o));
  for(let s=0;s<4;s++){const D=P[s];if(!D||!D.on)continue;const c=castlePos(s),a=CANG[s],alive=()=>!D.dead;
    // a fire basket on an iron stand either side of every gate, close under the wall
    for(let g=0;g<4;g++){const b=a+g*Math.PI/2,ux=Math.cos(b),uz=Math.sin(b);for(const sd of[-1,1]){const x=c.x+ux*(CH+1.75)-uz*4.5*sd,z=c.z+uz*(CH+1.75)+ux*4.5*sd;put('fire',x,groundAt(x,z),z,10.5,.62,alive)}}
    // lamp posts along the road, on alternate sides
    const road=ROAD[s];if(road){let acc=0,n=0;const pts=[];for(let i=0;i<road.length-1;i++){const p=road[i],q=road[i+1],l=Math.hypot(q.x-p.x,q.z-p.z)||1;for(let d=0;d<l;d+=2)pts.push([p.x+(q.x-p.x)*d/l,p.z+(q.z-p.z)*d/l,(q.x-p.x)/l,(q.z-p.z)/l])}
      pts.sort((p,q)=>0);const near=pts.length&&Math.hypot(pts[0][0]-c.x,pts[0][1]-c.z)<Math.hypot(pts[pts.length-1][0]-c.x,pts[pts.length-1][1]-c.z);if(!near)pts.reverse();
      for(const[X,Z,ux,uz]of pts){acc+=2;if(acc<23||Math.hypot(X-c.x,Z-c.z)<19)continue;const sd=n%2?1:-1,x=X-uz*4.7*sd,z=Z+ux*4.7*sd;if(shoreOf(x,z)<WL+2.5||onDeck(x,z)||offBridge(x,z)||Math.hypot(x-RALLY[s].x,z-RALLY[s].z)<14||PROPS.some(p=>p.alive&&Math.hypot(p.x-x,p.z-z)<2.5))continue;acc=0;n++;put('post',x,groundAt(x,z),z,12.5,.95,()=>true,{ux:uz*sd,uz:-ux*sd})}}
    const r=RWY[s];if(r){const ux=(r.b.x-r.a.x)/r.len,uz=(r.b.z-r.a.z)/r.len,h=(RWF.find(q=>q.c===r.c)||{h:1}).h,H=hangOf(s),on=()=>D.rwState===2;
      for(let d=18;d<=r.len;d+=9)for(const sd of[-1,1])put('low',r.a.x+ux*d-uz*sd*6.2,h+.36,r.a.z+uz*d+ux*sd*6.2,3.1,.8,on,{col:d>r.len-10?1:0});
      put('wall',H.x+ux*8,h+4.15,H.z+uz*8,11,1.05,on,{px:H.x+ux*12.5,pz:H.z+uz*12.5,ux,uz})}
    const dk=DOCK[s];if(dk&&dk.land&&!KARA){const l=Math.hypot(c.x-dk.land.x,c.z-dk.land.z)||1,x=dk.land.x+(c.x-dk.land.x)/l*7,z=dk.land.z+(c.z-dk.land.z)/l*7;if(shoreOf(x,z)>WL)put('post',x,groundAt(x,z),z,12.5,.9,()=>D.ysState===2&&!D.dead,{ux:-(c.x-dk.land.x)/l,uz:-(c.z-dk.land.z)/l})}
    // two fire baskets at the edge of the muster field
    for(const q of[0,1])put('fire',0,0,0,12,.9,alive,{ral:s,q})}
  if(HB)DBR.forEach(b=>{const l=Math.hypot(b.b.x-b.a.x,b.b.z-b.a.z),ux=(b.b.x-b.a.x)/l,uz=(b.b.z-b.a.z)/l;for(const e of['a','b'])for(const sd of[-1,1]){const k=e==='a'?.4:-.4,x=b[e].x+ux*k-uz*sd*(BRW+.26),z=b[e].z+uz*k+ux*sd*(BRW+.26);put('lant',x,deckAt(b,e==='a'?0:1)+1.62,z,7.5,.8,()=>!b.down&&!b.wood)}});
  return Lq}
function lampBuild(){if(LMP||!TODS[todMode].glow)return;const list=lampList(),N=list.length,IR=new THREE.MeshStandardMaterial({color:'#2b2d30',roughness:.6,metalness:.4}),W=L*2+16;
  const kit=(fn)=>{const g=new THREE.Group();fn(g);return bakeIms?(()=>{const G=[];g.updateMatrixWorld(true);g.traverse(o=>{if(o.isMesh){const q=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld);G.push(q)}});let n=0;for(const q of G)n+=q.attributes.position.count;const a=new Float32Array(n*3),b=new Float32Array(n*3);let o=0;for(const q of G){a.set(q.attributes.position.array,o);b.set(q.attributes.normal.array,o);o+=q.attributes.position.array.length}const e=new THREE.BufferGeometry();e.setAttribute('position',new THREE.BufferAttribute(a,3));e.setAttribute('normal',new THREE.BufferAttribute(b,3));return e})():null};
  const im=(geo,mat,n)=>{const m=new THREE.InstancedMesh(geo,mat,Math.max(1,n));m.frustumCulled=false;m.count=0;scene.add(m);return m};
  const post=kit(g=>{add(g,new THREE.CylinderGeometry(.22,.3,.35,8),IR,0,.17,0);add(g,new THREE.CylinderGeometry(.07,.1,4.1,8),IR,0,2.2,0);add(g,new THREE.BoxGeometry(.07,.07,1.15),IR,0,4.2,.5);add(g,new THREE.BoxGeometry(.05,.6,.05),IR,0,3.9,.22).rotation.x=.75;add(g,new THREE.ConeGeometry(.34,.24,8),IR,0,4.08,1);for(const q of[0,1,2,3])add(g,new THREE.CylinderGeometry(.018,.018,.44,4),IR,Math.cos(q*1.571+.78)*.2,3.76,1+Math.sin(q*1.571+.78)*.2)});
  const fire=kit(g=>{for(let q=0;q<3;q++){const a=q*2.094,l=add(g,new THREE.CylinderGeometry(.04,.05,1.5,5),IR,Math.cos(a)*.24,.7,Math.sin(a)*.24);l.rotation.z=Math.cos(a)*.22;l.rotation.x=-Math.sin(a)*.22}add(g,new THREE.CylinderGeometry(.42,.24,.42,10,1,true),IR,0,1.55,0);add(g,new THREE.TorusGeometry(.42,.035,5,12).rotateX(Math.PI/2),IR,0,1.76,0)});
  const low=kit(g=>add(g,new THREE.CylinderGeometry(.13,.17,.26,8),IR,0,.02,0)),lant=kit(g=>{add(g,new THREE.CylinderGeometry(.2,.24,.1,8),IR,0,0,0);add(g,new THREE.ConeGeometry(.28,.22,8),IR,0,.55,0)}),wall=kit(g=>{add(g,new THREE.BoxGeometry(.1,.1,.7),IR,0,.18,.1);add(g,new THREE.ConeGeometry(.4,.28,12),IR,0,.1,.45)});
  const cnt=k=>list.filter(q=>q.k===k).length,B={post:im(post,IR,cnt('post')),fire:im(fire,IR,cnt('fire')),low:im(low,IR,cnt('low')),lant:im(lant,IR,cnt('lant')),wall:im(wall,IR,cnt('wall'))};for(const k in B)B[k].castShadow=k==='post'||k==='fire';
  const head=im(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:'#ffffff',toneMapped:false}),N);head.setColorAt(0,new THREE.Color('#fff'));
  // the faint shine in the air right round a flame, no wider than a hand's breadth or two
  const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));hg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*3),3));const hc=document.createElement('canvas');hc.width=hc.height=64;{const q=hc.getContext('2d'),gr=q.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,.55)');gr.addColorStop(.25,'rgba(255,255,255,.2)');gr.addColorStop(.6,'rgba(255,255,255,.05)');gr.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=gr;q.fillRect(0,0,64,64)}
  const halo=new THREE.Points(hg,new THREE.PointsMaterial({size:2.1,map:new THREE.CanvasTexture(hc),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));halo.frustumCulled=false;scene.add(halo);
  // lit windows: in the keep's walls, and in the cottages far out in the country
  const wq=[];for(let s=0;s<4;s++){if(!P[s]||!P[s].on)continue;const c=castlePos(s),y0=heightAt(c.x,c.z);for(let f=0;f<4;f++)for(const o of[-2,2])wq.push({s,x:c.x,z:c.z,y:y0+7.6,a:CANG[s]+f*Math.PI/2,d:K_IN+.02,o,w:.42,h:.95})}
  for(const h of HOUSES)for(const o of[-h.fo,h.fo])wq.push({s:-1,x:h.x,z:h.z,y:h.y+1.75*h.sc,a:Math.PI/2-h.yaw,d:(h.fd+.03)*h.sc,o:o*h.sc,w:.5*h.sc,h:.6*h.sc});
  const win=im(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:new THREE.Color('#ffb654').multiplyScalar(TODS[todMode].glow>.9?.95:.8)}),wq.length);
  const cv=document.createElement('canvas');cv.width=cv.height=1024;const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.NoColorSpace;tx.generateMipmaps=false;tx.minFilter=THREE.LinearFilter;LMU.uLM.value=tx;LMU.uLS.value=W;
  LMP={list,B,head,halo,win,wq,cv,tx,W,sig:'',t:0};LMU.uLK.value=TODS[todMode].glow>.9?1.9:1.05;LMU.uEq.value=TODS[todMode].glow>.9?1:.55;lampMats();lampDraw()}
const LCOL={fire:[255,150,62],post:[255,186,104],wall:[255,206,140],low:[255,226,170],lant:[255,176,92]};
function lampDraw(){const Q=LMP,g=Q.cv.getContext('2d'),S=1024/Q.W,n={post:0,fire:0,low:0,lant:0,wall:0},m=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),sc=new THREE.Vector3(1,1,1),c=new THREE.Color(),hp=Q.halo.geometry.attributes.position,hc=Q.halo.geometry.attributes.color;let hn=0;
  g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,1024,1024);g.globalCompositeOperation='lighter';
  for(const l of Q.list){if(l.ral!=null){const R=RALLY[l.ral],a=.4+(l.q?2:0)*1.2566+.628;l.x=R.x+Math.cos(a)*13;l.z=R.z+Math.sin(a)*13;l.y=groundAt(l.x,l.z)}
    const on=l.on(),M=Q.B[l.k];if(l.k==='post'||on){v.set(l.x,l.y,l.z);if(l.k==='post'&&!on&&l.i<.95)continue;if(l.down)continue;const w=l.ux!=null?Math.atan2(l.ux,l.uz):0;q.setFromAxisAngle(UP,w);m.compose(v,q,sc.set(1,1,1));M.setMatrixAt(n[l.k]++,m)}
    if(!on||l.down)continue;const C=l.col?[255,70,50]:LCOL[l.k];
    let hx=l.x,hy=l.y,hz=l.z,hs=.1;if(l.k==='post'){hx+=l.ux;hz+=l.uz;hy+=3.78;hs=.15}else if(l.k==='fire'){hy+=1.72;hs=.24}else if(l.k==='low'){hy+=.2;hs=.1}else if(l.k==='lant'){hy+=.26;hs=.15}else{hx+=l.ux*.45;hz+=l.uz*.45;hy+=.02;hs=.17}
    l.hx=hx;l.hy=hy;l.hz=hz;m.compose(v.set(hx,hy,hz),q.identity(),sc.set(hs,hs*(l.k==='fire'?1.3:1),hs));Q.head.setMatrixAt(hn,m);Q.head.setColorAt(hn,c.setRGB(C[0]/255,C[1]/255,C[2]/255,THREE.SRGBColorSpace).multiplyScalar(1.5));hp.setXYZ(hn,hx,hy,hz);const hk=(l.k==='low'?.28:.75);hc.setXYZ(hn,C[0]/255*hk,(C[1]/255)**2*hk,(C[2]/255)**2*hk);hn++;
    const X=((l.px??hx)/Q.W+.5)*1024,Z=((l.pz??hz)/Q.W+.5)*1024,r=l.r*S,gr=g.createRadialGradient(X,Z,0,X,Z,r),a=[255,(C[1]/255)**1.55*255|0,(C[2]/255)**1.6*255|0].join(),st=(p,e)=>gr.addColorStop(p,`rgba(${a},${(e*l.i*.75).toFixed(3)})`);
    st(0,1);st(.12,.82);st(.28,.45);st(.5,.18);st(.75,.05);st(1,0);g.fillStyle=gr;g.fillRect(X-r,Z-r,r*2,r*2)}
  Q.halo.geometry.setDrawRange(0,hn);hp.needsUpdate=hc.needsUpdate=true;Q.head.count=hn;Q.head.instanceMatrix.needsUpdate=true;if(Q.head.instanceColor)Q.head.instanceColor.needsUpdate=true;for(const k in Q.B){Q.B[k].count=n[k];Q.B[k].instanceMatrix.needsUpdate=true}
  let wn=0;for(const w of Q.wq){if(w.s>=0&&(P[w.s].dead||csOf(P[w.s])[8]>.45))continue;const ux=Math.cos(w.a),uz=Math.sin(w.a);q.setFromAxisAngle(UP,Math.atan2(ux,uz));m.compose(v.set(w.x+ux*w.d-uz*w.o,w.y,w.z+uz*w.d+ux*w.o),q,sc.set(w.w,w.h,.12));Q.win.setMatrixAt(wn++,m)}Q.win.count=wn;Q.win.instanceMatrix.needsUpdate=true;Q.tx.needsUpdate=true}
// a lamp post in the way of a hull: it is struck where the armour meets it, never swallowed. It snaps off at the foot and topples, or breaks in the middle, or is torn out and dragged along;
// the glass bursts when the lantern hits the ground, the light stutters and dies, and what is left stays lying there
const LFALL=[];let LPG=null;
function lampHit(dt){const Q=LMP;for(const l of Q.list){if(l.k!=='post'&&l.k!=='fire'||l.down||l.off)continue;
    for(const D of P){if(!D.on)continue;for(const u of local(D)?D.units:D.remote.values()){const t=u.type;if(t!=='koc'&&t!=='atli'||u.sink!=null)continue;const x=u.gx??u.x,z=u.gz??u.z,dx=l.x-x,dz=l.z-z;if(Math.abs(dx)>6||Math.abs(dz)>6)continue;const d=u.dir||0,sn=Math.sin(d),cn=Math.cos(d),a=dx*sn+dz*cn,b=dx*cn-dz*sn,hl=t==='koc'?3.55:3,hw=t==='koc'?2.05:1.7;
        if(Math.abs(a)>hl||Math.abs(b)>hw||l.k==='fire'&&t!=='koc')continue;const back=a<0?-1:1;let fx=sn*back*.8+cn*b/hw*.7,fz=cn*back*.8-sn*b/hw*.7;const fl=Math.hypot(fx,fz)||1;lampFall(l,fx/fl,fz/fl,t==='koc'?1:.7);break}if(l.down)break}}
  for(const f of LFALL){if(f.end)continue;f.t+=dt;
    if(f.gl>0){f.gl-=dt;f.lit.visible=Math.random()<.55&&f.gl>0}
    if(f.th<f.max||Math.abs(f.om)>.05){f.om+=Math.sin(Math.max(.12,f.th))*6.5*dt;f.th+=f.om*dt;if(f.th>=f.max){f.th=f.max;if(f.om>.7){f.om*=-.24;if(!f.hit){f.hit=1;const p=f.g.localToWorld(tv.set(0,f.len,0));burst(p.x,p.y+.2,p.z,14,['#ffe9b8','#dfe9ef','#ffd27a','#2b2d30'],4.5,.8,.09);puff(p.x,p.y+.2,p.z,1,1.4,.55,.5,.5);sparks(p.x,p.z);sparks(p.x,p.z);fxAt(ME,p.x,p.z,'vur');f.gl=Math.min(f.gl,.35)}}else f.om=0}}
    f.g.quaternion.setFromAxisAngle(f.ax,f.th).multiply(f.q0);if(f.vx||f.vz){f.g.position.x+=f.vx*dt;f.g.position.z+=f.vz*dt;f.vx*=1-Math.min(1,dt*3);f.vz*=1-Math.min(1,dt*3);f.g.position.y=lerp(f.g.position.y,groundAt(f.g.position.x,f.g.position.z)+f.y0,Math.min(1,dt*7))}
    if(f.t>7)f.end=1}}
function lampFall(l,ux,uz,pw){l.down=1;const Q=LMP,kind=Math.random()*3|0,geo=Q.B[l.k].geometry,mat=Q.B[l.k].material,gy=groundAt(l.x,l.z),w=l.ux!=null?Math.atan2(l.ux,l.uz):0,ax=new THREE.Vector3(uz,0,-ux).normalize(),q0=new THREE.Quaternion().setFromAxisAngle(UP,w),H=l.k==='fire'?1.75:4.1;
  const slope=(groundAt(l.x+ux*H,l.z+uz*H)-gy)/H,mk=(g2,len,y,o)=>{const g=new THREE.Group();g.position.set(l.x,gy+y,l.z);const m=new THREE.Mesh(g2,mat);m.castShadow=true;g.add(m);const lit=new THREE.Mesh(new THREE.SphereGeometry(.15,8,6),Q.head.material);lit.position.set(0,l.k==='fire'?1.6:len-.35,l.k==='fire'?0:1);g.add(lit);lit.visible=!!o.lit;g.quaternion.copy(q0);scene.add(g);LFALL.push(Object.assign({g,lit,ax,q0,th:.03,om:1.5*pw,max:Math.PI/2-Math.atan(slope)-.05,len,t:0,gl:o.lit?.9:0,vx:0,vz:0,y0:y},o,{lit}))};
  burst(l.x,gy+(kind===1?2:.4),l.z,7,['#2b2d30','#ffb04a','#ffe08a'],4,.6,.08);sparks(l.x,l.z);
  if(l.k==='fire'){for(let k=0;k<12;k++)flame(l.x+ux*(.6+k*.12)+(Math.random()-.5)*.8,gy+.25,l.z+uz*(.6+k*.12)+(Math.random()-.5)*.8,.5+Math.random()*.4,.5+Math.random()*.9);burst(l.x+ux,gy+.6,l.z+uz,16,['#ff9a3a','#ffce6a','#3a2a20'],4,1.3,.13);mk(geo,1.75,0,{lit:0});return}     // a fire basket spills its coals
  if(kind===1){if(!LPG){const cut=(lo)=>{const a=geo.attributes.position.array,n=geo.attributes.normal.array,p2=[],n2=[];for(let i=0;i<a.length;i+=9){let my=(a[i+1]+a[i+4]+a[i+7])/3;const pole=Math.abs(a[i])<.12&&Math.abs(a[i+2])<.12&&my>.3;for(let q=0;q<3;q++){let y=a[i+q*3+1];if(lo){if(my>4.2||!pole&&my>.4)continue;y=Math.min(y,1.9)}else{if(!pole&&my<.4)continue;y=Math.max(y,1.9)-1.9}p2.push(a[i+q*3],y,a[i+q*3+2]);n2.push(n[i+q*3],n[i+q*3+1],n[i+q*3+2])}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p2,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n2,3));return g};LPG=[cut(true),cut(false)]}
    mk(LPG[0],1.9,0,{lit:0,om:2.6*pw,max:.95+Math.random()*.3});mk(LPG[1],2.25,1.9,{lit:1,om:.8*pw,vx:ux*2.2*pw,vz:uz*2.2*pw,y0:.08});return}     // broken in the middle: the stump bends over, the top comes down on its own
  mk(geo,4.1,0,{lit:1,...(kind===2?{vx:ux*4*pw,vz:uz*4*pw,y0:.05}:{})})}
// flames lick and flicker; a lamp goes out when what carries it is knocked down, wrecked or not built yet; a tank that drives into a lamp post flattens it
function lampTick(dt){const Q=LMP;if(!Q)return;const gl=TODS[todMode].glow;LMU.uLK.value=(gl>.9?1.9:1.05)*(.97+Math.sin(now()/130)*.02+Math.sin(now()/47)*.015);
  for(const l of Q.list)if(l.k==='fire'&&l.hx!=null&&!l.off&&!l.down&&camera.position.distanceToSquared(vp.set(l.hx,l.hy,l.hz))<(SMALL?85:130)**2&&Math.random()<dt*(SMALL?5:9))flame(l.hx+(Math.random()-.5)*.25,l.hy+.15,l.hz+(Math.random()-.5)*.25,.62,.34,0,1.5,0);
  lampHit(dt);Q.t-=dt;if(Q.t>0)return;Q.t=.3;let sig='';
  for(const l of Q.list){const o=l.on();l.off=!o||l.down;sig+=l.down?'2':o?'1':'0'}
  for(let s=0;s<4;s++)if(P[s]&&P[s].on)sig+=RALLY[s].x+','+RALLY[s].z+(P[s].dead||csOf(P[s])[8]>.45?'x':'');
  if(sig!==Q.sig){Q.sig=sig;lampDraw()}}
function setGfx(m){if(!GFX[m])return;gfxMode=m;try{localStorage.setItem('cephe_gfx',m)}catch(e){}const G=GFX[m];DPR0=DPR=Math.min(G.dpr[SMALL?0:1],devicePixelRatio||1);renderer.setPixelRatio(DPR);size();sun.castShadow=G.sh;sun.shadow.needsUpdate=true;frameCap=G.cap;drawSettings()}
// a new match with the same players: everyone's screen reloads straight into it
function bye(){dropMatch();SES.pause();setTimeout(()=>location.reload(),160)}
function restartWith(m){dropMatch();try{sessionStorage.setItem('cephe_auto',JSON.stringify({m,id:A.id}))}catch(e){}beat(true);SES.pause();setTimeout(()=>location.reload(),350)}
function newMatch(){const m={room:'r'+Math.random().toString(36).slice(2,12),players:A.players,duel:DUEL,tutorial:TUT,diff:DIFF,tod:todMode};say('yenimac',{m,by:ME.seat});tip(TL('Yeni maç başlıyor…','A new match is starting…'));restartWith(m)}
function onNewMatch(x){if(!x||!x.m||!Array.isArray(x.m.players)||!x.m.players.some(p=>p&&p.id===A.id)||typeof x.m.room!=='string')return;const by=clamp(num(x.by,0),0,3);
  tip((P[by]?P[by].name:'')+TL(' yeni maç başlattı',' started a new match'));restartWith({room:x.m.room.slice(0,40),players:x.m.players.slice(0,4),duel:!!x.m.duel,tutorial:false,tod:String(x.m.tod||'gun').slice(0,5)})}
let setSure=null;
function drawSettings(){const p=$('setP');if(p.hidden)return;
  $('setNew').textContent=setSure==='new'?TL('Emin misin? Başlat','Sure? Start it'):TL('Yeni maç (baştan)','New match (restart)');
  $('setQuit').textContent=setSure==='quit'?TL('Emin misin? Çık','Sure? Leave'):TL('Ana menüye dön','Back to main menu');
  for(const b of p.querySelectorAll('[data-g]'))b.classList.toggle('on',b.dataset.g===gfxMode);}
function mkSettings(){
  const p=$('setP'),open=on=>{p.hidden=!on;setSure=null;$('helpP').hidden=true;if(on){$('sesP').hidden=true;$('chatP').hidden=true}document.body.classList.toggle('chatting',on);drawSettings()};
  $('setB').onclick=()=>open(p.hidden);$('setX').onclick=()=>open(false);
  $('setNew').onclick=()=>{if(setSure!=='new'){setSure='new';drawSettings();return}open(false);newMatch()};
  $('setQuit').onclick=()=>{if(setSure!=='quit'){setSure='quit';drawSettings();return}beat(true);bye()};
  $('setSes').onclick=()=>{open(false);$('sesP').hidden=false};
  $('setHelp').onclick=()=>{p.hidden=true;$('helpP').hidden=false};$('helpX').onclick=()=>{$('helpP').hidden=true;document.body.classList.remove('chatting')};
  for(const b of p.querySelectorAll('[data-g]'))b.onclick=()=>setGfx(b.dataset.g);
  $('helpT').innerHTML='';const L=EN?[
   ['Camera','Drag with one finger to move, pinch to zoom. "My base" and "Whole map" jump the view.'],
   ['Defense','Pick a tower, then tap your own land. Tap a tower to upgrade or remove it.'],
   ['Army','Attack → train troops. They wait on the flagged field in front of your castle and heal there.'],
   ['Send','Army → Pick and send, then tap an enemy tower or castle, or draw a path with your finger.'],
   ['Select','Double-tap and drag a box round your units. Tap one unit to pick just that one.'],
   ['Lock on','With units picked, tap an enemy soldier, ship or submarine: they go for it. "To muster" pulls them back to heal.'],
   ['Missile','Missile → tap a spot, or tap an enemy unit and it follows it. The missile waits in the round silo on your keep roof: the doors open, it climbs out, and a new one is raised while the launcher reloads.'],
   ['Balloon','Twenty bombs hang in its basket; you can see one go with every drop. In close-up ▲ ▼ (or R / F) climb and sink it. Kills it makes anywhere, the middle too, pay you their bounty.'],
   ['Ships','Shipyard first, then Ship. Tap your ship and draw where it goes, or tap an enemy to fight it.'],
   ['Building the runway','It takes about 28 seconds. Your workers put up the hangar first; then its door rolls up and the machines drive out one after another, lay the strip and drive back in.'],
   ['Bridges to the centre','With four players a short stone bridge joins each land to the middle island. Shells, bombs and missiles bring it down, and then nobody marches across: raiders can still swim. Mend your own with the Bridge button: tap the fallen bridge, your workers build a timber one. If you do not, they do it by themselves for free after a minute. While your own bridge is down the gold of the centre cannot reach your castle.'],
   ['Who the guns fire at','Towers, castle marksmen, soldiers and balloons fire at every enemy that comes near, also one that has chased you home or is only passing through. A bomber flying low over marksmen is fired at too; it keeps clear of enemy guns by itself where it can.'],
   ['Bomber','Runway first, then Plane. It is built in the hangar at the head of your runway (the button counts down the seconds) and you have one at a time. With more than one enemy you are asked whom to bomb; drag the red bomb line over that base and turn it any way. It flies high over the open sea, wide of other castles, bombs the line, comes home and lands, then stands in front of its hangar, ready to go again. To fly it yourself: press “Fly it myself” when you choose the target, or, once it stands ready (a purple “Bomber ready” sign hangs over it), press “✈ Fly the bomber” or tap the plane. In close-up one press drops a whole stick of bombs; fly into the ground, a tree, a tower or a castle and it blows up.'],
   ['Cover','The tall keep in the middle of a castle is cover: marksmen and flak cannot hit what is behind it. Rockets climb over it and artillery fires over it.'],
   ['Time of day','Day, Evening or Night is picked on the start screen, before the match; online you only meet players who picked the same one: day with day, evening with evening, night with night. In a room with friends the one who opens it picks for all. It stays for the whole match. After dark fire baskets, road lamps, the hangar and a finished runway light the ground round them. A lamp post that a tank or a raider hits snaps, topples and goes out.'],
   ['Hangar and yard','Both can be hit by everything you have: ships, tanks, rockets, bombs, drones, foot soldiers. A burning hangar is close to falling. When it falls, the bomber inside goes with it and no plane can fly until it is mended under Build → Runway; a wrecked shipyard has to be built again before it can launch ships.'],
   ['Wrecks','Every vehicle breaks up in its own way, and what is left stays on the ground. A tank climbs over a wreck and crushes it, a raider rides over the low ones and shoves the light pieces aside.'],
   ['The sea','Two straits, north-west and south-east, join the bay to the ocean. The current comes in at one, runs through the channels round the middle island and leaves by the other.'],
   ['Drone','Cheap and fast: it flies low at whatever you send it to and blows up when it hits. It can also be locked onto an enemy balloon or drone. In close-up it hovers until you push: stick or W / S flies forward and back, A / D turns, ▲ ▼ or R / F climbs and sinks. It goes off when it hits something, or when you press the button.'],
   ['Raider','A fast hovercraft with twin machine guns. It goes anywhere on land or open sea, hits and runs; yours never turn back on their own (send a hurt one to the muster field to mend it). In close-up its guns turn wherever you look.'],
   ['Close-up','The Near – Far slider at the top right sets how close the camera sits behind your unit; your choice is remembered.'],
   ['Tank','The dearest thing on the ground and slow, but it shells towers, castles and soldiers from long range. Its armour is thick in front and thin behind: send Raiders round to its back, where every hit does twice the harm of one in front. It knocks trees down the way it hits them; run over again, the trunk breaks into lengths and stays there. It snaps flag poles, climbs onto rocks and breaks them soon after, and it wades a little way into shallow water.'],
   ['Careful','Bombs, shells and drone blasts hurt everything under them, on any land, in the middle and on the bridges: your own troops, towers, runway and shipyard too. Nothing on the map mends itself: craters, tracks, felled trees and broken poles stay.'],
   ['Centre','The island in the middle holds the gold ring: troops standing in it with no enemy among them earn gold. Low sandbars join it to every island, so soldiers walk there.'],
   ['Coming home','When a target falls, troops march back to your muster field and wait for orders. They bring no gold.'],
   ['Gold','Gold does not drip in. Like chess, you start with a war chest and take more only from the enemy: every enemy soldier you cut down, half the worth of every tower you knock flat, gold for every blow on his castle, and a big bonus for bringing it down. Spend wisely: an empty treasury with no army left gets only a small war grant.'],
   ['Credits','Character and tower models: KayKit (CC0). 3D engine: three.js (MIT). Everything else, sounds included, is made in the game\'s own code.'],
   ['Computer','Against the computer you pick Rookie, Captain, General or Marshal. The harder ones think faster, take more from every capture and come for you first; Marshals team up against you.']]:[
   ['Kamera','Bir parmakla kaydır, iki parmakla yakınlaştır. Sağdaki ⟲ ⟳ düğmeleri haritayı döndürür.'],
   ['Savunma','Bir kule seç, sonra kendi toprağına dokun. Kuleye dokunup yükseltebilir ya da silebilirsin.'],
   ['Ordu','Saldırı → asker eğit. Askerler kalenin önündeki bayraklı alanda bekler ve orada iyileşir.'],
   ['Gönder','Ordu → Seç ve gönder, sonra düşman kulesine ya da kalesine dokun ya da parmağınla yol çiz.'],
   ['Seçmek','Çift dokunup sürükleyerek birliklerinin etrafına kare çiz. Tek birliğe dokunursan sadece onu seçersin.'],
   ['Kilitlen','Birlik seçiliyken düşman askerine, gemisine ya da denizaltısına dokun: ona saldırırlar. "Birliğe dön" geri çekip iyileştirir.'],
   ['Füze','Füze → bir yere ya da düşman birliğine dokun; birliğe dokunursan peşinden gider. Füze kalenin tepesindeki yuvarlak siloda bekler: kapaklar açılır, füze çıkıp gider, sistem dolarken yenisi aşağıdan yükselir.'],
   ['Balon','Sepetinde 20 bomba asılı; her atışta biri eksilir, görürsün. Yakın bakışta ▲ ▼ (ya da R / F) ile yükselir, alçalır. Nerede öldürürse öldürsün, ortada bile, ödülü sana gelir.'],
   ['Gemi','Önce Tersane, sonra Gemi. Gemine dokunup yol çiz ya da bir düşmana dokunup onunla savaştır.'],
   ['Pist yapımı','Yaklaşık 28 saniye sürer. İşçiler önce hangarı kurar; sonra kapısı açılır, araçlar sırayla çıkar, pisti serer ve hangara geri döner.'],
   ['Orta ada köprüleri','4 kişilik oyunda her adayı orta adaya kısa bir taş köprü bağlar. Top, bomba ve füze bu köprüyü yıkar; yıkılınca yürüyen birlikler geçemez, Akıncı yüzerek geçebilir. Kendi köprünü Köprü düğmesiyle onar: yıkık köprüye dokun, işçiler tahta köprü kurar. Onarmazsan bir dakika sonra kendiliğinden, bedava onarırlar. Kendi köprün yıkıkken merkezin altını kalene ulaşamaz.'],
   ['Kim kime ateş eder','Kuleler, kale nişancıları, askerler ve balonlar yakına gelen her düşmana ateş eder; seni kovalayıp gelene ya da sadece geçene de. Alçaktan geçen uçağa nişancılar da ateş eder; uçak düşman silahlarından elinden geldiğince uzak uçar.'],
   ['Uçak','Önce Pist, sonra Uçak. Pistinin başındaki hangarda yapılır (düğme kaç saniye kaldığını sayar) ve aynı anda tek uçağın olur. Birden çok düşman varsa kimi bombalayacağın sorulur; kırmızı bomba hattını o üssün üstünde sürükle, istediğin yöne çevir. Uçak yüksekten, açık denizin üstünden, başka kalelerin uzağından gider, hattı bombalar, döner, piste iner ve hangarının önünde yeniden hazır bekler. Kendin uçurmak için: hedefi seçerken “Kendim uçururum”a bas ya da uçak hazır beklerken (üstünde mor “Uçak hazır” yazısı durur) “✈ Uçağı uçur” düğmesine bas veya uçağa dokun. Yakın bakışta bir basış bütün bomba dizisini art arda bırakır; yere, ağaca, kuleye ya da kaleye çarparsan uçak patlar.'],
   ['Siper','Kalenin ortasındaki yüksek kule siperdir: arkasında kalanı okçu ve uçaksavar vuramaz. Roketatar füzesini kulenin üstünden aşırır, topçu da üstünden atar.'],
   ['Gün saati','Gündüz, Akşam ya da Gece giriş ekranında, maç başlamadan seçilir. İnternette sadece seninle aynı seçimi yapanlarla eşleşirsin: gündüz gündüzle, akşam akşamla, gece geceyle. Arkadaş odasında odayı kuran herkes için seçer. Maç boyunca değişmez. Karanlıkta ateş sepetleri, yol lambaları, hangar ve biten pist çevresindeki yeri aydınlatır. Tankın ya da Akıncının çarptığı lamba kırılır, devrilir ve söner.'],
   ['Hangar ve tersane','İkisi de her silahla vurulur: gemi, tank, füze, bomba, drone, asker. Hangar duman çıkarıyorsa yıkılmak üzeredir. Yıkılınca içindeki uçak da gider ve Yapı → Pist ile onarılana kadar uçak kalkamaz. Yıkılan tersane yeniden kurulmadan gemi indiremez.'],
   ['Enkaz','Her araç her seferinde başka türlü parçalanır, kalanı yerde durur. Tank enkazın üstüne tırmanıp onu ezer; Akıncı alçak olanların üstünden geçer, hafif parçaları kenara iter.'],
   ['Deniz','Koy, kuzeybatıdan ve güneydoğudan iki boğazla okyanusa bağlı. Akıntı birinden girer, kanallardan ve orta adanın çevresinden geçip öbüründen çıkar.'],
   ['Drone','Ucuz ve hızlı: neye gönderirsen alçaktan ona uçar, çarpınca patlar. Düşman balonuna ya da drone’una da kilitlenir. Yakın bakışta sen itmedikçe havada durur: çubuk ya da W / S ileri geri uçurur, A / D döndürür, ▲ ▼ ya da R / F yükseltir alçaltır. Bir şeye çarpınca ya da düğmeye basınca patlar.'],
   ['Akıncı','Çift makineli tüfekli hızlı hava yastıklı araç. Karada da açık denizde de her yere gider, vurup kaçar; senin Akıncıların sen göndermedikçe geri dönmez (yaralıysa birlik alanına gönderip iyileştirebilirsin). Yakın bakışta silahı nereye bakarsan oraya döner.'],
   ['Yakın bakış','Sağ üstteki Yakın – Uzak çubuğuyla kameranın birliğe ne kadar yakın duracağını seçersin; seçimin hatırlanır.'],
   ['Tank','Yerdeki en pahalı birlik ve yavaş ama uzun menzilden ateş eder: kuleleri, kaleyi ve askerleri vurur. Zırhı önden kalın, arkadan incedir: Akıncılarla arkasına dolan, arkadan gelen her vuruş önden gelenin iki katı zarar verir. Ağaçları çarptığı yöne devirir; üstünden bir daha geçince gövde parçalara ayrılır ve yerde kalır, bayrak direklerini kırar, kayaya çıkar ve az sonra kırar, sığ suya biraz girer.'],
   ['Dikkat','Bombalar, top mermileri ve drone patlamaları nerede olursa olsun (orta ada ve köprüler dahil) altındaki her şeye zarar verir: senin askerlerine, kulelerine, pistine ve tersanene de. Haritada hiçbir şey kendiliğinden düzelmez: çukurlar, izler, devrik ağaçlar ve kırık direkler kalır.'],
   ['Merkez','Ortadaki adada altın halkası var: içinde düşmansız duran askerlerin altın kazandırır. Ada her üsse alçak kum dillerle bağlı, askerler yürüyerek gider.'],
   ['Dönüş','Hedef düşünce askerler birlik alanına döner ve emir bekler. Para getirmezler.'],
   ['Altın','Altın kendiliğinden gelmez. Satrançtaki gibi elindeki hazineyle başlarsın, fazlasını sadece düşmandan alırsın: öldürdüğün her düşman askeri, yıktığın her kulenin yarı değeri, kalesine vurduğun her darbe ve kaleyi yıkınca büyük ödül. Dikkatli harca: hazinesi boş ve ordusu kalmayan tarafa sadece küçük bir savaş yardımı gelir.'],
   ['Emeği geçenler','Karakter ve kule modelleri: KayKit (CC0). 3D motoru: three.js (MIT). Sesler dahil geri kalan her şey oyunun kendi kodunda yapıldı.'],
   ['Yapay zeka','Yapay zekaya karşı Acemi Er, Yüzbaşı, General ya da Mareşal seçersin. Zor olanlar daha hızlı düşünür, her ganimetten daha çok alır ve önce sana gelir; Mareşaller sana karşı birleşir.']];
  for(const[h,t]of L){const d=document.createElement('div'),b=document.createElement('b');b.textContent=h+': ';d.append(b,document.createTextNode(t));$('helpT').append(d)}
  $('setP').append($('bSes'));$('bSes').hidden=true}
// ---------- chat ----------
// everyone, your allies only, or one player in private; plain text, kept short
let chatN=0,chatLast=0;
function chatTargets(){const sel=$('chatTo'),cur=sel.value;sel.textContent='';const opt=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;sel.append(o)};
  opt('all',TL('Herkese','Everyone'));if(P.some(D=>D.on&&D!==ME&&allied(D.seat,ME.seat)))opt('ally',TL('İttifaka','Allies'));
  for(const D of P)if(D.on&&D!==ME&&!D.bot)opt(String(D.seat),TL('Özel: ','Private: ')+D.name);
  if([...sel.options].some(o=>o.value===cur))sel.value=cur}
function chatShow(from,to,txt,sys){const log=$('chatLog'),d=document.createElement('div');
  if(sys){d.className='sys';d.textContent=txt}
  else{const n=document.createElement('b');n.style.color=TEAM[from];n.textContent=(P[from]?P[from].name:'?')+(to==='ally'?TL(' (ittifak)',' (allies)'):typeof to==='number'?(from===ME.seat?' → '+(P[to]?P[to].name:'?'):TL(' (özel)',' (private)')):'')+': ';d.append(n,document.createTextNode(txt))}
  log.append(d);while(log.children.length>60)log.firstChild.remove();log.scrollTop=log.scrollHeight;
  if($('chatP').hidden&&!sys&&from!==ME.seat){chatN++;chatBadge();tip((P[from]?P[from].name:'')+': '+txt.slice(0,60))}}
function chatBadge(){const b=$('chatB');let i=b.querySelector('i');if(!chatN){if(i)i.remove();return}if(!i){i=document.createElement('i');b.append(i)}i.textContent=chatN>9?'9+':chatN}
function chatSend(){const inp=$('chatIn'),txt=inp.value.replace(/\s+/g,' ').trim().slice(0,120);if(!txt)return;const t=now();if(t-chatLast<700)return;chatLast=t;inp.value='';
  const v=$('chatTo').value,to=v==='all'||v==='ally'?v:clamp(num(+v,-1),-1,3);if(to===-1)return;
  chatShow(ME.seat,to,txt);if(P.every(p=>!p.on||p===ME||p.bot))chatShow(0,0,TL('(Yapay zekalar sohbete katılmaz)','(Computer players do not chat)'),true);else say('chat',{from:ME.seat,to,txt})}
function onChat(m){if(!m||typeof m.txt!=='string')return;const from=clamp(num(m.from,-1),-1,3);if(from<0||!P[from]||!P[from].on||from===ME.seat)return;const txt=m.txt.replace(/\s+/g,' ').trim().slice(0,120);if(!txt)return;
  const to=m.to==='all'||m.to==='ally'?m.to:num(m.to,-1);
  if(to==='ally'&&!allied(from,ME.seat))return;if(typeof to==='number'&&to!==ME.seat)return;chatShow(from,to,txt)}
function mkChat(){
  const chatOpen=on=>{const p=$('chatP');p.hidden=!on;document.body.classList.toggle('chatting',on);if(on){chatTargets();chatN=0;chatBadge();const l=$('chatLog');l.scrollTop=l.scrollHeight}else $('chatIn').blur()};
  $('chatB').onclick=()=>chatOpen($('chatP').hidden);$('chatX').onclick=()=>chatOpen(false);
  $('chatGo').onclick=chatSend;$('chatIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();chatSend()}if(e.key==='Escape')chatOpen(false)});
  for(const ev of['pointerdown','touchstart','wheel'])$('chatP').addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  chatShow(0,0,TL('Sohbet: herkese, ittifakına ya da bir oyuncuya özel yazabilirsin.','Chat: write to everyone, your allies, or one player in private.'),true)}
// ---------- button pictures ----------
// every tower and soldier button shows the real model, drawn once in your colour by a small separate renderer;
// buildings and tools get a drawn icon. A picture says at a glance what a word has to be read for.
const SVGI=(body,bg='#2c3a4e')=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>${body}</svg>`);
const ICONS={
  kopru:SVGI('<path d="M2 46h60v6H2z" fill="#3b6fa0"/><path d="M4 49c6-3 10 3 16 0s10 3 16 0 10 3 16 0 6 2 8 1" stroke="#9fd3f5" stroke-width="2" fill="none"/><path d="M6 38h52v6H6z" fill="#8a5a33"/><path d="M6 38c8-14 44-14 52 0" stroke="#c9873f" stroke-width="4" fill="none"/><path d="M14 38v-9M23 38v-13M32 38v-14M41 38v-13M50 38v-9" stroke="#c9873f" stroke-width="2.4"/><path d="M8 44h6v6H8zM50 44h6v6h-6z" fill="#6a4426"/>'),
  tersane:SVGI('<path d="M0 46h64v18H0z" fill="#2f6696"/><path d="M4 50c6-3 10 3 16 0s10 3 16 0 10 3 16 0 6 2 10 0" stroke="#a6d8f7" stroke-width="2" fill="none"/><path d="M10 44h44l-6 8H16z" fill="#5a6470"/><path d="M18 44V30h22v14z" fill="#8b949c"/><path d="M28 30V20h8v10z" fill="#6c757d"/><path d="M44 18v26M44 18l12 6" stroke="#c9873f" stroke-width="3"/><path d="M56 24v10" stroke="#ddd" stroke-width="1.5"/><path d="M53 34h6v4h-6z" fill="#e0a640"/>'),
  pist:SVGI('<path d="M18 2h28l8 60H10z" fill="#4c5257"/><path d="M32 8v8M32 22v8M32 36v8M32 50v8" stroke="#f2f2f2" stroke-width="2.6"/><path d="M20 58h24" stroke="#f2c84a" stroke-width="2"/><g transform="translate(32 26) rotate(0)"><path d="M0-14l3 10 15 6v3L3 3v8l5 3v2l-8-2-8 2v-2l5-3V3l-15 2V2l15-6z" fill="#dfe6ea" stroke="#3d4448" stroke-width="1"/></g>'),
  fuzeS:SVGI('<path d="M8 54h48v6H8z" fill="#5d6166"/><path d="M14 54l8-16h20l8 16z" fill="#7d858c"/><g transform="rotate(-30 32 34)"><path d="M28 6c4-4 8 0 8 4v26h-8V10c0-2 0-3 0-4z" fill="#eceff1"/><path d="M28 10c0-6 8-6 8 0" fill="#d23b2b"/><path d="M28 30l-5 8h5zM36 30l5 8h-5z" fill="#d23b2b"/><path d="M29 38h6l-3 8z" fill="#ffb347"/></g>'),
  sil:SVGI('<path d="M14 50l22-22 6 6-22 22H14z" fill="#8a5a33"/><path d="M34 10c10-2 18 4 20 12l-10-2-6 6-6-6z" fill="#c4cad0" stroke="#5e656b" stroke-width="1.5"/><path d="M6 58h20" stroke="#d9c8a6" stroke-width="3"/><path d="M40 44l14 14M54 44L40 58" stroke="#ff7a5a" stroke-width="4" stroke-linecap="round"/>'),
  sec:SVGI('<rect x="8" y="12" width="44" height="36" rx="3" fill="#ffd98a" fill-opacity=".14" stroke="#ffd98a" stroke-width="3" stroke-dasharray="6 4"/><circle cx="22" cy="30" r="5" fill="#e8a33a"/><circle cx="34" cy="26" r="5" fill="#e8a33a"/><circle cx="38" cy="38" r="5" fill="#e8a33a"/><path d="M46 40l12 12-5 1 3 6-3 1-3-6-4 3z" fill="#fff" stroke="#222" stroke-width="1.2"/>'),
  birlik:SVGI('<path d="M14 58V10" stroke="#8a5a33" stroke-width="3"/><path d="M15 11h26l-6 7 6 7H15z" fill="#e8a33a"/><circle cx="34" cy="46" r="5" fill="#cfd5da"/><path d="M28 60c0-6 12-6 12 0z" fill="#9aa3aa"/><circle cx="48" cy="44" r="5" fill="#cfd5da"/><path d="M42 58c0-6 12-6 12 0z" fill="#9aa3aa"/><path d="M50 26l6 18" stroke="#c4cad0" stroke-width="2"/>'),
  ittifak:SVGI('<path d="M6 30l12-10 10 6 8-6 10 2 12 10-14 14-8 2-12-4z" fill="#e7b98a" stroke="#6e4a2c" stroke-width="1.6"/><path d="M24 34l6 5M30 30l7 6M36 28l6 5" stroke="#6e4a2c" stroke-width="1.6"/>'),
  ortak:SVGI('<path d="M10 54L44 14M54 54L20 14" stroke="#c4cad0" stroke-width="4" stroke-linecap="round"/><path d="M40 12l8-4-2 8zM24 12l-8-4 2 8z" fill="#c4cad0"/><path d="M8 50l6 6M50 56l6-6" stroke="#8a5a33" stroke-width="5" stroke-linecap="round"/><circle cx="32" cy="34" r="6" fill="#e8a33a"/>')};
function makeIcons(){
  let R;try{const c=document.createElement('canvas');c.width=c.height=144;R=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true,preserveDrawingBuffer:true});R.toneMapping=THREE.NeutralToneMapping;R.toneMappingExposure=1.3;R.setClearColor(0,0)}catch(e){return{}}
  const S=new THREE.Scene();S.add(new THREE.HemisphereLight('#fff7e8','#9a8a74',2.1));{const F=new THREE.DirectionalLight('#ffffff',1.1);F.position.set(0,1.5,9);S.add(F)}     // bright from the front too, so the dark bases of the guns still read on a dark button
  const L=new THREE.DirectionalLight('#fff3dd',2.6);L.position.set(5,9,7);S.add(L);const L2=new THREE.DirectionalLight('#bcd4ff',.8);L2.position.set(-6,3,-4);S.add(L2);
  const cam=new THREE.PerspectiveCamera(28,1,.1,500),out={},col=TEAM[ME.seat],mats=new Map(),team=new THREE.MeshStandardMaterial({color:col,roughness:.6});
  const mat=c=>{const k=c||col;let m=mats.get(k);if(!m){m=new THREE.MeshStandardMaterial({color:k,roughness:.65,metalness:.05});mats.set(k,m)}return m};
  const shoot=(o,yaw=-.65,pitch=.42)=>{S.add(o);o.rotation.y=yaw;o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o),c=b.getCenter(new THREE.Vector3()),z=b.getSize(new THREE.Vector3()),r=Math.max(z.y*Math.cos(pitch)*1.04+Math.hypot(z.x,z.z)*Math.sin(pitch)*.45,Math.hypot(z.x,z.z)*.78)/2;
    const d=r/Math.tan(THREE.MathUtils.degToRad(14))*1.08;cam.position.set(c.x,c.y+Math.sin(pitch)*d,c.z+Math.cos(pitch)*d);cam.lookAt(c);R.render(S,cam);S.remove(o);return R.domElement.toDataURL()};
  for(const k of UKEYS){if(!PARTS[k])continue;try{const g=new THREE.Group();for(const[geo,c]of PARTS[k])g.add(new THREE.Mesh(geo,mat(c)));out[k]=shoot(g,k==='ucak'||k==='gemi'||k==='denizalti'?-.9:-.65,k==='balon'?.2:.42)}catch(e){}}
  for(const k of TKEYS){if(k==='duvar')continue;try{const t={type:k,lvl:2,owner:-1},g=new THREE.Group(),hg=new THREE.Group();buildTower(g,t,TEAM_W,HEAD[k]?hg:null);
      let o=g;if(KKT&&HEAD[k]){const sy=(k==='hava'||k==='roket'?.5:1)*1.18;o=new THREE.Group();let kg0=KKT;if(k==='ok'){kg0=KKT.clone();const tm=kg0.attributes.aTeam,ps=kg0.attributes.position;for(let i=0;i<tm.count;i++)if(tm.getX(i)>.5)ps.setXYZ(i,0,.01,0)}const m=new THREE.Mesh(kg0,new THREE.MeshStandardMaterial({map:KKM.map,roughness:.8}));m.scale.set(1,sy,1);o.add(m);
        hg.updateMatrixWorld(true);const b0=new THREE.Box3().setFromObject(hg),w=Math.max(b0.max.x-b0.min.x,b0.max.z-b0.min.z);hg.scale.setScalar(Math.min(1,3.6/w));hg.updateMatrixWorld(true);const bb=new THREE.Box3().setFromObject(hg);hg.position.y+=KKT.boundingBox.max.y*sy-(k==='ok'?bb.min.y+.1:bb.min.y)-(k==='ok'?.35:.15);if(k!=='ok')o.add(hg);if(k==='ok'){const dg=towerDeco(k,1,TEAM_W,KKT.boundingBox,sy);if(dg)o.add(dg)}}
      else if(HEAD[k])g.add(hg);
      const tmp=[];o.traverse(q=>{if(q.material===TEAM_W)q.material=team;else if(q.isMesh&&q.material&&q.material.isMeshStandardMaterial){const m=q.material.clone();m.emissive=new THREE.Color('#3a3733');tmp.push(m);q.material=m}});out[k]=shoot(o,-.6,.5);for(const m of tmp)m.dispose()}catch(e){}}     // the dark iron of a gun base is lifted a little, so it reads on the dark button
  R.dispose();try{R.forceContextLoss()}catch(e){}for(const m of mats.values())m.dispose();team.dispose();return out}
// a button label rewritten as the game goes: only when the words change, and its picture (if it has one) stays in front
function setLbl(b,h){if(b.dataset.lb===h)return;b.dataset.lb=h;const ic=b.querySelector('i.ic');if(b.closest('#actBox')&&ic){const t=b.querySelector('span.tx');if(t){t.innerHTML=h;return}}b.innerHTML=h;if(ic){if(b.closest('#actBox')){const w=document.createElement('span');w.className='tx';w.append(...b.childNodes);b.append(w)}b.prepend(ic)}}
let PICS=null;
// the pictures are drawn once with a small second renderer; a phone busy with the game can refuse it now and then, leaving buttons bare:
// then they are drawn again a little later, and every button gets its picture back
let picTry=0,picWait=0;
const texReady=()=>!!(KKT&&KKM&&KKM.map&&KKM.map.image&&KKM.map.image.width>0&&KKM.map.image.complete!==false);
function icon3d(){if(!texReady()&&++picWait<60){setTimeout(icon3d,300);return}
  let p={};try{p=makeIcons()}catch(e){console.warn(e)}
  if(p&&p.koc&&p.ok&&p.top){Object.assign(PICS,p);for(const i of document.querySelectorAll('i.ic[data-pk]')){const src=PICS[i.dataset.pk];if(src)i.style.backgroundImage=`url("${src}")`}}
  else if(++picTry<=6)setTimeout(icon3d,2000*picTry)}
function iconize(){if(!PICS){PICS=Object.assign({},ICONS);setInterval(iconize,500);icon3d()}const P2=PICS;     // buttons whose label is rewritten as the game goes get their picture back at once
  const put=(b,src,pk)=>{if(!b||!src||b.querySelector('i.ic'))return;const i=document.createElement('i');i.className='ic';i.style.backgroundImage=`url("${src}")`;if(pk)i.dataset.pk=pk;if(b.closest('#actBox')){const w=document.createElement('span');w.className='tx';w.append(...b.childNodes);b.append(w)}b.prepend(i);b.classList.add('pic')};
  for(const b of document.querySelectorAll('#gDef [data-k],#gAtk [data-k],#gYap [data-k],#actBox [data-k]'))put(b,P2[b.dataset.k],b.dataset.k);
  put($('bTersane'),P2.tersane,'tersane');put($('bPist'),P2.pist,'pist');put($('bFuzeS'),P2.fuzeS,'fuzeS');put($('bSec'),P2.sec);put($('bBirlik'),P2.birlik);put($('bAlly'),P2.ittifak);put($('bJoin'),P2.ortak)}
// ---------- hud ----------
function setTarget(s){target=s;for(const b of $('gTgt').querySelectorAll('button'))b.classList.toggle('on',+b.dataset.s===s);if(s!=null)tip(TL('Hedef: ','Target: ')+P[s].name)}
function anyFoe(){const c=castlePos(ME.seat),f=P.filter(p=>p.on&&!p.dead&&p!==ME&&!allied(p.seat,ME.seat)).sort((a,b)=>{const A=castlePos(a.seat),B=castlePos(b.seat);return Math.hypot(A.x-c.x,A.z-c.z)-Math.hypot(B.x-c.x,B.z-c.z)});return f.length?f[0].seat:null}
function liveTarget(){if(target!=null&&!P[target].dead)return target;const f=P.find(p=>p.on&&!p.dead&&!allied(p.seat,ME.seat));setTarget(f?f.seat:null);return target}
// Erase, Select and Army: a small column low on the right, by the thumb
function actBox(){let o=$('actBox');if(!o){o=document.createElement('div');o.id='actBox';$('hud').append(o)}return o}
function actPos(){const a=$('actBox'),b=$('bar');if(!a||!b)return;let top=1e9;if(document.body.dataset.tab)for(const e of b.children)if(e.id!=='tabs'&&e.offsetParent){const r=e.getBoundingClientRect();if(r.width&&r.right>a.getBoundingClientRect().left-4)top=Math.min(top,r.top)}const v=top<1e9?(innerHeight-top+6)+'px':'';if(a.style.bottom!==v)a.style.bottom=v}
setInterval(actPos,250);     // an open menu panel pushes the column up out of its way
function toggleHud(){const off=document.body.classList.toggle('nohud'),E=$('eye');E.textContent=off?'🙈':'👁';if(off){document.body.append(E);E.classList.add('float')}else{E.classList.remove('float');$('tools').append(E)}}     // the eye leaves the hidden panel so it can always bring the screen back
let moneyShown=null;
// a tip may carry {au}: the gold coin
function tip(m){const el=$('tip');el.textContent='';String(m).split('{au}').forEach((t,i)=>{if(i){const c=document.createElement('i');c.className='au';el.append(c)}el.append(t)});el.hidden=false;tipT=3}
function setBuild(k){if(k&&!TUT&&k!==build){const c=k==='kopru'?BRIDGE_COST:TOWERS[k]?TOWERS[k].cost:0;if(c&&ME.money<c){tip(EN?`Not enough gold: ${c} needed`:`Altının yetmiyor: ${c} {au} gerekli`);return}}if(k&&aim)setAim(null);build=k;for(const b of document.querySelectorAll('#gDef button,#gYap button,#actBox [data-k]'))b.classList.toggle('on',b.dataset.k===k);ring.visible=false;if(k){pick(null);tip(k==='kopru'?(DUEL&&DBR.some(b=>b.down)?(EN?`Bridge: tap the river, or tap a fallen stone bridge to rebuild it (${DBR_FIX} gold)`:`Köprü: nehrin üstüne dokun ya da yıkık taş köprüye dokunup onar (${DBR_FIX} {au})`):fountainDown?(EN?`Bridge: tap the river. Tap the middle to repair the plaza (${PLAZA_COST} gold)`:`Köprü: nehrin üstüne dokun. Yıkık meydanı onarmak için ortaya dokun (${PLAZA_COST} {au})`):TL('Köprü: nehrin üstünde bir yere dokun','Bridge: tap a spot on the river')):k==='sil'?TL('Silmek için yapılara dokun veya üstünden sürükle. Altının yarısı geri gelir.','Tap or drag over buildings to remove them. You get half back.'):k==='duvar'?TL('Parmağını veya fareyi sürükleyerek sıra sıra duvar çek','Drag to lay a line of walls'):TOWERS[k].ad+TL(': yerleştirmek için kendi bölgene dokun',': tap your area to place it'))}}
function mkHud(){
  $('money').innerHTML='<span id="monV"></span><small id="midS" hidden></small>';$('money').onclick=()=>{if(!midOn())return;view.tx=MID.x;view.tz=MID.z;view.td=Math.min(view.td,120);tip(TL('Altın halkadaki merkez: askerlerin orada durdukça altın kazanırsın.','The golden ring in the centre: gold flows while your soldiers stand in it.'))};
  for(const k of TKEYS){if(k==='duvar')continue;const b=document.createElement('button');b.dataset.k=k;b.innerHTML=(EN?`${TOWERS[k].kisa}<small>${TOWERS[k].cost}<i class="au"></i></small>`:`${TOWERS[k].kisa}<small>${TOWERS[k].cost}<i class="au"></i></small>`);b.title=k==='roket'?TL('Güdümlü roket atar: uçağa, balona ve füzeye kilitlenir','Fires guided rockets: locks onto planes, balloons and missiles'):k==='hava'?TL('Balon, füze ve uçakları vurur','Shoots balloons, missiles and planes'):k==='top'?TL('Yerdeki askerleri ve uzaktaki savaş gemilerini vurur','Hits ground troops and distant warships'):TL('Yerdeki ve sudaki askerleri vurur','Hits troops on land and in water');b.onclick=()=>setBuild(build===k?null:k);$('gDef').append(b)}
  {const b=document.createElement('button');b.dataset.k='sil';b.innerHTML=TL('Sil<small>işçi söker</small>','Erase<small>workers</small>');b.onclick=()=>setBuild(build==='sil'?null:'sil');$('gDef').append(b)}
  {const b=document.createElement('button');b.dataset.k='kopru';b.title=TL('Nehrin üstüne köprü kurar. Füzeyle yıkılabilir.','Builds a bridge over the river. Missiles can destroy it.');b.innerHTML=(EN?`Bridge<small>${BRIDGE_COST}<i class="au"></i></small>`:`Köprü<small>${BRIDGE_COST}<i class="au"></i></small>`);b.onclick=()=>setBuild(build==='kopru'?null:'kopru');$('gDef').append(b)}
  {const b=document.createElement('button');b.id='bTersane';b.title=TL('Limana tersane kurar. Gemi ve denizaltı yapmak için gerekir.','Builds a shipyard at your dock. Needed for ships and submarines.');b.onclick=()=>{if(ME.ysState===2){tip(TL('Tersane hazır','Shipyard ready'));return}if(ME.ysState===1){tip(TL('Tersane yapılıyor','Shipyard under construction'));return}if(buildYard(ME)){tip((EN?`Building shipyard: ${YARD_T} s`:`Tersane yapılıyor: ${YARD_T} sn`));view.tx=DOCK[ME.seat].land.x;view.tz=DOCK[ME.seat].land.z;view.td=Math.min(view.td,110)}else tip(TL('Altının yetmiyor','Not enough gold'))};if(KARA)b.style.display='none';$('gDef').append(b)}
  {const b=document.createElement('button');b.id='bFuzeS';b.title=TL('Kalenin tepesine füze rampası kurar. Füze atmak için gerekir.','Puts a missile launcher on the keep roof. Needed to fire missiles.');b.onclick=()=>{if(ME.msState===2){tip(TL('Füze sistemi hazır','Missile system ready'));return}if(ME.msState===1){tip(TL('Füze sistemi kuruluyor','Missile system is being built'));return}if(buildMissileSys(ME)){tip(TL('İşçiler füze sistemini kuruyor','Workers are building the missile system'));const c=castlePos(ME.seat);view.tx=c.x;view.tz=c.z;view.td=Math.min(view.td,90)}else tip(TL('Altının yetmiyor','Not enough gold'))};$('gDef').append(b)}
  {const b=document.createElement('button');b.id='bPist';b.title=TL('Üssündeki ayrılmış alana pist yapar. Uçak göndermek için gerekir.','Builds a runway on your reserved strip. Needed to send planes.');b.onclick=()=>{if(!RWY[ME.seat]){tip(TL('Bu üste pist alanı yok','This base has no runway site'));return}if(ME.rwState===2){if(ME.rwFix){tip(TL('Pist onarılıyor','Runway is being repaired'));return}if(!rwNeed(ME)){tip(TL('Pist ve hangar sağlam','Runway and hangar are fine'));return}if(repairRunway(ME)){tip(TL('İşçiler pisti onarmaya gidiyor','Workers are going to repair the runway'));view.tx=RWY[ME.seat].c.x;view.tz=RWY[ME.seat].c.z}else tip(TL('Altının yetmiyor','Not enough gold'));return}if(ME.rwState===1){tip(TL('Pist yapılıyor','Runway under construction'));return}if(buildRunway(ME)){tip((EN?`Building runway: ${RUNWAY_T} s`:`Pist yapılıyor: ${RUNWAY_T} sn`));view.tx=RWY[ME.seat].c.x;view.tz=RWY[ME.seat].c.z;view.td=Math.min(view.td,120)}else tip(TL('Altının yetmiyor','Not enough gold'))};$('gDef').append(b)}
  for(const k of BUY){const b=document.createElement('button');b.dataset.k=k;b.innerHTML=(EN?`${UNITS[k].kisa||UNITS[k].ad.split(' ').pop()}<small>${UNITS[k].cost}<i class="au"></i></small>`:`${UNITS[k].kisa||UNITS[k].ad.split(' ').pop()}<small>${UNITS[k].cost}<i class="au"></i></small>`);
    b.title=k==='gemi'?TL('Tersanede 20 saniyede yapılır, sonra limanda bekler. Gemiye dokunup yol çiz: düşmana dokunursan oraya menzili yetince ateş eder, boş denize dokunursan orada bekler. Düşman gemisini görünce savaşır.','Built in the shipyard in 20 s, then waits at the dock. Tap it and draw a path: tap an enemy to shell it once in range, or open sea to wait there. Fights enemy ships it meets.'):k==='ucak'?TL('Önce düşman üssünün üstündeki 1-6 hatlardan birini seç. Uçak yapılır, kendi kalkar, o hattı bombalar ve döner.','Pick one of the runs 1-6 over the enemy base. The bomber is built, takes off by itself, bombs that run and flies home.'):POP[k]?(EN?`Trained in ${TRAIN[k]} s, then waits on your muster field. Army → pick how many, then draw a path or tap a target.`:`${TRAIN[k]} saniyede eğitilir, sonra birlik alanında bekler. Birlik → kaç tane gideceğini seç, sonra yol çiz ya da hedefe dokun.`):{deniz:TL('Tersanede 16 saniyede hazırlanır. Denizden dolanır, üssün arkasından taramalı silahlı 10 balık adam çıkarır.','Ready in the shipyard in 16 s. Sails around and lands 10 armed frogmen behind the base.'),kara:TL('Yoldan gider. Rota çizersen o yoldan gider.','Follows the road, or your drawn route.'),su:TL('Sudan kestirme gider. Rota çizersen o yoldan gider.','Takes a shortcut through water, or your drawn route.'),hava:TL('Uçar, kuleleri bombalar. Düşerken düştüğü yere hasar verir.','Flies over and bombs towers. Damages where it crashes.'),fuze:TL('Haritada seçtiğin yere gider. Sadece uçaksavar düşürür. Önce Füze Sistemi kurulmalı.','Flies to the spot you pick. Only air defense can stop it.')}[UNITS[k].yol];
    b.onclick=()=>{if(k==='fuze'){if(ME.msState!==2){tip(TL('Önce Yapı → Füze Sistemi kur','First build Build → Missile system'));return}if(ME.fcd>0){tip(EN?`Missile reloading: ${Math.ceil(ME.fcd)} s`:`Füze dolduruluyor: ${Math.ceil(ME.fcd)} sn`);return}setAim(aim==='fuze'?null:'fuze');return}
      if(POP[k]){trainBuy(k);return}
      const to=target!=null&&!P[target].dead&&!allied(ME.seat,target)?target:anyFoe();if(to==null)return;     // no chosen target needed: ships wait at the dock, the bomber asks for its run
      if(k==='denizalti'||k==='gemi'){if(ME.ysState!==2){tip(ME.ysState===1?TL('Tersane yapılıyor, biraz bekle','Shipyard is being built, wait a bit'):TL('Önce tersane yap (Yapı → Tersane)','Build a shipyard first (Build → Shipyard)'));return}if(fleet(ME.seat,k)>=MAX_SHIPS){tip(EN?`At most ${MAX_SHIPS} at a time`:`Aynı anda en fazla ${MAX_SHIPS} ${k==='gemi'?'gemi':'denizaltı'} olabilir`);return}if(ME.yard){tip(TL('Tersane meşgul','Shipyard busy'));return}if(sendUnit(ME,to,k)){tip((EN?`${UNITS[k].kisa||UNITS[k].ad} in the shipyard: ${BUILD_T[k]} s`:`${UNITS[k].kisa||UNITS[k].ad} tersanede yapılıyor: ${BUILD_T[k]} sn`));view.tx=DOCK[ME.seat].land.x;view.tz=DOCK[ME.seat].land.z;view.td=Math.min(view.td,110)}else tip(TL('Altının yetmiyor','Not enough gold'));return}
      if(k==='ucak'){if(ME.rwState!==2){tip(RWY[ME.seat]?(ME.rwState===1?TL('Pist yapılıyor, biraz bekle','Runway is being built, wait a bit'):TL('Önce pist yap (Yapı → Pist)','Build a runway first (Build → Runway)')):TL('Bu üste pist alanı yok','This base has no runway site'));return}
        if(ME.hg&&!parked(ME)){tip(EN?`The bomber is being built: ready in ${Math.ceil(ME.hg.t)} s`:`Uçak yapılıyor: ${Math.ceil(ME.hg.t)} sn sonra hazır`);return}if(planeAway(ME)&&!parked(ME)){tip(TL('Uçağın havada. Dönüp hangara girince yenisi gönderilebilir.','Your bomber is out. Once it is back in its hangar you can send it again.'));return}if(ME.money<UNITS.ucak.cost&&!parked(ME)){tip(TL('Altının yetmiyor','Not enough gold'));return}
        {const fs=foesOf(ME.seat);if(fs.length>1&&!TUT){pickFoe(fs,laneAsk);return}}laneAsk(to);return}
      if(!sendUnit(ME,to,k))tip(TL('Altının yetmiyor','Not enough gold'));else tip(`${UNITS[k].ad} → ${P[to].name}`)};$('gAtk').append(b)}
  {const b=document.createElement('button');b.id='bSec';b.title=TL('Sahadaki birliklerini kareyle seç, sonra yol çizerek götür. Kısayol: haritaya çift dokunup sürükle.','Box-select your units in the field, then drag a path to lead them. Shortcut: double-tap the map and drag.');b.innerHTML=TL('Seç<small>birlik</small>','Select<small>units</small>');b.onclick=()=>setAim(aim==='sec'?null:'sec');$('gAtk').append(b)}
  {const b=document.createElement('button');b.id='bBirlik';b.title=TL('Birlik alanında bekleyen askerlerin: kaçını göndereceğini seç, sonra yol çiz ya da hedefe dokun.','Troops waiting on your muster field: pick how many to send, then draw a path or tap a target.');b.innerHTML=TL('Birlik<small>gönder</small>','Army<small>send</small>');b.onclick=()=>openRally($('rallyP').hidden);$('gAtk').append(b)}
  {const sec=(g,t)=>{const d=document.createElement('div');d.className='sec';d.textContent=t;return d},G=$('gDef'),A=$('gAtk'),q=sel=>G.querySelector(sel)||A.querySelector(sel);
    G.append(sec(G,TL('KULELER · kuleye dokun: yükselt ya da sil','TOWERS · tap one to upgrade or remove')));for(const k of TKEYS)if(k!=='duvar')G.append(q(`[data-k=${k}]`));
    {const e=q('[data-k=sil]');if(e){e.classList.add('mini');actBox().append(e)}}     // Erase, Army and Select stand in a column on the right, under the turn buttons — in easy reach of the right thumb
    for(const e of[q('[data-k=duvar]'),q('[data-k=kopru]'),$('bTersane'),$('bPist'),$('bFuzeS')])if(e)$('gYap').append(e);     // walls lead the Build panel
    A.append(sec(A,TL('ASKER YETİŞTİR · birlik alanında bekler','TRAIN · they wait on your muster field')));for(const k of BUY)if(POP[k])A.append(q(`[data-k=${k}]`));
    {const e=$('bSec');if(e){e.classList.add('mini');actBox().append(e)}}
    {const e=$('bBirlik');if(e){e.classList.add('mini');actBox().append(e)}}     // Army joins Select in the right-hand column, leaving the bottom to the three menu buttons
    // top right, under Settings and Chat: the turn buttons, Erase and Select, then the hide-screen eye
    {const T=$('tools'),R=$('rot'),E=$('eye');if(T&&R){T.append(R);if(E)T.append(E)}const V=$('ver'),S=$('setP');if(V&&S){S.append(V);V.classList.add('inset')}}     // the version number lives in Settings, out of the way
    A.append(sec(A,TL('ÖZEL SALDIRI','SPECIAL ATTACKS')));for(const k of BUY)if(!POP[k])A.append(q(`[data-k=${k}]`))}
  mkChat();mkSettings();mkRally();$('laneX').onclick=()=>laneAsk(null);$('laneRot').onclick=()=>{if(RUN)RUN.a+=Math.PI/4};$('laneGo').onclick=runSend;$('laneOwn').onclick=runOwn;$('laneOwn').hidden=!!TUT;
  $('cmdHome').onclick=orderRally;
  for(const D of P){if(!D.on||D===ME)continue;const b=document.createElement('button');b.dataset.s=D.seat;b.textContent=D.name;b.style.borderBottom='4px solid '+TEAM[D.seat];b.onclick=()=>setTarget(D.seat);$('gTgt').append(b)}
  for(const[k,ad]of[['muzik',TL('Müzik','Music')],['okcu',TL('Silah sesleri','Gunfire')],['atli',TL('Motorlar','Engines')],['bomba',TL('Bomba','Bombs')],['su',TL('Su','Water')]]){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.id='s_'+k;c.checked=SES.ayar[k];c.onchange=()=>SES.set(k,c.checked);l.append(c,' '+ad);$('sesP').append(l)}
  $('bSes').onclick=()=>{$('sesP').hidden=!$('sesP').hidden};
  const wake=()=>SES.init();addEventListener('pointerdown',wake);addEventListener('touchend',wake);addEventListener('keydown',wake);addEventListener('focus',wake);
  // three round menu buttons; each opens its own panel of square buttons, a second tap closes it
  // every label fits its button: long words are shrunk a step at a time until nothing spills over the edge
  setInterval(()=>{for(const b of document.querySelectorAll('.grp button,#tabs button,#actBox button')){if(!b.offsetParent)continue;const fs0=b.dataset.fs0||(b.dataset.fs0=parseFloat(getComputedStyle(b).fontSize));let f=parseFloat(b.style.fontSize)||fs0;
    if(b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1&&f<fs0){b.style.fontSize=Math.min(fs0,f+.5)+'px';if(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)b.style.fontSize=f+'px';continue}
    let n=0;while((b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)&&f>7&&n++<12){f-=.5;b.style.fontSize=f+'px'}}},600);
  document.body.dataset.tab='';const tabGo=t=>{const B=document.body;B.dataset.tab=B.dataset.tab===t?'':t;setTimeout(actPos,30);if(t==='a'||!B.dataset.tab)setBuild(null);if(t!=='a'||!B.dataset.tab)setAim(null)};
  $('tabD').onclick=()=>tabGo('d');$('tabY').onclick=()=>tabGo('y');$('tabA').onclick=()=>tabGo('a');$('rotL').onclick=()=>turnMap(-1);$('rotR').onclick=()=>turnMap(1);
  $('bHome').onclick=()=>{view.tx=home.x*.72;view.tz=home.z*.72;view.td=150};
  $('bAll').onclick=()=>{view.tx=0;view.tz=0;view.td=DMAX};
  $('eye').onclick=toggleHud;
  $('bUp').onclick=()=>{if(picked)upgrade(ME,picked);const t=picked;pick(t)};
  $('bSell').onclick=()=>{if(picked)sellTower(picked)};
  $('bFix').onclick=()=>{if(repairCastle(ME)){SES.para();tip(TL('İşçiler kaleyi onarıyor','Workers are repairing the castle'))}else tip(TL('Altının yetmiyor','Not enough gold'))};
  $('bArch').onclick=()=>{if(buyArcher(ME)){SES.para();tip(TL('Nişancı kalenin köşe kulesine çıktı','A marksman climbed onto a corner tower'))}else tip(TL('Altının yetmiyor','Not enough gold'))};
  $('aeAgain').onclick=()=>bye();$('aeWatch').onclick=()=>{$('arenaEnd').hidden=true};
  $('aimX').onclick=()=>setAim(null);
  $('bRMove').innerHTML=TL('Alanı taşı<small>yeni yere dokun</small>','Move field<small>tap a new spot</small>');$('bRMove').onclick=()=>{rallySel=false;$('rsel').hidden=true;setAim('alan')};
  $('cmdHold').onclick=()=>order(null);$('cmdX').onclick=()=>{SEL=[];syncCmd()};
  {const a=document.createElement('button');a.id='bAlly';a.onclick=()=>{const t=target;if(t==null)return;
     if(allied(ME.seat,t)){setAlly(ME.seat,t,false);tip(TL('İttifak bozuldu','Alliance broken'))}
     else if(P[t].bot){if(ME.towers.length>=2||Math.random()<.7){setAlly(ME.seat,t,true)}else tip(P[t].name+' teklifini reddetti')}
     else{say('ittifak',{from:ME.seat,to:t});tip(TL('Teklif gönderildi','Offer sent'))}};$('gTgt').append(a);
   const o=document.createElement('button');o.id='bJoin';o.innerHTML=TL('Ortak saldırı<small>hedefe</small>','Joint attack<small>on target</small>');o.onclick=()=>{const t=target;if(t==null||allied(ME.seat,t)){tip(TL('Önce düşman bir hedef seç','Pick an enemy target first'));return}
     for(const D of P)if(D!==ME&&D.on&&!D.dead&&allied(D.seat,ME.seat)){if(D.bot&&local(D))D.join={to:t,until:D.t+90};else say('ortak',{from:ME.seat,a:D.seat,to:t})}
     tip((EN?`Your allies march on ${P[t].name}`:`Müttefiklerin ${P[t].name} üstüne yürüyor`))};$('gTgt').append(o)}
  $('askY').onclick=()=>{$('ask').hidden=true;setAlly(ME.seat,askFrom,true)};$('askN').onclick=()=>{$('ask').hidden=true};
  const box=$('rivals');
  {const t=document.createElement('button');t.id='rivT';const set=c=>{box.classList.toggle('fold',c);t.textContent=c?'▸':'◂ '+TL('Oyuncular','Players');try{localStorage.setItem('dc_fold2',c?'1':'')}catch(e){}};let c0=false;try{c0=!!localStorage.getItem('dc_fold2')}catch(e){}set(c0);t.onclick=()=>set(!box.classList.contains('fold'));box.append(t)}     // the player list folds into a slim strip of colours and health bars
  for(const D of P){if(!D.on)continue;const b=document.createElement('button');b.style.borderLeftColor=TEAM[D.seat];b.style.setProperty('--tc',TEAM[D.seat]);b.innerHTML='<span></span><i></i>';D.row=b;
    b.onclick=()=>{if(D===ME){if(target!=null){setTarget(null);tip(TL('Hedef kaldırıldı','Target cleared'))}return}if(!D.dead)setTarget(target===D.seat?null:D.seat)};box.append(b)}     // tap your own name (or the target again) to clear it
  if(DUEL)liveTarget();
  if(A.duel||P.filter(D=>D.on&&D!==ME).length<2){$('gTgt').hidden=true;$('bAlly').hidden=true;$('bJoin').hidden=true}   // one rival: nothing to choose or ally with
  $('hud').hidden=false;$('eye').hidden=!!TUT;if(!TUT)setTimeout(()=>{if(!ended)tip(TL('Altın kendiliğinden gelmez: düşman askeri, kule ve kale vurdukça ganimet kazanırsın. İyi harca!','Gold does not drip in: you earn spoils by hitting enemy soldiers, towers and castles. Spend well!'))},5000);setTimeout(()=>{try{iconize()}catch(e){console.warn(e)}},900);
}
function askAlly(from){askFrom=from;$('askT').textContent=(EN?`${P[from].name} offers an alliance`:`${P[from].name} ittifak teklif ediyor`);$('ask').hidden=false}
function setAlly(a,b,on,remote){
  if(!P[a]||!P[b]||allied(a,b)===on&&a!==b)return;ALLY[a][b]=ALLY[b][a]=on;
  if(!remote)say('ittifakset',{a,b,on});
  if(a===ME.seat||b===ME.seat){const o=P[a===ME.seat?b:a];tip(on?`${o.name} ile ittifak kuruldu`:`${o.name} ile ittifak bitti`)}
  else if(on)tip(`${P[a].name} ve ${P[b].name} ittifak kurdu!`);
  if(on){if(target===a&&b===ME.seat||target===b&&a===ME.seat)target=null;checkEnd();
    // the new friends call off the armies already marching on each other: they turn round and go home
    for(const D of P){if(!D.on||!local(D)||(D.seat!==a&&D.seat!==b))continue;const o=D.seat===a?b:a;
      for(const u of D.units){if(u.from!==o||u.ret||u.done||u.fall!=null||u.type==='fuze'||u.type==='ucak'||!u.path)continue;
        const back=[{x:u.x,z:u.z}];for(let i=u.path.pts.length-1;i>=0;i--)if(u.path.c[i]<u.s-.5)back.push(u.path.pts[i]);
        if(back.length<2)back.push(castlePos(o));u.path=polyPath(back);u.s=0;u.end=u.path.len;u.ret=true;u.lock=null;u.foe=null;u.tgt=null;u.ftgt=null;u.siege=false;u.atk=false;u.off=false}}}
}
function drawHud(){
  if(SEL.length){const t=now(),have=new Set(myUnits().map(c=>c.id)),n=SEL.length;SEL=SEL.filter(id=>{if(have.has(id)){selSeen.set(id,t);return true}return t-(selSeen.get(id)||0)<3000});if(SEL.length!==n||!$('cmdBar').hidden!==!!SEL.length)syncCmd()}
  if(infoT<1e8){infoT-=.15;if(infoT<=0&&!picked&&!build&&!aim){ring.visible=ring2.visible=false;infoU=null;infoT=1e9}}
  if(infoU!=null){const c=myUnits().find(q=>q.id===infoU)||null;let f=c;if(!f)for(const D of P){if(local(D)){const u=D.units.find(q=>q.id===infoU);if(u){f=u;break}}else{const o=D.remote.get(infoU);if(o){f=o;break}}}
    if(f)ring.position.set(f.x,Math.max(heightAt(f.x,f.z),0)+.4,f.z);else{ring.visible=false;infoU=null}}
  {const mv=Math.floor(ME.money);if(mv!==moneyShown){moneyShown=mv;$('monV').innerHTML=mv+'<i class="au"></i>'}}
  {const el=$('midS');if(el){const mine=midOwn>=0&&(midOwn===ME.seat||allied(midOwn,ME.seat))&&midCnt[ME.seat]>0,h=!midOn()?'':mine?TL('⛳ Merkez senin · +altın','⛳ Centre held · +gold'):midOwn===-2?TL('⛳ Merkezde çatışma','⛳ Centre contested'):midOwn>=0?(EN?`⛳ Centre: ${P[midOwn].name}`:`⛳ Merkez: ${P[midOwn].name}`):TL('⛳ Merkez boş','⛳ Centre empty');if(el.dataset.h!==h){el.dataset.h=h;el.textContent=h;el.hidden=!h;el.classList.toggle('mine',mine)}}}
  for(const b of document.querySelectorAll('#gDef button[data-k],#gYap button[data-k]')){b.disabled=ME.dead;b.classList.toggle('poor',!TUT&&(b.dataset.k==='kopru'?ME.money<BRIDGE_COST:b.dataset.k!=='sil'&&!!TOWERS[b.dataset.k]&&ME.money<TOWERS[b.dataset.k].cost))}
  {const b=$('bTersane'),h=ME.ysState===2?TL('Tersane<small>hazır</small>','Shipyard<small>ready</small>'):ME.ysState===1?(EN?`Shipyard<small>${Math.ceil(ME.ysT)} s</small>`:`Tersane<small>${Math.ceil(ME.ysT)} sn</small>`):(EN?`Shipyard<small>${YARD_COST}<i class="au"></i></small>`:`Tersane<small>${YARD_COST}<i class="au"></i></small>`);setLbl(b,h);b.disabled=ME.dead||(!ME.ysState&&ME.money<YARD_COST)}
  {const b=$('bFuzeS'),h=ME.msState===2?TL('Füze Sistemi<small>hazır</small>','Missile System<small>ready</small>'):ME.msState===1?(EN?`Missile System<small>${Math.ceil(ME.msT)} s</small>`:`Füze Sistemi<small>${Math.ceil(ME.msT)} sn</small>`):(EN?`Missile System<small>${MS_COST}<i class="au"></i></small>`:`Füze Sistemi<small>${MS_COST}<i class="au"></i></small>`);setLbl(b,h);b.disabled=ME.dead||(!ME.msState&&ME.money<MS_COST)}
  {const b=$('bPist'),h=!RWY[ME.seat]?TL('Pist<small>alan yok</small>','Runway<small>no site</small>'):ME.rwState===2?(ME.rwFix?(EN?`Runway<small>repair ${Math.round(rwHpOf(ME)/RW_HP*100)}%</small>`:`Pist<small>onarım %${Math.round(rwHpOf(ME)/RW_HP*100)}</small>`):rwNeed(ME)?(EN?`Repair<small>${rwBad(ME)?'broken · ':''}${rwCost(ME)}<i class="au"></i></small>`:`Pist onar<small>${rwBad(ME)?'bozuk · ':''}${rwCost(ME)}<i class="au"></i></small>`):TL('Pist<small>hazır</small>','Runway<small>ready</small>')):ME.rwState===1?(EN?`Runway<small>${Math.ceil(ME.rwT)} s</small>`:`Pist<small>${Math.ceil(ME.rwT)} sn</small>`):(EN?`Runway<small>${RUNWAY_COST}<i class="au"></i></small>`:`Pist<small>${RUNWAY_COST}<i class="au"></i></small>`);setLbl(b,h);b.disabled=ME.dead||!RWY[ME.seat]||(!ME.rwState&&ME.money<RUNWAY_COST)}
  for(const b of $('gAtk').querySelectorAll('button'))b.disabled=ME.dead||(!!b.dataset.k&&ME.money<UNITS[b.dataset.k].cost&&!(b.dataset.k==='ucak'&&parked(ME)))||((b.dataset.k==='denizalti'||b.dataset.k==='gemi')&&!!ME.yard)||(b.dataset.k==='ucak'&&(!!ME.hg||!!planeAway(ME))&&!parked(ME));
  for(const k of['denizalti','gemi','ucak']){const b=$('gAtk').querySelector(`[data-k=${k}]`);if(!b)continue;const U=UNITS[k],n=U.kisa||U.ad;
    const h=k!=='ucak'&&ME.ysState!==2?(EN?`${n}<small>shipyard first</small>`:`${n}<small>önce tersane</small>`):(k==='gemi'||k==='denizalti')&&!ME.yard&&fleet(ME.seat,k)>=MAX_SHIPS?(EN?`${n}<small>${MAX_SHIPS} at sea</small>`:`${n}<small>${MAX_SHIPS} tane var</small>`):k==='ucak'?(rwBad(ME)?(EN?`${n}<small>runway broken</small>`:`${n}<small>pist bozuk</small>`):ME.rwState===2&&parked(ME)?(EN?`${n}<small>ready · ${Math.round(parked(ME).hp/UNITS.ucak.hp*100)}%</small>`:`${n}<small>hazır · %${Math.round(parked(ME).hp/UNITS.ucak.hp*100)}</small>`):ME.rwState===2?ME.hg?(EN?`${n}<small>ready in ${Math.ceil(ME.hg.t)} s</small>`:`${n}<small>${Math.ceil(ME.hg.t)} sn sonra hazır</small>`):planeAway(ME)?(()=>{const q=planeAway(ME),ph=q.ph||'';return EN?`${n}<small>${ph==='home'||ph==='land'||ph==='final'||ph==='taxi'||ph==='turn'||ph==='back'?'coming home':'in the air'}</small>`:`${n}<small>${ph==='home'||ph==='land'||ph==='final'||ph==='taxi'||ph==='turn'||ph==='back'?'dönüyor':'uçuşta'}</small>`})():(EN?`${n}<small>${U.cost}<i class="au"></i></small>`:`${n}<small>${U.cost}<i class="au"></i></small>`):(EN?`${n}<small>runway first</small>`:`${n}<small>önce pist</small>`)):ME.yard&&ME.yard.type===k?(EN?`${n}<small>${Math.ceil(ME.yard.t)} s</small>`:`${n}<small>${Math.ceil(ME.yard.t)} sn</small>`):ME.yard?(EN?`${n}<small>yard busy</small>`:`${n}<small>tersane dolu</small>`):(EN?`${n}<small>${U.cost}<i class="au"></i></small>`:`${n}<small>${U.cost}<i class="au"></i></small>`);{let s=h.replace(/^[^<]*<small>/,'').replace(/<\/small>$/,'');const pr=`${U.cost}<i class="au"></i>`;if(s.startsWith(pr))s=s.slice(pr.length).replace(/^ · /,'');setLbl(b,`${n}<small class="pr">${pr}</small>`)}}     // the price always has its own line, whatever else the button says
  {const pop=popOf(ME.seat);for(const k in POP){const b=$('gAtk').querySelector(`[data-k=${k}]`);if(!b)continue;const U=UNITS[k],n=U.kisa||U.ad.split(' ').pop(),q=TQ.filter(x=>x===k).length;
     const h=q?(TQ[0]===k?(EN?`${n}<small>${q} · ${Math.ceil(tqT)} s</small>`:`${n}<small>${q} · ${Math.ceil(tqT)} sn</small>`):(EN?`${n}<small>${q} queued</small>`:`${n}<small>${q} sırada</small>`)):pop+POP[k]>POP_CAP?(EN?`${n}<small>army full</small>`:`${n}<small>ordu dolu</small>`):(EN?`${n}<small>${U.cost}<i class="au"></i></small>`:`${n}<small>${U.cost}<i class="au"></i></small>`);
     setLbl(b,h);if(pop+POP[k]>POP_CAP)b.disabled=true}
   {const b=$('gAtk').querySelector('[data-k=fuze]');if(b){const st=ME.msState!==2?TL('önce füze sist.','launcher first'):ME.fcd>0?(EN?`${Math.ceil(ME.fcd)} s`:`${Math.ceil(ME.fcd)} sn`):'';setLbl(b,`${TL('Füze','Missile')}<small class="pr">${UNITS.fuze.cost}<i class="au"></i></small>`);if(ME.fcd>0)b.disabled=true}}
   {const b=$('bBirlik'),R=atRally();let n=0;for(const k in R)n+=R[k].length;const h=EN?`Army<small>${n} ready · ${pop}/${POP_CAP}</small>`:`Ordu<small>${n} hazır · ${pop}/${POP_CAP}</small>`;setLbl(b,h);b.disabled=ME.dead}
   drawRally();if(TUT)$('tutP').style.bottom=($('bar').offsetHeight+18)+'px'}
  {const a=$('bAlly'),al=target!=null&&allied(ME.seat,target)&&target!==ME.seat;setLbl(a,al?TL('İttifakı boz<small>seçili</small>','Break alliance<small>selected</small>'):TL('İttifak<small>teklif et</small>','Alliance<small>offer</small>'));a.disabled=ME.dead||target==null;$('bJoin').disabled=ME.dead||!ALLY[ME.seat].some(Boolean)}
  for(const D of P){if(!D.row)continue;D.row.className=(D.dead?'dead ':'')+(target===D.seat?'on':'');const tb=$('gTgt').querySelector(`[data-s="${D.seat}"]`);if(tb)tb.disabled=D.dead;D.row.firstChild.textContent=(D!==ME&&allied(D.seat,ME.seat)?'🤝 ':'')+D.name+(D===ME?TL(' (sen)',' (you)'):'');D.row.lastChild.style.width=D.hp/CASTLE_HP*100+'%'}
  if(!nArch(ME)&&!castleTip&&!TUT&&ME.t>5){castleTip=true;tip(TL('İpucu: kalene dokun, köşe kulelerine nişancı koy.','Tip: tap your castle to put marksmen on its corner towers.'))}
  if(rallySel){const R=RALLY[ME.seat];vp.set(R.x,heightAt(R.x,R.z)+5,R.z).project(camera);const e=$('rsel');e.style.left=(vp.x+1)/2*innerWidth+'px';e.style.top=(1-vp.y)/2*innerHeight+'px'}
  if(castleSel){const c=castlePos(ME.seat),n=nArch(ME),sp=archSpot(ME);vp.set(c.x,heightAt(c.x,c.z)+KH+4,c.z).project(camera);const e=$('csel');e.style.left=(vp.x+1)/2*innerWidth+'px';e.style.top=(1-vp.y)/2*innerHeight+'px';
    const h=n>=4?TL('Kalede 4 nişancı var','4 marksmen on the castle'):sp<0?TL('Nişancı duracak sağlam kule yok<small>önce onar</small>','No sound tower for a marksman<small>repair first</small>'):(EN?`Add marksman ${n}/4<small>${ARCH_COST}<i class="au"></i></small>`:`Nişancı koy ${n}/4<small>${ARCH_COST}<i class="au"></i></small>`);if($('bArch').innerHTML!==h)$('bArch').innerHTML=h;$('bArch').disabled=sp<0||ME.money<ARCH_COST;
    const need=castleNeedsFix(ME),f=ME.cfix?(EN?`Repairing ${Math.round(castleState(ME)*100)}%`:`Onarılıyor %${Math.round(castleState(ME)*100)}`):need?(EN?`Repair<small>${fixCost(ME)}<i class="au"></i></small>`:`Onar<small>${fixCost(ME)}<i class="au"></i></small>`):TL('Kale sağlam','Castle is sound');if($('bFix').innerHTML!==f)$('bFix').innerHTML=f;$('bFix').disabled=ME.cfix||!need||ME.money<fixCost(ME)}
  if(picked){$('bUp').textContent=picked.lvl>=3?TL('En üst seviye','Max level'):(EN?`Upgrade ${upCost(picked)}`:`Yükselt ${upCost(picked)}`);$('bUp').disabled=picked.lvl>=3||ME.money<upCost(picked);$('bSell').textContent=(EN?`Remove +${Math.floor(picked.paid/2)}`:`Sil +${Math.floor(picked.paid/2)}`);
    vp.set(picked.x,heightAt(picked.x,picked.z),picked.z).project(camera);$('sel').style.left=(vp.x+1)/2*innerWidth+'px';$('sel').style.top=(1-vp.y)/2*innerHeight+'px'}
}
function drawOverlay(){
  oc.setTransform(1,0,0,1,0,0);oc.clearRect(0,0,ov.width,ov.height);oc.setTransform(OPR,0,0,OPR,0,0);   // resizing the canvas every frame stalls the GPU
  const W=innerWidth,H=innerHeight,off=(x,y)=>x<-90||y<-40||x>W+90||y>H+40;
  oc.textAlign='center';oc.font=`600 ${W<620?11:13}px Georgia`;oc.lineWidth=3;oc.strokeStyle='rgba(0,0,0,.75)';
  for(const D of P){
    if(!D.on)continue;const c=castlePos(D.seat);vp.set(c.x,heightAt(c.x,c.z)+27,c.z).project(camera);if(vp.z>1)continue;
    const x=(vp.x+1)/2*W,y=(1-vp.y)/2*H;if(off(x,y))continue;
    oc.fillStyle='rgba(0,0,0,.6)';oc.fillRect(x-36,y,72,7);oc.fillStyle=D.dead?'#777':TEAM[D.seat];oc.fillRect(x-36,y,72*D.hp/CASTLE_HP,7);
    const label=D.name+(target===D.seat?' ◎ HEDEF':'');oc.strokeText(label,x,y-5);oc.fillStyle='#fff';oc.fillText(label,x,y-5)}
  {const pk=!DRV&&parked(ME);if(pk&&!ME.dead){vp.set(pk.x,pk.alt+6.5,pk.z).project(camera);const x=(vp.x+1)/2*W,y=(1-vp.y)/2*H+Math.sin(now()/420)*3;if(vp.z<1&&!off(x,y)){const s=TL('✈ Uçak hazır','✈ Bomber ready');oc.font=`700 ${W<620?12:13}px Georgia`;const w=oc.measureText(s).width+18;oc.fillStyle='rgba(74,38,120,.9)';oc.strokeStyle='#d7b8ff';oc.lineWidth=2;oc.beginPath();oc.roundRect(x-w/2,y-13,w,22,8);oc.fill();oc.stroke();oc.beginPath();oc.moveTo(x-6,y+9);oc.lineTo(x+6,y+9);oc.lineTo(x,y+17);oc.closePath();oc.fillStyle='#d7b8ff';oc.fill();oc.fillStyle='#fff';oc.fillText(s,x,y+3);oc.font=`600 ${W<620?11:13}px Georgia`;oc.lineWidth=3;oc.strokeStyle='rgba(0,0,0,.75)'}}}
  if(view.d<190){
    let n=0;const bar=(type,x,z,pct,ay)=>{
      if(n>140)return;vp.set(x,type==='drone'&&ay!=null?ay+1.6:type==='balon'&&ay!=null?ay+10:unitY(UNITS[type],x,z)+(type==='balon'?10:type==='koc'?5.5:type==='atli'?4:4.8),z).project(camera);if(vp.z>1)return;
      const sx=(vp.x+1)/2*W,sy=(1-vp.y)/2*H;if(off(sx,sy))return;n++;const w=type==='balon'||type==='koc'?30:22;
      oc.fillStyle='rgba(0,0,0,.7)';oc.fillRect(sx-w/2-1,sy-1,w+2,5);oc.fillStyle=pct>.5?'#62d98f':pct>.25?'#f2c23a':'#ec5840';oc.fillRect(sx-w/2,sy,w*clamp(pct,0,1),3)};
    for(const D of P){for(const u of D.units)if(u.fall==null&&(u.type!=='denizalti'||subSeen(u.x,u.z,u.from)))bar(u.type,u.x,u.z,u.hp/UNITS[u.type].hp,u.type==='drone'?u.alt:u.type==='balon'?u.balt:null);for(const o of D.remote.values())if(!(o.fl&2)&&(o.type!=='denizalti'||subSeen(o.x,o.z,num(o.from,D.seat))))bar(o.type,o.x,o.z,o.pct,o.y)}
    for(const t of ME.towers)if(t.bt>0){vp.set(t.x,heightAt(t.x,t.z)+(t.up?(t.top||5)+3:4),t.z).project(camera);if(vp.z>1)continue;const sx=(vp.x+1)/2*W,sy=(1-vp.y)/2*H;if(off(sx,sy))continue;
      const k=clamp(1-t.bt/t.BT,0,1);oc.fillStyle='rgba(0,0,0,.75)';oc.fillRect(sx-17,sy-1,34,7);oc.fillStyle='#f4c430';oc.fillRect(sx-16,sy,32*k,5)}}
  const scr=(x,y,z)=>{vp.set(x,y,z).project(camera);return vp.z>1?null:[(vp.x+1)/2*W,(1-vp.y)/2*H]};
  const trail=(pts,col)=>{oc.setLineDash([9,7]);oc.lineCap='round';let on=false;oc.beginPath();for(const p of pts){const q=scr(p.x,1.5,p.z);if(!q)continue;on?oc.lineTo(q[0],q[1]):oc.moveTo(q[0],q[1]);on=true}
    oc.lineWidth=6;oc.strokeStyle='rgba(0,0,0,.45)';oc.stroke();oc.lineWidth=3;oc.strokeStyle=col;oc.stroke();oc.setLineDash([])};
  const cross=(x,z,col,y=1.5)=>{const q=scr(x,y,z);if(!q)return;const r=11+Math.sin(now()/90)*3;oc.lineWidth=3;oc.strokeStyle=col;oc.beginPath();oc.arc(q[0],q[1],r,0,6.3);oc.moveTo(q[0]-r-6,q[1]);oc.lineTo(q[0]+r+6,q[1]);oc.moveTo(q[0],q[1]-r-6);oc.lineTo(q[0],q[1]+r+6);oc.stroke()};
  if(SEL.length){const want=new Set(SEL);oc.lineWidth=2;oc.strokeStyle='#9df0b4';for(const c of myUnits()){if(!want.has(c.id))continue;const q=scr(c.x,unitY(UNITS[c.type],c.x,c.z)+.3,c.z);if(!q)continue;const r=c.type==='gemi'?20:c.type==='denizalti'?13:c.type==='koc'||c.type==='balon'?11:8;oc.beginPath();oc.ellipse(q[0],q[1],r,r*.55,0,0,6.3);oc.stroke()}}
  if(cmdDraft&&cmdDraft.length>1)trail(cmdDraft,'#9df0b4');
  if(cmdShow){cmdShow.t-=1/60;if(cmdShow.t<=0)cmdShow=null;
    else if(cmdShow.lock!=null){const tr=unitById(cmdShow.lock);if(!tr||tr.hp<=0||tr.done)cmdShow=null;else{const q=scr(tr.x,unitY(UNITS[tr.type],tr.x,tr.z)+1,tr.z);if(q){oc.globalAlpha=Math.min(1,cmdShow.t);oc.lineWidth=3;oc.strokeStyle='#ff5a3a';oc.beginPath();oc.arc(q[0],q[1],naval(tr.type)?24:15,0,6.283);oc.stroke();oc.globalAlpha=1}}}
    else{oc.globalAlpha=Math.min(1,cmdShow.t);trail(cmdShow.pts.length>1?cmdShow.pts:[cmdShow.pts[0],cmdShow.pts[0]],cmdShow.col);const e=cmdShow.pts[cmdShow.pts.length-1];cross(e.x,e.z,cmdShow.col);oc.globalAlpha=1}}
  if(boxS){oc.lineWidth=2;oc.setLineDash([6,4]);oc.strokeStyle=boxS.del?'#ff8a7a':'#9df0b4';oc.fillStyle=boxS.del?'rgba(255,110,90,.14)':'rgba(157,240,180,.12)';const x=Math.min(boxS.x0,boxS.x1),y=Math.min(boxS.y0,boxS.y1),w=Math.abs(boxS.x1-boxS.x0),h=Math.abs(boxS.y1-boxS.y0);oc.fillRect(x,y,w,h);oc.strokeRect(x,y,w,h);oc.setLineDash([])}
  if(draft&&draft.length)trail(draft,'#ffe9a8');
  else if(route&&!ME.dead){const f=target!=null&&!P[target].dead?castlePos(target):null;trail([home,...route,...(f?[f]:[])],'#ffd98a')}
  for(const m of marks)cross(m.x,m.z,'#ffd98a');
  if(tutSpot){const q=scr(tutSpot.x,heightAt(tutSpot.x,tutSpot.z)+.5,tutSpot.z);if(q){const k=(Math.sin(now()/180)+1)/2,r=(W<620?20:26)+k*8,col=tutSpot.red?'255,90,60':'110,255,140';
    oc.lineWidth=4;oc.strokeStyle=`rgba(${col},${.55+k*.45})`;oc.beginPath();oc.arc(q[0],q[1],r,0,6.283);oc.stroke();oc.lineWidth=2;oc.beginPath();oc.arc(q[0],q[1],r*.45,0,6.283);oc.stroke();
    oc.fillStyle=`rgb(${col})`;oc.beginPath();oc.moveTo(q[0],q[1]-r-4);oc.lineTo(q[0]-9,q[1]-r-20);oc.lineTo(q[0]+9,q[1]-r-20);oc.fill()}}
  if(laneTo!=null&&!P[laneTo].dead&&RUN){const ln=[RUN.x,RUN.z,RUN.a],pts=runPts(ln),dx=Math.cos(RUN.a),dz=Math.sin(RUN.a),h=RUN_L/2;
    trail([{x:RUN.x-dx*(h+40),z:RUN.z-dz*(h+40)},{x:RUN.x-dx*h,z:RUN.z-dz*h}],'rgba(255,217,138,.45)');trail([pts[0],pts[pts.length-1]],'#ffd98a');
    for(const q of pts){const s2=scr(q.x,heightAt(q.x,q.z)+.3,q.z);if(!s2)continue;oc.beginPath();oc.arc(s2[0],s2[1],4.5,0,6.3);oc.fillStyle='#ff5a3a';oc.fill();oc.lineWidth=1.5;oc.strokeStyle='#2a0f08';oc.stroke()}
    const c=scr(RUN.x,heightAt(RUN.x,RUN.z)+.3,RUN.z),e=scr(RUN.x+dx*(h+10),heightAt(RUN.x+dx*(h+10),RUN.z+dz*(h+10))+.3,RUN.z+dz*(h+10)),st=scr(RUN.x-dx*(h+40),2,RUN.z-dz*(h+40));
    oc.font=`700 ${W<620?15:17}px Georgia`;oc.textAlign='center';oc.textBaseline='middle';
    if(c){oc.beginPath();oc.arc(c[0],c[1],17,0,6.3);oc.fillStyle='rgba(20,20,20,.65)';oc.fill();oc.lineWidth=2.5;oc.strokeStyle='#ffd98a';oc.stroke();oc.fillStyle='#ffd98a';oc.fillText('✥',c[0],c[1]+1)}
    if(e){oc.beginPath();oc.arc(e[0],e[1],15,0,6.3);oc.fillStyle='rgba(20,20,20,.65)';oc.fill();oc.lineWidth=2.5;oc.strokeStyle='#ffd98a';oc.stroke();oc.fillStyle='#ffd98a';oc.fillText('↻',e[0],e[1]+1)}
    if(st){oc.fillStyle='#ffd98a';oc.lineWidth=4;oc.strokeStyle='rgba(0,0,0,.8)';oc.strokeText('✈',st[0],st[1]);oc.fillText('✈',st[0],st[1])}
    oc.textAlign='start';oc.textBaseline='alphabetic'}
  for(const u of ME.units)if(u.type==='fuze'&&!u.ret){const tr=u.lockT!=null?unitById(u.lockT):null;if(tr){const y=flies(UNITS[tr.type])?airY(tr):unitY(UNITS[tr.type],tr.x,tr.z)+1;cross(tr.x,tr.z,'#ff4a3a',y);const q=scr(tr.x,y,tr.z);if(q){oc.lineWidth=3;oc.strokeStyle='#ff5a3a';oc.beginPath();oc.arc(q[0],q[1],naval(tr.type)?24:17,0,6.283);oc.stroke()}}else cross(u.tx,u.tz,'#ff4a3a')}
  oc.font='700 17px Georgia';oc.fillStyle='#ffd98a';
  for(const f of floats){vp.set(f.x,6+f.t*8,f.z).project(camera);if(vp.z>1)continue;oc.globalAlpha=1-f.t;oc.fillStyle=f.heal?'#7dff9a':'#ffd98a';const fx=(vp.x+1)/2*W,fy=(1-vp.y)/2*H;oc.fillText(f.txt,fx,fy);
    if(!f.heal&&f.txt[0]==='+'){const w=oc.measureText(f.txt).width,cx=fx+w/2+8,cy=fy-5;oc.fillStyle='#f4c430';oc.beginPath();oc.arc(cx,cy,6,0,6.283);oc.fill();oc.strokeStyle='#a8740a';oc.lineWidth=1.5;oc.stroke();oc.fillStyle='#fff3b0';oc.beginPath();oc.arc(cx-2,cy-2,1.8,0,6.283);oc.fill()}}oc.globalAlpha=1;
}

// ---------- main ----------
const now=()=>performance.now();
let ambAcc=0,lastSim=now(),snapAcc=0,hudAcc=0,lastF=now(),fps=60,slow=0,fast=0,ups=0,load=0,lslow=0,lfast=0;
// ---------- the lesson ----------
// a short guided game: each step is a small job; the button to press glows, the spot to tap is ringed, and the step turns green when done
const TS=[];let tutI=0,tutDone=0,tutFlags={},tutSpot=null,tutHint='',tutKey='',tutCamT=0,tutMini=false;
// the camera framed on a spot, whichever way the map has been turned: the spot sits a little above the middle of the screen, open ground ahead
const camSet=(x,z,d,off)=>{const y=view.tyaw;view.tx=x+Math.sin(y)*off;view.tz=z+Math.cos(y)*off;view.td=d};
const tutTab=t=>{if(document.body.dataset.tab!==t)document.body.dataset.tab=t};
function tutFree(k,near,toward){const c=near||castlePos(0),aim=toward||castlePos(1),base=Math.atan2(aim.z-c.z,aim.x-c.x);
  for(const gap of[13,9,6])for(let r=24;r<64;r+=3)for(let a=0;a<6.28;a+=.35){const an=base+(a%2?a:-a)/2,x=snap(c.x+Math.cos(an)*r),z=snap(c.z+Math.sin(an)*r);if(canBuild(ME,x,z,k)&&!ME.towers.some(t=>Math.hypot(t.x-x,t.z-z)<gap)&&Math.hypot(RALLY[0].x-x,RALLY[0].z-z)>16)return{x,z}}return null}
function tutSteps(){
  const c1=castlePos(1),home0=castlePos(0),foeHere=()=>ME.units.filter(u=>u.from===1&&!u.done&&u.hp>0&&POP[u.type]);
  const look=(x,z,d)=>camSet(x,z,d,d*.22);
  const tower=(k,t,x)=>({t,x,tab:'d',go:()=>look(home0.x+25,home0.z,130),
    hint:()=>{if(build!==k)return{h:TL('Parlayan düğmeye bas.','Press the glowing button.'),g:`#gDef [data-k=${k}],#gYap [data-k=${k}]`};const sp=tutFree(k);return{h:TL('Şimdi yeşil halkaya dokun.','Now tap the green ring.'),spot:sp}},
    done:()=>ME.towers.some(t=>t.type===k)});
  TS.push(
   {t:TL('Hoş geldin, komutan!','Welcome, commander!'),x:TL('Amacın: kaleni korumak ve rakibin kalesini yıkmak. Haritayı bir parmakla kaydır, iki parmakla yakınlaştır. Her adımda sadece PARLAYAN düğmeye bas ve YEŞİL halkaya dokun. Bir adım bitince İleri’ye basarsın. Bu derste her şey bedava.','Your goal: keep your castle and knock the enemy one down. Drag with one finger, pinch to zoom. In each step just press the GLOWING button and tap the GREEN ring. When a step is done, press Next. Everything is free in this lesson.'),info:true},
   tower('ok',TL('Nişancı kulesi kur','Build a marksman tower'),TL('Nişancı kulesi yakına tüfekle ateş eder. Yürüyen askerleri, balonları ve droneları vurur.','A marksman tower fires its rifles close by. It hits marching troops, balloons and drones.')),
   tower('top',TL('Topçu kulesi kur','Build an artillery tower'),TL('Topçu kulesinin zırhlı taretinden çıkan ağır mermi daha uzağa gider. Yan yana duran askerleri birden yaralar, denizdeki gemileri de vurur. Uçanları vuramaz.','The artillery tower’s armoured turret fires heavy shells further. They hurt troops standing together and hit ships at sea. It cannot hit fliers.')),
   tower('hava',TL('Uçaksavar kur','Build anti-air'),TL('Uçaksavar gökyüzünü korur: balonları, füzeleri ve uçakları düşürür. Roketatar ise uzağa güçlü roket atar.','Anti-air guards the sky: it brings down balloons, missiles and planes. The rocket tower fires strong rockets far away.')),
   {t:TL('Kuleyi yükselt','Upgrade a tower'),x:TL('Yükseltilen kule daha uzağa ve daha sert vurur, daha zor yıkılır.','An upgraded tower shoots further and harder and is harder to knock down.'),tab:'d',
    hint:()=>{const t=ME.towers.find(o=>o.type!=='duvar');if(!t)return{h:''};if(picked===t)return{h:TL('Kulenin üstünde çıkan Yükselt düğmesine bas.','Press the Upgrade button above the tower.'),g:'#bUp'};return{h:TL('Yeşil halkadaki kulene dokun.','Tap your tower in the green ring.'),spot:{x:t.x,z:t.z}}},
    done:()=>ME.towers.some(t=>t.lvl>=2)},
   {t:TL('Kaleye nişancı koy','Put marksmen on the castle'),x:TL('Kalene dokununca küçük bir menü açılır: köşe kulelerine nişancı koyabilirsin. Nişancılar yaklaşanları vurur ama yakındaki patlamalarda ölebilirler.','Tap your castle for a small menu: you can put marksmen on its corner towers. They shoot whoever comes close, but nearby blasts can kill them.'),tab:'d',
    go:()=>look(home0.x,home0.z,95),
    hint:()=>{if(castleSel)return{h:TL('Parlayan Nişancı koy düğmesine bas.','Press the glowing Add marksman button.'),g:'#bArch'};return{h:TL('Yeşil halkadaki kalene dokun.','Tap your castle in the green ring.'),spot:home0}},
    done:()=>nArch(ME)>0},
   {t:TL('Sil','Erase'),x:TL('Bir kuleyi kaldırmak istersen sağdaki Sil’e basıp üstüne dokun ya da üstünden sürükle: işçiler söker, altının yarısı geri gelir.','To remove a tower, press Erase on the right and tap or drag over it: workers pull it down and half its gold comes back.'),info:true},
   {t:TL('Altın: ganimet','Gold: spoils of war'),x:TL('Gerçek maçta altın kendiliğinden gelmez, satranç gibi: elindeki hazineyle başlarsın. Fazlası düşmandan gelir: öldürdüğün askerler, yıktığın kuleler (yarı değeri), kalesine vurduğun her darbe ve kaleyi yıkınca büyük ödül. Altını boşa harcama!','In a real match gold does not drip in, like chess: you start with a war chest. More comes only from the enemy: soldiers you cut down, towers you knock flat (half their worth), every blow on his castle and a big prize for bringing it down. Don’t waste gold!'),info:true},
   {t:TL('Asker eğit','Train soldiers'),x:TL('Saldırı bölümünde asker eğitirsin. Askerler kalenin önündeki bayraklı birlik alanında toplanır ve orada iyileşir.','In the Attack section you train soldiers. They gather on the flagged muster field in front of your castle and heal there.'),tab:'a',go:()=>look(RALLY[0].x,RALLY[0].z,110),
    hint:()=>{const R=atRally();let n=0;for(const k in R)n+=R[k].length;return{h:EN?`Press the glowing Raider button 3 times (${Math.min(n,3)}/3).`:`Parlayan Akıncı düğmesine 3 kez bas (${Math.min(n,3)}/3).`,g:'#gAtk [data-k=atli]',spot:RALLY[0]}},
    done:()=>{const R=atRally();let n=0;for(const k in R)n+=R[k].length;return n>=3}},
   {t:TL('Hangi asker ne işe yarar?','What is each unit for?'),x:TL('Drone: ucuz ve hızlı; neye gönderirsen alçaktan ona uçar, çarpınca patlar. Kendin de uçurabilirsin. Akıncı: makineli tüfekli hızlı hava yastıklı araç; karada da suda da gider, vurup kaçar, ağır yaralanınca birlik alanına dönüp onarılır. Tank: pahalı ama çok güçlü; uzaktan ateş edip kuleleri ve kaleyi yıkar. Balon: uçar, üstten tek tek bomba bırakır; 20 bombası bitince birlik alanına dönüp doldurur. Dikkat: bombalar ve droneların patlaması altındaki herkese, senin askerlerine ve kalene de zarar verir! Denizaltı: arkadan 10 balık adam çıkarır, onlar sis atıp tüfekle saldırır. Savaş Gemisi denizden döver, Bombardıman uçağı havadan bombalar.','Drone: cheap and fast; it flies low at whatever you send it to and blows up when it hits it. You can fly it yourself too. Raider: a fast hovercraft with a machine gun; over land and water, it hits and runs, and when badly hurt it races home to be mended. Tank: expensive but very strong; it fires from range and knocks down towers and castles. Balloon: flies and drops its bombs one at a time; with all 20 gone it goes home to load up. Careful: bombs and drone blasts hurt everyone under them, your own troops and castle too! Submarine: lands 10 frogmen behind the base, who throw smoke and attack with rifles. The warship shells from the sea, the bomber from the air.'),info:true},
   {t:TL('Kaleni savun','Defend your castle'),x:TL('Düşman askerleri kalene yaklaşıyor! Eğittiğin askerleri senin için seçtik (yeşil çerçeveli). Kırmızı bir düşmana dokun: hepsi ona saldırır.','Enemy soldiers are closing on your castle! We picked the soldiers you trained (green frames). Tap a red enemy: they all go for it.'),tab:'a',
    go:()=>{const mine=()=>ME.units.filter(u=>u.from===0&&POP[u.type]&&!u.done&&u.hp>0);for(let i=mine().length;i<4;i++)muster(ME,'atli');
      for(let i=0;i<3;i++)spawn(ME,'atli',1);for(const u of ME.units)if(u.from===1&&!u.done){u.hp=45;u.s=Math.max(0,u.end-34-(u.id%3)*3);const q=pointOn(u.path,u.s);u.x=q.x;u.z=q.z}     // they turn up on your own ground, not on the bridge
      tutFlags.lockSel=()=>{SEL=mine().map(u=>u.id);syncCmd()};tutFlags.lockSel();const f=foeHere()[0]||RALLY[0];look((f.x+RALLY[0].x)/2,(f.z+RALLY[0].z)/2,105)},
    hint:()=>{const f=foeHere();if(f.length&&!ME.units.some(u=>u.from===0&&POP[u.type]&&!u.done&&u.hp>0)){for(let i=0;i<4;i++)muster(ME,'atli');tutFlags.lockSel()}if(SEL.length)return{h:TL('Şimdi kırmızı düşman askerlerinden birine dokun.','Now tap one of the red enemy soldiers.'),spot:f[0]?{x:f[0].x,z:f[0].z,red:1}:null};
      if(!f.length)return{h:TL('Düşmanlar yenildi!','The enemies are beaten!')};if(tutFlags.lockSel&&!tutFlags.reSel){tutFlags.reSel=1;tutFlags.lockSel();return{h:''}}return{h:TL('Parlayan Seç düğmesine bas, sonra parmağını sürükleyip askerlerinin etrafına kare çiz.','Press the glowing Select button, then drag a box round your soldiers.'),g:'#bSec',spot:RALLY[0]}},
    done:()=>!foeHere().length},
   {t:TL('Ortayı al','Take the centre'),x:TL('Haritanın ortasında altın bir halka var. İçinde düşmansız duran askerlerin sana sürekli altın kazandırır; düşman gelirse halkayı savunmalısın. Askerlerini seçip halkanın içine dokun.','In the middle of the map is a golden ring. While your troops stand in it with no enemy among them, they keep earning you gold; if the enemy comes, hold it. Pick your troops and tap inside the ring.'),tab:'a',
    go:()=>{const R=atRally();let n=0;for(const k in R)n+=R[k].length;if(n<2)for(let i=0;i<3;i++)muster(ME,'atli')},
    hint:()=>{if(midCnt&&midCnt[0]>0)return{h:TL('Askerlerin halkada! Sol üstte “Merkez senin” yazınca altın gelmeye başlar.','Your troops are in the ring! When the top left says “Centre is yours”, gold starts coming in.'),spot:MID};
      if(SEL.length)return{h:TL('Şimdi ortadaki altın halkanın içine dokun.','Now tap inside the golden ring in the middle.'),spot:MID,look:[MID.x,MID.z,150]};
      if(!$('rallyP').hidden)return{h:TL('Seç ve gönder’e bas.','Press Pick and send.'),g:'#rallyP .go'};return{h:TL('Parlayan Ordu düğmesine bas.','Press the glowing Army button.'),g:'#bBirlik',spot:MID}},
    done:()=>midOwn===0||(midCnt&&midCnt[0]>=2)},
   {t:TL('Saldır','Attack'),x:TL('Birlik alanındaki askerlerini düşman kalesine gönder. Askerler kalenin kapılarından saldırır. Çizdiğin yolu beğenmezsen parmağını kaldırmadan ekranın üstünde çıkan kırmızı ✕ alanına götür, çizgi bozulur.','Send the soldiers on your muster field at the enemy castle. They attack through its gates. Don’t like the line you drew? Keep your finger down and drag it to the CANCEL box at the top of the screen.'),tab:'a',
    hint:()=>{if(SEL.length)return{h:TL('Şimdi yeşil halkadaki düşman kalesine dokun.','Now tap the enemy castle in the green ring.'),spot:c1,look:[c1.x-30,c1.z,170]};
      {const R=atRally();let n=0;for(const k in R)n+=R[k].length;if(!n&&!SEL.length)return{h:TL('Birlik alanında askerin kalmadı. Parlayan Akıncı düğmesine bas.','No troops left on the muster field. Press the glowing Raider button.'),g:'#gAtk [data-k=atli]',spot:RALLY[0]}}
      if(!$('rallyP').hidden)return{h:TL('Seç ve gönder’e bas.','Press Pick and send.'),g:'#rallyP .go'};return{h:TL('Parlayan Ordu düğmesine bas.','Press the glowing Army button.'),g:'#bBirlik'}},
    done:()=>P[1].units.some(u=>u.from===0&&POP[u.type])},
   {t:TL('Drone ile vur','Strike with a drone'),x:TL('Drone ucuz ve hızlıdır: neye gönderirsen alçaktan ona uçar ve çarpınca patlar. Dikkat: patlama altındaki herkese, senin askerlerine de zarar verir. Yakın bakışta kendin de uçurabilirsin: itmezsen havada durur, ▲ ▼ ile yükselip alçalır. Düşman balonuna da kilitlenebilir.','A drone is cheap and fast: it flies low at whatever you send it to and blows up when it hits it. Careful: the blast hurts everyone under it, your own troops too. In close-up you can fly it yourself: it hovers until you push, and ▲ ▼ climb and sink. It can lock onto an enemy balloon too.'),tab:'a',
    go:()=>{if(!ME.units.some(u=>u.type==='drone'&&u.from===0&&!u.done))muster(ME,'drone');look(RALLY[0].x,RALLY[0].z,110)},
    hint:()=>{const dr=P.flatMap(D=>D.units).find(u=>u.type==='drone'&&u.from===0&&!u.done&&u.hp>0),t=P[1].towers.find(o=>o.type!=='duvar'),tg=t?{x:t.x,z:t.z,red:1}:{x:c1.x,z:c1.z,red:1};
      if(tutFlags.droneBoom)return{h:TL('Bum! Drone hedefine çarptı.','Boom! The drone struck its target.')};
      if(tutFlags.downT&&now()-tutFlags.downT<3500)return{h:TL('Drone vuruldu! Nişancılar ve uçaksavar drone düşürebilir. Bir tane daha gönder.','The drone was shot down! Marksmen and anti-air can bring drones down. Send another.')};
      if(!dr){muster(ME,'drone');return{h:''}}
      if(!ME.units.includes(dr)||dr.ftgt||dr.siege||dr.lock!=null){camSet(dr.x,dr.z,120,120*.22);return{h:TL('Drone uçuyor, izle…','The drone is flying, watch…')}}
      if(SEL.includes(dr.id))return{h:TL('Şimdi kırmızı halkadaki düşmana dokun.','Now tap the enemy in the red ring.'),spot:tg,look:[tg.x-30,tg.z,170]};
      return{h:TL('Yeşil halkadaki drone’una dokun.','Tap your drone in the green ring.'),spot:{x:dr.x,z:dr.z}}},
    done:()=>(!!tutFlags.droneBoom&&now()-tutFlags.droneBoom>1500)||(tutFlags.droneDown||0)>=2&&now()-tutFlags.downT>3500},
   {t:TL('Tankı kendin sür','Drive a tank yourself'),x:TL('Tankı, Akıncıyı, Drone’u, balonu ve savaş gemisini yakın bakışta kendin kullanabilirsin. Düşman topraklarındaki birliğini de seçebilirsin: önce senin ekranına geri çağrılır. Birliği seç, 🎮 Yakın bakış düğmesine bas: soldaki çubukla sürersin, ekranı sürükleyip nişan alırsın, büyük düğmeyle ateş edersin. Namlu önce nişangâha döner, sonra ateş eder.','You can take the controls of a tank, a raider, a drone, a balloon or a warship. A unit of yours out on enemy ground works too: it is called back to your screen first. Pick the unit and press 🎮 Close-up: drive with the stick on the left, drag the screen to aim, fire with the big button. The gun swings onto the crosshair first, then fires.'),tab:'a',
    go:()=>{if(!ME.units.some(u=>u.type==='koc'&&u.from===0&&!u.done))muster(ME,'koc');look(RALLY[0].x,RALLY[0].z,100)},
    hint:()=>{const tk=ME.units.find(u=>u.type==='koc'&&u.from===0&&!u.done&&u.hp>0);if(!tk&&!DRV){muster(ME,'koc');return{h:''}}
      if(DRV){if(!tutFlags.drv0)tutFlags.drv0={x:DRV.u.x,z:DRV.u.z};const mv=Math.hypot(DRV.u.x-tutFlags.drv0.x,DRV.u.z-tutFlags.drv0.z);
        if(mv<8&&!tutFlags.drvShot)return{h:TL('Parlayan çubuğu parmağınla it ve tankı sür (bilgisayarda W A S D).','Push the glowing stick with your finger and drive the tank (W A S D on a computer).'),g:'#dRing'};
        if(!tutFlags.drvShot)return{h:TL('Ekranı sürükleyip sarı halkayı bir yere getir, sonra parlayan Ateş düğmesine bas.','Drag the screen to put the yellow ring somewhere, then press the glowing Fire button.'),g:'#dFire'};
        return{h:TL('Güzel atış! Parlayan Kuşbakışına dön düğmesine bas.','Nice shot! Press the glowing Back to map view button.'),g:'#dExit'}}
      if(tutFlags.drvShot)return{h:''};if(SEL.length===1&&SEL[0]===tk.id)return{h:TL('Parlayan 🎮 Yakın bakış düğmesine bas.','Press the glowing 🎮 Close-up button.'),g:'#drvGo'};
      return{h:TL('Yeşil halkadaki tankına dokun.','Tap your tank in the green ring.'),spot:{x:tk.x,z:tk.z}}},
    done:()=>!!tutFlags.drvShot&&!DRV},
   {t:TL('Füze sistemi ve füze','Missile system and missile'),x:TL('Önce kalenin tepesine Füze Sistemi kur, sonra füze at. Füze haritanın her yerine gider; bir düşman birliğine dokunursan peşinden gider. Sadece uçaksavar düşürebilir.','First build a Missile System on your castle, then fire. A missile reaches anywhere; tap an enemy unit and it chases it. Only anti-air stops it.'),tab:'a',
    go:()=>look(c1.x-10,c1.z,140),
    hint:()=>{if(ME.msState!==2){tutTab('y');return{h:TL('Yapı bölümünde parlayan Füze Sistemi düğmesine bas.','In Build, press the glowing Missile System button.'),g:'#bFuzeS'}}tutTab('a');
      if(tutFlags.fuze){const m=P.flatMap(D=>D.units).find(u=>u.type==='fuze'&&u.from===0&&!u.done);if(m){const y=fuzeY(m);camSet(m.x,m.z,140,-y*.71+140*.1);     // aim the camera at the missile itself, high in the air, not at the ground under it
return{h:TL('Füze uçuyor… nereye vurduğunu izle!','The missile is flying… watch where it hits!')}}
        if(!tutFlags.fuzeEnd)tutFlags.fuzeEnd=now();return{h:TL('Bum! Füze tam hedefe indi.','Boom! Right on target.')}}
      if(aim!=='fuze')return{h:TL('Parlayan Füze düğmesine bas.','Press the glowing Missile button.'),g:'#gAtk [data-k=fuze]'};const t=P[1].towers[0];return{h:TL('Şimdi yeşil halkadaki düşman kulesine dokun.','Now tap the enemy tower in the green ring.'),spot:t?{x:t.x,z:t.z}:c1}},
    done:()=>!!tutFlags.fuzeEnd&&now()-tutFlags.fuzeEnd>1800},
   {t:TL('Tersane ve gemi','Shipyard and warship'),x:TL('Gemiler denizden saldırır: kıyıdaki kuleleri ve düşman gemilerini döver.','Ships attack from the sea: they shell coastal towers and enemy ships.'),
    go:()=>look(DOCK[0].land.x,DOCK[0].land.z,120),
    hint:()=>{if(ME.ysState!==2){tutTab('y');return{h:TL('Yapı bölümünde parlayan Tersane düğmesine bas.','In Build, press the glowing Shipyard button.'),g:'#bTersane'}}tutTab('a');return{h:TL('Saldırı bölümünde parlayan Gemi düğmesine bas.','In Attack, press the glowing Ship button.'),g:'#gAtk [data-k=gemi]'}},
    done:()=>ME.units.some(u=>u.type==='gemi'&&u.from===0)},
   {t:TL('Düşman gemisini batır','Sink the enemy ship'),x:TL('Bir düşman gemisi geldi! Gemine dokunup seç, sonra düşman gemisine dokun: gemin ona kilitlenip ateş eder.','An enemy ship is here! Tap your ship to pick it, then tap the enemy ship: yours locks on and opens fire.'),tab:'a',
    go:()=>{const L0=LAUNCH[0].park,dk=DOCK[0],x=L0.x+Math.sin(dk.ang)*40,z=L0.z+Math.cos(dk.ang)*40,id=uid++,path=polyPath([{x:x+20,z},{x,z}]);ME.units.push({id,type:'gemi',from:1,path,s:0,hp:140,x:x+20,z,bomb:0,cd:0,end:path.len,lane:0,lx:0,lz:0,vx:0,vz:0,hold:true,cmd:true});tutFlags.foeShip=id;look(L0.x,L0.z,130)},
    hint:()=>{const mine=ME.units.find(u=>u.type==='gemi'&&u.from===0),foe=ME.units.find(u=>u.id===tutFlags.foeShip);if(!foe)return{h:''};
      if(!mine){tutTab('a');return{h:TL('Gemin yok! Parlayan Savaş Gemisi düğmesine bas.','No ship! Press the glowing Warship button.'),g:'#gAtk [data-k=gemi]'}}if(mine&&SEL.includes(mine.id))return{h:TL('Şimdi kırmızı halkadaki düşman gemisine dokun.','Now tap the enemy ship in the red ring.'),spot:{x:foe.x,z:foe.z,red:1}};return{h:TL('Önce yeşil halkadaki kendi gemine dokun.','First tap your own ship in the green ring.'),spot:mine?{x:mine.x,z:mine.z}:null}},
    done:()=>!ME.units.some(u=>u.id===tutFlags.foeShip&&!u.done&&u.hp>0)},
   {t:TL('Denizaltı ve balık adamlar','Submarine and frogmen'),x:TL('Denizaltı limanda bekler. Ona dokun, sonra düşman kalesine dokun: gizlice kıyıya yanaşır ve 10 balık adam indirir. Boş denize gönderirsen orada bekler, kimseyi indirmez.','The submarine waits at the dock. Tap it, then tap the enemy castle: it sneaks up to the shore and lands 10 frogmen. Send it to open sea and it just waits there.'),tab:'a',
    go:()=>look(DOCK[0].land.x,DOCK[0].land.z,120),
    hint:()=>{if(P[1].units.some(u=>u.type==='dalgic'&&u.from===0)){if(!tutFlags.frogT)tutFlags.frogT=now();return{h:TL('Balık adamlar karaya çıktı, sis atıp kaleye saldırıyorlar!','The frogmen are ashore, throwing smoke and storming the castle!')}}
      const sub=P.flatMap(D=>D.units).find(u=>u.type==='denizalti'&&u.from===0&&!u.done);
      if(!sub){if(ME.yard)return{h:TL('Denizaltı yapılıyor…','The submarine is being built…')};return{h:TL('Parlayan Denizaltı düğmesine bas.','Press the glowing Submarine button.'),g:'#gAtk [data-k=denizalti]'}}
      if(sub.hold&&ME.units.includes(sub)){if(SEL.includes(sub.id))return{h:TL('Şimdi kırmızı halkadaki düşman kalesine dokun.','Now tap the enemy castle in the red ring.'),spot:{x:c1.x,z:c1.z,red:1},look:[c1.x-30,c1.z,170]};return{h:TL('Yeşil halkadaki denizaltına dokun.','Tap your submarine in the green ring.'),spot:{x:sub.x,z:sub.z}}}
      camSet(sub.x,sub.z,120,120*.22);return{h:TL('Denizaltı kıyıya gidiyor, izle…','The submarine is heading for the shore, watch…')}},
    done:()=>!!tutFlags.frogT&&now()-tutFlags.frogT>2500},
   {t:TL('Uçakla bombala','Bomb from the air'),x:TL('Uçak düşman üssünün üstünden seçtiğin hatta geçer ve bombalar, sonra denizden dolaşıp eve döner, pistine iner ve pistin başında bekler. Orada hasarı yavaş yavaş onarılır; bir dahaki sefere yenisini almadan, bedavaya yine o kalkar. Pistte beklerken vurulabilir. Üssün üstünde 1’den 6’ya kadar hat vardır.','A bomber flies over the enemy base along the run you pick, bombs it, then swings out over the sea and comes home, lands and waits at the head of its runway. There it is slowly patched up, and next time it takes off again for free instead of a new one. On the runway it can be hit. There are runs 1 to 6 across the base.'),
    go:()=>RWY[0]&&look(RWY[0].c.x,RWY[0].c.z,130),
    hint:()=>{if(ME.hg||P.some(D=>D.units.some(u=>u.type==='ucak'&&u.from===0&&u.ph!=='park')))return TS[tutI].hint2();if(ME.rwState!==2){tutTab('y');return{h:TL('Yapı bölümünde parlayan Pist düğmesine bas.','In Build, press the glowing Runway button.'),g:'#bPist'}}tutTab('a');
      if(laneTo==null)return{h:TL('Saldırı bölümünde parlayan Bombardıman düğmesine bas.','In Attack, press the glowing Bomber button.'),g:'#gAtk [data-k=ucak]'};return{h:TL('Kırmızı noktalar bombaların düşeceği yer. İstersen sürükle ya da çevir, sonra Gönder.','The red dots are where the bombs fall. Drag or turn it if you like, then press Send.'),g:'#laneGo'}},
    hint2:()=>{const u=P.flatMap(D=>D.units).find(u=>u.type==='ucak'&&u.from===0&&!u.done&&u.ph!=='park');if(u&&u.nb>0)tutFlags.bombed=1;if(u&&u.ph!=='home'&&u.ph!=='land'&&!tutFlags.bombDone){camSet(u.x,u.z,130,-(u.alt||28)*.71+130*.1)}if(tutFlags.bombed&&(!u||u.ph==='home'||u.ph==='land')&&!tutFlags.bombDone)tutFlags.bombDone=now();
      return tutFlags.bombDone?{h:TL('Bombalar düştü! Uçak eve dönüyor.','Bombs away! The plane is heading home.')}:{h:TL('Uçak havalandı, bombalarını izle…','The plane is up, watch the bombs fall…')}},
    done:()=>!!tutFlags.bombDone&&now()-tutFlags.bombDone>1200},
   {t:TL('Kale yıkılır, onarılır','Castles crumble and get repaired'),x:TL('Kalen vurulduğu yerden yıkılır: köşe kuleleri, surlar ve ana kule ayrı ayrı çöker, üstündeki nişancı düşer. Kalenin canı biterse oyun biter! Kalene dokunup Onar’a basarsan işçiler yıkılanı yeniden örer.','Your castle crumbles where it is hit: corner towers, walls and the keep fall separately, and a marksman on top falls with them. If the castle runs out of health you are out! Tap it and press Repair: workers rebuild what fell.'),tab:'d',
    go:()=>{const S=SEGC[ME.seat]||[];for(const i of[0,4,1,8]){const q=S[i];if(!q)continue;castleHit(ME,i<8?q.x:null,i<8?q.z:null,SEG_HP*.85);boom(q.x,heightAt(q.x,q.z)+5,q.z,5,'#ff7a2a');burst(q.x,heightAt(q.x,q.z)+4,q.z,14,['#8a8478','#5d5850','#ff9a30'],10,1.2,.3)}csOf(ME)[8]=.55;ME.csd=true;if(ME.msState)wreckLauncher(ME);fxAt(ME,home0.x,home0.z,'yikil');look(home0.x,home0.z,95)},
    hint:()=>{if(ME.cfix)return{h:TL('İşçiler kaleni onarıyor, izle…','Workers are repairing your castle, watch…')};if(castleSel)return{h:TL('Parlayan Onar düğmesine bas.','Press the glowing Repair button.'),g:'#bFix'};return{h:TL('Yeşil halkadaki yıkık kalene dokun.','Tap your damaged castle in the green ring.'),spot:home0}},
    done:()=>!castleNeedsFix(ME)&&!ME.cfix},
   {t:TL('Köprüyü onar','Rebuild the bridge'),x:TL('Füzeler ve bombalar taş köprüleri yıkar; biri az önce yıkıldı. Köprü olmadan yürüyen askerler karşıya geçemez.','Missiles and bombs bring stone bridges down; one just fell. Without it, marching soldiers cannot cross.'),tab:'d',
    go:()=>{breakDuelBridge(0);look((DBR[0].a.x+DBR[0].b.x)/2,DBR[0].a.z,120)},
    hint:()=>{if(build!=='kopru')return{h:TL('Parlayan Köprü düğmesine bas.','Press the glowing Bridge button.'),g:'#gYap [data-k=kopru]'};return{h:TL('Şimdi yeşil halkadaki yıkık köprüye dokun.','Now tap the fallen bridge in the green ring.'),spot:{x:(DBR[0].a.x+DBR[0].b.x)/2,z:(DBR[0].a.z+DBR[0].b.z)/2}}},
    done:()=>!DBR[0].down},
   {t:TL('Hazırsın!','You are ready!'),x:TL('Sağ üstteki Ayarlar’dan yeni maç başlatabilir, Sohbet’ten arkadaşlarına yazabilirsin. Gerçek maçta altın azdır ve her şey biraz zaman alır: önce birkaç kule kur, kalene nişancı koy, sonra ordunu topla. Altın kendiliğinden gelmez: düşman askeri öldürmek, kule yıkmak ve kaleye vurmak altın kazandırır. Kalen hasar alınca onarmayı unutma. Bol şans!','Use Settings at the top right for a new match and Chat to talk to your friends. In a real match gold is short and everything takes a little time: build a few towers first, put marksmen on your castle, then gather your army. Gold does not come in by itself: killing enemy soldiers, knocking down towers and hitting castles is how you earn it. Repair your castle when it is hit. Good luck!'),info:true,last:true});
  // first of all, turn the map so the enemy castle is straight ahead
  const turned=()=>{const a=scrOf(c1.x,heightAt(c1.x,c1.z)+8,c1.z),b=scrOf(home0.x,heightAt(home0.x,home0.z)+8,home0.z);return !!(a&&b)&&Math.abs(view.yaw-view.tyaw)<.05&&b[1]-a[1]>Math.abs(b[0]-a[0])*1.4};
  TS.splice(1,0,{t:TL('Düşmanı karşına al','Face the enemy'),x:TL('Önce haritayı çevir: düşman kalesi ekranın ÜSTÜNDE, senin kalen ALTTA olsun. Böylece askerlerin hep ileri, yukarı doğru yürür ve her şeyi rahat görürsün. Sağ üstteki parlayan döndürme düğmelerini kullan.','First turn the map: the enemy castle at the TOP of the screen, yours at the BOTTOM. Then your soldiers always march forward, upwards, and you see everything easily. Use the glowing turn buttons at the top right.'),
    go:()=>{view.tyaw=0;look((home0.x+c1.x)/2,(home0.z+c1.z)/2-60,290)},
    hint:()=>turned()?{h:TL('Tamam! Düşman kalesi karşında.','Done! The enemy castle is straight ahead.')}:{h:TL('Parlayan ⟲ ya da ⟳ düğmesine bas. Kırmızı halkadaki düşman kalesi yukarı gelince dur.','Press the glowing ⟲ or ⟳ button. Stop when the enemy castle in the red ring is at the top.'),g:'#rotL,#rotR',spot:{x:c1.x,z:c1.z,red:1},look:[(home0.x+c1.x)/2,(home0.z+c1.z)/2-60,290]},
    done:turned});
}
function tutGlow(sel){if(sel){const e=document.querySelector(sel),g=e&&e.closest('.grp');if(g){const t=g.id==='gDef'?'d':g.id==='gYap'?'y':'a';if(document.body.dataset.tab!==t)document.body.dataset.tab=t}}if(TUT){const b=$('bar'),need=!!sel&&[...document.querySelectorAll(sel)].some(e=>b.contains(e));if(b.classList.contains('thide')===need)b.classList.toggle('thide',!need)}for(const e of document.querySelectorAll('.tglow'))if(!sel||!e.matches(sel))e.classList.remove('tglow');if(sel)for(const e of document.querySelectorAll(sel))e.classList.add('tglow')}
function tutShow(){const S=TS[tutI],p=$('tutP');if(!S)return;p.hidden=false;
  $('tutN').textContent=`${tutI+1} / ${TS.length}`;$('tutT').textContent=(S.ok?'✓ ':'')+S.t;$('tutX').textContent=S.x;$('tutX').hidden=tutMini&&!S.info&&!S.ok;$('tutM').textContent=tutMini?'▴':'▾';$('tutM').hidden=!!(S.info||S.ok);
  $('tutH2').textContent=S.ok?TL('Harika! Görev tamam. Hazır olunca İleri’ye bas.','Great! Job done. Press Next when you are ready.'):tutHint;$('tutH2').hidden=!S.ok&&!tutHint;
  $('tutB').disabled=tutI===0;const f=$('tutF');f.hidden=!(S.info||S.ok);f.textContent=S.last?TL('Bitir','Finish'):TL('İleri','Next');p.classList.toggle('ok',!!S.ok)}
function tutGo(i){tutI=clamp(i,0,TS.length-1);const S=TS[tutI];S.ok=false;tutMini=false;tutKey='';tutCamT=0;tutDone=0;tutHint='';setBuild(null);setAim(null);SEL=[];syncCmd();pick(null);castleSel=false;$('csel').hidden=true;if(S.tab)tutTab(S.tab);if(S.go&&!S.went){S.went=true;try{S.go()}catch(e){oops(e)}}tutShow()}
function tutTick(dt){
  ME.money=Math.max(ME.money,5000);ME.hp=CASTLE_HP;const E=P[1];E.money=0;E.hp=Math.max(E.hp,150);
  const S=TS[tutI];if(!S)return;
  if(!S.ok&&!S.info){let d=false;try{d=S.done()}catch(e){}if(d){S.ok=true;tutSpot=null;tutGlow(null);SES.para();setTimeout(()=>SES.para(),160);tutShow();return}}
  if(S.ok||S.info||!S.hint){tutSpot=null;tutGlow(S.ok||S.info?'#tutF':null);if(S.info&&tutHint!==''){tutHint='';tutShow()}return}
  let h={};try{h=S.hint()||{}}catch(e){}tutSpot=h.spot||null;
  // the spot to tap must be on screen: bring the camera to it when it is not
  if(tutSpot){const key=Math.round(tutSpot.x/25)+','+Math.round(tutSpot.z/25)+':'+tutI;if(key!==tutKey&&now()-tutCamT>2500){tutKey=key;tutCamT=now();vp.set(tutSpot.x,heightAt(tutSpot.x,tutSpot.z),tutSpot.z).project(camera);
    if(Math.abs(vp.x)>.6||vp.y>.7||vp.y<-.3||vp.z>1||view.td>170||view.td<60){const d=h.look?h.look[2]:clamp(view.td,95,130);camSet(h.look?h.look[0]:tutSpot.x,h.look?h.look[1]:tutSpot.z,d,d*.22)}}}tutGlow(h.g||null);if((h.h||'')!==tutHint){tutHint=h.h||'';tutShow()}}
function mkTut(){
  tutSteps();$('tutB').onclick=()=>tutGo(tutI-1);$('tutM').onclick=()=>{tutMini=!tutMini;tutShow()};
  document.body.classList.add('tut');
  // once the player starts doing the step, fold the explanation away: only the one-line task stays at the bottom
  const fold=e=>{const t=e.target;if(tutMini||!t||(t.closest&&t.closest('#tutP')))return;const S=TS[tutI];if(!S||S.info||S.ok)return;tutMini=true;tutShow()};addEventListener('pointerdown',fold,true);
  $('tutF').onclick=()=>{const S=TS[tutI];if(!S.info&&!S.ok)return;if(S.last){try{localStorage.setItem('cephe_egitim','1')}catch(e){}bye();return}tutGo(tutI+1)};
  // the dummy enemy holds a few towers to aim at
  const c=castlePos(1);P[1].money=500;for(const t of['ok','ok','top']){let done=false;for(let r=14;r<50&&!done;r+=3)for(let a=Math.PI*.6;a<Math.PI*1.4&&!done;a+=.25){const tw=addTower(P[1],t,Math.round(c.x+Math.cos(a)*r),Math.round(c.z+Math.sin(a)*r)*(t==='top'?1:(P[1].towers.length%2?1:-1)));if(tw){tw.bt=0;tw.mesh.sy=1;tw.mesh.tpl.dirty=true;done=true}}}
  P[1].units=P[1].units.filter(u=>u.type!=='isci');setInterval(()=>{if(tutDone>0){tutDone-=.25;if(tutDone<=0&&TS[tutI]&&TS[tutI].ok&&!TS[tutI].last)tutGo(tutI+1)}},250);
  tutGo(0)}
// ---------- faults ----------
// a bug must never stop the game: the frame and the simulation carry on, and the fault is logged so it can be fixed
let repN=0,oopsT=0;
function report(kind,msg,extra){console.warn('[report]',kind,String(msg).slice(0,400));if(repN>=15||!A.sb)return;repN++;
  try{const info=Object.assign({t:ME.t|0,duel:DUEL,fps:Math.round(fps),dpr:DPR,un:P.map(D=>D.units.length),sh:SHELLS.length,w:innerWidth,h:innerHeight,bots:P.filter(D=>D.bot).length},extra||{});
    A.sb.from('hata_kaydi').insert({ver:VER,kind:String(kind).slice(0,20),msg:String(msg).slice(0,1990),ua:navigator.userAgent.slice(0,290),info}).then(()=>{},()=>{})}catch(e){}}
function oops(e){console.error(e);const m=String(e&&e.message||e),st=String(e&&e.stack||'').split('\n').slice(0,6).join('\n');
  if(!oops.seen)oops.seen=new Set();if(!oops.seen.has(m)){oops.seen.add(m);report('hata',m+'\n'+st)}
  if(now()-oopsT>20000){oopsT=now();tip(TL('Küçük bir hata oldu, oyun devam ediyor (kaydedildi)','A small error happened, the game goes on (logged)'))}}
addEventListener('error',e=>{if(e&&e.error)oops(e.error)});addEventListener('unhandledrejection',e=>{const r=e&&e.reason;if(r&&r.stack&&/oyun\.js/.test(r.stack))oops(r)});
// a session that ended without closing cleanly (a hang) is reported the next time the game opens
try{const h=JSON.parse(localStorage.getItem('cephe_hb')||'null');if(h&&!h.clean&&Date.now()-h.at<3600e3&&Date.now()-h.at>8000)setTimeout(()=>report('donma','onceki oturum temiz kapanmadi',h),4000)}catch(e){}
const beat=clean=>{try{localStorage.setItem('cephe_hb',JSON.stringify({at:Date.now(),clean:clean?1:0,ver:VER,t:ME.t|0,fps:Math.round(fps),dpr:DPR,duel:DUEL,un:P.map(D=>D.units.length),sh:SHELLS.length,ended}))}catch(e){}};
setInterval(()=>{if(!document.hidden)beat(ended)},3000);
// phones zoom the page on a double tap (above all on a greyed-out button) or a pinch on the panels, and never zoom back: stop that, the map has its own zoom
{let lt=0;document.addEventListener('touchend',e=>{const t=performance.now();const g=e.target;if(t-lt<350&&g&&g.tagName!=='CANVAS'&&!(g.closest&&g.closest('button:not(:disabled),input,select,a')))e.preventDefault();lt=t},{passive:false});for(const ev of['gesturestart','gesturechange','dblclick'])document.addEventListener(ev,e=>e.preventDefault(),{passive:false})}
let hidAt=0;addEventListener('pagehide',()=>{SES.pause();beat(true)});addEventListener('beforeunload',()=>SES.pause());document.addEventListener('visibilitychange',()=>{hidAt=now();if(document.hidden)SES.pause();else SES.wake();beat(document.hidden||ended)});addEventListener('pageshow',()=>{if(!document.hidden)SES.wake()});addEventListener('blur',()=>{hidAt=now()});
cv.addEventListener('webglcontextlost',()=>{report('gpu','webgl context lost');tip(TL('Görüntü kısa süre kayboldu, yeniden kuruluyor…','The picture was lost for a moment, rebuilding…'))});
cv.addEventListener('webglcontextrestored',()=>{report('gpu','webgl context restored');for(const T of TPL.values())T.dirty=T.mem=true;tip(TL('Görüntü geri geldi','The picture is back'))});
setInterval(()=>{           // runs even when the tab is in the background
  const t=now(),dt=Math.min(1,(t-lastSim)/1000);lastSim=t;
  try{for(let r=dt;r>0;r-=.05)sim(Math.min(r,.05))}catch(e){oops(e)}
  drvAcc+=dt;if(DRV&&drvAcc>=(P.filter(p=>p.on&&!p.bot&&!p.dead).length>2?.11:.08)){drvAcc=0;try{driveSnap()}catch(e){}}
  snapAcc+=dt;if(snapAcc>=SNAP_IV()){snapAcc=0;try{snapshot();for(const D of P){if(!D.on||D===ME||D.bot||D.dead)continue;const gone=t-D.seen;
      if(gone>9000&&!D.gone){D.gone=true;tip(EN?`${D.name} lost the connection. Waiting 2 minutes for them to come back…`:`${D.name} oyundan düştü. Geri dönmesi için 2 dakika bekleniyor…`)}
      if(gone>GRACE)eliminate(D)}{const was=BOTL;BOTL=botHost()===A.seat;if(BOTL&&!was)takeBots();if(!BOTL&&was)for(const D of P)if(D.bot){D.units.length=0}}lostBanner(t);checkEnd()}catch(e){oops(e)}}
  saveAcc+=dt;if(saveAcc>=2){saveAcc=0;saveMatch()}
},33);
let longF=0,saveAcc=0,drvAcc=0;
// the screen running the computer players dropped out: this one carries on with them from what it last saw of them
function takeBots(){for(const D of P){if(!D.bot||!D.on||D.dead)continue;if(D.moneyV!=null)D.money=D.moneyV;if(D.tV!=null)D.t=D.tV;
  for(const o of D.remote.values()){const U=UNITS[o.type];if(!U||!CMDABLE.has(o.type)||o.type==='ucak'||o.fl&2)continue;const u={id:o.id,type:o.type,from:o.from,path:polyPath([{x:o.x,z:o.z},{x:o.x+.01,z:o.z}]),s:0,hp:Math.max(1,U.hp*(o.pct||1)),x:o.x,z:o.z,bomb:0,cd:0,end:0,lane:0,lx:0,lz:0,vx:0,vz:0,dir:o.dir||0};if(o.type==='drone')u.alt=o.y??DRONE_ALT;if(o.type==='balon')u.ammo=o.am??BAL_AMMO;D.units.push(u);const c=castlePos(D.seat);if(o.from!==D.seat)setRoute(u,D,[c]);else u.hold=true}
  D.remote.clear();D.fading.clear()}}
// reports go out five times a second in a 1v1 (three in a bigger match), so the other screens see every unit move smoothly
const SNAP_IV=()=>P.filter(p=>p.on&&!p.bot&&!p.dead).length<=2?.2:.3;
// never more than about 60 pictures a second, even on 90 and 120 Hz phones: the eye can't tell, the battery can
let lastDraw=0,capNow=12;const sunAt=new THREE.Vector3();
function setLoad(){SMOKE.cap=Math.round(SMOKE.cap0*(load?.5:1));FIRE.cap=Math.round(FIRE.cap0*(load?.6:1));while(SMOKE.list.length>SMOKE.cap)SMOKE.list.shift();while(FIRE.list.length>FIRE.cap)FIRE.list.shift();sun.shadow.needsUpdate=true}     // (shadows are only redrawn less often: switching them off would rebuild every shader and freeze the game)
// a phone left alone draws 30 pictures a second: nobody sees it, and it stays cool. The moment it is touched it goes back to 60
let inT=0;for(const ev of['pointerdown','pointermove','wheel','keydown'])addEventListener(ev,()=>{inT=performance.now()},{passive:true,capture:true});
function frame(t){requestAnimationFrame(frame);capNow=PHONE&&!DRV&&t-inT>2500?Math.max(31,frameCap):frameCap;if(t-lastDraw<capNow)return;lastDraw=t;try{frameBody(t)}catch(e){oops(e)}}
function frameBody(t){
  const raw=t-lastF;if(raw>2500&&!document.hidden&&lastF>0&&now()-hidAt>raw+500&&longF++<3)report('takilma','uzun kare '+Math.round(raw)+' ms');
  const dt=Math.min(.1,(t-lastF)/1000);lastF=t;const rdt0=clamp(raw/1000,.001,1);fps=lerp(fps,1/rdt0,Math.min(.5,rdt0*1.5));
  // sharpness follows the machine: the moment the picture starts to drag it is lowered a little, and raised again only after a long smooth spell
  const goal=capNow>20?30:60;slow=fps<goal*.78?slow+rdt0:0;fast=fps>goal*.94?fast+rdt0:0;const DMIN_=PHONE?Math.min(1.1,DPR0):.9;
  // (one short hitch does not blur the picture: first the smoke is thinned, and only a real, lasting drag costs sharpness, which comes back as soon as it is smooth again)
  if(slow>1.4&&load<1&&ME.t>3){load=1;lslow=0;setLoad();slow=.4}
  else if(slow>1.8&&DPR>DMIN_+.01&&ME.t>3){DPR=Math.max(DMIN_,DPR-(fps<goal*.5?.3:.15));renderer.setPixelRatio(DPR);size();slow=0;fast=0}
  else if(fast>9*(1+ups)&&DPR<DPR0&&ups<5){ups++;DPR=Math.min(DPR0,DPR+.15);renderer.setPixelRatio(DPR);size();fast=0}
  // still dragging at the lowest sharpness: thin the smoke, then redraw the shadows less often
  lslow=fps<goal*.75&&DPR<=DMIN_+.02?lslow+rdt0:0;lfast=fps>goal*.94?lfast+dt:0;
  if(lslow>3&&load<2){load++;lslow=0;lfast=0;setLoad()}else if(lfast>25&&load>0){load--;lfast=0;setLoad()}
  const p=view.d*dt*1.1;
  driveFrame();if(!DRV){
  if(keys.has('a')||keys.has('arrowleft'))panBy(-p,0);if(keys.has('d')||keys.has('arrowright'))panBy(p,0);
  if(keys.has('w')||keys.has('arrowup'))panBy(0,-p);if(keys.has('s')||keys.has('arrowdown'))panBy(0,p);if(keys.has('q')){keys.delete('q');turnMap(-1)}if(keys.has('e')){keys.delete('e');turnMap(1)}}
  {const vb=DRV?WBA:VIEW;view.tx=clamp(view.tx,-vb,vb);view.tz=clamp(view.tz,-vb,vb)}
  for(let i=floats.length-1;i>=0;i--){floats[i].t+=dt/1.1;if(floats[i].t>=1)floats.splice(i,1)}
  for(let i=marks.length-1;i>=0;i--){marks[i].t-=dt;if(marks[i].t<=0)marks.splice(i,1)}
  ambAcc+=dt;if(ambAcc>.3){ambAcc=0;ambience()}
  waterU.t.value=t/1000;if(SKYT)SKYT.value=t/1000;flashTick(dt);if(waterM)waterM.position.y=Math.sin(t/1400)*.06;applyCam(dt);drawUnits(dt);drawFx(dt);drawRipples(dt);
  // shadows are redrawn every second picture unless the view moved; at 60 a second nobody sees the difference
  {const moved=!sunAt.equals(sun.target.position);sunAt.copy(sun.target.position);const ev=(PHONE?3:2)*(load>1?3:load+1);sun.shadow.needsUpdate=sun.castShadow&&(moved?fno%(PHONE||load?2:1)===0:fno%ev===0)}
  if(window.CAMO){const c=window.CAMO;camera.position.set(c[0],c[1],c[2]);camera.lookAt(c[3],c[4],c[5])}renderer.render(scene,camera);drawOverlay();driveOverlay();
  hudAcc+=dt;if(hudAcc>.15){hudAcc=0;drawHud();syncDrive()}
  tipT-=dt;if(tipT<=0&&!$('tip').hidden)$('tip').hidden=true;
  if((fno=(fno||0)+1)%8===0)forestLOD();
}
let fno=0,lockTipT=0;
buildGround();buildOuter();if(!KARA){buildWater();buildBridges()}
if(KARA){let sd=(A.seed>>>0)||12345;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;let n=0;for(let t=0;t<600&&n<46;t++){const x=(R()*2-1)*(L-30),z=(R()*2-1)*(L-30);if(roadDist(x,z)<9||P.some((D,s)=>Math.hypot(x-castlePos(s).x,z-castlePos(s).z)<52)||RWY.some(r=>r&&Math.hypot(x-r.c.x,z-r.c.z)<40)||RALLY.some(r=>Math.hypot(x-r.x,z-r.z)<20))continue;try{crater(x,z,2.2+R()*3.4,true)}catch(e){}if(n<8)KFIRE.push({x,z});n++}}buildForest();buildVillages();buildDetail();buildTufts();try{buildDeco()}catch(e){oops(e)};buildUnits();loadChars();loadKK();buildSites();P.forEach(D=>{if(D.on)buildCastle(D.seat)});if(TUT)for(const D of P)if(D!==ME)D.msState=2;
size();mkHud();mkDrive();try{setTod(todMode)}catch(e){oops(e)}connect();applyCam(1);if(window.__AC)try{SES.init()}catch(e){}if(TUT)mkTut();if(A.rejoin)restoreMatch(A.rejoin);else if(KARA)for(const D of P){if(!D.on||!local(D)||!RWY[D.seat])continue;D.rwState=2;D.rwHp=RW_HP;clearRunway(D.seat);parkPlane(D);try{muster(D,'koc')}catch(e){}markBuilt(D)}
sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;if(!GFX[gfxMode].sh)sun.castShadow=false;
// draw every kind of object once, out of sight, so no shader is ever built in the middle of a fight
// shaders are compiled in the background before the first picture: one huge first frame can make a phone's GPU give up
await (async function warmUp(){
  for(const k in TOWERS)for(let l=1;l<=3;l++)towerTpl(k,l);for(const k in PROPM)fallPool(k);
  try{for(const k of WKT)wreckGeo(k);{let t=1500;for(const k of WKT)for(let v=1;v<WCUT[k].length;v++){t+=350;setTimeout(()=>{try{wreckGeo(k,v)}catch(e){}},t)}}const w0=new THREE.Mesh(wreckGeo('koc')[0].g,CHARM);w0.position.y=-300;w0.castShadow=true;scene.add(w0);for(const m of[SCRAP,SCRAPS,ragM()]){const q=new THREE.Mesh(RUBG[4],m);q.position.y=-300;q.castShadow=true;scene.add(q);setTimeout(()=>scene.remove(q),4000)}lampMats();setTimeout(()=>scene.remove(w0),4000)}catch(e){oops(e)}
  const back=[];mx.makeTranslation(0,-400,0);
  scene.traverse(o=>{if(o.isInstancedMesh&&o.count===0){back.push([o,o.visible]);o.count=1;o.visible=true;o.setMatrixAt(0,mx);o.instanceMatrix.needsUpdate=true}});
  for(const S of[SMOKE,FIRE]){S.P3.setXYZ(0,0,-400,0);S.C4.setXYZW(0,1,1,1,0);S.S2.setXY(0,1,0);for(const a of[S.P3,S.C4,S.S2])a.needsUpdate=true;S.geo.instanceCount=1}
  try{if(renderer.compileAsync)await Promise.race([renderer.compileAsync(scene,camera),new Promise(r=>setTimeout(r,12000))])}catch(e){}
  // draw the whole world once behind the loading screen, both forests included: otherwise the first look from far away has to send all of it to the graphics card at once, and the picture hangs
  const cull=[],vis=[];scene.traverse(o=>{if(o.isMesh&&o.frustumCulled){o.frustumCulled=false;cull.push(o)}});for(const m of[...FARF,...FTILES.flatMap(t=>[...t.hi,...t.lo])])if(!m.visible){m.visible=true;vis.push(m)}
  try{renderer.render(scene,camera)}catch(e){}
  for(const o of cull)o.frustumCulled=true;for(const m of vis)m.visible=false;
  for(const[o,v]of back){o.count=0;o.visible=v}for(const S of[SMOKE,FIRE])S.geo.instanceCount=0;mx.identity();
  for(const T of TPL.values())T.dirty=T.mem=true;
})();
requestAnimationFrame(frame);
window.__O={near4,FARQ,onFar,roadHome,bridgeTick,airRisk,foesOf,planeTick,clearRunway,parked,runOwn,get GSC(){return GSC},buildRunway,crownPress,gullScare,laneAsk,blast,get BIRDS(){return BIRDS},get LFALL(){return LFALL},hangDown,structs,spawnWreck,VILL,DOCK,LAUNCH,hangOf,outY:outerY,shoreOf,fixDuelBridge,outTop,OTREE,get SITES(){return SITES},get LMP(){return LMP},wreckOf,WRK,get WKQ(){return WKQ},CORPS,breakProp,logCrush,groundAt,dkH,areaOn,DBR,gov:()=>[fps,slow,fast,DPR,DPR0,load,capNow,ME.t],SHELLS,achOf,buyArcher,castleSolid,treeSolid,balNat,get load(){return load},get DPR(){return DPR},CARCH,PROPS,setTod,hangOf,skyRoute,losOK,planeAway,get sendUnit(){return sendUnit},RWY,pickFoe,bridgeSpot,THREE,CANG,LAUNCH,LOGS,obstacles,CH,CWALL,K_IN,setOKP:v=>{OKP=v},YARDM,launchFx,get KARCH(){return KARCH},get CARCH(){return CARCH},scene,makeTowerModel,dropModel,towerTpl,TPL,get CHR(){return CHR},polyPath,get midOwn(){return midOwn},MID,BDEB,parkPlane,rAt,get KARA(){return typeof KARA!=='undefined'&&KARA},muster,spawn,castlePos,makeIcons,PARTS,VILL,get RALLY(){return RALLY},get R(){return renderer},get rinfo(){const i=renderer.info;return{c:i.render.calls,t:i.render.triangles,g:i.memory.geometries,x:i.memory.textures,o:scene.children.length}},bridgeSpot,bridgeSpot0,heightAt,get tutSpot(){return tutSpot},get tutHint(){return tutHint},unitById,laneZ,setGfx,canBuild,get tutI(){return tutI},TS,tutGo,lockOrder,spawn,muster,BLD,TOWERS,KEEP,popOf,trainBuy,TQ,RALLY,atRally,orderRally,LAUNCH,DBR,breakDuelBridge,fixDuelBridge,landRoute,laneAsk,onChat,chatSend,FTILES,forestLOD,openRally,drawRally,report,applyCmd,order,myUnits,seaRoute,fleet,buildYard,landNear,tap,endBox,unitAtScreen,get SEL(){return SEL},set SEL(v){SEL=v},DOCK2:0,RWY,DOCK,PROPS,SHELLS,buildRunway,bridges,addBridge,breakBridge,breakFountain,get fountainDown(){return fountainDown},setAlly,allied,nav,navRoute,shoreOf,explode,fireAt,setTarget,set route(v){route=v},ALLY,P,sim,sendUnit,addTower,ME,finish,kill:eliminate,crater,sunk,heightAt,unitY,UNITS,camera,get ended(){return ended},get fps(){return fps},view,get DRV(){return DRV},enterDrive,exitDrive,driveFire,shotLand,driveAim,onShot,DRIVE,tutGo,tidyRoute,get TS(){return TS},syncCmd,seaOnScreen,worldAt};
