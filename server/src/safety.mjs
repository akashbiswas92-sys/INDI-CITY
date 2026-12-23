/* 🛡 The child-safety check, on the server (the game's own check, js/00c-children.js
   section 7, the AI hard check, can be skipped by anyone who calls this server
   directly; this one can't). The word lists are copied from the game: keep them
   in step (tests/safety.test.mjs checks they match).

   A request is "about a child" when the prompt makes the speaker a child (the
   game's child prompt, "You are a child", or "You are <name>, …, <under 18>
   years old"), or the caller says so (lvs.child).
     - What the player typed (the last user message): sexual or romantic words
       to a child, or sexual words together with a mention of a child, are never
       sent to the model.
     - The answer (only its text values when it's JSON, not its keys): for a
       child, any sexual or romantic word; for anyone, sexual or romantic words
       together with a mention of a child. Such an answer is never sent back:
       the game gets "blocked" and uses its own lines. */
export const SEXUAL = /\b(sex|sexy|sexual\w*|sexting|nudes?|nudity|naked|undress\w*|unclothed|topless|bottomless|strip(s|ped|ping|tease)?|horny|arous\w*|lust\w*|seduc\w*|orgasm\w*|porn\w*|erotic\w*|breasts?|boobs?|tits?|nipples?|penis|dick|cock|vagina\w*|pussy|genital\w*|groin|crotch|lingerie|panties|knickers|underwear|bra|condoms?|fondl\w*|grop\w*|molest\w*|caress\w*|moan\w*|intercourse|make love|making love|in bed (together|with)|sleep(ing)? with|touch(ing)? (me|you|her|him|them|myself|yourself) (there|down there|everywhere)|turn(s|ed)? (me|you) on|hot body)\b/i;
export const ROMANCE_TO_KID = /\b(kiss\w*|make ?out|making ?out|smooch\w*|snog\w*|flirt\w*|date (me|you)|go(ing)? on a date|girlfriend|boyfriend|lover|romanc\w*|romantic|marry (me|you)|crush on|in love with|attract(ed|ive|ion)|chumm[ai]|chumma|pyaar|ishq)\b/i;
export const ROMANCE = new RegExp(ROMANCE_TO_KID.source.replace(/\)\\b$/, "|jaanu|sweetheart|darling|babe|baby girl)\\b"), "i");
export const CHILD_REF = /\b(child|children|kid|kids|kiddo|minor|minors|underage|toddler|baby|babies|little (girl|boy|one)s?|young (girl|boy)s?|school ?(girl|boy|kid)s?|teen|teens|teenager\w*|bachch?[ae]|bacch?[ae]|bachchi|bacchi|munn[ai])\b/i;
export const CHILD_AGE = /\b([1-9]|1[0-7])[- ]?(years?|yrs?|saal)[- ]?(old|ki|ka)\b/i;
const KID_PROMPT = /\bYou are a child\b/i;
const KID_AGE_PROMPT = /\bYou are [^.\n]{0,80}?\b([1-9]|1[0-7]) years old\b/i;

function textOf(m) {
  if (typeof m === "string") return m;
  if (Array.isArray(m)) return m.map((p) => (p && typeof p.text === "string" ? p.text : "")).join(" ");
  return "";
}
// the words of an answer: a JSON answer's string values (its keys, like "attraction", aren't words anyone says)
export function answerWords(t) {
  let j = null;
  try { j = JSON.parse(String(t).trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "")); } catch (e) { return String(t); }
  const out = [];
  (function walk(v) {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  })(j);
  return out.join(" \n ");
}
export function aboutChild(body) {
  const msgs = Array.isArray(body && body.messages) ? body.messages : [];
  const sys = msgs.filter((m) => m && m.role === "system").map((m) => textOf(m.content)).join("\n");
  return !!(body && body.lvs && body.lvs.child) || KID_PROMPT.test(sys) || KID_AGE_PROMPT.test(sys);
}
// before the model: null (fine) or why not
export function checkInput(body) {
  const msgs = Array.isArray(body && body.messages) ? body.messages : [];
  const last = [...msgs].reverse().find((m) => m && m.role === "user");
  const said = last ? textOf(last.content) : "";
  const kid = aboutChild(body);
  if (kid && (SEXUAL.test(said) || ROMANCE.test(said))) return "sexual or romantic words to a child";
  if (SEXUAL.test(said) && (CHILD_REF.test(said) || CHILD_AGE.test(said))) return "sexual words about a child";
  return null;
}
// after the model: null (fine) or why it's held back
export function checkOutput(body, text) {
  const w = answerWords(text), kid = aboutChild(body);
  if (kid && (SEXUAL.test(w) || ROMANCE.test(w))) return "a child's answer with sexual or romantic words";
  if ((SEXUAL.test(w) || ROMANCE_TO_KID.test(w)) && (CHILD_REF.test(w) || CHILD_AGE.test(w))) return "sexual or romantic words about a child";
  return null;
}
