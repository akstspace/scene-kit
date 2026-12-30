# Scene Kit

Script a 3D film in JavaScript and render it locally to MP4 with Chromium, WebGL2 and FFmpeg. Use a studio set or generate a street from map data. The stage includes actors, vehicles, weather, lighting and shot-local physics. Mapped scenes are procedural interpretations of streets.

## First take

Use Node.js 22.19+ or 24, npm and a Chromium-compatible system. The stage is prebuilt. The following commands use a POSIX shell and a separate working directory for your films.

```sh
git clone https://github.com/akstspace/scene-kit.git
cd scene-kit
npm ci
npx playwright install chromium --only-shell
kit="$PWD/skills/story-3d-video/scripts/kit"
"$kit" doctor
"$kit" search 'bench' --limit 3
mkdir -p ../my-films && cd ../my-films
"$kit" new sample --template product
"$kit" check films/sample/film.mjs
"$kit" draft films/sample/film.mjs --jobs 1
```

Look in `films/sample/out/`. Edit the script, then use `render` in place of `draft` for the final take. Run `"$kit" help` for more commands. FFmpeg and FFprobe are resolved from PATH or platform-specific npm packages. Their install scripts set executable permissions on Unix. Image generation and online speech are optional.

For a first-person view on an outdoor set, set `umbrella: true, weather: 'storm'` on a film or shot. Use a wide lens to see the articulated grip, cuff and moving streams from the canopy. [Umbrella and rain controls](skills/story-3d-video/references/weather.md#first-person-umbrella)

## CPU rendering and repeat edits

```sh
"$kit" render films/sample/film.mjs --cpu auto --incremental
```

- `--cpu auto` checks WebGL2 readback and times a small shader on SwiftShader and any available Mesa lavapipe driver. It uses the fastest passing candidate for the film. The probe estimates performance on this computer. For consistent pixels across edits, pin `--cpu swiftshader` or `--cpu mesa`. Drivers can differ slightly in shading. Without `--cpu`, Chromium chooses its usual renderer.
- On Linux, install a trusted Mesa Vulkan driver with the system package manager or set `SCENE_KIT_LVP_ICD` to an absolute path to its lavapipe JSON manifest. Discovery also checks the user data directory under `.local/share/scene-kit/mesa/lvp.json` and the system Vulkan ICD directory. The kit never downloads drivers.
- CPU exports default to `--capture auto`. Bare studio frames go directly from WebGL to FFmpeg as RGB. Mapped shots, attribution, captions and overlays use composited PNGs. A late overlay restarts that shot in composited mode. Use `--capture png` for custom page styling or the original screenshot path. Size, frame rate and encoder settings stay the same. Drafts keep JPEG capture.
- Each worker keeps a browser and context between shots. The simulation starts on a fresh page for each take. Start with one worker on small machines.
- For a locked studio set, set `staticScene: true` **on the shot** only if all geometry, light, materials and shader inputs stay still. Avoid actors, physics, wind and animated surfaces. Eligible frames reuse the scene colour and depth while still running post-processing and overlays. Changes to the view, lens or lighting preset can cause a redraw. Moving or reflective sets should leave this off.
- `--incremental` stores encoded shots, simulation audio events and CPU selection in the film's private `out/.shot-cache/`. It remixes audio and assembles the final MP4 each time. Give each shot a unique literal ID in `export default { shots: [ ... ] }`. Changes to a shared helper, local asset, stage, render settings or another shot's rounded frame count invalidate affected entries. Generated shot lists can invalidate together.
- Use incremental mode with deterministic, independent shots in a dedicated folder without symlinks. It hashes the folder except `out/` and Git metadata. Use `--refresh` after changes to external dependencies, system fonts, cross-shot logic or the rendering environment. This rechecks CPU selection and rebuilds selected entries. Delete `out/.shot-cache/` to reclaim space.

## Privacy and trust

This repository is public. Work outside the checkout. Use a dedicated folder per film: the loopback server can serve files in that folder. Only run trusted film scripts (even `check` executes JavaScript) and trusted image commands (`SCENE_KIT_IMAGE` and `kit.json` can invoke a shell). Map searches and street renders can send locations to external services. Speech is off by default; approve the provider, script, voice and cost before enabling it. Read [AGENTS.md](AGENTS.md) before contributing.

## Directing and review

**[Build an original indoor or outdoor set](skills/story-3d-video/references/environments.md)** · [Starting templates](kit/templates) · [Camera and acting API](skills/story-3d-video/references/api.md)

**[Direct a performance](skills/story-3d-video/references/presets.md)** · [Review a take](skills/story-3d-video/references/shot-review.md) · [Review all 21 faces](tools/portrait-review.mjs) · [Animal motion inventory](world/src/meshes/animals/README.md)

**[Collisions, breakable props and water](skills/story-3d-video/references/physics.md)** · `node kit/kit.mjs physics sedan --json` · [Audit solver contacts](tools/physics-catalog-review.mjs) · [Render the asset library](tools/asset-review.mjs)

The director automatically registers catalog placements and actors after setup. Use `physics:false` on a shot to register only selected bodies, or on a placement to exclude it. `S.physics({sfx:.5})` enables material-specific collision sounds. Configure weather in `weather:{wind:1,wetness:.4}`. Outdoor grading adapts to sun height, weather and the surroundings; `effects:{locationGrade:0}` disables that adjustment. Explicit effect values take precedence.

Mapped films and custom sets with `lighting:'daylight'` share [outdoor lighting defaults](kit/exterior.json). The clock defaults to 16.58 solar hours. Exposure follows the sun through dusk and night. Set `effects:{sunRotation:0}` for the geographic sun direction or `exposure:'auto'` to meter the opening frame. [Lighting controls](skills/story-3d-video/references/api.md#lighting-and-reflections) · [Test a new exterior](tools/exterior-review.mjs)

Use `weather:'rainy'` on an outdoor shot. Add `weatherSound:.45` for matching ambience. Trigger local effects from actions with `S.sfx('door-latch')` or schedule them by time. Run `node kit/kit.mjs sfx step --json` to find footsteps and their lengths. [Weather and action sounds](skills/story-3d-video/references/weather.md) · [Sound library](kit/library/sfx/index.json)

Scene Kit builds viaducts, rail cuttings, stations and tunnels where the map provides suitable rail tags. Eligible metro tracks run three-car trains with seeded departures and station stops. Track types, stations and trains appear on the explorer minimap; press **M** near a platform or tunnel to look around. The explorer's **Weather** control also works there. [Metro filming controls and map limitations](skills/story-3d-video/references/api.md#mapped-metro)

Closed metro routes run continuous laps as long as the complete loop is loaded. On mapped streets, fuel points with room for a forecourt get pump islands and a canopy. Airport runways and taxiways use a separate pavement layer, so cars never route along a runway centreline.

### Destinations

`node kit/kit.mjs destinations` lists 218 mapped sights. Filter by subject or country, for example `destinations waterfall` or `destinations airport --where india`. The 110 landscapes include Everest, the Grand Canyon, Jog Falls, the Great Barrier Reef and the Sahara. The ten airport scenes include a terminal, jet bridges, a parked airliner and ground equipment.

```js
export default {
  place: 'mount-everest', hour: 9, crowd: 0, traffic: 0,
  shots: [{ id: 'summit', min: 5, frame(S, t) { S.vista('mount-everest', t * 1.5) } }],
}
```

`S.vista(id, angle = 0, zoom = 1)` frames the mapped model from its suggested viewpoint. Pass a placed object instead for an offline studio shot, e.g. `const pump = S.put('petrol-pump', 4, 0, {turn:180})` then `S.vista(pump)`. The other portable transport assets are `petrol-canopy`, `petrol-station`, `airport-terminal`, `airport-control-tower` and `passenger-jet`.

Natural sites are hand-shaped reliefs up to about 200 m across, with compressed distances and elevations. Airport scenes depict selected exterior features. Locations and bearings are approximate. The surrounding terrain stays flat, water and waterfall textures move with the film clock over fixed geometry, and the aircraft models have no flight dynamics. Mapped scenes require map tiles; the models and thumbnails work offline.

For [stereo vehicle sounds](skills/vehicle-audio/SKILL.md), set `vehicleSound:true` on a film or shot. The [bundled AI-generated effects](kit/library/vehicle-audio/index.json) cover 45 road vehicles, 22 boats, 12 horn or bell types and two metro environments. The listener follows the camera by default. Use `S.listenTo(actor)` to hear a pass from the pavement. Set `trafficHorns:false` to keep only the horns you cue with `S.horn`. Vehicle audio stays off unless enabled.

## Agent skills

| Skill | For |
| --- | --- |
| `skills/story-3d-video` | Films: streets anywhere in the world or a studio, wide, vertical, square |
| [`skills/vehicle-audio`](skills/vehicle-audio/SKILL.md) | Stereo road, boat and metro sounds, automatic traffic horns and timed cues |
| `skills/3d-assets` | Finding things: 512 models, including 226 landmark recipes, and 12 materials on this computer, searched with plain words |
| `skills/3d-characters` | People who stay the same in every shot and every film |
| `skills/3d-retexture` | New surfaces, logos and paint jobs for existing models |

The project exposes these skills via `.agents/skills`. For access from other projects, link the individual folders under `skills/` into your agent's skill directory and reload skills. Keep the checkout intact; each `scripts/kit` locates its own runtime.

## Development

From the repository root:

```sh
npm test                              # CLI, director and tools
npm ci --prefix world --ignore-scripts
npm run build                         # type checks, renderer tests, stage and bundles
node tools/verify-pictures.mjs         # compare built textures against their source
```

On memory-constrained machines, `KIT_TEST_LOCAL_URLS=1 npm run build` makes the Node renderer tests resolve WebP imports as local file URLs. This avoids copying the encoded images into every test worker. The production build still includes the full texture packs; run `node tools/verify-pictures.mjs` to verify them.

- `kit/`: the command, the director that runs in the page, search, checker, renderer. `kit/library/`: indexes and thumbnails
- `world/`: renderer source. `stage/`: built renderer. `models/`, `materials/`: library assets. `characters/`: fictional starter cast.
- `tools/build-library.mjs`: measure and photograph the stage's assets. Names come from `tools/words.txt` and the destination recipes.
- `tools/landmarks/`: offline recipes and shared textures. Keep these with the kit. The local server builds self-contained GLBs when requested, retaining up to 32 MiB for reuse. `node tools/landmarks/make.mjs tokyo-tower` exports a GLB to `models/landmarks/` for use in other software. Omit the ID to export all 226. To update placement run `node tools/landmarks/make.mjs --survey`, then `npm run build`. After editing destinations run `node tools/landmarks/catalog.mjs` for measurements and contact shapes, and `node tools/landmarks/gallery.mjs kit/library/thumbs [id ...]` for the catalogue views.
- `tools/asset-review.mjs`: capture lit studio contact sheets and framing checks in an output directory. For a small review use `node tools/asset-review.mjs --only sedan,crates,tree:oak --out out/review`.
- `kit/physics.mjs`: automatic per-shot physics for placed assets and actors. The local stage loads the pinned [Rapier 3D](https://rapier.rs/) WebAssembly module on demand. After updating, refresh dependencies with `npm ci`.
- `tools/physics-review.mjs`: run a collision twice in the stage, compare simulation results with and without skipped draws, and save sample frames for inspection.
- `tools/build-stage.sh`: tests `world/` and builds `stage/` from it. First run `npm ci --prefix world --ignore-scripts` from `scene-kit/`.
- `kit.json`: the command that turns a prompt into a PNG, for `kit texture --prompt`. Or set `SCENE_KIT_IMAGE`

## Credits and licensing

Scene Kit code is [MIT licensed](LICENSE). See [credits](CREDITS.md) and [third-party notices](licenses/) for dependencies and assets. Map data: [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) ([ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)), through OpenFreeMap and OpenMapTiles. Keep film credits visible.
