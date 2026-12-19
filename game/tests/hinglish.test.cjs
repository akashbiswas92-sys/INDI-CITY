/* LVS.Hinglish (js/06r-hinglish.js): Hinglish lines are spelled in Devanagari for the
   Hindi voice, word for word; plain English lines are left to the English voice.
   Run with: node tests/hinglish.test.cjs (from the game/ folder) */
"use strict";
var fs = require("fs"), path = require("path");
global.LVS = {};
/* eslint-disable no-eval */
eval(fs.readFileSync(path.join(__dirname, "..", "js", "06r-hinglish.js"), "utf8"));
var fails = 0;
function eq(label, got, want) {
  var ok = got === want; if (!ok) fails++;
  console.log((ok ? "PASS " : "FAIL ") + label + (ok ? "" : "\n     got  " + JSON.stringify(got) + "\n     want " + JSON.stringify(want)));
}
var D = LVS.Hinglish.deva;
eq("Hinglish line", D("Bhaiya, station chaloge?"), "भैया, स्टेशन चलोगे?");
eq("Hindi line", D("Kya scene hai aaj raat ka?"), "क्या सीन है आज रात का?");
eq("names by sound", D("Arre yaar, Priya! Kitna time lagega?"), "अरे यार, प्रिया! कितना टाइम लगेगा?");
eq("do / main in a Hindi line", D("Mujhe do minute do, main abhi aata hoon."), "मुझे दो मिनट दो, मैं अभी आता हूँ.");
eq("one word", D("Namaste!"), "नमस्ते!");
eq("plain English stays English", D("Hello! How is business today?"), "");
eq("one 'yaar' in a long English line", D("I think the new sea link is great, yaar."), "");
eq("nothing", D(""), "");
eq("a final i is long", LVS.Hinglish._bySound("chhutti"), "छुत्ती");
eq("a final u is long", LVS.Hinglish._bySound("juhu"), "जुहू");
eq("khaoge", LVS.Hinglish._bySound("khaoge"), "खाओगे");
eq("only Devanagari and the line's own punctuation", /[A-Za-z]/.test(D("Chalo, let's go to the market, bahut traffic hai.")), false);
if (fails) { console.log(fails + " FAILED"); process.exit(1); }
console.log("ALL PASS");
