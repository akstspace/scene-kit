// Standalone, offline product views for the destination catalogue. The small
// viewer uses the same server and GLTF loader as the stage, with no street,
// cast or map tiles. Keep just one decoded model and one shadow map alive.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launch, serve, watchShaders, checkShaders } from '../../kit/stage.mjs'
import { destinations } from './recipes.mjs'

const [out,...ids]=process.argv.slice(2)
if(!out) throw Error('Usage: node tools/landmarks/gallery.mjs output-directory [id ...]')
const selected=ids.length?ids:Object.keys(destinations)
for(const id of selected)if(!Object.hasOwn(destinations,id))throw Error(`Unknown destination: ${id}`)
mkdirSync(out,{recursive:true})
const server=await serve()
let browser
try {
  browser=await launch()
  const page=await browser.newPage({viewport:{width:480,height:360}})
  watchShaders(page,'gallery')
  await page.goto(`${server.url}/library/index.json`)
  await page.setContent('<body style="margin:0"><canvas></canvas></body>')
  await page.evaluate(async polished=>{
    const T=await import('/three/build/three.module.js')
    const {GLTFLoader}=await import('/three/examples/jsm/loaders/GLTFLoader.js')
    const r=new T.WebGLRenderer({antialias:true,canvas:document.querySelector('canvas'),preserveDrawingBuffer:true})
    r.setSize(480,360);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.ACESFilmicToneMapping
    const scene=new T.Scene(), sky=new T.HemisphereLight(0xdfefff,0xc0ad96,.92), sun=new T.DirectionalLight(0xffedd5,3.25)
    // Keep an environment for polished glass and metal. Only the transport
    // batch needs the extra cube texture and its prefilter pass.
    if (polished) {
      const {RoomEnvironment}=await import('/three/examples/jsm/environments/RoomEnvironment.js')
      const pmrem=new T.PMREMGenerator(r), room=new RoomEnvironment()
      scene.environment=pmrem.fromScene(room,.05).texture; scene.environmentIntensity=.34
      room.dispose(); pmrem.dispose()
    }
    scene.background=new T.Color(0xe9e6df)
    scene.add(sun,sun.target,sky);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
    const floor=new T.Mesh(new T.PlaneGeometry(10,10).rotateX(-Math.PI/2),new T.ShadowMaterial({opacity:.26}))
    floor.receiveShadow=true;scene.add(floor)
    const camera=new T.PerspectiveCamera(33,4/3), loader=new GLTFLoader()
    window.view=async({id,angle,elevation,nature})=>{
      const {scene:root}=await loader.loadAsync(`/models/landmarks/${id}.glb`)
      root.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true})
      const box=new T.Box3().setFromObject(root), size=box.getSize(new T.Vector3()), center=box.getCenter(new T.Vector3())
      const radius=.5*size.length()
      root.position.sub(center);scene.add(root)
      floor.position.y=-size.y/2-.0002*radius;floor.scale.setScalar(radius)
      // Grazing light and a cooler backdrop keep pale ridges legible.
      scene.background.setHex(nature?0xb8cdda:0xe9e6df)
      r.toneMappingExposure=nature ? .82 : 1
      sky.intensity=nature ? 1.46 : .92
      scene.environmentIntensity=nature ? 0 : .34
      sun.position.set(2.6,nature ? 1.68 : 2.4,.84).multiplyScalar(radius)
      Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1*radius,far:6*radius})
      sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.001*radius
      const a=angle*Math.PI/180, e=elevation*Math.PI/180
      camera.position.set(-Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e))
      camera.lookAt(0,0,0);camera.updateMatrixWorld()
      // Fit the projected vertices, so an airliner's wing or a spire doesn't
      // cost the same empty border as a solid cuboid of the full dimensions.
      const v=new T.Vector3(), inv=camera.quaternion.clone().invert(), slope=Math.tan(camera.fov*Math.PI/360)
      let distance=radius
      root.updateMatrixWorld(true)
      root.traverse(o=>{
        if(!o.isMesh)return
        const p=o.geometry.attributes.position
        for(let i=0;i<p.count;i++) {
          v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyQuaternion(inv)
          distance=Math.max(distance,v.z+Math.max(Math.abs(v.x)/camera.aspect,Math.abs(v.y))/(slope*.89))
        }
      })
      camera.position.multiplyScalar(distance);camera.near=.01*radius;camera.far=distance+radius*8;camera.updateProjectionMatrix()
      r.render(scene,camera)
      if(r.getContext().isContextLost())throw Error('Lost renderer context')
      const jpg=r.domElement.toDataURL('image/jpeg',.88).split(',')[1]
      root.removeFromParent()
      const textures=new Set()
      root.traverse(o=>{
        if(!o.isMesh)return
        for(const m of [o.material].flat()){
          for(const t of Object.values(m))if(t?.isTexture)textures.add(t)
          m.dispose()
        }
        o.geometry.dispose()
      })
      for(const t of textures){ t.dispose(); t.image?.close?.() }
      return jpg
    }
  },selected.some(id=>destinations[id].category!=='nature'))
  for(const id of selected) {
    const {angle=15,elevation=17}=destinations[id].view??{}
    const jpg=await page.evaluate(opts=>window.view(opts),{id,angle,elevation,nature:destinations[id].category==='nature'})
    checkShaders(page)
    writeFileSync(join(out,`${id}.jpg`),Buffer.from(jpg,'base64'))
    console.log(id)
  }
} finally { await browser?.close();server.close() }
