/* The game's entry point (built by Vite: npm run dev / npm run build).
   Each file in js/ is an ES module that registers itself on window.LVS;
   they load in this order, as the script tags in index.html used to. */
import "./app.js";           // 📱 the Android app: first, the phone's voices must be there before js/06e-talk.js looks for them
import "./errlog.js";        // 📋 next, so it sees every error (warnings, errors, crashes)
import "./three-global.js";
import "./online.js";        // ☁️ accounts, cloud saves and the 🌐 online AI's sign-in (ONLINE.md)
import "../js/00-boot.js";
import "../js/00c-children.js";   // 🛡 every child rule, in one place (before anything that asks it)
import "../js/01-state.js";
import "../js/01b-quality.js";
import "../js/01c-memsaver.js";    // 📱 Memory saver: smaller pictures, heavy characters drawn nearer (phones)
import "../js/01d-studioplace.js";  // 🎬 a studio is a private place: nobody in the city sees you there
import "../js/01e-gpumem.js";       // 📉 graphics memory: one copy of shared shape keys, nothing kept for geometry that has gone
import "../js/02-audio.js";
import "../js/03-physics.js";
import "../js/03-world.js";
import "../js/03c-worldassets.js";
import "../js/03b-city.js";
import "../js/03r-terrain.js";
import "../js/03t-blocks.js";
import "../js/03d-islands.js";
import "../js/03s-flyover.js";
import "../js/03e-temple.js";
import "../js/03f-water.js";
import "../js/03g-islandlife.js";
import "../js/03h-settlements.js";
import "../js/03j-collide.js";
import "../js/03k-doors.js";
import "../js/03l-reflect.js";
import "../js/03m-storeys.js";
import "../js/03n-ferry.js";
import "../js/03o-swim.js";
import "../js/03q-food.js";
import "../js/03p-civic.js";
import "../js/03u-bharat.js";       // 🇮🇳 real places in India from open map data
import "../js/03w-interiors.js";    // 🚪 inside them: rooms, stairs, lifts, roofs
import "../js/03wa-flats.js";       // 🏠 flats of 1 to 4 bedrooms with kitchens and bathrooms, planned for every residential storey
import "./flat-planner.js";         //    …in a worker
import "../js/03wc-flatdraw.js";    // 🛋 and those flats to look at: walls, tiles, windows, light, furniture
import "../js/03y-temples.js";      // 🛕 their temples: spires, halls, sanctums
import "../js/03ya-fronts.js";     // 🏚 the outsides of a real place's buildings: fronts, balconies, shops, roofs
import "../js/03yc-monuments.js"; // 🏛 the Gateway's carving, the Taj's turrets and domes
import "../js/03yb-surface.js";    // 📷 photographed wood, stone, cloth, metal… on everything sculpted
import "../js/03wb-fittings.js";    // 🛋 what stands in a home: beds, sofas, wardrobes, kitchens, bathrooms, doors
import "../js/03wd-shopgoods.js";  // 🧵 what the shops of the real places sell: folded sarees, phulkari, bangles, juttis, sweets, lamps
import "../js/03yd-bayfront.js";   // 🌊 the seafront: weathered fronts, road, parapet, tetrapods, palms, lamps, signs, skyline
import "../js/03yf-seatraffic.js"; // 🚕 the seafront road kept busy: taxis and cars going up and down it
import "../js/03ye-homes.js";      // 🚪 1 RK to 4 BHK homes on every storey of the blocks
import "../js/03yc-streets.js";    // 🛣 their ground, roads, trees, street furniture, skyline and haze
import "../js/03z-sacred.js";       // 🛕⛪🕌 idols and what stands inside temples, churches, mosques, gurudwaras
import "../js/03zb-daily.js";      // 🏪 shops, banks, schools, carts, toilets, buses: everyday places that work
import "../js/03zi-rooms.js";      // 🛏 hotel floors divided into guest rooms with bathrooms, hospital floors into wards
import "../js/03zk-classes.js";    // 🏫 classrooms: benches in rows, blackboard, charts, children in class
import "../js/03ze-streetcars.js";  // 🚕 taxis, cars, buses, two-wheelers of the real streets, drawn many at a time
import "../js/03zf-streetpeople.js"; // 🚶 the people of the real streets, drawn many at a time
import "../js/03zd-citylife.js";    // 🚦 traffic, parked rows and people on the real streets
import "../js/03zc-objects.js";    // 🧩 every building, tree, idol and piece of furniture as an object you can edit
import "../js/03zg-tajkit.js";      // 🏨 the grand hotel by the Gateway: its marbles, carpets, light
import "../js/03zg-tajrooms.js";    //    furniture and guest rooms
import "../js/03zg-tajplan.js";     //    the floors as plain data
import "../js/03zg-tajbuild.js";    //    halls, galleries, stairs
import "../js/03zg-taj.js";         //    and all of it joined to the city
import "../js/03x-gloss.js";        // 🪞 reflections in wet streets, polished floors and water
import "../js/03zf-sand.js";      // 🏖 sand to look at and underfoot: waves, footprints, tyre tracks
import "../js/03v-climate.js";      // 🌦 weather, seasons, gravity, loose things
import "../js/04-vehicles.js";
import "../js/04e-indiafleet.js";      // 🚗 the Indian vehicles: the kit, cars, police and ambulances, buses, two-wheelers
import "../js/04f-indiacars.js";
import "../js/04fb-indiacarkinds.js";
import "../js/04fc-indiaclassics.js";
import "../js/04fd-indiabuses.js";
import "../js/04g-indiabikes.js";
import "../js/04i-crash.js";           // vehicles are solid to one another and to walls
import "../js/04j-dents.js";           // 🔨 bodywork that gives way, and stays so until it is repaired
import "../js/03zj-garage.js";          // 🔧 roadside garages: a mechanic beats the dents out
import "../js/04h-fleetdrive.js";      // how they drive, and which the city has
import "../js/04b-autos.js";
import "../js/04c-glbvehicles.js";
import "../js/04d-traffic.js";
import "../js/05-character.js";
import "../js/05b-wardrobe.js";
import "../js/05d-glbcloth.js";
import "../js/05c-outfitphoto.js";
import "../js/06-pedestrians.js";
import "../js/06b-minds.js";
import "../js/06c-cast.js";
import "../js/06cb-n6bare.js";       // 🧍 …the six grown-ups, bare: the wardrobe dresses them
import "../js/06a-bodies.js";
import "../js/06d-population.js";
import "../js/06da-where.js";        // 📍 which room or building somebody is in, at home and in the real places
import "../js/06db-localsdata.js";   // 👪 who lives in the real places
import "../js/06dc-localsnav.js";    // 🧭 their ways: footpaths, stairs, rooms
import "../js/06de-localsdraw.js";   // 🧍 …how they are seen: bodies, and those far off in the crowd
import "../js/06dg-localslook.js";  // 💇 …their hair, shirt buttons and prints, seen from near
import "../js/06df-localsmeals.js";  // 🍛 …what they eat from: thalis on the table, in the lap, on a mat
import "../js/06dd-locals.js";       // 👪 …and their life (the contract between these modules is at its top)
import "../js/06df-n6colours.js";     // 🎨 …the six grown-ups' clothes in colours of their own, on the people in their bodies
import "../js/06r-hinglish.js";
import "../js/06e-talk.js";
import "../js/06f-fight.js";
import "../js/06g-face.js";
import "../js/06h-facestudio.js";
import "../js/06i-actions.js";
import "../js/06j-fightpad.js";
import "../js/06k-brain.js";
import "../js/06l-react.js";
import "../js/06s-sight.js";      // 👁 real sight: what each person can see and hear, their glance, their face
import "../js/06m-gestures.js";
import "../js/06n-actionstudio.js";
import "../js/06o-relations.js";
import "../js/06p-society.js";
import "../js/06q-ages.js";
import "../js/06t-women.js";
import "../js/06v-ownmoves.js";
import "../js/06w-animset.js";
import "../js/06x-scenes.js";          // 👥 actions for many people at once (made in 🎞 Keyframe Studio)
import "../js/06z-skills.js";          // 🎯 skills residents learn by trying (throw, catch …), remembered by the whole city
import "../js/06za-skillkit.js";       // 🦵 kicking, jumping, lifting & carrying: learned when a day needs it; skill packs (also inside models)
import "../js/06zb-blood.js";          // 🩸 a hard knock draws blood (grown-ups only)
import "../js/06zd-emsplace.js";       // 🚑 …its roads, footways and crew in the real places
import "../js/06zc-emergency.js";      // 🚑 the 108 ambulance: crew, stretcher, casualty, ward
import "../js/05e-fashionstudio.js";
import "../js/05h-inventory.js";     // 🎒 each character's inventory: their clothes, shoes, hair, accessories (wear on / off)
import "../js/05i-saree.js";        // 🥻 sarees: the Nivi drape, and cloth that moves with her legs
import "../js/05f-softbody.js";
import "../js/05g-hairstudio.js";
import "../js/07-autorigger.js";
import "../js/08-animator.js";
import "../js/08c-nativeanim.js";
import "../js/08e-correctives.js";   // 🩹 a body's automatic corrective shape keys (Naina v12, Zara v11, Carol v9, Male v9), from the bones
import "../js/08f-morphnormals.js";   // 💡 the groin seam's lighting in deep bends (normals worked out again, only for a bent body near the camera)
import "../js/08d-modelinfo.js";   // ℹ every studio's Info button: a model's details and your .txt notes
import "../js/08b-studionav.js";
import "../js/09-rigstudio.js";
import "../js/09b-modelparts.js";
import "../js/09c-look.js";      // 🪞 Look Studio: face & body shape, age, skin, hair & eye colour, the crowd's looks
import "../js/06y-citizens.js";  // 👪 Citizens Studio: the city's base bodies by age group, 🎲 looks, starting things
import "../js/10-mocapstudio.js";
import "../js/10b-keystudio.js";
import "../js/11-controls.js";
import "../js/11c-worldmap.js";
import "../js/11d-worldstudio.js";
import "../js/11e-climb.js";
import "../js/11b-editor.js";
import "../js/12-main.js";
import "./own-model.js";     // 🧩 a model of the player's own, running inside the game (wllama)
import "./app-model.js";     // 🧩 …and inside the Android app, its own faster engine instead (only there)
import "./local-voice.js";   // 🔊 on-device voices (Supertonic 3 in a worker) for the AI on this phone

// loaders the boot code used to fetch from a CDN are part of the bundle now
LVS.ensureGLTFLoader = function () { return Promise.resolve(); };
LVS.ensureSkeletonUtils = function () { return Promise.resolve(); };
LVS.ensureFBXLoader = function () {
  if (THREE.FBXLoader) return Promise.resolve();
  return import("three/addons/loaders/FBXLoader.js").then(function (m) { THREE.FBXLoader = m.FBXLoader; });
};
