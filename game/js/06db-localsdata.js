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
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
             A school has no counters or desks to stand at: post n is then its n-th blackboard on the ground floor
   spots   key: { kind: "sea" | "market" | "park", label, at: [[x, z, yaw], ...] }   places to spend an hour
   families, each:
     n "04"  surname  skin (0.62 to 1)  home (a key of homes)  k (storey, 1 or higher)  bhk (the flat they'd like)
     off     minutes the whole family is early (-) or late (+): -25 to 25
     sea, market   the keys of THEIR spots, near enough for all of them
     play    (families with children) the key of the spot where they play after school
     play    (families with children) the key of the spot where they play after school
     play    (families with children) the key of the spot where they play after school
     play    (families with children) the key of the spot where they play after school
     play    (families with children) the key of the spot where they play after school
     play    (families with children) the key of the spot where they play after school
     out     0 or 1: go out on even or odd evenings
     pair    ["a", "b"]: the couple who share a bed. Left out: nobody does (brother and sister, a widow)
     pair    ["a", "b"]: the couple who share a bed. Left out: nobody does (brother and sister, a widow)
     pair    ["a", "b"]: the couple who share a bed. Left out: nobody does (brother and sister, a widow)
     pair    ["a", "b"]: the couple who share a bed. Left out: nobody does (brother and sister, a widow)
     pair    ["a", "b"]: the couple who share a bed. Left out: nobody does (brother and sister, a widow)
     pair    ["a", "b"]: the couple who share a bed. Left out: nobody does (brother and sister, a widow)
     who     c: a letter · first · kind man|woman|boy|girl · role adult|elder|kid · age · seed (never twice)
             outfit  a name from Population.OUTFITS[kind]
             off     their own minutes: -8 to 8
             sea     (elders) the key of a spot nearer than the family's, for their own walks: 80 m at most
             sea     (elders) the key of a spot nearer than the family's, for their own walks: 80 m at most
             sea     (elders) the key of a spot nearer than the family's, for their own walks: 80 m at most
             sea     (elders) the key of a spot nearer than the family's, for their own walks: 80 m at most
             sea     (elders) the key of a spot nearer than the family's, for their own walks: 80 m at most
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
      desk: { kind: "hotel", label: "the grand hotel's reception", rec: "mumbai:b11474_3030" },
      jetty: { kind: "harbour", label: "the boat steps", at: [229, 76, -2.4] },
      steps: { kind: "harbour", label: "the harbour wall", at: [246, 50, -1.9] },
      photos: { kind: "harbour", label: "the square by the arch", at: [206.3, 40, -1.8] },
      beat: { kind: "police", label: "the police post by the arch", at: [214, 36, -1.6] },
      square: { kind: "sweep", label: "the square", at: [196, 20, 0.6] }
    },
    spots: {
      mid: { kind: "sea", label: "the seafront", at: [[52.3, 229.5, 1.17], [52.1, 230.9, 1.17], [51.3, 231.9, 1.17], [51.1, 233.3, 1.17], [50.3, 234.3, 1.17], [50, 235.7, 1.17], [49.3, 236.7, 1.17], [49, 238, 1.17], [48.3, 239.1, 1.17], [48, 240.4, 1.17]] },
      south: { kind: "sea", label: "the seafront", at: [[30.6, 281.6, 1.17], [29.8, 282.7, 1.17], [29.6, 284, 1.17], [28.8, 285.1, 1.17], [28.6, 286.4, 1.17], [27.8, 287.5, 1.17], [27.6, 288.8, 1.17], [26.8, 289.9, 1.17], [26.6, 291.2, 1.17], [25.8, 292.3, 1.17], [25.6, 293.6, 1.17], [24.8, 294.7, 1.17], [24.6, 296, 1.17], [23.8, 297.1, 1.17]] },
      corner: { kind: "market", label: "the stalls", at: [[-42, 188, -1.57], [-43.5, 190.6, -2.62], [-41.7, 189.2, -1.92], [-45.5, 191, 2.96], [-40.5, 188, -1.57], [-41.2, 186.7, -1.24]] },
      crossing: { kind: "market", label: "the stalls", at: [[-75.5, 262, -1.57], [-76.6, 260, -0.19], [-74, 262, -1.57], [-77.5, 265, 2.96], [-75.3, 265, -2.62], [-73.2, 260.7, -1.24]] },
      bend: { kind: "park", label: "the bend of the lane", at: [[-18.5, 245, -1.57], [-19.3, 246.3, -2.62], [-20.8, 246.3, 2.61], [-21.5, 245, 1.56]] },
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
        { c: "b", first: "Philomena", kind: "woman", role: "adult", age: 36, seed: 70402, outfit: "Kurti & jeans", off: 3, job: { at: "school", what: "teaching", from: 8, to: 14.5, post: 0 } },
        { c: "c", first: "Rachel", kind: "girl", role: "kid", age: 9, seed: 70403, outfit: "Frock", off: 0 },
        { c: "d", first: "Ryan", kind: "boy", role: "kid", age: 7, seed: 70404, outfit: "T-shirt & shorts", off: 1 }
      ] },
      { n: "15", surname: "Qureshi", skin: 0.85, home: "lot", k: 2, bhk: 2, off: 20, sea: "south", market: "crossing", play: "bend", out: 1, pair: ["a", "b"], who: [
        { c: "a", first: "Nadeem", kind: "man", role: "adult", age: 37, seed: 71501, outfit: "Half sleeves", off: 3, job: { at: "eatery", what: "cooking", from: 11, to: 21.5, post: 1 }, late: true },
        { c: "b", first: "Rukhsana", kind: "woman", role: "adult", age: 34, seed: 71502, outfit: "Salwar kameez", off: -4, job: { at: "clinic", what: "at the clinic counter", from: 10, to: 18, post: 1 } },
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
        { c: "b", first: "Revathi", kind: "woman", role: "adult", age: 36, seed: 71002, outfit: "Cotton saree", off: -6, job: { at: "school", what: "teaching", from: 8, to: 14.5, post: 1 } },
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
        { c: "a", first: "Melvin", kind: "man", role: "adult", age: 34, seed: 70501, outfit: "Shirt & trousers", off: -3, job: { at: "desk", what: "at the hotel's reception", from: 14, to: 22.5, post: 0 }, late: true },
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
  }
};
