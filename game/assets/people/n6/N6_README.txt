N6 EXPORTS - SIX NEW CAST CHARACTERS (README)
=============================================
Exported 2026-12-25, after you confirmed ("All good export").
These are adult city residents for the game, built from your own Meshy models.
Folder: /home/user/N6_exports/


1. FILES
--------
  file                                      bytes  md5
  N6_Teal_full.glb                    110,876,712  b8d81ef09be103440f100404ba816794
  N6_Teal_game.glb                    109,961,164  b3e43205494583363498018cc6a0a8dc
  N6_Teal_colour_variants.zip          24,019,110  986fc79929df1825a9a8757360a63c13
  N6_Saree_full.glb                   114,827,700  9225fe52bdb44155589ded0b709bd723
  N6_Saree_game.glb                   119,998,472  31171062b8170bb84b680ad635cd7767
  N6_Saree_colour_variants.zip         59,844,896  48bddc301e2bcc02ad02f73f324c62b1
  N6_Anarkali_full.glb                 99,137,100  c2b527b133891db81eaac4dba944c138
  N6_Anarkali_game.glb                101,063,884  a2d4066566bf4f9a3c7bccd87738f393
  N6_Anarkali_colour_variants.zip      30,439,070  0b258d51afa79ef924e6b60f3c302c76
  N6_Pagri_full.glb                    92,385,040  cb6ff5f2124de306e3e8f2cd7dd629d2
  N6_Pagri_game.glb                   104,865,340  12013762fee3699ebf1164690b876285
  N6_Pagri_colour_variants.zip        139,921,104  f7d944357c8982b6b757ecb47ccd7e91
  N6_Kurta_full.glb                    80,427,496  94615f96e7581343d8abf211e71cc0db  (hard link)
  N6_Kurta_game.glb                    80,427,496  94615f96e7581343d8abf211e71cc0db  (hard link: same file as the full GLB)
  N6_Kurta_colour_variants.zip         12,989,150  e207a973da2617e77e30cdf0059eccde
  N6_Leather_full.glb                  97,914,364  f00b8f8a8664c2259f9d5c586ff2f901  (hard link)
  N6_Leather_game.glb                  97,914,364  f00b8f8a8664c2259f9d5c586ff2f901  (hard link: same file as the full GLB)
  N6_Leather_colour_variants.zip       25,798,440  6d2929613ff52cd659a2310c0e68d924
  N6_citizens_preset.json                 148,013  548f2040e5324d0922838bfd34d3fb20
  N6_game_handover.txt                     25,535  94f47f1c141798fe84ff30ac789cfb51
  N6_README.txt                             (this file)

Total: 1,502,980,786 bytes (1.50 GB) as listed.
On disk: 1,324,640,182 bytes (1.32 GB). The Kurta and Leather game GLBs are hard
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

w_teal - woman, teal tunic and jeans (Naina copy). Load height 1.62 m.
  12 objects: model 109 keys, Top_Teal_Tunic 24, Jeans_Blue 29, Hair_Shoulder_Wavy 35,
  Shoes_Flats 4, Nails 5, Teeth 59, Tongue 65, Eye_L 4, Eye_R 4, Bracelet_Gold_R 0,
  Earring_Stud_L 0. 338 morph targets in all.
  86 clips. Body verts 63,493 (54,494). All meshes: 198,878 full / 198,883 game.
  Images: full 11 (largest 4096, the hair); game 15 (largest 2048, the hair in 5 tiles).

w_saree - woman, crimson silk saree with gold jewellery (Zara copy). Load height 1.52 m.
  18 objects: model 92 keys, Saree_Crimson_Silk 23, Hair_Bun_Low 9, Eyelid_Cover 32,
  Lips_Decal 47, Teeth 59, Tongue 59, Eye_L 4, Eye_R 4, Nails 4, Sandals_Gold 4,
  Acc_Bindi 10, Acc_Gold_Jewellery 10, Acc_Back_Chain 3, Acc_Choker_Pendant 3,
  Acc_Bracelet_Gold 0, Acc_Earrings_Jhumka 0, Acc_Maang_Tikka 0. 363 morph targets.
  83 clips. Body verts 66,788 (49,940). All meshes: 230,597.
  Images: full 14 (largest 2040 x 3207, the saree); game 15 (largest 2048, saree in 2 tiles).

w_anarkali - woman, crimson anarkali dress and churidar (Carol copy). Load height 1.56 m.
  10 objects: model 105 keys, Dress_Anarkali_Crimson 33, Churidar_Red 26,
  Hair_Long_Open 44, Jutti_Gold 4, Eye_L 4, Eye_R 4, Nails 4, Teeth 59, Tongue 65.
  348 morph targets. 86 clips. Body verts 60,584 (50,834). All meshes: 183,650.
  Images: full 11 (largest 4080 x 2028, the dress); game 12 (largest 2048, dress in 2 tiles).

m_pagri - man, beige pagri, kurta and dhoti, beard. Load height 1.60 m.
  12 objects: model 99 keys, Beard_Full 99, Hair_Short 99, Acc_Pagri_Beige 17,
  Kurta_Beige 16, Dhoti_Beige 11, Chappal_Leather 4, Eye_L 4, Eye_R 4, Nails 4, Teeth 59,
  Tongue 59. 475 morph targets. 83 clips. Body verts 65,883 (47,649).
  All meshes: 167,998 full / 168,157 game.
  Images: full 13 (largest 4096 x 1984, the hair); game 19 (largest 2048: kurta 4 tiles,
  hair 3, beard 2). The hair keeps its custom normals.

m_kurta - elder, white kurta, dhoti and Gandhi topi, moustache. Load height 1.60 m.
  12 objects: model 99 keys, Kurta_White 34, Dhoti_White 31, Moustache_White 46, Teeth 59,
  Tongue 59, Eye_L 4, Eye_R 4, Nails 4, Chappal_Brown 4, Acc_Gandhi_Topi_Cap 0,
  Hair_Grey_Short 0. 344 morph targets. 83 clips. Body verts 65,883 (47,649).
  All meshes: 140,847. Images: 12 (largest 2048).

m_leather - man, leather jacket, henley, jeans and boots, moustache. Load height 1.60 m.
  17 objects: model 99 keys, Jacket_Leather_Black 33, Henley_Grey 42, Jeans_Black 11,
  Jeans_Black_Lining 12, Boots_Black 4, Hair_Short_Dark 28, Brows_Dark 31,
  Beard_Moustache 47, Beard_SoulPatch 46, Beard_Stubble 50, Eye_L 4, Eye_R 4, Nails 4,
  Teeth 59, Tongue 59, Watch_Steel 0. 533 morph targets. 83 clips.
  Body verts 65,883 (47,649). All meshes: 178,350. Images: 17 (largest 2048).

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
