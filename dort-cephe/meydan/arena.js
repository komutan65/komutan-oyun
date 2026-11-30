/* Büyük Harita — the Great Arena: a round stone amphitheatre near the middle of the land. A sand floor ringed by a wall,
   tiers of seats climbing behind it, four great gates with towers, banners of every colour on the rim and braziers by the gates.
   The last commanders meet here; the closing ring ends round it. Every wall and tier is solid; the gates are the way in. */
import * as THREE from 'three';
import {ARENA} from './dunya.js?v=20261130f';
import {S,merge,col,tbox,tcyl,brickTex,seeThrough} from './sahne.js?v=20261130f';

const GATES=[0,Math.PI/2,Math.PI,Math.PI*1.5],GW=5.2;     // half width of each gateway (m)
const inGate=(a,r)=>GATES.some(g=>{let d=Math.abs(((a-g)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI);return d*r<GW});
export function makeArena(){const A=ARENA,Y=A.y,segs=[],stone=[],seat=[],deco=[],glow=[];
  const W=(r,a)=>({x:A.x+Math.cos(a)*r,z:A.z+Math.sin(a)*r});
  // the sand floor, a darker ring painted round its middle
  {const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.fillStyle='#d9c08a';g.fillRect(0,0,256,256);
    for(let i=0;i<5000;i++){const v=180+Math.random()*60|0;g.fillStyle=`rgba(${v},${v-25},${v-80},.35)`;g.fillRect(Math.random()*256,Math.random()*256,2,2)}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(10,10);t.colorSpace=THREE.SRGBColorSpace;
    const f=new THREE.Mesh(new THREE.CircleGeometry(A.r+1,72).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:t}));f.position.set(A.x,Y+.06,A.z);f.receiveShadow=true;S.scene.add(f);
    for(const[r0,r1,cl]of[[A.r*.32,A.r*.36,'#a8814e'],[A.r*.62,A.r*.645,'#b89160'],[0,A.r*.07,'#8f6a3e']]){const m=new THREE.Mesh(new THREE.RingGeometry(r0,r1,64).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:cl}));m.position.set(A.x,Y+.08,A.z);m.receiveShadow=true;S.scene.add(m)}}
  // the inner wall: stone blocks round the floor, broken only by the four gateways
  const N=96,Rw=A.r+1.2;for(let i=0;i<N;i++){const a0=i/N*Math.PI*2,a1=(i+1)/N*Math.PI*2,am=(a0+a1)/2;if(inGate(am,Rw))continue;
    const p0=W(Rw,a0),p1=W(Rw,a1),len=Math.hypot(p1.x-p0.x,p1.z-p0.z)+.05,h=4.2;
    const b=tbox(1.6,h,len,'#efe6d4');b.rotateY(-am);b.translate((p0.x+p1.x)/2,Y+h/2,(p0.z+p1.z)/2);stone.push(b);
    const cap=tbox(2,.35,len,'#d8ccb4');cap.rotateY(-am);cap.translate((p0.x+p1.x)/2,Y+h+.17,(p0.z+p1.z)/2);stone.push(cap);
    segs.push([p0.x,p0.z,p1.x,p1.z,1.1])}
  // the tiers of seats, each a step higher and further out, with the gateways cut through them
  const T=6,dr=(A.R-Rw-1)/T;for(let k=0;k<T;k++){const r=Rw+1+dr*(k+.5),h=4.6+k*1.05;
    for(let i=0;i<N;i++){const a0=i/N*Math.PI*2,a1=(i+1)/N*Math.PI*2,am=(a0+a1)/2;if(inGate(am,r))continue;const p0=W(r,a0),p1=W(r,a1),len=Math.hypot(p1.x-p0.x,p1.z-p0.z)+.05;
      const b=tbox(dr+.05,h,len,k%2?'#e4d8c2':'#efe6d4');b.rotateY(-am);b.translate((p0.x+p1.x)/2,Y+h/2,(p0.z+p1.z)/2);stone.push(b);
      if(i%2===0){const sb=new THREE.BoxGeometry(dr*.32,.14,len*.9);sb.rotateY(-am);sb.translate((p0.x+p1.x)/2,Y+h+.1,(p0.z+p1.z)/2);seat.push(col(sb,['#7a4a32','#5a6470','#6e5a3a','#80604a'][(i+k)%4]))}}}
  // the outer face: a ring of arches standing on the top tier, and a solid ring for walking against
  {const r=A.R,h=4.6+T*1.05;for(let i=0;i<N;i+=2){const am=(i+.5)/N*Math.PI*2;if(inGate(am,r))continue;const p=W(r,am);const pl=tbox(1.3,h+3.5,1.3,'#d8ccb4');pl.translate(p.x,Y+(h+3.5)/2,p.z);stone.push(pl)}
    for(let i=0;i<N;i++){const a0=i/N*Math.PI*2,a1=(i+1)/N*Math.PI*2,am=(a0+a1)/2;if(inGate(am,r))continue;const p0=W(r,a0),p1=W(r,a1),len=Math.hypot(p1.x-p0.x,p1.z-p0.z)+.05;const b=tbox(1,1,len,'#cfc2a8');b.rotateY(-am);b.translate((p0.x+p1.x)/2,Y+h+3.2,(p0.z+p1.z)/2);stone.push(b);
      segs.push([p0.x,p0.z,p1.x,p1.z,1])}
    // the sides of each gateway: the passage runs straight through, never into the seats
    for(const g of GATES)for(const sd of[-1,1]){for(let k=0;k<=14;k++){const rr=Rw+(r-Rw)*k/14,a=g+sd*(GW+.6)/rr,q=W(rr,a);segs.push([q.x,q.z,q.x,q.z,.7])}}}
  // great gate towers either side of each gateway, with a lintel and a banner
  const BC=['#c0392b','#2980b9','#27ae60','#f1c40f','#8e44ad','#e67e22'];
  for(const g of GATES){for(const sd of[-1,1]){const a=g+sd*(GW+2.4)/Rw;for(const r of[Rw+1,A.R]){const p=W(r,a);const tw=tcyl(2.2,2.5,12,10,'#e8dfcc');tw.translate(p.x,Y+6,p.z);stone.push(tw);
        const cap=tcyl(2.6,2.2,1,10,'#d4c7ad');cap.translate(p.x,Y+12.4,p.z);stone.push(cap);const rf=new THREE.ConeGeometry(2.8,3.4,10);rf.translate(p.x,Y+14.6,p.z);deco.push(col(rf,'#9a3b2b'));segs.push([p.x,p.z,p.x,p.z,2.6])}}
    const l0=W(Rw+.4,g),l1=W(A.R,g);const li=tbox(A.R-Rw+1,1.6,GW*2+2,'#e0d6c0');li.rotateY(-g);li.translate((l0.x+l1.x)/2,Y+9.2,(l0.z+l1.z)/2);stone.push(li)}
  // banners on the rim, every colour
  for(let i=0;i<24;i++){const am=(i+.25)/24*Math.PI*2;if(inGate(am,A.R))continue;const p=W(A.R+.2,am),h=4.6+T*1.05+3.7;const pole=new THREE.CylinderGeometry(.08,.1,4.4,6);pole.translate(p.x,Y+h+2.2,p.z);deco.push(col(pole,'#5a3c1e'));
    const fl=new THREE.BoxGeometry(.06,1.8,2.4);fl.translate(0,0,1.2);fl.rotateY(-am+Math.PI/2);fl.translate(p.x,Y+h+3.4,p.z);deco.push(col(fl,BC[i%BC.length]))}
  // braziers by each gateway, inside: stone bowls with a glowing heart
  for(const g of GATES)for(const sd of[-1,1]){const a=g+sd*(GW+1.4)/(A.r-2),p=W(A.r-2.2,a);const b=tcyl(.7,.4,1.6,10,'#8a8278');b.translate(p.x,Y+.8,p.z);stone.push(b);const gl=new THREE.SphereGeometry(.55,10,8);gl.scale(1,.6,1);gl.translate(p.x,Y+1.75,p.z);glow.push(col(gl,'#ffb347'));segs.push([p.x,p.z,p.x,p.z,.8])}
  // striped awnings over part of the seats, leaning in from the rim, and torches all round the inner wall
  {const h=4.6+T*1.05+3.6,AC=['#b8382a','#f2e6c8'];for(let i=0;i<N;i+=1){const am=(i+.5)/N*Math.PI*2;if(inGate(am,A.R)||Math.floor(i/12)%2)continue;const p0=W(A.R-.2,am),len=A.R*Math.PI*2/N+.1,w=(A.R-Rw)*.55;
      const g=new THREE.BoxGeometry(w,.08,len);g.translate(-w/2,0,0);g.rotateZ(-.32);g.rotateY(-am);g.translate(p0.x,Y+h,p0.z);deco.push(col(g,AC[i%2]))}
    for(let i=0;i<24;i++){const am=(i+.5)/24*Math.PI*2;if(inGate(am,Rw))continue;const p=W(Rw-.9,am);const po=new THREE.CylinderGeometry(.06,.08,1.6,5);po.translate(p.x,Y+4.2+.8,p.z);deco.push(col(po,'#3a2a1a'));const fl=new THREE.SphereGeometry(.22,8,6);fl.scale(1,1.5,1);fl.translate(p.x,Y+5.8,p.z);glow.push(col(fl,'#ffa23a'))}}
  // the Duel Stone in the middle: a dark standing stone ringed with gold, where the last commanders call each other out
  {const p={x:A.x,z:A.z};const ob=new THREE.CylinderGeometry(.7,1.2,5.5,6);ob.translate(p.x,Y+2.75,p.z);stone.push(col(ob,'#6b6458'));const cap=new THREE.OctahedronGeometry(.8,0);cap.scale(1,1.4,1);cap.translate(p.x,Y+6.3,p.z);glow.push(col(cap,'#ffd36a'));
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2,q=new THREE.BoxGeometry(.5,.3,1.6);q.rotateY(-a);q.translate(p.x+Math.cos(a)*3.2,Y+.15,p.z+Math.sin(a)*3.2);stone.push(col(q,'#8a7a5a'))}segs.push([p.x,p.z,p.x,p.z,1.3]);
    const r=new THREE.Mesh(new THREE.RingGeometry(5.6,6.4,48).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffd36a',transparent:true,opacity:.55,depthWrite:false}));r.position.set(p.x,Y+.12,p.z);S.scene.add(r);A.ringM=r}
  const sm=seeThrough(new THREE.MeshLambertMaterial({map:brickTex(),vertexColors:true}),'arena');
  const add=(list,mat)=>{if(!list.length)return;const m=new THREE.Mesh(merge(list,true),mat);m.castShadow=m.receiveShadow=true;S.scene.add(m);return m};
  add(stone,sm);add(seat,new THREE.MeshLambertMaterial({vertexColors:true}));add(deco,new THREE.MeshLambertMaterial({vertexColors:true}));
  const gm=new THREE.Mesh(merge(glow),new THREE.MeshBasicMaterial({vertexColors:true}));S.scene.add(gm);
  A.segs=segs;
  // the two places the duellists come in at: just inside the east and west gateways, facing each other
  A.spots=[{x:A.x+(A.r-9),z:A.z,a:-Math.PI/2},{x:A.x-(A.r-9),z:A.z,a:Math.PI/2}];
  return A}
