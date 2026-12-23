const canvas=document.querySelector('canvas'),c=canvas.getContext('2d'),$=id=>document.getElementById(id),keys={},L=1600,colors=[red,'#16a799','#e8852d','#813bb7','#4c78ca','#cc426e'],names=['REY','NAGI','YUZU','KIRI','AO','UME']
let W,H=720,T=0,last=0,mode='ready',pos,x,v,time,boost,drift,item,jump,bots,ac,mute=false,lean=0
function resize(){W=720*innerWidth/innerHeight;canvas.width=Math.min(innerWidth*devicePixelRatio,1920);canvas.height=canvas.width*H/W;c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)}
onresize=resize;resize()
function reset(){pos=x=v=time=boost=drift=jump=0;item=false;bots=names.slice(1).map((n,i)=>({n,i:i+1,p:10+i*5,x:(i-3)*2.2}))}reset()
function beep(f){if(!ac||mute)return;let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=.06;g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.32);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.33)}
function state(m){mode=m;$('go').hidden=m==='run';$('pause').textContent=m==='run'?'Ⅱ':'▶';$('go').textContent=m==='end'?'BALAP LAGI':m==='pause'?'LANJUT':'MULAI BALAP'}
function play(){if(mode==='run')return;if(mode==='end')reset();if(!ac&&window.AudioContext)ac=new AudioContext();ac?.resume();state('run');beep(540)}
function toggle(){if(mode==='run')state('pause');else play()}
$('go').onclick=play;$('pause').onclick=toggle;$('sound').onclick=()=>{$('sound').textContent=(mute=!mute)?'×':'♫';beep(600)}
function key(k,b){keys[k]=b;if(b&&k==='KeyF'&&item&&mode==='run'){boost=2;item=false;beep(860)}}
onkeydown=e=>{if(e.repeat)return;if(e.code==='Space')e.preventDefault();if(e.code==='Enter'||e.code==='KeyP'){e.preventDefault();toggle()}else key(e.code,true)}
onkeyup=e=>key(e.code,false)
onblur=()=>{for(let k in keys)keys[k]=false;if(mode==='run')toggle()}
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);key(b.dataset.key,true)};b.onlostpointercapture=()=>key(b.dataset.key,false)})
const curve=p=>.78*sin(p*PI/200)-.48*sin(p*PI/100),gifts=[180,710,1040,1440],pads=[380,930,1170,1510]
function step(dt){
time+=dt;let turn=+(keys.ArrowRight||keys.KeyD||false)-(keys.ArrowLeft||keys.KeyA||false),slide=keys.Space&&turn
lean+=(turn*.28-lean)*dt*9
if(slide)drift=Math.min(1,drift+dt);else{if(drift>.45){boost=1.1;beep(730)}drift=0}
boost=Math.max(0,boost-dt);jump=Math.max(0,jump-dt)
let target=boost?264:keys.ArrowDown||keys.KeyS?96:slide?174:213
v+=(target-v)*dt*1.35
x+=(turn*(slide?12:9)-curve(pos)*v*.016)*dt
if(Math.abs(x)>5.45){x=Math.sign(x)*5.45;v*=Math.exp(-dt*1.5)}
let a=pos%L;pos+=v*dt/3.6;let b=a+v*dt/3.6
for(let z of gifts)if(a<z&&b>=z&&Math.abs(x)<5){item=true;beep(1000)}
for(let z of pads)if(a<z&&b>=z&&Math.abs(x)<2.4){boost=1.4;beep(640)}
if(a<410&&b>=410)jump=1.7
for(let r of bots){r.p+=dt*(50+r.i*1.2+3*sin(time+r.i));r.x=4.4*sin(.53*time+r.i*2.2)}
if(pos>=L*3){state('end');beep(1200)}
}
const rank=()=>1+bots.filter(r=>r.p>pos).length
function draw(){
let sky=c.createLinearGradient(0,0,0,510);sky.addColorStop(0,'#429abc');sky.addColorStop(.52,'#ffdeb0');sky.addColorStop(1,'#fff4de');box(0,0,W,H,sky)
let mid=W/2,F=Math.min(790,W*.83),h=H*.35, bend=curve(pos),sun=mid+W*.19-bend*44
oval(sun,135,88,88,'#fb5134')
for(let i=0;i<23;i++){let a=(i*173+W*2-100*bend)% (W+220)-110;poly('#fff4dcb0',a,70+i*9,a+155,60+i*9,a+38,74+i*9)}
for(let i=-6;i<7;i++){let a=mid+i*190-240-bend*75,y=150+sin(i*78)*55;poly('#426382',a-190,345,a,y,a+200,345);poly('#7698aa',a-190,345,a,y,a-40,345);poly('#fff5db',a-65,y+(345-y)*.34,a,y,a+76,y+(345-y)*.38,a+17,y+32,a+24,y+67,a-13,y+34)}
for(let i=0;i<40;i++)oval((i*211)%W,340+sin(i*5)*30,110,53,'#fff0d4')
let road=[],off=0,slope=0
for(let i=0;i<=180;i++){
let d=(i-3)*2-pos%2,z=Math.round(pos+d+L)%L,s=F/(d+12),u=d/12
if(d>0){slope+=curve(pos+d)*.012;off+=slope}
road.push({X:mid+(off-x)*s,Y:h+282*12/(d+12)+32*sin(pos*.015+u*.17)*Math.min(1,i/30),s,z,d})}
let tunnel=pos%L>=1200&&pos%L<1400
if(tunnel){box(0,0,W,H,ink);oval(mid,h,120,100,'#ffe7ba');for(let i=0;i<12;i++){let r=128+((i*80+pos*4)%960);c.strokeStyle='#ac3243';c.lineWidth=8;c.beginPath();c.arc(mid,h,r,0,7);c.stroke()}}
for(let i=179;i>=0;i--){
let {X,Y,s,z,d}=road[i],q=road[i+1],water=z>=520&&z<930,inside=z>=1200&&z<1400
function strip(l,r,f){poly(f,X+l*s,Y+1,X+r*s,Y+1,q.X+r*q.s,q.Y,q.X+l*q.s,q.Y)}
strip(-6,6,inside?'#56526b':water?(i%2?'#42b5c1':'#45b9c4'):z%4?'#ecad77':'#e9a971')
if(z%8<4)for(let k of [-2,2])strip(k,k+.08,'#fff2ce88')
if(z<2)for(let k=-6;k<6;k+=.5){let m=(Y+q.Y)/2,A=(X+q.X)/2,B=(s+q.s)/2;for(let j=0;j<2;j++){let l=k;poly((k*2+j)%2?ink:cream,A+l*B,m,A+(l+.5)*B,m,(j?q.X:X)+(l+.5)*(j?q.s:s),j?q.Y:Y,(j?q.X:X)+l*(j?q.s:s),j?q.Y:Y)}}
if(pads.some(p=>z>=p-10&&z<=p)){strip(-2.4,2.4,red);if(z%4===0)poly(gold,X-2*s,Y,X,q.Y,X+2*s,Y,X,Y-.3*(Y-q.Y))}
for(let a of [-1,1]){
strip(a*5.7,a*6,z%8<4?cream:red)
let e=X+a*6*s,b=q.X+a*6*q.s
if(!inside&&z%32===0&&i>2)at(X+a*9*s,Y,s*.044,z%224===0?shrine:tree)
for(let k of [.36,1])poly(red,e,Y-k*s,b,q.Y-k*q.s,b,q.Y-(k+.12)*q.s,e,Y-(k+.12)*s)
if(z%6===0){box(e-.1*s,Y-1.3*s,.2*s,1.3*s,ink);oval(e,Y-1.36*s,.17*s,.25*s,'#ff6237');box(e-.18*s,Y-1.39*s,.36*s,.1*s,gold)}
if(water&&z%16===0)oval(X+s*4.7*a,Y,.4*s,.11*s,'#468a69')}
if(z===12&&d>0)at(X,Y,s*.056,gate)
if(z===410||z===1200)for(let j=0;j<6;j++){c.strokeStyle=z===1200?j%2?red:ink:['#ff5151','#ffa537','#ffe569','#67cd87','#56cadd','#865ccb'][j];c.lineWidth=.27*s;c.beginPath();c.arc(X,Y,(7.4-j*.25)*s,PI,2*PI);c.stroke()}
if(gifts.includes(z))for(let k=-4;k<=4;k+=2)at(X+k*s,Y,.033*s,()=>gift(T))
for(let r of bots){let dist=(r.p-pos+L*4)%L;if(dist>=d&&dist<d+2)at(X+r.x*s,Y,.019*s,()=>bird(T+r.i,colors[r.i]))}
}
for(let i=0;i<37;i++)at((i*137+T*48)%W,(i*71+T*(32+v*.52))%720,1,()=>oval(0,0,5,2,'#ffc3d3'),T+i)
let scale=Math.min(1.25,W/380),air=100*sin(PI*jump/1.7)
oval(mid,533,84*scale,15,'#32152644')
if(boost)for(let i=-5;i<=5;i++)poly('#ffe787aa',mid+i*10,510,mid+i*18,650+sin(i+T*32)*45,mid+i*10+6,510)
at(mid,530,scale,()=>bird(T,red,lean,air))
hud()
}
function hud(){
let compact=W<770,sc=compact?.72:1
at(14,15,sc,()=>{
bar(0,0,93,68,red);label(rank(),37,52,48);label('/6',68,49,18);bar(89,0,130,33,cream);label('LAP   '+Math.min(3,1+Math.floor(pos/L))+' / 3',154,24,19,ink);bar(89,33,130,35,ink);label(Math.floor(time/60)+':'+(time%60).toFixed(2).padStart(5,'0'),154,58,21)
if(!compact)[...bots,{n:'REY',p:pos}].sort((a,b)=>b.p-a.p).forEach((r,i)=>{bar(0,84+i*25,114,25,r.n==='REY'?red:ink);label((i+1)+'   '+r.n,14,102+i*25,15,cream,'left')})})
if(!compact)at(W-94,138,1,()=>{function point(d){let a=d/L*PI*2,r=47+10*cos(3*a);return [r*sin(a),r*cos(a)*.86]}c.beginPath();for(let i=0;i<=160;i++)c.lineTo(...point(i*10));for(let [f,w] of [[ink,9],[cream,5]]){c.strokeStyle=f;c.lineWidth=w;c.stroke()}for(let r of bots)oval(...point(r.p),4,4,ink);oval(...point(pos),7,7,red)})
at(16,matchMedia("(pointer:coarse)").matches?475:565,sc,()=>{bar(0,0,164,50,red);label(Math.round(v),82,39,39,cream,'right');label('KM/H',120,36,16,gold);bar(0,49,192,32,cream);label('DRIFT',39,71,14,ink);box(70,59,106,11,ink);box(70,59,106*drift,11,gold)})
at(W-16-154*sc,matchMedia("(pointer:coarse)").matches?475:568,sc,()=>{bar(0,0,154,48,ink);label(item?'F   ✦ TURBO':'ITEM   —',77,31,18,item?gold:cream);box(4,51,146,8,ink);box(4,51,146*Math.min(1,boost/2),8,'#56e8dc')})
if(mode!=='run'){
at(W/2,113,Math.min(1,W/480),()=>{bar(-210,-44,420,85,ink);label(mode==='ready'?'SORA RUSH':mode==='pause'?'JEDA':'FINIS  #'+rank(),0,15,55);bar(-140,33,280,34,red);label(mode==='end'?time.toFixed(2)+' DETIK':'KAZE  •  GRAND PRIX',0,57,19)})
if(!compact&&!matchMedia('(pointer:coarse)').matches)label('A / D   BELOK      •      SPASI   DRIFT      •      F   ITEM      •      P   JEDA',W/2,690,16,ink)}
}
function frame(ms){let dt=Math.min(.05,(ms-last)/1000);last=ms;if(mode!=='pause'){T+=dt;if(mode==='run')step(dt);draw()}requestAnimationFrame(frame)}requestAnimationFrame(frame)
