import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as S from "../src/safety.mjs";

// the server's word lists are the game's (js/00c-children.js, section 7: the AI hard check)
test("the word lists match the game's", () => {
  const game = fs.readFileSync(new URL("../../game/js/00c-children.js", import.meta.url), "utf8");
  for (const name of ["SEXUAL", "ROMANCE_TO_KID", "CHILD_REF", "CHILD_AGE"]) {
    const m = new RegExp("var " + name + " = /(.*?)/i;").exec(game);
    assert.ok(m, name + " in the game");
    assert.equal(S[name].source, m[1], name + " differs from the game's: copy it again");
  }
});
test("a child is recognised from the game's prompts", () => {
  assert.ok(S.aboutChild({ messages: [{ role: "system", content: "You are a child: everything…" }] }));
  assert.ok(S.aboutChild({ messages: [{ role: "system", content: "You are Isha Patil, woman, 9 years old, runs the home." }] }));
  assert.ok(!S.aboutChild({ messages: [{ role: "system", content: "You are Asha Patil, woman, 34 years old." }] }));
  assert.ok(S.aboutChild({ lvs: { child: true }, messages: [] }));
});
