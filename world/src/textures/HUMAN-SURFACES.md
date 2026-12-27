# Human surfaces

Original image-generated macro studies supply the pores, jersey loops, tricot, sock ribs, folds, twill, ripstop and iris fibers. All processing was offline. The relief maps approximate height from local intensity. They contain no cast identity or runtime generation dependency.

Repeats use correlation-selected periods, cosine overlaps and periodic filtered resampling. The smaller knit and twill samples repeat with a slight periodic warp across the larger textile field. Gaussian prefiltering precedes reduction. Use mipmaps for minification.

- `portrait/skin.webp` is a 1024² grayscale 50 mm repeat. Sample as linear data and subtract 0.5. Decoded mean 127.505 and standard deviation 30.98 in bytes.
- `portrait/textile.webp` is a 1024² linear data repeat covering 80 × 80 mm. Disable sRGB conversion. Each channel is independent.
- `portrait/iris.webp` is a 512² color disc. The pupil was radially aligned and the annular RGB averages matched to the previous disc. The shader supplies reflections.
- `body/skin.webp` is 1024² color. Jersey, lycra, sock and folds are 512² color at the garment stack resolution. All five retain the physical sizes and linear means in [body.json](body.json). Folds carry low-contrast broad relief for the higher bump gain.

| Textile channel | Structure | Mean byte | SD | Wrap step / interior step, Y then X |
| --- | --- | ---: | ---: | --- |
| R | Jersey | 128.000 | 32.00 | 0.93, 0.97 |
| G | Twill | 128.000 | 32.00 | 0.96, 0.92 |
| B | Ripstop | 127.984 | 31.93 | 1.05, 0.80 |

All eight lossless WebPs decoded exactly to the quantized source pixels. Maximum absolute textile channel correlation was 0.0043 or less. Decoded body channel means were within 0.000007 of their targets after sRGB linearization. Mean absolute differences across opposite edges were 0.80–1.12 times typical neighboring differences across the repeats (red for color maps, each packed channel separately). Offset crops were inspected offline. In-motion aliasing and shader response still require renderer review.
