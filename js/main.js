const $=s=>document.querySelector(s),cv=$('#cv'),ctx=cv.getContext('2d');
const rnd=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const names={sand:'Pastel Sand Jar',silk:'Dissolving Silk',brush:'Organic Brushes'};
const hints={sand:'hold anywhere to pour · breathe slowly',silk:'move slowly · trails dissolve on their own',brush:'press and hold to grow · let it drift'};
const SL=matchMedia('(prefers-reduced-motion:reduce)').matches?.5:1;
let W,H,D,game,raf=0,last=0,sess=null;
const ptr={x:0,y:0,down:false,vx:0,vy:0,dist:0};
function size(){W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio||1,2);cv.width=W*D;cv.height=H*D;ctx.setTransform(D,0,0,D,0,0);ctx.lineCap='round';game&&game.resize&&game.resize()}
addEventListener('resize',size);
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.x=e.clientX;ptr.y=e.clientY;ptr.down=true;game&&game.down&&game.down()});
cv.addEventListener('pointermove',e=>{const dx=e.clientX-ptr.x,dy=e.clientY-ptr.y;ptr.x=e.clientX;ptr.y=e.clientY;ptr.vx=ptr.vx*.7+dx*.3;ptr.vy=ptr.vy*.7+dy*.3;if(ptr.down)ptr.dist+=Math.hypot(dx,dy)});
const pend=()=>{if(ptr.down){ptr.down=false;game&&game.up&&game.up()}};
cv.addEventListener('pointerup',pend);cv.addEventListener('pointercancel',pend);

/* palettes: soft, muted pastels only */
const PALS=[{n:'Mixed',c:['#8fae9b','#c9b8dc','#9a7fa6','#8fa9bf','#e3aaa8','#6f8f7a']},
{n:'Lavender',c:['#cbbbe0','#b9a5d3','#a794c4','#9684b5']},{n:'Sage',c:['#b4ccba','#9fbaa7','#8aa995','#779883']},
{n:'Blue',c:['#bccfdd','#a5bdd0','#90abc2','#7b99b3']},{n:'Rose',c:['#ebc4c2','#e1b0ae','#d69e9d','#c88f8f']},{n:'Sand',c:['#e8d8c3','#dcc8ad','#cfb897','#c2a984']}];
let pal=0;const curC=()=>PALS[pal].c,hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const spr={};function blob(c){if(spr[c])return spr[c];const s=64,k=document.createElement('canvas');k.width=k.height=s;const x=k.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,c+'ff');g.addColorStop(.7,c+'cc');g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,s,s);return spr[c]=k}
const stamp=(g,c,x,y,r,a)=>{g.globalAlpha=a;g.drawImage(blob(c),x-r,y-r,2*r,2*r)};
const mir=(g,x0,y0,x1,y1)=>{const cx=W/2,cy=H/2;for(const sx of[1,-1])for(const sy of[1,-1]){g.moveTo(cx+sx*(x0-cx),cy+sy*(y0-cy));g.lineTo(cx+sx*(x1-cx),cy+sy*(y1-cy))}};
/* fading stroke layers: one offscreen canvas per stroke; fading only begins 'f' seconds after the stroke is released */
class Layers{constructor(f,s){this.L=[];this.f=f;this.s=s}
add(){const ls=Math.min(D,1),c=document.createElement('canvas');c.width=W*ls;c.height=H*ls;const x=c.getContext('2d');x.setTransform(ls,0,0,ls,0,0);x.lineCap='round';const l={c,x,t:0,open:true};this.L.push(l);
const n=this.L.length-20;for(let i=0;i<n;i++){this.L[i].open=false;this.L[i].t=Math.max(this.L[i].t,this.f)}if(this.L.length>26)this.L.shift();return l}
draw(dt){this.L=this.L.filter(l=>l.open||l.t<this.f+this.s);for(const l of this.L){if(!l.open)l.t+=dt;ctx.globalAlpha=l.open?1:clamp(1-(l.t-this.f)/this.s,0,1);ctx.drawImage(l.c,0,0,W,H)}ctx.globalAlpha=1}}

/* ---------- Sand: falling grains + grid pile with angle of repose ---------- */
const sand={gw:84,gh:130,
init(){const n=this.gw*this.gh;this.g=new Uint8Array(n);this.cnt=0;this.ps=[];this.acc=0;this.full=false;this.dirty=true;this.ct=[];this.pi=0;this.ls=0;this.nl();
this.off=document.createElement('canvas');this.off.width=this.gw;this.off.height=this.gh;this.ox=this.off.getContext('2d');this.img=this.ox.createImageData(this.gw,this.gh);this.layout()},
layout(){const jh=Math.min(H*.6,W*1.1);this.cs=jh/this.gh;this.jw=this.gw*this.cs;this.jh=jh;this.jx=(W-this.jw)/2;this.jy=H*.5-jh/2+14},
resize(){this.layout()},nl(){const C=curC();this.ca=hex(C[this.pi%C.length]);this.cn=hex(C[(this.pi+1)%C.length]);this.pi++;this.ls=this.cnt;this.cm={};this.cur=this.col(0)},col(q){if(this.cm[q]!==undefined)return this.cm[q];const a=this.ca,b=this.cn;if(this.ct.length<250)this.ct.push(a.map((v,i)=>Math.round(v+(b[i]-v)*q/8)));return this.cm[q]=this.ct.length},pal(){this.nl()},
land(x,c){const{gw,gh,g}=this;let cx=clamp(Math.round(x),0,gw-1),cy=0;while(cy<gh-1&&!g[(cy+1)*gw+cx])cy++;
for(;;){const dn=cy+1;if(dn>=gh)break;const L=cx>0&&!g[dn*gw+cx-1]&&!g[cy*gw+cx-1],R=cx<gw-1&&!g[dn*gw+cx+1]&&!g[cy*gw+cx+1];
if(L&&R){cx+=Math.random()<.5?-1:1;cy=dn}else if(L){cx--;cy=dn}else if(R){cx++;cy=dn}else break}
if(g[cy*gw+cx])return;g[cy*gw+cx]=c;this.cnt++;this.dirty=true;
if(cy<10&&!this.full){this.full=true;toast('Your jar is full. It stays just as you made it.',[['Fresh jar',()=>this.init()],['I’m done',finish]])}},
frame(dt){const{gw,gh,g,cs,jx,jy}=this,k=dt*60;
if(ptr.down&&!this.full){const col=clamp((ptr.x-jx)/cs,gw*.2,gw*.8);this.acc+=1.2*k;
while(this.acc>=1){this.acc--;this.ps.push({x:col+rnd(-1,1),y:-38-rnd(0,8),v:rnd(0,.4)})}}
if(this.cnt-this.ls>1100)this.nl();let c=this.cur;if(pal==0){const b=(this.cnt-this.ls)/1100;if(b>.45)c=this.col(Math.min(8,Math.round((b-.45)/.55*8)))}
for(let i=this.ps.length-1;i>=0;i--){const p=this.ps[i];p.v=Math.min(p.v+.3*k,6);const n=Math.ceil(p.v*k);let hit=false;
const ix=clamp(Math.round(p.x),0,gw-1);
for(let s=0;s<n;s++){const ny=Math.floor(p.y)+1;if(ny>=gh||(ny>=0&&g[ny*gw+ix])){hit=true;break}p.y+=p.v*k/n}
if(hit){this.ps.splice(i,1);if(p.y>=-1)this.land(p.x,c)}}
if(this.dirty){const d=this.img.data;for(let i=0;i<g.length;i++){const v=g[i],o=i*4;if(v){const q=this.ct[v-1],n=((i*2654435761)>>>24&15)-8;d[o]=q[0]+n;d[o+1]=q[1]+n;d[o+2]=q[2]+n;d[o+3]=255}else d[o+3]=0}this.ox.putImageData(this.img,0,0);this.dirty=false}
const jw=this.jw,jh=this.jh;ctx.save();ctx.beginPath();ctx.roundRect(jx-6,jy-2,jw+12,jh+8,26);ctx.fillStyle='rgba(255,255,255,.3)';ctx.fill();ctx.clip();ctx.drawImage(this.off,jx,jy,jw,jh);ctx.restore();
ctx.strokeStyle='#3a4640';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(jx-6,jy-2,jw+12,jh+8,26);ctx.stroke();
ctx.beginPath();ctx.roundRect(jx+jw*.1,jy-24,jw*.8,22,6);ctx.stroke();
ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(jx+8,jy+30);ctx.lineTo(jx+8,jy+jh*.45);ctx.stroke();
for(const p of this.ps){ctx.fillStyle='rgb('+this.ct[c-1]+')';ctx.beginPath();ctx.arc(jx+p.x*cs,jy+p.y*cs,Math.max(1.6,cs*.5),0,6.3);ctx.fill()}}};

/* ---------- Silk: spring-lagged follower lays a ribbon core + curling friction-damped wisps, mirrored 4 ways ---------- */
const silk={
init(){this.ly=new Layers(15,5);this.ps=[];this.s=null;this.f=null;this.h=0},
down(){this.s=this.ly.add();this.f={x:ptr.x,y:ptr.y,vx:0,vy:0}},
up(){if(this.s){this.s.open=false;this.s=null}},
frame(dt){const k=dt*60,f=this.f,C=curC();
if(this.s&&f){const fr=Math.pow(.84,k),ox=f.x,oy=f.y,g0=this.s.x;f.vx=(f.vx+(ptr.x-f.x)*.04*k)*fr;f.vy=(f.vy+(ptr.y-f.y)*.04*k)*fr;f.x+=f.vx*k;f.y+=f.vy*k;
const sp=Math.hypot(f.vx,f.vy);this.h+=dt*.3;const c=C[Math.floor(this.h)%C.length];
g0.strokeStyle=c;g0.globalAlpha=.16;g0.lineWidth=Math.max(1.5,5-sp*.3);g0.beginPath();mir(g0,ox,oy,f.x,f.y);g0.stroke();
for(let i=0;i<12;i++){const a=rnd(0,6.28),m=(.5+sp*.12)*rnd(0,1),b=rnd(.2,1);
this.ps.push({x:f.x,y:f.y,vx:f.vx*b+Math.cos(a)*m,vy:f.vy*b+Math.sin(a)*m,w:rnd(-.04,.04),l:rnd(50,100),s:this.s,c,lw:Math.max(.6,1.4-sp*.05)})}}
const cx=W/2,cy=H/2,fr=Math.pow(.94,k);
for(let i=this.ps.length-1;i>=0;i--){const p=this.ps[i],x0=p.x,y0=p.y,co=Math.cos(p.w*k),si=Math.sin(p.w*k),nx=p.vx*co-p.vy*si;
p.vy=(p.vx*si+p.vy*co)*fr;p.vx=nx*fr;p.x+=p.vx*k;p.y+=p.vy*k;
const g=p.s.x;g.strokeStyle=p.c;g.globalAlpha=.26;g.lineWidth=p.lw;g.beginPath();mir(g,x0,y0,p.x,p.y);g.stroke();if((p.l-=k)<=0)this.ps.splice(i,1)}
this.ly.draw(dt);
ctx.setLineDash([1,9]);ctx.strokeStyle='rgba(154,127,166,.4)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(cx,H*.2);ctx.lineTo(cx,H*.85);ctx.moveTo(W*.03,cy);ctx.lineTo(W*.97,cy);ctx.stroke();ctx.setLineDash([])}};

/* ---------- Brushes: Bomomo-style painters. Holding drives an evolving generative painter that keeps laying watercolour onto the canvas ---------- */
const petal=(g,s)=>{g.beginPath();g.moveTo(0,0);g.bezierCurveTo(s*.4,-s*.5,s,-s*.3,s,0);g.bezierCurveTo(s*.9,s*.4,s*.3,s*.4,0,0);g.fill()};
const flower=(g,a,al)=>{g.save();g.translate(a.x,a.y);g.rotate(a.r);g.fillStyle=a.c;g.globalAlpha=al;for(let i=0;i<4;i++){g.rotate(1.5708);petal(g,a.sz)}g.restore()};
const brush={type:0,
init(){this.ly=new Layers(20,6);this.s=null;this.f=null;this.ag=[];this.h=0;this.t=0;this.hold=0;this.ld=0;this.fr=0;this.rc=0},
down(){this.s=this.ly.add();this.f={x:ptr.x,y:ptr.y,vx:0,vy:0};this.t=0;this.hold=0;this.ld=0;
this.sat=[0,1,2,3,4].map(i=>({a:rnd(0,6.28),d:rnd(10,38),w:rnd(.4,1)*(i%2?1:-1),s:rnd(14,28)}));this.spawn(true)},
up(){if(this.s){this.s.open=false;this.s=null}},
spawn(first){const f=this.f,t=this.type,C=curC(),c=C[Math.floor(rnd(0,C.length))],s=this.s;if(this.ag.length>60)return;
if(t==1){for(let i=0;i<(first?3:1);i++)this.ag.push({t:1,x:f.x,y:f.y,px:f.x,py:f.y,h:rnd(0,6.28),life:rnd(7,12),age:0,sd:rnd(0,9),d:0,s,c})}
else if(t==2){this.rc=first?0:(this.rc+1)%5;const i=C.indexOf(c);this.ag.push({t:2,x:f.x,y:f.y,r0:22+this.rc*16+rnd(0,8),n:3,life:9,age:0,a0:rnd(0,6.28),s,cs:[c,C[(i+1)%C.length],C[(i+2)%C.length]]})}
else if(t==3){const a=rnd(0,6.28);this.ag.push({t:3,x:f.x,y:f.y,vx:f.vx*12+Math.cos(a)*12,vy:f.vy*12+Math.sin(a)*12-4,r:rnd(0,6.28),w:rnd(-.5,.5),sz:rnd(22,38),life:rnd(4,6),age:0,s,c})}},
frame(dt){const k=dt*60,C=curC(),f=this.f,t=this.type;this.fr++;
if(this.s&&f){const fr=Math.pow(.88,k);f.vx=(f.vx+(ptr.x-f.x)*.03*k)*fr;f.vy=(f.vy+(ptr.y-f.y)*.03*k)*fr;f.x+=f.vx*k;f.y+=f.vy*k;
this.t+=dt;this.h+=dt*.2;this.hold+=dt;this.ld+=Math.hypot(f.vx,f.vy)*k;const g=this.s.x,ci=Math.floor(this.h);
if(t==0){if(this.fr%2==0){const gr=Math.min(1,this.t/5);this.sat.forEach((p,i)=>{p.a+=p.w*dt*SL*2;const d=p.d*(.6+gr*.8);stamp(g,C[(ci+i)%C.length],f.x+Math.cos(p.a)*d,f.y+Math.sin(p.a)*d,p.s*(.7+gr*.5),.085)});stamp(g,C[ci%C.length],f.x,f.y,34,.03)}}
else{const lim=[0,70,110,45][t],hl=[0,.7,1.2,.9][t];if(this.ld>lim){this.spawn(true);this.ld=0;this.hold=0}else if(this.hold>hl){this.spawn(false);this.hold=0}}}
const dp=dt*SL;
for(let i=this.ag.length-1;i>=0;i--){const a=this.ag[i],g=a.s.x;a.age+=dp;let dead=a.age>=a.life;
if(a.t==1){a.h+=(Math.sin(a.age*1.1+a.sd)*1.1+Math.sin(a.age*.37+a.sd*2)*.8)*dp;a.x+=Math.cos(a.h)*26*dp;a.y+=Math.sin(a.h)*26*dp;
if(Math.hypot(a.x-a.px,a.y-a.py)>4){g.globalAlpha=.55;g.strokeStyle=a.c;g.lineWidth=Math.max(.5,2.6*(1-a.age/a.life)+.4);g.beginPath();g.moveTo(a.px,a.py);g.lineTo(a.x,a.y);g.stroke();a.px=a.x;a.py=a.y;if(Math.random()<.04)stamp(g,a.c,a.x,a.y,5,.45)}
if(a.d<2&&a.age>1.5&&this.ag.length<60&&Math.random()<dp*.3)this.ag.push({t:1,x:a.x,y:a.y,px:a.x,py:a.y,h:a.h+rnd(-1.2,1.2),life:rnd(3,5),age:0,sd:rnd(0,9),d:a.d+1,s:a.s,c:a.c});
if(dead)stamp(g,a.c,a.x,a.y,7,.5)}
else if(a.t==2){if(this.fr%3==0)for(let j=0;j<a.n;j++){const r=a.r0+j*13+Math.sin(a.age*.9+j*.8)*7*Math.min(1,a.age/2),aa=a.a0+j*1.7+a.age*.1;g.strokeStyle=a.cs[j];g.lineWidth=4;g.globalAlpha=.07;g.beginPath();g.arc(a.x,a.y,r,aa,aa+4.4);g.stroke()}}
else{a.x+=a.vx*dp;a.y+=a.vy*dp;a.vx*=.995;a.vy*=.995;a.r+=a.w*dp;if(this.fr%2==0)flower(g,a,.035);if(dead)flower(g,a,.28)}
if(dead)this.ag.splice(i,1)}
this.ly.draw(dt)}};

const games={sand,silk,brush};
const LOGO='assets/logo.webp';document.querySelectorAll('.lg').forEach(i=>i.src=LOGO);
PALS.forEach((p,i)=>{const b=document.createElement('button');b.setAttribute('aria-label',p.n+' colours');b.style.background=i?p.c[1]:'conic-gradient(#b9a5d3,#a5bdd0,#8aa995,#e1b0ae,#b9a5d3)';if(!i)b.className='on';
b.onclick=()=>{pal=i;document.querySelectorAll('#sw button').forEach(o=>o.classList.toggle('on',o==b));game&&game.pal&&game.pal()};$('#sw').append(b)});
function toast(msg,acts){const t=$('#toast');t.innerHTML='';const s=document.createElement('span');s.textContent=msg;t.append(s);
acts.forEach(([l,f])=>{const b=document.createElement('button');b.textContent=l;b.onclick=()=>{t.hidden=true;f()};t.append(b)});t.hidden=false}
function start(n){$('#toast').hidden=true;ptr.down=false;game=games[n];game.init();$('#hint').textContent=hints[n];$('#bd').hidden=n!='brush';
document.querySelectorAll('#dock [data-g]').forEach(b=>b.classList.toggle('on',b.dataset.g==n))}
function loop(now){raf=requestAnimationFrame(loop);const dt=Math.min((now-last)/1000,.05);last=now;ctx.clearRect(0,0,W,H);game.frame(dt);
if(sess&&!sess.p&&now-sess.t0>=sess.d){sess.p=true;toast('Your suggested time is up. Stay as long as you like.',[['Keep going',()=>{}],['I’m done',finish]])}}
function begin(n,d){$('#home').hidden=true;$('#done').hidden=true;$('#game').hidden=false;size();sess={t0:performance.now(),d:d*6e4,p:false};start(n);
if(!raf){last=performance.now();raf=requestAnimationFrame(loop)}}
function finish(){cancelAnimationFrame(raf);raf=0;$('#game').hidden=true;$('#toast').hidden=true;ptr.down=false;sess=null;$('#done').hidden=false}
const sc=$('#sc'),rec=s=>s<=4?['brush',2]:s<=7?['silk',3.5]:['sand',5];
function upd(){const[g,d]=rec(+sc.value);$('#pill').textContent=d+'-minute reset · starting with '+names[g]}
sc.oninput=upd;upd();
$('#begin').onclick=()=>{const[g,d]=rec(+sc.value);begin(g,d)};
document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>begin(b.dataset.pick,rec(+sc.value)[1]));
document.querySelectorAll('#dock [data-g]').forEach(b=>b.onclick=()=>start(b.dataset.g));
document.querySelectorAll('#bd button').forEach(b=>b.onclick=()=>{brush.type=+b.dataset.b;document.querySelectorAll('#bd button').forEach(o=>o.classList.toggle('on',o==b))});
function toHome(){cancelAnimationFrame(raf);raf=0;$('#game').hidden=true;$('#toast').hidden=true;ptr.down=false;sess=null;$('#home').hidden=false}
$('#x').onclick=toHome;
$('#back').onclick=()=>{$('#done').hidden=true;$('#home').hidden=false};
$('#another').onclick=()=>{$('#done').hidden=true;$('#home').hidden=false;$('.cards').scrollIntoView({behavior:'smooth'})};
