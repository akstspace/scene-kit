# Fitting a new fictional adult face

Use this when adding a reusable head in Scene Kit. For an existing head with a different build, outfit or `kin`, use the [character sheet workflow](../SKILL.md). Work in a private directory outside the kit for references, landmark files and render comparisons.

## 1. Establish one identity

Write down what should survive a change of haircut: brow height and slope, eyelid fold, cheekbone width, nose bridge and tip, mouth width and resting corners, chin and jaw angle. Describe an asymmetry you can check. Make a neutral, frontal portrait of one invented adult, looking into a level camera, mouth relaxed and closed, with diffuse light and both ears and the whole crown in frame. Keep an unobstructed view for measuring eyes behind glasses. Use that same portrait to guide a three-quarter view, profile and smile. Reject any extra view that changes the person. A single frontal image leaves depth uncertain.

Keep the original, its origin and rights information together. Use only material cleared for the intended distribution. Keep prompts, source portraits, production characters and intermediate files private. Never upload user material without authorization.

## 2. Establish the baseline

Choose a compatible head chart by skull, hairline, ears, covering and visible accessories. In `world/src/people/wardrobe.ts` register a unique `HEADS` key; `pic` names the chart. Set `only` for an explicitly cast head. Preserve existing keys. The character file uses `face` for this new key and `kin` for a repeatable relative. Inside `compose`, `identity` is the head key, `portrait` is the source chart and the numeric `face` input is the kin seed.

In `world/src/people/likeness.ts` start with eleven zeros in `FITS`, nine zeros in `RESIDUALS`, a `LIP_CORNERS` pair as described below, and a provisional `SMILES` row from a similarly proportioned head. In `eyes.ts` start `corners` at `[0,0,0]`, `margins` at `[0,0]` and give `IRIDES` an initial colour from the closest existing iris. Supply the two per-head maps below. A new source chart also needs its measured profile and body in `people.json`, head and clothing pictures, `EYES` and `ARCS`, lid strips, detail and depth correction. Check the implied wardrobe entry. Rebuild and capture a neutral baseline with `kin` unset. Keep the camera, time, light and clothing fixed between fits.

## 3. Measure proportions before adjusting the mesh

Work in pixels with y increasing down. With a 478-point face mesh, take iris centres 468 and 473, ordered left to right on the image. Let `u = right − left`, `v = (−u.y, u.x)`, `p = landmark − (left + right)/2`. The aligned point is `(dot(p,u), dot(p,v)) / dot(u,u)`. Do this independently on the reference and the render. It removes roll, translation and uniform scale. Avoid stretching either axis. Inspect the points over each portrait, especially around glasses, facial hair and the jaw.

Record `round(1000 × (reference − baseline))` for each entry of `FITS`, in this order:

1. Heights of the nose base (2), lip seam (13) and chin (152) below the iris line.
2. Full horizontal widths of the mouth (61–291) and nasal wings (98–327).
3. Half the distance between the left and right skin contours at 10%, 35%, 55%, 70%, 82% and 92% of that portrait's eye-to-chin height. Interpolate between adjacent face-oval landmarks; exclude ears, hair and fabric.

Example: a mouth spanning 0.79 iris separations on the reference and 0.91 on the baseline starts with `−120` in slot four. A 0.04 difference in **half** jaw width gives `+40`, without doubling it. Keep the initial baseline; later renders measure the remaining error, so replacing the whole fit with that residual would discard the first correction.

Check `compose()` for height changes and `shape.ts` for profile and width. Keep the eyes, brow, lip seam, ear roots and attachments registered while changing proportions. Compare the untextured silhouette against the reference before adding surface detail. A wide jaw should carry through the turn into the chin. Inspect the forehead, nose tip, lips, chin and throat in profile. Keep the neck seated in the collar when the head turns.

## 4. Calibrate the resting expression

After the initial fit, use the same camera and measure the remaining differences with the registered colour in place. For `RESIDUALS`, multiply each reference-minus-render difference by **61** to get millimetres at a nominal 61 mm pupil separation. With the aligned x and y coordinates above, record:

1. Mouth width `x291 − x61`, upper lip `y13 − y0`, lower lip `y17 − y14`.
2. Resting corner elevation `y13 − (y61 + y291)/2` and slope `y61 − y291`. Positive slope means the corner on the image's right sits higher. The actor's positive x points to the image's left.
3. Average eye opening `((y145 − y159) + (y374 − y386))/2`. Use zero when opaque glasses obscure the eyes.
4. Nose width, eye-to-chin distance and eye-to-seam distance. Use the same landmarks as in the initial fit.

For `LIP_CORNERS`, use the **source chart** width between landmarks 61 and 291, in pixels on the 640 px chart. Divide by two, then by `628/64` pixels per grid column. The second entry starts at zero; after fitting the neutral corners use the remaining full mouth width error in nominal mm. Inspect apparent lip edges beneath moustaches and check that a thick lip is still rounded in profile. Apply a small `jawFill` pair (additional cheek and mandibular half-width in mm) only where the outline still narrows too much. Recheck the neck and collar on the second outfit.

For `corners` in `eyes.ts`, record the differences in average eye width, outer corner rise and lid midpoint below the pupil line, also in nominal mm. The three measurements are `((x133 − x33) + (x263 − x362))/2`, `((y133 − y33) + (y362 − y263))/2` and `(y159 + y145 + y386 + y374)/4`. Keep the eyes level and unobstructed. Inspect the inner canthus at full resolution and check that the upper lid covers part of the iris in a relaxed expression.

Render the fitted eyes again before setting `margins`. Measure the average height of the upper rim at 158, 159, 160, 385, 386 and 387. For the lower rim use 153, 145, 144, 380, 374 and 373. Enter the two remaining reference-minus-render differences in nominal mm, positive down. Leave this correction at zero behind opaque lenses. Recheck a full blink, an upward glance, a downward glance and a smile with a squint. The iris, tear reflections and upper lashes should disappear behind the closing lid together.

Check the hair outline against the reference at the crown, above the temples and beside the ears. Compare a close view with the middle-distance mesh: the scalp should already carry the main shape before the individual locks appear. On a new hair chart, count nondegenerate cards and check the roots against the skin boundary. White hair may have almost no contrast in a dye mask. Give it a separate coverage boundary and match it in the shader. Inspect both daylight and studio views for skin-coloured strands, comb-like edges, isolated spikes and gaps beneath hats. Test an open shirt and a high collar through a head turn. The side of the jaw should travel with the chin and the base of the throat should stay inside the collar.

Set `IRIDES` in `eyes.ts` for this head ID, including any variant that shares a chart. The first three entries scale linear red, green and blue on the iris fibres. The fourth controls warmth near the pupil. Compare patches midway between the pupil and the outer rim on both eyes in diffuse light. Avoid glints, eyelashes and the shadow from the upper lid. Use `--front` to check a single frontal pose after a colour change; compare a daylight view as well. Attachments such as opaque shades can make automatic measurements unreliable.

## 5. Register colour and teeth

Use the [portrait map specifications](../../../world/src/textures/portrait/README.md). For `albedo/<head>.webp`, map destination chart points back to the neutral portrait with a smoothed thin-plate spline. Align the eye centres near chart row 221 and the closed seam at 388. Inspect the warp at the nostrils, brows and lip corners. Balance broad exposure across the cheeks. Feather the alpha to zero at hair, unsupported sides, moving eyes and accessories. Check the composite for duplicate brows, lash shadows and abrupt changes of skin colour at the ears and neck.

For a close-up, check the registration on the finished surface. Export the neutral `shape()` positions, normals and `uvs()` for `partOf('head')` together from the same build and outfit. Interpolate the actual UV coordinates, including the gutter and extra rows around the features. Project a few points from each brow, both canthi, each nostril and the lip seam back into the levelled reference. Re-export after any shape change. A stale mesh can line up at the pupils while the temple and outer brow drift apart. Inspect the scalp RGB and dye mask separately at the blend, then turn the head in both directions. A single frontal photo cannot supply the hidden side of an ear or the hair behind it.

When preparing moving eyelid strips, sample along each eye's own margin, from the tear duct towards the temple. Keep the two eyes separate. Remove broad shading before encoding detail, and check where the upper fold falls in the strip. Look for an uninterrupted bright line under the eye, dots from evenly spaced lower lashes, and a second static crease during a blink. Check adjacent frames at full resolution as the eye starts to reopen.

For `smile/<head>.webp`, vary individual incisor width, cutting edge height, canine rotation and enamel tone. Keep the upper teeth stationary in head coordinates. Exclude lips, tongue and lower teeth. At zero mouth opening the lips must hide the entire arch. Check a small opening before judging the full smile. Strip metadata and verify the decoded format and dimensions of both files.

Set `SMILES` from the matched open smile. The first six entries are millimetres at the same nominal pupil separation: full dental **strip** width (visible arch width divided by 0.82), central cutting edge below the resting seam, signed extra lift on the actor's right, outward travel per corner, upward travel per corner and central upper lip lift. The last entry is the fraction of jaw descent restrained at full smile. Keep it between 0 and 1. Treat hidden teeth and motion as artistic estimates when only the neutral portrait is available. Compare the same `mouth` value with `smile` at 0, 0.5 and 1. The smile should widen, the cheeks should lift, and speech should retain its full range at zero smile.

Measure the change from rest separately in each series. Record mouth width, average corner height, separation `y14 − y13`, average lid opening and cheek heights at landmarks 50/280 and 101/330. Compare the closed and open smiles at the same `smile` setting. An open grin generally carries the corners farther out and lifts the cheek into the lower lid. A closed smile should retain lip volume and a sealed seam. Check the fold beside the nostril in oblique light and watch the transition to pursed speech. If the guide depicts a different person, use it for the direction and range of movement only. Keep the original resting fit.

## 6. Verify the actual film renderer

From the kit root, set `REVIEW` to a new private directory and `HEAD` to the new key. Check resources first and run one job at a time.

```sh
npm run build
npm test
node tools/verify-pictures.mjs
node tools/portrait-review.mjs "${REVIEW:?}/angles" --turnaround --expressions "${HEAD:?}"
node tools/portrait-review.mjs "$REVIEW/clay" --turnaround --clay "$HEAD"
node tools/portrait-review.mjs "$REVIEW/daylight" --turnaround --daylight --smile "$HEAD"
git diff --check
```

The build refreshes the stage and generated library. A Vite-only build leaves `compose()` in the film library stale. Omit the head argument to review the whole cast. `--expressions` alone captures a closed and an open smile, keeping the cheek lift constant. Check that the seam rises continuously to each corner on both narrow and wide mouths. `--clay` removes the photographic panels and texture detail from the skinned mesh; use it for the silhouette and jaw, since the renderer supplies the eyes and teeth in the colour pass. Compare front, 45° and 90° in both studio and daylight takes. Look at full resolution and at the final shot size. Repeat with a second collar, a fixed nonzero `kin` and any required hat or glasses. Check that recasting brings back the same person.

Render a short Scene Kit take at delivery frame rate. Scrub neutral → closed smile → open smile → speech → neutral, including a blink and head turn. Check the lower lids and cheeks rising together, the changing mouth corners, the lip seal on closure and the absence of teeth sliding across the face. Match the first and last neutral frames at the same pose. Save side-by-side comparisons, record remaining differences for each head and iterate. Landmark scores and passing tests alone cannot establish a likeness.
