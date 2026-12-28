import { CAR_LIGHT } from './road'

/** Quarter-resolution linear HDR scattering. Prepend render.ts's DEPTH helpers. */
export const VOLUME = /* glsl */ `
  varying vec2 vUv;
  uniform mat4 uCameraWorld;
  uniform vec3 uSunDir, uSunCol, uSun;
  uniform float uNight, uVolume, uFogDensity, uAspect, uRain;
  ${CAR_LIGHT}
  uniform vec4 uBeamPos[4];
  uniform vec3 uBeamCol[4];
  uniform int uBeamCount;

  // At fraction f towards the projected sun, a sample at axial depth z
  // casts its light ray through depth z/(1-f). Share each depth fetch
  // across eight camera-ray samples. Fade the inferred blocker thickness
  // since the depth buffer has no information about its back face.
  vec4 blocker(vec4 z, float f, float surface) {
    vec4 gap = z / (1. - f) - surface;
    float width = 3. + .14 * surface;
    return smoothstep(.02, .08 * width, gap) * (1. - smoothstep(width, 2. * width, gap));
  }

  float sunlight(vec3 ray, float axial, float distanceLimit) {
    vec2 delta = uSun.xy - vUv;
    float fade = 1. - smoothstep(.7, 1.35, length(delta * vec2(uAspect, 1.)));
    float day = min(uSun.z, 1. - uNight) * fade;
    if (day <= 0.) return 0.;

    float ds = min(distanceLimit, 160.) / 8.;
    vec4 t = vec4(.5, 1.5, 2.5, 3.5) * ds;
    vec4 nearZ = t * axial, farZ = nearZ + 4. * ds * axial;
    vec4 a = vec4(0.), b = vec4(0.);
    for (int i = 0; i < 24; ++i) {
      float f = (float(i) + .5) / 24.;
      vec2 uv = vUv + delta * f;
      if (any(greaterThan(abs(uv - .5), vec2(.5)))) break;
      float surface = -viewZ(uv);
      if (surface >= .995 * uClip.y) continue;
      a = max(a, blocker(nearZ, f, surface));
      b = max(b, blocker(farZ, f, surface));
    }
    // Beer-Lambert weights for the visible fraction of each interval.
    float tau = uFogDensity * ds;
    vec4 weight = exp(-tau * vec4(0., 1., 2., 3.)) * (1. - exp(-tau));
    float lit = dot(weight, (1. - a) + (1. - b) * exp(-4. * tau));
    float mu = clamp(dot(ray, uSunDir), 0., 1.);
    float phase = pow(.09 / (1.49 - 1.4 * mu), 1.5);
    return day * lit * (.045 + .85 * phase);
  }

  float pointScatter(vec3 ray, float distanceLimit, vec4 beam) {
    vec3 light = beam.xyz - uCameraWorld[3].xyz;
    float along = dot(ray, light);
    vec3 radial = light - along * ray;
    float r2 = dot(radial, radial), range2 = beam.w * beam.w;
    if (beam.w <= 0. || r2 >= range2) return 0.;
    float halfChord = sqrt(range2 - r2);
    float lo = max(0., along - halfChord), hi = min(distanceLimit, along + halfChord);
    if (hi <= lo) return 0.;

    // Suppress halos from lamps hidden behind opaque geometry. Fade this
    // estimate at viewport edges so nearby offscreen lights still contribute.
    vec3 p = light * mat3(uCameraWorld);
    float visible = 1.;
    if (-p.z > uClip.x) {
      vec2 ndc = p.xy / (-p.z * uK);
      float edge = max(abs(ndc.x), abs(ndc.y));
      if (edge < 1.) {
        float gap = viewZ(.5 + .5 * ndc) - p.z;
        visible -= (1. - smoothstep(.9, 1., edge)) * smoothstep(.2, 1., gap);
      }
    }

    // Exact softened inverse-square integral over the clipped chord.
    // Approximate range falloff and transmittance at closest approach.
    float radius = sqrt(r2 + .09);
    float integral = (atan((hi - along) / radius) - atan((lo - along) / radius)) / radius;
    float closest = clamp(along, lo, hi);
    float offset = closest - along;
    float q = (r2 + offset * offset) / range2;
    float falloff = max(0., 1. - q * q);
    // The reflector on a street fixture throws most light downwards.
    vec3 incoming = light - closest * ray;
    float below = smoothstep(-.25,.84,incoming.y / radius);
    float mist = uFogDensity + uRain * (.001 + .007 * below);
    return visible * integral * falloff * falloff * .07957747 * mist
         * exp(-uFogDensity * (closest + sqrt(r2 + offset * offset)));
  }

  // Integrate along the view ray up to the first visible surface. Sampling
  // equal angles about the light gives fine steps through the narrow throat
  // and progressively longer ones as the inverse-square intensity falls off.
  float shaft(int i, vec3 ray, float limit) {
    vec3 origin = uCameraWorld[3].xyz - uCarPos[i].xyz;
    vec3 axis = uCarDir[i].xyz;
    float along = -dot(origin,ray), range = uCarPos[i].w;
    vec3 radial = origin + along * ray;
    float r2 = dot(radial,radial);
    if (r2 >= range * range) return 0.;
    float extent = sqrt(range * range - r2);
    float lo = max(0.,along - extent), hi = min(limit,along + extent);
    float rate = dot(axis,ray), start = dot(axis,origin);
    if (rate < -.0001) hi = min(hi,-start/rate);
    if (rate > .0001) lo = max(lo,-start/rate);
    if (hi <= lo) return 0.;
    float r = sqrt(r2 + .12);
    float a = atan((lo-along)/r), b = atan((hi-along)/r);
    float stepAngle = (b-a)/14., sum = 0.;
    for (int j=0; j<14; ++j) {
      float t = r * tan(a + (float(j)+.5)*stepAngle);
      vec3 delta = radial + t * ray;
      float d2 = r2 + t*t;
      float flux = carLight(i,delta,d2);
      if (flux > 0.) {
        float mu = max(0.,-t * inversesqrt(d2+.001));
        // The narrow lobe lights mist close to the axis. At grazing angles
        // retain enough side scatter to resolve both shafts in profile.
        float cosine = dot(delta,axis) * inversesqrt(d2+.0001);
        float core = smoothstep(.925,.998,cosine);
        float phase = (.13 + .20 * pow(mu,8.)) * (.048 + .952 * core*core);
        float transmission = exp(-uFogDensity * (along+t + sqrt(d2)));
        sum += flux * (d2+.12) * phase * transmission;
      }
    }
    return sum * stepAngle / r * (uFogDensity + .007 * uRain);
  }

  void main() {
    gl_FragColor = vec4(0.);
    if (uVolume <= 0. || (uFogDensity <= 0. && uRain <= 0.)) return;
    vec3 p = viewAt(vUv);
    float distanceLimit = length(p);
    vec3 ray = mat3(uCameraWorld) * (p / distanceLimit);
    vec3 light = uSunCol * sunlight(ray, -p.z / distanceLimit, distanceLimit);
    for (int i = 0; i < 4; ++i) {
      if (i >= uBeamCount) break;
      light += uBeamCol[i] * pointScatter(ray, distanceLimit, uBeamPos[i]);
    }
    for (int i = 0; i < uCarN; ++i) light += uCarCol[i] * shaft(i,ray,distanceLimit);
    gl_FragColor = vec4(light * uVolume, distanceLimit);
  }
`
