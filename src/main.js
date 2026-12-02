import * as THREE from 'three';
import './style.css';

const $=(s)=>document.querySelector(s);
const missions=[
 ['M01','OUTBREAK','Quarantine Zone','A'],['M02','BLACKOUT','Sealed Metro','B'],['M03','THE BUNKER','Military Vault','C'],
 ['M04','COLD FRONT','Arctic Relay','D'],['M05','DEAD HARBOR','Port Nine','E'],['M06','BURNING CITY','Cinder District','F'],
 ['M07','THE WARD','Isolation Hospital','G'],['M08','RED SIGNAL','Radio Tower','H'],['M09','THE LAB','Cure Research','I'],['M10','THE LAST MISSION','Final Extraction','J']
];

$('#game').innerHTML=`
<div id="world"></div><div class="veil"></div>
<div class="ui">
 <div class="topline"><div><div class="brand">NIGHTFALL <b>COMMAND</b></div><div class="mission"><span class="num" id="missionNum">M01</span><span id="missionName">OUTBREAK</span></div></div><div class="top-right"><button class="icon-btn" id="cameraBtn">CAM <b>F1</b></button><button class="icon-btn" id="pauseBtn">Ⅱ</button></div></div>
 <div class="objective"><span class="objective-label">CURRENT OBJECTIVE</span><b id="objectiveText">Eliminate hostiles</b></div>
 <div class="status"><div class="status-title">VITALS</div><div class="health-row"><span class="health-number" id="healthNum">100</span><span class="health-caption">HEALTH</span></div><div class="bar health"><i id="healthFill"></i></div><div class="stamina"><div></div><div class="bar"><i id="staminaFill"></i></div></div></div>
 <div class="ammo"><span id="weaponName">VX-9 CARBINE</span><div><b id="ammoNum">30</b><i>/ <span id="reserveNum">180</span></i></div><span id="grenadeNum">FRAG × 3</span></div>
 <div class="crosshair"><i></i><i></i><i></i><i></i><b></b></div>
 <div class="bossbar" id="bossbar"><span id="bossName">THREAT</span><div class="bar"><i id="bossFill"></i></div></div>
 <div class="mobile"><div class="joy" id="joy"><i></i></div><button id="shootBtn">FIRE</button><button id="reloadBtn">R</button><button id="grenadeBtn">G</button></div>
</div>
<div class="overlay visible" id="overlay"><div class="menu"><p id="menuKicker">OPERATION 01</p><h1 id="menuTitle">THE LAST<br><em>MISSION</em></h1><p id="menuText">Enter the quarantine zone. Survive the infected and recover the cure.</p><button id="startBtn" class="primary">DEPLOY <span>→</span></button><button id="campaignBtn" class="secondary">VIEW CAMPAIGN</button></div></div>
<div class="campaign" id="campaign"></div>`;

const scene=new THREE.Scene();scene.background=new THREE.Color(0x101713);scene.fog=new THREE.FogExp2(0x101713,.018);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,200);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;$('#world').appendChild(renderer.domElement);
const clock=new THREE.Clock();const player=new THREE.Vector3(0,0,8);const keys=new Set();let level=0,playing=false,paused=false,dead=false,firstPerson=false;
let health=100,stamina=100,ammo=30,reserve=180,grenades=3,yaw=Math.PI,pitch=.08,fireHeld=false,shootAt=0,shake=0;
let moveInput=new THREE.Vector2(),joyPointer=null,lookPointer=null,lookLast=null;const enemies=[],bullets=[],effects=[],thrown=[];
let missionGoal='kill',missionItem=null,missionZone=null,menuMode='start';

scene.add(new THREE.HemisphereLight(0xb9d1c2,0x182016,1.8));const sun=new THREE.DirectionalLight(0xffd5a1,2.2);sun.position.set(-12,28,12);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);

function box(w,h,d,c,x=0,y=h/2,z=0){const m=new THREE.MeshStandardMaterial({color:c,roughness:.82,metalness:.12});const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;scene.add(o);return o}
function clearWorld(){for(const o of [...scene.children])if(o!==camera&&o.type!=='HemisphereLight'&&o.type!=='DirectionalLight')scene.remove(o);bullets.length=0;effects.length=0;thrown.length=0;enemies.length=0;missionGoal='kill';missionItem=null;missionZone=null;$('#bossbar').classList.remove('visible')}
function buildWorld(){clearWorld();const colors=[0x343b35,0x26343a,0x34382f,0x30414b,0x3b3530,0x46352c,0x34363e,0x42362d,0x28383d,0x30352f];const c=colors[level];
 box(28,.3,72,c,0,-.15,0);box(28,1,1,0x181d1a,0,.5,-36);box(28,1,1,0x181d1a,0,.5,36);box(1,1,72,0x181d1a,-14,.5,0);box(1,1,72,0x181d1a,14,.5,0);
 for(let i=-30;i<34;i+=5){box(.12,2.8,.12,0x202620,-11,1.4,i);box(.12,2.8,.12,0x202620,11,1.4,i)}
 for(let i=0;i<12;i++){const side=i%2?-1:1;const z=-24+((i*7)%48);const b=box(2.4,2+Math.random()*3,3,0x252d29,side*(8+Math.random()*3),1,z);b.rotation.y=(i%3)*.18}
 for(let i=0;i<28;i++){const g=new THREE.Mesh(new THREE.BoxGeometry(.08,.55+.2*Math.random(),.08),new THREE.MeshStandardMaterial({color:0x5d6b48}));g.position.set((Math.random()-.5)*24,.25,-30+Math.random()*60);scene.add(g)}
 const moon=new THREE.Mesh(new THREE.SphereGeometry(1.2,20,12),new THREE.MeshBasicMaterial({color:0xced7b7}));moon.position.set(-28,24,-45);scene.add(moon);
 player.set(0,0,12);makePlayer();spawnEnemies();
}
function makePlayer(){const g=new THREE.Group();const mat=new THREE.MeshStandardMaterial({color:0x2f3934,roughness:.7});const body=new THREE.Mesh(new THREE.BoxGeometry(.65,1.15,.38),mat);body.position.y=1.15;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.27,12,8),new THREE.MeshStandardMaterial({color:0x9b8068}));head.position.y=2.05;g.add(head);g.position.copy(player);scene.add(g);window.soldier=g}
function makeZombie(boss=false){const g=new THREE.Group();const skin=new THREE.MeshStandardMaterial({color:boss?0x6a3028:0x68705a,roughness:.9});const body=new THREE.Mesh(new THREE.BoxGeometry(boss?2: .65,boss?2.7:1.15,boss?.8:.38),skin);body.position.y=boss?1.7:1.15;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(boss?.62:.27,10,8),skin);head.position.y=boss?3.45:2.05;g.add(head);g.traverse(o=>{if(o.isMesh){o.castShadow=true}});scene.add(g);return g}
function spawnEnemies(){const count=5+level*2;for(let i=0;i<count;i++){const g=makeZombie(false);g.position.set((Math.random()*20)-10,0,-22-Math.random()*10);enemies.push({group:g,hp:40+level*5,maxHp:40+level*5,speed:1.25+.12*level,attack:0,dead:false,phase:Math.random()*6})}
 if(level===9||level===4||level===7){const g=makeZombie(true);g.position.set(0,0,-28);enemies.push({group:g,hp:500+level*60,maxHp:500+level*60,speed:1.05,attack:0,dead:false,phase:0,boss:true});$('#bossbar').classList.add('visible');$('#bossName').textContent=level===9?'THE ABOMINATION':'WASTELAND BRUTE'}
 if(level===8){missionGoal='kill-cure'}
 }

function fire(){if(!playing||ammo<=0)return;ammo--;$('#ammoNum').textContent=ammo;shootAt=Date.now()+170;shake=.08;
 const dir=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw)).normalize();const origin=player.clone().add(new THREE.Vector3(0,1.45,0));let target=null,best=Infinity;
 for(const e of enemies){if(e.dead)continue;const p=e.group.position.clone();p.y+=1.2;const d=p-origin;if(d.length()<best&&d.normalize().dot(dir)>Math.cos(.12)){best=d.length();target=e}}
 const end=target?target.group.position.clone().add(new THREE.Vector3(0,1.2,0)):origin.clone().addScaledVector(dir,50);const geo=new THREE.BufferGeometry().setFromPoints([origin,end]);const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xe6be78,transparent:true,opacity:.8}));scene.add(line);bullets.push({line,life:.07});
 if(target){target.hp-=28+(level<3?8:0);spawnEffect(target.group.position.clone().add(new THREE.Vector3(0,1.5,0)),0xd35d43);if(target.hp<=0){target.dead=true;scene.remove(target.group);checkWin()}} }
function spawnEffect(p,c){const m=new THREE.Mesh(new THREE.SphereGeometry(.12,6,4),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.9}));m.position.copy(p);scene.add(m);effects.push({m,life:.25})}
function throwGrenade(){if(!playing||grenades<=0)return;grenades--;$('#grenadeNum').textContent=`FRAG × ${grenades}`;const dir=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));const m=new THREE.Mesh(new THREE.SphereGeometry(.12),new THREE.MeshStandardMaterial({color:0x222722}));m.position.copy(player).add(new THREE.Vector3(0,1.2,0));scene.add(m);thrown.push({m,vel:dir.multiplyScalar(9).add(new THREE.Vector3(0,6,0)),life:1.1})}
function explode(g){spawnEffect(g.m.position,0xff9d45);for(const e of enemies){if(!e.dead&&e.group.position.distanceTo(g.m.position)<6){e.hp-=110;if(e.hp<=0){e.dead=true;scene.remove(e.group)}}}scene.remove(g.m);checkWin()}
function playerHit(d){health=Math.max(0,health-d);$('#healthNum').textContent=health;$('#healthFill').style.width=health+'%';shake=.25;if(health<=0){dead=true;playing=false;showMenu('SIGNAL LOST','YOU ARE <em>DEAD</em>','The operation failed. Re-enter the zone and try again.','REDEPLOY')}}
function checkWin(){if(enemies.some(e=>!e.dead))return;
 if(level===8&&missionGoal==='kill-cure'){missionGoal='retrieve-cure';missionItem=new THREE.Mesh(new THREE.BoxGeometry(.7,.7,.7),new THREE.MeshStandardMaterial({color:0x74d1bd,emissive:0x1a5c50,metalness:.3,roughness:.35}));missionItem.position.set(0,1,-30);scene.add(missionItem);$('#objectiveText').textContent='Retrieve the cure';spawnEffect(missionItem.position,0x74d1bd);return}
 if(level===9&&missionGoal==='kill'){missionGoal='extract';missionZone=new THREE.Mesh(new THREE.RingGeometry(1.8,2.1,32),new THREE.MeshBasicMaterial({color:0xd29a54,transparent:true,opacity:.8,side:THREE.DoubleSide}));missionZone.rotation.x=-Math.PI/2;missionZone.position.set(0,.05,30);scene.add(missionZone);$('#objectiveText').textContent='Reach extraction';return}
 finishMission()}
function finishMission(){playing=false;$('#objectiveText').textContent='Extraction ready';setTimeout(()=>{const finalLevel=level===9;if(!finalLevel)level++;showMenu(finalLevel?'OPERATION COMPLETE':'SECTOR SECURED',finalLevel?'CURE <em>RECOVERED</em>':'ZONE <em>CLEAR</em>',finalLevel?'The cure is secure. Humanity has one last chance.':`Campaign objective complete. ${missions[level][0]} — ${missions[level][1]} unlocked.`,finalLevel?'RETURN TO COMMAND':'CONTINUE')},450)}

function showMenu(kicker,title,text,button){$('#menuKicker').textContent=kicker;$('#menuTitle').innerHTML=title;$('#menuText').textContent=text;$('#startBtn').innerHTML=`${button} <span>→</span>`;$('#overlay').classList.add('visible')}
function startMission(){dead=false;health=100;ammo=30;reserve=180;grenades=3;level=Math.min(level,9);buildWorld();$('#missionNum').textContent=missions[level][0];$('#missionName').textContent=missions[level][1];$('#objectiveText').textContent=level===9?'Destroy the final threat':'Eliminate hostiles';$('#healthNum').textContent=100;$('#healthFill').style.width='100%';$('#ammoNum').textContent=ammo;$('#reserveNum').textContent=reserve;$('#grenadeNum').textContent='FRAG × '+grenades;$('#overlay').classList.remove('visible');playing=true;paused=false}
function setPaused(v){paused=v;$('#overlay').classList.toggle('visible',v);if(v){showMenu('MISSION PAUSED','TACTICAL <em>PAUSE</em>','The operation is suspended. Resume when ready.','RESUME')}}

$('#startBtn').onclick=()=>{if(paused||dead){paused=false;dead=false;startMission()}else if(!$('#overlay').classList.contains('visible')){ }else{level=dead?level:level;startMission()}};
$('#pauseBtn').onclick=()=>paused?setPaused(false):setPaused(true);$('#campaignBtn').onclick=()=>{const c=$('#campaign');c.classList.toggle('visible');c.innerHTML=missions.map((m,i)=>`<button ${i>level?'disabled':''} data-level="${i}"><b>${m[0]}</b><span>${m[1]}</span><i>${i>level?'LOCKED':'AVAILABLE'}</i></button>`).join('');c.querySelectorAll('button').forEach(b=>b.onclick=()=>{if(+b.dataset.level<=level){level=+b.dataset.level;c.classList.remove('visible');startMission()}})};
$('#cameraBtn').onclick=()=>firstPerson=!firstPerson;

const joy=$('#joy');joy.onpointerdown=e=>{joyPointer=e.pointerId;joy.setPointerCapture(e.pointerId)};joy.onpointermove=e=>{if(e.pointerId!==joyPointer)return;const r=joy.getBoundingClientRect();moveInput.set(THREE.MathUtils.clamp((e.clientX-r.left-r.width/2)/(r.width*.36),-1,1),THREE.MathUtils.clamp((e.clientY-r.top-r.height/2)/(r.height*.36),-1,1))};joy.onpointerup=()=>{joyPointer=null;moveInput.set(0,0)};
renderer.domElement.onpointerdown=e=>{if(e.pointerType==='mouse'){if(playing&&!document.pointerLockElement)renderer.domElement.requestPointerLock();fireHeld=true}else if(playing){lookPointer=e.pointerId;lookLast={x:e.clientX,y:e.clientY}}};renderer.domElement.onpointermove=e=>{if(document.pointerLockElement===renderer.domElement&&playing){yaw-=e.movementX*.0022;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0018,-1.05,.75)}else if(e.pointerId===lookPointer&&lookLast){yaw-=(e.clientX-lookLast.x)*.006;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-lookLast.y)*.005,-1.05,.75);lookLast={x:e.clientX,y:e.clientY}}};window.onpointerup=()=>fireHeld=false;
window.onkeydown=e=>{keys.add(e.code);if(e.code==='KeyR'&&ammo<30&&reserve>0){const n=Math.min(30-ammo,reserve);ammo+=n;reserve-=n;$('#ammoNum').textContent=ammo;$('#reserveNum').textContent=reserve}if(e.code==='KeyG')throwGrenade();if(e.code==='KeyV')firstPerson=!firstPerson};window.onkeyup=e=>keys.delete(e.code);
$('#shootBtn').onpointerdown=()=>fireHeld=true;$('#shootBtn').onpointerup=()=>fireHeld=false;$('#reloadBtn').onclick=()=>{const n=Math.min(30-ammo,reserve);ammo+=n;reserve-=n;$('#ammoNum').textContent=ammo;$('#reserveNum').textContent=reserve};$('#grenadeBtn').onclick=throwGrenade;

function update(dt,time){if(playing){const f=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0)-moveInput.y;const s=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+moveInput.x;const dir=new THREE.Vector2(s,f);if(dir.length()>1)dir.normalize();const sprint=keys.has('ShiftLeft')&&stamina>0&&dir.length()>0;const speed=sprint?7.2:4.3;if(sprint)stamina=Math.max(0,stamina-dt*18);else stamina=Math.min(100,stamina+dt*12);$('#staminaFill').style.width=stamina+'%';player.addScaledVector(new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw)),dir.x*speed*dt).addScaledVector(new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw)),dir.y*speed*dt);player.x=THREE.MathUtils.clamp(player.x,-12,12);player.z=THREE.MathUtils.clamp(player.z,-34,34);window.soldier.position.copy(player);window.soldier.rotation.y=yaw;if(fireHeld&&Date.now()>shootAt)fire();
 if(missionGoal==='retrieve-cure'&&missionItem&&player.distanceTo(missionItem.position)<2.2){scene.remove(missionItem);missionItem=null;missionGoal='extract';missionZone=new THREE.Mesh(new THREE.RingGeometry(1.8,2.1,32),new THREE.MeshBasicMaterial({color:0x74d1bd,transparent:true,opacity:.8,side:THREE.DoubleSide}));missionZone.rotation.x=-Math.PI/2;missionZone.position.set(0,.05,30);scene.add(missionZone);$('#objectiveText').textContent='Reach extraction'}
 if(missionGoal==='extract'&&missionZone&&player.distanceTo(missionZone.position)<2.5)finishMission();
 if(missionItem){missionItem.rotation.y+=dt*1.5;missionItem.position.y=1+.18*Math.sin(time*3)}
 if(missionZone)missionZone.material.opacity=.55+.35*Math.sin(time*4);
 for(const e of enemies){if(e.dead)continue;const g=e.group,d=player.clone().sub(g.position);d.y=0;const dist=d.length();if(dist>1.45){d.normalize();g.position.addScaledVector(d,e.speed*dt);g.rotation.y=Math.atan2(d.x,d.z)}else if(Date.now()>e.attack){e.attack=Date.now()+1000;playerHit(e.boss?18:7)}if(e.boss){g.scale.setScalar(1.55+Math.sin(time*5)*.03);$('#bossFill').style.width=`${e.hp/e.maxHp*100}%`}}
 for(let i=thrown.length-1;i>=0;i--){const g=thrown[i];g.life-=dt;g.vel.y-=9.8*dt;g.m.position.addScaledVector(g.vel,dt);if(g.m.position.y<.15){g.m.position.y=.15;g.vel.y=-g.vel.y*.35}if(g.life<=0){explode(g);thrown.splice(i,1)}}
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;e.m.scale.multiplyScalar(1+dt*10);if(e.life<=0){scene.remove(e.m);effects.splice(i,1)}} }
 if(!firstPerson){const f=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));const des=player.clone().addScaledVector(f,-5.8).add(new THREE.Vector3(0,3.1,0));camera.position.lerp(des,1-Math.exp(-8*dt));camera.lookAt(player.clone().add(new THREE.Vector3(0,1.5,0)).addScaledVector(f,2));}else{camera.position.copy(player).add(new THREE.Vector3(0,1.65,0));camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0)}shake=Math.max(0,shake-dt*.3)}

window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))});
function animate(){requestAnimationFrame(animate);update(Math.min(clock.getDelta(),.05),clock.elapsedTime);for(let i=bullets.length-1;i>=0;i--){bullets[i].life-=.05;if(bullets[i].life<=0){scene.remove(bullets[i].line);bullets.splice(i,1)}}renderer.render(scene,camera)}
// Initial cinematic sector
buildWorld();animate();