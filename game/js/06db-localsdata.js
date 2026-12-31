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
   about, front, walk, speak   words for their talk: "an old quarter of ...", where one goes of an evening ("the seafront"), "Taking a walk (by the sea)", and
             the languages of the place
   reach   (if the place is a big crowded one) how far round everybody's homes, places and spots the footpaths go, m
   holy    (if there is such a place) [x, z, x, z, ...]: the outline of a holy precinct. No work, spot or home lies in it, and no way of theirs leads through
   homes   key: { rec, label }
             rec    the building's id: place + ":b" + its door in cm (LVS.Objects.bid)
             label  an INVENTED name. Never a map name, a sign or a brand
   places  key: { kind, label, and one of: rec (with k: its storey, 0 if left out) | post | at }
             wait   (a school in a narrow lane) [[x, z], ...]: where the grown-ups wait, out of the way; else beside its door
             kind   school shop cafe chemist office clinic hotel police cart harbour square sweep
             use, sign   (with rec) an empty shop the map knows nothing about is fitted out as this (a use of js/03zb-daily.js), with this over its door
             wait   (a school in a narrow lane) [[x, z], ...]: where the grown-ups wait, out of the way; else beside its door
             post   [x, z] near a stall's place (the nearest of P.posts is taken)
             at     [x, z, yaw] a spot in the open
             wait   (a school in a narrow lane) [[x, z], ...]: where the grown-ups wait, out of the way; else beside its door
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
   spots   key: { kind: "sea" | "market" | "park", label, at: [[x, z, yaw, low], ...] }   places to spend an hour
             low    only where one sits on the edge of a step: how far below it the feet are (0.4 on the ghats)
   families, each:
     n "04"  surname  skin (0.62 to 1)  home (a key of homes)  k (storey, 1 or higher)  bhk (the flat they'd like)
     plain   true: no Hindu shrine in their flat
     off     minutes the whole family is early (-) or late (+): -25 to 25
     sea, market   the keys of THEIR spots, near enough for all of them
     play    (families with children) the key of the spot where they play after school
     out     0 or 1: go out on even or odd evenings
     pair    ["a", "b"]: the couple who share a bed. Left out: nobody does (brother and sister, a widow)
     who     c: a letter · first · kind man|woman|boy|girl · role adult|elder|kid · age · seed (never twice)
             outfit  a name from Population.OUTFITS[kind]
             off     their own minutes: -8 to 8
             sea     (elders) the key of a spot nearer than the family's, for their own walks: 80 m at most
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
    about: "an old quarter of Mumbai by the sea", front: "the seafront", walk: "by the sea", speak: "Hindi/Marathi",
    // four blocks round one corner, two minutes from the school and the seafront
    homes: {
      nak: { rec: "mumbai:b-4220_24583", label: "Nakshatra House" },
      sag: { rec: "mumbai:b3099_20291", label: "Sagar Kunj" },
      gul: { rec: "mumbai:b-4092_21392", label: "Gulmohar House" },
      lot: { rec: "mumbai:b-5110_25962", label: "Lotus Mansion" }
    },
    places: {
      // round the corner from home
      school: { kind: "school", label: "the school on the corner", rec: "mumbai:b-15838_20875" },
      clinic: { kind: "clinic", label: "the mothers' clinic", rec: "mumbai:b-10045_21842" },
      nursing: { kind: "clinic", label: "the nursing home by the sea", rec: "mumbai:b4591_18126" },
      clothes: { kind: "shop", label: "the clothes shop", rec: "mumbai:b507_14796" },
      guests: { kind: "hotel", label: "the guest house on the corner", rec: "mumbai:b-520_25594" },
      store: { kind: "shop", label: "the general store on the seafront", rec: "mumbai:b2426_22270" },
      grocer: { kind: "shop", label: "the grocery", rec: "mumbai:b-15672_26088" },
      chemist: { kind: "chemist", label: "the chemist", rec: "mumbai:b-6651_34190" },
      eatery: { kind: "cafe", label: "the corner restaurant", rec: "mumbai:b-13765_27055" },
      office: { kind: "office", label: "the shipping office", rec: "mumbai:b-8949_15736" },
      puris: { kind: "cart", label: "the golgappa stall", post: [-43, 185] },
      snacks: { kind: "cart", label: "the snack stall", post: [-47, 196] },
      sweets: { kind: "cart", label: "the kulfi stall at the crossing", post: [-76, 263] },
      // by the arch, where the trains bring visitors: a longer way to work
      ices: { kind: "cart", label: "the kulfi stall by the garden", post: [105, -26] },
      porch: { kind: "hotel", label: "the grand hotel", at: [117.2, 32.3, 1.16] },
      desk: { kind: "hotel", label: "the grand hotel's front desk", rec: "mumbai:b11474_3030" },
      jetty: { kind: "harbour", label: "the boat steps", at: [229, 76, -2.4] },
      steps: { kind: "harbour", label: "the harbour wall", at: [246, 50, -1.9] },
      photos: { kind: "harbour", label: "the square by the arch", at: [206.3, 40, -1.8] },
      beat: { kind: "police", label: "the police post by the arch", at: [214, 36, -1.6] },
      square: { kind: "sweep", label: "the square", at: [196, 20, 0.6] }
    },
    spots: {
      mid: { kind: "sea", label: "the seafront", at: [[52.3, 229.5, 1.17], [52.1, 230.9, 1.17], [51.3, 231.9, 1.17], [51.1, 233.3, 1.17], [50.3, 234.3, 1.17], [50, 235.7, 1.17], [49.3, 236.7, 1.17], [49, 238, 1.17], [48.3, 239.1, 1.17], [48, 240.4, 1.17]] },
      south: { kind: "sea", label: "the seafront", at: [[30.6, 281.6, 1.17], [29.8, 282.7, 1.17], [29.6, 284, 1.17], [28.8, 285.1, 1.17], [28.6, 286.4, 1.17], [27.8, 287.5, 1.17], [27.6, 288.8, 1.17], [26.8, 289.9, 1.17], [26.6, 291.2, 1.17], [25.8, 292.3, 1.17], [25.6, 293.6, 1.17], [24.8, 294.7, 1.17], [24.6, 296, 1.17], [23.8, 297.1, 1.17]] },
      corner: { kind: "market", label: "the stalls", at: [[-43.5, 188, -1.57], [-43.5, 189.3, -2.27], [-42, 188, -1.57], [-43.5, 190.6, -2.62], [-45.5, 191, 2.96], [-41.7, 189.2, -1.92], [-42.3, 190.3, -2.27], [-44.3, 191.9, -2.97], [-41.2, 186.7, -1.24], [-40.5, 188, -1.57]] },
      crossing: { kind: "market", label: "the stalls", at: [[-75.5, 262, -1.57], [-76.6, 260, -0.19], [-74, 262, -1.57], [-77.5, 265, 2.96], [-75.5, 259.4, -0.54], [-73.7, 263.2, -1.92], [-74.3, 264.3, -2.27], [-75.3, 265, -2.62], [-73.2, 260.7, -1.24], [-72.5, 262, -1.57]] },
      bend: { kind: "park", label: "the bend of the lane", at: [[-18.5, 245, -1.57], [-19.3, 246.3, -2.62], [-20.8, 246.3, 2.61], [-21.5, 245, 1.56], [-20.7, 243.7, 0.51], [-19.2, 243.7, -0.54], [-17.7, 245.9, -1.92], [-20.4, 247.5, 2.96], [-20.4, 242.5, 0.16], [-18.5, 247.6, -2.62]] },
      lane: { kind: "park", label: "the quiet lane", at: [[2, 190, -1.57], [1.5, 191.3, -2.27], [2.8, 191, -1.92], [1.5, 192.6, -2.62], [-3, 190, 1.56], [-2.3, 188, 0.86], [2.8, 189, -1.24], [3.5, 190, -1.57], [2.7, 192.3, -2.27], [-3.3, 191.2, 1.91]] }
    },
    families: [
      { n: "01", surname: "Koli", skin: 0.64, home: "lot", k: 3, bhk: 3, off: -20, sea: "south", market: "crossing", play: "bend", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Baban", kind: "man", role: "adult", age: 46, seed: 70101, outfit: "Half sleeves", off: 2, job: { at: "ices", what: "selling kulfi", from: 11, to: 20, post: 0 } },
        { c: "b", first: "Hirabai", kind: "woman", role: "adult", age: 43, seed: 70102, outfit: "Cotton saree", off: -3, job: { at: "sweets", what: "selling kulfi", from: 12, to: 21, post: 0 } },
        { c: "c", first: "Mangesh", kind: "man", role: "adult", age: 24, seed: 70103, outfit: "T-shirt & jeans", off: 5, job: { at: "steps", what: "telling people when the boats leave", from: 8.5, to: 17.5, post: 0 } },
        { c: "d", first: "Nilesh", kind: "boy", role: "kid", age: 11, seed: 70104, outfit: "T-shirt & shorts", off: 0 },
        { c: "e", first: "Kashibai", kind: "woman", role: "elder", age: 68, seed: 70105, outfit: "Cotton saree", off: -6, sea: "bend" }
      ] },
      { n: "07", surname: "Sawant", skin: 0.75, home: "lot", k: 3, bhk: 2, off: -15, sea: "south", market: "crossing", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Dattatray", kind: "man", role: "adult", age: 41, seed: 70701, outfit: "Police khaki", off: -4, job: { at: "beat", what: "on duty by the arch", from: 8, to: 17, post: 0 } },
        { c: "b", first: "Manisha", kind: "woman", role: "adult", age: 37, seed: 70702, outfit: "Salwar kameez", off: 6, job: { at: "store", what: "at the general store", from: 10, to: 18.5, post: 1 } },
        { c: "c", first: "Tanvi", kind: "girl", role: "kid", age: 10, seed: 70703, outfit: "Frock", off: 1 }
      ] },
      { n: "04", surname: "D'Mello", plain: true, skin: 0.82, home: "lot", k: 3, bhk: 2, off: -22, sea: "south", market: "crossing", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Lawrence", kind: "man", role: "adult", age: 39, seed: 70401, outfit: "Shirt & trousers", off: -2, job: { at: "porch", what: "opening doors at the grand hotel", from: 7, to: 16, post: 0 } },
        { c: "b", first: "Philomena", kind: "woman", role: "adult", age: 36, seed: 70402, outfit: "Kurti & jeans", off: 3, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 0 } },
        { c: "c", first: "Rachel", kind: "girl", role: "kid", age: 9, seed: 70403, outfit: "Frock", off: 0 },
        { c: "d", first: "Ryan", kind: "boy", role: "kid", age: 7, seed: 70404, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "15", surname: "Qureshi", plain: true, skin: 0.85, home: "lot", k: 2, bhk: 2, off: 20, sea: "south", market: "crossing", play: "bend", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Nadeem", kind: "man", role: "adult", age: 37, seed: 71501, outfit: "Half sleeves", off: 3, job: { at: "eatery", what: "cooking", from: 11, to: 21.5, post: 1 }, late: true },
        { c: "b", first: "Rukhsana", kind: "woman", role: "adult", age: 34, seed: 71502, outfit: "Salwar kameez", off: -4, job: { at: "clinic", what: "at the clinic counter", from: 9, to: 13, post: 1 } },
        { c: "c", first: "Hamza", kind: "boy", role: "kid", age: 9, seed: 71503, outfit: "T-shirt & shorts", off: 2 }
      ] },
      { n: "12", surname: "Yadav", skin: 0.72, home: "lot", k: 2, bhk: 1, off: -8, sea: "south", market: "crossing", out: 1, who: [
        { c: "a", first: "Ramashray", kind: "man", role: "adult", age: 44, seed: 71201, outfit: "Half sleeves", off: -7, job: { at: "puris", what: "making golgappas", from: 11, to: 20, post: 0 } },
        { c: "b", first: "Shivpal", kind: "man", role: "adult", age: 29, seed: 71202, outfit: "T-shirt & jeans", off: 6, job: { at: "photos", what: "taking visitors' photographs", from: 10, to: 19, post: 0 } }
      ] },
      { n: "14", surname: "Kohli", plain: true, skin: 0.93, home: "lot", k: 2, bhk: 1, off: 18, sea: "south", market: "crossing", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Harjeet", kind: "man", role: "adult", age: 48, seed: 71401, outfit: "Shirt & trousers", off: 5, job: { at: "eatery", what: "running the restaurant", from: 11, to: 22, post: 0 }, late: true },
        { c: "b", first: "Simran", kind: "woman", role: "adult", age: 44, seed: 71402, outfit: "Salwar kameez", off: -5 },
        { c: "c", first: "Jasleen", kind: "girl", role: "kid", age: 13, seed: 71403, outfit: "Frock", off: 2 }
      ] },
      { n: "16", surname: "Kamble", skin: 0.7, home: "nak", k: 1, bhk: 2, off: -12, sea: "south", market: "corner", play: "bend", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Santosh", kind: "man", role: "adult", age: 35, seed: 71601, outfit: "Half sleeves", off: -3, job: { at: "square", what: "sweeping the square", from: 6, to: 14, post: 0 } },
        { c: "b", first: "Vaishali", kind: "woman", role: "adult", age: 33, seed: 71602, outfit: "Cotton saree", off: 4, job: { at: "clinic", what: "at the clinic counter", from: 9, to: 17, post: 0 } },
        { c: "c", first: "Vedika", kind: "girl", role: "kid", age: 6, seed: 71603, outfit: "Frock", off: 0 },
        { c: "d", first: "Shantabai", kind: "woman", role: "elder", age: 69, seed: 71604, outfit: "Cotton saree", off: -6, sea: "bend" }
      ] },
      { n: "03", surname: "Irani", plain: true, skin: 0.98, home: "nak", k: 1, bhk: 1, off: 5, sea: "south", market: "corner", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Behram", kind: "man", role: "adult", age: 52, seed: 70301, outfit: "Shirt & trousers", off: -6, job: { at: "guests", what: "running the guest house", from: 7, to: 16, post: 0 } },
        { c: "b", first: "Shirin", kind: "woman", role: "adult", age: 47, seed: 70302, outfit: "Kurti & jeans", off: 3 },
        { c: "c", first: "Zubin", kind: "boy", role: "kid", age: 12, seed: 70303, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "13", surname: "Tandel", skin: 0.66, home: "nak", k: 3, bhk: 2, off: -25, sea: "south", market: "corner", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Vithal", kind: "man", role: "adult", age: 36, seed: 71301, outfit: "Half sleeves", off: -2, job: { at: "jetty", what: "selling tickets for the harbour boat", from: 10, to: 19, post: 0 } },
        { c: "b", first: "Kalpana", kind: "woman", role: "adult", age: 33, seed: 71302, outfit: "Cotton saree", off: 5, job: { at: "snacks", what: "selling hot snacks", from: 12, to: 20, post: 0 } },
        { c: "c", first: "Mrunal", kind: "girl", role: "kid", age: 7, seed: 71303, outfit: "Frock", off: 0 },
        { c: "d", first: "Pandurang", kind: "man", role: "elder", age: 67, seed: 71304, outfit: "Vest & lungi", off: -8, sea: "bend" }
      ] },
      { n: "10", surname: "Subramanian", skin: 0.74, home: "nak", k: 3, bhk: 1, off: -5, sea: "south", market: "corner", play: "bend", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Raghav", kind: "man", role: "adult", age: 38, seed: 71001, outfit: "Half sleeves", off: 2, job: { at: "office", what: "at his desk", from: 9.5, to: 18, post: 0 } },
        { c: "b", first: "Revathi", kind: "woman", role: "adult", age: 36, seed: 71002, outfit: "Cotton saree", off: -6, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 1 } },
        { c: "c", first: "Pranav", kind: "boy", role: "kid", age: 9, seed: 71003, outfit: "T-shirt & shorts", off: 0 }
      ] },
      { n: "06", surname: "Shah", skin: 0.92, home: "gul", k: 3, bhk: 4, off: 12, sea: "mid", market: "corner", play: "lane", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Hasmukh", kind: "man", role: "adult", age: 45, seed: 70601, outfit: "Shirt & trousers", off: 6, job: { at: "clothes", what: "minding the clothes shop", from: 10, to: 20, post: 0 } },
        { c: "b", first: "Bhavna", kind: "woman", role: "adult", age: 42, seed: 70602, outfit: "Saree", off: -3 },
        { c: "c", first: "Hetvi", kind: "girl", role: "kid", age: 12, seed: 70603, outfit: "Frock", off: 2 },
        { c: "d", first: "Dhruvil", kind: "boy", role: "kid", age: 8, seed: 70604, outfit: "T-shirt & shorts", off: -1 },
        { c: "e", first: "Kantaben", kind: "woman", role: "elder", age: 70, seed: 70605, outfit: "Cotton saree", off: -7, sea: "corner" }
      ] },
      { n: "09", surname: "Lokhandwala", plain: true, skin: 0.9, home: "gul", k: 3, bhk: 4, off: 24, sea: "mid", market: "corner", play: "lane", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Huzefa", kind: "man", role: "adult", age: 40, seed: 70901, outfit: "Kurta pyjama", off: -5, job: { at: "clothes", what: "measuring and mending", from: 9, to: 19, post: 1 } },
        { c: "b", first: "Tasneem", kind: "woman", role: "adult", age: 35, seed: 70902, outfit: "Salwar kameez", off: 4 },
        { c: "c", first: "Sakina", kind: "girl", role: "kid", age: 8, seed: 70903, outfit: "Frock", off: 0 },
        { c: "d", first: "Murtaza", kind: "boy", role: "kid", age: 6, seed: 70904, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "05", surname: "Fonseca", plain: true, skin: 0.84, home: "sag", k: 1, bhk: 2, off: 10, sea: "mid", market: "corner", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Melvin", kind: "man", role: "adult", age: 34, seed: 70501, outfit: "Shirt & trousers", off: -3, job: { at: "desk", what: "at the grand hotel's front desk", from: 14, to: 22.5, post: 0 }, late: true },
        { c: "b", first: "Sharon", kind: "woman", role: "adult", age: 31, seed: 70502, outfit: "Kurti & jeans", off: 4, job: { at: "nursing", what: "at the nursing home's counter", from: 8, to: 16, post: 0 } },
        { c: "c", first: "Lourdes", kind: "woman", role: "elder", age: 66, seed: 70503, outfit: "Cotton saree", off: -5 }
      ] },
      { n: "02", surname: "Daruwala", plain: true, skin: 0.97, home: "sag", k: 1, bhk: 1, off: 8, sea: "mid", market: "corner", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Rustom", kind: "man", role: "elder", age: 71, seed: 70201, outfit: "Shirt & trousers", off: -4 },
        { c: "b", first: "Khorshed", kind: "woman", role: "elder", age: 68, seed: 70202, outfit: "Saree", off: 5 }
      ] },
      { n: "08", surname: "Mirchandani", skin: 0.95, home: "sag", k: 1, bhk: 1, off: 16, sea: "mid", market: "corner", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Gope", kind: "man", role: "adult", age: 55, seed: 70801, outfit: "Shirt & trousers", off: 4, job: { at: "store", what: "minding the general store", from: 9, to: 19, post: 0 } },
        { c: "b", first: "Kanta", kind: "woman", role: "adult", age: 51, seed: 70802, outfit: "Saree", off: -2 }
      ] },
      { n: "11", surname: "Sen", skin: 0.88, home: "sag", k: 1, bhk: 1, off: 2, sea: "mid", market: "corner", out: 1, who: [
        { c: "a", first: "Anirban", kind: "man", role: "adult", age: 33, seed: 71101, outfit: "T-shirt & jeans", off: 7, job: { at: "nursing", what: "keeping the nursing home's books", from: 11, to: 20, post: 1 } },
        { c: "b", first: "Moushumi", kind: "woman", role: "adult", age: 29, seed: 71102, outfit: "Kurti & jeans", off: -2, job: { at: "guests", what: "welcoming guests", from: 9, to: 17.5, post: 1 } }
      ] }
    ]
  },
  amritsar: {
    tag: "amr", title: "Heritage Street", ways: "assets/bharat/amritsar.ways.json", reach: 90,
    about: "an old quarter of Amritsar near the Harmandir Sahib", front: "the garden", walk: "by the garden", speak: "Hindi/Punjabi",
    // the precinct of the Harmandir Sahib with its lake: nobody has work, a stall or a meeting place in there (the game has no head coverings to wear)
    holy: [-155.8, -57.9, -110, -123, -70, -94, -60.5, -91.3, -26.7, -137, 53.6, -92.2, 63, -88, 131, -40.5, 127, -24, 118, 5, 81, 57, 62, 85, 47.7, 108, 26.4, 121, -67.8, 81, -75.5, 76.8, -147, 32, -107.8, -23.6],
    // the lanes to the north of it, between the ring road and the little school
    homes: {
      well: { rec: "amritsar:b-11262_-24658", label: "Courtyard House" },
      tut: { rec: "amritsar:b-10831_-27420", label: "Sheesham House" },
      kik: { rec: "amritsar:b-12171_-17420", label: "Kikar House" },
      amb: { rec: "amritsar:b-8752_-22867", label: "Ambi House" },
      cor: { rec: "amritsar:b-11532_-22739", label: "Phulwari Corner" }
    },
    places: {
      school: { kind: "school", label: "the little school on the lane", rec: "amritsar:b-11238_-28898", wait: [[-116.2, -283.8], [-110.8, -292.6], [-117.4, -283.8], [-110, -293.8], [-115.2, -282.8], [-109, -294.9], [-118.8, -285], [-113.8, -281.9]] },
      clinic: { kind: "clinic", label: "the clinic up the road", rec: "amritsar:b-20339_-32180" },
      phulkari: { kind: "shop", label: "the phulkari shop", rec: "amritsar:b-5645_-19220" },
      juttis: { kind: "shop", label: "the jutti shop", rec: "amritsar:b-12853_-24726" },
      kulcha: { kind: "cafe", label: "the kulcha shop", rec: "amritsar:b-10352_-26368" },
      tea: { kind: "cafe", label: "the tea room", rec: "amritsar:b-11088_-22073" },
      // (the map has no bookshop here: this empty shop is fitted out as one)
      books: { kind: "shop", label: "the bookshop", rec: "amritsar:b-9972_-20811", use: "books", sign: "Books & Stationery" },
      guests: { kind: "hotel", label: "the guest house off the ring road", rec: "amritsar:b-8200_-21222" },
      lodge: { kind: "hotel", label: "the lodge on the ring road", rec: "amritsar:b-7700_-19086" },
      juice: { kind: "cart", label: "the juice stall", post: [-97.76, -196.13] },
      // by the garden, outside the precinct: where a visitor comes out of it to the north
      ices: { kind: "cart", label: "the kulfi stall by the garden", post: [-137.07, -114.65] },
      snacks: { kind: "cart", label: "the snack stall by the garden", post: [-159.73, -93.07] },
      scarves: { kind: "square", label: "the scarf stand by the garden", at: [-58, -99.5, -0.6] },
      guide: { kind: "square", label: "the garden path", at: [-65, -102.5, 0.25] },
      photos: { kind: "square", label: "the lawn", at: [-76, -111, 0.7] },
      beat: { kind: "police", label: "the police post by the garden", at: [-52, -106, -0.7] },
      garden: { kind: "sweep", label: "the garden", at: [-88, -117, 0.6] }
    },
    spots: {
      corner: { kind: "park", label: "the garden railings", at: [[-72.39, -170.17, -0.2], [-71.12, -169.38, -0.85], [-68.57, -167.79, -1], [-67.19, -167.17, -0.35], [-66.03, -166.21, -0.2], [-63.48, -164.62, -0.45], [-61.99, -164.17, -1], [-60.83, -163.21, -0.35], [-58.23, -161.71, -0.85], [-57.11, -160.66, -0.45], [-55.84, -159.87, -1], [-53.29, -158.28, -0.2], [-51.91, -157.66, -0.85], [-50.74, -156.7, -0.45]] },
      lane: { kind: "park", label: "the head of the lane", at: [[-86.5, -278, -1.57], [-88, -277.5, 1.94], [-87, -279.5, 0.2], [-85.75, -276.75, -2.49], [-88.75, -278.75, 1.22], [-87.25, -276, 2.87], [-88.75, -276.25, 2.28], [-89.5, -277.5, 1.75], [-87.75, -280.75, 0.36], [-84.75, -275.75, -2.43], [-84, -279.25, -1.14], [-88, -274.75, 2.76], [-86.5, -274.5, -3.08], [-84.75, -280.75, -0.62]] },
      court: { kind: "park", label: "the courtyard behind the shops", at: [[-110, -254, 1.57], [-111, -255, 0.92], [-111, -253, 2.23], [-109, -255, -0.61], [-109, -253, -2.53], [-112, -254, 1.57], [-110, -256, 0.15], [-110, -252, 2.99], [-108, -254, -1.57], [-112, -256, 0.86], [-112, -252, 2.29], [-108, -256, -0.7]] },
      yard: { kind: "park", label: "the open ground by the crossroads", at: [[-104, -187, 1.57], [-105, -188, 0.92], [-105, -186, 2.23], [-103, -188, -0.61], [-103, -186, -2.53], [-106, -187, 1.57], [-104, -189, 0.15], [-104, -185, 2.99], [-102, -187, -1.57], [-106, -189, 0.86], [-106, -185, 2.29], [-102, -189, -0.7]] },
      lot: { kind: "park", label: "the bit of open ground behind the guest house", at: [[-92, -219, 1.57], [-93, -220, 0.92], [-93, -218, 2.23], [-91, -220, -0.61], [-91, -218, -2.53], [-94, -219, 1.57], [-92, -221, 0.15], [-92, -217, 2.99], [-90, -219, -1.57], [-94, -221, 0.86]] },
      gate: { kind: "park", label: "the open corner by the school", at: [[-118.4, -282.6, -1], [-117, -281.7, -1], [-115.6, -280.9, -1], [-114.3, -280.1, -1]] },
      greens: { kind: "market", label: "the vegetable stall", at: [[-114.2, -214, -1.82], [-117.2, -215.75, 0.8], [-113.2, -213, -2.06], [-116.7, -212.25, 2.75], [-117.95, -213.25, 2.06], [-115.2, -211.5, -2.94], [-117.7, -217.5, 0.55], [-118.95, -214.5, 1.54], [-118.95, -216.25, 1.04], [-112.2, -212, -2.16]] },
      juice: { kind: "market", label: "the juice stall", at: [[-96.2, -195.95, -1.66], [-98.2, -197.95, 0.21], [-96.95, -194.7, -2.6], [-95.45, -194.7, -2.11], [-99.2, -194.7, 2.36], [-99.7, -198.2, 0.74], [-100.2, -195.95, 1.63], [-98.2, -193.7, 2.98], [-100.95, -197.2, 1.23], [-97.2, -192.7, -2.97], [-99.95, -199.7, 0.54], [-94.45, -193.7, -2.19]] },
      west: { kind: "market", label: "the stall over the road", at: [[-164.65, -272.2, 0.39], [-162.65, -269.7, -2.16], [-165.65, -273.2, 0.57], [-165.65, -269.2, 2.27], [-161.65, -268.7, -2.25], [-164.65, -268.2, 2.88], [-166.65, -270.95, 1.44], [-163.4, -267.2, -2.97], [-167.15, -269.45, 1.92], [-167.65, -271.95, 1.22], [-166.65, -274.2, 0.63], [-166.4, -267.95, 2.41]] }
    },
    families: [
      { n: "01", surname: "Sandhu", plain: true, skin: 0.86, home: "well", k: 1, bhk: 2, off: -24, sea: "corner", market: "greens", play: "court", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Balwinder", kind: "man", role: "adult", age: 44, seed: 80101, outfit: "Shirt & trousers", off: 4, job: { at: "phulkari", what: "minding the phulkari shop", from: 10, to: 20, post: 0 } },
        { c: "b", first: "Paramjit", kind: "woman", role: "adult", age: 41, seed: 80102, outfit: "Salwar kameez", off: -3 },
        { c: "c", first: "Gurkirat", kind: "boy", role: "kid", age: 12, seed: 80103, outfit: "T-shirt & shorts", off: 1 },
        { c: "d", first: "Swaran", kind: "woman", role: "elder", age: 69, seed: 80104, outfit: "Salwar kameez", off: -6, sea: "court" }
      ] },
      { n: "02", surname: "Arora", skin: 0.9, home: "well", k: 2, bhk: 2, off: 19, sea: "corner", market: "greens", play: "court", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Ramesh", kind: "man", role: "adult", age: 39, seed: 80201, outfit: "Police khaki", off: -4, job: { at: "beat", what: "on duty by the garden", from: 8, to: 17, post: 0 } },
        { c: "b", first: "Monika", kind: "woman", role: "adult", age: 36, seed: 80202, outfit: "Kurti & jeans", off: 3, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 0 } },
        { c: "c", first: "Ritika", kind: "girl", role: "kid", age: 9, seed: 80203, outfit: "Frock", off: 0 }
      ] },
      { n: "03", surname: "Dhillon", plain: true, skin: 0.84, home: "well", k: 3, bhk: 2, off: 3, sea: "corner", market: "greens", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Harbans", kind: "man", role: "elder", age: 68, seed: 80301, outfit: "Kurta pyjama", off: -5, sea: "court" },
        { c: "b", first: "Gurmeet", kind: "woman", role: "elder", age: 65, seed: 80302, outfit: "Salwar kameez", off: 4, sea: "court" },
        { c: "c", first: "Navdeep", kind: "man", role: "adult", age: 27, seed: 80303, outfit: "T-shirt & jeans", off: 6, job: { at: "guide", what: "telling visitors the way", from: 7, to: 16, post: 0 } }
      ] },
      { n: "04", surname: "Masih", plain: true, skin: 0.76, home: "well", k: 4, bhk: 2, off: -10, sea: "corner", market: "greens", play: "court", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Samson", kind: "man", role: "adult", age: 42, seed: 80401, outfit: "Shirt & trousers", off: -2, job: { at: "guests", what: "running the place", from: 7, to: 16, post: 0 } },
        { c: "b", first: "Rosy", kind: "woman", role: "adult", age: 38, seed: 80402, outfit: "Salwar kameez", off: 5, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 1 } },
        { c: "c", first: "Samuel", kind: "boy", role: "kid", age: 10, seed: 80403, outfit: "T-shirt & shorts", off: 1 },
        { c: "d", first: "Rebecca", kind: "girl", role: "kid", age: 7, seed: 80404, outfit: "Frock", off: -1 }
      ] },
      { n: "05", surname: "Khanna", skin: 0.94, home: "tut", k: 1, bhk: 3, off: -17, sea: "lane", market: "west", play: "court", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Vipin", kind: "man", role: "adult", age: 41, seed: 80501, outfit: "Half sleeves", off: 6, job: { at: "kulcha", what: "cooking kulchas", from: 11, to: 21.5, post: 1 }, late: true },
        { c: "b", first: "Nidhi", kind: "woman", role: "adult", age: 38, seed: 80502, outfit: "Kurti & jeans", off: -4, job: { at: "clinic", what: "taking patients' names", from: 9, to: 15, post: 0 } },
        { c: "c", first: "Ishita", kind: "girl", role: "kid", age: 11, seed: 80503, outfit: "Frock", off: 2 },
        { c: "d", first: "Kamlesh", kind: "woman", role: "elder", age: 67, seed: 80504, outfit: "Cotton saree", off: -7, sea: "gate" }
      ] },
      { n: "06", surname: "Bajwa", plain: true, skin: 0.82, home: "tut", k: 2, bhk: 3, off: 25, sea: "lane", market: "west", play: "court", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Jagtar", kind: "man", role: "adult", age: 45, seed: 80601, outfit: "Kurta pyjama", off: 3, job: { at: "juttis", what: "minding the jutti shop", from: 10, to: 20, post: 0 } },
        { c: "b", first: "Sarabjit", kind: "woman", role: "adult", age: 42, seed: 80602, outfit: "Salwar kameez", off: -5 },
        { c: "c", first: "Tegbir", kind: "boy", role: "kid", age: 13, seed: 80603, outfit: "T-shirt & shorts", off: 2 },
        { c: "d", first: "Gurleen", kind: "girl", role: "kid", age: 8, seed: 80604, outfit: "Frock", off: -1 }
      ] },
      { n: "07", surname: "Bhandari", skin: 0.92, home: "tut", k: 3, bhk: 3, off: 5, sea: "lane", market: "west", play: "court", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Rajan", kind: "man", role: "adult", age: 47, seed: 80701, outfit: "Shirt & trousers", off: -3, job: { at: "clinic", what: "keeping the register", from: 9, to: 18, post: 1 } },
        { c: "b", first: "Anju", kind: "woman", role: "adult", age: 43, seed: 80702, outfit: "Saree", off: 5 },
        { c: "c", first: "Lavanya", kind: "girl", role: "kid", age: 10, seed: 80703, outfit: "Frock", off: 1 },
        { c: "d", first: "Omkar", kind: "man", role: "elder", age: 71, seed: 80704, outfit: "Kurta pyjama", off: -6, sea: "gate" }
      ] },
      { n: "08", surname: "Sethi", skin: 0.95, home: "kik", k: 1, bhk: 2, off: -13, sea: "corner", market: "juice", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Pankaj", kind: "man", role: "adult", age: 38, seed: 80801, outfit: "Shirt & trousers", off: 2, job: { at: "lodge", what: "running the lodge", from: 10, to: 18, post: 1 } },
        { c: "b", first: "Shweta", kind: "woman", role: "adult", age: 35, seed: 80802, outfit: "Saree", off: -4, job: { at: "lodge", what: "at the lodge's front desk", from: 9, to: 17, post: 0 } },
        { c: "c", first: "Daksh", kind: "boy", role: "kid", age: 11, seed: 80803, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "09", surname: "Randhawa", plain: true, skin: 0.78, home: "kik", k: 2, bhk: 2, off: 8, sea: "corner", market: "juice", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Kuldeep", kind: "man", role: "adult", age: 46, seed: 80901, outfit: "Half sleeves", off: -2, job: { at: "garden", what: "looking after the garden", from: 6, to: 14, post: 0 } },
        { c: "b", first: "Baljinder", kind: "woman", role: "adult", age: 43, seed: 80902, outfit: "Salwar kameez", off: 3, job: { at: "tea", what: "making tea", from: 7.5, to: 15, post: 0 } },
        { c: "c", first: "Jaskirat", kind: "boy", role: "kid", age: 13, seed: 80903, outfit: "T-shirt & shorts", off: 2 }
      ] },
      { n: "10", surname: "Walia", plain: true, skin: 0.88, home: "kik", k: 3, bhk: 2, off: 16, sea: "corner", market: "juice", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Tarsem", kind: "man", role: "adult", age: 52, seed: 81001, outfit: "Half sleeves", off: -6, job: { at: "juice", what: "pressing juice", from: 10, to: 19, post: 0 } },
        { c: "b", first: "Rajinder", kind: "woman", role: "adult", age: 48, seed: 81002, outfit: "Cotton saree", off: 4 },
        { c: "c", first: "Amandeep", kind: "man", role: "adult", age: 23, seed: 81003, outfit: "T-shirt & jeans", off: 7, job: { at: "kulcha", what: "at the counter", from: 11, to: 20, post: 0 } }
      ] },
      { n: "11", surname: "Chopra", skin: 0.96, home: "kik", k: 4, bhk: 2, off: 22, sea: "corner", market: "juice", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Nitin", kind: "man", role: "adult", age: 33, seed: 81101, outfit: "Shirt & trousers", off: 5, job: { at: "guests", what: "at the front desk", from: 14, to: 22.5, post: 1 }, late: true },
        { c: "b", first: "Pallavi", kind: "woman", role: "adult", age: 30, seed: 81102, outfit: "Kurti & jeans", off: -2, job: { at: "books", what: "minding the bookshop", from: 10, to: 19, post: 0 } }
      ] },
      { n: "12", surname: "Grewal", plain: true, skin: 0.8, home: "amb", k: 1, bhk: 2, off: -8, sea: "corner", market: "juice", play: "yard", out: 0, who: [
        { c: "a", first: "Charanjit", kind: "woman", role: "adult", age: 47, seed: 81201, outfit: "Salwar kameez", off: -5, job: { at: "scarves", what: "lending head scarves to visitors", from: 9, to: 18.5, post: 0 } },
        { c: "b", first: "Manpreet", kind: "woman", role: "adult", age: 22, seed: 81202, outfit: "Kurti & jeans", off: 6, job: { at: "phulkari", what: "showing the shawls", from: 11, to: 19.5, post: 1 } },
        { c: "c", first: "Manvir", kind: "boy", role: "kid", age: 12, seed: 81203, outfit: "T-shirt & shorts", off: 0 }
      ] },
      { n: "13", surname: "Dogra", skin: 0.87, home: "amb", k: 2, bhk: 2, off: 13, sea: "corner", market: "juice", out: 1, who: [
        { c: "a", first: "Vikrant", kind: "man", role: "adult", age: 29, seed: 81301, outfit: "Half sleeves", off: -3, job: { at: "juttis", what: "stitching juttis", from: 9, to: 18, post: 1 } },
        { c: "b", first: "Sumit", kind: "man", role: "adult", age: 26, seed: 81302, outfit: "T-shirt & jeans", off: 5, job: { at: "photos", what: "taking visitors' photographs", from: 10, to: 19, post: 0 } }
      ] },
      { n: "14", surname: "Luthra", skin: 0.93, home: "amb", k: 3, bhk: 2, off: 15, sea: "corner", market: "juice", play: "yard", out: 0, who: [
        { c: "a", first: "Satpal", kind: "man", role: "elder", age: 69, seed: 81401, outfit: "Kurta pyjama", off: -4, sea: "lot" },
        { c: "b", first: "Gaurav", kind: "man", role: "adult", age: 35, seed: 81402, outfit: "Half sleeves", off: 4, job: { at: "snacks", what: "selling hot snacks", from: 10, to: 19, post: 0 } },
        { c: "c", first: "Aanya", kind: "girl", role: "kid", age: 10, seed: 81403, outfit: "Frock", off: 1 }
      ] },
      { n: "15", surname: "Nagpal", skin: 0.91, home: "cor", k: 1, bhk: 2, off: -21, sea: "corner", market: "greens", play: "court", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Dinesh", kind: "man", role: "adult", age: 43, seed: 81501, outfit: "Half sleeves", off: -7, job: { at: "ices", what: "selling kulfi", from: 11, to: 20, post: 0 } },
        { c: "b", first: "Reena", kind: "woman", role: "adult", age: 40, seed: 81502, outfit: "Salwar kameez", off: 3 },
        { c: "c", first: "Mitali", kind: "girl", role: "kid", age: 11, seed: 81503, outfit: "Frock", off: 1 },
        { c: "d", first: "Nikhil", kind: "boy", role: "kid", age: 8, seed: 81504, outfit: "T-shirt & shorts", off: 0 }
      ] }
    ]
  },
  varanasi: {
    tag: "var", title: "Dashashwamedh Ghat", ways: "assets/bharat/varanasi.ways.json", reach: 230,
    about: "an old quarter of Varanasi above the river steps", front: "the river steps", walk: "by the river", speak: "Hindi/Bhojpuri",
    // five houses on the lanes behind the ghat, round the school (fitted out in a big house by tools/bharat/build.py, OURS: the map has none near)
    homes: {
      tul: { rec: "varanasi:b-1537_20547", label: "Tulsi House" },
      pip: { rec: "varanasi:b-2330_27178", label: "Peepal House" },
      hav: { rec: "varanasi:b3241_18624", label: "Purani Haveli" },
      kad: { rec: "varanasi:b-339_25755", label: "Kadamb House" },
      bel: { rec: "varanasi:b133_24660", label: "Belpatra House" }
    },
    places: {
      school: { kind: "school", label: "the school in the lane", rec: "varanasi:b-2727_22616", wait: [[-23.1, 227.2], [-23.2, 225.6], [-22.7, 223.8], [-23.6, 228.7], [-21.8, 226.4], [-21.7, 224.7], [-22, 228], [-22.6, 229.7]] },
      looms: { kind: "shop", label: "the silk weaving shop", rec: "varanasi:b3928_18875" },
      eatery: { kind: "cafe", label: "the kachori shop", rec: "varanasi:b-4507_25420" },
      chemist: { kind: "chemist", label: "the chemist", rec: "varanasi:b1444_24576" },
      guests: { kind: "hotel", label: "the lane guest house", rec: "varanasi:b1665_22163" },
      // where the lane comes out above the river, by the place where the trains bring visitors
      lamps: { kind: "shop", label: "the lamp shop by the steps", rec: "varanasi:b3970_23849" },
      boatdesk: { kind: "office", label: "the boatmen's office", rec: "varanasi:b5032_21294" },
      flowers: { kind: "cart", label: "the flower stall above the steps", post: [58.3, 226.4] },
      chai: { kind: "cart", label: "the tea stall above the steps", post: [49.4, 241.5] },
      mooring: { kind: "harbour", label: "the boats", at: [95.54, 232.22, 1.18] },
      landing: { kind: "harbour", label: "the landing", at: [87.43, 246.92, 1.04] },
      photos: { kind: "harbour", label: "the top of the steps", at: [61.44, 229.96, -2.1] },
      stairs: { kind: "sweep", label: "the steps", at: [75.71, 228.11, 1.06] }
    },
    spots: {
      // sitting on the edges of the steps, looking over the river: the fourth number (see above)
      steps: { kind: "sea", label: "the river steps", at: [[63.86, 241.08, 0.92, 0.4], [62.99, 242.57, 1.04, 0.4], [65.63, 243.61, 0.92, 0.4], [62.34, 243.7, 1.16, 0.4], [61.47, 245.19, 0.98, 0.4], [64.11, 246.22, 1.16, 0.4], [60.82, 246.31, 1.1, 0.4], [66.53, 247.63, 1.04, 0.4], [63.24, 247.72, 0.98, 0.4], [59.95, 247.81, 0.92, 0.4], [65.88, 248.75, 1.16, 0.4], [62.59, 248.84, 1.1, 0.4], [59.3, 248.93, 1.04, 0.4], [65.01, 250.25, 0.98, 0.4], [61.72, 250.34, 0.92, 0.4], [64.36, 251.37, 1.1, 0.4]] },
      ghat: { kind: "sea", label: "the river steps", at: [[54.65, 254.14, 1.04, 0.4], [53.89, 255.45, 1.04, 0.4], [53.13, 256.76, 1.04, 0.4], [52.37, 258.07, 1.04, 0.4], [51.61, 259.38, 1.05, 0.4], [56.2, 257.04, 1.04, 0.4], [55.44, 258.35, 1.04, 0.4], [54.68, 259.66, 1.05, 0.4], [53.93, 260.96, 1.05, 0.4], [53.17, 262.27, 1.05, 0.4], [51.97, 255.98, 1.04, 0.4], [51.21, 257.29, 1.04, 0.4], [50.44, 258.6, 1.04, 0.4], [49.68, 259.92, 1.05, 0.4]] },
      square: { kind: "park", label: "the little square", at: [[9, 209, 0], [8.34, 210.25, 2.66], [8.63, 207.62, 0.26], [10.22, 209.78, -2.14], [7.45, 208.74, 1.4], [10.33, 208.14, -1], [9.7, 211.13, -2.82], [6.81, 210.25, 2.09], [9.77, 206.59, -0.31], [7.06, 207.24, 0.83]] },
      bend: { kind: "park", label: "the bend of the lane", at: [[-36.5, 271, 0], [-37.89, 270.76, 1.4], [-35.3, 270.23, -1], [-36.86, 272.39, 2.89], [-36.72, 269.48, 0.15], [-35.3, 271.98, -2.25], [-38.47, 272.13, 2.09], [-35.5, 268.78, -0.42], [-35.73, 273.31, -2.82], [-38.15, 269.12, 0.72]] },
      yard: { kind: "park", label: "the yard behind the lane", at: [[23.5, 250, 0], [23.06, 248.34, 0.26], [24.96, 250.93, -2.14], [21.78, 250.3, 1.74], [25.09, 248.97, -1], [23.02, 251.85, 2.89], [21.14, 248.68, 1.06], [24.42, 247.1, -0.31], [24.78, 252.77, -2.71], [26.65, 249.98, -1.57], [21.19, 252.15, 2.32], [22.24, 246.84, 0.38]] },
      carts: { kind: "market", label: "the fruit and vegetable carts", at: [[10.2, 252.5, 0], [9.75, 253.67, 2.77], [9.14, 251.74, 0.95], [11.13, 253.45, -2.37], [11.44, 250.87, -0.65], [10.66, 254.66, -2.93], [-1, 244.2, 0], [-0.12, 245.1, -2.37], [-2.26, 244.13, 1.52], [-0.02, 243.4, -0.88], [-1.34, 242.91, 0.26]] }
    },
    families: [
      { n: "01", surname: "Tripathi", skin: 0.8, home: "tul", k: 1, bhk: 2, off: -25, sea: "steps", market: "carts", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Kamlesh", kind: "man", role: "adult", age: 45, seed: 90101, outfit: "Half sleeves", off: -3, job: { at: "chai", what: "making tea", from: 6.5, to: 15.5, post: 0 } },
        { c: "b", first: "Sudha", kind: "woman", role: "adult", age: 41, seed: 90102, outfit: "Cotton saree", off: 4 },
        { c: "c", first: "Ishita", kind: "girl", role: "kid", age: 12, seed: 90103, outfit: "Frock", off: 1 },
        { c: "d", first: "Kartikey", kind: "boy", role: "kid", age: 8, seed: 90104, outfit: "T-shirt & shorts", off: 0 }
      ] },
      { n: "02", surname: "Siddiqui", plain: true, skin: 0.84, home: "tul", k: 2, bhk: 2, off: -10, sea: "steps", market: "carts", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Mushtaq", kind: "man", role: "adult", age: 42, seed: 90201, outfit: "Shirt & trousers", off: 3, job: { at: "guests", what: "at the guest house's desk", from: 8, to: 17, post: 0 } },
        { c: "b", first: "Nasreen", kind: "woman", role: "adult", age: 38, seed: 90202, outfit: "Salwar kameez", off: -4, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 0 } },
        { c: "c", first: "Inaya", kind: "girl", role: "kid", age: 9, seed: 90203, outfit: "Frock", off: 0 },
        { c: "d", first: "Rehan", kind: "boy", role: "kid", age: 6, seed: 90204, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "03", surname: "Banerjee", skin: 0.9, home: "tul", k: 3, bhk: 2, off: 9, sea: "steps", market: "carts", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Tapan", kind: "man", role: "elder", age: 70, seed: 90301, outfit: "Kurta pyjama", off: -5, sea: "square" },
        { c: "b", first: "Mitali", kind: "woman", role: "elder", age: 66, seed: 90302, outfit: "Saree", off: 3, sea: "square" },
        { c: "c", first: "Debashish", kind: "man", role: "adult", age: 37, seed: 90303, outfit: "Shirt & trousers", off: 6, job: { at: "boatdesk", what: "booking boat rides", from: 9.5, to: 18.5, post: 0 } }
      ] },
      { n: "04", surname: "Maurya", skin: 0.68, home: "pip", k: 1, bhk: 2, off: -18, sea: "ghat", market: "carts", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Ramdhani", kind: "man", role: "adult", age: 40, seed: 90401, outfit: "Half sleeves", off: -2, job: { at: "mooring", what: "by the river, waiting for passengers", from: 6, to: 15, post: 0 } },
        { c: "b", first: "Sheela", kind: "woman", role: "adult", age: 36, seed: 90402, outfit: "Cotton saree", off: 5, job: { at: "flowers", what: "selling flowers and lamps", from: 8.5, to: 14.5, post: 0 } },
        { c: "c", first: "Rampyari", kind: "woman", role: "elder", age: 67, seed: 90403, outfit: "Cotton saree", off: -6, sea: "bend" },
        { c: "d", first: "Ayushi", kind: "girl", role: "kid", age: 7, seed: 90404, outfit: "Frock", off: 0 }
      ] },
      { n: "05", surname: "Rastogi", skin: 0.94, home: "pip", k: 2, bhk: 2, off: 10, sea: "ghat", market: "carts", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Mukund", kind: "man", role: "adult", age: 50, seed: 90501, outfit: "Shirt & trousers", off: 4, job: { at: "looms", what: "selling silk", from: 10, to: 20, post: 2 } },
        { c: "b", first: "Kusum", kind: "woman", role: "adult", age: 46, seed: 90502, outfit: "Saree", off: -3 },
        { c: "c", first: "Shreyansh", kind: "boy", role: "kid", age: 13, seed: 90503, outfit: "T-shirt & shorts", off: 2 },
        { c: "d", first: "Anvi", kind: "girl", role: "kid", age: 9, seed: 90504, outfit: "Frock", off: 0 }
      ] },
      { n: "06", surname: "Jaiswal", skin: 0.72, home: "pip", k: 3, bhk: 2, off: -12, sea: "ghat", market: "carts", out: 1, who: [
        { c: "a", first: "Savitri", kind: "woman", role: "elder", age: 63, seed: 90601, outfit: "Cotton saree", off: -4, sea: "bend" },
        { c: "b", first: "Dinesh", kind: "man", role: "adult", age: 31, seed: 90602, outfit: "T-shirt & jeans", off: 5, job: { at: "landing", what: "taking names for the evening lamp boats", from: 12, to: 20.5, post: 0 } },
        { c: "c", first: "Pramod", kind: "man", role: "adult", age: 27, seed: 90603, outfit: "T-shirt & jeans", off: -2, job: { at: "photos", what: "taking visitors' photographs", from: 9.5, to: 18.5, post: 0 } }
      ] },
      { n: "07", surname: "Rizvi", plain: true, skin: 0.87, home: "pip", k: 4, bhk: 2, off: 5, sea: "ghat", market: "carts", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Asghar", kind: "man", role: "adult", age: 47, seed: 90701, outfit: "Kurta pyjama", off: -6, job: { at: "looms", what: "weaving silk", from: 9, to: 18, post: 0 } },
        { c: "b", first: "Kaneez", kind: "woman", role: "adult", age: 43, seed: 90702, outfit: "Salwar kameez", off: 2 },
        { c: "c", first: "Mahira", kind: "girl", role: "kid", age: 11, seed: 90703, outfit: "Frock", off: 1 }
      ] },
      { n: "08", surname: "Mishra", skin: 0.82, home: "hav", k: 1, bhk: 3, off: -9, sea: "steps", market: "carts", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Girish", kind: "man", role: "adult", age: 49, seed: 90801, outfit: "Shirt & trousers", off: 2, job: { at: "boatdesk", what: "keeping the boats' accounts", from: 10, to: 18.5, post: 1 } },
        { c: "b", first: "Vimla", kind: "woman", role: "adult", age: 45, seed: 90802, outfit: "Cotton saree", off: -5, job: { at: "lamps", what: "minding the lamp shop", from: 9, to: 17.5, post: 0 } },
        { c: "c", first: "Raghunath", kind: "man", role: "elder", age: 74, seed: 90803, outfit: "Kurta pyjama", off: -7, sea: "square" },
        { c: "d", first: "Ritwik", kind: "boy", role: "kid", age: 14, seed: 90804, outfit: "T-shirt & shorts", off: 3 },
        { c: "e", first: "Aaradhya", kind: "girl", role: "kid", age: 10, seed: 90805, outfit: "Frock", off: 0 }
      ] },
      { n: "09", surname: "Srivastava", skin: 0.88, home: "hav", k: 2, bhk: 3, off: -4, sea: "steps", market: "carts", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Alok", kind: "man", role: "adult", age: 39, seed: 90901, outfit: "Half sleeves", off: 4, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 1 } },
        { c: "b", first: "Shalini", kind: "woman", role: "adult", age: 36, seed: 90902, outfit: "Kurti & jeans", off: -2, job: { at: "guests", what: "welcoming guests", from: 9, to: 17, post: 1 } },
        { c: "c", first: "Kaushalya", kind: "woman", role: "elder", age: 70, seed: 90903, outfit: "Cotton saree", off: -6, sea: "square" },
        { c: "d", first: "Advait", kind: "boy", role: "kid", age: 8, seed: 90904, outfit: "T-shirt & shorts", off: 0 },
        { c: "e", first: "Tanishka", kind: "girl", role: "kid", age: 6, seed: 90905, outfit: "Frock", off: 1 }
      ] },
      { n: "10", surname: "Kesharwani", skin: 0.76, home: "hav", k: 3, bhk: 3, off: 17, sea: "steps", market: "carts", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Omprakash", kind: "man", role: "adult", age: 48, seed: 91001, outfit: "Half sleeves", off: 5, job: { at: "eatery", what: "running the kachori shop", from: 11, to: 21.5, post: 0 }, late: true },
        { c: "b", first: "Urmila", kind: "woman", role: "adult", age: 44, seed: 91002, outfit: "Saree", off: -4 },
        { c: "c", first: "Vedant", kind: "boy", role: "kid", age: 12, seed: 91003, outfit: "T-shirt & shorts", off: 2 },
        { c: "d", first: "Shreya", kind: "girl", role: "kid", age: 9, seed: 91004, outfit: "Frock", off: 0 }
      ] },
      { n: "11", surname: "Ghosh", skin: 0.85, home: "kad", k: 1, bhk: 2, off: 3, sea: "ghat", market: "carts", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Subrata", kind: "man", role: "adult", age: 43, seed: 91101, outfit: "Shirt & trousers", off: -3, job: { at: "chemist", what: "at the chemist's counter", from: 9, to: 19, post: 0 } },
        { c: "b", first: "Paromita", kind: "woman", role: "adult", age: 39, seed: 91102, outfit: "Kurti & jeans", off: 6, job: { at: "looms", what: "showing sarees", from: 10.5, to: 18.5, post: 3 } },
        { c: "c", first: "Arnav", kind: "boy", role: "kid", age: 11, seed: 91103, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "12", surname: "Chaurasia", skin: 0.7, home: "kad", k: 2, bhk: 2, off: 25, sea: "ghat", market: "carts", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Shivnath", kind: "man", role: "adult", age: 38, seed: 91201, outfit: "Vest & lungi", off: -5, job: { at: "eatery", what: "cooking", from: 11, to: 20.5, post: 1 } },
        { c: "b", first: "Lalti", kind: "woman", role: "adult", age: 34, seed: 91202, outfit: "Cotton saree", off: 3, job: { at: "flowers", what: "selling flowers and lamps", from: 14.5, to: 21, post: 0 } },
        { c: "c", first: "Dulari", kind: "woman", role: "elder", age: 68, seed: 91203, outfit: "Cotton saree", off: -8, sea: "square" },
        { c: "d", first: "Devansh", kind: "boy", role: "kid", age: 7, seed: 91204, outfit: "T-shirt & shorts", off: 0 }
      ] },
      { n: "13", surname: "Verma", skin: 0.74, home: "bel", k: 1, bhk: 2, off: -15, sea: "ghat", market: "carts", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Nandlal", kind: "man", role: "adult", age: 55, seed: 91301, outfit: "Half sleeves", off: -4, job: { at: "stairs", what: "sweeping the steps", from: 6, to: 14, post: 0 } },
        { c: "b", first: "Shakuntala", kind: "woman", role: "adult", age: 51, seed: 91302, outfit: "Cotton saree", off: 3 },
        { c: "c", first: "Sanjeev", kind: "man", role: "adult", age: 24, seed: 91303, outfit: "T-shirt & jeans", off: 7, job: { at: "looms", what: "weaving silk", from: 10, to: 19, post: 1 } }
      ] },
      { n: "14", surname: "Upadhyay", skin: 0.92, home: "bel", k: 2, bhk: 2, off: 11, sea: "ghat", market: "carts", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Vasudev", kind: "man", role: "elder", age: 72, seed: 91401, outfit: "Kurta pyjama", off: -3, sea: "square" },
        { c: "b", first: "Girija", kind: "woman", role: "elder", age: 68, seed: 91402, outfit: "Saree", off: 5, sea: "square" }
      ] }
    ]
  },
  jaipur: {
    tag: "jai", title: "the Pink City", ways: "assets/bharat/jaipur.ways.json", reach: 150,
    about: "the old walled city of Jaipur", front: "the big crossing", walk: "round the old bazaar", speak: "Hindi/Rajasthani",
    // four houses on both sides of one bazaar street, across from the school; and one by the observatory, for those who work there
    homes: {
      kes: { rec: "jaipur:b21900_10669", label: "Kesar Bhawan" },
      mot: { rec: "jaipur:b22999_10934", label: "Motiya House" },
      cha: { rec: "jaipur:b25690_14845", label: "Champa Bhawan" },
      ana: { rec: "jaipur:b26776_16547", label: "Anaar Kunj" },
      dhr: { rec: "jaipur:b-10857_-69", label: "Jharokha House" }
    },
    places: {
      // (on the map a government school; it was fitted out as a jeweller's until people went to school there)
      school: { kind: "school", label: "the government school", rec: "jaipur:b19412_13940", wait: [[190, 137.2], [188.6, 136.2], [191.2, 137], [187.4, 136.4], [188, 135], [191.8, 136], [190.2, 136], [192.2, 137.4], [189.2, 137], [197.8, 138], [196.4, 137.2], [197.4, 136.2]] },
      thana: { kind: "police", label: "the police station", rec: "jaipur:b19140_9871" },
      sarees: { kind: "shop", label: "the saree shop", rec: "jaipur:b15610_13972" },
      bank: { kind: "office", label: "the bank down the lane", rec: "jaipur:b21175_17216" },
      bangles: { kind: "shop", label: "the bangle shop", rec: "jaipur:b24584_14558" },
      shoes: { kind: "shop", label: "the shoe shop", rec: "jaipur:b29521_15838" },
      store: { kind: "shop", label: "the general store", rec: "jaipur:b28623_15605" },
      // by the palace front, where the trains bring visitors: a longer way to work
      prints: { kind: "shop", label: "the block-print shop", rec: "jaipur:b12453_5624" },
      sweets: { kind: "cafe", label: "the tea and sweet shop", rec: "jaipur:b18307_124" },
      kulfi: { kind: "cart", label: "the kulfi stall at the crossing", post: [150.8, 89.8] },
      fruit: { kind: "cart", label: "the fruit stall at the crossing", post: [115.7, 107.2] },
      steps: { kind: "square", label: "the palace of windows", at: [151.8, -2.5, 1.33] },
      photos: { kind: "square", label: "the pavement across from the palace", at: [170.2, 6.5, -1.8] },
      front: { kind: "sweep", label: "the palace front", at: [147.6, 9, 1.33] },
      // by the observatory
      gate: { kind: "square", label: "the observatory gate", at: [-101.2, -43.6, 0.3] },
      dial: { kind: "square", label: "the great sundial", at: [-96, -92.8, 0.1] },
      coffee: { kind: "cafe", label: "the coffee house", rec: "jaipur:b-16857_1564" },
      chemist: { kind: "chemist", label: "the chemist", rec: "jaipur:b-15316_960" }
    },
    spots: {
      crossing: { kind: "park", label: "the big crossing", at: [[151.2, 114.3, -2.09], [150.1, 115.3, -2.71], [148.7, 115.5, 2.98], [147.4, 114.7, 2.33], [146.7, 113.4, 1.7], [147, 112, 1.09], [148.1, 110.9, 0.43], [149.5, 110.7, -0.17], [150.8, 111.4, -0.79], [151.5, 112.8, -1.45]] },
      shops: { kind: "market", label: "the shops at the end of the row", at: [[297.5, 159.5, -1.17], [299.5, 160, -1.39], [301.5, 160.5, -1.5], [297.5, 161.5, -1.71], [299.5, 162.5, -1.84], [302, 162.5, -1.76], [304, 162.5, -1.72], [298.5, 164, -2.16], [301, 164.2, -2], [303, 164.5, -1.94]] },
      row: { kind: "market", label: "the shops across from the school", at: [[206.5, 106.5, 2.9], [208.5, 107, 2.9], [210.5, 107.5, 2.9], [212.5, 107.7, 2.9], [223.5, 110.7, 2.9], [225.3, 111.2, 2.9], [227.2, 111.7, 2.9], [232.5, 113, 2.9], [234.5, 113.5, 2.9], [236.5, 114, 2.9]] },
      yard: { kind: "park", label: "the yard behind the bangle shop", at: [[233, 178.5, 1.02], [235.5, 177.5, 0.28], [238, 178, -0.55], [240, 179.5, -1.27], [240.5, 182, -1.9], [238.5, 184, -2.59], [236, 184.5, 3.04], [233.5, 183.5, 2.36], [232, 181, 1.66], [236, 181, 2.36]] },
      lane: { kind: "park", label: "the lane between the houses", at: [[243.5, 99.5, 0.21], [245.5, 100, -0.43], [246, 102, -1.15], [242.7, 102.3, 1.25], [245.5, 104, -2.32], [242.3, 104.5, 2.3], [244, 106, 3.08], [242, 107.5, 2.7]] },
      garden: { kind: "park", label: "the observatory garden", at: [[-122, -60.5, 2.76], [-120, -61.5, 2.76], [-118, -61.8, 2.76], [-116, -61.5, 2.76], [-114, -61.8, 2.76], [-112, -61.2, 2.76], [-121, -63.5, 2.76], [-118.8, -64, 2.76], [-116.5, -63.7, 2.76], [-113.8, -64, 2.76]] },
      arcade: { kind: "market", label: "the shops by the coffee house", at: [[-162, 19, 2.92], [-160.2, 19.4, 2.92], [-158.4, 19.8, 2.92], [-155.5, 20.2, 2.92], [-153.7, 20.6, 2.92], [-151.5, 21, 2.92], [-149.5, 21.4, 2.92], [-147, 22, 2.92]] }
    },
    families: [
      { n: "01", surname: "Mathur", skin: 0.86, home: "ana", k: 1, bhk: 3, off: -6, sea: "crossing", market: "shops", play: "yard", out: 1, who: [
        { c: "a", first: "Vikram", kind: "man", role: "adult", age: 38, seed: 80101, outfit: "Shirt & trousers", off: 3, job: { at: "prints", what: "keeping the block-print shop's books", from: 9.5, to: 18, post: 0 } },
        { c: "b", first: "Ira", kind: "girl", role: "kid", age: 9, seed: 80102, outfit: "Frock", off: 0 },
        { c: "c", first: "Pushpa", kind: "woman", role: "elder", age: 66, seed: 80103, outfit: "Cotton saree", off: -5, sea: "yard" }
      ] },
      { n: "02", surname: "Khandelwal", skin: 0.92, home: "ana", k: 1, bhk: 3, off: 14, sea: "crossing", market: "shops", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Girish", kind: "man", role: "adult", age: 42, seed: 80201, outfit: "Kurta pyjama", off: -4, job: { at: "shoes", what: "selling embroidered shoes", from: 10.5, to: 20, post: 0 } },
        { c: "b", first: "Sarla", kind: "woman", role: "adult", age: 39, seed: 80202, outfit: "Saree", off: 5 },
        { c: "c", first: "Tanish", kind: "boy", role: "kid", age: 12, seed: 80203, outfit: "T-shirt & shorts", off: 1 },
        { c: "d", first: "Kavya", kind: "girl", role: "kid", age: 8, seed: 80204, outfit: "Frock", off: 0 },
        { c: "e", first: "Dhapu", kind: "woman", role: "elder", age: 70, seed: 80205, outfit: "Cotton saree", off: -7, sea: "yard" }
      ] },
      { n: "03", surname: "Ansari", plain: true, skin: 0.8, home: "ana", k: 1, bhk: 2, off: 6, sea: "crossing", market: "shops", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Rafiq", kind: "man", role: "adult", age: 40, seed: 80301, outfit: "Police khaki", off: -3, job: { at: "thana", what: "on duty at the police station", from: 9, to: 18, post: 0 } },
        { c: "b", first: "Nasreen", kind: "woman", role: "adult", age: 36, seed: 80302, outfit: "Salwar kameez", off: 4, job: { at: "store", what: "minding the general store", from: 10, to: 18.5, post: 0 } },
        { c: "c", first: "Sufiyan", kind: "boy", role: "kid", age: 11, seed: 80303, outfit: "T-shirt & shorts", off: 0 }
      ] },
      { n: "04", surname: "Choudhary", skin: 0.74, home: "ana", k: 2, bhk: 2, off: -14, sea: "crossing", market: "shops", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Ramniwas", kind: "man", role: "adult", age: 43, seed: 80401, outfit: "Half sleeves", off: 2, job: { at: "sweets", what: "making sweets", from: 11, to: 20, post: 1 } },
        { c: "b", first: "Sushila", kind: "woman", role: "adult", age: 38, seed: 80402, outfit: "Cotton saree", off: -5, job: { at: "bangles", what: "selling bangles", from: 10, to: 18, post: 0 } },
        { c: "c", first: "Bhavik", kind: "boy", role: "kid", age: 12, seed: 80403, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "05", surname: "Siddiqui", plain: true, skin: 0.88, home: "ana", k: 3, bhk: 2, off: 18, sea: "crossing", market: "shops", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Tariq", kind: "man", role: "adult", age: 34, seed: 80501, outfit: "T-shirt & jeans", off: 6, job: { at: "photos", what: "taking visitors' photographs", from: 10, to: 19, post: 0 } },
        { c: "b", first: "Shaheen", kind: "woman", role: "adult", age: 31, seed: 80502, outfit: "Salwar kameez", off: -4, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 0 } }
      ] },
      { n: "06", surname: "Meena", skin: 0.7, home: "cha", k: 3, bhk: 2, off: 0, sea: "crossing", market: "shops", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Kailash", kind: "man", role: "adult", age: 37, seed: 80601, outfit: "Shirt & trousers", off: -2, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 1 } },
        { c: "b", first: "Kamla", kind: "woman", role: "adult", age: 34, seed: 80602, outfit: "Cotton saree", off: 3 },
        { c: "c", first: "Lokesh", kind: "boy", role: "kid", age: 10, seed: 80603, outfit: "T-shirt & shorts", off: 1 },
        { c: "d", first: "Jhanvi", kind: "girl", role: "kid", age: 7, seed: 80604, outfit: "Frock", off: 0 }
      ] },
      { n: "07", surname: "Shekhawat", skin: 0.84, home: "cha", k: 2, bhk: 2, off: -23, sea: "crossing", market: "shops", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Bhawani", kind: "man", role: "adult", age: 45, seed: 80701, outfit: "Half sleeves", off: 5, job: { at: "fruit", what: "selling fruit", from: 10, to: 20, post: 0 } },
        { c: "b", first: "Nirmala", kind: "woman", role: "adult", age: 41, seed: 80702, outfit: "Saree", off: -3, job: { at: "bank", what: "counting out money", from: 9.5, to: 17.5, post: 0 } },
        { c: "c", first: "Harsh", kind: "boy", role: "kid", age: 8, seed: 80703, outfit: "T-shirt & shorts", off: 0 },
        { c: "d", first: "Bhanwari", kind: "woman", role: "elder", age: 68, seed: 80704, outfit: "Cotton saree", off: -6, sea: "yard" }
      ] },
      { n: "08", surname: "Saini", skin: 0.78, home: "cha", k: 1, bhk: 2, off: 24, sea: "crossing", market: "shops", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Mukesh", kind: "man", role: "adult", age: 39, seed: 80801, outfit: "Half sleeves", off: 4, job: { at: "kulfi", what: "selling kulfi", from: 12, to: 21, post: 0 } },
        { c: "b", first: "Anita", kind: "woman", role: "adult", age: 35, seed: 80802, outfit: "Cotton saree", off: -3 },
        { c: "c", first: "Lavanya", kind: "girl", role: "kid", age: 11, seed: 80803, outfit: "Frock", off: 2 },
        { c: "d", first: "Parth", kind: "boy", role: "kid", age: 6, seed: 80804, outfit: "T-shirt & shorts", off: 0 }
      ] },
      { n: "09", surname: "Bhati", skin: 0.72, home: "mot", k: 1, bhk: 2, off: -22, sea: "crossing", market: "row", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Dinesh", kind: "man", role: "adult", age: 41, seed: 80901, outfit: "Half sleeves", off: -3, job: { at: "front", what: "sweeping the palace front", from: 6, to: 14, post: 0 } },
        { c: "b", first: "Manju", kind: "woman", role: "adult", age: 38, seed: 80902, outfit: "Salwar kameez", off: 4, job: { at: "prints", what: "folding block prints", from: 11, to: 19, post: 1 } },
        { c: "c", first: "Nikita", kind: "girl", role: "kid", age: 13, seed: 80903, outfit: "Frock", off: 0 },
        { c: "d", first: "Kartik", kind: "boy", role: "kid", age: 10, seed: 80904, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "10", surname: "Pareek", skin: 0.9, home: "mot", k: 1, bhk: 1, off: 10, sea: "crossing", market: "row", out: 0, who: [
        { c: "a", first: "Nitin", kind: "man", role: "adult", age: 27, seed: 81001, outfit: "T-shirt & jeans", off: -5, job: { at: "steps", what: "showing visitors the palace of windows", from: 8.5, to: 17.5, post: 0 } },
        { c: "b", first: "Swati", kind: "woman", role: "adult", age: 25, seed: 81002, outfit: "Kurti & jeans", off: 6, job: { at: "thana", what: "writing down complaints", from: 8, to: 16, post: 1 } }
      ] },
      { n: "11", surname: "Mirza", plain: true, skin: 0.94, home: "mot", k: 2, bhk: 2, off: -2, sea: "crossing", market: "row", play: "yard", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Aslam", kind: "man", role: "adult", age: 44, seed: 81101, outfit: "Kurta pyjama", off: 2, job: { at: "sarees", what: "showing sarees", from: 10.5, to: 19, post: 1 } },
        { c: "b", first: "Zarina", kind: "woman", role: "adult", age: 40, seed: 81102, outfit: "Salwar kameez", off: -6 },
        { c: "c", first: "Rehan", kind: "boy", role: "kid", age: 12, seed: 81103, outfit: "T-shirt & shorts", off: 0 },
        { c: "d", first: "Inaya", kind: "girl", role: "kid", age: 7, seed: 81104, outfit: "Frock", off: 1 }
      ] },
      { n: "12", surname: "Kumawat", skin: 0.76, home: "kes", k: 1, bhk: 1, off: -18, sea: "crossing", market: "row", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Omprakash", kind: "man", role: "adult", age: 35, seed: 81201, outfit: "Half sleeves", off: -4, job: { at: "sweets", what: "making chai", from: 7, to: 16, post: 0 } },
        { c: "b", first: "Lalita", kind: "woman", role: "adult", age: 32, seed: 81202, outfit: "Saree", off: 3 },
        { c: "c", first: "Bhavesh", kind: "boy", role: "kid", age: 8, seed: 81203, outfit: "T-shirt & shorts", off: 0 }
      ] },
      { n: "13", surname: "Jain", plain: true, skin: 0.96, home: "kes", k: 2, bhk: 1, off: -25, sea: "lane", market: "row", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Padamchand", kind: "man", role: "elder", age: 72, seed: 81301, outfit: "Kurta pyjama", off: -3 },
        { c: "b", first: "Vimla", kind: "woman", role: "elder", age: 68, seed: 81302, outfit: "Saree", off: 4 }
      ] },
      { n: "14", surname: "Rathore", skin: 0.82, home: "kes", k: 3, bhk: 1, off: 25, sea: "crossing", market: "row", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Ajay", kind: "man", role: "adult", age: 46, seed: 81401, outfit: "Shirt & trousers", off: -2, job: { at: "sarees", what: "minding the saree shop", from: 10, to: 20, post: 0 } },
        { c: "b", first: "Meenakshi", kind: "woman", role: "adult", age: 42, seed: 81402, outfit: "Kurti & jeans", off: 4 },
        { c: "c", first: "Jayesh", kind: "boy", role: "kid", age: 13, seed: 81403, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "15", surname: "Gurjar", skin: 0.74, home: "dhr", k: 1, bhk: 2, off: 4, sea: "garden", market: "arcade", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Mahendra", kind: "man", role: "adult", age: 38, seed: 81501, outfit: "Shirt & trousers", off: -4, job: { at: "gate", what: "checking tickets at the observatory gate", from: 9, to: 17, post: 0 } },
        { c: "b", first: "Geetanjali", kind: "woman", role: "adult", age: 35, seed: 81502, outfit: "Kurti & jeans", off: 3, job: { at: "coffee", what: "making coffee", from: 10, to: 18, post: 0 } }
      ] },
      { n: "16", surname: "Bairwa", skin: 0.68, home: "dhr", k: 1, bhk: 2, off: -12, sea: "garden", market: "arcade", out: 0, who: [
        { c: "a", first: "Rohit", kind: "man", role: "adult", age: 29, seed: 81601, outfit: "T-shirt & jeans", off: 5, job: { at: "dial", what: "explaining the great sundial", from: 9.5, to: 17.5, post: 0 } },
        { c: "b", first: "Priyanka", kind: "woman", role: "adult", age: 26, seed: 81602, outfit: "Kurti & jeans", off: -3, job: { at: "chemist", what: "at the chemist's counter", from: 10, to: 18.5, post: 0 } }
      ] }
    ]
  }
};
