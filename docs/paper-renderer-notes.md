# Paper renderer calibration

Inspected on 2026-10-13, following the requested Paper Mono book reference. Publicly delivered scripts were read to identify the material and motion parameters. The original site's book content was not imported into this project.

## Confirmed source settings

- Three.js; sheet aspect 1 : 1.377; 64 × 88 subdivisions.
- MeshStandardMaterial: metalness 0.17, roughness 0.5.
- Ink gloss 0.33, calculated from face luminance.
- Reverse-side show-through 0.04, with mirrored sampling.
- Pattern repeat 1.46, fiber color strength 0.17, fiber roughness 0.33. The pattern sample is strengthened with a seventh-power curve.
- Resting lift and three-octave noise, followed by a tilted cylindrical curl and a rotation around the spine.
- Curl arc 0.88; maximum fold tilt 45 degrees; stack deformation weight 0.31–1.0.
- Hover lift 0.03; click duration 0.85 seconds; hold starts after 0.22 seconds.
- Held turns overlap, with the lead interval reducing from 15% to 5% as reading accelerates.
- White / #a1aeaf hemisphere light at 1.5, white directional light at 2, and a 0.15 ground-shadow opacity.

## Implementation

`paperGeometry.ts` rebuilds the resting surface and tilted curl. `paperMaterial.ts` rebuilds fibers, ink sheen and reverse-side show-through. The grain texture is preserved from the public source asset. Page-position-dependent stack weights, hover lift, release fall, concurrent turns and accelerated held reading are implemented in `book.ts`.

The local implementation updates positions and normals on the CPU; the original renderer performs its deformation in vertex shaders. Original content, fonts and colors are replaced by CARAPACE's English manuscript, Japanese chapter headings and flat print illustrations. This is a reconstruction of the requested book effects, not a byte-identical export of the original site. The background uses a fading glyph field rather than the original fluid solver. Mobile reproduction is outside the final scope.

## Public sources

- Page: https://paper.design/mono
- Desktop module: https://paper.design/mono/_next/static/chunks/0-d6iba-b45-6.js
- Grain: https://paper.design/mono/_next/static/media/monoMagazineTexture.2alrgz5ynltjb.webp

## Interior material follow-up

The October desktop module URL now returns 404. The [archived public desktop bundle](https://github.com/JosssphZhou/openzine/blob/main/renderer/reference/desktop.published.js) provides the original paper shader for comparison. CARAPACE retains its metalness, base roughness, grain scale, seventh-power fiber curve, roughness and color weights, and the 4% reverse-print coefficient. The local grain file's SHA-256 matches the [archived asset manifest](https://github.com/JosssphZhou/openzine/blob/main/renderer/reference/assets.json#L225).

Paper Mono classifies ink by face luminance. CARAPACE compares the face color to each interior page's stock color so dark unprinted paper does not acquire ink gloss. The reverse sample is measured against its own stock and contributes subtly through unprinted areas. Paper Mono renders a two-sided mesh using a single grain UV. CARAPACE mirrors the grain coordinate on its separate reverse meshes to keep the same fiber position on both sides, including the stationary page after landing. Each cover keeps its existing shading.

## Occlusion and background repair

The exposed-sheet stack weighting now follows the source ordering: earlier unturned leaves sit above later ones, while later turned leaves sit above earlier ones. Blank pile meshes clone the corresponding printed resting surface and are lowered by 0.004 per layer, removing the previously inverted pile that covered the manuscript.

The desktop background is #101713 by user preference. Glyph decay is time-normalized as 0.96^(elapsedMilliseconds / 16.667), rather than applying a similar decay only 30 times per second. A fully stamped cell falls below the visibility cutoff in about 1.5 seconds; its strong letter phase is much shorter. This improves disappearance timing but does not reproduce the original fluid advection.
