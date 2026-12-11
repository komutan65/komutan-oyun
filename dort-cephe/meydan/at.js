/* Büyük Harita — the horses: the Quaternius "Farm Animals" horse (CC0), baked frame by frame (model/at.bin),
   one instanced mesh per frame, each frame blended smoothly into the next on the graphics card.
   The coat takes each horse's own colour; mane, hooves, saddle and blanket keep theirs.
   seat[clip][frame] = [height, forward offset, pitch] of the saddle, so the rider rides with the horse's motion. */
import * as THREE from 'three';
const RIM='{float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);outgoingLight+=rim*.3*vec3(1.,.93,.8)*(.5+.5*diffuseColor.rgb);}\n';
const LOOP={idle:1,walk:1,run:1,graze:1};
export async function loadHorses(scene,CAP,V){
  const r=await fetch('model/at.bin?v='+V);if(!r.ok)throw new Error('at.bin');const buf=await r.arrayBuffer(),dv=new DataView(buf),jl=dv.getUint32(0,true),pad=a=>a+((4-a%4)%4);
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,jl)));let o=4+pad(jl);const nv=h.nv;
  const C8=new Uint8Array(buf,o,nv*3);o+=pad(nv*3);const K8=new Uint8Array(buf,o,nv);o+=pad(nv);
  // the model has no eyes: two small dark glossy ones are added, carried in every frame by three points of the head
  // (each side of the brow and the tip of the nose), so they turn and nod with it
  const EYE=new THREE.IcosahedronGeometry(1,1).toNonIndexed().attributes.position.array,EN=EYE.length/3,AL=724,AR=1654,AN=264,eyeOk=nv>AR&&nv>AL;
  const HL=new THREE.IcosahedronGeometry(1,0).toNonIndexed().attributes.position.array,HN=HL.length/3,NE=eyeOk?(EN+HN)*2:0,nv2=nv+NE;
  const C2=new Float32Array(nv2*3),K2=new Float32Array(nv2);for(let i=0;i<nv*3;i++)C2[i]=Math.pow(C8[i]/255,2.2);for(let i=0;i<nv;i++)K2[i]=K8[i];
  for(let i=nv;i<nv2;i++){const hl=((i-nv)%(EN+HN))>=EN;C2[i*3]=hl?.9:.02;C2[i*3+1]=hl?.9:.012;C2[i*3+2]=hl?.92:.008;K2[i]=1}     // a dark brown eye with a glint of light in it
  const withEyes=P=>{if(!eyeOk)return P;const Q=new Float32Array(nv2*3);Q.set(P);const g=i=>[P[i*3],P[i*3+1],P[i*3+2]],L=g(AL),R=g(AR),N=g(AN);
    const c=[(L[0]+R[0])/2,(L[1]+R[1])/2,(L[2]+R[2])/2],sx=[L[0]-R[0],L[1]-R[1],L[2]-R[2]],hw=Math.hypot(...sx)/2;sx[0]/=2*hw;sx[1]/=2*hw;sx[2]/=2*hw;
    let f=[N[0]-c[0],N[1]-c[1],N[2]-c[2]];const d=f[0]*sx[0]+f[1]*sx[1]+f[2]*sx[2];f=[f[0]-sx[0]*d,f[1]-sx[1]*d,f[2]-sx[2]*d];const fl=Math.hypot(...f)||1;f=f.map(v=>v/fl);
    const up=[sx[1]*f[2]-sx[2]*f[1],sx[2]*f[0]-sx[0]*f[2],sx[0]*f[1]-sx[1]*f[0]],sg=up[1]<0?-1:1;
    let o=nv*3;for(const side of[1,-1]){const e=[0,1,2].map(k=>c[k]+sx[k]*side*hw*.86+f[k]*.15+up[k]*sg*-.22);const ax=[0,1,2].map(k=>sx[k]*side),fw=f,uu=up.map(v=>v*sg),put=(arr,n,cx,r0,r1,r2)=>{for(let j=0;j<n;j++){const a=arr[j*3]*r0,b=arr[j*3+1]*r1,c2=arr[j*3+2]*r2;for(let k=0;k<3;k++)Q[o+k]=cx[k]+ax[k]*a*.6+uu[k]*b+fw[k]*c2;o+=3}};
      put(EYE,EN,e,.06,.045,.07);put(HL,HN,[0,1,2].map(k=>e[k]+ax[k]*.04+uu[k]*.018+fw[k]*.025),.016,.016,.016)}
    return Q};
  const colA=new THREE.BufferAttribute(C2,3),keepA=new THREE.BufferAttribute(K2,1);
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:0,flatShading:false});
  mat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aKeep;attribute vec3 p2;attribute vec3 n2;attribute float aBl;attribute float aRid;varying float vKeep;')
    .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(mix(normal,n2,aBl));\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif')
    .replace('#include <begin_vertex>','vec3 transformed=mix(position,p2,aBl);if(aKeep>1.5&&aRid<.5)transformed=vec3(0.);')
    // the coat: vertex colour times the horse's own colour; the rest keeps its own colour
    .replace('#include <color_vertex>','#include <color_vertex>\nvKeep=aKeep;\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb=mix(color.rgb*instanceColor.rgb,color.rgb,min(aKeep,1.));\n#endif');
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',RIM+'#include <opaque_fragment>')};
  const dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});dm.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 p2;attribute float aBl;attribute float aKeep;attribute float aRid;').replace('#include <begin_vertex>','vec3 transformed=mix(position,p2,aBl);if(aKeep>1.5&&aRid<.5)transformed=vec3(0.);')};
  const clips={};
  for(const k of h.order){const n=h.clips[k].n,ms=[];
    for(let f=0;f<n;f++){const a=new Int16Array(buf,o,nv*3);o+=pad(nv*6);const P0=new Float32Array(nv*3);for(let i=0;i<P0.length;i++)P0[i]=a[i]*h.q;const P=withEyes(P0);
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('color',colA);g.setAttribute('aKeep',keepA);g.computeVertexNormals();g.computeBoundingSphere();
      g.setAttribute('aBl',new THREE.InstancedBufferAttribute(new Float32Array(CAP),1));g.setAttribute('aRid',new THREE.InstancedBufferAttribute(new Float32Array(CAP),1));
      const m=new THREE.InstancedMesh(g,mat,CAP);m.customDepthMaterial=dm;m.castShadow=true;m.frustumCulled=false;m.count=0;m.visible=false;m.setColorAt(0,new THREE.Color('#fff'));m.userData.n=0;scene.add(m);ms.push(m)}
    // some looping clips end in a run of frames that only repeat the first pose (the walk: half its frames stand still): those are dropped,
    // so the legs never stop for half a stride while the horse keeps moving
    if(LOOP[k]){const P0=ms[0].geometry.attributes.position.array,same=m=>{const P=m.geometry.attributes.position.array;for(let i=0;i<P.length;i+=7)if(Math.abs(P[i]-P0[i])>.012)return false;return true};while(ms.length>2&&same(ms[ms.length-1])){const m=ms.pop();scene.remove(m)}}
    const n2=ms.length;ms.forEach((m,i)=>{const nx=ms[LOOP[k]?(i+1)%n2:Math.min(n2-1,i+1)].geometry;m.geometry.setAttribute('p2',nx.attributes.position);m.geometry.setAttribute('n2',nx.attributes.normal)});
    clips[k]=ms}
  // ph: 0..1 through the clip. Returns the saddle [height, forward, pitch] at that moment, for the rider
  const S3=[0,0,0];
  function push(clip,ph,m4,coat,rid=true){const cl=clips[clip]||clips.idle,sd=h.seat[clips[clip]?clip:'idle'],n=cl.length,x=(LOOP[clip]?((ph%1)+1)%1:Math.min(.999,Math.max(0,ph)))*n,f=Math.min(n-1,Math.floor(x)),b=x-f,f2=LOOP[clip]?(f+1)%n:Math.min(n-1,f+1);
    for(let k=0;k<3;k++)S3[k]=sd[f][k]+(sd[f2][k]-sd[f][k])*b;
    const m=cl[f],i=m.userData.n;if(i>=CAP)return S3;m.userData.n++;m.setMatrixAt(i,m4);m.setColorAt(i,coat);m.geometry.attributes.aBl.array[i]=b;m.geometry.attributes.aRid.array[i]=rid?1:0;return S3}
  function flush(){for(const k in clips)for(const m of clips[k]){const n=m.userData.n,was=m.count;m.count=n;m.visible=n>0;if(n||was){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.geometry.attributes.aBl.needsUpdate=true;m.geometry.attributes.aRid.needsUpdate=true}m.userData.n=0}}
  return{push,flush,seat:h.seat}}
