import { Form, type Look, type V3 } from './vehicles/form'

export const METRO_LENGTH = 17.8
export const METRO_DOORS = [-4.65, 0, 4.65]
export const METRO_WIDTH = 2.94

const shell: Look = { color:0xbfc4c7, metal:.58, rough:.37, enamel:true, surf:'train-shell' }
const roof: Look = { color:0x727c83, metal:.34, rough:.57, surf:'galvanized-steel' }
const frame: Look = { color:0x151b20, metal:.12, rough:.61 }
const seal: Look = { color:0x191c1e, rough:.82 }
const cabin: Look = { color:0x7e7a72, rough:.62, glow:.05 }
const seat: Look = { color:0x29413f, rough:.63, glow:.035, surf:'train-seat' }
const floor: Look = { color:0x393937, rough:.7, surf:'train-floor' }
const pole: Look = { color:0xc8b070, metal:.45, rough:.29, glow:.08 }
const glass: Look = { fx:'glass', color:0x1d3036, rough:.12, metal:.08 }
const tube: Look = { color:0xffe6bf, rough:.4, glow:1.55 }

/** Local -Z leads. Windows and doorways are cut out of the side, not painted
 * onto an opaque shell. Use the same BRDF and rain film as the road vehicles. */
export function metroBody(cab: 'front'|'middle'|'rear', colour:number) {
  const stripe: Look = { color:colour, rough:.36, enamel:true }
  const k=new Form(.76), half=8.67, nose=cab==='middle' ? -half : -7.52
  // Narrow opaque framing around the window openings, glazing and door cuts.
  k.both(f=>{
    const opens=METRO_DOORS.map(d=>[d-.74,d+.74])
    const intervals: [number,number][]=[]
    let start=nose
    for (const [left,right] of opens) { intervals.push([start,left]); start=right }
    intervals.push([start,half])
    for (const [a,b] of intervals) {
      f.box(.068,.56,b-a,.014,shell,1.46,1.23,(a+b)/2)
      f.box(.066,.265,b-a,.013,stripe,1.46,1.6425,(a+b)/2)
      f.box(.065,.255,b-a,.013,shell,1.46,1.9025,(a+b)/2)
      const count=b-a>3.1?2:1, span=(b-a)/count
      for (let i=0;i<count;i++) {
        const centre=a+(i+.5)*span, w=Math.min(span-.32,1.62)
        const z0=centre-w/2,z1=centre+w/2
        const opening=(lo:number,hi:number)=>{
          if(hi-lo<.005)return
          f.box(.072,1.09,hi-lo,.012,shell,1.46,2.575,(lo+hi)/2)
        }
        opening(a+i*span,z0);opening(z1,a+(i+1)*span)
        // An open-backed rubber frame around the glass.
        for(const z of [z0,z1]) f.box(.08,.99,.075,.017,seal,1.47,2.53,z)
        for(const y of [2.068,2.997]) f.box(.08,.08,w,.015,seal,1.47,y,centre)
        f.box(.021,.855,w-.075,.009,glass,1.50,2.53,centre)
        f.box(.405,.095,w-.11,.037,seat,1.14,1.45,centre)
        f.box(.075,.46,w-.11,.037,seat,1.32,1.675,centre)
        f.box(.11,.38,.28,.013,frame,1.22,1.2,centre)
      }
      f.box(.07,.24,b-a,.023,shell,1.46,3.239,(a+b)/2)
    }
    for(const z of METRO_DOORS) {
      for(const side of [-1,1]) {
        f.box(.09,2.16,.075,.015,frame,1.465,2.08,z+side*.753)
        f.rod([1.13,1.05,z+side*.87],[1.13,3.19,z+side*.87],.021,pole,7)
      }
      f.box(.073,.21,1.5,.015,shell,1.46,3.227,z)
      f.box(.16,.047,1.48,.014,roof,1.409,1.017,z)
      f.box(.09,.04,1.34,.009,frame,1.417,3.10,z)
    }
    f.box(.058,.041,half-nose-.28,.008,tube,.69,3.24,(half+nose)/2)
    f.box(.092,.13,half-nose,.022,shell,1.385,3.38,(half+nose)/2)
    // The light strip and luggage rail are behind the windows, not an emitted window colour.
    f.rod([.99,2.96,nose+.30],[.99,2.96,half-.33],.019,pole,8)
    for (let z=nose+1.1;z<half-.8;z+=.91) {
      f.rod([.99,2.97,z],[.99,2.84,z],.007,seal,6)
      f.rod([.99,2.84,z],[.99,2.74,z+.052],.011,pole,6)
      f.rod([.99,2.84,z],[.99,2.74,z-.052],.011,pole,6)
      f.rod([.99,2.74,z-.052],[.99,2.74,z+.052],.011,pole,6)
    }
    for(const z of METRO_DOORS) {
      f.box(.016,.054,1.10,.007,{color:0x5c887b,glow:1.55},1.502,3.197,z)
      f.box(.014,.073,.102,.008,pole,1.501,2.026,z+.81)
      f.box(.012,.065,.37,.004,{color:0xcbc8aa,glow:.075},1.426,2.085,z-.874)
    }
    for(const z of [-5.8,5.8]) {
      f.box(.38,.25,2.45,.045,frame,.95,.56,z)
      f.post(.115,.115,.41,.72,roof,1.02,z)
      for(const off of [-.61,.61]) f.box(.19,.12,.48,.015,roof,1.14,.42,z+off)
      f.box(.08,.12,.71,.019,frame,1.15,.63,z)
      for (const q of [-.61,.61]) {
        f.rod([1.13,.37,z+q],[1.13,.52,z+q],.11,roof,12)
        f.rod([1.14,.42,z+q],[1.14,.70,z+q+.31],.023,roof,8)
        f.rod([1.14,.65,z+q+.25],[1.14,.79,z+q+.08],.021,frame,7)
      }
    }
    // Recessed underfloor service cabinets and pipework between the bogies.
    for (const z of [-2.75,2.1]) {
      f.box(.15,.31,1.65,.025,frame,1.04,.66,z)
      f.box(.025,.23,1.48,.012,roof,1.125,.66,z)
      for (const end of [-.66,.66]) f.box(.018,.19,.018,.004,seal,1.143,.66,z+end)
      for (let n=-3;n<=3;n++) f.box(.018,.012,1.12,.003,frame,1.143,.62+n*.023,z)
    }
    f.rod([1.12,.49,-4.25],[1.12,.49,4.05],.021,roof,7)
  })
  k.box(2.90,.17,half-nose,.052,shell,0,.936,(half+nose)/2)
  k.box(2.64,.18,half-nose,.036,floor,0,1.022,(half+nose)/2)
  k.box(2.90,.39,half-nose,.17,shell,0,3.47,(half+nose)/2)
  k.box(2.69,.06,half-nose-.14,.027,cabin,0,3.25,(half+nose)/2)
  k.box(1.82,.31,half-nose-.15,.055,frame,0,.66,(half+nose)/2)
  for(const z of [-4.3,3.65]) {
    k.box(1.66,.25,2.83,.08,roof,0,3.743,z)
    for(const x of [-.445,.445]) {
      k.box(.68,.012,.82,.004,frame,x,3.874,z)
      for(let j=0;j<12;j++) k.box(.62,.016,.018,.006,roof,x,3.883,z+(j-5.5)*.064)
    }
    k.box(.68,.35,1.42,.032,roof,.71,.636,z+.6)
  }
  // Cab access door outlines on both shoulders, clear of the tapering nose.
  if(cab!=='middle') k.both(f=>{
    f.box(.018,1.98,.035,.008,seal,1.466,2.02,-6.62)
    f.box(.018,1.98,.035,.008,seal,1.466,2.02,-7.42)
    f.box(.018,.035,.84,.008,seal,1.466,3.0,-7.02)
    f.box(.014,.3,.05,.006,roof,1.468,2.1,-6.7)
  })
  // Gangways and coupler remain visible between vehicles as they yaw.
  for(const sign of cab==='middle'?[-1,1]:[1]) {
    k.box(1.35,2.23,.31,.095,seal,0,2.15,sign*8.655)
    for(let i=0;i<5;i++)k.box(1.37,2.24,.037,.014,frame,0,2.15,sign*(8.56+i*.062))
    k.box(.26,.17,.5,.025,roof,0,.63,sign*8.58)
  }
  if(cab!=='middle') {
    k.box(2.59,.094,1.22,.056,cabin,0,3.21,-7.95)
    k.box(.96,.034,.035,.01,{...tube,glow:.35},0,3.15,-7.8)
    k.box(2.19,.18,.51,.054,frame,0,2.07,-8.25)
    k.box(.68,.14,.27,.026,roof,.36,2.18,-8.32,0,0,.02)
    k.box(.21,.024,.10,.009,{color:0x5b7972,rough:.36,glow:.25},.36,2.26,-8.33)
    k.box(.62,.42,.49,.076,seat,.28,1.49,-7.94)
    k.box(.57,.60,.115,.065,seat,.28,1.81,-7.70)
    // Dark dashboard and console silhouettes read through the windscreen.
    k.box(2.2,.16,.5,.04,frame,0,2.06,-8.3)
    k.box(.5,.34,.62,.05,frame,.28,1.78,-8.05)
    k.box(.34,.2,.03,.012,{color:0x39434a,rough:.4,glow:.12},.28,1.97,-8.28)
    // The operator's compartment is separated from the passenger saloon.
    // Keep a small inspection pane while blocking the bright ceiling strips.
    const partition: Look = {color:0x798483,rough:.72}
    k.box(2.77,1.16,.11,.025,partition,0,1.61,-7.24)
    k.box(2.72,.44,.11,.025,partition,0,3.04,-7.24)
    k.box(1.57,.71,.12,.02,partition,.56,2.53,-7.24)
    k.box(.57,.71,.12,.018,partition,-1.06,2.53,-7.24)
    k.box(.55,.65,.025,.02,{...glass,color:0x233434},-.50,2.53,-7.31)
    // A continuous tapered nose from the side shoulder to the broad central screen.
    const cross=[[-1.46,.70],[-1.47,1.35],[-1.47,2.69],[-1.40,3.24],[-1.21,3.58],[0,3.67],[1.21,3.58],[1.40,3.24],[1.47,2.69],[1.47,1.35],[1.46,.70],[.89,.59],[-.89,.59]]
    const row=(s:number,z:number,up:number):V3[]=>cross.map(([x,y])=>[x*s,y+up,z+.17*Math.abs(x)*Math.abs(x)])
    k.skin([row(1,-7.89,0),row(.98,-8.32,-.018),row(.89,-8.64,-.064)],shell,{closed:true,flip:true})
    // The outer corners sweep back smoothly, including the body-colour belt.
    const front=(y:number,x:number,lift=0):V3=>[x,y,-8.755+.147*x*x+.074*(y-2.27)**2-lift]
    const panel=(levels:number[], widths:number[], look:Look,lift=0)=>{
      k.skin(levels.map((y,i)=>Array.from({length:13},(_,j)=>front(y,(j/6-1)*widths[i],lift))),look)
    }
    panel([.67,.88,1.54],[.98,1.26,1.34],shell)
    panel([1.54,1.775],[1.34,1.36],stripe,.007)
    panel([1.775,1.91,2.13],[1.36,1.35,1.34],frame,.010)
    panel([2.13,2.19,2.27,2.71,2.89,2.98,3.025],[.94,1.06,1.13,1.13,1.10,1.03,.91],{...glass,color:0x233d42},.04)
    panel([3.025,3.18,3.38],[.91,1.16,.83],frame,.010)
    panel([3.38,3.49,3.556],[.83,.87,.70],shell)
    k.skin([
      Array.from({length:13},(_,j)=>front(3.556,(j/6-1)*.70)),
      Array.from({length:13},(_,j):V3=>[j/6-1,3.62-.09*((j/6-1)**2),-8.28+.17*((j/6-1)**2)]),
      Array.from({length:13},(_,j):V3=>[1.21*(j/6-1),3.64-.075*((j/6-1)**2),-7.60]),
    ],shell)
    const sideRows=[ [.67,.98,0],[.88,1.26,0],[1.54,1.34,0],[1.775,1.36,0],[1.91,1.35,0],[2.13,1.34,.94],[2.25,1.34,1.13],[2.71,1.31,1.13],[2.91,1.30,1.10],[3.025,1.27,.91],[3.18,1.24,1.16],[3.38,1.11,.83],[3.49,.87,.87],[3.556,.70,.70] ]
    for (const sign of [-1,1]) {
      const shoulder=sideRows.map(([y,x])=>front(y,sign*x))
      const flank=sideRows.map(([y,x]):V3=>[sign*Math.min(1.47,x+.28),y,-7.79+.15*x*x])
      for (const [a,b,look] of [[0,3,shell],[2,4,stripe],[3,sideRows.length,shell]] as const) {
        k.skin([shoulder.slice(a,b),flank.slice(a,b)],look,{flip:sign>0})
      }
      const bezel=sideRows.slice(5,12)
      k.skin([bezel.map(([y,,w])=>front(y,sign*w,.017)),bezel.map(([y,x])=>front(y,sign*x,.009))],frame,{flip:sign>0})
    }
    // A compact amber matrix in the same instanced cab mesh. Read from -Z,
    // positive local x is on the left. Keep the rear marker board unlit.
    k.box(1.36,.183,.035,.012,seal,0,3.163,-8.727)
    if(cab==='front') {
      const amber:Look={color:0xffae36,rough:.45,glow:1.3}
      const metro=[[17,27,21,17,17],[31,16,30,16,31],[31,4,4,4,4],[30,17,30,18,17],[14,17,17,17,14]]
      for(const [letter,rows] of metro.entries())for(const [row,bits] of rows.entries())for(let j=0;j<5;j++) {
        if(bits & (16>>j))k.box(.024,.019,.009,0,amber,(14-letter*6-j)*.031,3.163+(2-row)*.025,-8.748)
      }
    }
    k.box(.86,.43,.075,.035,frame,0,.937,-8.635)
    k.box(.43,.136,.24,.028,roof,0,.916,-8.74)
    // A recessed windscreen gasket, screen demister and lower skirt seam
    // give the cab a physical edge instead of a single painted black patch.
    for (const s of [-1,1]) {
      k.rod(front(2.17,s*.94,.055),front(2.28,s*1.13,.055),.025,seal,8)
      k.rod(front(2.28,s*1.13,.055),front(2.90,s*1.10,.055),.025,seal,8)
      k.rod(front(2.90,s*1.10,.055),front(3.025,s*.91,.055),.025,seal,8)
      k.rod(front(.79,s*.37,.025),front(.79,s*1.13,.025),.012,seal,6)
      k.disc(.022,roof,front(.91,s*.55,.052),[s*.08,0,-1],10)
    }
    k.rod(front(3.025,-.91,.055),front(3.025,.91,.055),.025,seal,8)
    k.rod(front(2.17,-.94,.055),front(2.17,.94,.055),.026,seal,8)
    // Centre windscreen pillar and nose seam.
    k.rod(front(2.19,0,.052),front(3.02,0,.052),.021,seal,8)
    k.rod(front(.72,0,.02),front(2.1,0,.028),.016,seal,6)
    // Coupler head, compressed air hoses and the socket below the cab.
    k.box(.31,.20,.34,.025,frame,0,.90,-8.87)
    k.box(.22,.14,.10,.02,roof,0,.91,-9.055)
    for(const s of [-1,1]) {
      k.rod([s*.23,.90,-8.71],[s*.24,.77,-8.88],.023,seal,8)
      k.rod([s*.24,.77,-8.88],[s*.16,.78,-9.02],.023,seal,8)
    }
    k.both(f=>{
      const [x,y,z]=front(1.905,1.01,.034)
      f.box(.37,.24,.056,.028,frame,x,y,z,0,-.27)
      // Stepped metal bezel around a recessed lamp lens.
      f.disc(.123,roof,front(1.905,1.07,.058),[.26,0,-1],20)
      f.disc(.108,seal,front(1.905,1.07,.067),[.26,0,-1],20)
      f.disc(.084,cab==='front'?tube:{...tube,color:0xe6172f,glow:2.2},front(1.905,1.07,.073),[.26,0,-1],16)
      f.disc(.047,{...glass,color:0x8c9393},front(1.905,.885,.067),[.24,0,-1],12)
      // Amber marker lamp outboard of the headlamp cluster.
      f.disc(.034,{color:0xd98a2e,rough:.35,glow:.9},front(1.905,1.31,.05),[.3,0,-1],12)
      f.rod(front(2.22,.52,.082),front(2.91,.88,.084),.019,seal,6)
      f.rod(front(2.91,.86,.089),front(2.58,.88,.089),.012,roof,6)
      for(let i=0;i<5;i++)f.box(.254,.024,.021,.005,seal,1.03,.916+i*.044,-8.641)
    })
  }
  return k.done(false)
}

/** One sliding leaf. Rotate the opposite side by pi in the train batch. */
export function metroDoor(colour:number) {
  const k=new Form(.64), width=.724
  k.box(.07,1.0,width,.018,shell,0,1.53,0)
  k.box(.077,.255,width,.018,{ color:colour, enamel:true, rough:.34 },0,1.6425,0)
  k.box(.07,.295,width,.014,shell,0,2.949,0)
  for(const side of [-1,1])k.box(.078,.91,.118,.016,shell,0,2.438,side*.30)
  k.box(.034,.744,.482,.017,glass,.007,2.448,0)
  k.box(.016,.16,.031,.006,frame,.048,2.041,-.287)
  k.box(.014,.081,.068,.009,roof,.049,1.262,.18)
  return k.done(false)
}

export function metroAxle() {
  const k=new Form(.66)
  k.rod([-.88,.362,0],[.88,.362,0],.073,roof,10)
  for(const s of [-1,1]) {
    k.rod([s*.648,.362,0],[s*.793,.362,0],.366,frame,24,.366,false)
    k.disc(.303,roof,[s*.796,.362,0],[s,0,0],22)
    k.disc(.108,frame,[s*.804,.362,0],[s,0,0],16)
    for(let i=0;i<5;i++) {
      const a=i*Math.PI*2/5
      k.disc(.022,shell,[s*.81,.362+.065*Math.sin(a),.065*Math.cos(a)],[s,0,0],8)
    }
  }
  return k.done(false).translate(0,-.362,0)
}
