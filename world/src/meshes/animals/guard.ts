import * as THREE from 'three'
import guardUrl from '../../textures/guard.webp?inline'
import { image } from '../../textures/load'

/** One linear, mipmapped guard hair field for the herd and library animals. */
export const guardMap = { value: null as THREE.Texture | null }
export async function loadGuard(make: () => THREE.Texture) {
  const tile = make()
  tile.image = await image(guardUrl)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.minFilter = THREE.LinearMipmapLinearFilter
  tile.anisotropy = 4
  tile.needsUpdate = true
  guardMap.value = tile
}

// Across, up, forward in bind metres. At the shoulders the coat flows back
// and down; below the knee it falls vertically. Blend two *samples* there:
// rotating the coordinates themselves would stretch and reverse the hairs.
export const GUARD = /* glsl */ `
  uniform sampler2D uGuard;
  float guardHair(vec3 p, vec3 n, float fall) {
    vec3 w = pow(abs(n), vec3(4.));
    w /= max(.0001,w.x+w.y+w.z);
    vec3 q = p + .009*sin(15.*p.yzx + 1.4*sin(4.2*p.zxy));
    vec2 side = vec2(q.y-.39*q.z, q.z+.39*q.y);
    float flank = texture2D(uGuard,side).r;
    float leg = texture2D(uGuard,q.zy).r;
    float chest = texture2D(uGuard,q.xy).r;
    float back = texture2D(uGuard,q.xz).r;
    // Break up broad clumps with much finer, parallel streaks. Keep both
    // frequencies mipmapped; the fine strokes average away at distance.
    vec2 scale = vec2(2.42,1.56);
    float grain = mix(texture2D(uGuard,side*scale+.23).r,texture2D(uGuard,q.zy*scale+.23).r,fall);
    return .69*(dot(w,vec3(mix(flank,leg,fall),back,chest)) - .498)
      + .42*w.x*(grain-.498);
  }
  // Convert height to a slope on the actual animated surface. The bound
  // keeps hair at grazing angles from turning a highlight inside out.
  vec3 guardSlope(vec3 n, vec3 dx, vec3 dy, vec2 dh) {
    vec3 r = cross(dy,n), s = cross(n,dx);
    float det = dot(dx,r);
    vec3 g = r*dh.x + s*dh.y;
    return g * det / max(det*det + 2.8*dot(g,g), 1.e-24);
  }`
