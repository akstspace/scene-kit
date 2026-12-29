// Compact mountain reliefs. Positions are approximate public summit locations;
// the cross sections below are authored silhouettes, in stage metres, seen from -Z.
// Each ridge is a string of x, z, elevation triples. Separate ridges meet in cols.
import { THREE } from './build.mjs'

const clamp = x => Math.max(0, Math.min(1, x))
const lerp = (a,b,t) => a+(b-a)*t
const smooth = x => x*x*(3-2*x)
export function noise(seed) {
  const hash = (x,z) => {
    let k = Math.imul(x, 32719) ^ Math.imul(z, 131071) ^ seed
    k = Math.imul(k ^ (k >>> 16), 0x7feb352d)
    k = Math.imul(k ^ (k >>> 15), 0x846ca68b)
    return ((k ^ (k >>> 16)) >>> 0) / 2147483648 - 1
  }
  return (x,z) => {
    const i=Math.floor(x), j=Math.floor(z), u=smooth(x-i), v=smooth(z-j)
    return lerp(lerp(hash(i,j), hash(i+1,j),u), lerp(hash(i,j+1), hash(i+1,j+1),u),v)
  }
}

// Transverse slopes are different for individual chains. Project onto ridge
// edges in 3D so a buttress descending towards the camera stays continuous.
function ridges(chains) {
  const spans=[]
  for (const [grade,...points] of chains) {
    for (let i=0; i+5<points.length; i+=3) {
      const [x,z,h,x1,z1,h1]=points.slice(i,i+6), dx=x1-x, dz=z1-z, dh=h1-h
      spans.push({x,z,h,dx,dz,dh,grade,inv:1/(dx*dx+dz*dz)})
    }
  }
  return (x,z) => {
    let top=0
    for (const s of spans) {
      const a=x-s.x, b=z-s.z, t=clamp((a*s.dx+b*s.dz)*s.inv)
      const u=a-s.dx*t, v=b-s.dz*t
      top=Math.max(top,s.h+t*s.dh-s.grade*Math.sqrt(u*u+v*v))
    }
    return top
  }
}

// Shield, composite and caldera volcanoes: different flank profiles, summit
// radii, breached rims, radial drainage and secondary vents. A cone reads
// [x,z,height, radius, crater radius, crater depth, curvature, depth/width].
function volcanic(cones,n) {
  return (x,z) => {
    let top=0
    for (const [cx,cz,h,r,bowl,depth,curve,aspect=1] of cones) {
      const dx=x-cx, dz=(z-cz)/aspect, a=Math.atan2(dz,dx), d=Math.hypot(dx,dz)
      const fold=.65*Math.sin(a*7)+.39*Math.sin(a*18)+.21*Math.sin(a*39)
      const rim=bowl*(1+.05*fold), t=clamp((d-rim)/(r-rim))
      const peak=h*(1+.019*fold+.055*n(x/12,z/12))
      const flank=peak*(1-t)**curve*(1+.13*t*fold)
      const pit=depth*smooth(clamp((rim-d)/(.76*rim)))
      top=Math.max(top,flank-pit)
    }
    return top
  }
}

const stone = {
  granite:0x858383, basalt:0x655a52, gneiss:0x98989b, slate:0x69717d,
  ochre:0xbf8d66, lava:0x584f4d, limestone:0xbcb19c, sandstone:0xae7560,
}
const repeats = { 'alpine-rock':22, 'wind-snow':20, 'green-cliff':32, 'red-strata':15, 'blue-ice':18 }

function relief(b,site) {
  const {at,chains,cones,rock,snow,forest,roughness}=site
  const n=noise(Math.round(at[0]*137301+at[1]*9779)), ridge=ridges(chains), cone=volcanic(cones,n)
  const rockMap=['ochre','sandstone'].includes(rock)?'red-strata':'alpine-rock'
  const colour=new THREE.Color(stone[rock]), green=new THREE.Color(site.vegetation)
  const N=site.divisions, M=Math.round(N*.79), vertices=[], tris=[]
  // Warp the sampling grid and the underlying landform independently. A
  // shared grid means snow boundaries never reveal a gap along a cliff.
  for(let j=0;j<=M;j++) for(let i=0;i<=N;i++) {
    const u=i/N*2-1, v=j/M*2-1
    const x=98*u*Math.sqrt(1-.48*v*v)+n(i,j)*.38, z=78*v*Math.sqrt(1-.48*u*u)+n(i+1,j-1)*.38
    const a=n(x/21,z/21), c=n(x/9,z/9), f=n(x/3.5,z/3.5), grit=n(x*.85,z*.85)
    const fault=roughness*(a*3.1+c*1.7+f*.75)
    const crest=Math.max(ridge(x+fault,z+roughness*3*c),cone(x+fault*.3,z+f))
    const foot=2.4+1.6*n(x/37,z/37)+1.2*c+roughness*8*(1-Math.abs(a))*(1-Math.abs(u*v))
    const cut=roughness*(2.9*a+1.7*c+1.5*(.4-Math.abs(f))+.62*grit)
    let h=Math.max(.2,foot,crest+cut)
    // Break the foothill outline; relief feathers down to a common datum.
    const margin=Math.max(Math.abs(u),Math.abs(v))
    const coast=smooth(clamp((1-margin-.07*(1+a)-.024*(1+c))*6))
    h*=coast
    const gully=Math.abs(n(x/3,z/18))
    if(site.flutes && h>6)h-=site.flutes*gully*smooth(clamp((h-6)/12))
    vertices.push({x,y:h,z,a,c,f,normal:new THREE.Vector3()})
    if (i && j) {
      const d=vertices.length-1, a=d-N-2, b=a+1, c=d-1
      if((i+j)%2)tris.push([a,c,d],[d,b,a]);else tris.push([a,c,b],[b,c,d])
    }
  }
  const A=new THREE.Vector3(), B=new THREE.Vector3()
  for(const [i,j,k] of tris) {
    const a=vertices[i], bb=vertices[j], c=vertices[k]
    const normal=A.subVectors(bb,a).cross(B.subVectors(c,a))
    for(const p of [a,bb,c])p.normal.add(normal)
  }
  for(const p of vertices) {
    const {x,y,z,a,c,f}=p, up=p.normal.normalize().y
    // Leeward bowls collect snow well below the exposed ridgeline. Keep
    // near-vertical faces bare except high on the summit cornice.
    p.snow=(y-snow)/13 + (up-.68)*2.6 + .32*c+.22*f+.1*a
    p.green=forest<=0?-1:(forest-y)/9 + (up-.72)*2+.48*c+.4*a
    p.shade=.94+.13*a+.08*f+.06*Math.sin(y*2.9+x*.22+z*.16)-.14*clamp(-c)
  }
  const buffers=new Map(), white=new THREE.Color(0xf4f9ff), ice=new THREE.Color(0xa6c8dd)
  for(const tri of tris) {
    const p=tri.map(i=>vertices[i]), [a,bb,c]=p
    if(!a.y && !bb.y && !c.y)continue
    const normal=A.subVectors(bb,a).cross(B.subVectors(c,a)).normalize()
    const frost=(a.snow+bb.snow+c.snow)/3, canopy=(a.green+bb.green+c.green)/3
    const map=frost>0 && normal.y>.46 ? 'wind-snow' : frost>.12 && normal.y>.31 ? 'blue-ice'
      : canopy>0 && normal.y>.48 ? 'green-cliff' : rockMap
    const side=normal.y>.72 ? 1 : Math.abs(normal.x)>Math.abs(normal.z) ? 0 : 2
    if(!buffers.has(map))buffers.set(map,{pos:[],nor:[],uv:[],col:[]})
    const g=buffers.get(map), m=repeats[map]
    for(const v of p) {
      const {x,y,z}=v
      // Share the colours at every boundary. Snow runs down gullies, grading
      // through blue ice to exposed stone on near-vertical faces.
      const cover=clamp(v.snow+.44)*smooth(clamp((v.normal.y-.24)*3.6))
      const color=colour.clone().lerp(green,smooth(clamp(v.green+.5)))
      color.lerp(ice,cover).lerp(white,cover*smooth(clamp((v.normal.y-.33)*3.3)))
      const shade=map==='wind-snow'?.97+.08*v.c:v.shade
      g.col.push(...color.multiplyScalar(shade).toArray())
      g.pos.push(x,y,z)
      g.nor.push(...B.copy(v.normal).lerp(normal,map==='wind-snow'?.12:.37).normalize().toArray())
      g.uv.push((side===0?z:x)/m,(side===1?z:-y)/m)
    }
  }
  for(const [name,g] of buffers) {
    const geo=new THREE.BufferGeometry()
    for(const [key,data] of Object.entries({position:g.pos,normal:g.nor,color:g.col,uv:g.uv})) {
      geo.setAttribute(key,new THREE.Float32BufferAttribute(data,key==='uv'?2:3))
    }
    b.add(geo,name,true)
  }
  b.blocks([0,0,158,121])
}

// Hand-set skyline and front spurs, with the snow line, vegetation and
// lithology specified separately. Heights describe the visible relief only.
export const peaks={}
function peak(id,name,country,at,turn,tags,rock,snow,forest,chains,cones=[],roughness=1) {
  const steppe=['mount-kilimanjaro','table-mountain','mount-toubkal','tre-cime','torres-del-paine','kirkjufell','mount-olympus','teide','mount-bromo','mauna-kea']
  const vegetation=steppe.includes(id)?0x89774a:Math.abs(at[0])<24?0x365730:0x4c603b
  const flutes=['tre-cime','torres-del-paine','table-mountain','half-dome','fitz-roy'].includes(id)?2.7:0
  const design={at,rock,snow,forest,chains,cones,roughness,vegetation,flutes,divisions:id==='mount-everest'?152:104}
  const tops=[...chains.map(([, ...xyz])=>{
    let best=0
    for(let i=3;i<xyz.length;i+=3)if(xyz[i+2]>xyz[best+2])best=i
    return xyz.slice(best,best+3)
  }),...cones].sort((a,b)=>b[2]-a[2])
  const h=tops[0][2], contacts=[[0,0,153,119,0,Math.min(3,h*.08)]]
  const used=[]
  for(const [x,z,y] of tops) {
    if(used.some(([u,v])=>Math.hypot(x-u,z-v)<18))continue
    used.push([x,z]); const w=Math.min(y*.62,34)
    contacts.push([x,z,w,w*.84,0,y*.46],[x,z,w*.51,w*.41,y*.46,y*.79])
  }
  peaks[id]={name,at,turn,where:country.split('/'),tags:['mountain','summit',...tags.split(',')],
    clear:[[0,0,192,150]],mass:Math.round(h*12e6),contacts,build:b=>relief(b,design)}
}

// Everest from the Khumbu: west shoulder, south summit, Lhotse face,
// Nuptse wall and the lower buttresses framing the Western Cwm.
peak('mount-everest','Mount Everest','nepal/china',[27.9881,86.925],224,'himalayas,sagarmatha,chomolungma,tibet,khumbu,highest peak','slate',23,-30,[
  [1.32,-84,26,12,-59,21,31,-43,18,40,-31,17,43,-9,16,71,1,16,78,10,14,68,16,12,65,21,12,56,36,14,45,46,16,45,59,15,59,79,20,20],
  [1.15,1,16,78,-10,1,56,-17,-7,44,-20,-22,35,-36,-41,18,-49,-55,5],
  [1.85,59,15,59,50,-4,40,52,-19,39,41,-29,41,38,-35,31,26,-43,27,17,-52,17,-3,-63,4],
  [1.23,-75,4,22,-56,-9,32,-44,-16,26,-47,-30,19,-64,-56,6],
  [1.44,-31,17,43,-37,-2,32,-34,-10,24,-28,-26,20],
  [.92,21,12,56,24,0,36,27,-16,32,8,-40,15],
  [1.15,-7,16,68,-7,35,48,-34,57,15],
],[],1.28)
peak('k2','K2','pakistan/china',[35.8808,76.5155],177,'karakoram,godwin austen,chogori','gneiss',20,-30,[
  [1.45,-77,14,13,-46,9,24,-31,12,40,-12,6,68,1,4,83,10,4,78,23,2,57,35,2,43,69,18,23],
  [1.2,0,4,83,-4,-16,53,-15,-44,28,-32,-53,8],[1.68,16,4,67,17,-22,42,37,-50,13],
  [1.04,-69,-27,20,-42,-23,33,-40,-48,19],
],[],1.3)
peak('kangchenjunga','Kangchenjunga','india/nepal',[27.7025,88.1475],133,'sikkim,kanchenjunga,five treasures,himalayas,darjeeling','slate',19,-30,[
  [1.45,-78,9,15,-52,9,43,-34,18,49,-29,19,57,-19,17,46,-7,15,55,2,13,69,9,10,60,14,7,63,22,6,55,32,4,59,50,5,39,64,7,45,84,5,9],
  [1.2,2,13,69,-4,-10,44,-26,-36,23,-28,-59,7],[1.12,24,6,55,39,-24,36,46,-37,38,64,-50,9],
  [1.25,-52,9,43,-45,-18,31,-67,-41,17],
])
peak('ama-dablam','Ama Dablam','nepal',[27.861,86.8614],229,'khumbu,himalayas,hanging glacier','granite',31,-30,[
  [1.87,-67,6,11,-41,2,26,-23,4,29,-12,6,40,-6,9,61,1,8,73,9,8,69,16,11,45,22,11,42,35,15,29,59,13,25,76,11,5],
  [1.55,-6,9,61,2,-9,50,-8,-21,25,-35,-42,6],[1.35,22,11,42,32,-20,26,68,-39,18],
  [1.13,-73,21,20,-55,23,33,-35,23,19],
])
peak('nanda-devi','Nanda Devi','india',[30.3753,79.9709],202,'uttarakhand,garhwal,himalayas,sanctuary','granite',26,-5,[
  [1.48,-74,20,11,-44,13,27,-26,10,38,-13,4,64,-6,2,68,0,0,62,16,6,39,29,3,44,41,1,54,70,6,18],
  [1.24,-6,2,68,-15,-16,47,-37,-36,20,-68,-45,15],[1.6,41,1,54,26,-23,33,45,-49,14],
])
peak('machapuchare','Machapuchare','nepal',[28.495,83.949],212,'fishtail,pokhara,annapurna,himalayas','slate',30,13,[
  [1.7,-74,21,12,-31,9,26,-12,5,55,-5,4,68,4,6,56,12,13,66,21,12,47,37,8,32,66,16,16],
  [1.34,-5,4,68,-4,-23,37,10,-49,16],[1.64,-62,-10,24,-39,-20,32,-18,-41,15,36,-53,10],
])
peak('mount-kailash','Mount Kailash','china',[31.0675,81.3119],180,'tibet,gang rinpoche,himalayas,sacred peak','granite',41,-10,[
  [1.56,-69,17,9,-35,11,25,-20,8,53,-11,5,60,6,4,62,15,8,57,25,9,35,57,19,21],
  [2.4,-19,9,51,-19,-7,43,-33,-19,20,-49,-39,9],[2.2,16,6,53,20,-12,42,53,-40,18],
  [1.33,-64,-26,27,-48,-36,18,-12,-45,8,33,-49,16,62,-41,23],
],[],.66)
peak('mount-kinabalu','Mount Kinabalu','malaysia',[6.0753,116.5589],212,'sabah,borneo,lows peak,granite','slate',130,24,[
  [1.8,-73,14,12,-52,13,36,-46,12,31,-32,7,45,-27,7,36,-23,8,39,-11,10,33,-6,11,38,2,10,56,10,9,39,20,9,47,24,10,39,36,8,43,53,13,28,69,4,12],
  [.76,-32,7,42,-25,-11,27,4,-43,12],[.73,36,8,43,34,-26,24,54,-38,15],
])
peak('matterhorn','Matterhorn','switzerland/italy',[45.9763,7.6586],40,'zermatt,cervino,alps,pyramid','granite',22,4,[
  [2.15,-68,18,9,-45,13,21,-24,7,33,-5,4,75,1,6,79,8,6,76,12,5,63,17,7,44,28,12,33,39,9,25,74,19,10],
  [1.74,2,6,78,9,-8,58,14,-13,54,12,-22,42,29,-40,28,63,-52,8],
  [1.19,-24,7,33,-51,-20,25,-64,-28,14],
],[],.96)
peak('mont-blanc','Mont Blanc','france/italy',[45.8326,6.8652],337,'alps,chamonix,monte bianco,bossons glacier','gneiss',16,5,[
  [.93,-85,8,12,-67,17,34,-56,11,38,-40,13,32,-29,16,41,-13,17,49,-6,16,55,3,16,57,15,20,55,21,23,47,40,20,43,48,20,48,65,11,32,77,6,17],
  [1.65,-58,-10,16,-53,-9,48,-49,-9,38,-44,-10,46,-40,-7,32,-34,-3,27],
  [1.25,22,19,45,29,-12,28,43,-33,21,62,-50,6],[.58,-4,16,53,-9,-17,30,1,-57,10],
])
peak('eiger','Eiger north face','switzerland',[46.5775,8.0053],324,'alps,bernese oberland,nordwand,grindelwald','slate',29,12,[
  [2.15,-67,8,14,-44,7,29,-38,6,41,-15,6,58,-4,5,62,3,5,68,22,5,55,46,7,38,64,9,24,80,10,13],
  [1.58,-39,7,37,-20,-9,31,8,-14,24,23,-19,25,56,-27,12],[.62,3,6,64,12,46,24],
],[],.87)
peak('tre-cime','Tre Cime di Lavaredo','italy',[46.6186,12.3026],0,'dolomites,three peaks,drei zinnen','limestone',100,12,[
  [2.7,-64,10,15,-54,5,38,-45,4,47,-37,4,46,-31,4,39,-28,6,25,-20,7,23,-12,8,52,-2,9,58,7,9,56,14,9,46,18,8,22,27,10,19,32,8,44,39,10,49,46,10,36,60,9,16,74,12,9],
  [.6,-71,-5,11,-38,-6,18,0,-6,20,37,-6,17,64,-4,11],
],[],.68)
peak('mount-elbrus','Mount Elbrus','russia',[43.3499,42.4453],180,'caucasus,twin volcano,seven summits','granite',15,3,[],[[-14,7,54,81,5,2,1.3],[13,3,52,74,6,2,1.1]],.65)
peak('mount-olympus','Mount Olympus','greece',[40.0856,22.3586],74,'mytikas,stefani,throne of zeus','limestone',46,17,[
  [1.46,-72,8,11,-51,12,27,-28,10,47,-20,9,46,-14,8,39,-2,8,55,9,8,40,22,7,49,38,9,48,44,11,30,56,10,25,78,6,8],
  [.98,-28,10,47,-34,-24,29,-52,-42,12],[1.4,39,9,47,41,-25,19,23,-44,8],
])
peak('ben-nevis','Ben Nevis','united kingdom/scotland',[56.7969,-5.0036],38,'highlands,fort william,carn mor dearg','granite',40,19,[
  [1.3,-82,12,9,-55,13,17,-38,9,32,-9,11,39,8,13,40,38,15,36,48,14,28,79,5,10],
  [1.48,-23,12,35,-15,-5,28,-27,-25,12],[1.55,7,13,40,6,-5,29,21,-26,12],[.73,48,8,27,70,-27,14],
])
peak('kirkjufell','Kirkjufell','iceland',[64.9417,-23.3075],189,'snaefellsnes,church mountain','basalt',48,22,[
  [1.05,-67,11,7,-29,8,19,-10,8,41,-6,9,55,0,8,58,13,8,51,21,8,32,39,8,23,64,8,8],
  [1.5,-5,9,55,-9,-7,35,-16,-23,18,-19,-37,11],
],[],.51)
peak('mount-fuji','Mount Fuji','japan',[35.3606,138.7274],25,'fujisan,fuji san,volcano,kawaguchiko','slate',31,11,[],[[0,6,55,98,8,7,1.52,.86],[-39,1,14,33,3,2,1.36]],.31)
peak('mount-kilimanjaro','Mount Kilimanjaro','tanzania',[-3.0674,37.3556],4,'kibo,uhuru peak,africa,amboseli,seven summits,volcano','basalt',38,11,[
  [1.42,-75,13,10,-68,9,23,-61,9,19,-56,7,33,-49,7,22,-41,9,16],
],[[13,5,48,89,20,8,1.23,.84],[26,-4,42,61,10,4,1.5]],.52)
peak('mount-kenya','Mount Kenya','kenya',[-.1521,37.3084],220,'batian,nelion,africa,volcanic plug','basalt',48,18,[
  [1.8,-74,15,11,-48,8,23,-23,8,36,-18,6,44,-11,7,38,-4,7,61,5,6,54,8,5,58,18,8,39,31,10,32,46,15,29,71,18,11],
  [1.43,-4,7,61,-12,-18,38,-37,-38,23,-61,-50,6],[.72,37,10,27,41,-30,17],
])
peak('table-mountain','Table Mountain','south africa',[-33.9628,18.4098],5,'cape town,africa,devils peak,plateau','limestone',120,12,[
  [2.8,-79,9,8,-64,5,34,-50,7,20,-37,5,24,-30,3,37,-8,5,38,24,4,37,43,4,39,48,5,34,51,7,17,74,7,6],
  [.77,-35,26,29,-5,24,36,40,22,34,65,28,6],[.69,-65,-4,16,-22,-9,20,25,-9,19,66,-7,7],
],[],.46)
peak('mount-toubkal','Jbel Toubkal','morocco',[31.0599,-7.9154],310,'high atlas,marrakesh,africa','ochre',43,4,[
  [1.13,-80,10,14,-57,7,31,-44,7,29,-11,12,49,6,15,53,11,17,48,26,13,41,45,15,38,70,14,17],
  [1.15,-11,12,49,-23,-10,33,-44,-24,27,-61,-52,8],[1.25,25,15,39,12,-12,31,32,-32,22,50,-50,9],
])
peak('denali','Denali','united states',[63.0695,-151.0074],353,'alaska,mount mckinley,seven summits','granite',14,3,[
  [1.19,-79,19,15,-50,11,28,-24,13,49,-17,11,59,-9,9,60,0,8,53,11,9,63,20,10,66,33,11,56,59,12,38,79,9,14],
  [1.35,-17,11,59,-35,-5,41,-31,-13,31,-48,-27,28,-60,-46,10],[1.08,19,7,65,23,-20,36,7,-46,23,-17,-64,5],
  [1.6,43,9,50,58,-20,21,73,-36,17],
])
peak('mount-rainier','Mount Rainier','united states',[46.8523,-121.7603],331,'tahoma,washington,cascades,glaciers,volcano','granite',18,12,[
  [1.37,5,8,52,28,-12,44,48,-35,20,51,-47,10],[1.52,-15,6,53,-32,-20,32,-68,-43,8],
],[[0,9,58,91,10,4,1.4],[-28,6,42,59,4,1,1.25]],.85)
peak('mount-st-helens','Mount St. Helens','united states',[46.1912,-122.1944],0,'washington,cascades,crater,eruption,volcano','basalt',40,8,[
  [1.22,-75,-8,9,-39,-19,30,-25,6,43,-17,21,46,1,25,47,19,20,47,28,6,42,39,-18,28,71,-20,8],
],[[0,4,23,47,3,1,1.4]],.71)
peak('half-dome','Half Dome','united states',[37.7459,-119.5332],309,'yosemite,california,granite dome','gneiss',120,18,[
  [3.77,-62,0,10,-38,2,28,-22,0,49,-16,0,57,-6,1,61,7,0,61,16,0,57,23,0,50,37,1,34,56,5,14],
  [1.52,-23,14,45,1,13,54,20,14,47,41,18,23],[.8,-30,26,30,0,29,41,40,34,21],[.83,-55,-10,17,0,-10,19,44,-10,16],
],[],.48)
peak('grand-teton','Grand Teton','united states',[43.7412,-110.8024],100,'wyoming,jackson hole,rockies','slate',35,14,[
  [1.63,-78,19,10,-58,11,37,-39,12,23,-21,11,48,-13,8,37,2,9,65,9,13,50,28,15,35,43,15,48,54,11,28,78,8,14],
  [1.17,2,9,65,19,-12,39,25,-33,20,8,-47,12],[1.35,-20,10,44,-46,-22,26,-39,-41,14],
])
peak('mauna-kea','Mauna Kea','united states',[19.8207,-155.4681],171,'hawaii,big island,volcano,cinder cones','ochre',34,-3,[],[[1,8,28,106,5,3,1.24],[-34,-10,27,47,7,3,1.46],[19,12,33,44,6,3,1.1],[48,-14,21,27,5,3,1.17]],.49)
peak('pico-de-orizaba','Pico de Orizaba','mexico',[19.0303,-97.2686],336,'citlaltepetl,veracruz,puebla,volcano','basalt',34,11,[[1.56,-6,12,61,-26,-13,35,-34,-46,16]],[[0,12,66,82,6,7,1.31],[52,18,33,47,4,3,1.16]],.69)
peak('aconcagua','Aconcagua','argentina',[-32.6532,-70.0109],183,'andes,mendoza,seven summits','ochre',32,-5,[
  [1.95,-81,14,11,-59,9,29,-41,6,37,-23,10,52,-9,11,57,3,10,53,13,7,61,24,8,54,38,7,46,61,14,40,78,9,19],
  [1.32,-25,6,49,-34,-18,31,-59,-49,19],[1.32,16,5,56,28,-12,33,42,-36,25,71,-46,11],
  [.94,-62,-15,19,-31,-20,23,15,-15,29,64,-24,12],
])
peak('fitz-roy','Mount Fitz Roy','argentina/chile',[-49.2715,-73.0433],93,'patagonia,cerro chalten,andes,granite spires','granite',30,13,[
  [2.53,-80,12,13,-60,11,32,-56,13,29,-49,9,46,-39,11,27,-31,8,49,-27,9,40,-17,11,46,-6,8,72,5,7,68,14,9,45,25,7,34,32,7,52,37,7,46,44,9,48,53,14,25,66,17,40,78,11,9],
  [.67,-71,7,12,-41,-3,24,-18,-4,28,25,-5,26,61,-6,19],
],[],.81)
peak('torres-del-paine','Torres del Paine','chile',[-50.942,-72.973],111,'patagonia,three towers,andes,granite spires','granite',36,10,[
  [2.55,-65,13,12,-42,8,24,-32,5,52,-26,5,57,-21,5,29,-11,6,22,-4,8,63,2,7,65,10,7,25,21,11,26,29,11,54,35,11,51,40,8,26,61,6,18,72,9,11],
  [.56,-69,13,14,0,4,26,56,8,18],
],[],.65)
peak('cotopaxi','Cotopaxi','ecuador',[-.6806,-78.4378],298,'andes,quito,volcano','basalt',29,9,[],[[0,6,55,89,10,8,1.25,.84],[-46,-16,14,33,4,2,1.17]],.56)
peak('mount-vesuvius','Mount Vesuvius','italy',[40.8214,14.4265],243,'naples,pompeii,monte somma,volcano','lava',130,15,[
  [1.24,-84,5,7,-51,10,28,-36,12,31,-24,19,26,0,27,28,27,25,16],
],[[13,-1,46,75,13,19,1.33,.95]],.61)
peak('mount-etna','Mount Etna','italy',[37.7508,14.9934],162,'sicily,catania,volcano','lava',30,10,[],[[1,8,41,98,9,6,1.34],[24,3,39,62,7,9,1.44],[-42,-17,19,34,5,4,1.57],[43,-26,15,27,4,2,1.46]],.84)
peak('teide','Mount Teide','spain',[28.2724,-16.6425],177,'tenerife,canary islands,volcano','ochre',47,4,[],[[3,13,55,89,4,3,1.27],[-33,12,32,63,14,6,1.4],[32,-28,16,27,6,2,1.38]],.55)
peak('mount-bromo','Mount Bromo','indonesia',[-7.9425,112.953],347,'java,tengger,volcano,batok,crater','basalt',140,6,[],[[23,43,55,74,6,4,1.65],[-24,-12,25,39,14,17,1.3,.86],[22,-7,38,39,6,3,1.27,.91]],.69)
peak('mount-mayon','Mayon Volcano','philippines',[13.2575,123.685],174,'albay,luzon,legazpi,stratovolcano','lava',110,21,[],[[0,5,66,96,3,3,1.36,.93]],.51)
peak('mount-taranaki','Mount Taranaki','new zealand',[-39.2967,174.0631],221,'egmont,north island,volcano','slate',36,20,[],[[0,9,61,88,5,4,1.34],[-32,-11,28,42,3,4,1.23]],.59)
peak('aoraki','Aoraki Mount Cook','new zealand',[-43.595,170.142],211,'southern alps,south island,hooker valley','slate',21,10,[
  [1.36,-73,13,12,-49,8,31,-34,11,36,-19,12,48,-13,11,55,-3,9,52,9,10,68,18,10,61,27,11,58,40,11,42,67,7,25,81,8,11],
  [1.45,8,9,67,0,-11,45,-13,-33,24,-9,-54,9],[1.06,32,11,51,57,-27,32,67,-49,15],
])
peak('mount-vinson','Vinson Massif','antarctica',[-78.525,-85.617],280,'antarctic,ellsworth mountains,seven summits','slate',6,-35,[
  [1.49,-82,17,9,-49,12,33,-30,9,38,-20,9,36,1,12,52,19,9,48,46,6,40,54,7,34,74,8,17],
  [.79,-59,0,21,-18,-20,16,31,-18,22,62,0,24],[1.54,8,12,51,16,-13,26,51,-41,14],
],[],.8)
