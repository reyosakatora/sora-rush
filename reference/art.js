const ink='#191933',red='#dc3524',cream='#fff2cf',gold='#ffba35',{sin,cos,PI}=Math
function poly(fill,...p){c.fillStyle=fill;c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fill()}
function box(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function oval(x,y,w,h,f){c.fillStyle=f;c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fill()}
function at(x,y,s,fn,rot=0){c.save();c.translate(x,y);c.scale(s,s);c.rotate(rot);fn();c.restore()}
function label(str,x,y,size,f=cream,align='center'){c.font='italic 900 '+size+'px Arial,sans-serif';c.fillStyle=f;c.textAlign=align;c.fillText(str,x,y)}
function bar(x,y,w,h,f){poly(ink,x+4,y,x+w,y,x+w-4,y+h,x,y+h);poly(f,x+6,y+2,x+w-3,y+2,x+w-6,y+h-2,x+3,y+h-2)}
function tree(){
poly('#61364a',-8,0,-6,-43,-39,-73,-6,-55,6,-91,5,-53,36,-75,7,-37,10,0)
for(let [x,y,r] of [[0,-92,32],[-32,-71,29],[33,-73,26],[2,-64,25],[-15,-100,20]])at(x,y,r,()=>{
poly('#873753',-1,0,-.6,-.65,.7,-.7,1,.35,.4,.86,-.6,.7)
poly('#e6698f',-1,0,-.92,-.53,-.33,-1,.5,-.85,1,-.3,.73,.35,-.38,.47)
poly('#ffadc2',-1,0,-.92,-.53,-.33,-1,.5,-.85,.4,-.14,-.38,.47)
poly('#ffe0db',-.92,-.53,-.33,-1,.5,-.85,-.15,-.46)
})}
function gate(){
for(let d of [-1,1]){box(d*106-5,-116,10,116,red);box(d*106-5,-116,3,116,'#ff8751');box(d*106-7,-17,14,17,ink);box(d*106-10,-18,20,4,gold)}
box(-131,-93,262,6,red);poly(red,-144,-124,0,-114,144,-124,137,-111,0,-103,-137,-111);poly(ink,-150,-130,0,-120,150,-130,146,-122,0,-112,-146,-122)
box(-70,-106,140,27,gold);box(-68,-104,136,23,ink);label('✦  SORA RUSH  ✦',0,-87,15)}
function bird(t,color,lean=0,air=0){
at(0,-46-air,1,()=>{
for(let d of [-1,1]){
c.save();c.scale(d,1)
let k=sin(t*10)*6
poly(ink,5,-1,10,0,14+k,42,19+k,49,13+k,46,10+k,52,9+k,44)
at(9,-7,1,()=>{
poly(ink,0,-9,48,-17,114,6,138,24,104,23,53,16,0,12)
for(let j=0;j<11;j++){let x=j*11;poly(j<7?'#fff6db':ink,x,-9+Math.abs(x-44)*.29,x+14,-9+Math.abs(x-30)*.29,x+21,22+sin(j)*2,x+5,17)}
poly('#fffbec',0,-8,45,-16,114,5,74,10,0,5)
poly('#dbbdaf',0,4,56,6,17,15)
},.31*sin(t*9)-air*.003);c.restore()}
oval(0,-6,22,21,ink);poly(cream,-12,-3,12,-3,0,31)
oval(0,-20,24,11,gold);oval(0,-23,25,11,ink)
box(-16,-49,32,24,color);oval(0,-41,21,11,color)
poly(color,-6,-48,-30,-43,-47,-54+sin(t*16)*6,-42,-41,-25,-35,-4,-40)
label('✦',0,-35,13,gold)
oval(0,-62,18,17,ink);oval(-4,-68,10,7,'#384063');poly(gold,-22,-78,-9,-66,9,-66,22,-78,15,-61,-15,-61)
oval(0,-59,21,4,ink);box(-18,-56,36,4,color)
},lean)}
function gift(t){at(0,-17+sin(t*4)*3,1,()=>{box(-15,-14,30,28,'#ba2920');box(-17,-16,34,8,'#ff5131');box(-3,-16,6,30,gold);poly(gold,0,-15,-12,-23,-13,-16,12,-16,12,-23)})}
function shrine(){for(let j=0;j<5;j++)at(0,-j*32,1-j*.09,()=>{box(-33,-35,66,37,red);for(let x=-26;x<30;x+=14)box(x,-29,9,20,cream);poly(ink,-60,-30,-12,-55,12,-55,60,-30,47,-24,-47,-24);box(-44,-25,88,3,gold)});box(-2,-201,4,48,gold)}
