import * as THREE from 'three'
import { Form, type Look, type V3 } from './vehicles/form'
import type { MetroStation, Sign } from '../world/types'
import { metroFixtures, metroPlatform } from '../world/materials'
import { stationProfileFor, type StationProfile } from './metro-station-profile'

const steel: Look = { color:0x5d686b, surf:'galvanized-steel' }
const dark: Look = { color:0x2f3437, surf:'dark-steel' }
const buff: Look = { color:0xcdc6b8 }
const tread: Look = { color:0xc2a237, surf:'tactile-yellow' }

export function metroStation(site: MetroStation, country = '', region = '', profile?: StationProfile) {
  const prof = profile ?? stationProfileFor(country || 'us', region)
  const concrete: Look = { color:prof.columnColour, surf:'station-concrete' }
  const roof: Look = { color:prof.roofColour, surf:'galvanized-steel' }, fascia: Look = { color:prof.fasciaColour, surf:'dark-steel' }
  const {half,y,name,heading,x,z}=site, edge=(half || 0)+1.58, outer=edge+3.46
  const group=new THREE.Group(), structure=new Form(.65), fixtures=new Form(.6), lights=new Form(.65), boards=new Form(.6)
  group.name=`Metro station: ${name}`
  group.position.set(x,y+.017,z);group.rotation.y=-heading
  const signs: Sign[]=[]
  const lampLocations: THREE.Vector3[]=[]
  const sides=half?[-1,1]:[1]
  const canopyWidth=outer-edge+1.32
  const canopyHeight=(d:number)=>{
    const t=Math.max(0,Math.min(1,d/canopyWidth)), r=prof.roofRise
    switch(prof.roofStyle) {
      case 'flat': return 4.93+r*.15
      case 'mono': return 4.93+r*(1-t)
      case 'barrel': return 4.93+r*Math.sin(t*Math.PI)
      case 'gable': return 4.93+r*(1-Math.abs(t-.5)*2)
      case 'sawtooth': { const f=(t*3)%1; return 4.93+r*(f<.8?f/.8:1-(f-.8)/.2*.6) }
      default: return 4.93+r*Math.sin(t*Math.PI*2/3)
    }
  }
  const bay=prof.baySpacing, bays=Math.floor(30/bay)
  for(const s of sides) {
    const side=s*outer, mid=s*(edge+outer)/2
    // Platform slab, polished stone panels, service duct, warning line and tactile studs.
    structure.box(outer-edge,1.12,64,.06,concrete,mid,.39,0)
    structure.box(.27,.44,64,.035,fascia,s*(outer-.08),.5,0)
    if(prof.plinthBand) structure.box(.03,.3,63.9,.004,{color:0x33373b, surf:'dark-steel'},s*(edge+.015),.72,0)
    for(let i=0;i<32;i++) for(let j=0;j<4;j++) {
      const shade = ((i*11+j*7)%7)*0x020202
      structure.box(.861,.047,1.992,0,{ color:0x988f83+shade, surf:'station-stone' },s*(edge+(j+.5)*.865),.951,-31+i*2)
    }
    structure.box(.40,.022,63.9,.005,tread,s*(edge+.32),.988,0)
    structure.box(.075,.019,63.9,.005,{color:0xe9ddd0},s*(edge+.085),.985,0)
    // Low-profile tactile bumps, grouped into one mesh instead of one object per stud.
    const stud=new THREE.SphereGeometry(1,5,3,0,Math.PI*2,0,Math.PI/2).scale(.024,.009,.024)
    const at=new THREE.Matrix4()
    for(let i=0;i<456;i++)for(let j=0;j<3;j++) structure.add(stud,tread,at.makeTranslation(s*(edge+.204+j*.115),.999,-31.85+.14*i))
    stud.dispose()
    for(let i=-bays;i<=bays;i++) {
      const dz=i*bay, col=s*(outer-.51)
      structure.box(prof.columnWidth,3.43,.67,.085,concrete,col,2.685,dz)
      if(prof.columnFlare) {
        structure.box(prof.columnWidth*1.75,.52,.95,.16,concrete,col,4.18,dz)
        structure.box(prof.columnWidth*1.3,.3,.82,.1,concrete,col,1.1,dz)
      }
      if(prof.drains) {
        fixtures.rod([col-s*(prof.columnWidth/2+.07),4.82,dz+bay*.3],[col-s*(prof.columnWidth/2+.07),1.02,dz+bay*.3],.034,dark,7)
        fixtures.box(.16,.34,.16,.02,dark,col-s*(prof.columnWidth/2+.07),1.12,dz+bay*.3)
      }
      // V-brackets splay under the lightweight canopy like the reference station.
      for (const shift of [-1,1]) {
        fixtures.rod([col,3.68,dz],[col-s*.65,4.91,dz+shift*1.41],.095,steel,7)
        fixtures.rod([col,3.42,dz],[col-s*2.7,5.22,dz+shift*.13],.073,steel,7)
      }
      const arch=Array.from({length:9},(_,j):V3=>[s*(outer+.25-j*canopyWidth/8),canopyHeight(j*canopyWidth/8)-.115,dz])
      fixtures.tube(arch,.061,steel,14,7)
      const lower=arch.map(([x,y,z]):V3=>[x,y-.35,z])
      fixtures.tube(lower,.036,steel,14,6)
      for(let j=0;j<arch.length-1;j++) fixtures.rod(j%2?arch[j]:lower[j],j%2?lower[j+1]:arch[j+1],.026,steel,6)
      fixtures.box(.16,.18,1.38,.023,fascia,mid,4.76,dz)
      lights.box(.10,.038,1.32,.014,buff,mid,4.65,dz)
      if(i%2===0)lampLocations.push(new THREE.Vector3(mid,4.56,dz))
      if(i===-3 || i===3 || i===-1 || i===1) {
        // Put benches in the open part of the bay, clear of the support and drain.
        const seat=s*(outer-.74), seatZ=dz-Math.sign(i)*bay*.5
        if(prof.benchStyle==='perch') {
          fixtures.box(.3,.07,1.72,.03,steel,seat,1.34,seatZ)
          fixtures.box(.34,.05,1.72,.02,steel,seat+s*.06,1.72,seatZ,0,0,-s*.5)
          for(const q of [-.7,.7]) fixtures.rod([seat+s*.1,1,seatZ+q],[seat+s*.1,1.72,seatZ+q],.04,steel,8)
        } else if(prof.benchStyle==='moulded') {
          fixtures.box(.52,.09,1.72,.045,roof,seat,1.42,seatZ)
          fixtures.box(.07,.52,1.72,.045,roof,seat+s*.26,1.68,seatZ,0,0,-s*.16)
          for(const q of [-.68,.68]) fixtures.box(.4,.42,.07,.03,fascia,seat,1.2,seatZ+q)
        } else {
          for(let q=-1;q<=1;q++) {
            fixtures.box(.49,.062,.51,.027,roof,seat,1.45,seatZ+q*.56)
            fixtures.box(.055,.41,.51,.026,roof,seat+s*.234,1.66,seatZ+q*.56,0,0,-s*.18)
            if(q!==0)fixtures.rod([seat,1,seatZ+.56*q],[seat,1.45,seatZ+.56*q],.044,dark,8)
          }
        }
        fixtures.box(.10,.09,1.54,.014,dark,seat,1.36,seatZ)
        fixtures.box(.39,.89,.34,.026,fascia,seat,1.45,seatZ+1.33)
        fixtures.box(.41,.058,.36,.016,steel,seat,1.9,seatZ+1.33)
        fixtures.box(.02,.15,.23,.008,dark,seat-s*.196,1.75,seatZ+1.33)
      }
      if(i%3===0) {
        const boardZ=dz+.17
        boards.box(2.06,.73,.108,.022,{color:0x151f34},mid,3.98,boardZ)
        boards.box(2.04,.051,.114,.004,{color:prof.signColour},mid,4.311,boardZ)
        for(const zDir of [-1,1]) {
          const face={x:mid,z:boardZ+zDir*.056,nx:0,nz:zDir,max:1.92,tint:0}
          if(name)signs.push({...face,y:4.133,text:name,ink:'#fff8eb',h:.31})
          const arrow=zDir*s>0?'→':'←'
          signs.push({...face,y:name?3.823:3.98,text:`${prof.platformLabel} ${s===1?2:1}   ·   ${prof.exitLabel} ${arrow}`,ink:'#ffda91',h:.27})
        }
        for(const x of [mid-.71,mid+.71])fixtures.rod([x,4.34,boardZ],[x,canopyHeight(outer+.25-s*x),boardZ],.019,dark,7)
      }
    }
    // Standing-seam roof, raised over the edge rather than a solid enclosure.
    for(let j=0;j<22;j++) {
      const a=j*canopyWidth/22,b=(j+1)*canopyWidth/22
      const pitch=Math.atan2(canopyHeight(b)-canopyHeight(a),b-a)
      structure.box((b-a)/Math.cos(pitch)+.008,.052,62,.006,roof,s*(outer+.25-(a+b)/2),(canopyHeight(a)+canopyHeight(b))/2,0,0,0,-s*pitch)
      fixtures.box(.028,.092,62,.009,steel,s*(outer+.25-a),canopyHeight(a)-.064,0)
    }
    fixtures.box(.21,.17,62,.03,fascia,s*(outer+.235),4.93,0)
    for(const z0 of [-31.9,31.9]) {
      fixtures.box(outer-edge,.10,.079,.014,steel,mid,2.09,z0)
      for(const q of [edge+.12,(edge+outer)/2,outer-.16])fixtures.box(.061,1.11,.072,.012,steel,s*q,1.53,z0)
    }
    for(let i=-10;i<=10;i++) {
      fixtures.box(.055,1.85,.075,.009,steel,side,1.97,i*2.96)
      fixtures.box(.04,.77,2.887,.006,fascia,side,1.405,i*2.96+1.48)
    }
    fixtures.box(.062,.066,61,.021,roof,side,2.07,0)
    // Leave the glazing translucent and keep its bottom bar high enough to see the city.
    if(prof.glazing) {
      const glass=new THREE.Mesh(new THREE.BoxGeometry(.024,1.10,61),new THREE.MeshPhysicalMaterial({color:0x7f9a9e,metalness:.18,roughness:.16,clearcoat:1,transparent:true,opacity:.22,depthWrite:false}))
      glass.position.set(side,2.32,0);glass.userData.own=true;group.add(glass)
    }
    if(name) {
      boards.box(.13,.74,6.20,.04,{color:prof.signColour},s*(outer-.039),2.20,-2)
      signs.push({x:s*(outer-.11),y:2.20,z:-2,nx:-s,nz:0,text:name,ink:'#fff8ec',h:.61,max:5.95,tint:0})
    }
    if(y>3) {
      // An under-deck landing and stair flight, separated from the running surface.
      const stairX=s*(outer+1.00), top=.95, base=-y+.08, count=Math.ceil((top-base)/.165), start=30.2
      const stairWidth=1.94, run=.30
      structure.box(2.07,.42,3.64,.045,concrete,stairX,top-.21,start-1.6)
      for(let i=0;i<count;i++) {
        const h=top-(top-base)*(i+.5)/count
        structure.box(stairWidth,.207,run+.009,.012,concrete,stairX,h-.102,start+i*run)
        fixtures.box(stairWidth-.075,.017,.024,.002,tread,stairX,h+.008,start+i*run+.12)
      }
      for(const a of [-1,1]) {
        const w=stairX+a*.93
        fixtures.rod([w,top+1.02,start-.14],[w,base+1.02,start+count*run],.043,steel,8)
        for(let i=0;i<count;i+=6)fixtures.box(.05,1.06,.048,.008,steel,w,top-.165*i+.51,start+i*run)
      }
      for(const dz of [-24,0,24]) {
        structure.box(1.35,y-1.1,1.55,.18,concrete,s*(outer-1.01),-y/2-.63,dz)
        structure.box(2.20,1.01,2.27,.14,concrete,s*(outer-1.01),-.85,dz)
      }
    }
  }
  const baked=(form:Form, material:THREE.Material, cast:boolean)=>{
    const mesh=new THREE.Mesh(form.done(false),material);mesh.castShadow=cast;mesh.receiveShadow=cast;group.add(mesh)
    mesh.renderOrder=20
    mesh.userData.own=material!==metroPlatform && material!==metroFixtures
  }
  baked(structure,metroPlatform,true)
  baked(fixtures,metroFixtures,true)
  baked(lights,new THREE.MeshBasicMaterial({color:new THREE.Color(1.7,1.58,1.38),toneMapped:true}),false)
  baked(boards,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48}),false)
  group.userData.stationSigns=signs
  group.userData.lamps=lampLocations.map(p=>p.applyAxisAngle(THREE.Object3D.DEFAULT_UP,-heading).add(group.position))
  return group
}
