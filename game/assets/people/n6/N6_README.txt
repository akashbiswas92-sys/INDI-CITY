N6 EXPORTS - SIX NEW CAST CHARACTERS (README)
=============================================
Exported 2026-12-25, after you confirmed ("All good export").
Re-exported 2026-12-30 with Fat / Thin / Muscle build shape keys, after you confirmed
("Yes export once it passes"). What changed: section 0.
Teal, Leather and Kurta re-exported again 2026-12-31 with the clothes-fit fix of their Fat / Thin /
Muscle keys, after you confirmed ("Yes"). What changed: section 0a.
Saree re-exported 2026-12-31 with its clothes-fit fix, after you approved it. What changed: section 0b.
These are adult city residents for the game, built from your own Meshy models.
Folder: /home/user/N6_exports/


0. UPDATE 2026-12-30: BUILD SHAPE KEYS (RE-EXPORT)
--------------------------------------------------
All 12 GLBs were exported again from the same W.blend / G.blend files and replaced in this
folder. The colour-variant zips are the same files as on 2026-12-25.
What changed:
- New shape keys Fat, Thin and Muscle on the body "model" and on every worn piece (clothes,
  hair, beards, brows, shoes, nails, jewellery, headwear). In Blender each piece's key is
  driven from the body key. In the GLB they are the last 3 morph targets of each mesh, in that
  order, at 0 at rest and 0 in every clip. Eye_L, Eye_R, Teeth and Tongue have none.
  Largest body movement at 1, in mm (Fat / Thin / Muscle): Teal 20.8 / 13.9 / 10.6,
  Saree 19.7 / 12.6 / 7.0, Anarkali 21.8 / 14.4 / 7.4, Pagri 24.8 / 15.7 / 10.8,
  Kurta 26.1 / 16.4 / 10.0, Leather 24.8 / 15.7 / 10.7.
  How the game drives them: N6_game_handover.txt, section E.
- m_leather: the jacket hem is longer and its hem and collar edges and the jeans were fixed.
- m_kurta: the dhoti Thin key and the kurta Fat and Muscle keys were tweaked.
- Pieces that had no keys before now have only these 3: Teal Bracelet_Gold_R and
  Earring_Stud_L; Saree Acc_Bracelet_Gold, Acc_Earrings_Jhumka and Acc_Maang_Tikka; Kurta
  Acc_Gandhi_Topi_Cap and Hair_Grey_Short; Leather Watch_Steel. Every clip now has a weights
  track (all 0) for them. These are the only new animation channels.
- GLB vertex counts: Saree_Crimson_Silk +191, Anarkali Dress_Anarkali_Crimson +7 and body +30.
  The .blend counts did not change: the exporter splits these vertices off as exact copies
  because the new keys' normals differ across those corners. Leather Jacket_Leather_Black +18
  comes from the jacket fix.
- Everything else is the same as on 2026-12-25: all earlier shape keys and their rest values,
  clips, bones, skin weights, materials (with the 2026-12-25 patches: base colour, rest weights,
  MASK alpha) and images. Export settings and patches were the same.
- Each GLB is 10-15% larger (3 more morph targets per mesh, more animation weight columns).
Verification (a separate verifier; all 12 files PASS):
- The old content, rebuilt from these blends with the 3 keys stripped, equals the 2026-12-25
  files byte for byte (Teal, Saree, Anarkali, Pagri, Kurta). For Leather it differs only in the
  jacket and jeans data.
- The new keys match the .blend shape keys within 0.001 mm. Every old rest weight is unchanged
  and the new ones are 0.
- The genitals and anus do not move with the new keys (women 0.000 mm; men at most 0.001 mm).
- Clips: same names, channels and values as before; the new key columns are all 0.
- Nodes, skins (joints, inverse bind matrices), materials, textures and images are identical.
- gltf-transform 4.5.1 and three.js r187 load all 12 files with no errors. In three.js, Fat = 1
  set after the mixer update keeps every skinned position finite.
- Dressed renders of all six at rest look right; the Leather hem is visibly lower.
- In the men's blends, 106 loose body vertices (no faces) are left out by the exporter, as they
  were on 2026-12-25.
- The game's own loader (05-character.js loadFile, normalizeModel, 08c capture) keeps Fat, Thin
  and Muscle on every part they move.
Not checked then: mixes of Muscle with Fat or with Thin (the 2026-12-31 game check covers
Fat+Muscle and Thin+Muscle for clothes see-through on Teal, Leather and Kurta).
Compressed web copies (meshopt + WebP, same recipe as the copies in game/assets/people/n6) were
made from these game GLBs (Teal, Leather, Kurta and Saree: newer copies in out_fit, sections 0a and 0b). They are in the game repo since 2027-01-01 (game/assets/people/n6, see N6_WEB_NOTES.txt). They are
in /tmp/claude-0/s/342478707918/scratchpad/web_n6/out_keys/ with N6_WEB_NOTES.txt:
  N6_Teal_game.glb            43,790,412  fc805dfd684646bd5236be51a4f58f3c
  N6_Saree_game.glb           46,660,188  466c941d06dd1b849338dda99fd68ee2
  N6_Anarkali_game.glb        43,612,004  74493fe3747021e1471988545a3e4056
  N6_Pagri_game.glb           35,251,780  972697595e7668c9a90e1a3193e7f631
  N6_Kurta_game.glb           28,336,844  36d8c196cba2498478ba9ac65998f57b
  N6_Leather_game.glb         34,511,428  1273ae6c85ec7e15abf42f612a64cb71
  Saree is 46.66 MB (44.50 MiB) as a web copy: above the 45 MB limit used for the web copies on
  2026-12-25 (it was 40.93 MB then). The others are 28.3 to 43.8 MB.


0a. UPDATE 2026-12-31: CLOTHES FIT FIX FOR TEAL, LEATHER, KURTA (RE-EXPORT)
----------------------------------------------------------------------------
Replaced: N6_Teal_full.glb, N6_Teal_game.glb, N6_Leather_full/game.glb (one hard-linked
file) and N6_Kurta_full/game.glb (one hard-linked file). New sizes and md5: section 1.
Anarkali and Pagri and all colour-variant zips are unchanged. Saree followed later the same
day (section 0b).
Why: at some builds the body skin showed through the clothes (Teal Thin: the tunic front
pulled in more than the chest; Leather Muscle and Fat+Muscle at the armpit/side; Kurta small
pokes at Fat 1 when walking and running).
What changed (only this):
- The Fat, Thin and Muscle morph targets of these clothing meshes:
    Teal     Top_Teal_Tunic and Jeans_Blue (Fat, Thin, Muscle)
    Leather  Henley_Grey and Jacket_Leather_Black (Fat, Thin, Muscle)
    Kurta    Kurta_White (Fat, Thin, Muscle) and Dhoti_White (Fat only)
  The cloth now follows the body further at those builds (up to 13.6 mm more on the Teal
  tunic Thin key, which undoes an inward pull; 10.6 mm Leather, 10.3 mm Kurta).
- Nothing else: body keys, every other key, rest weights, base shapes, vertex counts,
  skin weights, bones, clips, materials and images are the same as in the 2026-12-30 files.
  With all build keys at 0 the characters are exactly as before.
Checks (all passed before each file was replaced):
- Compared with the 2026-12-30 file: the glTF JSON is identical except the min/max bounds of
  the changed morph targets, and every byte of the binary data outside those morph targets is
  identical. Every other morph target and mesh differs by exactly 0.
- Body "model" primitives (Skin, SkinGenital, SkinGroin / SkinAnus, face, mouth) are byte
  identical (same SHA-256): the genitals and anus did not change at all.
- The changed keys equal the Blender shape keys (largest difference 0.000001 mm).
- Same pipeline and patches as 2026-12-30 (rest weights, base colour, MASK alpha).
- Game check (the game's own torso see-through metric, all 10 build states including
  Fat+Muscle and Thin+Muscle mixes x 8 clips, against keys 0 of the same frame): 0 of 80
  cells fail for each of Teal, Leather and Kurta, on these game GLBs and on their web copies;
  the same as on the fixed .blend files. Some margins are thin (a few tenths of a mm).
  Before the fix: Teal 16, Leather 70, Kurta 46 of 80 failed.
New compressed web copies (same recipe, all checks pass), in the game repo since 2027-01-01; built
in /tmp/claude-0/s/342478707918/scratchpad/web_n6/out_fit/:
  N6_Teal_game.glb            43,814,032  28d2f9b36d8f5d1cf0f1bb5052dfc9f7
  N6_Leather_game.glb         34,517,196  8ecae740193534f0b18fc3bc1c74f867
  N6_Kurta_game.glb           28,343,212  8c6473745580c4d4e84e2a0fd4f03da8
The web copies of Anarkali and Pagri in out_keys (section 0) are still current; Saree: section 0b.


0b. UPDATE 2026-12-31: CLOTHES FIT FIX FOR SAREE (RE-EXPORT)
------------------------------------------------------------
Replaced: N6_Saree_full.glb (from W.blend) and N6_Saree_game.glb (from G.blend); they are two
separate files. New sizes and md5: section 1. N6_Saree_colour_variants.zip is unchanged.
Why: at some builds the body showed through the saree (45 of 80 cells of the game check failed
on the 2026-12-30 web copy).
What changed (only this):
- Saree_Crimson_Silk: its Fat / Thin / Muscle keys (by up to 7.5 mm: the saree fit round of
  2026-12-30 plus small Fat and Muscle nudges in this fix), the skin weights of 64 vertices
  along the pallu edge, and the base shape of 158 vertices (moved at most 9.9 mm). Its other 23
  keys keep their offsets (within 0.00001 mm); only their normals follow the new shape. In the
  GLB that is 92 vertices with new weights and 248 moved vertices, counting the exporter's seam
  copies. Same vertex counts (full 96,212; game 70,976 + 25,236), same triangles and UVs. The
  exporter put 31 seam-copy vertices in a different order, so the index list differs in 47
  places; every triangle corner has exactly the same UV as before.
- The Fat / Thin / Muscle keys of Acc_Gold_Jewellery (all three), Acc_Back_Chain and
  Acc_Choker_Pendant (Fat and Muscle), by up to 5.9 mm. These were made in the saree fit round
  of 2026-12-30 together with the saree keys and had not been exported before.
- Nothing else: body keys, every other mesh and key, rest weights, bones, clips, materials and
  images are the same as in the 2026-12-30 files.
Checks (all passed before each file was replaced):
- Compared with the 2026-12-30 file: the glTF JSON is identical except the min/max bounds of
  the changed data, 22 sparse morph targets whose non-zero count changed, and so the byte
  offsets and lengths of their buffer views (each file is 12,972 bytes larger). Every other
  buffer view is byte-identical (35,500 full, 35,502 game), and so is the content of all
  34,304 other accessors and every image.
- Body "model" primitives (Skin, SkinGenital, SkinGroin, face_parts, mouth_dark) are byte
  identical (same SHA-256): the genitals and groin did not change at all.
- The GLB matches the .blend files: every saree shape key and the changed jewellery keys
  within 0.000001 mm, the saree base positions exactly, the skin weights within 0.0000002 of
  Blender's (after the exporter's limit of 4 bones per vertex).
- Same pipeline and patches as 2026-12-30 (rest weights, base colour, MASK alpha).
- Game check (the same torso see-through metric as in 0a, 10 build states x 8 clips): 0 of 80
  cells fail on the full GLB, the game GLB and the new web copy (before: 45 of 80). These are
  the same numbers as on the fixed .blend files.
- The .blend files were not changed by the export (same md5 before and after).
New compressed web copy (same recipe, all its checks pass), in the game repo since 2027-01-01; built
in /tmp/claude-0/s/342478707918/scratchpad/web_n6/out_fit/:
  N6_Saree_game.glb           46,695,516  b6c4646194f6d6114be512fe25781bfe
  (46.70 MB, still above the 45 MB limit used for the 2026-12-25 web copies.)


1. FILES
--------
  file                                      bytes  md5
  N6_Teal_full.glb                    123,696,832  18a5a344089e25b476f4a11c9935b184
  N6_Teal_game.glb                    122,784,940  176ff4b0c514ee24ea5e5532bb3c321f
  N6_Teal_colour_variants.zip          24,019,110  986fc79929df1825a9a8757360a63c13
  N6_Saree_full.glb                   130,225,444  364d9b1e2ed5f4edde33d863462e1509
  N6_Saree_game.glb                   135,374,048  317146820dfa0e003601b18f49577fb4
  N6_Saree_colour_variants.zip         59,844,896  48bddc301e2bcc02ad02f73f324c62b1
  N6_Anarkali_full.glb                110,840,596  464b8272b6989009948e7a47f1872fc0
  N6_Anarkali_game.glb                112,774,068  fedbc9e23f1dce5a71d881e54f688321
  N6_Anarkali_colour_variants.zip      30,439,070  0b258d51afa79ef924e6b60f3c302c76
  N6_Pagri_full.glb                   103,225,420  526e66533ce6626b64859bb0f0a0243f
  N6_Pagri_game.glb                   115,732,316  535955770dc5f6fd9dce2c3e64d039d3
  N6_Pagri_colour_variants.zip        139,921,104  f7d944357c8982b6b757ecb47ccd7e91
  N6_Kurta_full.glb                    88,940,128  3de70f1acda638218adc39c8718d7d6a  (hard link)
  N6_Kurta_game.glb                    88,940,128  3de70f1acda638218adc39c8718d7d6a  (hard link: same file as the full GLB)
  N6_Kurta_colour_variants.zip         12,989,150  e207a973da2617e77e30cdf0059eccde
  N6_Leather_full.glb                 109,545,656  e16c02028ed9dac49ef0f5bcf5814bfe  (hard link)
  N6_Leather_game.glb                 109,545,656  e16c02028ed9dac49ef0f5bcf5814bfe  (hard link: same file as the full GLB)
  N6_Leather_colour_variants.zip       25,798,440  6d2929613ff52cd659a2310c0e68d924
  N6_citizens_preset.json                 152,931  99e612e1a6d5241980fa968d93f31723
  N6_game_handover.txt                     34,857  4091d2bedd37dc4109d9ad94b2482b3a
  N6_README.txt                             (this file)

Total: 1,644,824,790 bytes (1.64 GB) as listed.
On disk: 1,446,339,006 bytes (1.45 GB). The Kurta and Leather game GLBs are hard
links to their full GLBs (byte-identical), so each takes space only once.
Every GLB and zip was read back and checked by a separate verifier (glTF structure,
skin, morph targets, clips, images, zip contents and md5, re-import and dressed renders).


2. WHAT EACH GLB HOLDS
----------------------
All GLBs: one skin to SmartRigArmature (all bones of the rig: 240 for the women, 85 for
the men; up to 4 weights per vertex). Every mesh is skinned. All shape keys are morph
targets with normals; the key names are in mesh.extras.targetNames. One animation clip
per NLA track. Images are packed. Y-up. The body object is called "model". Its skin
materials start with "Skin" (Skin, SkinGenital, SkinGroin or SkinAnus), as the game expects.
"Body verts" is the GLB vertex count of the body mesh "model" alone (Blender count in brackets).
The key counts include Fat, Thin and Muscle (since 2026-12-30): the last 3 keys of every mesh
except Eye_L, Eye_R, Teeth and Tongue. Counts are the same in the full and game GLB.

w_teal - woman, teal tunic and jeans (Naina copy). Load height 1.62 m.
  12 objects: model 112 keys, Top_Teal_Tunic 27, Jeans_Blue 32, Hair_Shoulder_Wavy 38,
  Shoes_Flats 7, Nails 8, Teeth 59, Tongue 65, Eye_L 4, Eye_R 4, Bracelet_Gold_R 3,
  Earring_Stud_L 3. 362 morph targets in all.
  86 clips. Body verts 63,493 (54,494). All meshes: 198,878 full / 198,883 game.
  Images: full 11 (largest 4096, the hair); game 15 (largest 2048, the hair in 5 tiles).

w_saree - woman, crimson silk saree with gold jewellery (Zara copy). Load height 1.52 m.
  18 objects: model 95 keys, Saree_Crimson_Silk 26, Hair_Bun_Low 12, Eyelid_Cover 35,
  Lips_Decal 50, Teeth 59, Tongue 59, Eye_L 4, Eye_R 4, Nails 7, Sandals_Gold 7,
  Acc_Bindi 13, Acc_Gold_Jewellery 13, Acc_Back_Chain 6, Acc_Choker_Pendant 6,
  Acc_Bracelet_Gold 3, Acc_Earrings_Jhumka 3, Acc_Maang_Tikka 3. 405 morph targets.
  83 clips. Body verts 66,788 (49,940). All meshes: 230,788.
  Images: full 14 (largest 2040 x 3207, the saree); game 15 (largest 2048, saree in 2 tiles).

w_anarkali - woman, crimson anarkali dress and churidar (Carol copy). Load height 1.56 m.
  10 objects: model 108 keys, Dress_Anarkali_Crimson 36, Churidar_Red 29,
  Hair_Long_Open 47, Jutti_Gold 7, Eye_L 4, Eye_R 4, Nails 7, Teeth 59, Tongue 65.
  366 morph targets. 86 clips. Body verts 60,614 (50,834). All meshes: 183,687.
  Images: full 11 (largest 4080 x 2028, the dress); game 12 (largest 2048, dress in 2 tiles).

m_pagri - man, beige pagri, kurta and dhoti, beard. Load height 1.60 m.
  12 objects: model 102 keys, Beard_Full 102, Hair_Short 102, Acc_Pagri_Beige 20,
  Kurta_Beige 19, Dhoti_Beige 14, Chappal_Leather 7, Eye_L 4, Eye_R 4, Nails 7, Teeth 59,
  Tongue 59. 499 morph targets. 83 clips. Body verts 65,883 (47,649).
  All meshes: 167,998 full / 168,157 game.
  Images: full 13 (largest 4096 x 1984, the hair); game 19 (largest 2048: kurta 4 tiles,
  hair 3, beard 2). The hair keeps its custom normals.

m_kurta - elder, white kurta, dhoti and Gandhi topi, moustache. Load height 1.60 m.
  12 objects: model 102 keys, Kurta_White 37, Dhoti_White 34, Moustache_White 49, Teeth 59,
  Tongue 59, Eye_L 4, Eye_R 4, Nails 7, Chappal_Brown 7, Acc_Gandhi_Topi_Cap 3,
  Hair_Grey_Short 3. 368 morph targets. 83 clips. Body verts 65,883 (47,649).
  All meshes: 140,847. Images: 12 (largest 2048).

m_leather - man, leather jacket, henley, jeans and boots, moustache. Load height 1.60 m.
  17 objects: model 102 keys, Jacket_Leather_Black 36, Henley_Grey 45, Jeans_Black 14,
  Jeans_Black_Lining 15, Boots_Black 7, Hair_Short_Dark 31, Brows_Dark 34,
  Beard_Moustache 50, Beard_SoulPatch 49, Beard_Stubble 53, Eye_L 4, Eye_R 4, Nails 7,
  Teeth 59, Tongue 59, Watch_Steel 3. 572 morph targets. 83 clips.
  Body verts 65,883 (47,649). All meshes: 178,368. Images: 17 (largest 2048).

The women's blends have 6 more actions (VA_* shape-key actions, 89-92 in all). They
are not on NLA tracks, so they are not in the GLBs, as planned.


3. FULL VERSION AND GAME VERSION
--------------------------------
- _full.glb is exported from W.blend, the master. _game.glb is exported from G.blend.
- Use the _game.glb in the game. Every image in it is 2048 x 2048 or smaller.
- The only difference: textures larger than 2048 are cut into tiles of 2048 or less,
  at the same detail (exact pixel copies, no resizing). A tiled garment has one material
  per tile, named <material>_T1, _T2 ...
    w_teal      hair 4096 -> 5 tiles
    w_saree     saree 2040 x 3207 -> 2 tiles
    w_anarkali  dress 4080 x 2028 -> 2 tiles
    m_pagri     hair 4096 x 1984 -> 3 tiles, beard 2507 x 1243 -> 2, kurta 3064 -> 4;
                dhoti and pagri padded by 1-2 px to multiples of 4 (PNG)
    m_kurta, m_leather  nothing needed; full and game are the same file.
- No mesh was decimated. Bones, weights, shape keys, clips and the body are the same in
  both versions. The body GLB counts (60.6k to 66.8k) are under your 100k maximum and a
  little over the 60k ideal.


4. COLOUR-VARIANT ZIPS
----------------------
Each N6_<Name>_colour_variants.zip holds the garment colour textures for that
character. The files are stored without compression, byte-identical to the sources.
  full/tex/<Piece>__<variant>.jpg       for the full GLB (one image per piece)
  game/tex/<Piece>__<variant>.jpg       for the game GLB, pieces that are not tiled
                                        (the same files as full/tex)
  game/gtex/<Piece>__<variant>_T<k>.png for the game GLB, tiled pieces (one file per tile)
Contents:
  Teal      full/tex 17 (tunic 7, jeans 6, shoes 4); game/tex the same 17;
            game/gtex the 5 hair tiles (no colour variants) and colours_game.json
  Saree     full/tex 11 (saree 7, sandals 4); game/gtex 14 saree tiles (7 colours x 2);
            game/tex 4 sandals
  Anarkali  full/tex 17 (dress 7, churidar 6, jutti 4); game/gtex 14 dress tiles;
            game/tex 10 (churidar 6, jutti 4)
  Pagri     full/tex 22 (kurta 7, pagri 6, dhoti 5, chappal 4); game/gtex 45 (28 kurta
            tiles, 6 pagri and 5 dhoti PNGs, beard T1-T2, hair T1-T3, colours_game.json);
            game/tex 4 chappal
  Kurta     full/tex 18 (kurta 7, dhoti 5, chappal 4, topi 2); game/tex the same 18
  Leather   full/tex 29 (henley 7, jacket 6, jeans 6, lining 6, boots 4); game/tex the same 29
In all: 114 full-version files and 149 game-version files, plus 5 m_pagri hair and
beard tiles.

How the zips map to the preset (N6_citizens_preset.json):
- garment_colours["cast:<id>"].pieces.<Piece>.variants[].file is the path inside the
  zip for the full version, for example "full/tex/Jeans_Blue__indigo.jpg".
- variants[].game_files[] is a list of {material, file}: one per tile for the game
  version, for example "game/gtex/Saree_Crimson_Silk__crimson_T1.png". Set the map of
  each listed material to its file.
- game_tiled_without_variants[].game_tile_files[].file: the m_pagri hair and beard tiles.
- versions.full.variant_dir / versions.game.variant_dir: the zip folder.
- cast_ids.<id>.colour_variants_zip names the zip. The keys blend / blend_game now name
  the GLB made from that blend (N6_<Name>_full.glb / N6_<Name>_game.glb).
- Every rewritten key keeps the old work-folder path in <key>_source.
- The "cats" block (what the game reads) is unchanged. It was checked again with a
  Python copy of the game's cleanRnd()/sanitize() and with the game's own cleanRnd()
  from js/06y-citizens.js in node: nothing changes.
- How to load the characters and paste the preset: N6_game_handover.txt.


5. OPEN MINOR ITEMS
-------------------
In the GLBs (also in N6_game_handover.txt, EXPORT section):
 [FIXED by the patch at the end, no action needed] 1. w_teal and w_anarkali skin: the skin texture is in the emissive slot and the base
    colour is a white 4x4 placeholder. The game must move emissiveMap to map, or the
    skin looks white and self-lit. w_saree and the three men are wired normally.
 [FIXED by the patch at the end, no action needed] 2. The default morph weights hold export-time values, not rest values. Every clip
    sets them. With no clip playing, set all weights to 0 except Outfit_Fit = 1.
 [FIXED by the patch at the end, no action needed] 3. m_leather hair, brows and beard use alpha BLEND. The stubble layer can draw over the
    moustache and make it look thin. Use alpha MASK, or draw the moustache and chin patch
    after the stubble (renderOrder). m_pagri's hair and beard are BLEND too.
 4. Some glTF mesh names end in ".001" (the object names are plain): w_saree
    Acc_Back_Chain, Acc_Choker_Pendant, Acc_Gold_Jewellery, Sandals_Gold; w_anarkali
    Churidar_Red, Dress_Anarkali_Crimson, Hair_Long_Open; m_pagri Hair_Short; m_leather
    the 3 beard meshes.
 5. N6_Saree_full.glb only: the packed crimson saree image is a lossy JPEG copy of the
    PNG in W.blend (mean difference 2.1 of 255, not visible). The game GLB is exact.
 6. colours_game.json in the Teal and Pagri zips still holds old work-folder paths; use
    the preset instead. The Saree and Anarkali zips have no colours_game.json (the preset
    lists the same files; its colours_game_json is null there).
From the build (see new6_game_versions.txt and new6_final_check.txt):
 7. Body GLB counts are 60.6k to 66.8k: under the 100k maximum, over the 60k ideal.
 8. Some textures are not multiples of 4 (they meet the 2048 rule): w_teal shoes
    2048 x 2045, w_saree sandals 1937 x 1906, w_anarkali churidar 2022 x 2048 and jutti
    1018 x 956, m_leather boots, jacket and jeans.
 9. w_anarkali has some duplicate faces (body, hair, dress), so the exporter warns
    "mesh not valid". The GLB reads back correctly.
10. m_pagri: the hair is only a ring under the pagri, so the pagri must always be on. The
    beard is fuller and darker than the original's. With the pagri hidden, the crown
    differs a little between full and game version.
11. m_kurta: pale blotchy patches in the kurta and dhoti textures. The topi must stay on
    until the white forehead band in the body texture is repainted.
12. m_leather: small gaps under the collar points (8-29 px in some views), gaps between the
    raised sleeve and the collar in Reach_High, 6 inner-thigh skin pixels in one Run_Loop
    view, and the jacket is shorter than the original's (no ribbed hem band). Light henley
    colours show faint fold shading; tan and olive jackets show a few dark seam lines.
    2026-12-30: the jacket hem is now longer (lowest point 0.755-0.792 m, was 0.802-0.826 m)
    and covers the henley; the jacket hem and collar edges and the jeans were fixed. The other
    points above were not measured again.
13. w_saree: the saffron saree makes the shaded side of the choli red. The lips
    (Lips_Decal) do not follow the skin tone in the game.
14. Housekeeping: a stray folder /vtex (23 unused JPEGs, 8 MB) is still on the disk.
    Delete it by hand: rm -r /vtex


6. CREDITS
----------
CREDITS - INDI-CITY residents and the six new cast characters
=============================================================

THIRD-PARTY ASSET (needs attribution)
-------------------------------------
"Sikh Turban" (sikh_turban.glb)
  Author:  harshkumar4756
  Source:  Sketchfab
  Licence: Creative Commons Attribution 4.0 International (CC BY 4.0)
           https://creativecommons.org/licenses/by/4.0/
  Used as: a reference for the city residents' dastar (Sikh turban) headwear.
  Credit line for the game's credits screen or README:
    "Sikh Turban" by harshkumar4756 (Sketchfab), licensed under CC BY 4.0.
    Used as a reference for the residents' dastar.
  Note: none of the six new cast characters (w_teal, w_saree, w_anarkali,
  m_pagri, m_kurta, m_leather) uses or is derived from this asset. m_pagri's
  pagri was cut and rebuilt from the user's own Meshy model. The credit belongs
  to the residents who wear the dastar.

THE USER'S OWN ASSETS (no third-party credit needed)
----------------------------------------------------
Meshy-generated source models, made and uploaded by the user:
  - "BP_H19"                           -> w_teal (teal tunic, jeans, loafers, wavy hair)
  - "Crimson Silk and Gold"            -> w_saree (saree, choli, gold jewellery, sandals, bun)
  - "Crimson Elegance"                 -> w_anarkali (anarkali, churidar, sandals, long open hair)
  - "Man in Traditional Beige Attire"  -> m_pagri (pagri, shirt-kurta with sash, dhoti-trousers, slides, beard)
  - "Elder in White Kurta"             -> m_kurta (kurta, dhoti, chappals, Gandhi topi, moustache)
  - "Leather Resolve"                  -> m_leather (leather jacket, henley, cargo trousers, boots, watch, moustache)
  The clothes, hair, headwear, shoes and jewellery look were cut from these
  models and rebuilt in this project. For the three men, the face texture was
  also projected from them.
Bodies, rigs, shape keys and animation clips:
  The game's own Naina, Zara and Carol bodies (copies), and this project's male
  templates. Their genital and anus setup was made earlier in this project from
  models the user uploaded.
Made in this project:
  The garment colour variants (recoloured from the same textures). The w_teal
  bracelet and stud. The w_saree choker pendant, back chain and bindi. The
  jhumka, maang tikka and bangles came from this project's own jewellery set
  (res/acc/jewel_f_young). The m_leather watch was rebuilt from the original model's watch.

PATCH AFTER EXPORT (2026-12-25 17:31 UTC)
=========================================
The GLB files above were patched in place. Only the glTF JSON part changed; the mesh,
skin, animation and image data (the binary part) are byte-for-byte the same.
1. Starting shape-key values (mesh "weights"): the export had stored values from the
   moment of export (for example a squat correction at 0.76). They are now the rest
   values Blender shows: Outfit_Fit = 1 on the dressed body, clothes-fit pieces, hair
   and beard; Glute_Flex.L/R = 0.12; Leg_Spread_L/R small rest values; everything else 0.
   Every animation clip still sets its own values.
2. N6_Teal and N6_Anarkali (full and game): the materials Skin, SkinGenital, face_parts
   (and scalp_hair on Teal) had their real texture in the emission slot and a 4x4 white
   placeholder as base colour, so a lit game engine would show glowing skin. The real
   texture is now the base colour, emission is removed, roughness 0.68 (Skin*) / 0.55
   (others), the same as N6_Saree, Naina, Zara and Carol.
The md5 and byte sizes in the file list above are the patched ones.
3. N6_Leather (beard, moustache, soul patch, stubble, brows, hair) and N6_Pagri (beard,
   hair; full and game): alpha mode BLEND -> MASK with alphaCutoff 0.5. Blender drew them
   with hashed (dithered) alpha, which glTF cannot store; as BLEND they rendered patchy
   and badly sorted in a lit engine. MASK matches the Blender look (checked by re-import).
The 2026-12-30 re-export applied the same three patches again (Fat, Thin and Muscle rest at 0).
The sizes and md5 in section 1 are those of the final, patched 2026-12-30 files
(Teal, Leather and Kurta: the 2026-12-31 files, patched the same way).
