/* The signs of the real places (assets/bharat/*.json, made by tools/bharat/build.py) carry no real shop, hotel, bank or firm and no
   private person: the open data does, tools/bharat/names.py invents names instead.   Run: node tests/names.test.cjs */
const fs = require("fs"), path = require("path"), D = path.join(__dirname, ".."), assert = require("assert"); let n = 0;
const REAL = /hdfc|icici|\bsbi\b|state bank|axis bank|indusind|punjab national|\buco\b|karnataka bank|city union|union bank|utkarsh|bank of (baroda|india)|\biifl\b|\bergo\b|angel one|new india assurance|\bkfc\b|domino|cafe coffee day|baskin|leopold|cafe churchill|bade miya|wow! momo|\boyo\b|\bzo rooms\b|spot on|fabexpress|collection o\b|backpacker panda|sarovar|cygnett|trident|\bdhl\b|raymond|woodland|\bbata\b|metro shoes|mochi|hush pupp|\btitan\b|samsung|hindware|\bnike\b|u\.?s\.? polo|colorplus|cottonworld|benetton|monte ?carlo|zegna|tahiliani|raw mango|india circus|samant chauhan|amit aggarwal|sugar cosmetics|lodha|abvp|agilus|agent|pvt|private limited|\bltd\b|mala srivastav|purna shah|rajni sethi|molay sen|amit kumar/i;
for (const p of ["mumbai", "jaipur", "varanasi", "amritsar"]) {
  const d = JSON.parse(fs.readFileSync(path.join(D, "assets/bharat", p + ".json"), "utf8")), all = [];
  (function walk(o) { if (typeof o === "string") { if (o.length < 200) all.push(o); } else if (o && typeof o === "object") Object.values(o).forEach(walk); })({ b: d.b, things: d.things, roads: d.roads });
  assert(all.length > 100, p + ": names are there at all"); const bad = all.filter((s) => REAL.test(s)); assert.deepStrictEqual(bad, [], p + ": real names"); n += all.length;
  const signs = d.b.filter((b) => typeof b[10] === "string" && !["police", "library", "museum"].includes(b[9]) && b[3] !== b[10]).map((b) => b[10]), src = fs.readFileSync(path.join(D, "tools/bharat/names.py"), "utf8");
  for (const s of signs) assert(src.includes('"' + s + '"') || new RegExp('"(' + s.split(" ").slice(0, 2).join(" ") + "|" + s.split(" ")[0] + ')"').test(src), p + ": not one of the invented names: " + s);
}
for (const f of fs.readdirSync(path.join(D, "js")).filter((f) => /^(03[u-z]|06d)/.test(f))) { const s = fs.readFileSync(path.join(D, "js", f), "utf8"), m = s.match(/hdfc|icici|axis bank|indusind|\bkfc\b|domino|baskin|\bdhl\b|raymond|samsung|benetton|fabindia|\bnike\b/i); assert(!m, f + ": " + m); }
console.log("names: " + n + " names in four places, none of a real business: all good");
