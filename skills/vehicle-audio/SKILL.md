---
name: vehicle-audio
description: Mix moving road traffic, bicycles, boats, horns and bells in Scene Kit 3D films. Use for a stereo pass-by, braking or queued traffic, a timed horn, or a shot heard from the camera, an actor, a prop or a fixed point.
---

# Vehicle audio in Scene Kit

Vehicle audio is off by default. Enable it on the film or just the shots that need it. Work in a private film directory outside the checkout. In these commands, `kit` means the [Scene Kit launcher](../story-3d-video/scripts/kit).

## Try a four-second pass

Save this as `film.mjs`. A car crosses from left to right. The camera is 13 metres from the lane, but the listener stands just four metres away.

```js
export default {
  name: 'crossing', studio: true, music: false, vehicleSound: .65,
  shots: [{
    id: 'pass', min: 4, trafficHorns: false,
    setup(S) {
      S.bystander = S.actor('jo')
      S.car = S.put('sedan', -16, 0, { vehicleSound: .8 })
      S.listenTo(S.bystander)
    },
    frame(S, t) {
      S.car.to(8 * (t - 2), 0)
      S.move(S.bystander, 0, 4)
      S.lookAt(S.bystander, S.car)
      S.shoot({ d: 0, s: 13, y: 5 }, { d: 0, s: 0, y: 1 }, 42)
      if (t >= 1.25) S.horn(S.car, { at: 1.25, key: 'hello', gain: .5 })
    },
  }],
}
```

1. Run `kit check film.mjs`, then `kit sheet film.mjs --only pass` and inspect the framing.
2. Run `kit draft film.mjs --only pass --jobs 1`. Listen in stereo for one horn on the left at 1.25 s. The car should sound closest at 2 s, then recede to the right.
3. Rename the first draft before rerunning. Replace `S.listenTo(S.bystander)` with `S.listenTo()` and compare the same pass from farther away.

## Choose the listener and levels

- The camera is the default listener. Pass an actor or placed prop to `S.listenTo` once in setup to follow it. For example, use `S.listenTo(S.bench)` to stay at a bench as the camera pulls back. For a fixed point use `S.listenTo({ ...S.at(0, 4), y: 1.6 })` in world metres. Call `S.listenTo()` to return to the camera.
- Distance controls level. The Doppler shift follows the change in distance between source and listener. Camera yaw always sets stereo left and right, even as the actor turns. A nearby vehicle can remain audible out of frame.
- `vehicleSound: true` selects full gain. Use a number from 0 to 1 to set the level for vehicles, boats, bells and horns together. A shot value replaces the film value. Use `false` or `0` to mute this entire layer. Check shot overrides when making a silent master.
- Each placement starts at full relative gain. Reduce it in `S.put` or later with `S.car.vehicleSound = .4`. Use `false` or `0` to mute that source, including its horn. A placement cannot enable a muted shot.

## Direct the horns

With vehicle sound enabled, `trafficHorns` defaults to `true`. Drivers may honk when braking hard behind an obstruction or waiting in a queue. Cooldowns limit repeats from one driver and across the street. Set `trafficHorns: .3` on the film or shot for quieter automatic horns, or `false` or `0` for manual cues only.

Call `S.horn` in `frame` with a vehicle or boat returned by `S.put`. Rehearsal calls are ignored. A held condition fires once per key per vehicle per shot. Use a different key for each repeat. Omit `at` for the current frame or give seconds from the start of the shot. The default key is `'horn'` and `gain` defaults to 1 (range 0–1). The model selects the horn or bell.

## Find a vehicle or check the sound bank

Run `kit search --kind vehicle --limit 100` or `kit search --kind boat --limit 100` for exact model IDs. For a canal shot, place `S.boat = S.put('boat-dinghy', -6, 0)` in setup, move it with `S.boat.to(3 * t - 6, 0)` in each frame and cue `S.horn(S.boat, { at: 1, key: 'departure' })`. See the [directing API](../story-3d-video/references/api.md#vehicle-audio) for related controls.

Scene Kit includes a [bank of AI-generated effects](../../kit/library/vehicle-audio/index.json) for 45 road vehicles, 22 boats, 12 kinds of horns and bells, and two metro loops. Moving metro carriages contribute separate sources. Their mix transitions from open-air traction to tunnel rumble on the approach, with attenuation for a listener on the other side of the tunnel cover.

No download is needed. To use your own bank, set `SCENE_KIT_VEHICLE_AUDIO` to the directory containing `index.json` and the audio files. An explicit path takes priority, followed by `$XDG_DATA_HOME/scene-kit/vehicle-audio/` (normally `~/.local/share/scene-kit/vehicle-audio/`), then the bundled bank. With an explicit bank, include `drive-metro-open` and `drive-metro-tunnel` if the film uses mapped trains. For the default local bank, missing metro entries fall back to the bundled loops. Keep private recordings outside the checkout.

Check the [sound index format](../../kit/sfx-library.mjs) and the entries for `drive-<model>` and `horn-<class>`, such as `drive-sedan` and `horn-sedan`. Each model has its own motion recording. Horns are shared by class. A stationary prop stays quiet unless cued. The mixer fades distant vehicles out by 120 metres and limits the mix to 32 sources per frame. Missing samples have no synthesised fallback.
