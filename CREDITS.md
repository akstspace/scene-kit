# Credits and redistribution

Scene Kit's source code is distributed under the [MIT license](LICENSE). Keep the copyright notices with copies. Third-party components retain their own licenses.

## Stage and data

- [Three.js](https://threejs.org/), Earcut, Mapbox Vector Tile and Point Geometry, Pbf and Protocol Buffers Schema: see the [bundled notices](licenses/). The stage uses Overpass and Overpass Mono under the SIL Open Font License. Rapier is distributed under Apache-2.0.
- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) supplies public-domain boundary data for country selection.
- Mapped streets use [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). Keep attribution visible in the result. OpenStreetMap data is licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Street data is fetched on demand. Check the service terms before large jobs.
- Playwright, Chromium and the platform-specific FFmpeg and FFprobe executables are installed separately. Their terms apply when redistributing those programs.

## Library

- [Poly Haven](https://polyhaven.com/license) — CC0 models and surface materials, including street furniture, the armchair, the covered car and the utilities in `models/`. Some images have been resized, renamed or stripped of authoring metadata.
- [Quaternius](https://quaternius.com/packs/ultimateanimatedanimals.html) — Ultimate Animated Animal Pack and [Farm Animal Pack](https://poly.pizza/bundle/Farm-Animal-Pack-1kUvRTPLzT), CC0. The animal files are named for their library IDs.
- `world/src/textures/guard.webp` is an original AI-generated guard hair study processed into a seamless linear data map. Its 1024² luminance samples have mean 127 and standard deviation 38 in bytes.
- **AI-generated transit materials:** the ten repeating base surfaces added for metro stations, tunnels, trains and track (`station-stone`, `station-concrete`, `tunnel-lining`, `tactile-yellow`, `galvanized-steel`, `dark-steel`, `train-shell`, `train-seat`, `train-floor`, `concrete-sleeper`) were created from text with OpenAI's image generation in Codex, then resized, converted to 1024² WebP and stripped of authoring metadata. They contain no third-party imagery. See the [output ownership terms](https://openai.com/policies/terms-of-use/#content) and [service terms](https://openai.com/policies/service-terms/); to the extent rights apply, they are included under the [project MIT license](LICENSE).
- The [portrait notes](world/src/textures/portrait/README.md) and [human surface notes](world/src/textures/HUMAN-SURFACES.md) describe generated detail maps, calibration and fictional character work. Landmark recipes are in `tools/landmarks/`.
- **AI-generated vehicle effects:** akstspace and contributors created the [vehicle bank](kit/library/vehicle-audio/index.json) for Scene Kit using [OpenAI Sound in Codex](https://help.openai.com/en/articles/20001764-generating-sound-in-chatgpt-and-codex). The 69 motion clips (including open-air and tunnel metro loops) and 12 signals were generated from text, without third-party samples or personal recordings. They were trimmed, levelled and converted to mono 44.1 kHz FLAC. See the [output ownership terms](https://openai.com/policies/terms-of-use/#content) and [service terms](https://openai.com/policies/service-terms/). To the extent rights apply, these effects are included under the [project MIT license](LICENSE), which allows modification and redistribution with the copyright and permission notice.
- The [sound effect index](kit/library/sfx/index.json) identifies the library clips by purpose and duration. It does not contain individual source licenses. The same limitation applies to some legacy textures. Verify provenance before repackaging individual assets as a separate library.

For new assets, record the source, creator, redistribution and modification terms, and any required attribution. Keep user-owned films, reference media and recordings in private production folders.
