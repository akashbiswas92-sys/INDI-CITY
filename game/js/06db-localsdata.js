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
             kind   school shop cafe chemist office clinic hotel police cart harbour square sweep
             use, sign   (with rec) an empty shop the map knows nothing about is fitted out as this (a use of js/03zb-daily.js), with this over its door
             wait   (a school in a narrow lane) [[x, z], ...]: where the grown-ups wait, out of the way; else beside its door
             post   [x, z] near a stall's place (the nearest of P.posts is taken)
             at     [x, z, yaw] a spot in the open
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
   spots   key: { kind: "sea" | "market" | "park", label, at: [[x, z, yaw], ...] }   places to spend an hour
   families, each:
     n "04"  surname  skin (0.62 to 1)  home (a key of homes)  k (storey, 1 or higher)  bhk (the flat they'd like)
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
        { c: "c", first: "Mangesh", kind: "man", role: "adult", age: 24, seed: 70103, outfit: "T-shirt & jeans", off: 5, job: { at: "steps", what: "helping people onto the boats", from: 8.5, to: 17.5, post: 0 } },
        { c: "d", first: "Nilesh", kind: "boy", role: "kid", age: 11, seed: 70104, outfit: "T-shirt & shorts", off: 0 },
        { c: "e", first: "Kashibai", kind: "woman", role: "elder", age: 68, seed: 70105, outfit: "Cotton saree", off: -6, sea: "bend" }
      ] },
      { n: "07", surname: "Sawant", skin: 0.75, home: "lot", k: 3, bhk: 2, off: -15, sea: "south", market: "crossing", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Dattatray", kind: "man", role: "adult", age: 41, seed: 70701, outfit: "Police khaki", off: -4, job: { at: "beat", what: "on duty by the arch", from: 8, to: 17, post: 0 } },
        { c: "b", first: "Manisha", kind: "woman", role: "adult", age: 37, seed: 70702, outfit: "Salwar kameez", off: 6, job: { at: "store", what: "at the general store", from: 10, to: 18.5, post: 1 } },
        { c: "c", first: "Tanvi", kind: "girl", role: "kid", age: 10, seed: 70703, outfit: "Frock", off: 1 }
      ] },
      { n: "04", surname: "D'Mello", skin: 0.82, home: "lot", k: 3, bhk: 2, off: -22, sea: "south", market: "crossing", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Lawrence", kind: "man", role: "adult", age: 39, seed: 70401, outfit: "Shirt & trousers", off: -2, job: { at: "porch", what: "opening doors at the grand hotel", from: 7, to: 16, post: 0 } },
        { c: "b", first: "Philomena", kind: "woman", role: "adult", age: 36, seed: 70402, outfit: "Kurti & jeans", off: 3, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 0 } },
        { c: "c", first: "Rachel", kind: "girl", role: "kid", age: 9, seed: 70403, outfit: "Frock", off: 0 },
        { c: "d", first: "Ryan", kind: "boy", role: "kid", age: 7, seed: 70404, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "15", surname: "Qureshi", skin: 0.85, home: "lot", k: 2, bhk: 2, off: 20, sea: "south", market: "crossing", play: "bend", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Nadeem", kind: "man", role: "adult", age: 37, seed: 71501, outfit: "Half sleeves", off: 3, job: { at: "eatery", what: "cooking", from: 11, to: 21.5, post: 1 }, late: true },
        { c: "b", first: "Rukhsana", kind: "woman", role: "adult", age: 34, seed: 71502, outfit: "Salwar kameez", off: -4, job: { at: "clinic", what: "at the clinic counter", from: 9, to: 13, post: 1 } },
        { c: "c", first: "Hamza", kind: "boy", role: "kid", age: 9, seed: 71503, outfit: "T-shirt & shorts", off: 2 }
      ] },
      { n: "12", surname: "Yadav", skin: 0.72, home: "lot", k: 2, bhk: 1, off: -8, sea: "south", market: "crossing", out: 1, who: [
        { c: "a", first: "Ramashray", kind: "man", role: "adult", age: 44, seed: 71201, outfit: "Half sleeves", off: -7, job: { at: "puris", what: "making golgappas", from: 11, to: 20, post: 0 } },
        { c: "b", first: "Shivpal", kind: "man", role: "adult", age: 29, seed: 71202, outfit: "T-shirt & jeans", off: 6, job: { at: "photos", what: "taking visitors' photographs", from: 10, to: 19, post: 0 } }
      ] },
      { n: "14", surname: "Kohli", skin: 0.93, home: "lot", k: 2, bhk: 1, off: 18, sea: "south", market: "crossing", play: "bend", out: 0, pair: ["a", "b"], who: [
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
      { n: "03", surname: "Irani", skin: 0.98, home: "nak", k: 1, bhk: 1, off: 5, sea: "south", market: "corner", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Behram", kind: "man", role: "adult", age: 52, seed: 70301, outfit: "Shirt & trousers", off: -6, job: { at: "guests", what: "running the guest house", from: 7, to: 16, post: 0 } },
        { c: "b", first: "Shirin", kind: "woman", role: "adult", age: 47, seed: 70302, outfit: "Kurti & jeans", off: 3 },
        { c: "c", first: "Zubin", kind: "boy", role: "kid", age: 12, seed: 70303, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "13", surname: "Tandel", skin: 0.66, home: "nak", k: 3, bhk: 2, off: -25, sea: "south", market: "corner", play: "bend", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Vithal", kind: "man", role: "adult", age: 36, seed: 71301, outfit: "Half sleeves", off: -2, job: { at: "jetty", what: "running the harbour boat", from: 10, to: 19, post: 0 } },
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
      { n: "09", surname: "Lokhandwala", skin: 0.9, home: "gul", k: 3, bhk: 4, off: 24, sea: "mid", market: "corner", play: "lane", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Huzefa", kind: "man", role: "adult", age: 40, seed: 70901, outfit: "Kurta pyjama", off: -5, job: { at: "clothes", what: "measuring and mending", from: 9, to: 19, post: 1 } },
        { c: "b", first: "Tasneem", kind: "woman", role: "adult", age: 35, seed: 70902, outfit: "Salwar kameez", off: 4 },
        { c: "c", first: "Sakina", kind: "girl", role: "kid", age: 8, seed: 70903, outfit: "Frock", off: 0 },
        { c: "d", first: "Murtaza", kind: "boy", role: "kid", age: 6, seed: 70904, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "05", surname: "Fonseca", skin: 0.84, home: "sag", k: 1, bhk: 2, off: 10, sea: "mid", market: "corner", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Melvin", kind: "man", role: "adult", age: 34, seed: 70501, outfit: "Shirt & trousers", off: -3, job: { at: "desk", what: "at the grand hotel's front desk", from: 14, to: 22.5, post: 0 }, late: true },
        { c: "b", first: "Sharon", kind: "woman", role: "adult", age: 31, seed: 70502, outfit: "Kurti & jeans", off: 4, job: { at: "nursing", what: "at the nursing home's counter", from: 8, to: 16, post: 0 } },
        { c: "c", first: "Lourdes", kind: "woman", role: "elder", age: 66, seed: 70503, outfit: "Cotton saree", off: -5 }
      ] },
      { n: "02", surname: "Daruwala", skin: 0.97, home: "sag", k: 1, bhk: 1, off: 8, sea: "mid", market: "corner", out: 1, pair: ["a", "b"], who: [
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
      { n: "01", surname: "Sandhu", skin: 0.86, home: "well", k: 1, bhk: 2, off: -24, sea: "corner", market: "greens", play: "court", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Balwinder", kind: "man", role: "adult", age: 44, seed: 80101, outfit: "Shirt & trousers", off: 4, job: { at: "phulkari", what: "minding the phulkari shop", from: 10, to: 20, post: 0 } },
        { c: "b", first: "Paramjit", kind: "woman", role: "adult", age: 41, seed: 80102, outfit: "Salwar kameez", off: -3 },
        { c: "c", first: "Gurkirat", kind: "boy", role: "kid", age: 12, seed: 80103, outfit: "T-shirt & shorts", off: 1 },
        { c: "d", first: "Swaran", kind: "woman", role: "elder", age: 69, seed: 80104, outfit: "Salwar kameez", off: -6, sea: "court" }
      ] },
      { n: "02", surname: "Arora", skin: 0.9, home: "well", k: 2, bhk: 2, off: 19, sea: "corner", market: "greens", play: "court", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Ramesh", kind: "man", role: "adult", age: 39, seed: 80201, outfit: "Police khaki", off: -4, job: { at: "beat", what: "on duty by the garden", from: 8, to: 17, post: 0 } },
        { c: "b", first: "Monika", kind: "woman", role: "adult", age: 36, seed: 80202, outfit: "Kurti & jeans", off: 3, job: { at: "school", what: "teaching", from: 10, to: 14.5, post: 3 } },
        { c: "c", first: "Ritika", kind: "girl", role: "kid", age: 9, seed: 80203, outfit: "Frock", off: 0 }
      ] },
      { n: "03", surname: "Dhillon", skin: 0.84, home: "well", k: 3, bhk: 2, off: 3, sea: "corner", market: "greens", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Harbans", kind: "man", role: "elder", age: 68, seed: 80301, outfit: "Kurta pyjama", off: -5, sea: "court" },
        { c: "b", first: "Gurmeet", kind: "woman", role: "elder", age: 65, seed: 80302, outfit: "Salwar kameez", off: 4, sea: "court" },
        { c: "c", first: "Navdeep", kind: "man", role: "adult", age: 27, seed: 80303, outfit: "T-shirt & jeans", off: 6, job: { at: "guide", what: "telling visitors the way", from: 7, to: 16, post: 0 } }
      ] },
      { n: "04", surname: "Masih", skin: 0.76, home: "well", k: 4, bhk: 2, off: -10, sea: "corner", market: "greens", play: "court", out: 0, pair: ["a", "b"], who: [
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
      { n: "06", surname: "Bajwa", skin: 0.82, home: "tut", k: 2, bhk: 3, off: 25, sea: "lane", market: "west", play: "court", out: 0, pair: ["a", "b"], who: [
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
      { n: "09", surname: "Randhawa", skin: 0.78, home: "kik", k: 2, bhk: 2, off: 8, sea: "corner", market: "juice", play: "yard", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Kuldeep", kind: "man", role: "adult", age: 46, seed: 80901, outfit: "Half sleeves", off: -2, job: { at: "garden", what: "looking after the garden", from: 6, to: 14, post: 0 } },
        { c: "b", first: "Baljinder", kind: "woman", role: "adult", age: 43, seed: 80902, outfit: "Salwar kameez", off: 3, job: { at: "tea", what: "making tea", from: 7.5, to: 15, post: 0 } },
        { c: "c", first: "Jaskirat", kind: "boy", role: "kid", age: 13, seed: 80903, outfit: "T-shirt & shorts", off: 2 }
      ] },
      { n: "10", surname: "Walia", skin: 0.88, home: "kik", k: 3, bhk: 2, off: 16, sea: "corner", market: "juice", out: 0, pair: ["a", "b"], who: [
        { c: "a", first: "Tarsem", kind: "man", role: "adult", age: 52, seed: 81001, outfit: "Half sleeves", off: -6, job: { at: "juice", what: "pressing juice", from: 10, to: 19, post: 0 } },
        { c: "b", first: "Rajinder", kind: "woman", role: "adult", age: 48, seed: 81002, outfit: "Cotton saree", off: 4 },
        { c: "c", first: "Amandeep", kind: "man", role: "adult", age: 23, seed: 81003, outfit: "T-shirt & jeans", off: 7, job: { at: "kulcha", what: "at the counter", from: 11, to: 20, post: 0 } }
      ] },
      { n: "11", surname: "Chopra", skin: 0.96, home: "kik", k: 4, bhk: 2, off: 22, sea: "corner", market: "juice", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Nitin", kind: "man", role: "adult", age: 33, seed: 81101, outfit: "Shirt & trousers", off: 5, job: { at: "guests", what: "at the front desk", from: 14, to: 22.5, post: 1 }, late: true },
        { c: "b", first: "Pallavi", kind: "woman", role: "adult", age: 30, seed: 81102, outfit: "Kurti & jeans", off: -2, job: { at: "books", what: "minding the bookshop", from: 10, to: 19, post: 0 } }
      ] },
      { n: "12", surname: "Grewal", skin: 0.8, home: "amb", k: 1, bhk: 2, off: -8, sea: "corner", market: "juice", play: "yard", out: 0, who: [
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
  }
};
