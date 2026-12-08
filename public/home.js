(function(){
const cv=document.getElementById('hero3d');
if(!window.THREE||!cv)return;
let r;try{r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true})}catch(e){return}
document.querySelector('.orb svg').style.display='none';
r.setPixelRatio(Math.min(devicePixelRatio,2));
const s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,60);cam.position.set(0,1,13);
s.add(new THREE.HemisphereLight(0x9bffc4,0x001a08,.8));
const k=new THREE.DirectionalLight(0xffffff,1.5);k.position.set(3,6,7);s.add(k);
const p1=new THREE.PointLight(0x14b84e,3,24);p1.position.set(-6,2,3);s.add(p1);
const p2=new THREE.PointLight(0x39ff88,3,24);p2.position.set(6,2,-2);s.add(p2);
const M=(c,m,rg,e)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:rg,emissive:e||0,emissiveIntensity:e?1.4:0});
function hero(a,b,glow,sc){
const g=new THREE.Group(),A=M(a,.85,.28),B=M(b,.95,.2),G=M(glow,0,1,glow);
const add=(geo,mat,x,y,z)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m};
add(new THREE.CylinderGeometry(.6,.4,1.15,8),A,0,1.6,0);
add(new THREE.CylinderGeometry(.42,.44,.28,8),B,0,.95,0);
add(new THREE.SphereGeometry(.18,16,16),G,0,1.75,.42);
add(new THREE.SphereGeometry(.33,24,24),B,0,2.55,0);
add(new THREE.BoxGeometry(.42,.12,.2),G,0,2.58,.26);
[-1,1].forEach(d=>{
add(new THREE.SphereGeometry(.29,16,16),B,d*.74,2.1,0);
const arm=add(new THREE.CylinderGeometry(.14,.11,.95,10),A,d*.88,1.5,0);arm.rotation.z=d*.14;
add(new THREE.SphereGeometry(.16,12,12),B,d*.97,.98,0);
add(new THREE.SphereGeometry(.09,12,12),G,d*.98,.8,.08);
add(new THREE.CylinderGeometry(.2,.16,1,10),A,d*.26,.38,0);
add(new THREE.BoxGeometry(.34,.2,.52),B,d*.26,-.18,.08);});
g.scale.setScalar(sc);g.position.y=-1.9*sc;return g;}
const h1=hero(0x0c6b2e,0xb8c4bc,0x39ff88,1.15),h2=hero(0x12301d,0x8fa89a,0xa5ffc9,1),h3=hero(0x0f4d2a,0xc6f550,0xc6ff5c,1);
h1.position.set(0,h1.position.y,.6);h2.position.set(-2.5,h2.position.y,-.6);h3.position.set(2.5,h3.position.y,-.6);
const sh=new THREE.Group();[[.62,0x14b84e],[.46,0xf3f1ea],[.3,0x14b84e],[.16,0x39ff88]].forEach(([rd,c],i)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rd,rd,.05,40),M(c,.9,.25));m.position.y=i*.012;sh.add(m)});
sh.rotation.x=Math.PI/2;sh.position.set(-.35,1.25,.35);h2.add(sh);
const squad=new THREE.Group();squad.add(h1,h2,h3);s.add(squad);
const fl=new THREE.Mesh(new THREE.RingGeometry(2.4,2.55,64),new THREE.MeshBasicMaterial({color:0xc6f550,side:2,transparent:true,opacity:.7}));
fl.rotation.x=-Math.PI/2;fl.position.y=-2.1;s.add(fl);
let mx=0;addEventListener('mousemove',e=>{mx=e.clientX/innerWidth-.5});
function size(){const w=cv.clientWidth,h=cv.clientHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();
const rm=matchMedia('(prefers-reduced-motion:reduce)').matches;
(function loop(t){t*=.001;if(!rm){squad.rotation.y=Math.sin(t*.5)*.55+mx*.6;h1.position.y+=Math.sin(t*2)*.0015;h2.rotation.y=Math.sin(t)*.2;h3.rotation.y=-Math.sin(t)*.2;}
r.render(s,cam);requestAnimationFrame(loop)})(0);
})();

const dot=document.getElementById('dot'),sw=document.getElementById('sw');
addEventListener('mousemove',e=>{dot.style.left=e.clientX+'px';dot.style.top=e.clientY+'px'});
document.querySelectorAll('a,button').forEach(el=>{el.addEventListener('mouseenter',()=>{dot.style.width=dot.style.height='34px'});el.addEventListener('mouseleave',()=>{dot.style.width=dot.style.height='18px'})});
sw.addEventListener('click',()=>{const on=sw.getAttribute('aria-pressed')==='true';sw.setAttribute('aria-pressed',String(!on));document.body.classList.toggle('nocursor',on)});
