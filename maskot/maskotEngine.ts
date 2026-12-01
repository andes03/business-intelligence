// @ts-nocheck
/* Maskot Govtech BNI 3D (versi Mint): geometri, tekstur, shader, rig, pose, dan ekspresi
   diambil dari Maskot_Govtech_BNI_3D_Mint.html. Dibuang: panel kontrol, pertunjukan,
   balon bicara, konfeti, dan kamera putar 360°. Wujud "Marah" tetap dibangun tetapi
   selalu 0 (tidak dipakai di tombol), dan lantai hologram disembunyikan.
   Ditambahkan untuk tombol: terbang dengan api roket, salto, superhero landing, debu. */
import * as THREE from "three";

const V3=THREE.Vector3;
const TAU=Math.PI*2,DEG=Math.PI/180;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const spow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
const wrapPi=a=>Math.atan2(Math.sin(a),Math.cos(a));
const gauss=(x,w)=>Math.exp(-(x*x)/(w*w));
const env=(t,d)=>t>=0&&t<d?Math.sin(Math.PI*t/d):0;

/** Muat semua gambar; gagal satu = gagal semua, pemanggil memakai poster. */
async function loadImages(urls){
  const entries=await Promise.all(Object.entries(urls).map(([k,src])=>new Promise((ok,fail)=>{
    const i=new Image();i.crossOrigin='anonymous';i.onload=()=>ok([k,i]);i.onerror=()=>fail(new Error('Gagal memuat aset maskot: '+k));i.src=src;
  })));
  return Object.fromEntries(entries);
}

/** Bangun maskot pada kanvas. Melempar error bila WebGL atau aset tidak tersedia. */
export async function createMaskot(gl,assetUrls){
const IMG=await loadImages(assetUrls);
const still=false;
// Perangkat sentuh (iPhone dll.) membatasi memori tab dengan ketat; bila terlampaui,
// Safari menutup lalu me-reload halaman. Di sana tekstur, resolusi dan bayangan diperkecil.
const HEMAT=matchMedia("(pointer: coarse)").matches||(navigator.deviceMemory||8)<=4;
const renderer=new THREE.WebGLRenderer({canvas:gl,antialias:true,alpha:true});

renderer.setClearColor(0,0);
renderer.toneMapping=THREE.NeutralToneMapping;
renderer.toneMappingExposure=1.0;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
const maxAniso=Math.min(HEMAT?4:16,renderer.capabilities.getMaxAnisotropy());

const scene=new THREE.Scene();
const pm=new THREE.PMREMGenerator(renderer);
// painted studio: bright overhead, warm bounce from below, cyan kickers behind
function studioEnv(){
  const W=1024,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#ffffff');g.addColorStop(.32,'#fbfcfe');g.addColorStop(.47,'#e2e6ec');g.addColorStop(.53,'#b4bac4');g.addColorStop(.6,'#f6e4dc');g.addColorStop(1,'#ffd9c8');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  c.filter='blur(16px)';
  const box=(az,el,w,h,col)=>{const x=(az/360+.5)*W,y=(.5-el/180)*H;c.fillStyle=col;for(const o of [-W,0,W])c.fillRect(x+o-w/2,y-h/2,w,h)};
  box(-48,42,190,150,'#ffffff');box(62,30,130,170,'#fff6ea');box(0,74,420,70,'#ffffff');
  box(150,-6,110,120,'#39d4ff');box(-150,-6,110,120,'#39d4ff');box(180,20,160,90,'#dff3ff');
  box(90,-30,120,60,'#ffa75e');box(-90,-30,120,60,'#ffa75e');
  c.filter='none';
  const t=new THREE.CanvasTexture(cv);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;
  const e=pm.fromEquirectangular(t).texture;t.dispose();return e;
}
function metalEnv(){
  const W=1024,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#ffffff');g.addColorStop(.28,'#ececec');g.addColorStop(.46,'#8c8c8c');g.addColorStop(.6,'#585858');g.addColorStop(.8,'#a0a0a0');g.addColorStop(1,'#cfcfcf');
  c.fillStyle=g;c.fillRect(0,0,W,H);c.filter='blur(10px)';c.fillStyle='#fff';
  for(const [x,y,w,h] of [[.32,.2,.13,.3],[.68,.26,.09,.26],[.5,.1,.36,.1],[.1,.3,.06,.2],[.9,.3,.06,.2]])for(const o of [-W,0,W])c.fillRect(x*W+o-w*W/2,y*H-h*H/2,w*W,h*H);
  c.filter='none';
  const t=new THREE.CanvasTexture(cv);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;
  const e=pm.fromEquirectangular(t).texture;t.dispose();return e;
}
const METAL_ENV=metalEnv();
scene.environment=studioEnv();
scene.environmentIntensity=.84;
const camera=new THREE.PerspectiveCamera(24,1,.1,60);

const hemi=new THREE.HemisphereLight(0xffffff,0xffc9ae,.3);scene.add(hemi);
const key=new THREE.DirectionalLight(0xffffff,1.35);
key.position.set(2.2,6,6.5);key.castShadow=true;
key.shadow.mapSize.set(HEMAT?512:1024,HEMAT?512:1024);key.shadow.autoUpdate=false;
Object.assign(key.shadow.camera,{left:-2,right:2,top:3.3,bottom:-.4,near:2,far:14});
key.shadow.bias=-.00035;key.shadow.normalBias=.016;key.shadow.radius=6;
scene.add(key);
const fill=new THREE.DirectionalLight(0xffe7d2,.38);fill.position.set(-5,2,4);scene.add(fill);
const rim=new THREE.DirectionalLight(0x8fe6ff,1.15);rim.position.set(-1.5,3,-6);scene.add(rim);
const mkCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function asTex(src,{rx=1,ry=1,wrap=THREE.RepeatWrapping}={}){
  const t=src instanceof HTMLCanvasElement?new THREE.CanvasTexture(src):new THREE.Texture(src);
  t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=wrap;t.repeat.set(rx,ry);t.anisotropy=maxAniso;t.needsUpdate=true;
  return t;
}

const turbanTex=asTex(IMG.turban,{wrap:THREE.ClampToEdgeWrapping});

// cape: the user's own back-view batik, framed with a gold hem and a V collar
const capeCanvas=(()=>{
  const W=2048,H=1536,CK=HEMAT?.5:1,cv=mkCanvas(W*CK,H*CK),c=cv.getContext('2d');c.scale(CK,CK);
  {const rg=c.createLinearGradient(0,0,0,H);rg.addColorStop(0,'#7e0d14');rg.addColorStop(.55,'#ab1520');rg.addColorStop(1,'#cf2a31');c.fillStyle=rg;c.fillRect(0,0,W,H);
  c.strokeStyle='rgba(255,205,90,.22)';c.lineWidth=7;
  for(let i=1;i<6;i++){c.beginPath();c.moveTo(W*i/6,230);c.lineTo(W*i/6,H-100);c.stroke()}
  for(let j=1;j<4;j++){c.beginPath();c.moveTo(90,230+(H-330)*j/4);c.lineTo(W-90,230+(H-330)*j/4);c.stroke()}}
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#ffd24a');g.addColorStop(.6,'#ffb31e');g.addColorStop(1,'#f79a10');
  c.fillStyle=g;c.fillRect(0,0,66,H);c.fillRect(W-66,0,66,H);c.fillRect(0,H-86,W,86);
  c.fillStyle='#6d0a10';c.fillRect(66,0,10,H-86);c.fillRect(W-76,0,10,H-86);c.fillRect(66,H-96,W-132,10);
  c.beginPath();c.moveTo(0,0);c.lineTo(W,0);c.lineTo(W,40);c.lineTo(W/2,200);c.lineTo(0,40);c.closePath();c.fillStyle=g;c.fill();
  c.lineWidth=11;c.strokeStyle='#6d0a10';c.beginPath();c.moveTo(0,46);c.lineTo(W/2,210);c.lineTo(W,46);c.stroke();
  return cv;
})();
const capeTex=asTex(capeCanvas,{wrap:THREE.ClampToEdgeWrapping});

/* ================= materials ================= */
const phys=o=>new THREE.MeshPhysicalMaterial({roughness:.35,metalness:0,clearcoat:.5,clearcoatRoughness:.25,...o});
const M={
  white:phys({color:0xa9ead2,roughness:.24,metalness:.4,clearcoat:1,clearcoatRoughness:.1,envMap:METAL_ENV,envMapIntensity:1.15}),
  gold:new THREE.MeshStandardMaterial({color:0x3fd6a6,metalness:.55,roughness:.25,envMap:METAL_ENV,envMapIntensity:1.2,emissive:0x12a077,emissiveIntensity:.5}),
  orange:new THREE.MeshStandardMaterial({color:0x7fd9bb,metalness:.5,roughness:.28,envMap:METAL_ENV,envMapIntensity:1.2,emissive:0x0a5a42,emissiveIntensity:.2,emissiveIntensity:.25}),
  navy:new THREE.MeshStandardMaterial({color:0x2f7a66,metalness:.55,roughness:.26,envMap:METAL_ENV,envMapIntensity:.9}),
  glove:new THREE.MeshStandardMaterial({color:0xd8f8ea,metalness:.8,roughness:.24,envMap:METAL_ENV,envMapIntensity:1.5}),
  black:new THREE.MeshStandardMaterial({color:0x101317,roughness:.22}),
  cloth:o=>new THREE.MeshStandardMaterial({roughness:.48,metalness:0,...o}),
};

/* ================= geometry helpers ================= */
function surf(f,nu,nv,{uv=null,flip=false}={}){
  const n=(nu+1)*(nv+1),P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),I=[];
  const p=new V3,a=new V3,b=new V3,c=new V3,d=new V3,e=1.5e-3;
  let k=0;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++,k++){
    const u=i/nu,v=j/nv;f(u,v,p);
    f(u+e,v,a);f(u-e,v,b);f(u,v+e,c);f(u,v-e,d);
    a.sub(b);c.sub(d);a.cross(c).normalize();if(flip)a.negate();
    P.set([p.x,p.y,p.z],k*3);N.set([a.x,a.y,a.z],k*3);
    const t=uv?uv(u,v):[u,v];U[k*2]=t[0];U[k*2+1]=t[1];
  }
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    const A=j*(nu+1)+i,B=A+1,C=A+nu+2,D=A+nu+1;
    if(flip)I.push(A,C,B,A,D,C);else I.push(A,B,C,A,C,D);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));
  g.setAttribute('uv',new THREE.BufferAttribute(U,2));g.setIndex(I);return g;
}
function superQuad(a,b,c,p,ws=72,hs=48){
  const g=new THREE.SphereGeometry(1,ws,hs),P=g.attributes.position,N=g.attributes.normal;
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
    const s=Math.pow(Math.pow(Math.abs(x),p)+Math.pow(Math.abs(y),p)+Math.pow(Math.abs(z),p),1/p);
    const X=x/s,Y=y/s,Z=z/s;P.setXYZ(i,a*X,b*Y,c*Z);
    const n=new V3(spow(X,p-1)/a,spow(Y,p-1)/b,spow(Z,p-1)/c).normalize();N.setXYZ(i,n.x,n.y,n.z);
  }
  return g;
}
// tapered capsule hanging from y=0 down to y=-len
function limb(r1,r2,len,seg=40){
  const pts=[];
  for(let i=0;i<=8;i++){const a=-Math.PI/2+i/8*Math.PI/2;pts.push(new THREE.Vector2(Math.max(.0001,Math.cos(a)*r2),-len+Math.sin(a)*r2))}
  for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;pts.push(new THREE.Vector2(Math.max(.0001,Math.cos(a)*r1),Math.sin(a)*r1))}
  return new THREE.LatheGeometry(pts,seg);
}
const lathe=(pts,seg=48)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);
function smoothLathe(pts,n=48,seg=64){
  const curve=new THREE.SplineCurve(pts.map(p=>new THREE.Vector2(p[0],p[1])));
  return new THREE.LatheGeometry(curve.getPoints(n).map(p=>new THREE.Vector2(Math.max(.0001,p.x),p.y)),seg,Math.PI);
}
function rrShape(w,h,r){
  const s=new THREE.Shape(),x=-w/2,y=-h/2;
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}
function plate(w,h,r,d,bv=.012){
  const g=new THREE.ExtrudeGeometry(rrShape(w,h,r),{depth:d,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:3,curveSegments:10});
  g.translate(0,0,-d/2);return g;
}
function decal(w,h,r){
  const g=new THREE.ShapeGeometry(rrShape(w,h,r),10),P=g.attributes.position,U=g.attributes.uv;
  for(let i=0;i<P.count;i++)U.setXY(i,(P.getX(i)+w/2)/w,(P.getY(i)+h/2)/h);
  return g;
}
function mesh(geo,mat,parent,o={}){
  const m=new THREE.Mesh(geo,mat);m.castShadow=o.cast!==false;m.receiveShadow=o.recv!==false;
  if(o.pos)m.position.set(...o.pos);if(o.rot)m.rotation.set(...o.rot);
  if(o.scale)typeof o.scale==='number'?m.scale.setScalar(o.scale):m.scale.set(...o.scale);
  parent.add(m);return m;
}
const G=(parent,pos)=>{const g=new THREE.Group();if(pos)g.position.set(...pos);parent.add(g);return g};

/* ================= the character (built exactly once) ================= */
const turn=G(scene);               // cursor rotates this
const body=G(turn);                // squash, stretch and hops
const pelvis=G(body,[0,.54,0]);
const torso=G(pelvis,[0,.08,0]);   // torso space: y=0 is the waist
const neck=G(torso,[0,.78,0]);
const head=G(neck);head.rotation.order='YXZ';torso.rotation.order='YXZ';
const hc=G(head,[0,.7,0]);hc.scale.setScalar(1.1);        // centre of the head

/* ---------- head shell, visor, bezel ---------- */
const HEAD={a:.78,b:.7,c:.74,p:2.2};
const headZ=(x,y)=>{const q=1-Math.pow(Math.abs(x/HEAD.a),HEAD.p)-Math.pow(Math.abs(y/HEAD.b),HEAD.p);return q>0?HEAD.c*Math.pow(q,1/HEAD.p):0};
M.head=M.white.clone();
mesh(superQuad(HEAD.a,HEAD.b,HEAD.c,HEAD.p,128,88),M.head,hc);

const VIS={W:.68,H:.393,n:3};
const visorXY=(t,r)=>[VIS.W*r*spow(Math.cos(t),2/VIS.n),VIS.H*r*spow(Math.sin(t),2/VIS.n)];
const FACE_W=1024,FACE_H=592;
const FACE_K=.75,faceCanvas=mkCanvas(FACE_W*FACE_K,FACE_H*FACE_K),fc=faceCanvas.getContext('2d',{alpha:false});fc.scale(FACE_K,FACE_K);
const faceTex=asTex(faceCanvas,{wrap:THREE.ClampToEdgeWrapping});faceTex.anisotropy=2;
const visorGeo=surf((u,v,o)=>{
  const r=.0005+v*.9995,[x,y]=visorXY(u*TAU,r);
  o.set(x,y,headZ(x,y)+.018+.035*(1-Math.pow(r,3.2)));
},144,28,{flip:true,uv:(u,v)=>{const r=.0005+v*.9995,[x,y]=visorXY(u*TAU,r);return[.5+.5*x/VIS.W,.5+.5*y/VIS.H]}});
{const Nn=visorGeo.attributes.normal;for(let i=0;i<=144;i++)Nn.setXYZ(i,0,0,1)}
const visorMat=phys({color:0x07090d,roughness:.2,clearcoat:1,clearcoatRoughness:.1,envMap:scene.environment,envMapIntensity:.14,emissive:0xffffff,emissiveMap:faceTex,emissiveIntensity:1.75});
visorMat.onBeforeCompile=sh=>{
  sh.uniforms.uRage=U.rage;
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRage;').replace('#include <opaque_fragment>','outgoingLight=mix(outgoingLight,totalEmissiveRadiance,uRage);\n#include <opaque_fragment>').replace('#include <emissivemap_fragment>',`
    vec3 faceC=texture2D(emissiveMap,vEmissiveMapUv).rgb;
    vec3 faceG=texture2D(emissiveMap,vEmissiveMapUv,2.2).rgb*.34+texture2D(emissiveMap,vEmissiveMapUv,3.4).rgb*.3+texture2D(emissiveMap,vEmissiveMapUv,4.4).rgb*.16;
    faceG=max(faceG-.03,0.)*(1.-.85*smoothstep(.45,.95,faceC.g));
    vec2 gloss=(vEmissiveMapUv-vec2(.5,1.04))*vec2(1.,1.6);
    totalEmissiveRadiance*=faceC+faceG*mix(vec3(.28,.84,1.),vec3(2.2,.22,.06),uRage)+vec3(.17,.145,.2)*exp(-dot(gloss,gloss)*5.2)*(1.-uRage);
  `);
};
mesh(visorGeo,visorMat,hc,{cast:false});
let bezel;
{
  const pts=[];for(let i=0;i<120;i++){const t=i/120*TAU,[x,y]=visorXY(t,1.025);pts.push(new V3(x,y,headZ(x,y)+.012))}
  bezel=mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),260,.05,12,true),M.gold,hc,{cast:false});
}

/* ---------- cute shell: two soft round ears ---------- */
{
  for(const sd of [-1,1]){
    const e=G(hc,[sd*.46,.62,-.04]);e.rotation.z=-sd*.42;e.rotation.x=-.15;
    mesh(new THREE.SphereGeometry(.21,40,28),M.white,e,{scale:[1,.84,.64]});
    mesh(new THREE.SphereGeometry(.135,32,22),M.gold,e,{pos:[0,.01,.075],scale:[1,.84,.38]});
  }
}

/* ---------- ears and antennas ---------- */
function earDisc(){
  const S=512,cv=mkCanvas(S,S),c=cv.getContext('2d'),m=S/2;
  c.fillStyle='#14090b';c.fillRect(0,0,S,S);
  const g=c.createRadialGradient(m,m,6,m,m,230);g.addColorStop(0,'#ffffff');g.addColorStop(.22,'#e3fff3');g.addColorStop(.5,'#7ff0c4');g.addColorStop(.82,'#1f8f6c');g.addColorStop(1,'#123c30');
  c.fillStyle=g;c.beginPath();c.arc(m,m,226,0,TAU);c.fill();
  c.strokeStyle='#f6b82a';c.lineWidth=14;c.beginPath();c.arc(m,m,150,0,TAU);c.stroke();
  c.lineWidth=10;for(let i=0;i<10;i++){const a=i/10*TAU;c.beginPath();c.moveTo(m+Math.cos(a)*150,m+Math.sin(a)*150);c.lineTo(m+Math.cos(a)*212,m+Math.sin(a)*212);c.stroke()}
  return cv;
}
const ant={};
function buildEar(s,img){
  const g=G(hc,[s*.72,-.02,0]);g.rotation.z=-s*Math.PI/2;
  mesh(lathe([[.001,0],[.318,0],[.345,.02],[.352,.05],[.34,.08],[.31,.1],[.001,.1]],96),M.black,g);
  // thick rounded gold ring
  const ring=[];for(let i=0;i<=26;i++){const a=-Math.PI*.5+i/26*Math.PI*1.32;ring.push([.322+.052*Math.cos(a),.14+.092*Math.sin(a)])}
  mesh(lathe(ring.sort((p,q)=>p[1]-q[1]),128),M.gold,g);
  // white logo dome that bulges past the ring
  const R=.288,t=asTex(img,{wrap:THREE.ClampToEdgeWrapping});
  const cap=surf((u,v,o)=>{const a=u*TAU,r=Math.max(.0005,v);o.set(R*r*Math.cos(a),.222+.098*(1-Math.pow(r,2.2)),R*r*Math.sin(a))},128,28,
    {uv:(u,v)=>{const a=u*TAU,r=v*.94;return[.5-s*.5*r*Math.sin(a),.5-s*.5*r*Math.cos(a)]}});
  mesh(cap,phys({map:t,roughness:.26,clearcoat:1,clearcoatRoughness:.1}),g);
  // antenna leans back from the top of the ear
  const a=G(hc,[s*.88,.3,-.06]),lean=G(a);lean.rotation.set(-.3,0,-s*.06);
  const stalk=new THREE.CatmullRomCurve3([new V3(0,-.04,.02),new V3(0,.08,0),new V3(0,.28,0)]);
  mesh(new THREE.TubeGeometry(stalk,28,.024,16,false),M.black,lean);
  mesh(new THREE.ConeGeometry(.042,.1,20),M.black,lean,{pos:[0,.0,.01],rot:[Math.PI,0,0]});
  mesh(new THREE.SphereGeometry(.118,44,32),M.gold,lean,{pos:[0,.31,0]});
  ant[s]=a;
}
buildEar(-1,earDisc());buildEar(1,earDisc());

/* ---------- turban: pleats run from the leaf, over the top, to the back medal ---------- */
const TB={C:new V3(0,.35,-.09),A:new V3(0,.486,.875).normalize(),Up:new V3(0,.875,-.486).normalize(),b:.655,L:.72};
// rim line on the head: from under the leaf, over the ear, down to below the medal
const RIM=(()=>{
  const N=256,out=[],p=HEAD.p;
  const at=(phi,e)=>{const dx=Math.sin(phi)*Math.cos(e),dy=Math.sin(e),dz=Math.cos(phi)*Math.cos(e);
    const s=Math.pow(Math.pow(Math.abs(dx),p)+Math.pow(Math.abs(dy),p)+Math.pow(Math.abs(dz),p),1/p);
    return[HEAD.a*dx/s,HEAD.b*dy/s,HEAD.c*dz/s]};
  for(let i=0;i<=N;i++){
    const phi=i/N*Math.PI,y=.2025+.375*Math.cos(phi)-.0775*Math.cos(2*phi);
    let lo=-1.5,hi=1.5;for(let k=0;k<24;k++){const m=(lo+hi)/2;at(phi,m)[1]<y?lo=m:hi=m}
    const q=at(phi,lo),l=Math.hypot(q[0]/HEAD.a,q[1]/HEAD.b,q[2]/HEAD.c);
    out.push([q[0]*1.018,q[1]*1.018,q[2]*1.018]);
  }
  return psi=>{const f=clamp(psi/Math.PI,0,1)*N,i=Math.min(N-1,f|0),t=f-i,a=out[i],b=out[i+1];return[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]};
})();
const TB_EDGE=[-100,-78,-62,-52,-38,-23,-7.5,7.5,22.5,39,49,62,78,100];
function pleatAt(th){
  for(let i=0;i<TB_EDGE.length-1;i++)if(th<=TB_EDGE[i+1]){const t=(th-TB_EDGE[i])/(TB_EDGE[i+1]-TB_EDGE[i]);return Math.pow(Math.max(0,1-Math.pow(2*t-1,2)),.42)}
  return 0;
}
const tbT=new V3,tbH=new V3,tbN=new V3;
function turbanP(th,psi,off,o){
  const c=Math.cos(th),s=Math.sin(th),r=RIM(psi);
  const top=Math.pow(Math.max(0,Math.sin(psi)),.9);
  tbT.copy(TB.C).addScaledVector(TB.A,TB.L*Math.cos(psi)).addScaledVector(TB.Up,TB.b*top);
  tbH.set(0,tbT.y-r[1],tbT.z-r[2]);
  const bulge=1+.06*Math.sin(psi);
  o.set(r[0]*s*bulge,r[1],r[2]).addScaledVector(tbH,Math.max(c,-.25));
  if(off){tbN.set(s*.9,0,0).addScaledVector(tbH.clone().normalize(),c).normalize();o.addScaledVector(tbN,off)}
  return o;
}
{
  mesh(surf((u,v,o)=>{
    const th=lerp(-100,100,clamp(u,0,1)),q=clamp(v,0,1),psi=lerp(.03,Math.PI-.03,q),sp=Math.sin(psi);
    const fold=.008*pleatAt(th)*Math.pow(sp,.55)+.002*Math.sin(psi*11+th*.09)*sp*pleatAt(th);
    turbanP(th*DEG,psi,fold,o);
  },234,100,{uv:(u,v)=>[u,1-Math.abs(2*v-1)]}),new THREE.MeshStandardMaterial({color:0xc8161f,metalness:.95,roughness:.16,envMap:METAL_ENV,envMapIntensity:1.9,visible:false}),hc);

  // bead strands and gold piping along both edges, from the leaf to the medal
  const sideLine=(s,deg,off,n,from=.09,to=.91)=>{const p=[];for(let i=0;i<=n;i++)p.push(turbanP(s*deg*DEG,lerp(from,to,i/n)*Math.PI,off,new V3));return p};
  const NB=60,beads=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),M.gold,NB*2),mt=new THREE.Matrix4();
  let bi=0;for(const s of [-1,1])sideLine(s,90,.022,NB-1,.09,.93).forEach((p,i)=>{const r=lerp(.034,.022,i/(NB-1));mt.makeScale(r,r,r).setPosition(p.x,p.y,p.z);beads.setMatrixAt(bi++,mt)});
  hc.add(beads);beads.visible=false;
  // plate seams: dark grooves between the iron plates of the head cap
  for(const s2 of [])for(const d of [22,50,72])mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sideLine(s2,d,.004,40,.1,.9)),160,.0075,8,false),M.navy,hc,{cast:false});


  // leaf ornament on the front pole
  const onPole=(obj,dir,up,at)=>{const z=dir.clone(),x=up.clone().cross(z).normalize(),y=z.clone().cross(x);obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));obj.position.copy(at)};
  const shape=new THREE.Shape();shape.moveTo(0,-.215);
  shape.bezierCurveTo(.2,-.1,.185,.1,0,.235);shape.bezierCurveTo(-.185,.1,-.2,-.1,0,-.215);
  const leaf=G(hc);leaf.visible=false;onPole(leaf,new V3(0,.3,.954).normalize(),new V3(0,.954,-.3).normalize(),new V3(0,.665,.52));
  const ext=(sh,d,bt,bs,seg=7,cs=48)=>new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelThickness:bt,bevelSize:bs,bevelSegments:seg,curveSegments:cs});
  mesh(ext(shape,.012,.04,.03),M.gold,leaf,{scale:[.86,.98,1]});
  const vein=(pts,r)=>mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new V3(...p))),24,r,10,false),M.gold,leaf,{cast:false});
  vein([[0,-.17,.05],[0,0,.058],[0,.18,.048]],.012);
  for(const s of [-1,1])for(let i=0;i<4;i++){const y=-.125+i*.068,l=.112-i*.012;vein([[0,y,.052],[s*l*.55,y+.04,.054],[s*l,y+.09,.046]],.0085)}

  // medal on the back pole, with its two ribbon tails
  const med=G(hc);onPole(med,new V3(0,-.2,-.98).normalize(),new V3(0,.98,-.2).normalize(),new V3(0,.0,-.74));
  mesh(new THREE.CylinderGeometry(.15,.158,.05,96),M.gold,med,{rot:[Math.PI/2,0,0]});
  mesh(new THREE.TorusGeometry(.143,.018,16,96),M.gold,med,{pos:[0,0,.028]});
  mesh(new THREE.TorusGeometry(.116,.007,10,80),M.orange,med,{pos:[0,0,.03]});
  for(const [a,sc] of [[0,.42],[.62,.34],[-.62,.34]])mesh(ext(shape,.008,.008,.007,3,24),M.gold,med,{pos:[Math.sin(a)*.03,-.03+Math.cos(a)*.03,.028],rot:[0,0,-a],scale:[sc*.6,sc,1]});
  for(const s of [-1,1])mesh(new THREE.CapsuleGeometry(.019,.2,6,12),M.orange,med,{pos:[s*.1,-.2,.0],rot:[0,0,s*.72],scale:[1.5,1,.5]});
}

/* ---------- torso ---------- */
const TY0=-.2,TY1=.76;
const torsoGeo=smoothLathe([[.02,TY0],[.13,-.175],[.24,-.12],[.345,-.02],[.395,.13],[.385,.28],[.34,.43],[.3,.56],[.255,.68],[.17,.74],[.02,TY1]],64,96);
{
  const P=torsoGeo.attributes.position,U=torsoGeo.attributes.uv;
  for(let i=0;i<P.count;i++)U.setY(i,(P.getY(i)-TY0)/(TY1-TY0));
}
let torsoMat;
{
  const W=4096,H=2048,TK=HEMAT?.5:1,cv=mkCanvas(W*TK,H*TK),c=cv.getContext('2d');c.scale(TK,TK);   // digambar di ruang 4096 lalu diskalakan
  const py=y=>H*(1-(y-TY0)/(TY1-TY0));
  {const rg=c.createLinearGradient(0,0,0,H);rg.addColorStop(0,'#d9f8ec');rg.addColorStop(.5,'#a9ead2');rg.addColorStop(1,'#6fcfb0');c.fillStyle=rg;c.fillRect(0,0,W,H)}
  const cxF=W/2,hx=(r,cx,cy,rad,fill,lw,stroke)=>{c.beginPath();for(let i=0;i<6;i++){const a=-Math.PI/2+i/6*TAU;c.lineTo(cx+Math.cos(a)*rad*r,cy+Math.sin(a)*rad*r*.93)}c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(lw){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}};
  // abdomen: dark teal undersuit with three articulated plates
  c.fillStyle='#2f7a66';c.fillRect(cxF-W*.19,py(.12),W*.38,py(-.2)-py(.12));
  for(let i=0;i<3;i++){const y0=py(.1-i*.075),y1=py(.1-(i+1)*.075)+14;
    const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,'#e6fbf3');g.addColorStop(1,'#8fe0c4');c.fillStyle=g;
    c.beginPath();c.roundRect(cxF-W*.145+i*26,y0,W*.29-i*52,y1-y0,26);c.fill();
    c.strokeStyle='#3fd6a6';c.lineWidth=9;c.beginPath();c.moveTo(cxF-W*.14+i*26,y1);c.lineTo(cxF+W*.14-i*26,y1);c.stroke()}
  // belt wraps the whole body
  {const g=c.createLinearGradient(0,py(.0),0,py(-.07));g.addColorStop(0,'#6ff0c4');g.addColorStop(1,'#2fb58a');c.fillStyle=g;c.fillRect(0,py(.0),W,py(-.07)-py(.0));c.fillStyle='#2f7a66';c.fillRect(0,py(-.07),W,14);c.fillRect(0,py(.0)-14,W,14)}
  // pectoral plates with orange edge and seam lines, V shaped toward the core
  for(const sd of [-1,1]){
    c.beginPath();c.moveTo(cxF+sd*W*.012,py(.62));c.lineTo(cxF+sd*W*.205,py(.6));c.lineTo(cxF+sd*W*.215,py(.4));c.lineTo(cxF+sd*W*.11,py(.26));c.lineTo(cxF+sd*W*.012,py(.3));c.closePath();
    const g=c.createLinearGradient(0,py(.62),0,py(.26));g.addColorStop(0,'#effcf7');g.addColorStop(1,'#8fe0c4');c.fillStyle=g;c.fill();
    c.lineWidth=12;c.strokeStyle='#3fd6a6';c.stroke();
    c.lineWidth=6;c.strokeStyle='#2f7a66';c.beginPath();c.moveTo(cxF+sd*W*.03,py(.55));c.lineTo(cxF+sd*W*.17,py(.53));c.stroke();
  }
  c.fillStyle='#2f7a66';c.fillRect(cxF-5,py(.7),10,py(.3)-py(.7));
  const cy0=py(.455),R=230;
  { // chest core: hexagonal orange bezel, dark recess, triangular vanes (the glow is the emissive map below)
    hx(1.2,cxF,cy0,R,'#2f7a66');hx(1.08,cxF,cy0,R,'#3fd6a6');hx(.9,cxF,cy0,R,'#1f5a4a');hx(.78,cxF,cy0,R,'#f2fff9');
    c.strokeStyle='#1f5a4a';c.lineWidth=14;
    for(let i=0;i<3;i++){const a=-Math.PI/2+i/3*TAU;c.beginPath();c.moveTo(cxF+Math.cos(a)*R*.2,cy0+Math.sin(a)*R*.2);c.lineTo(cxF+Math.cos(a)*R*.74,cy0+Math.sin(a)*R*.74);c.stroke()}
    c.beginPath();for(let i=0;i<3;i++){const a=-Math.PI/2+i/3*TAU;c.lineTo(cxF+Math.cos(a)*R*.3,cy0+Math.sin(a)*R*.3)}c.closePath();c.fillStyle='#ffffff';c.fill();
  }
  const t=asTex(cv,{wrap:THREE.ClampToEdgeWrapping});
  const ev=mkCanvas(1024,512),ec=ev.getContext('2d');ec.fillStyle='#000';ec.fillRect(0,0,1024,512);
  {const ex=512,ey=512*(1-(.455-TY0)/(TY1-TY0)),er=41,eg=ec.createRadialGradient(ex,ey,2,ex,ey,er);eg.addColorStop(0,'#ffffff');eg.addColorStop(.4,'#e8fff5');eg.addColorStop(.8,'#6ff0c4');eg.addColorStop(1,'#1aa57c');ec.fillStyle=eg;ec.beginPath();for(let i=0;i<6;i++){const a=-Math.PI/2+i/6*TAU;ec.lineTo(ex+Math.cos(a)*er,ey+Math.sin(a)*er*.93)}ec.closePath();ec.fill()}
  torsoMat=phys({map:t,roughness:.3,metalness:.45,clearcoat:1,clearcoatRoughness:.12,envMap:METAL_ENV,envMapIntensity:1.0,emissive:0xffffff,emissiveMap:asTex(ev,{wrap:THREE.ClampToEdgeWrapping}),emissiveIntensity:1.7});
  mesh(torsoGeo,torsoMat,torso,{scale:[1.1,1,.94]});
}
mesh(plate(.2,.075,.03,.035,.016),M.gold,torso,{pos:[0,.005,.312],rot:[-.2,0,0]});
for(const s of [-1,1])mesh(new THREE.CylinderGeometry(.075,.085,.05,48),M.black,torso,{pos:[s*.375,.04,.02],rot:[0,0,s*Math.PI/2]});
mesh(new THREE.CylinderGeometry(.13,.15,.2,48),M.black,neck,{pos:[0,.02,0]});
// batik yoke over the shoulders; its gold rim becomes the collar band across the chest
{
  const yokeP=(phi,s,o)=>{
    const g=gauss(wrapPi(phi),.9),rr=lerp(.19,lerp(.49,.25,g),s),yy=lerp(.75,lerp(.585,.722,g),Math.pow(s,.85))+.028*Math.sin(s*Math.PI);
    return o.set(rr*Math.sin(phi),yy,rr*Math.cos(phi)*.84);
  };
  mesh(surf((u,v,o)=>yokeP(Math.PI+u*TAU,clamp(v,0,1),o),160,20,{flip:true,uv:(u,v)=>[u*2.4,v*.5]}),new THREE.MeshStandardMaterial({color:0x56dcb2,metalness:.7,roughness:.25,envMap:METAL_ENV,envMapIntensity:1.5,side:THREE.DoubleSide}),torso);
  const pts=[];for(let i=0;i<120;i++)pts.push(yokeP(i/120*TAU,1,new V3));
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),320,.034,14,true),M.gold,torso);
  for(const s of [-1,1]){
    const p=yokeP(s*.72,1,new V3),st=G(torso,[p.x,p.y+.006,p.z+.018]);st.rotation.set(-.34,s*.42,0);
    mesh(new THREE.CylinderGeometry(.086,.094,.05,64),M.gold,st,{rot:[Math.PI/2,0,0]});
    mesh(new THREE.TorusGeometry(.082,.016,14,64),M.gold,st,{pos:[0,0,.024]});
    mesh(new THREE.SphereGeometry(.058,32,20),M.gold,st,{pos:[0,0,.02],scale:[1,1,.32]});
  }
}

/* ---------- arms and hands ---------- */
const L1=.27,L2=.27,SHOULDER=[.37,.525,0];
const GLOW=new THREE.MeshBasicMaterial({color:0x9ffbd8,toneMapped:false});
const FN=[{x:.105,len:.1},{x:0,len:.115},{x:-.105,len:.092}];
function buildHand(parent,s){
  const g=G(parent),inner=G(g);inner.scale.set(s*1.12,1.12,1.12);
  mesh(superQuad(.172,.145,.128,2.4,40,28),M.glove,inner,{pos:[0,-.125,0]});
  mesh(new THREE.CylinderGeometry(.118,.13,.07,40),M.black,inner,{pos:[0,-.005,0]});
  const fingers=FN.map(f=>{
    const base=G(inner,[f.x,-.2,.022]);
    mesh(new THREE.CapsuleGeometry(.071,f.len,7,18).translate(0,-f.len/2,0),M.glove,base);
    const tip=G(base,[0,-f.len,0]);
    mesh(new THREE.CapsuleGeometry(.067,f.len*.62,7,18).translate(0,-f.len*.31,0),M.glove,tip);
    return{base,tip,x:f.x};
  });
  const tb=G(inner,[.135,-.115,.06]);
  mesh(new THREE.CapsuleGeometry(.072,.1,7,18).translate(0,-.05,0),M.glove,tb);
  const tt=G(tb,[0,-.1,0]);
  mesh(new THREE.CapsuleGeometry(.066,.06,7,18).translate(0,-.03,0),M.glove,tt);
  // small glowing rings on the back of the glove, lit only in the main pose
  const rings=G(inner);rings.visible=false;
  for(const x of [.085,0,-.085])mesh(new THREE.TorusGeometry(.022,.0065,10,28),GLOW,rings,{pos:[x,-.15,x?-.118:-.127],cast:false,recv:false});
  return{g,fingers,tb,tt,rings};
}
function buildArm(s){
  const upper=G(torso),fore=G(torso);
  mesh(new THREE.SphereGeometry(.155,44,32),M.orange,upper,{scale:[1,1.08,1]});
  mesh(limb(.136,.13,.2,36),M.white,upper,{pos:[0,-.07,0]});
  mesh(lathe([[.12,-.06],[.144,-.055],[.153,-.03],[.153,.03],[.144,.055],[.12,.06]],64),M.navy,upper,{pos:[0,-.115,0]});
  mesh(limb(.13,.148,L2-.02,36),M.white,fore);
  mesh(lathe([[.11,-.062],[.158,-.058],[.178,-.03],[.182,.01],[.172,.045],[.148,.062],[.11,.062]],64),M.gold,fore,{pos:[0,-L2+.035,0]});
  // pauldron: two overlapping plates with an orange rim
  mesh(superQuad(.215,.09,.2,2.8,48,28),M.white,upper,{pos:[s*.04,.085,0],rot:[0,0,-s*.45]});
  mesh(superQuad(.2,.06,.185,2.8,48,28),M.orange,upper,{pos:[s*.055,.025,0],rot:[0,0,-s*.5]});
  mesh(new THREE.TorusGeometry(.19,.014,10,56),M.gold,upper,{pos:[s*.05,.06,0],rot:[Math.PI/2,0,-s*.45],scale:[1,1,1]});
  // elbow cap and vambrace plating
  mesh(new THREE.SphereGeometry(.15,32,22),M.orange,fore,{scale:[1,.82,1]});
  mesh(limb(.152,.168,.17,36),M.white,fore,{pos:[0,-.09,0]});
  mesh(new THREE.TorusGeometry(.158,.013,10,48),M.gold,fore,{pos:[0,-.115,0],rot:[Math.PI/2,0,0]});
  mesh(new THREE.TorusGeometry(.166,.013,10,48),M.gold,fore,{pos:[0,-.195,0],rot:[Math.PI/2,0,0]});
  return{s,upper,fore,hand:buildHand(torso,s)};
}
const armL=buildArm(1),armR=buildArm(-1),arms={L:armL,R:armR};

/* ---------- legs and shoes ---------- */
const LL1=.14,LL2=.14,HIP=[.2,-.02,0];
function buildShoe(parent){
  const f=G(parent),out=[];
  for(let i=0;i<=56;i++){const t=i/56*TAU,w=1+.1*Math.sin(t);out.push(new THREE.Vector2(.222*spow(Math.cos(t),.86)*w,.1+.385*spow(Math.sin(t),.86)))}
  const sh=new THREE.Shape(out);
  const sole=(d,bv,bs)=>new THREE.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelThickness:bv,bevelSize:bs,bevelSegments:5,curveSegments:12});
  mesh(sole(.03,.028,.028),M.navy,f,{pos:[0,.03,0],rot:[Math.PI/2,0,0],scale:[1,1,-1]});
  mesh(sole(.016,.02,.022),M.gold,f,{pos:[0,.098,0],rot:[Math.PI/2,0,0],scale:[.985,.985,-1]});
  mesh(superQuad(.21,.158,.362,2.3,56,36),M.white,f,{pos:[0,.168,.095]});
  mesh(new THREE.TorusGeometry(.196,.03,20,72,Math.PI),M.navy,f,{pos:[0,.17,.1],rot:[.55,0,0]});
  mesh(new THREE.CylinderGeometry(.158,.178,.1,64),M.navy,f,{pos:[0,.285,-.01]});
  mesh(lathe([[.14,-.04],[.172,-.038],[.184,-.015],[.184,.015],[.172,.038],[.14,.04]],64),M.gold,f,{pos:[0,.365,-.01]});
  mesh(superQuad(.19,.085,.16,2.4,40,24),M.gold,f,{pos:[0,.16,.36]});
  mesh(superQuad(.16,.1,.1,2.4,36,24),M.orange,f,{pos:[0,.19,-.2]});
  return f;
}
function buildLeg(s){
  const thigh=G(body),shin=G(body);
  mesh(limb(.17,.16,LL1,36),M.white,thigh);
  mesh(limb(.16,.15,LL2,36),M.white,shin);
  mesh(limb(.19,.18,LL1*.8,36),M.white,thigh,{pos:[0,.01,0]});
  mesh(new THREE.TorusGeometry(.18,.015,10,48),M.gold,thigh,{pos:[0,-.085,0],rot:[Math.PI/2,0,0]});
  mesh(superQuad(.17,.13,.12,2.4,36,24),M.orange,shin,{pos:[0,.01,.1]});
  mesh(new THREE.TorusGeometry(.172,.013,10,48,Math.PI),M.gold,shin,{pos:[0,.01,.0],rot:[Math.PI/2,0,Math.PI]});
  mesh(limb(.175,.165,LL2*.95,36),M.white,shin,{pos:[0,-.005,0]});
  return{s,thigh,shin,foot:buildShoe(body)};
}
const legL=buildLeg(1),legR=buildLeg(-1);

/* ---------- cape ---------- */
const CU=64,CV=56,capeGeo=new THREE.BufferGeometry();
{
  const n=(CU+1)*(CV+1),P=new Float32Array(n*3),UV=new Float32Array(n*2),I=[];
  for(let j=0;j<=CV;j++)for(let i=0;i<=CU;i++){const k=j*(CU+1)+i;UV[k*2]=i/CU;UV[k*2+1]=1-j/CV}
  for(let j=0;j<CV;j++)for(let i=0;i<CU;i++){const a=j*(CU+1)+i,b=a+1,c=a+CU+2,d=a+CU+1;I.push(a,d,c,a,c,b)}
  capeGeo.setAttribute('position',new THREE.BufferAttribute(P,3));capeGeo.setAttribute('uv',new THREE.BufferAttribute(UV,2));capeGeo.setIndex(I);
}
const capeOuter=mesh(capeGeo,M.cloth({map:capeTex,roughness:.58,side:THREE.FrontSide,shadowSide:THREE.DoubleSide}),torso);
let capeInner;
{
  const W=512,H=384,cv=mkCanvas(W,H),c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#4f0910');g.addColorStop(.6,'#7a0f18');g.addColorStop(1,'#a01a22');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='#ffc22e';c.fillRect(0,0,17,H);c.fillRect(W-17,0,17,H);c.fillRect(0,H-24,W,24);
  capeInner=mesh(capeGeo,M.cloth({map:asTex(cv,{wrap:THREE.ClampToEdgeWrapping}),roughness:.55,side:THREE.BackSide}),torso,{cast:false});
}
capeOuter.frustumCulled=false;
capeOuter.visible=false;capeInner.visible=false; // no cloth: the body is fully armoured
{ // back armour module with two thrusters
  const bp=G(torso,[0,.33,-.35]);
  mesh(plate(.5,.52,.1,.13,.02),M.white,bp);
  mesh(plate(.34,.3,.07,.05,.014),M.navy,bp,{pos:[0,.02,-.09]});
  mesh(new THREE.BoxGeometry(.5,.035,.15),M.gold,bp,{pos:[0,.1,0]});
  for(const sd of [-1,1]){
    mesh(new THREE.CylinderGeometry(.075,.095,.2,36),M.black,bp,{pos:[sd*.13,-.27,-.02]});
    mesh(new THREE.TorusGeometry(.093,.016,12,40),M.gold,bp,{pos:[sd*.13,-.37,-.02],rot:[Math.PI/2,0,0]});
    mesh(new THREE.CircleGeometry(.075,32),GLOW,bp,{pos:[sd*.13,-.371,-.02],rot:[Math.PI/2,0,0],cast:false,recv:false});
  }
}

/* ---------- props (part of the same avatar, shown only when a pose uses them) ---------- */
const phone=G(torso);phone.rotation.set(-.06,.1,-.17);
{
  mesh(plate(.40,.78,.07,.03,.012),M.black,phone);
  const W=720,H=1460,cv=mkCanvas(W,H),c=cv.getContext('2d');
  const rr=(x,y,w,h,r,col)=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
  const font=(w,s)=>{c.font=`${w} ${s}px "Segoe UI",Arial,sans-serif`};
  c.fillStyle='#fff';c.fillRect(0,0,W,H);
  c.fillStyle='#fdb913';c.fillRect(0,0,W,120);
  rr(190,-40,340,100,44,'#10131a');
  c.save();c.translate(W/2,262);c.rotate(-.17);c.drawImage(IMG.phoneLogo,-260,-158,520,316);c.restore();
  c.fillStyle='#10202c';font(800,50);c.textAlign='center';c.fillText('Hi, Wondr friend!',W/2,520);
  const tile=(x,y,col,label,draw)=>{
    rr(x,y,270,250,34,'#fff');c.strokeStyle='#eef0f3';c.lineWidth=3;c.beginPath();c.roundRect(x,y,270,250,34);c.stroke();
    rr(x+75,y+24,120,120,28,col);c.strokeStyle='#fff';c.lineWidth=8;c.lineJoin='round';draw(x+135,y+84);
    c.fillStyle='#10202c';font(700,38);c.fillText(label,x+135,y+206);
  };
  tile(70,580,'#f7931e','Transfer',(x,y)=>{c.strokeRect(x-30,y-24,60,48);c.beginPath();c.moveTo(x-14,y);c.lineTo(x+14,y);c.stroke()});
  tile(380,580,'#ec1c7e','Pay',(x,y)=>{c.strokeRect(x-28,y-30,56,60);c.beginPath();c.arc(x,y-4,10,0,TAU);c.stroke()});
  tile(70,860,'#17b8a6','Buy',(x,y)=>{c.strokeRect(x-30,y-26,60,52);c.beginPath();c.moveTo(x-30,y-6);c.lineTo(x+30,y-6);c.stroke()});
  tile(380,860,'#15a9c4','More',(x,y)=>{c.beginPath();c.roundRect(x-30,y-30,60,60,16);c.stroke();c.beginPath();c.arc(x,y,12,0,TAU);c.stroke()});
  c.fillStyle='#fdb913';c.beginPath();c.moveTo(0,1290);c.bezierCurveTo(120,1200,240,1330,360,1270);c.bezierCurveTo(480,1210,600,1320,W,1250);c.lineTo(W,H);c.lineTo(0,H);c.closePath();c.fill();
  c.fillStyle='#fff';c.beginPath();c.moveTo(0,1370);c.lineTo(W,1370);c.lineTo(W,H);c.lineTo(0,H);c.closePath();c.fill();
  rr(250,1432,220,10,5,'#10131a');
  for(const [x,col] of [[120,'#1e5f80'],[360,'#1e5f80'],[600,'#1e5f80']]){rr(x-22,1385,44,34,10,col)}
  const t=asTex(cv,{wrap:THREE.ClampToEdgeWrapping});
  mesh(decal(.365,.74,.05),new THREE.MeshStandardMaterial({map:t,roughness:.3,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.34}),phone,{pos:[0,0,.03],cast:false});
}
const tablet=G(torso,[0,.27,.56]);tablet.rotation.set(-.12,Math.PI,0);   // the open book (still driven by the 'tablet' spring)
let bookFlip;
{
  const pageTex=(()=>{
    const W=512,H=704,cv=mkCanvas(W,H),c=cv.getContext('2d');
    c.fillStyle='#fff7e4';c.fillRect(0,0,W,H);
    c.fillStyle='rgba(47,156,124,.85)';c.fillRect(46,30,170,16);
    for(let i=0;i<16;i++){c.fillStyle='rgba(70,58,46,.5)';c.fillRect(46,84+i*35,i%5===4?230:420,8)}
    return asTex(cv,{wrap:THREE.ClampToEdgeWrapping});
  })();
  const cover=new THREE.MeshStandardMaterial({color:0x2f9c7c,roughness:.42,metalness:.15});
  const paper=new THREE.MeshStandardMaterial({map:pageTex,roughness:.85});
  const paper2=new THREE.MeshStandardMaterial({map:pageTex,roughness:.85,side:THREE.DoubleSide});
  const edge=new THREE.MeshStandardMaterial({color:0xfff2d6,roughness:.85});
  mesh(new THREE.CylinderGeometry(.032,.032,.7,16),cover,tablet);
  for(const sd of [-1,1]){
    const h=G(tablet);h.rotation.y=sd*.3;
    mesh(plate(.5,.7,.03,.025,.008),cover,h,{pos:[sd*.26,0,.055]});
    mesh(new THREE.BoxGeometry(.46,.65,.05),edge,h,{pos:[sd*.25,0,0]});
    const pg=mesh(new THREE.PlaneGeometry(.46,.65),paper,h,{pos:[sd*.25,0,-.0265],cast:false,recv:false});pg.rotation.y=Math.PI;
  }
  // gold emblem on the back cover, which is the side the audience sees
  {const h=G(tablet);h.rotation.y=.3;
    mesh(new THREE.CylinderGeometry(.09,.09,.014,40),M.gold,h,{pos:[.27,.0,.078],rot:[Math.PI/2,0,0],cast:false});
    mesh(new THREE.BoxGeometry(.38,.025,.012),M.gold,h,{pos:[.27,-.2,.076],cast:false});
  }
  // the page that turns
  bookFlip=G(tablet);bookFlip.rotation.y=.3;
  const fp=mesh(new THREE.PlaneGeometry(.46,.65),paper2,bookFlip,{pos:[.25,0,-.029],cast:false,recv:false});fp.rotation.y=Math.PI;
}

/* ---------- platform ---------- */
const floorG=G(scene);
let floorGlow;
{
  const S=1024,cv=mkCanvas(S,S),c=cv.getContext('2d'),m=S/2;
  const ring=(r,w,col,blur)=>{c.shadowColor=col;c.shadowBlur=blur;c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(m,m,r,0,TAU);c.stroke();c.stroke()};
  const g=c.createRadialGradient(m,m,60,m,m,460);g.addColorStop(0,'rgba(79,216,255,.34)');g.addColorStop(.72,'rgba(79,216,255,.1)');g.addColorStop(1,'rgba(79,216,255,0)');
  c.fillStyle=g;c.fillRect(0,0,S,S);
  ring(420,7,'#7fe9ff',46);ring(330,4,'#4fd8ff',30);ring(238,3,'#4fd8ff',22);
  c.shadowBlur=0;
  floorGlow=mesh(new THREE.PlaneGeometry(3.5,3.5),new THREE.MeshBasicMaterial({map:asTex(cv,{wrap:THREE.ClampToEdgeWrapping}),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),floorG,{rot:[-Math.PI/2,0,0],pos:[0,.002,0],cast:false,recv:false});
}
const contact=(()=>{
  const S=256,cv=mkCanvas(S,S),c=cv.getContext('2d'),g=c.createRadialGradient(128,128,10,128,128,128);
  g.addColorStop(0,'rgba(2,8,14,.8)');g.addColorStop(.6,'rgba(2,8,14,.42)');g.addColorStop(1,'rgba(2,8,14,0)');c.fillStyle=g;c.fillRect(0,0,S,S);
  return mesh(new THREE.PlaneGeometry(2.1,1.7),new THREE.MeshBasicMaterial({map:asTex(cv,{wrap:THREE.ClampToEdgeWrapping}),transparent:true,depthWrite:false}),floorG,{rot:[-Math.PI/2,0,0],pos:[0,.004,.02],cast:false,recv:false});
})();
const pulse=(()=>{
  const S=512,cv=mkCanvas(S,S),c=cv.getContext('2d');c.shadowColor='#7fe9ff';c.shadowBlur=20;c.strokeStyle='#7fe9ff';c.lineWidth=5;c.beginPath();c.arc(256,256,226,0,TAU);c.stroke();
  return mesh(new THREE.PlaneGeometry(3.4,3.4),new THREE.MeshBasicMaterial({map:asTex(cv,{wrap:THREE.ClampToEdgeWrapping}),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),floorG,{rot:[-Math.PI/2,0,0],pos:[0,.006,0],cast:false,recv:false});
})();

/* ================= "Marah": the battle-damaged form of this same avatar =================
   Skull plate, cracks, torn cape and fire are built once here and stay hidden.
   A single value (0..1) in the rig reveals them in place; nothing is swapped in. */
const U={rage:{value:0},t:{value:0},dmg:{value:null},noise:{value:null},tear:{value:null}};

function seeded(s){return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function tileNoise(S,oct,seed){
  const R=seeded(seed),out=new Float32Array(S*S);
  for(let o=0;o<oct;o++){
    const n=4<<o,amp=1/(1<<o),g=new Float32Array(n*n);for(let i=0;i<g.length;i++)g[i]=R();
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){
      const fx=x/S*n,fy=y/S*n,x0=fx|0,y0=fy|0,tx=fx-x0,ty=fy-y0,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);
      const a=g[y0%n*n+x0%n],b=g[y0%n*n+(x0+1)%n],c=g[(y0+1)%n*n+x0%n],d=g[(y0+1)%n*n+(x0+1)%n];
      out[y*S+x]+=amp*lerp(lerp(a,b,sx),lerp(c,d,sx),sy);
    }
  }
  let lo=1e9,hi=-1e9;for(const v of out){if(v<lo)lo=v;if(v>hi)hi=v}
  for(let i=0;i<out.length;i++)out[i]=(out[i]-lo)/(hi-lo);
  return out;
}
const NS=256,noiseA=tileNoise(NS,5,7);
const noiseAt=(u,v)=>noiseA[(((v*NS)|0)%NS+NS)%NS*NS+(((u*NS)|0)%NS+NS)%NS];
function grayTex(w,h,val,{wrap=THREE.RepeatWrapping}={}){
  const cv=mkCanvas(w,h),c=cv.getContext('2d'),im=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=val(x,y)*255,i=(y*w+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}
  c.putImageData(im,0,0);
  const t=asTex(cv,{wrap});t.colorSpace=THREE.NoColorSpace;t.anisotropy=1;return t;
}
U.noise.value=grayTex(NS,NS,(x,y)=>noiseA[y*NS+x]);

// cape tear mask: low values near the hem and sides are the first to rip away
U.tear.value=grayTex(256,192,(x,y)=>{
  const xn=x/255,yn=y/191,n=noiseAt(xn*.9,yn*.9),n2=noiseAt(xn*.5+.3,yn*.25+.6);
  const e=Math.min((1-yn)*1.2,xn*2.2,(1-xn)*2.2);
  let v=e*3.1+(n-.5)*1.25+(n2-.5)*.9*yn;
  v-=smooth(.7,.8,noiseAt(xn*.6+.1,yn*.6+.4))*.9*yn*yn;
  return clamp(v,0,1);
},{wrap:THREE.ClampToEdgeWrapping});

/* ---------- painted damage ---------- */
function crackPath(R,x,y,a,len,w,out){
  const pts=[[x,y]];
  for(let i=0;i<len;i++){
    a+=(R()-.5)*1.05;const st=8+R()*16;x+=Math.cos(a)*st;y+=Math.sin(a)*st;pts.push([x,y]);
    if(R()<.16&&w>1.1)crackPath(R,x,y,a+(R()<.5?-1:1)*(.5+R()*.8),(len-i)*.6|0,w*.62,out);
  }
  out.push({pts,w});
}
function strokeCracks(c,list,col,hi,off){
  c.lineCap='round';c.lineJoin='round';
  for(const k of list){
    c.beginPath();k.pts.forEach((p,i)=>i?c.lineTo(p[0]+off,p[1]+off):c.moveTo(p[0]+off,p[1]+off));
    c.strokeStyle=hi;c.lineWidth=k.w+1;c.stroke();
    c.beginPath();k.pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));
    c.strokeStyle=col;c.lineWidth=k.w;c.stroke();
  }
}
function bloodSplat(c,R,x,y,r){
  const cols=['#8c0f12','#a8151a','#6a0b0d'];
  c.fillStyle=cols[0];
  for(let i=0;i<14;i++){const a=R()*TAU,d=R()*r*.7;c.beginPath();c.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,r*(.2+R()*.34),0,TAU);c.fill()}
  for(let i=0;i<26;i++){
    const a=R()*TAU,d=r*(.8+R()*1.9),s=r*(.03+R()*.1);
    c.fillStyle=cols[i%3];c.beginPath();c.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d,s*1.5,s,a,0,TAU);c.fill();
  }
  for(let i=0;i<4;i++){
    const dx=(R()-.5)*r*1.5,len=r*(.7+R()*2),w=r*(.05+R()*.08);
    c.strokeStyle=cols[i%2];c.lineCap='round';c.lineWidth=w;c.beginPath();c.moveTo(x+dx,y);c.lineTo(x+dx,y+len);c.stroke();
    c.fillStyle=cols[i%2];c.beginPath();c.arc(x+dx,y+len,w*.9,0,TAU);c.fill();
  }
}
// tileable cracks and splatter for the white shell, mapped by object position
U.dmg.value=(()=>{
  const S=1024,cv=mkCanvas(S,S),c=cv.getContext('2d'),R=seeded(31),list=[];
  for(let i=0;i<20;i++)crackPath(R,R()*S,R()*S,R()*TAU,13+R()*14|0,3+R()*2.2,list);
  const splats=[];for(let i=0;i<9;i++)splats.push([R()*S,R()*S,26+R()*44,(R()*1e6)|0]);
  for(const dx of [-S,0,S])for(const dy of [-S,0,S]){
    c.save();c.translate(dx,dy);
    strokeCracks(c,list,'#17120f','rgba(255,250,240,.5)',1.6);
    for(const [x,y,r,s] of splats)bloodSplat(c,seeded(s),x,y,r);
    c.restore();
  }
  const t=asTex(cv);t.anisotropy=1;return t;
})();

function damageable(mat,cyanRim=0){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uRage=U.rage;sh.uniforms.uDmg=U.dmg;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;varying vec3 vON;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;vON=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRage;uniform sampler2D uDmg;varying vec3 vOP;varying vec3 vON;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        if(uRage>.002){
          vec3 tw=pow(abs(normalize(vON)),vec3(4.));tw/=tw.x+tw.y+tw.z;
          vec4 dm=texture2D(uDmg,vOP.zy*.72)*tw.x+texture2D(uDmg,vOP.xz*.72)*tw.y+texture2D(uDmg,vOP.xy*.72)*tw.z;
          diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.8,uRage),dm.rgb,dm.a*smoothstep(.1,.9,uRage));
        }`)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(cyanRim?'totalEmissiveRadiance+=(1.-uRage)*vec3(.1,.62,.95)*.9*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6)*smoothstep(.05,-.75,normalize(vON).y);':''))
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.44,uRage);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.3,uRage);');
  };
}
// dark parts pick up a hot red edge, like the neon seams on the gloves
function rimLit(mat){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uRage=U.rage;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRage;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if(uRage>.002)totalEmissiveRadiance+=uRage*vec3(1.,.06,.02)*1.9*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.4);`);
  };
}
function tearable(mat){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uRage=U.rage;sh.uniforms.uTear=U.tear;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRage;uniform sampler2D uTear;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        float tearM=texture2D(uTear,vMapUv).r,tearT=uRage*.5;
        if(tearM<tearT)discard;
        diffuseColor.rgb*=mix(1.,.7,uRage);`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.,.3,.04)*uRage*2.6*smoothstep(.1,.0,tearM-tearT);`);
  };
}
damageable(M.white);damageable(M.head,1);damageable(torsoMat);
rimLit(M.glove);rimLit(M.black);
tearable(capeOuter.material);tearable(capeInner.material);

/* ---------- skull plate, sculpted over the existing head ---------- */
function ell(x,y,cx,cy,rx,ry,a){const c=Math.cos(a),s=Math.sin(a),dx=x-cx,dy=y-cy,X=(dx*c+dy*s)/rx,Y=(-dx*s+dy*c)/ry;return Math.sqrt(X*X+Y*Y)}
function segD(x,y,ax,ay,bx,by){const vx=bx-ax,vy=by-ay,t=clamp(((x-ax)*vx+(y-ay)*vy)/(vx*vx+vy*vy),0,1);return Math.hypot(x-ax-vx*t,y-ay-vy*t)}
const SOCKET={x:.3,y:.035,rx:.165,ry:.095,a:.36};
function skullH(x,y){
  const ax=Math.abs(x);let h=.084;
  h+=.058*gauss(segD(ax,y,.03,.015,.58,.3),.07);                          // angry brow ridge
  const e=ell(ax,y,SOCKET.x,SOCKET.y,SOCKET.rx,SOCKET.ry,SOCKET.a);
  h-=.22*(1-smooth(.55,1.05,e));h+=.024*gauss(e-1.14,.2);                 // eye socket and its rim
  h+=.03*gauss(x,.05)*smooth(-.11,-.01,y)*(1-smooth(.1,.2,y));            // nose bridge
  const nose=Math.min(ell(ax,y,.046,-.135,.06,.078,-.35),ell(x,y,0,-.075,.03,.06,0));
  h-=.15*(1-smooth(.6,1.05,nose));                                        // nose cavity
  h+=.05*gauss(ell(ax,y,.47,-.13,.21,.075,.5),.9);                        // cheekbone
  h+=.03*gauss(x,.018)*smooth(.16,.22,y);                                 // forehead seam
  const m=Math.pow(Math.pow(ax/.385,5)+Math.pow(Math.abs(y+.36)/.125,5),.2);
  h-=.032*(1-smooth(.82,1.02,m));                                         // mouth recess
  return h;
}
function maskBase(u,v){
  const th=(u*2-1)*1.4,ph=lerp(-1.2,.92,v),p=HEAD.p;
  const dx=Math.sin(th)*Math.cos(ph),dy=Math.sin(ph),dz=Math.cos(th)*Math.cos(ph);
  const s=Math.pow(Math.pow(Math.abs(dx),p)+Math.pow(Math.abs(dy),p)+Math.pow(Math.abs(dz),p),1/p),X=dx/s,Y=dy/s,Z=dz/s;
  return{x:HEAD.a*X,y:HEAD.b*Y,z:HEAD.c*Z,nx:spow(X,p-1)/HEAD.a,ny:spow(Y,p-1)/HEAD.b,nz:spow(Z,p-1)/HEAD.c};
}
const SKW=1024,SKH=822,skU=x=>.5+x/1.62,skV=y=>.5+(y+.04)/1.3;
const skX=x=>skU(x)*SKW,skY=y=>(1-skV(y))*SKH;
const skullMap=(()=>{
  const cv=mkCanvas(SKW,SKH),c=cv.getContext('2d'),R=seeded(5);
  const g=c.createLinearGradient(0,0,0,SKH);g.addColorStop(0,'#e4e5e9');g.addColorStop(.5,'#b9bbc2');g.addColorStop(1,'#8b8e95');c.fillStyle=g;c.fillRect(0,0,SKW,SKH);
  for(let i=0;i<7000;i++){c.fillStyle=`rgba(${R()<.5?'255,255,255':'20,20,24'},${.05+R()*.08})`;c.fillRect(R()*SKW,R()*SKH,1+R()*3,1+R()*3)}
  c.lineWidth=1;for(let i=0;i<240;i++){const x=R()*SKW,y=R()*SKH,a=R()*TAU,l=14+R()*80;c.strokeStyle=`rgba(${R()<.5?'255,255,255':'30,30,34'},${.08+R()*.14})`;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()}
  // plate seams
  c.strokeStyle='#26272c';c.lineCap='round';c.lineWidth=5;
  const line=(...p)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(skX(x),skY(y)):c.moveTo(skX(x),skY(y)));c.stroke()};
  for(const s of [-1,1]){
    line([s*.04,.09],[s*.13,.2],[s*.1,.46]);
    line([s*.58,.33],[s*.6,.1],[s*.53,-.22],[s*.4,-.42]);
    line([s*.2,-.12],[s*.32,-.2],[s*.53,-.1]);
    line([s*.13,-.21],[s*.1,-.06]);
  }
  line([0,.47],[0,.2]);
  // vent on the forehead
  c.fillStyle='#16171b';for(let i=0;i<3;i++)c.fillRect(skX(-.05),skY(.26-i*.032),skX(.05)-skX(-.05),8);
  // cracks
  const list=[];
  for(const [x,y,a,l] of [[-.2,.2,-2.3,16],[.16,.3,-.9,15],[.04,.42,1.5,13],[-.42,.3,2.4,14],[.48,.22,.6,13],[-.5,-.06,2.6,12],[.42,-.02,.3,12],[-.18,-.2,2,10],[.26,-.24,1,10],[-.02,-.46,1.6,8]])
    crackPath(R,skX(x),skY(y),a,l,3.6,list);
  strokeCracks(c,list,'#121013','rgba(255,255,255,.55)',2);
  // blood
  bloodSplat(c,R,skX(-.26),skY(.3),46);bloodSplat(c,R,skX(.44),skY(.2),30);bloodSplat(c,R,skX(.1),skY(.17),26);
  bloodSplat(c,R,skX(-.5),skY(-.14),34);bloodSplat(c,R,skX(.36),skY(-.18),24);
  // dark cavities and mouth
  for(const s of [-1,1]){
    c.save();c.translate(skX(s*SOCKET.x),skY(SOCKET.y));c.rotate(-s*SOCKET.a);
    const q=c.createRadialGradient(0,0,10,0,0,150);q.addColorStop(0,'#050304');q.addColorStop(.72,'#1a1012');q.addColorStop(1,'rgba(26,16,18,0)');
    c.scale(1,.62);c.fillStyle=q;c.beginPath();c.arc(0,0,150,0,TAU);c.fill();c.restore();
  }
  c.fillStyle='#0b0706';c.beginPath();c.roundRect(skX(-.39),skY(-.235),skX(.39)-skX(-.39),skY(-.485)-skY(-.235),30);c.fill();
  c.fillStyle='#0a0607';c.beginPath();c.ellipse(skX(0),skY(-.125),70,62,0,0,TAU);c.fill();
  return cv;
})();
const skullGlow=(()=>{
  const k=.5,cv=mkCanvas(SKW*k,SKH*k),c=cv.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,cv.width,cv.height);
  c.scale(k,k);c.lineCap='round';c.lineJoin='round';
  const hot=(w,b)=>{c.strokeStyle='#e0140a';c.shadowColor='#c81000';c.shadowBlur=b;c.lineWidth=w;c.stroke();c.strokeStyle='#ff7a50';c.shadowBlur=0;c.lineWidth=w*.3;c.stroke()};
  for(const s of [-1,1]){
    c.save();c.translate(skX(s*SOCKET.x),skY(SOCKET.y));c.rotate(-s*SOCKET.a);c.beginPath();c.ellipse(0,0,108,62,0,0,TAU);c.restore();hot(5,12);
    c.beginPath();c.moveTo(skX(s*.5),skY(.13));c.lineTo(skX(s*.56),skY(.02));c.lineTo(skX(s*.51),skY(-.16));c.lineTo(skX(s*.42),skY(-.3));hot(6,14);
    c.beginPath();c.moveTo(skX(s*.1),skY(.05));c.lineTo(skX(s*.2),skY(.15));c.lineTo(skX(s*.44),skY(.23));hot(4,10);
  }
  return cv;
})();
const skullTex=asTex(skullMap,{wrap:THREE.ClampToEdgeWrapping}),skullGlowTex=asTex(skullGlow,{wrap:THREE.ClampToEdgeWrapping});
skullTex.anisotropy=2;skullGlowTex.anisotropy=1;
const maskMat=new THREE.MeshStandardMaterial({map:skullTex,bumpMap:skullTex,bumpScale:1.4,metalness:.72,roughness:.4,emissive:0xffffff,emissiveMap:skullGlowTex,emissiveIntensity:1.5});
maskMat.onBeforeCompile=sh=>{
  sh.uniforms.uRage=U.rage;sh.uniforms.uNoise=U.noise;
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uRage;uniform sampler2D uNoise;')
    .replace('#include <map_fragment>',`#include <map_fragment>
      float rvN=texture2D(uNoise,vMapUv*1.6).r,rvT=uRage*1.3-.15;
      if(rvN>rvT)discard;`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance=totalEmissiveRadiance*(.82+.18*sin(vMapUv.y*9.+uRage*3.))+vec3(1.,.3,.05)*3.*smoothstep(.09,.0,rvT-rvN)*(1.-smoothstep(.86,1.,uRage));`);
};
const skull=mesh(surf((u,v,o)=>{
  const b=maskBase(u,v),edge=smooth(0,.13,1-Math.abs(u*2-1))*smooth(0,.1,v)*smooth(0,.06,1-v);
  const h=(skullH(b.x,b.y)+.012)*edge-.012,l=Math.hypot(b.nx,b.ny,b.nz);
  o.set(b.x+b.nx/l*h,b.y+b.ny/l*h,b.z+b.nz/l*h);
},120,86,{uv:(u,v)=>{const b=maskBase(u,v);return[skU(b.x),skV(b.y)]}}),maskMat,hc,{cast:false});
skull.visible=false;

const toothMat=new THREE.MeshStandardMaterial({color:0xa98250,metalness:.42,roughness:.5});
function toothRow(y,tilt){
  const N=12,row=new THREE.InstancedMesh(plate(.043,.09,.016,.03,.009),toothMat,N),m=new THREE.Matrix4,q=new THREE.Quaternion,e=new THREE.Euler,p=new V3,one=new V3(1,1,1);
  for(let i=0;i<N;i++){
    const x=(i-(N-1)/2)*.0625,z=headZ(x,y)+.092,dz=(headZ(x+.01,y)-headZ(x-.01,y))/.02;
    e.set(tilt,Math.atan(-dz),0);q.setFromEuler(e);p.set(x,y,z);m.compose(p,q,one);row.setMatrixAt(i,m);
  }
  hc.add(row);row.visible=false;return row;
}
const teethTop=toothRow(-.302,.14),teethLow=toothRow(-.41,-.1);

/* ---------- fire stage ---------- */
const fireG=G(floorG);fireG.visible=false;
const ground=(()=>{
  const S=1024,cv=mkCanvas(S,S),c=cv.getContext('2d'),m=S/2,R=seeded(19);
  const g=c.createRadialGradient(m,m,40,m,m,500);g.addColorStop(0,'rgba(20,14,14,.98)');g.addColorStop(.8,'rgba(14,9,9,.94)');g.addColorStop(1,'rgba(10,6,6,0)');
  c.fillStyle=g;c.fillRect(0,0,S,S);
  c.strokeStyle='rgba(120,70,60,.26)';c.lineWidth=2;
  for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
    const x=m+(i+(j%2?.5:0))*88,y=m+j*76;if(Math.hypot(x-m,y-m)>450)continue;
    c.beginPath();for(let k=0;k<6;k++){const a=Math.PI/6+k*Math.PI/3;c[k?'lineTo':'moveTo'](x+Math.cos(a)*51,y+Math.sin(a)*51)}c.closePath();c.stroke();
  }
  const list=[];for(let i=0;i<13;i++){const a=R()*TAU;crackPath(R,m+Math.cos(a)*300,m+Math.sin(a)*300,a+Math.PI+(R()-.5),11+R()*12|0,3,list)}
  c.shadowColor='#ff4a10';c.shadowBlur=18;strokeCracks(c,list,'#ff6a1c','rgba(255,120,40,.3)',0);c.shadowBlur=0;
  return mesh(new THREE.PlaneGeometry(3.5,3.5),new THREE.MeshBasicMaterial({map:asTex(cv,{wrap:THREE.ClampToEdgeWrapping}),transparent:true,depthWrite:false,opacity:0}),fireG,{rot:[-Math.PI/2,0,0],pos:[0,.0015,0],cast:false,recv:false});
})();
ground.renderOrder=-3;
const fireUni={r:{value:0},t:U.t,n:U.noise};
const ADD={transparent:true,depthWrite:false,toneMapped:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor};
const fireRing=mesh(new THREE.PlaneGeometry(3.9,3.9),new THREE.ShaderMaterial({uniforms:fireUni,...ADD,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform float r,t;uniform sampler2D n;
    void main(){
      vec2 p=vUv*2.-1.;float d=length(p),a=atan(p.y,p.x);
      float n1=texture2D(n,vec2(a*.3183+t*.04,d*1.3-t*.2)).r,n2=texture2D(n,vec2(a*.6366-t*.07,d*2.2-t*.33)).r;
      float ring=exp(-pow((d-.8)/.028,2.));
      float fl=smoothstep(.3,.72,n1*.7+n2*.6-.25)*exp(-pow((d-.83)/.12,2.));
      float cool=exp(-pow((d-.58)/.01,2.));
      vec3 c=vec3(1.,.24,.03)*(ring*1.25+fl*1.5)+vec3(1.,.8,.4)*ring*ring+vec3(.72,.84,1.)*cool*.85;
      c*=r;gl_FragColor=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));
    }`}),fireG,{rot:[-Math.PI/2,0,0],pos:[0,.008,0],cast:false,recv:false});
fireRing.renderOrder=-1;
const fireWall=mesh(new THREE.CylinderGeometry(1.5,1.58,.72,72,1,true),new THREE.ShaderMaterial({uniforms:fireUni,...ADD,side:THREE.DoubleSide,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;uniform float r,t;uniform sampler2D n;
    void main(){
      float y=vUv.y,a=texture2D(n,vec2(vUv.x*3.,y*.5-t*.5)).r,b=texture2D(n,vec2(vUv.x*7.+.3,y*1.1-t*.9)).r;
      float f=smoothstep(.3,.72,a*.7+b*.55-y*1.05)*(1.-y);
      vec3 c=mix(vec3(1.,.14,.02),vec3(1.,.7,.22),smoothstep(.25,.9,f));
      c*=f*r*1.25;gl_FragColor=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));
    }`}),fireG,{pos:[0,.36,0],cast:false,recv:false});
const emberU={r:fireUni.r,t:U.t,px:{value:1}};
const embers=(()=>{
  const N=150,seed=new Float32Array(N*4),R=seeded(77),g=new THREE.BufferGeometry();
  for(let i=0;i<seed.length;i++)seed[i]=R();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
  g.setAttribute('seed',new THREE.BufferAttribute(seed,4));
  const p=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:emberU,...ADD,
    vertexShader:`attribute vec4 seed;uniform float t,r,px;varying float vA;
      void main(){
        float life=fract(t*(.16+seed.w*.24)+seed.x*7.);
        float ang=seed.y*6.2832,rad=.5+seed.z*2.3;
        vec3 p=vec3(cos(ang)*rad,.05+life*3.9,sin(ang)*rad*.8);
        p.x+=sin(t*1.7+seed.x*20.)*.14+life*.7*(seed.z-.35);
        vA=r*smoothstep(0.,.06,life)*(1.-life);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=px*(9.+seed.w*17.)*(11./-mv.z);
      }`,
    fragmentShader:`varying float vA;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;vec2 d=vec2(-.34,.94);
        float a=dot(q,d),b=dot(q,vec2(d.y,-d.x));
        float s=smoothstep(.2,.02,abs(b))*smoothstep(1.,.15,abs(a));
        vec3 c=mix(vec3(1.,.16,.03),vec3(1.,.72,.26),s*s)*s*vA*1.7;
        gl_FragColor=vec4(c,clamp(max(c.r,max(c.g,c.b)),0.,1.));
      }`}));
  p.frustumCulled=false;fireG.add(p);return p;
})();
const smokes=(()=>{
  const S=128,cv=mkCanvas(S,S),c=cv.getContext('2d'),g=c.createRadialGradient(64,64,4,64,64,64);
  g.addColorStop(0,'rgba(120,70,62,.75)');g.addColorStop(.55,'rgba(70,40,38,.34)');g.addColorStop(1,'rgba(30,18,18,0)');c.fillStyle=g;c.fillRect(0,0,S,S);
  const t=asTex(cv,{wrap:THREE.ClampToEdgeWrapping}),out=[];
  for(let i=0;i<4;i++){
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,opacity:0}));
    const a=i/4*TAU+.4;s.position.set(Math.cos(a)*1.55,.2,Math.sin(a)*1.05);s.userData={a,ph:i/4,sp:.05+.014*i};fireG.add(s);out.push(s);
  }
  return out;
})();

const C0={glove:M.glove.color.clone(),glow:GLOW.color.clone(),key:key.color.clone(),rim:rim.color.clone(),hemi:hemi.color.clone(),fill:fill.color.clone(),fillAt:fill.position.clone()};
const C1={glove:new THREE.Color(0x15151c),glow:new THREE.Color(0xff2a10),key:new THREE.Color(0xffd9c4),rim:new THREE.Color(0xff3a12),hemi:new THREE.Color(0xffc0a8),fill:new THREE.Color(0xff4a14),fillAt:new V3(0,-3,3)};
function applyRage(r,t){
  U.rage.value=r;U.t.value=t;fireUni.r.value=r;emberU.px.value=renderer.getPixelRatio();
  const on=r>.012;
  skull.visible=on;teethTop.visible=teethLow.visible=r>.42;bezel.visible=r<.75;fireG.visible=on&&floorG.visible;
  floorGlow.material.opacity=1-r;ground.material.opacity=r;
  M.glove.color.lerpColors(C0.glove,C1.glove,r);GLOW.color.lerpColors(C0.glow,C1.glow,r);
  key.color.lerpColors(C0.key,C1.key,r);rim.color.lerpColors(C0.rim,C1.rim,r);hemi.color.lerpColors(C0.hemi,C1.hemi,r);
  fill.color.lerpColors(C0.fill,C1.fill,r);fill.position.lerpVectors(C0.fillAt,C1.fillAt,r);
  const fl=.85+.15*Math.sin(t*11)*Math.sin(t*7.3);
  hemi.intensity=lerp(.3,.16,r);key.intensity=lerp(1.35,1.15,r);fill.intensity=lerp(.38,1.15*fl,r);rim.intensity=lerp(1.15,2.6,r);
  M.gold.emissiveIntensity=lerp(.34,.16,r);torsoMat.emissiveIntensity=lerp(1.7,.25,r);
  scene.environmentIntensity=lerp(.84,.5,r);
  if(on)for(const s of smokes){
    const q=(t*s.userData.sp+s.userData.ph)%1;
    s.position.y=.15+q*1.5;s.scale.setScalar(1.1+q*1.6);s.material.opacity=r*.42*Math.sin(Math.PI*q);
  }
  teethLow.position.y=on?.004*Math.sin(t*26)*r:0;
}


// Tombol: tanpa lantai hologram dan denyut cincin.
floorGlow.visible=false;pulse.visible=false;

/* ================= pengganti kait halaman pameran (tidak dipakai di tombol) ================= */
const view={yaw:0,vy:0,kick:0};
const stage={classList:{toggle(){}}};
const say=()=>{},alarm=()=>{},shake=()=>{},flash=()=>{},burst=()=>{},syncTiles=()=>{};
let DPR=1,dprCeil=1,slow=0;const DPR_MAX=1;

/* ================= springs: every moving value is one of these ================= */
const SP={};
function spr(name,x,k=120,z=.6){SP[name]={x,v:0,t:x,k,c:2*z*Math.sqrt(k)};return SP[name]}
const tgt=(n,t)=>{SP[n].t=t};
const val=n=>SP[n].x;
function stepSprings(dt){
  const n=Math.max(1,Math.ceil(dt/(1/240))),h=dt/n,L=Object.values(SP);
  for(let i=0;i<n;i++)for(const s of L){s.v+=(s.k*(s.t-s.x)-s.c*s.v)*h;s.x+=s.v*h}
}
const snapAll=()=>{for(const s of Object.values(SP)){s.x=s.t;s.v=0}};

for(const n of ['tp','ty','tr'])spr(n,0,70,.58);          // torso pitch, yaw, roll
for(const n of ['hp','hy','hr'])spr(n,0,95,.52);          // head pitch, yaw, roll
spr('py',0,130,.5);spr('px',0,90,.6);                     // pelvis height, shift
spr('sq',0,300,.2);spr('hsq',0,340,.2);                   // body and head squash
spr('swx',0,26,.34);spr('swz',0,26,.34);spr('lift',0,30,.4); // cape swing
spr('antA',0,120,.14);spr('antB',0,120,.14);              // antenna wobble
spr('phone',0,170,.55);spr('tablet',0,170,.55);
spr('rage',0,46,.92);
spr('fly',0,48,.95);spr('fth',0,700,1);spr('fyaw',0,26,1);spr('fbank',0,20,1);spr('fsalto',0,700,1); // terbang: kadar, arah, hadap
spr('Lst',0,110,.7);spr('Rst',0,110,.7);                  // lengan memanjang saat meninju ke depan                                     // 0 = normal, 1 = Marah form
for(const s of 'LR'){
  for(const n of ['px','py','pz','ex','ey','ez','fx','fy','fz','nx','ny','nz'])spr(s+n,0,105,.62);
  for(const n of ['c0','c1','c2','ct','sp'])spr(s+n,0,210,.72);
  for(const n of ['tx','tz','ta','tp','ty'])spr('f'+s+n,0,120,.7);
}

/* ================= hand shapes ================= */
const HANDS={
  open:{c:[.06,.04,.08],ct:0,sp:1},
  relaxed:{c:[.82,.88,.92],ct:.85,sp:.1},
  fist:{c:[1,1,1],ct:1,sp:0},
  point:{c:[0,1,1],ct:.95,sp:.1},
  thumb:{c:[1,1,1],ct:-.55,sp:0},
  hold:{c:[.6,.6,.6],ct:-.5,sp:.02},
  grip:{c:[.8,.8,.8],ct:.2,sp:.05},
  chin:{c:[.3,.62,.72],ct:-.1,sp:.3},
};

/* ================= poses ================= */
const hand=(p,pole,fd,palm,shape)=>({p,pole,fd,palm,shape});
const mir=h=>({...h,p:[-h.p[0],h.p[1],h.p[2]],pole:[-h.pole[0],h.pole[1],h.pole[2]],fd:[-h.fd[0],h.fd[1],h.fd[2]],palm:[-h.palm[0],h.palm[1],h.palm[2]]});
const rest=hand([.72,.2,.06],[.8,-.1,-.6],[.34,-1,.1],[-1,0,-.08],'relaxed');
const STANCE={L:[.272,.02,.1],R:[-.272,.02,-.1]};

const POSES={
  hero:{label:'Utama',line:'Halo, Sobat Wondr!',face:'senyum',
    R:hand([-.66,.37,.42],[-.9,-.7,-.2],[.14,.08,1],[1,0,-.12],'thumb'),
    L:rest,
    torso:[0,-.06,.02],head:[.02,-.08,-.03],
    loop(t,o){o.Rpy+=.014*Math.sin(t*2.4);o.tr+=.012*Math.sin(t*1.2)}},
  idle:{label:'Siaga',line:'Aku siap membantu.',face:'normal',L:rest,R:mir(rest),torso:[0,0,0],head:[0,0,0]},
  greeting:{label:'Menyapa',line:'Salam kenal!',face:'senyum',
    R:hand([-.86,.6,.2],[-.2,-1,-.3],[-.36,1,.1],[.1,.05,1],'open'),
    L:rest,torso:[0,-.08,.05],head:[.02,-.1,.08],
    loop(t,o){const w=Math.sin(t*8.5);o.Rpx+=.07*w;o.Rfx+=.5*w;o.tr+=.022*w;o.hr-=.03*w}},
  explaining:{label:'Menjelaskan',line:'Begini caranya.',face:'normal',
    L:hand([.8,.42,.22],[.3,-1,-.3],[.95,.12,.3],[-.1,.38,.95],'open'),
    R:hand([-.8,.42,.22],[-.3,-1,-.3],[-.95,.12,.3],[.1,.38,.95],'open'),
    torso:[.02,0,0],head:[-.02,0,0],feet:{L:[.27,.02,.2],R:[-.27,.02,-.2]},
    loop(t,o){const a=Math.sin(t*3.4);o.Lpy+=.035*a;o.Rpy-=.035*a;o.ty+=.05*a;o.hy+=.05*a}},
  pointing:{label:'Menunjuk',line:'Lihat ke sebelah sini!',face:'normal',
    L:hand([.82,.68,.26],[.3,-1,-.3],[.7,.56,.42],[-.3,-.3,.9],'point'),
    R:hand([-.5,.15,.22],[-1,.05,-.6],[.72,-.42,.1],[.4,.4,-.8],'fist'),
    torso:[-.01,.14,-.05],head:[-.1,.26,.04],feet:{L:[.26,.05,.25],R:[-.25,-.02,-.1]},
    loop(t,o){const a=Math.max(0,Math.sin(t*5));o.Lpx+=.03*a;o.Lpy+=.03*a;o.Lpz+=.02*a}},
  reading:{label:'Membaca',line:'Sebentar, aku baca bukunya dulu.',face:'baca',tablet:1,
    L:hand([.56,.2,.36],[.85,-.7,-.5],[-.1,.08,1],[-1,.05,-.1],'grip'),
    R:hand([-.56,.2,.36],[-.85,-.7,-.5],[.1,.08,1],[1,.05,-.1],'grip'),
    torso:[.04,0,0],head:[.2,0,0],
    loop(t,o){
      o.hy+=.05*Math.sin(t*1.3);o.hp+=.015*Math.sin(t*2.6)+.03*Math.sin(t*3.2);
      // a page turns every 3.4 s; it lands on the left stack, then the right stack looks the same again
      const c=(t%3.4)/3.4;bookFlip.rotation.y=c<.26?lerp(.3,Math.PI-.3,smooth(0,.26,c)):.3;
    }},
  thinking:{label:'Berpikir',line:'Hmm, coba kupikirkan.',face:'berpikir',
    R:hand([-.3,.6,.48],[-.8,-1,.1],[.95,.24,.2],[-.2,.85,-.4],'chin'),
    L:hand([.6,.13,.2],[1,.1,-.5],[-.75,.1,.3],[-.1,1,.1],'fist'),
    torso:[-.03,-.06,.03],head:[-.13,.14,-.09],feet:{L:[.25,.04,.2],R:[-.22,-.01,-.1]},
    loop(t,o){o.hr+=.025*Math.sin(t*1.5);o.Rpy+=.012*Math.sin(t*3)}},
  attention:{label:'Perhatian',line:'Aha, ketemu!',face:'tertawa',sign:'burst',
    L:hand([.56,.1,.2],[1,.15,-.5],[-.66,-.5,.15],[-.3,.5,-.8],'fist'),
    R:hand([-.56,.1,.2],[-1,.15,-.5],[.66,-.5,.15],[.3,.5,-.8],'fist'),
    torso:[.1,.08,-.03],head:[-.04,.12,.08],feet:{L:[.28,.03,.22],R:[-.26,.03,-.18]},
    enter(){hop(.16,.42)},
    loop(t,o){o.bob+=.012*Math.sin(t*7)}},
  success:{label:'Berhasil',line:'Berhasil!',face:'tertawa',
    L:hand([.8,.74,.26],[1,-.3,-.4],[.16,1,.05],[-.8,0,.6],'fist'),
    R:hand([-.8,.74,.26],[-1,-.3,-.4],[-.16,1,.05],[.8,0,.6],'fist'),
    torso:[-.03,0,0],head:[-.1,0,0],
    enter(){hop(.5,.62);burst(90)},
    loop(t,o){const a=Math.sin(t*6.5);o.Lpy+=.04*a;o.Rpy+=.04*a;o.bob+=.012*Math.abs(a)}},
};
const STANCE_MARAH={label:'Marah',
  L:hand([.74,.1,.28],[1,.1,-.6],[.12,-1,.35],[-.7,.1,.7],'fist'),
  R:hand([-.74,.1,.28],[-1,.1,-.6],[-.12,-1,.35],[.7,.1,.7],'fist'),
  torso:[.13,0,0],head:[.09,0,0],py:-.075,feet:{L:[.37,.09,.42],R:[-.37,-.02,-.42]}};
  POSES.pointingKiri={face:'normal',L:mir(POSES.pointing.R),R:mir(POSES.pointing.L),
    torso:[-.01,-.14,.05],head:[-.1,-.26,-.04],feet:{L:[.25,-.02,.1],R:[-.26,.05,-.25]},
    loop(t,o){const a=Math.max(0,Math.sin(t*5));o.Rpx-=.03*a;o.Rpy+=.03*a;o.Rpz+=.02*a}};

  // terbang roket: kedua lengan lurus di samping badan, telapak menghadap ke arah kaki
  // dan menyemburkan api seperti telapak kaki; kepala menengadah ke arah terbang
  const tanganRoket=hand([-.62,.1,.06],[-1,0,-.5],[-.12,.05,1],[0,-1,0],'open');
  POSES.superman={face:'fokus',
    R:tanganRoket,L:mir(tanganRoket),
    torso:[-.3,0,0],head:[-.8,0,0],py:.05,feet:{L:[.26,-.1,.05],R:[-.26,-.2,-.05]},
    loop(t,o){const a=.01*Math.sin(t*9);o.Rpy+=a;o.Lpy-=a;o.tr+=.02*Math.sin(t*6)}};
  POSES.supermanKiri={...POSES.superman,feet:{L:[.26,-.2,.05],R:[-.26,-.1,-.05]}};
  // superhero landing: berlutut, satu tinju di lantai, lengan lain terayun ke belakang
  POSES.landing={face:'fokus',
    // badan tidak terlalu membungkuk (helm besar menutupi badan), tinju di lantai di luar badan
    R:{...hand([-.74,.1,.42],[-1,.2,-.3],[0,-.85,.52],[.2,-.5,-.83],'fist'),st:.28},
    L:{...hand([.9,.6,-.36],[.4,-1,-.2],[.62,.3,-.7],[.2,-.9,-.2],'fist'),st:.18},
    torso:[.26,-.1,.05],head:[-.14,.05,0],py:-.17,feet:{L:[.31,.2,.22],R:[-.29,-.2,-.16,.5]}};
  // salto: badan menggulung, lutut ke dada, kedua tangan memeluk lutut
  POSES.salto={face:'fokus',
    R:{...hand([-.42,.04,.5],[-1,-.1,-.2],[.45,-.5,.7],[.3,-.2,-.9],'fist'),st:.3},
    L:{...hand([.42,.04,.5],[1,-.1,-.2],[-.45,-.5,.7],[-.3,-.2,-.9],'fist'),st:.3},
    torso:[.5,0,0],head:[.34,0,0],py:-.02,feet:{L:[.24,.3,.06,-.35,.3],R:[-.24,.3,-.06,-.35,.3]}};
  // jatuh sebelum menghantam: lutut ditekuk, tinju diangkat siap menghunjam
  POSES.siapLanding={face:'fokus',
    R:{...hand([-.74,.98,.34],[-1,-.2,-.4],[-.1,.95,.3],[.4,0,-.9],'fist'),st:.25},
    L:hand([.86,.66,-.12],[.4,-1,-.2],[.8,.55,-.2],[.1,-.8,-.5],'open'),
    torso:[.18,-.1,.04],head:[.22,0,0],py:.02,feet:{L:[.3,.16,.18,.1],R:[-.28,-.16,-.14,.55]}};
  // lalu mendongak menatap ke depan
  POSES.landingTatap={...POSES.landing,torso:[.2,-.06,.03],head:[-.4,.04,0]};
  // pendaratan gagal: terduduk di lantai, bertumpu pada kedua tangan, kepala pusing
  POSES.terjatuh={face:'bingung',
    L:{...hand([.82,-.12,-.22],[1,0,.3],[0,-1,-.2],[0,-.2,-1],'open'),st:.45},
    R:{...hand([-.82,-.12,-.22],[-1,0,.3],[0,-1,-.2],[0,-.2,-1],'open'),st:.45},
    torso:[-.25,0,0],head:[-.1,0,.15],py:-.38,feet:{L:[.26,.42,.1,-.5],R:[-.26,.42,-.1,-.5]},
    loop(t,o){o.hr+=.12*Math.sin(t*5);o.hy+=.12*Math.cos(t*5);o.ant+=.4}};
  // bangkit sambil terhuyung, tangan terentang menjaga keseimbangan
  POSES.terhuyung={face:'bingung',
    L:hand([.86,.46,.1],[.4,-1,-.2],[.9,.2,0],[0,-1,-.1],'open'),
    R:hand([-.86,.46,.1],[-.4,-1,-.2],[-.9,.2,0],[0,-1,-.1],'open'),
    torso:[.04,0,0],head:[0,0,0],feet:{L:[.3,.06,.15],R:[-.28,-.04,-.12]},
    loop(t,o){const a=Math.sin(t*3.3);o.tr+=.11*a;o.tp+=.04*Math.sin(t*6.6);o.hr-=.12*a;o.Lpy+=.05*a;o.Rpy-=.05*a}};

  /* ================= expressions =================
     Each one is only a set of numbers for the same face, plus a cartoon reaction. */
const POSE_ORDER=['hero','idle','greeting','explaining','pointing','reading','thinking','attention','success'];

/* ================= expressions =================
   Each one is only a set of numbers for the same face, plus a cartoon reaction. */
const FACES={
  normal:{label:'Normal',line:'Halo!',eye:{},brow:{y:0,c:.55},mouth:{s:'smile',w:.82},
    enter(){nod(.5)}},
  senyum:{label:'Senyum',line:'Senang bertemu kamu.',eye:{s:'arcUp',sx:1.2,sy:.86,dy:-6},brow:{y:-16,c:.8,l:.95},mouth:{s:'smile',w:1.16,h:1.2},blush:1,
    enter(){squash(-1.1);sign('sparkle',1.3)},
    loop(t,o){o.hr+=.04*Math.sin(t*2.1)}},
  tertawa:{label:'Tertawa',line:'Hahaha!',eye:{s:'arcUp',sx:1.34,sy:1.02,dy:-10},brow:{y:-26,c:.9},mouth:{s:'laugh',w:1.32,h:1.5,y:4,hollow:1},blush:.8,noBlink:1,
    enter(){squash(-1.6);sign('ha',0)},
    loop(t,o,f){const a=Math.abs(Math.sin(t*10.5));o.hp+=-.08+.09*a;o.bob+=.022*a;o.tr+=.03*Math.sin(t*5.2);f.mh+=.26*a;o.ant+=.5*a}},
  berkedip:{label:'Berkedip',line:'Sampai jumpa lagi!',eyeR:{},eyeL:{s:'chev',sx:1.28,sy:.62},browR:{y:-22,a:-.08,c:.7},browL:{y:18,a:.12,c:.3,l:.85},mouth:{s:'smile',w:.92,x:-18,rot:.14},blush:.7,noBlink:1,
    enter(){squash(-.8);sign('sparkleEye',1.2);tilt(-.16,.7)},
    loop(t,o){o.hr+=-.055}},
  semangat:{label:'Semangat',line:'Ayo, semangat!',eye:{s:'star',sx:1.62,sy:1.06},brow:{o:0,y:-34},mouth:{s:'laugh',w:1.04,h:.86,y:6,hollow:1},blush:.5,noBlink:1,
    enter(){hop(.3,.46);sign('sparkle',0);burst(50)},
    loop(t,o,f){const p=1+.12*Math.sin(t*9);f.Lsx*=p;f.Lsy*=p;f.Rsx*=p;f.Rsy*=p;f.Lrot+=.16*Math.sin(t*4.5);f.Rrot-=.16*Math.sin(t*4.5);o.bob+=.012*Math.abs(Math.sin(t*6));o.ant+=.3*Math.abs(Math.sin(t*6))}},
  fokus:{label:'Fokus',line:'Fokus dulu.',eye:{sx:.98,sy:.88,lid:.42,lidA:.3},brow:{y:18,a:.34,c:-.05,l:1.12,t:1.3},mouth:{s:'flat',w:.42,y:6},noBlink:0,
    enter(){squash(.9);tilt(0,.5)},
    loop(t,o,f){o.tp+=.05;o.hp+=.09;f.lookX+=.35*Math.sin(t*1.4)}},
  berpikir:{label:'Berpikir',line:'Kira-kira apa, ya?',eye:{dx:26,dy:-24,sx:.9,sy:.92},browL:{y:-30,a:-.12,c:.6},browR:{y:6,a:.2,c:.1},mouth:{s:'flat',w:.36,x:30,y:4,rot:-.14},
    enter(){sign('dots',0)},
    loop(t,o,f){o.hr+=.1;o.hy+=.1;o.hp-=.05;f.lookY+=.15*Math.sin(t*1.1);f.mx+=8*Math.sin(t*2.2)}},
  bingung:{label:'Bingung',line:'Lho, kok begini?',eyeL:{sx:1.2,sy:1.22},eyeR:{sx:.86,sy:.9},browL:{y:-34,a:-.22,c:.6},browR:{y:-10,a:-.32,c:.35},mouth:{s:'wavy',w:.8,y:6,h:1.2},
    enter(){sign('q',0);sign('sweat',0);tilt(.12,1)},
    loop(t,o,f){const a=Math.sin(t*2.3);o.hr+=.13*a;o.hy+=.1*a;f.lookX+=.7*Math.sin(t*2.3+1.5);o.ant+=.15*Math.abs(a)}},
  terkejut:{label:'Terkejut',line:'Wah!',eye:{sx:1.2,sy:1.3,dy:-4},brow:{y:-46,c:.9,l:.86},mouth:{s:'o',w:.56,h:.96,y:14,hollow:1},noBlink:1,
    enter(){hop(.42,.44);headPop(2.6);SP.antA.v+=7;SP.antB.v-=7;sign('ex',1.6)},
    loop(t,o){o.tp-=.05;o.hp-=.05;o.jit+=1;o.ant+=.5}},
  tenang:{label:'Tenang',line:'Tarik napas dulu.',eye:{s:'arcDn',sx:1.14,sy:.8,dy:12},brow:{y:-6,c:.5,a:-.05,l:.92},mouth:{s:'smile',w:.68},noBlink:1,
    enter(){sign('calm',0)},
    loop(t,o){const a=Math.sin(t*1.25);o.bob+=.022*a;o.tp-=.02*a;o.hp+=.05+.03*a;o.Lpy+=.02*a;o.Rpy+=.02*a}},
  marah:{label:'Marah',line:'',noBlink:1,brow:{o:0},mouth:{s:'flat',w:.3},
    eyeL:{sx:.72,sy:.27,dx:-21,dy:-21,rot:.36},eyeR:{sx:.72,sy:.27,dx:21,dy:-21,rot:.36},
    enter(){if(still){alarm(true);return}say('');alarm(true);hop(.2,.32);SP.sq.v-=2;headPop(-1.2);SP.antA.v+=6;SP.antB.v-=5;shake(.6);flash()},
    loop(t,o,f){
      const b=Math.sin(t*5.2);o.bob+=.018*b;o.tp+=.02*b;o.hp-=.015*b;o.jit+=1;o.ant+=.3;
      const q=.008*Math.sin(t*38);o.Lpy+=q;o.Rpy-=q;o.Lpx+=q;o.Rpx+=q;
      const e=1+.16*Math.sin(t*13)*Math.sin(t*4.1);f.Lsy*=e;f.Rsy*=e;
    }},
  baca:{hidden:1,label:'Membaca',eye:{sx:.92,sy:.74,dy:30,lid:.22},brow:{y:8,c:.3},mouth:{s:'smile',w:.5,y:8},
    loop(t,o,f){f.lookX+=.5*Math.sin(t*1.3)}},
};
const FACE_ORDER=['normal','senyum','tertawa','berkedip','semangat','fokus','berpikir','bingung','terkejut','tenang','marah'];

/* ================= face drawing ================= */
const NP=88;
function halves(top,bot){
  const a=new Float32Array(NP*4);
  for(let i=0;i<NP;i++){const p=top(i/(NP-1));a[i*2]=p[0];a[i*2+1]=p[1]}
  for(let i=0;i<NP;i++){const p=bot(1-i/(NP-1));a[(NP+i)*2]=p[0];a[(NP+i)*2+1]=p[1]}
  return a;
}
const oval=(k=1)=>halves(t=>{const a=Math.PI*(1-t);return[Math.cos(a)*k,Math.sin(a)*k]},t=>{const a=Math.PI*(1-t);return[Math.cos(a)*k,-Math.sin(a)*k]});
const curve=(c,th)=>halves(t=>{const x=-Math.cos(Math.PI*t);return[x,c(x)+th(x)]},t=>{const x=-Math.cos(Math.PI*t);return[x,c(x)-th(x)]});
const taper=(w,e=.035)=>x=>w*Math.pow(Math.max(0,1-x*x),.35)+e;
function star(k){
  const V=[];for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=(i%2?.47:1.14)*k;V.push([Math.cos(a)*r,Math.sin(a)*r])}
  const ray=ang=>{const dx=Math.cos(ang),dy=Math.sin(ang);let best=1e9;
    for(let i=0;i<10;i++){const[a,b]=V[i],[c,d]=V[(i+1)%10],ex=c-a,ey=d-b,den=dx*ey-dy*ex;if(Math.abs(den)<1e-9)continue;
      const t=(a*ey-b*ex)/den,u=(a*dy-b*dx)/den;if(t>0&&u>=0&&u<=1&&t<best)best=t}
    return[dx*best,dy*best]};
  return halves(t=>ray(Math.PI*(1-t)),t=>ray(-Math.PI*(1-t)));
}
function along(pts,n){
  let L=0;const seg=[];for(let i=0;i<pts.length-1;i++){const d=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);seg.push(d);L+=d}
  return t=>{let s=t*L,i=0;while(i<seg.length-1&&s>seg[i]){s-=seg[i];i++}const q=seg[i]?s/seg[i]:0;return[lerp(pts[i][0],pts[i+1][0],q),lerp(pts[i][1],pts[i+1][1],q)]};
}
function chev(ax,bx,ex,ey1,ey2){
  const top=along([[ax,0],[ex-.24,ey1],[ex,ey2],[bx,0]]),bot=along([[ax,0],[ex-.24,-ey1],[ex,-ey2],[bx,0]]);
  return halves(top,bot);
}
const EYE={
  oval:[oval(1),oval(.76)],
  arcUp:[curve(x=>.5-.95*x*x,taper(.27,.05)),curve(x=>.5-.95*x*x,taper(.15,.018))],
  arcDn:[curve(x=>-.45+.9*x*x,taper(.27,.05)),curve(x=>-.45+.9*x*x,taper(.15,.018))],
  star:[star(1),star(.7)],
  chev:[chev(-.98,-.08,1,1,.6),chev(-.74,-.34,.9,.86,.72)],
};
const MOUTH={
  smile:[curve(x=>-.5*(1-x*x)+.24,taper(.2,.08)),curve(x=>-.5*(1-x*x)+.24,taper(.1,.03))],
  laugh:[halves(t=>{const x=-Math.cos(Math.PI*t);return[x,.42-.2*x*x]},t=>{const x=-Math.cos(Math.PI*t);return[x,.42-.2-1.2*Math.pow(1-x*x,.62)+.2*(1-x*x)]}),
         halves(t=>{const x=-Math.cos(Math.PI*t)*.82;return[x,.27-.16*x*x]},t=>{const x=-Math.cos(Math.PI*t)*.82;return[x,.27-.12-.96*Math.pow(1-x*x/.68,.62)+.16*(1-x*x)]})],
  o:[oval(1),oval(.64)],
  flat:[curve(()=>0,taper(.15,.1)),curve(()=>0,taper(.07,.04))],
  wavy:[curve(x=>.3*Math.sin(x*TAU*.9),taper(.16,.09)),curve(x=>.3*Math.sin(x*TAU*.9),taper(.07,.03))],
};
const EYE_K=Object.keys(EYE),MOUTH_K=Object.keys(MOUTH);

const EYE_DEF={s:'oval',sx:1,sy:1,rot:0,dx:0,dy:0,lid:0,lidA:0};
const BROW_DEF={y:0,a:0,c:.55,l:1,o:1,t:1};
const MOUTH_DEF={s:'smile',w:1,h:1,x:0,y:0,rot:0,hollow:0};
const FK=300,FZ=.6;
for(const s of 'LR'){
  for(const k of EYE_K)spr(s+'w_'+k,k==='oval'?1:0,FK,FZ);
  for(const n of ['sx','sy'])spr(s+n+'E',1,FK,.5);
  for(const n of ['rot','dx','dy','lid','lidA'])spr(s+n+'E',0,FK,FZ);
  spr(s+'by',0,FK,.5);spr(s+'ba',0,FK,FZ);spr(s+'bc',.55,FK,FZ);spr(s+'bl',1,FK,FZ);spr(s+'bo',1,FK,FZ);spr(s+'bt',1,FK,FZ);
}
for(const k of MOUTH_K)spr('mw_'+k,k==='smile'?1:0,FK,FZ);
spr('mW',1,FK,.5);spr('mH',1,FK,.5);spr('mX',0,FK,FZ);spr('mY',0,FK,FZ);spr('mR',0,FK,FZ);spr('mHol',0,FK,FZ);spr('blush',0,120,.8);

function applyFace(id){
  const e=FACES[id];
  for(const s of 'LR'){
    const eye={...EYE_DEF,...e.eye,...(s==='L'?e.eyeL:e.eyeR)},brow={...BROW_DEF,...e.brow,...(s==='L'?e.browL:e.browR)};
    for(const k of EYE_K)tgt(s+'w_'+k,k===eye.s?1:0);
    for(const n of ['sx','sy','rot','dx','dy','lid','lidA'])tgt(s+n+'E',eye[n]);
    tgt(s+'by',brow.y);tgt(s+'ba',brow.a);tgt(s+'bc',brow.c);tgt(s+'bl',brow.l);tgt(s+'bo',brow.o);tgt(s+'bt',brow.t);
  }
  const m={...MOUTH_DEF,...e.mouth};
  for(const k of MOUTH_K)tgt('mw_'+k,k===m.s?1:0);
  tgt('mW',m.w);tgt('mH',m.h);tgt('mX',m.x);tgt('mY',m.y);tgt('mR',m.rot);tgt('mHol',m.hollow);tgt('blush',e.blush||0);
}

const FACE_SP=Object.keys(SP).filter(k=>/^[LR](w_|sxE|syE|rotE|dxE|dyE|lidE|lidAE|by|ba|bc|bl|bo|bt)|^m|^blush|^rage/.test(k)).map(k=>SP[k]);
let faceSum=Infinity;
function faceMoved(f){
  let s=f.lookX*3.1+f.lookY*5.7+f.blink*7.3+f.mx*.11+f.mh*9.1+f.Lsx*1.3+f.Lsy*1.7+f.Rsx*2.3+f.Rsy*2.9+f.Lrot*3.7+f.Rrot*4.3;
  for(let i=0;i<FACE_SP.length;i++)s+=FACE_SP[i].x*(1+i*.37);
  const d=Math.abs(s-faceSum)>.002;if(d)faceSum=s;return d;
}
const bufO=new Float32Array(NP*4),bufI=new Float32Array(NP*4);
function mixPoly(tbl,keys,w,idx,out){
  out.fill(0);
  for(let k=0;k<keys.length;k++){const wk=w[k];if(Math.abs(wk)<.0005)continue;const src=tbl[keys[k]][idx];for(let i=0;i<out.length;i++)out[i]+=src[i]*wk}
}
function tracePoly(P,cx,cy,rx,ry,rot,mir){
  const c=Math.cos(rot),s=Math.sin(rot),n=P.length/2;fc.beginPath();
  for(let i=0;i<n;i++){
    const x=P[i*2]*rx,y=P[i*2+1]*ry,X=cx+mir*(x*c-y*s),Y=cy-(x*s+y*c);
    i?fc.lineTo(X,Y):fc.moveTo(X,Y);
  }
  fc.closePath();
}
const paint=col=>{fc.fillStyle=col;fc.fill()};
const FC={x:FACE_W/2,y:FACE_H/2};
const fx0={lookX:0,lookY:0,blink:0,mx:0,mh:0,Lsx:1,Lsy:1,Rsx:1,Rsy:1,Lrot:0,Rrot:0};
function drawFace(f){
  const c=fc;
  c.globalAlpha=1;c.fillStyle='#000';c.fillRect(0,0,FACE_W,FACE_H);
  const rg=clamp(val('rage'),0,1),lx=f.lookX*34*(1-.85*rg),ly=f.lookY*22*(1-.85*rg);
  const colO=`rgb(${lerp(53,255,rg)|0},${lerp(204,34,rg)|0},${lerp(255,14,rg)|0})`,colI=`rgb(${lerp(239,255,rg)|0},${lerp(253,150,rg)|0},${lerp(255,70,rg)|0})`;
  // blush
  const bl=val('blush');
  if(bl>.01)for(const s of [-1,1]){
    const x=FC.x+s*356+lx*.7,y=FC.y+92+ly*.7;
    const g=c.createRadialGradient(x,y,4,x,y,78);g.addColorStop(0,`rgba(255,120,150,${.5*bl})`);g.addColorStop(1,'rgba(255,120,150,0)');
    c.fillStyle=g;c.fillRect(x-80,y-80,160,160);
    c.lineCap='round';c.lineWidth=11;c.strokeStyle=`rgba(190,240,255,${bl})`;
    for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(x+i*24-8,y+14);c.lineTo(x+i*24+8,y-14);c.stroke()}
  }
  // eyes
  const w=[];
  for(const s of ['L','R']){
    const mir=s==='L'?1:-1;
    for(let k=0;k<EYE_K.length;k++)w[k]=val(s+'w_'+EYE_K[k]);
    mixPoly(EYE,EYE_K,w,0,bufO);mixPoly(EYE,EYE_K,w,1,bufI);
    const closed=f.blink*(1-Math.max(0,1-val(s+'w_oval')));
    const rx=66*val(s+'sxE')*f[s+'sx']*(1+.1*closed),ry=106*val(s+'syE')*f[s+'sy']*(1-.93*closed);
    const cx=FC.x+mir*252+val(s+'dxE')+lx,cy=FC.y-6+val(s+'dyE')+ly;
    const rot=val(s+'rotE')+f[s+'rot'];
    tracePoly(bufO,cx,cy,rx,ry,rot,mir);paint(colO);
    tracePoly(bufI,cx,cy,rx,ry,rot,mir);paint(colI);
    // eyelid cut: a dark bar that slides over the eye
    const lid=val(s+'lidE');
    if(lid>.01){
      const a=val(s+'lidAE')*mir,top=cy-ry-70,edge=cy-ry+lid*2*ry;
      c.save();c.translate(cx,edge);c.rotate(a);c.fillStyle='#000';c.fillRect(-rx*2.2,top-edge-90,rx*4.4,edge-top+90);c.restore();
    }
    // brow
    const bo=val(s+'bo');
    if(bo>.02){
      const a=val(s+'ba'),L=80*val(s+'bl'),cv=val(s+'bc')*36,bx=cx,by=FC.y-156+val(s+'by')+val(s+'dyE')*.4+ly;
      const ca=Math.cos(a),sa=Math.sin(a);
      const P=(x,y)=>[bx+mir*(x*ca-y*sa),by-(x*sa+y*ca)];
      const[ax,ay]=P(-L,-cv*.4),[qx,qy]=P(0,cv*1.5),[ex,ey]=P(L,-cv*.4);
      c.lineCap='round';c.globalAlpha=clamp(bo,0,1);
      c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(qx,qy,ex,ey);
      c.strokeStyle='#35ccff';c.lineWidth=20*val(s+'bt');c.stroke();
      c.strokeStyle='#effdff';c.lineWidth=11*val(s+'bt');c.stroke();
      c.globalAlpha=1;
    }
  }
  // mouth
  if(rg>.6){faceTex.needsUpdate=true;return}
  for(let k=0;k<MOUTH_K.length;k++)w[k]=val('mw_'+MOUTH_K[k]);
  mixPoly(MOUTH,MOUTH_K,w,0,bufO);mixPoly(MOUTH,MOUTH_K,w,1,bufI);
  const mx=FC.x+val('mX')+f.mx+lx*.8,my=FC.y+146+val('mY')+ly*.8,mrx=110*val('mW'),mry=66*(val('mH')+f.mh),mr=val('mR');
  tracePoly(bufO,mx,my,mrx,mry,mr,1);paint('#35ccff');
  const hol=clamp(val('mHol'),0,1);
  tracePoly(bufI,mx,my,mrx,mry,mr,1);
  if(hol>.02){
    c.fillStyle=`rgba(3,20,34,${hol})`;c.fill();
    const laugh=clamp(val('mw_laugh'),0,1);
    if(laugh>.05){
      c.save();c.clip();c.globalAlpha=laugh*hol;c.fillStyle='#ff8a5c';c.beginPath();c.ellipse(mx,my+mry*.86,mrx*.5,mry*.44,0,0,TAU);c.fill();c.restore();
    }
  }
  if(1-hol>.02){c.globalAlpha=1-hol;paint('#effdff');c.globalAlpha=1}
  faceTex.needsUpdate=true;
}

/* ================= cartoon signs (float beside the head) ================= */
const SIGN={};
function signTex(w,h,draw){const cv=mkCanvas(w,h),c=cv.getContext('2d');draw(c,w,h);return asTex(cv,{wrap:THREE.ClampToEdgeWrapping})}
function addSign(id,tex,size,ox,oy,o={}){
  const m=new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,opacity:0});
  const s=new THREE.Sprite(m);s.renderOrder=20;s.visible=false;scene.add(s);
  SIGN[id]={s,size,ox,oy,age:0,life:0,on:false,scale:0,vel:0,...o};
}
const textSign=(txt,col,font='900 190px "Segoe UI",Arial,sans-serif',stroke='#fff')=>signTex(512,256,(c,w,h)=>{
  c.font=font;c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=26;c.strokeStyle=stroke;c.strokeText(txt,w/2,h/2);c.fillStyle=col;c.fillText(txt,w/2,h/2);
});
const sparkTex=signTex(256,256,(c)=>{
  c.translate(128,128);c.fillStyle='#ffd34d';c.shadowColor='#ffb300';c.shadowBlur=22;
  c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,r=i%2?26:112;c[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}c.closePath();c.fill();
});
addSign('burst',signTex(256,256,(c)=>{
  c.fillStyle='#ffcf1a';c.translate(40,216);
  for(const a of [-.2,-.75,-1.35]){c.save();c.rotate(a);c.beginPath();c.moveTo(70,-13);c.lineTo(182,-23);c.lineTo(182,23);c.lineTo(70,13);c.closePath();c.fill();c.restore()}
}),.85,.98,1.02,{bob:.02});
addSign('q',textSign('?','#ff2d8a','900 230px "Segoe UI",Arial,sans-serif'),.72,1.0,1.0,{bob:.05});
addSign('ex',textSign('!','#ff7a18','900 230px "Segoe UI",Arial,sans-serif'),.78,1.0,1.0,{bob:.02,shake:1});
addSign('ha',textSign('Ha ha!','#ff7a18','900 130px "Segoe UI",Arial,sans-serif'),.5,1.08,.98,{bob:.05});
addSign('dots',signTex(384,192,(c)=>{
  c.fillStyle='#fff';c.strokeStyle='#4fd8ff';c.lineWidth=10;
  for(const [x,y,r] of [[66,142,20],[150,106,30],[272,70,48]]){c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.stroke()}
}),.85,1.0,.84,{bob:.04});
addSign('sweat',signTex(160,224,(c)=>{
  const g=c.createLinearGradient(0,0,0,224);g.addColorStop(0,'#c9f5ff');g.addColorStop(1,'#39c5f5');c.fillStyle=g;
  c.beginPath();c.moveTo(80,10);c.bezierCurveTo(112,74,146,108,146,146);c.arc(80,146,66,0,Math.PI);c.bezierCurveTo(14,108,48,74,80,10);c.fill();
  c.fillStyle='rgba(255,255,255,.75)';c.beginPath();c.ellipse(56,150,12,24,.3,0,TAU);c.fill();
}),.34,-.98,.72,{drop:1});
addSign('calm',signTex(256,256,(c)=>{
  c.strokeStyle='#7fe9ff';c.lineWidth=11;c.lineCap='round';c.shadowColor='#4fd8ff';c.shadowBlur=14;
  for(const [y,o] of [[78,0],[128,24],[178,0]]){c.beginPath();c.moveTo(40+o,y);c.bezierCurveTo(90+o,y-34,130+o,y+34,190+o,y);c.stroke()}
}),.62,1.0,.82,{bob:.05});
addSign('sparkle',sparkTex,.34,-.92,.92,{bob:.03,tw:0});
addSign('sparkle2',sparkTex,.26,1.04,1.02,{bob:.03,tw:1.4});
addSign('sparkle3',sparkTex,.2,1.14,.5,{bob:.03,tw:2.6});
addSign('sparkleEye',sparkTex,.3,.66,.62,{bob:.015,tw:0});

function sign(id,life){
  const list=id==='sparkle'?['sparkle','sparkle2','sparkle3']:[id];
  for(const k of list){const g=SIGN[k];g.on=true;g.age=0;g.life=life||0;g.s.visible=true;g.vel=5}
}
const signsOff=()=>{for(const g of Object.values(SIGN))g.on=false};
const camR=new V3,camU=new V3,headW=new V3;
function stepSigns(dt,t){
  camR.setFromMatrixColumn(camera.matrixWorld,0);camU.setFromMatrixColumn(camera.matrixWorld,1);
  for(const g of Object.values(SIGN)){
    if(!g.s.visible)continue;
    g.age+=dt;if(g.life&&g.age>g.life)g.on=false;
    const target=g.on?1:0;
    // langkah kecil seperti pegas badan: frame lambat tidak membuat tanda membesar berlebihan
    const n=Math.max(1,Math.ceil(dt/(1/240))),h=dt/n;
    for(let i=0;i<n;i++){g.vel+=(220*(target-g.scale)-(g.on?14:26)*g.vel)*h;g.scale+=g.vel*h}
    if(!g.on&&g.scale<.03){g.s.visible=false;g.scale=0;g.vel=0;continue}
    const sc=Math.max(.001,g.scale),tw=g.tw===undefined?1:.72+.28*Math.sin(t*5.5+g.tw);
    const aspect=g.s.material.map.image.width/g.s.material.map.image.height;
    g.s.scale.set(g.size*sc*tw*aspect,g.size*sc*tw,1);
    g.s.material.opacity=clamp(g.scale*1.6,0,1);
    const bob=(g.bob||0)*Math.sin(t*3.2+g.ox*3),jit=g.shake?.02*Math.sin(t*44):0;
    const fall=g.drop?-((g.age*.42)%.6):0;
    g.s.position.copy(headW).addScaledVector(camR,g.ox+jit).addScaledVector(camU,g.oy+bob+fall);
    if(g.drop)g.s.material.opacity*=1-((g.age*.42)%.6)/.6;
  }
}

/* ================= reactions ================= */
const hopS={t:1,d:1,h:0};
function hop(h,d){if(still)return;hopS.t=0;hopS.d=d;hopS.h=h;SP.sq.v-=2.2;SP.lift.v+=2.4}
const squash=v=>{if(!still)SP.sq.v+=v*1.5};
const headPop=v=>{if(!still)SP.hsq.v+=v*1.5};
const tiltS={t:9,a:0,d:1};
function tilt(a,d){tiltS.t=0;tiltS.a=a;tiltS.d=d}
const nodS={t:9,a:0};
function nod(a){nodS.t=0;nodS.a=a}

/* ================= state ================= */
const S={pose:'idle',face:'normal',poseT:0,faceT:0};
function setHand(side,h){
  tgt(side+'st',h.st||0);
  tgt(side+'px',h.p[0]);tgt(side+'py',h.p[1]);tgt(side+'pz',h.p[2]);
  tgt(side+'ex',h.pole[0]);tgt(side+'ey',h.pole[1]);tgt(side+'ez',h.pole[2]);
  tgt(side+'fx',h.fd[0]);tgt(side+'fy',h.fd[1]);tgt(side+'fz',h.fd[2]);
  tgt(side+'nx',h.palm[0]);tgt(side+'ny',h.palm[1]);tgt(side+'nz',h.palm[2]);
  const sh=HANDS[h.shape];
  sh.c.forEach((v,i)=>tgt(side+'c'+i,v));tgt(side+'ct',sh.ct);tgt(side+'sp',sh.sp);
}
function setPoseTargets(id){
  const p=S.face==='marah'?STANCE_MARAH:POSES[id];
  setHand('L',p.L);setHand('R',p.R);
  const t=p.torso||[0,0,0],h=p.head||[0,0,0],f=p.feet||STANCE;
  tgt('tp',t[0]);tgt('ty',t[1]);tgt('tr',t[2]);tgt('hp',h[0]);tgt('hy',h[1]);tgt('hr',h[2]);
  for(const s of 'LR'){tgt('f'+s+'tx',f[s][0]);tgt('f'+s+'tz',f[s][1]);tgt('f'+s+'ta',f[s][2]);tgt('f'+s+'tp',f[s][3]||0);tgt('f'+s+'ty',f[s][4]||0)}
  tgt('phone',p.phone?1:0);tgt('tablet',p.tablet?1:0);tgt('py',p.py||0);
}
function doPose(id,{withFace=true,replay=false}={}){
  const changed=id!==S.pose||replay;
  S.pose=id;S.poseT=0;setPoseTargets(id);
  const p=POSES[id];
  if(withFace&&p.face)doFace(p.face,{quiet:true});
  if(changed){squash(-.9);SP.swz.v+=.7;SP.antA.v+=2.5;SP.antB.v+=2;}
  if(p.sign)sign(p.sign,1.8);
  if(p.enter)p.enter();
  syncTiles();
}
function doFace(id,{quiet=false}={}){
  const was=S.face;
  S.face=id;S.faceT=0;applyFace(id);signsOff();
  const e=FACES[id],rage=id==='marah';
  if(rage||was==='marah')setPoseTargets(S.pose);
  tgt('rage',rage?1:0);stage.classList.toggle('rage',rage);if(!rage)alarm(false);
  if(was==='marah'&&!rage&&DPR<DPR_MAX){DPR=dprCeil=DPR_MAX;slow=0;resize()}   // Marah may have lowered it
  if(!e.noBlink)blinkS.t=0;
  if(e.enter&&!quiet)e.enter();
  syncTiles();
}

/* ================= apply everything to the rig ================= */
const a0=new V3,aT=new V3,aP=new V3,aD=new V3,aE=new V3,DOWN=new V3(0,-1,0),qA=new THREE.Quaternion;
function solve(shoulder,target,pole,l1,l2,elbow,wrist){
  aD.copy(target).sub(shoulder);
  const full=aD.length()||.001,d=clamp(full,.05,l1+l2-.002);aD.divideScalar(full);
  const x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));
  aP.copy(pole).addScaledVector(aD,-pole.dot(aD));if(aP.lengthSq()<1e-6)aP.set(0,0,-1);aP.normalize();
  elbow.copy(shoulder).addScaledVector(aD,x).addScaledVector(aP,h);
  wrist.copy(shoulder).addScaledVector(aD,d);
}
const PHONE_AT=new V3(.06,.2,.175);
const SHO={L:new V3(SHOULDER[0],SHOULDER[1],SHOULDER[2]),R:new V3(-SHOULDER[0],SHOULDER[1],SHOULDER[2])};
const elbow=new V3,wrist=new V3,mX=new V3,mY=new V3,mZ=new V3,mat=new THREE.Matrix4,dir=new V3,tv=new V3,pv=new V3;
function applyArm(side,o){
  const A=arms[side];
  tv.set(val(side+'px')+(o[side+'px']||0),val(side+'py')+(o[side+'py']||0),val(side+'pz')+(o[side+'pz']||0));
  pv.set(val(side+'ex'),val(side+'ey'),val(side+'ez'));
  const st=1+Math.max(0,val(side+'st'));
  solve(SHO[side],tv,pv,L1*st,L2*st,elbow,wrist);
  A.upper.scale.y=A.fore.scale.y=st;
  A.upper.position.copy(SHO[side]);
  dir.copy(elbow).sub(SHO[side]).normalize();A.upper.quaternion.setFromUnitVectors(DOWN,dir);
  A.fore.position.copy(elbow);
  dir.copy(wrist).sub(elbow).normalize();A.fore.quaternion.setFromUnitVectors(DOWN,dir);
  const H=A.hand;
  H.g.position.copy(wrist);
  if(side==='L')phone.position.copy(wrist).add(PHONE_AT);
  mY.set(val(side+'fx')+(o[side+'fx']||0),val(side+'fy'),val(side+'fz')).normalize().negate();
  mZ.set(val(side+'nx'),val(side+'ny'),val(side+'nz'));mZ.addScaledVector(mY,-mZ.dot(mY));
  if(mZ.lengthSq()<1e-5)mZ.set(0,0,1);mZ.normalize();
  mX.crossVectors(mY,mZ);
  mat.makeBasis(mX,mY,mZ);H.g.quaternion.setFromRotationMatrix(mat);
  const sp=val(side+'sp');
  H.fingers.forEach((f,i)=>{
    const c=val(side+'c'+i);
    f.base.rotation.set(-c*1.55,0,f.x*2.4*sp);
    f.tip.rotation.x=-c*1.6;
  });
  const ct=val(side+'ct');
  // thumb: -0.55 sticks out, 0 relaxed-open, 1 folded across the fist
  const tq=clamp(ct,0,1),tn=clamp(-ct/.55,0,1);
  H.tb.rotation.set(lerp(lerp(-.2,-1.1,tq),0,tn),0,lerp(lerp(.75,-1.02,tq),1.57,tn));
  H.tt.rotation.set(0,0,-.3*tq);
}
const hipW=new V3,ankle=new V3,kneeP=new V3,POLE_FWD=new V3(0,.1,1);
function applyLeg(leg,side){
  const s=leg.s;
  hipW.set(s*HIP[0],HIP[1],HIP[2]).applyMatrix4(pelvis.matrix);
  const fx=val('f'+side+'tx'),fz=val('f'+side+'tz'),fa=val('f'+side+'ta');
  // tp: tumit terangkat (berlutut), telapak depan tetap di lantai
  const ftp=val('f'+side+'tp'),naik=.36*Math.max(0,Math.sin(ftp));
  const fy=val('f'+side+'ty');          // kaki terangkat (menekuk saat salto)
  leg.foot.position.set(fx,naik+fy,fz);leg.foot.rotation.set(ftp,fa,0,'YXZ');
  ankle.set(fx,.25+naik*.3+fy,fz);
  solve(hipW,ankle,POLE_FWD,LL1,LL2,kneeP,wrist);
  leg.thigh.position.copy(hipW);dir.copy(kneeP).sub(hipW).normalize();leg.thigh.quaternion.setFromUnitVectors(DOWN,dir);
  leg.shin.position.copy(kneeP);dir.copy(wrist).sub(kneeP).normalize();leg.shin.quaternion.setFromUnitVectors(DOWN,dir);
}
function updateCape(t,flare,rg=0){
  const P=capeGeo.attributes.position,A=P.array;
  const swx=val('swx'),swz=val('swz'),lift=val('lift'),fly=clamp(val('fly'),0,1);
  let k=0;
  for(let j=0;j<=CV;j++){
    const v=j/CV,v2=v*v,pv=Math.pow(v,.9);
    const Rx=lerp(.5,.86,pv)*(1+.16*flare*v)*(1+.5*rg*Math.pow(v,.7)),Rz=lerp(.25,.64+.5*flare,v),z0=lerp(-.05,-.44,v)-.2*lift*v2;
    for(let i=0;i<=CU;i++,k+=3){
      const u=-1+2*i/CU,e=1-u*u,an=u*1.62;
      const wav=(Math.sin(u*5.6+.6+.25*Math.sin(t*.8))*.085+Math.sin(u*11.3+1.4)*.03+Math.sin(u*13-t*(1.25+rg*4)+v*3)*(.01+.04*rg)+Math.sin(u*5-t*19+v*5)*.06*fly)*v;
      const rr=1+wav/.7,hem=smooth(.955,1,v);
      const y=.7-v*(.99+.1*rg-.26*flare*v-.25*lift*v)-.07*e*v+.03*e*(1-v)+hem*.03;
      A[k]=-Math.sin(an)*Rx*rr*(1-.03*hem)+swx*v2+rg*.05*Math.sin(t*2.6+v*5)*v2;
      A[k+1]=y;
      A[k+2]=z0-Math.cos(an)*Rz*rr*(1-.05*hem)+swz*v2;
    }
  }
  P.needsUpdate=true;capeGeo.computeVertexNormals();
}

const blinkS={t:1,next:2};
const gaze={x:0,y:0,tx:0,ty:0};
const ptr={x:0,y:0,on:false};
const add={};
function clearAdd(){for(const k of ['tp','ty','tr','hp','hy','hr','bob','jit','ant','Lpx','Lpy','Lpz','Rpx','Rpy','Rpz','Lfx','Rfx'])add[k]=0}
const fstate={...fx0};
let siapK=0,tegakK=0;                 // kemajuan fase mendarat dan menegakkan badan, 0..1
function poseRig(t,dt){
  clearAdd();
  Object.assign(fstate,fx0);
  const p=S.face==='marah'?STANCE_MARAH:POSES[S.pose],e=FACES[S.face];
  const rg=clamp(val('rage'),0,1);applyRage(rg,t);
  if(!still){
    if(p.loop)p.loop(S.poseT,add);
    if(e.loop)e.loop(S.faceT,add,fstate);
    // idle life
    const br=Math.sin(t*2.05);
    add.bob+=.012*br;add.hp+=.012*Math.sin(t*2.05+.7);add.tr+=.008*Math.sin(t*.9);add.Lpy+=.012*br;add.Rpy+=.012*br;
  }else if(e.loop)e.loop(.6,{...add},fstate);
  // short reactions
  if(tiltS.t<tiltS.d){tiltS.t+=dt;add.hr+=tiltS.a*env(tiltS.t,tiltS.d)}
  if(nodS.t<.5){nodS.t+=dt;add.hp+=.16*nodS.a*Math.sin(nodS.t/.5*TAU)}
  // cursor gaze: head and eyes follow the pointer while the face points at the viewer
  const facing=Math.max(0,Math.cos(view.yaw));
  const terbang=SP.fly.t>0&&tegakK===0;
  gaze.tx=!terbang&&ptr.on?ptr.x*facing:0;gaze.ty=terbang?-1:ptr.on?ptr.y*facing:0;
  const gk=1-Math.exp(-dt*7);gaze.x+=(gaze.tx-gaze.x)*gk;gaze.y+=(gaze.ty-gaze.y)*gk;
  const busy=S.pose==='reading'?.3:1;
  fstate.lookX+=gaze.x*busy;fstate.lookY+=gaze.y*busy*(1+1.3*clamp(val('fly'),0,1));
  add.hy+=gaze.x*.26*busy;add.hp+=gaze.y*.13*busy;

  // body
  let hopY=0;
  if(hopS.t<hopS.d){
    const before=hopS.t;hopS.t+=dt;const q=clamp(hopS.t/hopS.d,0,1);hopY=hopS.h*4*q*(1-q);
    if(q>=1&&before<hopS.d){SP.sq.v-=2.6;SP.lift.v-=2.8}
  }
  const jit=add.jit?.006*Math.sin(t*52):0;
  body.position.set(jit,hopY,0);
  const sq=clamp(val('sq'),-.3,.3);
  body.scale.set(1-sq*.6,1+sq,1-sq*.6);
  pelvis.position.set(val('px'),.54+val('py')+add.bob+Math.min(0,sq)*.12,0);
  pelvis.updateMatrix();
  torso.rotation.set(val('tp')+add.tp,val('ty')+add.ty,val('tr')+add.tr);
  head.rotation.set(val('hp')+add.hp,val('hy')+add.hy,val('hr')+add.hr);
  const hs=clamp(val('hsq'),-.3,.3);head.scale.set(1-hs*.5,1+hs,1-hs*.5);
  applyArm('L',add);applyArm('R',add);applyLeg(legL,'L');applyLeg(legR,'R');

  const pS=clamp(val('phone'),0,1.3),tS=clamp(val('tablet'),0,1.3);
  armR.hand.rings.visible=pS>.5&&rg<.5;
  phone.visible=pS>.02;phone.scale.setScalar(Math.max(.001,pS));
  tablet.visible=tS>.02;tablet.scale.setScalar(Math.max(.001,tS));

  // antennas lag behind the head
  const wob=add.ant*.3;
  ant[1].rotation.set(val('antB')*.5,0,-.05+val('antA')-wob*.4);
  ant[-1].rotation.set(-val('antB')*.5,0,.05+val('antA')+wob*.4);
  tgt('antA',-SP.hy.v*.03-SP.ty.v*.02-view.vy*.02);
  tgt('antB',SP.hp.v*.03);

  // cape reacts to turning and moving
  tgt('swx',clamp(view.vy*.13,-.5,.5));
  tgt('swz',clamp(-SP.tp.v*.3,-.3,.3));
  const flare=Math.max(clamp(Math.abs(view.vy)*.16,0,1),smooth(.04,.3,siapK)*(1-smooth(.68,.94,siapK)));
  updateCape(t,flare,rg);

  // blink
  if(!still){
    blinkS.next-=dt;
    if(blinkS.next<=0&&!e.noBlink){blinkS.t=0;blinkS.next=2+Math.random()*3.4}
    if(blinkS.t<.17){blinkS.t+=dt;fstate.blink=Math.sin(Math.PI*clamp(blinkS.t/.17,0,1))}
  }
  head.getWorldPosition(headW);headW.y+=.74;
  const sh=1-clamp(hopY/1.1,0,.6);
  contact.scale.setScalar(sh);contact.material.opacity=sh*.45;
}

/* ================= terbang: api roket di kaki dan arah badan ================= */
const apiU={t:{value:0},o:{value:0},px:{value:2}};
// Sumber api: telapak kedua kaki, lalu telapak kedua tangan (api keluar dari sisi
// telapak, sumbu +z tangan; grup diputar supaya -y apinya searah +z itu).
const SUMBER_API=[
  {induk:legL.foot,pos:[0,.02,.08]},{induk:legR.foot,pos:[0,.02,.08]},
  {induk:armL.hand.g,pos:[0,-.15,.12],tangan:true},{induk:armR.hand.g,pos:[0,-.15,.12],tangan:true},
];
const api=SUMBER_API.map((sumber,n)=>{
  const g=G(sumber.induk,sumber.pos);g.visible=false;
  if(sumber.tangan){g.rotation.x=-Math.PI/2;g.scale.setScalar(.62)}
  const vertexShader=`uniform float t;uniform float ph;varying float vY;varying vec3 vN,vV;
    void main(){
      vY=-position.y;vec3 p=position;
      p.x+=sin(t*31.+vY*9.+ph)*.05*vY;p.z+=cos(t*27.+vY*8.+ph)*.05*vY;
      p.xz*=1.+.16*sin(t*43.+vY*14.+ph)*vY;
      vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);
      gl_Position=projectionMatrix*mv;
    }`;
  // campuran normal (bukan aditif) supaya api tetap terlihat di latar putih
  const lidah=(r,c0,c1,c2,ord)=>{
    const pts=[];for(let i=0;i<=22;i++){const q=i/22;pts.push(new THREE.Vector2(Math.max(.0005,r*Math.pow(Math.sin(Math.PI*(.2+.8*q)),.8)*(1-.25*q)),-q))}
    const m=mesh(new THREE.LatheGeometry(pts,28),new THREE.ShaderMaterial({
      uniforms:{t:apiU.t,o:apiU.o,ph:{value:n*2.1},c0:{value:new V3(...c0)},c1:{value:new V3(...c1)},c2:{value:new V3(...c2)}},
      vertexShader,fragmentShader:`uniform float o;uniform vec3 c0,c1,c2;varying float vY;varying vec3 vN,vV;
        void main(){
          float f=abs(dot(normalize(vN),normalize(vV)));
          vec3 c=mix(mix(c0,c1,smoothstep(.0,.45,vY+(1.-f)*.25)),c2,smoothstep(.4,1.,vY+(1.-f)*.2));
          gl_FragColor=vec4(c,o*smoothstep(.02,.55,f)*(1.-smoothstep(.55,1.,vY)));
        }`,transparent:true,depthWrite:false,side:THREE.DoubleSide}),g,{cast:false,recv:false});
    m.renderOrder=ord;m.frustumCulled=false;return m;
  };
  const luar=lidah(.23,[1,.72,.16],[1,.42,.05],[.93,.13,.03],5),dalam=lidah(.125,[1,1,.94],[1,.94,.55],[1,.68,.12],6);
  const N=26,seed=new Float32Array(N*3),geo=new THREE.BufferGeometry();
  for(let i=0;i<seed.length;i++)seed[i]=Math.random();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
  geo.setAttribute('seed',new THREE.BufferAttribute(seed,3));
  const bara=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:apiU,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 seed;uniform float t,px;varying float vL;
      void main(){
        vL=fract(t*(1.3+seed.z)+seed.x);float a=seed.y*6.2832+t*2.,r=.05+.2*vL;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,-.15-vL*1.15,sin(a)*r,1.);
        gl_PointSize=px*(3.6-2.4*vL);
      }`,
    fragmentShader:`uniform float o;varying float vL;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(mix(vec3(1.,.85,.3),vec3(1.,.28,.04),vL),o*smoothstep(.5,.15,d)*(1.-vL));
      }`}));
  bara.frustumCulled=false;bara.renderOrder=7;g.add(bara);
  return{g,luar,dalam,tangan:!!sumber.tangan};
});
turn.rotation.order='ZXY';
const PUSAT=new V3(0,1.45,0);
function applyFly(t){
  const f=clamp(val('fly'),0,1);
  // miring ke dalam belokan, jubah terlempar ke luar
  tgt('fbank',f>.02&&tegakK===0?clamp(Math.abs(SP.fth.v)*.035,0,.24):0);   // miring lembut, tidak mengikuti tiap getaran arah
  tgt('swx',f>.02?clamp(-SP.fth.v*.035,-.22,.22):0);
  turn.rotation.set((.1+val('fbank'))*f+val('fsalto'),val('fyaw')*f,-val('fth'));
  tv.copy(PUSAT).applyEuler(turn.rotation);turn.position.copy(PUSAT).sub(tv);
  contact.material.opacity*=1-f;
  const nyala=f>.03;
  apiU.t.value=t;apiU.o.value=smooth(.03,.4,f);apiU.px.value=renderer.getPixelRatio();
  // Api tangan hanya selama pose terbang (lengan di samping badan), tidak saat salto/mendarat.
  const tanganNyala=nyala&&S.pose.startsWith('superman');
  api.forEach((a,n)=>{
    const on=a.tangan?tanganNyala:nyala;
    a.g.visible=on;if(!on)return;
    const k=f*(1.02+.14*Math.sin(t*37+n*2)+.07*Math.sin(t*61+n));
    a.luar.scale.set(.6+.4*f,k,.6+.4*f);a.dalam.scale.set(.6+.4*f,k*.62,.6+.4*f);
  });
}
// debu dan gelombang kejut saat menghantam lantai
const TEBAL_DEBU=1;                   // ketebalan debu pendaratan; 0,6 tipis, 1,3 sangat pekat
const debuU={q:{value:1},px:apiU.px,tebal:{value:TEBAL_DEBU}};
const debu=G(floorG);debu.visible=false;
{
  const ring=mesh(new THREE.PlaneGeometry(5,5),new THREE.ShaderMaterial({uniforms:debuU,transparent:true,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform float q;
      void main(){
        float d=length(vUv*2.-1.),R=.12+.8*(1.-pow(1.-q,3.));
        float g=exp(-pow((d-R)/(.03+.07*q),2.)),g2=exp(-pow((d-R*.72)/.05,2.))*.6;
        vec3 c=mix(vec3(.16,.72,.92),vec3(.99,.62,.12),g2/(g+g2+.001));
        gl_FragColor=vec4(c,clamp(g+g2,0.,1.)*(1.-q)*.85);
      }`}),debu,{rot:[-Math.PI/2,0,0],pos:[0,.012,0],cast:false,recv:false});
  ring.renderOrder=3;
  // Gumpalan debu: lebih banyak dan lebih besar; sebagian menyapu rendah di lantai,
  // sebagian membumbung. Ketebalannya diatur TEBAL_DEBU.
  const N=120,seed=new Float32Array(N*3),geo=new THREE.BufferGeometry();
  for(let i=0;i<seed.length;i++)seed[i]=Math.random();
  geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
  geo.setAttribute('seed',new THREE.BufferAttribute(seed,3));
  const puf=new THREE.Points(geo,new THREE.ShaderMaterial({uniforms:debuU,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 seed;uniform float q,px,tebal;varying float vA;varying float vT;
      void main(){
        float a=seed.x*6.2832,k=1.-pow(1.-q,2.2),r=.3+(1.2+1.1*seed.y)*k;
        float naik=seed.z>.55?(.25+.9*(seed.z-.55))*k:(.04+.12*seed.z)*k;   // membumbung atau menyapu lantai
        vec3 p=vec3(cos(a)*r,.05+naik*(1.-.3*q),sin(a)*r*.75);
        vA=tebal*pow(1.-q,.8)*(.55+.35*seed.y);
        vT=seed.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=px*(7.+14.*seed.z)*(.6+k);
      }`,
    fragmentShader:`varying float vA;varying float vT;
      void main(){
        float d=length(gl_PointCoord-.5);
        vec3 c=mix(vec3(.56,.6,.66),vec3(.74,.77,.82),vT);   // abu-abu bervariasi, terbaca di latar putih
        gl_FragColor=vec4(c,vA*smoothstep(.5,.05,d));
      }`}));
  puf.frustumCulled=false;puf.renderOrder=8;debu.add(puf);
}
function applyDebu(dt){
  if(debuU.q.value>=1){debu.visible=false;return}
  debuU.q.value=Math.min(1,debuU.q.value+dt/1.25);debu.visible=true;   // bertahan ~1,25 detik
}
// gagal=true: terlalu keras, terguling lalu terduduk pusing
function hantam(gagal=false){
  debuU.q.value=0;
  SP.fly.x=Math.min(SP.fly.x,.12);SP.fly.v=0;mendarat();   // api padam saat menghantam
  if(gagal){
    S.pose='terjatuh';setPoseTargets('terjatuh');doFace('bingung');
    SP.sq.v-=6.5;SP.py.v-=2.4;SP.hsq.v-=3;
    SP.tr.v+=(Math.random()<.5?-1:1)*4.5;SP.tp.v-=3;       // badan oleng ke samping dan ke belakang
  }else if(S.pose!=='landing'){S.pose='landing';setPoseTargets('landing')}
  SP.sq.v-=4.2;SP.py.v-=1.6;SP.hsq.v-=2;             // badan tertekan lalu membal
  SP.hp.v+=3;SP.lift.v+=7;SP.swz.v+=1.2;             // kepala mengangguk, jubah terangkat
  SP.antA.v+=6;SP.antB.v-=5;
}

let sisiTerbang='';
const HADAP_SAMPING=1.35;             // radian; 1.57 = tampak samping penuh
// Sudut badan dibiarkan menerus dan tidak pernah dikecilkan, supaya putaran
// penuh (keliling, salto) tidak terurai balik saat mendarat.
const SALTO_BAWAAN=3;                 // jumlah putaran salto bawaan sebelum menghantam
let sudut=0,dasar=0,dariTegak=0,tegakKe=0,arahSalto=1;
const tegakDekat=a=>a-wrapPi(a);
function kakuArah(k){SP.fth.k=k;SP.fth.c=2*Math.sqrt(k)}
// guling=false: putaran kecil, tetap di sisi yang sama seperti manuver loop.
// tegak 0..1: badan menegak dan menghadap depan menjelang fase mendarat.
// siap 0..1: salto ke depan/belakang, lalu membuka badan dan bersiap menghantam.
function terbang(dx,dy,guling=true,siap=0,tegak=0,putaran=SALTO_BAWAAN){
  const arah=Math.atan2(dx,-dy);
  if(siap>0)tegak=1;
  kakuArah(150);                    // arah badan berbelok halus dan rata, tidak menyentak
  if(SP.fly.t===0){dasar=tegakDekat(SP.fth.x);sudut=SP.fth.x;SP.sq.v+=1.2}   // ancang-ancang
  if(tegak===0&&tegakK>0){                          // pendaratan dibatalkan
    sudut=SP.fth.x;dasar=tegakDekat(sudut);tgt('fsalto',tegakDekat(SP.fsalto.x));
  }
  if(tegak===0){
    // sudut menerus, supaya berputar penuh tidak melompat di ±180°
    sudut+=wrapPi(arah-sudut);
    tgt('fth',lerp(dasar,sudut,clamp(val('fly'),0,1)));
  }else{
    if(tegakK===0){dariTegak=SP.fth.t;tegakKe=tegakDekat(dariTegak)}
    tgt('fth',lerp(dariTegak,tegakKe,smooth(0,1,tegak)));
  }
  if(siap>0){
    if(siapK===0){
      SP.fsalto.x-=tegakDekat(SP.fsalto.x);         // buang putaran lama
      arahSalto=Math.random()<.5?1:-1;              // 1 = ke depan, -1 = ke belakang
    }
    tgt('fsalto',arahSalto*TAU*putaran*smooth(0,.7,siap));
  }
  siapK=siap;tegakK=tegak;
  const buka=smooth(.6,.92,siap);
  tgt('fly',Math.max(.04,1-smooth(.7,1,siap)));
  tgt('lift',lerp(siap>0?.2:.55,1.5,buka));        // jubah terangkat selagi jatuh
  // berguling perlahan bila arah kiri/kanan berganti, sehingga perut selalu di bawah
  const kanan=Math.sin(sudut);
  if(siap>.03){
    const s=siap>.84?'landing':siap>.62?'siapLanding':'salto';
    if(s!==S.pose){S.pose=s;setPoseTargets(s)}
  }else if(!sisiTerbang||!S.pose.startsWith('superman')||(guling&&tegak===0&&Math.abs(kanan)>.45)){
    const s=kanan<0?'supermanKiri':'superman';
    if(s!==S.pose){
      // ganti lengan di tengah terbang tanpa hentakan badan
      if(sisiTerbang){S.pose=s;setPoseTargets(s)}else doPose(s);
    }
    sisiTerbang=s;
  }
  // tampak samping selama terbang, menghadap depan selama fase mendarat
  const sisi=guling?HADAP_SAMPING*clamp(kanan/.5,-1,1):sisiTerbang==='supermanKiri'?-HADAP_SAMPING:HADAP_SAMPING;
  tgt('fyaw',sisi*(1-smooth(0,.7,tegak)));
}
function mendarat(){
  if(SP.fly.t===0)return;
  kakuArah(60);tgt('fth',tegakDekat(SP.fth.x));    // tegak perlahan lewat arah terdekat
  tgt('fsalto',tegakDekat(SP.fsalto.x));
  tgt('fly',0);tgt('lift',0);sisiTerbang='';siapK=tegakK=0;
}

/* ================= kamera dan loop khusus tombol chat ================= */
// tinggi bidang pandang; sama dengan 3.9 pada kanvas 160px, sisanya ruang terbang dan api
const BIDANG=3.9*220/160;
function resize(){
  const w=gl.clientWidth||160,h=gl.clientHeight||160;
  renderer.setPixelRatio(HEMAT?Math.min(2,devicePixelRatio||1):Math.min(3,Math.max(2,devicePixelRatio||1)));renderer.setSize(w,h,false);
  camera.aspect=w/h;camera.updateProjectionMatrix();
  const d=BIDANG/(2*Math.tan(camera.fov*DEG/2)),ty=1.5;
  camera.position.set(0,ty+Math.sin(.07)*d,Math.cos(.07)*d);camera.lookAt(0,ty,0);camera.updateMatrixWorld();
}
let raf=0,last=0,time=0,tick=0,disposed=false;
const FRAME=1000/62;                // sampai ~60 fps; wajah kini murah diperbarui
function step(dt){
  time+=dt;S.poseT+=dt;S.faceT+=dt;
  stepSprings(dt);poseRig(time,dt);applyFly(time);applyDebu(dt);
  if(faceMoved(fstate))drawFace(fstate);
  stepSigns(dt,time);
  key.shadow.needsUpdate=(++tick&1)===1;
  renderer.render(scene,camera);
}
function frame(now){
  raf=requestAnimationFrame(frame);
  if(now-last<(val('fly')>.02||debuU.q.value<1?8:FRAME))return;   // penuh saat terbang dan mendarat
  const dt=clamp((now-last)/1000,0,.1);last=now;
  step(dt);
}
resize();
updateCape(0,0);
applyFace(POSES.hero.face);S.pose='hero';S.face=POSES.hero.face;setPoseTargets('hero');snapAll();
renderer.compile(scene,camera);       // api dan debu siap sebelum pertama kali dipakai
step(0);
return{
  pose:id=>doPose(id),
  ekspresi:id=>doFace(id),
  /** Arah pandang -1..1 relatif ke maskot. */
  lihat(x,y){ptr.x=clamp(x,-1,1);ptr.y=clamp(y,-1,1);ptr.on=true},
  lepasPandangan(){ptr.on=false},
  /** Terbang ke arah (dx,dy) layar; dipanggil tiap frame. */
  terbang,
  mendarat,
  /** Hentakan dan debu superhero landing. */
  hantam,
  /** Ujung api roket yang sedang menyala (kaki, dan tangan saat pose terbang), dalam
   * pecahan lebar/tinggi kanvas (0..1), beserta kadar terbang. null bila tidak terbang. */
  posisiApi(){
    const f=clamp(val('fly'),0,1);
    if(f<.15||!api[0].g.visible)return null;
    return{f,titik:api.filter(a=>a.g.visible).map(a=>{
      a.g.localToWorld(pv.set(0,-.32,0)).project(camera);
      return{x:(pv.x+1)/2,y:(1-pv.y)/2};
    })};
  },
  jalan(on){
    if(disposed)return;
    if(on&&!raf){last=performance.now();resize();raf=requestAnimationFrame(frame)}
    else if(!on&&raf){cancelAnimationFrame(raf);raf=0}
  },
  dispose(){
    if(disposed)return;disposed=true;cancelAnimationFrame(raf);raf=0;
    const tex=new Set();
    scene.traverse(o=>{
      o.geometry?.dispose();
      for(const m of [].concat(o.material||[])){for(const v of Object.values(m))if(v?.isTexture)tex.add(v);m.dispose()}
    });
    tex.forEach(t=>t.dispose());scene.environment?.dispose();METAL_ENV.dispose();pm.dispose();key.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();
  },
};
}

