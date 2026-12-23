/* The photo surfaces for js/03yb-surface.js: 9 photographed materials in one strip, assets/city/surfaces.jpg.
   Every pixel comes from the game's own Poly Haven scans (CC0): the textures in assets/world, city and nature, and patches of the
   furniture's textures. Each is made seamless, and evened out so its mean is mid grey: the object's own colour tints it.
   Run: node tools/bharat/surfaces.mjs */
import { NodeIO } from "@gltf-transform/core"; import { ALL_EXTENSIONS } from "@gltf-transform/extensions"; import { MeshoptDecoder } from "meshoptimizer"; import sharp from "sharp";
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }), S = 512;
const prop = async (f, n = 0) => { const t = (await io.read("assets/city/props/" + f + ".glb")).getRoot().listMaterials().map((m) => m.getBaseColorTexture()).filter(Boolean)[n]; return Buffer.from(t.getImage()); };
// [source, patch as fractions x, y, w, h (none: the whole picture, already seamless), contrast]
const L = [
  ["assets/city/wood_diff.jpg", null, 1], ["assets/nature/rock_face_03_diff.jpg", null, 0.8], [await prop("painted_wooden_cabinet"), [0.3, 0.575, 0.265, 0.14], 0.6], [await prop("ArmChair_01"), [0.06, 0.08, 0.3, 0.3], 1.8],
  [await prop("SchoolChair_01"), [0.83, 0.42, 0.13, 0.4], 1.4], [await prop("electric_stove"), [0.04, 0.53, 0.18, 0.34], 0.6], ["assets/city/plaster_diff.jpg", null, 1.1], ["assets/city/tiles_diff.jpg", null, 0.9], ["assets/world/concrete_diff.jpg", null, 1]
];
const out = [];
for (const [src, c, k] of L) {
  let im = sharp(src).removeAlpha(); const m = await sharp(src).metadata(); if (c) im = im.extract({ left: Math.round(c[0] * m.width), top: Math.round(c[1] * m.height), width: Math.round(c[2] * m.width), height: Math.round(c[3] * m.height) });
  const h = c ? S / 2 : S, raw = await im.resize(h, h, { fit: "fill", kernel: "cubic" }).raw().toBuffer(), low = await sharp(raw, { raw: { width: h, height: h, channels: 3 } }).blur(h / 7).raw().toBuffer(), o = Buffer.alloc(S * S * 3); const mean = [0, 0, 0]; for (let i = 0; i < raw.length; i++) mean[i % 3] += raw[i] / (h * h);
  // a patch is mirrored to be seamless; its big light and dark areas are taken out so the repeat doesn't show
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let q = 0; q < 3; q++) { const X = x < h ? x : S - 1 - x, Y = y < h ? y : S - 1 - y, i = (Y * h + X) * 3 + q, base = c ? low[i] * 0.8 + mean[q] * 0.2 : mean[q]; o[(y * S + x) * 3 + q] = Math.max(0, Math.min(255, 128 * (1 + (raw[i] / Math.max(8, base) - 1) * k))); }
  out.push(o);
}
await sharp(Buffer.concat(out), { raw: { width: S, height: S * L.length, channels: 3 } }).jpeg({ quality: 80 }).toFile("assets/city/surfaces.jpg"); console.log("assets/city/surfaces.jpg", L.length, "surfaces");
