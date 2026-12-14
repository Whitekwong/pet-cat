"use strict";

// Coordinates on the cropped overhead body run from the nose (u=0)
// to the rump (u=1). The near flank is at the bottom of the drawing.
function feather(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function gingerCoverage(u, v, grain) {
  // An uneven white ruff, broadest over the near shoulder.
  const crown = .185 + .027 * Math.cos(6.4 * (v - .37)) + .016 * Math.sin(14 * v);
  const shoulder = .293 + .079 * (v - .30) + .015 * Math.cos(10 * v);
  const edge = u + grain;
  const cap = 1 - feather(crown - .006, crown + .006, edge);
  const saddle = feather(shoulder - .006, shoulder + .006, edge);

  // The narrow white blaze in the side photo tapers as it reaches the back.
  const flankCenter = .554 + .055 * (v - .75) + .007 * Math.sin(v * 14);
  const flankWidth = .034 * feather(.64, .94, v);
  const flank = feather(.64, .73, v) *
    (1 - feather(flankWidth, flankWidth + .004, Math.abs(edge - flankCenter)));
  const whiteCheek = feather(.82, .97, v) * (1 - feather(.11, .20, u));
  return Math.max(cap * (1 - whiteCheek), saddle * (1 - flank));
}

// Keep the original luminance detail when tinting the saddle and tail rings.
const coatTints = [null, [130, 138, 148], [199, 162, 118], [67, 63, 70]];
function colorCoat(context, isTail, coat) {
  const tint = coatTints[coat];
  const {width, height} = context.canvas;
  const pixels = context.getImageData(0, 0, width, height);
  const data = pixels.data;
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (!data[i + 3]) continue;
      const u = x / (width - 1);
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const light = .30 * r + .59 * g + .11 * b;
      if (isTail) {
        // Keep the underlying tabby's ring spacing and soften the saturation.
        const tip = feather(.77, .99, u);
        const root = .46 * (1 - feather(.05, .61, u));
        data[i] = (r * .67 + light * .33 + 3) * (1 - root) + 143 * root + tip * 14;
        data[i + 1] = (g * .65 + light * .35 + 5) * (1 - root) + 103 * root + tip * 14;
        data[i + 2] = (b * .68 + light * .32 + 6) * (1 - root) + 64 * root + tip * 14;
        if (tint) {
          const detail = data[i + 1] - 103;
          for (let c = 0; c < 3; c++) data[i + c] = tint[c] + detail;
        }
        continue;
      }
      const grain = .0025 * Math.sin(94*v + 4*Math.sin(17*v)) +
        .0016 * Math.sin(251*v - 56*u) + (light - 195) * .000095;
      const pigment = gingerCoverage(u, v, grain);
      // The neutral short coat supplies the individual hairs and their
      // illumination. Keep its contrast across both white and pigmented fur.
      const shade = (light - 202) * 1.20;
      const ripple = Math.sin(52*u + 2.8*Math.cos(5.2*v) + .55*Math.sin(10*v));
      const tabby = Math.max(0, ripple) ** 3 * (u < .21 ? 10 : 4);
      const tone = shade - tabby;
      if (tint) {
        for (let c = 0; c < 3; c++)
          data[i + c] += pigment * (tint[c] + tone * .84 - data[i + c]);
        continue;
      }
      data[i]     = r + pigment * (150 + tone - r);
      data[i + 1] = g + pigment * (108 + tone * .88 - g);
      data[i + 2] = b + pigment * (67 + tone * .73 - b);
    }
  }
  context.putImageData(pixels, 0, 0);
}

async function loadModelLayer(name, coat = 0) {
  const {src, frame: [x, y, w, h, frameWidth, frameHeight]} = modelArt[name];
  const image = new Image();
  image.src = src;
  await image.decode();
  if (name === "room") return image;

  const fur = name === "body" || name === "tail";
  const scale = name === "body" ? image.naturalWidth / w : 1;
  const layer = document.createElement("canvas");
  layer.width = Math.round(frameWidth * scale);
  layer.height = Math.round(frameHeight * scale);
  const ctx = layer.getContext("2d");
  if (fur) {
    const swatch = document.createElement("canvas");
    swatch.width = image.naturalWidth;
    swatch.height = image.naturalHeight;
    const ink = swatch.getContext("2d");
    ink.drawImage(image, 0, 0);
    colorCoat(ink, name === "tail", coat);
    ctx.drawImage(swatch, x * scale, y * scale, w * scale, h * scale);
  } else {
    ctx.drawImage(image, x, y, w, h);
  }
  return layer;
}
