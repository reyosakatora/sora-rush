import json, struct, math, pathlib
from math import sin,cos,pi
out=pathlib.Path('models');out.mkdir(exist_ok=True)
colors=['1b2039','d93426','ffbc42','fff5df','62374a','f582a6','ffb8cc','f0aa72','24aab4','704aa7']
def init():
 global g,data,cache
 g=dict(asset={'version':'2.0'},scene=0,scenes=[dict(nodes=[])],nodes=[],materials=[],meshes=[],bufferViews=[],accessors=[])
 data=bytearray();cache={}
 for h in colors:g['materials'].append(dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[(int(h[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1],metallicFactor=0,roughnessFactor=.84)))
def mesh(roundness,m):
 key=(roundness,m)
 if key in cache:return cache[key]
 v=[]
 def face(a,b,c,d):v.extend([a,b,c,a,c,d])
 if roundness:
  def pt(i,j):
   a=i*pi/5;b=j*pi/6-pi/2
   return (.5*cos(a)*cos(b),.5*sin(b),.5*sin(a)*cos(b))
  for i in range(10):
   for j in range(6):face(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j))
 else:
  for i in range(3):
   for d in [-.5,.5]:
    pts=[(d,a,b) for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
    face(*[p[i:]+p[:i] for p in (pts if d>0 else pts[::-1])])
 normals=[]
 for i in range(0,len(v),3):
  a,b,c=v[i:i+3];u=[y-x for x,y in zip(a,b)];w=[y-x for x,y in zip(a,c)]
  n=[u[j-2]*w[j-1]-u[j-1]*w[j-2] for j in range(3)];l=math.hypot(*n)
  normals.extend([[x/l for x in n] if l>1e-9 else [0,1,0]]*3)
 k=len(g['accessors'])
 for arr in [v,normals]:
  idx=len(g['bufferViews']);g['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=len(arr)*12))
  for p in arr:data.extend(struct.pack('<fff',*p))
  g['accessors'].append(dict(bufferView=idx,componentType=5126,count=len(arr),type='VEC3',min=list(map(min,zip(*arr))),max=list(map(max,zip(*arr)))))
 cache[key]=len(g['meshes']);g['meshes'].append(dict(primitives=[dict(attributes=dict(POSITION=k,NORMAL=k+1),material=m)]));return cache[key]
def part(name,x,y,z,w=1,h=1,d=1,m=None,r=0,a=0,parent=None):
 n=dict(name=name,translation=[x,y,z],scale=[w,h,d],rotation=[0,0,sin(a/2),cos(a/2)])
 if m!=None:n['mesh']=mesh(r,m)
 i=len(g['nodes']);g['nodes'].append(n)
 (g['scenes'][0]['nodes'] if parent==None else g['nodes'][parent].setdefault('children',[])).append(i)
 return i
def save(name):
 g['buffers']=[dict(byteLength=len(data))];b=json.dumps(g,separators=(',',':')).encode();b+=b' '*(-len(b)%4)
 raw=struct.pack('<4sII',b'glTF',2,28+len(b)+len(data))+struct.pack('<I4s',len(b),b'JSON')+b+struct.pack('<I4s',len(data),b'BIN\0')+data
 (out/(name+'.glb')).write_bytes(raw);init()
init()
for a in [-1,1]:
 part('Pillar',5.8*a,3,0,.57,6,.57,1);part('Foot',5.8*a,.55,0,.74,1.1,.74,0);part('Band',5.8*a,1.1,0,.75,.12,.75,2);part('RoofTip',7*a,6.46,0,2.3,.36,1.15,0,0,.17*a)
part('Beam',0,5,0,14,.32,.45,1);part('Roof',0,6.3,0,12,.38,1.15,0);part('Lintel',0,5.92,0,15,.44,.7,1);part('Plaque',0,5.5,.43,5,1.2,.22,0)
save('Torii')
part('Trunk',0,1.5,0,.42,3,.45,4)
for a in [-1,1]:part('Branch',a*.65,2.5,0,.26,2,.3,4,0,-a*.8)
for i in range(9):part('Bloom',1.5*cos(i*2.4),3.2+i*.16,1.5*sin(i*2.4),2.8,2.1,2.5,5+i%2,1)
part('Crown',0,4.8,0,3.1,2,3,6,1);save('Sakura')
part('Deck',0,-.25,0,12,.5,8,7)
for a in [-1,1]:
 for y in [.35,.94]:part('Rail',a*5.87,y,0,.14,.12,8,1)
 for z in [-3,1]:
  part('Post',a*5.87,.6,z,.22,1.2,.22,0);part('Lamp',a*5.87,1.36,z,.41,.5,.41,1,1);part('Gold',a*5.87,1.36,z,.43,.14,.43,2,1)
save('Bridge8m')
part('Box',0,.5,0,1,1,1,1);part('Lid',0,.91,0,1.07,.22,1.07,1);part('Ribbon',0,.52,0,.17,1.05,1.09,2);part('Tie',0,.52,0,1.09,1.06,.17,2);save('Gift')
part('Pad',0,.02,0,4,.04,6,1)
for z in [-2,0,2]:
 for a in [-1,1]:
  i=part('Arrow',a*.78,.05,z,1.92,.04,.34,2);g['nodes'][i]['rotation']=[0,-a*sin(.26),0,cos(.26)]
save('Boost')
part('Body',0,.98,0,.87,.86,1.72,3,1);part('Neck',0,1.36,-.76,.28,1.05,.32,3,1);part('Head',0,1.88,-.83,.46,.45,.56,0,1);part('Beak',0,1.85,-1.26,.15,.13,.57,2,1);part('Crest',0,2.07,-.83,.3,.12,.35,1,1)
part('Jacket',0,1.6,.13,.67,.75,.54,1,1);part('Helmet',0,2.1,.12,.69,.66,.64,0,1);part('Brim',0,2.03,.12,.83,.1,.77,2,1);part('Scarf',0,1.87,.45,.26,.11,.86,1)
for a in [-1,1]:
 part('Boot',a*.4,1.25,.14,.21,.56,.4,0,1);part('Horn',a*.26,2.33,.13,.09,.44,.13,2,0,-a*.6)
 part('Leg',a*.16,.4,.36,.055,.8,.055,0);part('Foot',a*.16,.04,.28,.09,.075,.35,0)
 p=part('Wing_L' if a<0 else 'Wing_R',a*.28,1.12,0)
 part('Shoulder',a*.74,0,0,1.8,.28,1.03,3,1,parent=p)
 for j in range(9):part('Feather',a*(.26+j*.23),-.08-j*.024,.25+.005*j*j,.42,.165,1.25-j*.053,3 if j<6 else 0,1,parent=p)
save('ReyCrane')
track=dict(length=1600,laps=3,width=12,gifts=[180,710,1040,1440],boost=[380,930,1170,1510],jump=410,water=[520,930],tunnel=[1200,1400],points=[])
for i in range(32):
 t=i*pi/16;r=1+.17*cos(3*t);track['points'].append([round(222*r*sin(t),3),round(8*sin(2*t)-4*sin(4*t),3),round(250*(1.17-r*cos(t)),3)])
json.dump(track,open('track.json','w'),indent=2)
