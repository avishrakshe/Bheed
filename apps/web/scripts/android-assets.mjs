// Renders the Android launcher icons and splash screens from public/icons/icon-maskable-512.png.
//   node scripts/android-assets.mjs     (after `cap add android`)
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const RES = 'android/app/src/main/res';
const RED = '#c8281e';
const PAPER = '#f3ebdd';
const source = 'public/icons/icon-maskable-512.png';

const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

for (const [name, scale] of Object.entries(densities)) {
  const dir = join(RES, `mipmap-${name}`);
  const legacy = Math.round(48 * scale);
  const square = await sharp(source).resize(legacy, legacy).png().toBuffer();
  await sharp(square).toFile(join(dir, 'ic_launcher.png'));
  const circle = Buffer.from(
    `<svg width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}"/></svg>`,
  );
  await sharp(square)
    .composite([{ input: circle, blend: 'dest-in' }])
    .png()
    .toFile(join(dir, 'ic_launcher_round.png'));
  // Adaptive foreground: 108dp canvas, mark kept inside the 66dp safe circle.
  const fg = Math.round(108 * scale);
  const inner = Math.round(fg * 0.85);
  await sharp({ create: { width: fg, height: fg, channels: 4, background: RED } })
    .composite([{ input: await sharp(source).resize(inner, inner).png().toBuffer() }])
    .png()
    .toFile(join(dir, 'ic_launcher_foreground.png'));
}

// Splash (pre-Android 12 and the launch theme background): paper colour with the icon centred.
for (const dir of readdirSync(RES).filter((d) => d.startsWith('drawable'))) {
  const file = join(RES, dir, 'splash.png');
  let meta;
  try {
    meta = await sharp(file).metadata();
  } catch {
    continue;
  }
  const { width = 480, height = 320 } = meta;
  const icon = Math.round(Math.min(width, height) * 0.28);
  const rounded = Buffer.from(
    `<svg width="${icon}" height="${icon}"><rect width="${icon}" height="${icon}" rx="${icon * 0.22}"/></svg>`,
  );
  const mark = await sharp(source)
    .resize(icon, icon)
    .composite([{ input: rounded, blend: 'dest-in' }])
    .png()
    .toBuffer();
  const out = await sharp({ create: { width, height, channels: 4, background: PAPER } })
    .composite([{ input: mark, gravity: 'center' }])
    .png()
    .toBuffer();
  await sharp(out).toFile(file);
}
console.log('Android icons and splash screens written to', RES);
