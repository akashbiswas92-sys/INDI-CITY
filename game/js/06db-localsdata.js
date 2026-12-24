/* =========================================================================
   LVS.LocalsData — 👪 who lives in the real places of India, and where they
   work, learn and walk. Data only; js/06dd-locals.js brings them to life.
   One entry for each place of js/03u-bharat.js that has residents, and one
   file of footpaths for it (ways: made and checked by tools/bharat/people.mjs,
   which refuses what breaks a rule below).

   ⚠ IDS ARE KEPT IN SAVES. Somebody's id is tag + n + c ("mum04a"), their
   family's is tag + "f" + n ("mumf04"): letters and digits only. They are
   written here and never worked out from an order. Never use one again.

   tag, title, ways
   homes   key: { rec, label }
             rec    the building's id: place + ":b" + its door in cm (LVS.Objects.bid)
             label  an INVENTED name. Never a map name, a sign or a brand
   places  key: { kind, label, and one of: rec (with k: its storey, 0 if left out) | post | at }
             kind   school shop cafe chemist office clinic hotel police cart harbour sweep
             post   [x, z] near a stall's place (the nearest of P.posts is taken)
             at     [x, z, yaw] a spot in the open
   spots   key: { kind: "sea" | "market" | "park", label, at: [[x, z, yaw], ...] }   places to spend an hour
   families, each:
     n "04"  surname  skin (0.62 to 1)  home (a key of homes)  k (storey, 1 or higher)  bhk (the flat they'd like)
     off     minutes the whole family is early (-) or late (+): -25 to 25
     sea, market   the keys of THEIR spots, near enough for all of them
     out     0 or 1: go out on even or odd evenings
     who     c: a letter · first · kind man|woman|boy|girl · role adult|elder|kid · age · seed (never twice)
             outfit  a name from Population.OUTFITS[kind]
             off     their own minutes: -8 to 8
             job     { at: a key of places, what: "minding the shop", from, to (hours), post: which of its posts (0, 1 ...) }
             late    true: works or stays out late, bed an hour later
   All lengths are metres and all [x, z] are place coordinates (as in assets/bharat/<place>.json, /10 or /100).

   Rules: work, school and leisure within about 150 m by footpath, for elders 80 m (jobs near the arrival point may be
   farther: that way is walked unseen); children under 10 go with a grown-up; one post, one person at a time; no child's
   first name that is an everyday word, or any grown-up's; no surname of the home district (js/06d-population.js).
   ========================================================================= */
"use strict";
window.LVS = window.LVS || {};

LVS.LocalsData = {
  mumbai: {
    tag: "mum", title: "Colaba", ways: "assets/bharat/mumbai.ways.json",
    /* two families to build on, until the whole neighbourhood is written */
    homes: {
      gul: { rec: "mumbai:b3099_20291", label: "Gulmohar House" },
      sag: { rec: "mumbai:b-4092_21392", label: "Sagar Kunj" }
    },
    places: {
      school: { kind: "school", label: "the school on the corner", rec: "mumbai:b-15838_20875" },
      kulfi: { kind: "cart", label: "the kulfi stall", post: [105, -26] }
    },
    spots: {
      prom: { kind: "sea", label: "the seafront", at: [[150, 70, 1.57]] }
    },
    families: [
      { n: "04", surname: "D'Mello", skin: 0.86, home: "gul", k: 1, bhk: 2, off: -10, sea: "prom", market: null, out: 0, who: [
        { c: "a", first: "Anthony", kind: "man", role: "adult", age: 39, seed: 70401, outfit: "Half sleeves", off: 3, job: { at: "kulfi", what: "selling kulfi", from: 10, to: 19, post: 0 } },
        { c: "b", first: "Philomena", kind: "woman", role: "adult", age: 36, seed: 70402, outfit: "Kurti & jeans", off: -4 },
        { c: "c", first: "Rachel", kind: "girl", role: "kid", age: 9, seed: 70403, outfit: "Frock", off: 0 }
      ] },
      { n: "08", surname: "Mirchandani", skin: 0.93, home: "sag", k: 2, bhk: 2, off: 15, sea: "prom", market: null, out: 1, who: [
        { c: "a", first: "Gope", kind: "man", role: "elder", age: 67, seed: 70801, outfit: "Kurta pyjama", off: 6 },
        { c: "b", first: "Kanta", kind: "woman", role: "elder", age: 64, seed: 70802, outfit: "Cotton saree", off: -2 }
      ] }
    ]
  }
};
