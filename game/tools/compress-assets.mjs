/* Build step: compress every .glb copied into dist/assets.
   - Geometry: EXT_meshopt_compression, lossless (attributes stay 32-bit floats,
     vertices keep their order: saved weight / soft-part paint is by vertex number)
   - Textures: WebP at quality 85
   The game's GLTF loader decodes both (src/three-global.js). Sources in
   assets/ stay as they are; `npm run dev` serves those. A model that comes
   already compressed this way (meshopt required: assets/people/n6 …) is
   copied as it is: compressed a second time it would only lose quality. */
import fs from "node:fs";
import path from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { prune, textureCompress } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (/\.glb$/i.test(e.name)) out.push(p);
  }
  return out;
}

// is this .glb already web-compressed (EXT_meshopt_compression required)? Read from its JSON chunk only
function webReady(f) {
  let fd = null;
  try {
    fd = fs.openSync(f, "r");
    const h = Buffer.alloc(20); fs.readSync(fd, h, 0, 20, 0);
    if (h.readUInt32LE(0) !== 0x46546c67 || h.readUInt32LE(16) !== 0x4e4f534a) return false;
    const j = Buffer.alloc(h.readUInt32LE(12)); fs.readSync(fd, j, 0, j.length, 20);
    return (JSON.parse(j.toString("utf8")).extensionsRequired || []).indexOf("EXT_meshopt_compression") >= 0;
  } catch (e) { return false; } finally { if (fd !== null) fs.closeSync(fd); }
}

export async function compressAssets(dir) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
  const all = walk(dir), files = all.filter((f) => !webReady(f));
  let before = 0, after = 0;
  const t0 = Date.now();
  for (let i = 0; i < files.length; i += 6) {
    await Promise.all(files.slice(i, i + 6).map(async (f) => {
      const a = fs.statSync(f).size;
      try {
        const doc = await io.read(f);
        doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
        await doc.transform(prune({ keepAttributes: true, keepLeaves: true }), textureCompress({ encoder: sharp, targetFormat: "webp", quality: 85 }));
        doc.createExtension(EXTMeshoptCompression).setRequired(true)
          .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
        const buf = await io.writeBinary(doc);
        if (buf.byteLength < a) fs.writeFileSync(f, buf);
      } catch (e) { console.warn("compress: kept " + f + " as it was (" + e.message + ")"); }
      before += a; after += fs.statSync(f).size;
    }));
  }
  console.log("compress: " + (all.length - files.length) + " models already compressed, kept as they are");
  console.log("compress: " + files.length + " models " + (before / 1048576).toFixed(1) + " MB -> " + (after / 1048576).toFixed(1) + " MB in " + ((Date.now() - t0) / 1000).toFixed(1) + " s");
}
