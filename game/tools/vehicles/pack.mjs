/* vehicles.raw (build.py) → assets/city/vehicles-*.bin: the same corners and triangles, put in the
   order a graphics card likes and squeezed with meshoptimizer (a fifth of the size). */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { MeshoptEncoder } from "meshoptimizer";
const dir = path.dirname(fileURLToPath(import.meta.url)), raw = fs.readFileSync(path.join(dir, "vehicles.raw")), n = raw.readUInt32LE(4), H = JSON.parse(raw.subarray(8, 8 + n)); await MeshoptEncoder.ready;
for (const [file, names] of [["cars", ["taxi", "hatch"]], ["cars2", ["sedan", "suv"]], ["heavy", ["bus", "school", "truck"]], ["light", ["auto", "scooter", "bike", "cart", "cart2"]]]) {
  const parts = [], J = {}; let at = 0; const put = (b) => { parts.push(b); at += b.length; const p = -at & 3; if (p) { parts.push(Buffer.alloc(p)); at += p; } };
  for (const k of names) { J[k] = H[k]; for (const L of H[k].lod) {
    const o = 8 + n + L.at, V = new Uint8Array(raw.subarray(o, o + L.v * 24)), I = new Uint32Array(new Uint16Array(raw.buffer.slice(raw.byteOffset + o + L.v * 24, raw.byteOffset + o + L.v * 24 + L.i * 2)));
    const [map, count] = MeshoptEncoder.reorderMesh(I, true, true), W = new Uint8Array(count * 24); for (let i = 0; i < L.v; i++) if (map[i] !== 0xffffffff) W.set(V.subarray(i * 24, i * 24 + 24), map[i] * 24);
    const a = MeshoptEncoder.encodeVertexBuffer(W, count, 24), b = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(new Uint16Array(I).buffer), L.i, 2); L.at = at; put(Buffer.from(a)); L.ib = at; put(Buffer.from(b)); L.va = a.length; L.ia = b.length; L.v = count; delete L.len;
  } }
  let h = Buffer.from(JSON.stringify(J)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const z = Buffer.alloc(8); z.write("LVSV"); z.writeUInt32LE(h.length, 4);
  const out = path.join(dir, "../../assets/city/vehicles-" + file + ".bin"); fs.writeFileSync(out, Buffer.concat([z, h, ...parts])); console.log(file, (fs.statSync(out).size / 1024) | 0, "KB");
}
