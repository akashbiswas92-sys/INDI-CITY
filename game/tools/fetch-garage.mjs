/* 🔧 What stands in a roadside garage and by the casualty door: scans from Poly Haven (CC0),
   thinned and packed into assets/city/props/garage.glb (one named node each), and the photographed
   corrugated iron (assets/city/iron_*.jpg).
   node tools/fetch-garage.mjs <folder with the downloaded gltf folders and t_*.jpg> */
import { NodeIO, Document } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, flatten, join, weld, simplify, prune, textureCompress, meshopt, mergeDocuments, unpartition } from "@gltf-transform/functions";
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
const from = process.argv[2], io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const WANT = { old_tyre: [900, 512], metal_tool_chest: [2600, 512], oil_tin: [500, 256], metal_jerrycan: [900, 256], old_military_compressor: [3600, 512], bench_vice_01: [1200, 256], wheelchair_01: [4200, 512], metal_toolbox: [1500, 256], Barrel_01: [900, 512], combination_wrench: [300, 128], plastic_jerrycan: [700, 256], metal_stool_01: [900, 256], tire_pump: [900, 256] };
const out = new Document(); out.createScene("garage");
for (const [n, [tri, px]] of Object.entries(WANT)) {
  const d = await io.read(`${from}/${n}/${n}.gltf`); await d.transform(flatten(), join(), dedup(), weld());
  let t = 0; d.getRoot().listMeshes().forEach((m) => m.listPrimitives().forEach((p) => (t += p.getIndices().getCount() / 3)));
  await d.transform(simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, tri / t), error: 0.02 }), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [px, px], quality: 78 }), prune());
  const sc = d.getRoot().listScenes()[0], hold = d.createNode(n); sc.listChildren().forEach((c) => { sc.removeChild(c); hold.addChild(c); }); sc.addChild(hold);
  mergeDocuments(out, d); let u = 0; d.getRoot().listMeshes().forEach((m) => m.listPrimitives().forEach((p) => (u += p.getIndices().getCount() / 3))); console.log(n, t, "→", Math.round(u));
}
const [main, ...rest] = out.getRoot().listScenes(); rest.forEach((s) => { s.listChildren().forEach((c) => main.addChild(c)); s.dispose(); });
await out.transform(dedup(), prune(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: "medium" })); await io.write("assets/city/props/garage.glb", out);
await sharp(`${from}/t_corrugated_iron_03_diff.jpg`).resize(512, 512).jpeg({ quality: 78 }).toFile("assets/city/iron_diff.jpg");
