/* people.raw (build.py) → assets/city/people.bin, squeezed with meshoptimizer. node pack.mjs DUMPDIR */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { MeshoptEncoder } from "meshoptimizer";
const dir = path.dirname(fileURLToPath(import.meta.url)), raw = fs.readFileSync(process.argv[2] + "/people.raw"), n = raw.readUInt32LE(4), H = JSON.parse(raw.subarray(8, 8 + n)), parts = []; let at = 0; await MeshoptEncoder.ready;
const put = (b) => { parts.push(b); at += b.length; const p = -at & 3; if (p) { parts.push(Buffer.alloc(p)); at += p; } };
for (const L of [...H.people, ...Object.values(H.props)].flatMap((k) => k.lod)) {
  const o = 8 + n + L.at, V = new Uint8Array(raw.subarray(o, o + L.v * 24)), I = new Uint32Array(new Uint16Array(raw.buffer.slice(raw.byteOffset + o + L.v * 24, raw.byteOffset + o + L.v * 24 + L.i * 2))), [map, count] = MeshoptEncoder.reorderMesh(I, true, true), W = new Uint8Array(count * 24); for (let i = 0; i < L.v; i++) if (map[i] !== 0xffffffff) W.set(V.subarray(i * 24, i * 24 + 24), map[i] * 24);
  const a = MeshoptEncoder.encodeVertexBuffer(W, count, 24), b = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(new Uint16Array(I).buffer), L.i, 2); L.at = at; put(Buffer.from(a)); L.ib = at; put(Buffer.from(b)); L.va = a.length; L.ia = b.length; L.v = count;
}
const m = H.rows * H.main.length, q = MeshoptEncoder.encodeVertexBuffer(new Uint8Array(raw.subarray(8 + n + H.pose, 8 + n + H.pose + m * 16)), m, 16); H.poseLen = q.length; fs.writeFileSync(path.join(dir, "../../assets/city/people-moves.bin"), q);
let h = Buffer.from(JSON.stringify(H)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const z = Buffer.alloc(8); z.write("LVSP"); z.writeUInt32LE(h.length, 4);
const out = path.join(dir, "../../assets/city/people.bin"); fs.writeFileSync(out, Buffer.concat([z, h, ...parts])); console.log((q.length / 1024) | 0, (fs.statSync(out).size / 1024) | 0, "KB");
