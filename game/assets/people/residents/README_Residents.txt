SIX ADULT RESIDENTS - EXPORT (2027-01-01)
==========================================

Exported from the round-7 masters (S/res/clip/<id>.blend) and phone LOD files (S/res/lod/<id>_{near,far}_{body,parts}.blend),
with your confirmation. The source .blend files were only read: their md5 is the same before and after the export (42 files).
Residents: f_young, f_mid, f_elder (women), m_young, m_mid, m_elder (men).

1. FOLDERS
----------
full/       <id>_full.glb          The detailed version of each resident (one file): body + eyes, teeth, tongue, nails + EVERY piece
                                   (hair, beards, headwear incl. all 13 dastar colours, hijabs, jewellery, bag) as separate named objects,
                                   all skinned to the one rig; all shape keys (morph targets WITH morph normals); all clips.
phone/<id>/ <id>_phone_near_body.glb  Phone near body: body + eyes/teeth/tongue/nails, rig, face + corrective keys, NO clips.
                                   Morph normals only on the 6 main face keys (JawOpen, MouthSmile_L/R, Blink, EyeBlink_L/R).
            <id>_phone_far_body.glb   Phone far body: rig, 5 keys (JawOpen, Blink, Breath, V_aa, V_O), NO clips, no morph normals.
            <id>_phone_near_<Piece>.glb / <id>_phone_far_<Piece>.glb   one GLB per piece (every piece of the parts file, not only the
                                   default look), skinned to the same rig by bone names; near with morph normals only on the 6 main
                                   face keys (if the piece has them), far without morph normals; no clips.
clips/      men_clips.glb          ONE clip-only file shared by the three men (35 clips: 31 everyday + 4 elder clips).
            f_young_clips.glb, f_mid_clips.glb, f_elder_clips.glb   one clip-only file per woman (31 / 35 / 35 clips).
manifests/  <id>.pieces.json, <id>.colours.json   copies of the masters' manifests (pieces, kinds, slots, religion, default look,
                                   worn-with / hides / requires rules, looks, rest key values, cast id, groups, ages, credits; colour variants).
Residents_game_loader_change.diff  reference only: the small loader change for clip-only GLBs (section 7). The game was NOT changed.

The GLBs are the raw exports (PNG/JPEG images, no Draco, no meshopt), like the N6 files. The game's build step
(tools/compress-assets.mjs: prune + WebP q85 + meshopt QUANTIZE) makes the web copies; the "after game compression" sizes below
were measured with that recipe (S/webtool, same as the prototype).

2. PHONE SIZES (MB = 10^6 bytes; raw export / after the game's compression)
-------------------------------------------------------------------------
Target from the prototype: each phone body about 2 MB or less after the game's compression (prototype: near 1.18-1.82, far 0.18-0.24).
id       near body         far body          default look near (n)       default look far            all pieces near/far  
f_young  6.64 / 1.65       0.71 / 0.25       1.23 / 0.70 (3)             0.65 / 0.42                 15 pieces: 2.80 / 1.62 game
         default look: Acc_Bracelets_Gold, Acc_Earrings_Jhumka, Hair_Open
f_mid    6.74 / 1.38       0.67 / 0.23       1.38 / 0.34 (3)             0.58 / 0.27                 15 pieces: 2.79 / 1.67 game
         default look: Acc_Bracelets_Gold, Acc_Earrings_Jhumka, Hair_Bun
f_elder  7.54 / 1.91       0.73 / 0.25       1.41 / 0.36 (3)             0.59 / 0.28                 15 pieces: 2.91 / 1.76 game
         default look: Acc_Bracelets_Gold, Acc_Earrings_Jhumka, Hair_Bun
m_young  5.86 / 1.27       0.72 / 0.20       5.22 / 1.47 (3)             1.20 / 0.40                 26 pieces: 7.96 / 2.44 game
         default look: Acc_Kara_Bracelet, Acc_Turban_Navy, Beard_Punjabi_Full
m_mid    5.76 / 1.25       0.70 / 0.20       10.50 / 3.77 (3)            1.94 / 0.67                 26 pieces: 10.74 / 2.77 game
         default look: Acc_Kara_Bracelet, Acc_Turban_Navy, Beard_Punjabi_Full
m_elder  5.94 / 1.23       0.68 / 0.19       10.65 / 4.00 (3)            2.01 / 0.73                 26 pieces: 11.07 / 2.85 game
         default look: Acc_Kara_Bracelet, Acc_Turban_Navy, Beard_Punjabi_Full
men_clips      raw 1.78 MB, after game compression 1.33 MB
f_young_clips  raw 1.59 MB, after game compression 1.16 MB
f_mid_clips    raw 1.81 MB, after game compression 1.34 MB
f_elder_clips  raw 1.76 MB, after game compression 1.32 MB
A phone resident downloads: near (or far) body + its pieces + one clip file (men share one). For example m_mid near,
default look: body + 3 pieces + men_clips.

Punjabi beard (task item 4). Reduced at phone export: morph-target movements below 0.1 mm per vertex were set to exactly 0
(only those; the largest change on any vertex in any key is 0.1 mm, which cannot be seen). Sizes after the game's compression:
  m_young  near 1.28 -> 1.14 MB (-11 %), far 0.29 -> 0.28 MB
  m_mid    near 3.83 -> 3.44 MB (-10 %), far 0.56 -> 0.55 MB
  m_elder  near 3.99 -> 3.67 MB (-8 %), far 0.61 -> 0.61 MB
A bigger cut is NOT possible without visible loss: the textures are 1.29 MB (halving them gives a mean colour error of
8-11/255 and 0.5-14 % of the alpha-cut hair edges flip), and the 31 face keys on 9.2k vertices are dense (they really move
almost every vertex). Reducing the strands or dropping face keys from the beard would be visible. The far beard was already
small. So the near beard stays the largest piece (1.1-3.7 MB).

3. WHAT EACH RESIDENT HOLDS (from the full GLB)
-----------------------------------------------
f_young - height 1.500 m, cast id cast:resfyoung. Rig SmartRigArmature, 238 joints. Clips: 83. Images: 9 (largest side 2048 px).
  Objects (21): Acc_Bag_Jhola 72 v / 0 keys; Acc_Bindi 40 v / 15 keys; Acc_Bracelets_Gold 4320 v / 0 keys; Acc_Cross_Pendant_Chain 3228 v / 5 keys; Acc_Earrings_Jhumka 1308 v / 0 keys; Acc_Hijab_Black 25494 v / 5 keys; Acc_Hijab_Cream 25494 v / 5 keys; Acc_Kara_Bracelet 320 v / 0 keys; Acc_Maang_Tikka 394 v / 15 keys; Acc_Mangalsutra_Necklace 5004 v / 5 keys; Acc_Necklace_Rani 5622 v / 5 keys; Acc_Sindoor 24 v / 2 keys; Eye_L 1082 v / 4 keys; Eye_R 1082 v / 4 keys; Hair_Bun 4853 v / 0 keys; Hair_Open 73462 v / 0 keys; Hair_Ponytail 27039 v / 0 keys; model 66788 v / 91 keys; Nails 6720 v / 4 keys; Teeth 4012 v / 59 keys; Tongue 478 v / 59 keys
  Body "model" keys (91): Labia_Tuck, Anus_Open, Vulva_Wide, Vulva_Open, Anus_Pucker, Genital_Rest, Labia_Retract, Cervix_Rest, Anus_Squat, JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Labia_Part, Breath, Fix_Sq_Cleft, Glute_Flex.L, Glute_Relax.L, Glute_Lift.L, Glute_Flex.R, Glute_Relax.R, Glute_Lift.R, Fix_Sq_Groin, Fix_Sq_HipFlow.L, Fix_Sq_HipFlow.R, Fix_Sq_AnusCrack, Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R, Arm_Raise_L, Leg_Spread_L, Arm_Raise_R, Leg_Spread_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Bindi (15): BrowOuterUp_L, BrowDown_L, BrowOuterUp_R, BrowDown_R, BrowInnerUp, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Pout, Thinking, Tease
  Keys of Acc_Cross_Pendant_Chain, Acc_Hijab_Black, Acc_Hijab_Cream, Acc_Mangalsutra_Necklace, Acc_Necklace_Rani (5): Breath, Arm_Raise_L, Arm_Raise_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Maang_Tikka (15): BrowDown_R, BrowInnerUp, Sad, Angry, Surprise, Fear, Disgust, Pout, BrowOuterUp_L, BrowDown_L, BrowOuterUp_R, Contempt, Smirk, Thinking, Tease
  Keys of Acc_Sindoor (2): Fit_Hair_Open, Fit_Hair_Ponytail
  Keys of Eye_L, Eye_R (4): EyeLook_Left, EyeLook_Right, EyeLook_Up, EyeLook_Down
  Keys of Nails (4): Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R
  Keys of Teeth, Tongue (59): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U
  Default morph weights (rest values; everything else 0): {"model": {"Glute_Flex.L": 0.12, "Glute_Flex.R": 0.12, "Leg_Spread_L": 0.095977, "Leg_Spread_R": 0.135558}}
  Clips in the full GLB: T_Pose, Idle, Walk_Loop, Swim_Freestyle_Loop, Walk_InPlace, Run_Loop, Run_InPlace, Walk_Back_Loop, Strafe_L_Loop, Strafe_R_Loop, Crouch_Walk_Loop, Crouch_Idle, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Jump_Start, Jump_Air_Loop, Jump_Land, Sit_Down, Sit_Idle, Stand_Up, Kneel_Down, Kneel_Idle, Kneel_Up, Lie_Down, Lying_Idle_Back, Roll_Over, Get_Up, Prone_Lie_Flat, Prone_On_Elbows_Idle, Prone_Crawl_Loop, Hit_Reaction, Stumble, Fall_And_Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Reach_High, Pick_Up, Grab, Open_Door, Push, Pull, Grab_Pick_Over_Shoulder, Carry_Shoulder_Idle, Carry_Shoulder_Walk_Loop, Climb_Pipe_Loop, Fight_Idle_Loop, Combo_Jab_Cross_Hook, Combo_Kicks, Block, Dodge, Swim_Breaststroke_Underwater_Loop, Tread_Water_Loop, Drowning_Struggle_Loop, Expressions_Showcase, Talk_Visemes_Showcase, Walk, Sprint, Wave, Sit_Eat, Drink, Jump, Jump_Over, Punch, Kick, Squat, Climb_Wall, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder

f_mid - height 1.611 m, cast id cast:resfmid. Rig SmartRigArmature, 240 joints. Clips: 86. Images: 9 (largest side 2048 px).
  Objects (21): Acc_Bag_Jhola 72 v / 0 keys; Acc_Bindi 40 v / 15 keys; Acc_Bracelets_Gold 4320 v / 0 keys; Acc_Cross_Pendant_Chain 3298 v / 5 keys; Acc_Earrings_Jhumka 1308 v / 0 keys; Acc_Hijab_Black 26276 v / 5 keys; Acc_Hijab_Cream 26276 v / 5 keys; Acc_Kara_Bracelet 320 v / 0 keys; Acc_Maang_Tikka 394 v / 15 keys; Acc_Mangalsutra_Necklace 5064 v / 5 keys; Acc_Necklace_Rani 5622 v / 5 keys; Acc_Sindoor 24 v / 2 keys; Eye_L 1082 v / 4 keys; Eye_R 1082 v / 4 keys; Hair_Bun 1406 v / 0 keys; Hair_Open 73530 v / 0 keys; Hair_Ponytail 27039 v / 0 keys; model 63280 v / 106 keys; Nails 6720 v / 4 keys; Teeth 4012 v / 59 keys; Tongue 478 v / 65 keys
  Body "model" keys (106): Labia_Tuck, Anus_Open, Vulva_Wide, Vulva_Open, Anus_Pucker, Genital_Rest, Labia_Retract, Cervix_Rest, Anus_Squat, JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath, Glute_Flex.L, Glute_Relax.L, Glute_Lift.L, Glute_Flex.R, Glute_Relax.R, Glute_Lift.R, Fix_Cr_ThighSpike, Fix_Sq_Cleft.L, Fix_Sq_Cleft.R, Fix_Sq_Groin.L, Fix_Sq_Groin.R, Fix_Sq_Glute.L, Fix_Sq_Glute.R, Fix_Sq_InThigh.L, Fix_Sq_InThigh.R, Fix_Sq_GroinFill.L, Fix_Sq_GroinFill.R, Fix_Sq_ThighSpike.R, Fix_Sq_ThighSpike.L, Fix_Kn_Thigh.R, Fix_Kn_Crease.R, Fix_Sq_HipFlow.L, Fix_Sq_HipFlow.R, Labia_Part, Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R, Arm_Raise_L, Leg_Spread_L, Arm_Raise_R, Leg_Spread_R, Arm_Up_L, Arm_Up_R, Fix_Sq_DeepCrease.L, Fix_Sq_DeepCrease.R, Fix_Sq_CleftFlat
  Keys of Acc_Bindi (15): BrowOuterUp_L, BrowDown_L, BrowOuterUp_R, BrowDown_R, BrowInnerUp, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Pout, Thinking, Tease
  Keys of Acc_Cross_Pendant_Chain, Acc_Hijab_Black, Acc_Hijab_Cream, Acc_Mangalsutra_Necklace, Acc_Necklace_Rani (5): Breath, Arm_Raise_L, Arm_Raise_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Maang_Tikka (15): BrowDown_L, BrowDown_R, BrowInnerUp, Sad, Angry, Surprise, Fear, Disgust, BrowOuterUp_L, BrowOuterUp_R, Contempt, Smirk, Pout, Thinking, Tease
  Keys of Acc_Sindoor (2): Fit_Hair_Open, Fit_Hair_Ponytail
  Keys of Eye_L, Eye_R (4): EyeLook_Left, EyeLook_Right, EyeLook_Up, EyeLook_Down
  Keys of Nails (4): Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R
  Keys of Teeth (59): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U
  Keys of Tongue (65): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, LickU_L, LickU_C, LickU_R, LickL_L, LickL_C, LickL_R
  Default morph weights (rest values; everything else 0): {"model": {"Glute_Flex.L": 0.12, "Glute_Flex.R": 0.12, "Leg_Spread_L": 0.204639, "Leg_Spread_R": 0.230691}}
  Clips in the full GLB: T_Pose, Idle, Walk_Loop, Swim_Freestyle_Loop, Walk_InPlace, Run_Loop, Run_InPlace, Walk_Back_Loop, Strafe_L_Loop, Strafe_R_Loop, Crouch_Walk_Loop, Crouch_Idle, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Jump_Start, Jump_Air_Loop, Jump_Land, Sit_Down, Sit_Idle, Stand_Up, Kneel_Down, Kneel_Idle, Kneel_Up, Lie_Down, Lying_Idle_Back, Roll_Over, Get_Up, Prone_Lie_Flat, Prone_On_Elbows_Idle, Prone_Crawl_Loop, Hit_Reaction, Stumble, Fall_And_Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Reach_High, Pick_Up, Grab, Open_Door, Push, Pull, Grab_Pick_Over_Shoulder, Carry_Shoulder_Idle, Carry_Shoulder_Walk_Loop, Climb_Pipe_Loop, Fight_Idle_Loop, Combo_Jab_Cross_Hook, Combo_Kicks, Block, Dodge, Swim_Breaststroke_Underwater_Loop, Tread_Water_Loop, Drowning_Struggle_Loop, Expressions_Showcase, Talk_Visemes_Showcase, Walk, Sprint, Wave, Sit_Eat, Drink, Jump, Jump_Over, Punch, Kick, Squat, Climb_Wall, Tongue_Out, Lip_Lick, TH_Sound, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder

f_elder - height 1.555 m, cast id cast:resfelder. Rig SmartRigArmature, 240 joints. Clips: 86. Images: 9 (largest side 2048 px).
  Objects (21): Acc_Bag_Jhola 72 v / 0 keys; Acc_Bindi 40 v / 15 keys; Acc_Bracelets_Gold 4320 v / 0 keys; Acc_Cross_Pendant_Chain 3578 v / 5 keys; Acc_Earrings_Jhumka 1308 v / 0 keys; Acc_Hijab_Black 25834 v / 5 keys; Acc_Hijab_Cream 25834 v / 5 keys; Acc_Kara_Bracelet 320 v / 0 keys; Acc_Maang_Tikka 394 v / 15 keys; Acc_Mangalsutra_Necklace 5564 v / 5 keys; Acc_Necklace_Rani 5622 v / 5 keys; Acc_Sindoor 24 v / 2 keys; Eye_L 1082 v / 4 keys; Eye_R 1082 v / 4 keys; Hair_Bun 6073 v / 0 keys; Hair_Open 73600 v / 0 keys; Hair_Ponytail 27039 v / 0 keys; model 60574 v / 104 keys; Nails 6720 v / 4 keys; Teeth 4012 v / 59 keys; Tongue 478 v / 65 keys
  Body "model" keys (104): Labia_Tuck, Anus_Open, Vulva_Wide, Vulva_Open, Anus_Pucker, Genital_Rest, Labia_Retract, Cervix_Rest, Anus_Squat, JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Labia_Part, Breath, Glute_Flex.L, Glute_Relax.L, Glute_Lift.L, Glute_Flex.R, Glute_Relax.R, Glute_Lift.R, Fix_Sq_Cleft.L, Fix_Sq_Cleft.R, Fix_Sq_Groin.L, Fix_Sq_Groin.R, Fix_Sq_Glute.L, Fix_Sq_Glute.R, Fix_Kn_Thigh.R, Fix_Kn_Crease.R, Fix_Sq_GroinFill, Fix_Kn_Crease.L, Fix_Sq_VulvaOpen, Fix_Sq_Mons, Fix_Sq_Hood, Fix_Sq_Perineum, Fix_Sq_Anus, Fix_Sq_VulvaSym, Fix_Sq_HipFlow.L, Fix_Sq_HipFlow.R, Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R, Arm_Raise_L, Leg_Spread_L, Arm_Raise_R, Leg_Spread_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Bindi (15): BrowOuterUp_L, BrowDown_L, BrowOuterUp_R, BrowDown_R, BrowInnerUp, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Pout, Thinking, Tease
  Keys of Acc_Cross_Pendant_Chain, Acc_Hijab_Black, Acc_Hijab_Cream, Acc_Mangalsutra_Necklace, Acc_Necklace_Rani (5): Breath, Arm_Raise_L, Arm_Raise_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Maang_Tikka (15): BrowDown_L, BrowDown_R, BrowInnerUp, Sad, Angry, Surprise, Fear, Disgust, BrowOuterUp_L, BrowOuterUp_R, Contempt, Smirk, Pout, Thinking, Tease
  Keys of Acc_Sindoor (2): Fit_Hair_Open, Fit_Hair_Ponytail
  Keys of Eye_L, Eye_R (4): EyeLook_Left, EyeLook_Right, EyeLook_Up, EyeLook_Down
  Keys of Nails (4): Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R
  Keys of Teeth (59): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U
  Keys of Tongue (65): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, LickU_L, LickU_C, LickU_R, LickL_L, LickL_C, LickL_R
  Default morph weights (rest values; everything else 0): {"model": {"Glute_Flex.L": 0.12, "Glute_Flex.R": 0.12, "Leg_Spread_L": 0.051454, "Leg_Spread_R": 0.068985}}
  Clips in the full GLB: T_Pose, Idle, Walk_Loop, Swim_Freestyle_Loop, Walk_InPlace, Run_Loop, Run_InPlace, Walk_Back_Loop, Strafe_L_Loop, Strafe_R_Loop, Crouch_Walk_Loop, Crouch_Idle, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Jump_Start, Jump_Air_Loop, Jump_Land, Sit_Down, Sit_Idle, Stand_Up, Kneel_Down, Kneel_Idle, Kneel_Up, Lie_Down, Lying_Idle_Back, Roll_Over, Get_Up, Prone_Lie_Flat, Prone_On_Elbows_Idle, Prone_Crawl_Loop, Hit_Reaction, Stumble, Fall_And_Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Reach_High, Pick_Up, Grab, Open_Door, Push, Pull, Grab_Pick_Over_Shoulder, Carry_Shoulder_Idle, Carry_Shoulder_Walk_Loop, Climb_Pipe_Loop, Fight_Idle_Loop, Combo_Jab_Cross_Hook, Combo_Kicks, Block, Dodge, Swim_Breaststroke_Underwater_Loop, Tread_Water_Loop, Drowning_Struggle_Loop, Expressions_Showcase, Talk_Visemes_Showcase, Walk, Sprint, Wave, Sit_Eat, Drink, Jump, Jump_Over, Punch, Kick, Squat, Climb_Wall, Tongue_Out, Lip_Lick, TH_Sound, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder

m_young - height 1.592 m, cast id cast:resmyoung. Rig SmartRigArmature, 85 joints. Clips: 83. Images: 23 (largest side 2048 px).
  Objects (32): Acc_Bag_Jhola 72 v / 0 keys; Acc_Chain_Gold 1920 v / 5 keys; Acc_Cross_Pendant_Chain 3768 v / 5 keys; Acc_Kara_Bracelet 720 v / 0 keys; Acc_Parsi_Topi_Cap 2993 v / 0 keys; Acc_Taqiyah_Cap 9922 v / 0 keys; Acc_Tilak 32 v / 0 keys; Acc_Turban_Black 30215 v / 0 keys; Acc_Turban_Bottle_Green 30215 v / 0 keys; Acc_Turban_Kesri_Orange 30215 v / 0 keys; Acc_Turban_Light_Pink 30215 v / 0 keys; Acc_Turban_Maroon 30215 v / 0 keys; Acc_Turban_Mustard 30215 v / 0 keys; Acc_Turban_Navy 30215 v / 0 keys; Acc_Turban_Olive 30215 v / 0 keys; Acc_Turban_Rani_Pink 30215 v / 0 keys; Acc_Turban_Royal_Blue 30215 v / 0 keys; Acc_Turban_Saffron 30215 v / 0 keys; Acc_Turban_Sky_Blue 30215 v / 0 keys; Acc_Turban_White 30215 v / 0 keys; Beard 4525 v / 49 keys; Beard_Moustache 1493 v / 49 keys; Beard_NoMoustache 3646 v / 49 keys; Beard_Punjabi_Full 6065 v / 49 keys; Eye_L 1082 v / 4 keys; Eye_R 1082 v / 4 keys; Hair 3879 v / 1 keys; Hair_Receding 2037 v / 1 keys; model 65883 v / 98 keys; Nails 6720 v / 4 keys; Teeth 4012 v / 59 keys; Tongue 478 v / 59 keys
  Body "model" keys (98): Scrotum_Fix, Scrotum_Forward, Scrotum_Detail1, Scrotum_Detail2, Scrotum_Detail3, Scrotum_Detail4, Penis_Detail1, Penis_Detail2, Penis_Detail3, Shaft_Forward, Shaft_Back, Foreskin_Forward, Foreskin_25, Foreskin_30, Foreskin_35, Foreskin_40, Foreskin_50, Foreskin_75, Foreskin_Back, Anus_Squat, JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath, Fix_Sq_Cleft, Fix_Sq_AnusCrack, Glute_Flex.L, Glute_Relax.L, Glute_Lift.L, Glute_Flex.R, Glute_Relax.R, Glute_Lift.R, Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R, Arm_Raise_L, Leg_Spread_L, Arm_Raise_R, Leg_Spread_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Chain_Gold, Acc_Cross_Pendant_Chain (5): Breath, Arm_Raise_L, Arm_Raise_R, Arm_Up_L, Arm_Up_R
  Keys of Beard, Beard_Moustache, Beard_NoMoustache, Beard_Punjabi_Full (49): JawOpen, MouthSmile_L, MouthFrown_L, MouthStretch_L, NoseSneer_L, CheekSquint_L, MouthSmile_R, MouthFrown_R, MouthStretch_R, NoseSneer_R, CheekSquint_R, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, BrowOuterUp_L, BrowOuterUp_R
  Keys of Eye_L, Eye_R (4): EyeLook_Left, EyeLook_Right, EyeLook_Up, EyeLook_Down
  Keys of Hair, Hair_Receding (1): Cap_Press
  Keys of Nails (4): Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R
  Keys of Teeth, Tongue (59): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U
  Default morph weights (rest values; everything else 0): {"model": {"Glute_Flex.L": 0.12, "Glute_Flex.R": 0.12, "Leg_Spread_L": 0.115106, "Leg_Spread_R": 0.116759}}
  Clips in the full GLB: T_Pose, Idle, Walk_Loop, Swim_Freestyle_Loop, Walk_InPlace, Run_Loop, Run_InPlace, Walk_Back_Loop, Strafe_L_Loop, Strafe_R_Loop, Crouch_Walk_Loop, Crouch_Idle, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Jump_Start, Jump_Air_Loop, Jump_Land, Sit_Down, Sit_Idle, Stand_Up, Kneel_Down, Kneel_Idle, Kneel_Up, Lie_Down, Lying_Idle_Back, Roll_Over, Get_Up, Prone_Lie_Flat, Prone_On_Elbows_Idle, Prone_Crawl_Loop, Hit_Reaction, Stumble, Fall_And_Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Reach_High, Pick_Up, Grab, Open_Door, Push, Pull, Grab_Pick_Over_Shoulder, Carry_Shoulder_Idle, Carry_Shoulder_Walk_Loop, Climb_Pipe_Loop, Fight_Idle_Loop, Combo_Jab_Cross_Hook, Combo_Kicks, Block, Dodge, Swim_Breaststroke_Underwater_Loop, Tread_Water_Loop, Drowning_Struggle_Loop, Expressions_Showcase, Talk_Visemes_Showcase, Walk, Sprint, Wave, Sit_Eat, Drink, Jump, Jump_Over, Punch, Kick, Squat, Climb_Wall, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder

m_mid - height 1.592 m, cast id cast:resmmid. Rig SmartRigArmature, 85 joints. Clips: 83. Images: 24 (largest side 2048 px).
  Objects (32): Acc_Bag_Jhola 72 v / 0 keys; Acc_Chain_Gold 1920 v / 5 keys; Acc_Cross_Pendant_Chain 3808 v / 5 keys; Acc_Kara_Bracelet 720 v / 0 keys; Acc_Parsi_Topi_Cap 2995 v / 0 keys; Acc_Taqiyah_Cap 9922 v / 0 keys; Acc_Tilak 32 v / 15 keys; Acc_Turban_Black 30215 v / 0 keys; Acc_Turban_Bottle_Green 30215 v / 0 keys; Acc_Turban_Kesri_Orange 30215 v / 0 keys; Acc_Turban_Light_Pink 30215 v / 0 keys; Acc_Turban_Maroon 30215 v / 0 keys; Acc_Turban_Mustard 30215 v / 0 keys; Acc_Turban_Navy 30215 v / 0 keys; Acc_Turban_Olive 30215 v / 0 keys; Acc_Turban_Rani_Pink 30215 v / 0 keys; Acc_Turban_Royal_Blue 30215 v / 0 keys; Acc_Turban_Saffron 30215 v / 0 keys; Acc_Turban_Sky_Blue 30215 v / 0 keys; Acc_Turban_White 30215 v / 0 keys; Beard 4532 v / 49 keys; Beard_Moustache 1489 v / 49 keys; Beard_NoMoustache 3650 v / 49 keys; Beard_Punjabi_Full 64912 v / 49 keys; Eye_L 1082 v / 4 keys; Eye_R 1082 v / 4 keys; Hair 3879 v / 1 keys; Hair_Receding 2037 v / 1 keys; model 65883 v / 98 keys; Nails 6720 v / 4 keys; Teeth 4012 v / 59 keys; Tongue 478 v / 59 keys
  Body "model" keys (98): Scrotum_Fix, Scrotum_Forward, Scrotum_Detail1, Scrotum_Detail2, Scrotum_Detail3, Scrotum_Detail4, Penis_Detail1, Penis_Detail2, Penis_Detail3, Shaft_Forward, Shaft_Back, Foreskin_Forward, Foreskin_25, Foreskin_30, Foreskin_35, Foreskin_40, Foreskin_50, Foreskin_75, Foreskin_Back, Anus_Squat, JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath, Fix_Sq_Cleft, Fix_Sq_AnusCrack, Glute_Flex.L, Glute_Relax.L, Glute_Lift.L, Glute_Flex.R, Glute_Relax.R, Glute_Lift.R, Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R, Arm_Raise_L, Leg_Spread_L, Arm_Raise_R, Leg_Spread_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Chain_Gold, Acc_Cross_Pendant_Chain (5): Breath, Arm_Raise_L, Arm_Raise_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Tilak (15): BrowOuterUp_L, BrowDown_L, BrowOuterUp_R, BrowDown_R, BrowInnerUp, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Pout, Thinking, Tease
  Keys of Beard, Beard_Moustache, Beard_NoMoustache, Beard_Punjabi_Full (49): JawOpen, MouthSmile_L, MouthFrown_L, MouthStretch_L, NoseSneer_L, CheekSquint_L, MouthSmile_R, MouthFrown_R, MouthStretch_R, NoseSneer_R, CheekSquint_R, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, BrowOuterUp_L, BrowOuterUp_R
  Keys of Eye_L, Eye_R (4): EyeLook_Left, EyeLook_Right, EyeLook_Up, EyeLook_Down
  Keys of Hair, Hair_Receding (1): Cap_Press
  Keys of Nails (4): Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R
  Keys of Teeth, Tongue (59): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U
  Default morph weights (rest values; everything else 0): {"model": {"Glute_Flex.L": 0.12, "Glute_Flex.R": 0.12, "Leg_Spread_L": 0.115106, "Leg_Spread_R": 0.116759}}
  Clips in the full GLB: T_Pose, Idle, Walk_Loop, Swim_Freestyle_Loop, Walk_InPlace, Run_Loop, Run_InPlace, Walk_Back_Loop, Strafe_L_Loop, Strafe_R_Loop, Crouch_Walk_Loop, Crouch_Idle, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Jump_Start, Jump_Air_Loop, Jump_Land, Sit_Down, Sit_Idle, Stand_Up, Kneel_Down, Kneel_Idle, Kneel_Up, Lie_Down, Lying_Idle_Back, Roll_Over, Get_Up, Prone_Lie_Flat, Prone_On_Elbows_Idle, Prone_Crawl_Loop, Hit_Reaction, Stumble, Fall_And_Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Reach_High, Pick_Up, Grab, Open_Door, Push, Pull, Grab_Pick_Over_Shoulder, Carry_Shoulder_Idle, Carry_Shoulder_Walk_Loop, Climb_Pipe_Loop, Fight_Idle_Loop, Combo_Jab_Cross_Hook, Combo_Kicks, Block, Dodge, Swim_Breaststroke_Underwater_Loop, Tread_Water_Loop, Drowning_Struggle_Loop, Expressions_Showcase, Talk_Visemes_Showcase, Walk, Sprint, Wave, Sit_Eat, Drink, Jump, Jump_Over, Punch, Kick, Squat, Climb_Wall, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder

m_elder - height 1.592 m, cast id cast:resmelder. Rig SmartRigArmature, 85 joints. Clips: 83. Images: 24 (largest side 2048 px).
  Objects (32): Acc_Bag_Jhola 72 v / 0 keys; Acc_Chain_Gold 1920 v / 5 keys; Acc_Cross_Pendant_Chain 3628 v / 5 keys; Acc_Kara_Bracelet 720 v / 0 keys; Acc_Parsi_Topi_Cap 2998 v / 0 keys; Acc_Taqiyah_Cap 9922 v / 0 keys; Acc_Tilak 32 v / 0 keys; Acc_Turban_Black 30215 v / 0 keys; Acc_Turban_Bottle_Green 30215 v / 0 keys; Acc_Turban_Kesri_Orange 30215 v / 0 keys; Acc_Turban_Light_Pink 30215 v / 0 keys; Acc_Turban_Maroon 30215 v / 0 keys; Acc_Turban_Mustard 30215 v / 0 keys; Acc_Turban_Navy 30215 v / 0 keys; Acc_Turban_Olive 30215 v / 0 keys; Acc_Turban_Rani_Pink 30215 v / 0 keys; Acc_Turban_Royal_Blue 30215 v / 0 keys; Acc_Turban_Saffron 30215 v / 0 keys; Acc_Turban_Sky_Blue 30215 v / 0 keys; Acc_Turban_White 30215 v / 0 keys; Beard 4531 v / 49 keys; Beard_Moustache 1496 v / 49 keys; Beard_NoMoustache 3646 v / 49 keys; Beard_Punjabi_Full 61543 v / 49 keys; Eye_L 1082 v / 4 keys; Eye_R 1082 v / 4 keys; Hair 3879 v / 1 keys; Hair_Receding 2037 v / 1 keys; model 65883 v / 98 keys; Nails 6720 v / 4 keys; Teeth 4012 v / 59 keys; Tongue 478 v / 59 keys
  Body "model" keys (98): Scrotum_Fix, Scrotum_Forward, Scrotum_Detail1, Scrotum_Detail2, Scrotum_Detail3, Scrotum_Detail4, Penis_Detail1, Penis_Detail2, Penis_Detail3, Shaft_Forward, Shaft_Back, Foreskin_Forward, Foreskin_25, Foreskin_30, Foreskin_35, Foreskin_40, Foreskin_50, Foreskin_75, Foreskin_Back, Anus_Squat, JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath, Fix_Sq_Cleft, Fix_Sq_AnusCrack, Glute_Flex.L, Glute_Relax.L, Glute_Lift.L, Glute_Flex.R, Glute_Relax.R, Glute_Lift.R, Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R, Arm_Raise_L, Leg_Spread_L, Arm_Raise_R, Leg_Spread_R, Arm_Up_L, Arm_Up_R
  Keys of Acc_Chain_Gold, Acc_Cross_Pendant_Chain (5): Breath, Arm_Raise_L, Arm_Raise_R, Arm_Up_L, Arm_Up_R
  Keys of Beard, Beard_Moustache, Beard_NoMoustache, Beard_Punjabi_Full (49): JawOpen, MouthSmile_L, MouthFrown_L, MouthStretch_L, NoseSneer_L, CheekSquint_L, MouthSmile_R, MouthFrown_R, MouthStretch_R, NoseSneer_R, CheekSquint_R, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, BrowOuterUp_L, BrowOuterUp_R
  Keys of Eye_L, Eye_R (4): EyeLook_Left, EyeLook_Right, EyeLook_Up, EyeLook_Down
  Keys of Hair, Hair_Receding (1): Cap_Press
  Keys of Nails (4): Foot_Curl_Down_L, Foot_Curl_Up_L, Foot_Curl_Down_R, Foot_Curl_Up_R
  Keys of Teeth, Tongue (59): JawOpen, EyeBlink_L, EyeWide_L, EyeSquint_L, MouthSmile_L, MouthFrown_L, MouthStretch_L, BrowOuterUp_L, BrowDown_L, NoseSneer_L, CheekSquint_L, EyeBlink_R, EyeWide_R, EyeSquint_R, MouthSmile_R, MouthFrown_R, MouthStretch_R, BrowOuterUp_R, BrowDown_R, NoseSneer_R, CheekSquint_R, BrowInnerUp, MouthPucker, MouthClose, UpperLipUp, LowerLipDown, LowerLipTuck, TongueOut, Happy, BigSmile, Sad, Angry, Surprise, Fear, Disgust, Contempt, Smirk, Wink_L, Wink_R, Blink, Kiss, Pout, Thinking, Tease, V_sil, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U
  Default morph weights (rest values; everything else 0): {"model": {"Glute_Flex.L": 0.12, "Glute_Flex.R": 0.12, "Leg_Spread_L": 0.115106, "Leg_Spread_R": 0.116759}}
  Clips in the full GLB: T_Pose, Idle, Walk_Loop, Swim_Freestyle_Loop, Walk_InPlace, Run_Loop, Run_InPlace, Walk_Back_Loop, Strafe_L_Loop, Strafe_R_Loop, Crouch_Walk_Loop, Crouch_Idle, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Jump_Start, Jump_Air_Loop, Jump_Land, Sit_Down, Sit_Idle, Stand_Up, Kneel_Down, Kneel_Idle, Kneel_Up, Lie_Down, Lying_Idle_Back, Roll_Over, Get_Up, Prone_Lie_Flat, Prone_On_Elbows_Idle, Prone_Crawl_Loop, Hit_Reaction, Stumble, Fall_And_Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Reach_High, Pick_Up, Grab, Open_Door, Push, Pull, Grab_Pick_Over_Shoulder, Carry_Shoulder_Idle, Carry_Shoulder_Walk_Loop, Climb_Pipe_Loop, Fight_Idle_Loop, Combo_Jab_Cross_Hook, Combo_Kicks, Block, Dodge, Swim_Breaststroke_Underwater_Loop, Tread_Water_Loop, Drowning_Struggle_Loop, Expressions_Showcase, Talk_Visemes_Showcase, Walk, Sprint, Wave, Sit_Eat, Drink, Jump, Jump_Over, Punch, Kick, Squat, Climb_Wall, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder

men_clips.glb: 35 clips: Idle, Walk_Loop, Walk_InPlace, Run_Loop, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Sit_Down, Sit_Idle, Stand_Up, Lie_Down, Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Pick_Up, Open_Door, Wave, Sit_Eat, Drink, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder
  stub "Body" keys animated by these clips (22): JawOpen, MouthFrown_L, MouthFrown_R, MouthPucker, MouthClose, Happy, Blink, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath
  (corrective keys Fix_*/Glute_*/Leg_Spread*/Arm_Raise*/Arm_Up* are not in the clip files: the game drives them itself, js/08e-correctives.js)
f_young_clips.glb: 31 clips: Idle, Walk_Loop, Walk_InPlace, Run_Loop, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Sit_Down, Sit_Idle, Stand_Up, Lie_Down, Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Pick_Up, Open_Door, Wave, Sit_Eat, Drink, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop
  stub "Body" keys animated by these clips (22): JawOpen, MouthFrown_L, MouthFrown_R, MouthPucker, MouthClose, Happy, Blink, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath
  (corrective keys Fix_*/Glute_*/Leg_Spread*/Arm_Raise*/Arm_Up* are not in the clip files: the game drives them itself, js/08e-correctives.js)
f_mid_clips.glb: 35 clips: Idle, Walk_Loop, Walk_InPlace, Run_Loop, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Sit_Down, Sit_Idle, Stand_Up, Lie_Down, Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Pick_Up, Open_Door, Wave, Sit_Eat, Drink, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Stand_Up_Elder, Sit_Down_Elder, Idle_Elder
  stub "Body" keys animated by these clips (22): JawOpen, MouthFrown_L, MouthFrown_R, MouthPucker, MouthClose, Happy, Blink, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath
  (corrective keys Fix_*/Glute_*/Leg_Spread*/Arm_Raise*/Arm_Up* are not in the clip files: the game drives them itself, js/08e-correctives.js)
f_elder_clips.glb: 35 clips: Idle, Walk_Loop, Walk_InPlace, Run_Loop, Walk_Start, Walk_Stop, Turn_L_90, Turn_R_90, Sit_Down, Sit_Idle, Stand_Up, Lie_Down, Get_Up, Talk_Gesture_Loop, Point, Nod, Head_Shake, Look_Around, Pick_Up, Open_Door, Wave, Sit_Eat, Drink, Namaste, Cook_Stir_Loop, Counter_Chop_Loop, Carry_Bag_Idle, Carry_Bag_Walk_Loop, Stairs_Up_Loop, Stairs_Down_Loop, Sleep_Loop, Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder
  stub "Body" keys animated by these clips (22): JawOpen, MouthFrown_L, MouthFrown_R, MouthPucker, MouthClose, Happy, Blink, V_PP, V_FF, V_TH, V_DD, V_kk, V_CH, V_SS, V_nn, V_RR, V_aa, V_E, V_I, V_O, V_U, Breath
  (corrective keys Fix_*/Glute_*/Leg_Spread*/Arm_Raise*/Arm_Up* are not in the clip files: the game drives them itself, js/08e-correctives.js)


4. CHECKS (all passed)
----------------------
a) Re-import of every GLB in Blender 5.3 and comparison with the .blend it came from (world positions of basis and of every
   key, key names, bones, clips):
   f_young_full.glb: 21 meshes, basis max 1.5e-06 m, keys max 1.5e-06 m, key names equal True, vertices found: yes, bones 238/238 names equal True,
      bone heads max 8.3e-07 m, parent differences 0, clips 83/83 names equal True
   f_mid_full.glb: 21 meshes, basis max 4.8e-07 m, keys max 4.8e-07 m, key names equal True, vertices found: yes, bones 240/240 names equal True,
      bone heads max 3.6e-07 m, parent differences 0, clips 86/86 names equal True
   f_elder_full.glb: 21 meshes, basis max 6.9e-07 m, keys max 6.9e-07 m, key names equal True, vertices found: all but 1 merged twin (see note), bones 240/240 names equal True,
      bone heads max 4.8e-07 m, parent differences 0, clips 86/86 names equal True
   m_young_full.glb: 32 meshes, basis max 8.3e-07 m, keys max 8.3e-07 m, key names equal True, vertices found: yes, bones 85/85 names equal True,
      bone heads max 4.9e-07 m, parent differences 0, clips 83/83 names equal True
   m_mid_full.glb: 32 meshes, basis max 8.5e-07 m, keys max 8.5e-07 m, key names equal True, vertices found: yes, bones 85/85 names equal True,
      bone heads max 4.9e-07 m, parent differences 0, clips 83/83 names equal True
   m_elder_full.glb: 32 meshes, basis max 8.1e-07 m, keys max 8.1e-07 m, key names equal True, vertices found: yes, bones 85/85 names equal True,
      bone heads max 4.9e-07 m, parent differences 0, clips 83/83 names equal True
   Note f_elder: 1 body vertex of the master has an exact twin (same position, same key movements) that the exporter merges;
   its triangles are all there (see b). The men's bodies have 106 loose vertices without faces; the exporter leaves them out (as N6).
   Phone files (re-imported vs their LOD .blend): 12 bodies basis/keys max 1.5e-6 m; 240 piece files max 6.3e-7 m; the 6 beard files
   differ by at most 1.0e-4 m in the keys (the intended 0.1 mm reduction above), basis 4.8e-7 m. Bones, key names, all vertices: equal.
   Clips in the reference near_full exports (not shipped): equal to the LOD .blend's NLA clips (f_mid's 4 elder clips come from the master).
b) Genital / groin / anus primitives of the full GLBs vs the masters (numbers only, no render):
   f_young SkinGenital: 25725 triangles (master 27014), vertices 13007/13007, position max 0 m, key movements max 3.7e-09 m over 91 keys; the master has 1289 extra faces that repeat the 3 corners of another face (a double face: same 3 vertices again, mostly with the other winding); the exporter writes such a face once; every master triangle is in the GLB (by its 3 corner positions), no extra GLB triangle
   f_young SkinGroin: 2327 triangles (master 3428), vertices 1365/1365, position max 0 m, key movements max 1.9e-09 m over 91 keys; the master has 1101 extra faces that repeat the 3 corners of another face (a double face: same 3 vertices again, mostly with the other winding); the exporter writes such a face once; every master triangle is in the GLB (by its 3 corner positions), no extra GLB triangle
   f_mid SkinGenital: 25894 triangles (master 26141), vertices 13065/13065, position max 0 m, key movements max 1.9e-09 m over 106 keys; the master has 247 extra faces that repeat the 3 corners of another face (a double face: same 3 vertices again, mostly with the other winding); the exporter writes such a face once; every master triangle is in the GLB (by its 3 corner positions), no extra GLB triangle
   f_mid SkinGroin: 1846 triangles (master 2440), vertices 1096/1096, position max 0 m, key movements max 3.7e-09 m over 106 keys; the master has 594 extra faces that repeat the 3 corners of another face (a double face: same 3 vertices again, mostly with the other winding); the exporter writes such a face once; every master triangle is in the GLB (by its 3 corner positions), no extra GLB triangle
   f_elder SkinGenital: 25198 triangles (master 25500), vertices 12721/12721, position max 0 m, key movements max 9.3e-10 m over 104 keys; the master has 302 extra faces that repeat the 3 corners of another face (a double face: same 3 vertices again, mostly with the other winding); the exporter writes such a face once; every master triangle is in the GLB (by its 3 corner positions), no extra GLB triangle
   f_elder SkinGroin: 1895 triangles (master 3871), vertices 1138/1139, position max 0 m, key movements max 3.7e-09 m over 104 keys; the master has 1976 extra faces that repeat the 3 corners of another face (a double face: same 3 vertices again, mostly with the other winding); the exporter writes such a face once; every master triangle is in the GLB (by its 3 corner positions), no extra GLB triangle
   m_young SkinGenital: 13864 triangles (master 13864), vertices 7024/7024, position max 0 m, key movements max 1.9e-09 m over 98 keys
   m_young SkinAnus: 340 triangles (master 340), vertices 181/181, position max 0 m, key movements max 5.8e-11 m over 98 keys
   m_mid SkinGenital: 13864 triangles (master 13864), vertices 7024/7024, position max 0 m, key movements max 1.9e-09 m over 98 keys
   m_mid SkinAnus: 340 triangles (master 340), vertices 181/181, position max 0 m, key movements max 5.8e-11 m over 98 keys
   m_elder SkinGenital: 13864 triangles (master 13864), vertices 7024/7024, position max 0 m, key movements max 1.9e-09 m over 98 keys
   m_elder SkinAnus: 340 triangles (master 340), vertices 181/181, position max 0 m, key movements max 5.8e-11 m over 98 keys
   The materials SkinGenital, SkinGroin (and SkinAnus on the men) stay separate primitives with the master's names, so the game
   hides them under clothes as before (06d-population.js, 05b-wardrobe.js ANATOMY). The men's inner anus (SkinAnus, 340 triangles)
   is exported exactly as in the master; inside the body it stays hidden as in the masters (open item 7).
c) Clip files vs the master poses (the game's own loader code in a browser, after the game's compression):
   men_clips on m_young, m_mid and m_elder: 0.000 mm on every vertex in every sampled frame of all clips; f_young, f_mid, f_elder
   each on her own clip file: 0.000 mm. Bone rotations 0 deg difference; Ctl bone translations at most 0.00093 mm; bones not in the
   clip files move at most 0.0002 deg. Rest poses of all 12 phone bodies equal to the clip files (0 differences). Far bodies +
   clips: all finite. No WebGL errors, no page errors.
d) glTF validator: all 268 GLBs (6 full, 258 phone, 4 clip), 0 errors. Warnings only: NODE_SKINNED_MESH_NON_ROOT (as in N6) and
   MESH_PRIMITIVE_GENERATED_TANGENT_SPACE (normal-mapped primitives without tangents; three.js makes them).
e) Phone levels: near files keep morph normals only on JawOpen, MouthSmile_L/R, Blink, EyeBlink_L/R; far files have none; no
   body or piece file has clips. Textures are at most 2048 px in the full GLBs (phone files: at most 1024 px, the LOD textures).
f) No .blend1 was written; the 42 source files (6 masters, their JSONs, 24 LOD blends) have the same md5 before and after.

5. WHAT WAS CHANGED AT EXPORT (in memory only; the sources were not saved)
-----------------------------------------------------------------------
- Vertex positions set to the Basis key (on the masters the mesh positions lagged behind Basis by up to 59 mm).
- Solidify baked into the mesh with its shape keys and drivers: hijabs (women) and the taqiyah cap (men); the object keeps its name.
- Helper attributes removed, at most 4 bone weights per vertex, constraints except the Ctl ones removed (the clips are baked).
- Default morph weights = the rest values of the drivers at the rest pose (the stored 1.0 on the tilak keys was stale); MASK with
  alphaCutoff 0.5 on hair, beard and brow materials (N6 rule). Body named "model" in the full GLB (as N6), "Body" on the phone files.
- Full GLBs: no Draco, PNG/JPEG (N6 did not use WebP). Phone files: raw, the game compresses them.

6. CLIP-ONLY FILES - LOADER CHANGE THE GAME NEEDS (described here, NOT made; Residents_game_loader_change.diff shows it, 2 files)
----------------------------------------------------------------------------------------------------------------------
The phone body and piece GLBs carry no clips. The clips come from clips/men_clips.glb or clips/<woman>_clips.glb, which hold the
skeleton, a 1-triangle stub mesh "Body" with the face keys the clips animate, and the clips. The game needs:
1. js/05-character.js: loadParts(bodyUrl, partUrls, tags, clipUrl) - load the clip file next to the body and pieces, take its
   animations, and tag each clip with userData.lvsClipScene = the clip file's scene. planMorphs() reads the morph names of the clip
   scene's stub mesh (not of the body) to map the clip's weight tracks to the body's keys by name.
2. js/08c-nativeanim.js: capture() looks for the stub mesh in the clip scene (not in the body scene); restOf(clip) gives each
   clip the rest pose of the skeleton in ITS OWN file (needed for the women: each woman has her own skeleton proportions, so each
   woman uses her own clip file); sample()/apply() use clip.rest (restQ, rootQ, rootM, bindWQ and the hips scaling) instead of the
   body's rest. The 3 men share one skeleton, so one men_clips file is exact on all three (0.000 mm).
3. Use men_clips.glb for m_young, m_mid and m_elder, and f_young_clips / f_mid_clips / f_elder_clips for each woman.
   Elder clips (Walk_Elder_Loop, Idle_Elder, Sit_Down_Elder, Stand_Up_Elder) are in men_clips, f_mid_clips and f_elder_clips.
With this change the browser test above gave 0.000 mm on all six. The full GLBs work with the current loader (clips inside).

7. KNOWN OPEN ITEMS (from /home/user/Residents_status.txt, round 7 - unchanged by the export)
--------------------------------------------------------------------------------------------
1. m_young: two full jaw shapes at once (JawOpen plus "aa", "O", Surprise, TongueOut or BigSmile, each at 1)
   push the beards into the jaw and throat: 283-470 pairs (Punjabi beard), up to 867 for the other beards.
   At 0.5 each: 0. m_mid and m_elder show the same with the plain beards (up to 822; Punjabi beard 10-44 and 4-188).
   The clips never do this; the game should cap the sum of the jaw shapes at 1.
2. Men's chains still touch the body in Grab_Pick_Over_Shoulder frames 64-67 and in Combo_Jab_Cross_Hook
   (here also the kara; m_mid also 1 kara frame in Punch). Masters only; these clips are not in the phone set.
3. f_mid: 212 old wrist-vs-thigh states (bracelets and kara on the thigh when seated; 108 in this round's
   every-2nd-frame scan, mostly Sit_Eat and Sit_Idle). The phone files carry them too:
   near 54 states, all also in the master; far 130 states.
   Of the far 130, 79 are made by the far version itself: 78 bracelet states (arms crossing, up to 17 mm)
   and 1 Necklace_Rani state (Reach_High).
4. Beard vs jaw skin when the head is turned or lying (Look_Around, Prone_Lie_Flat, Prone_On_Elbows_Idle):
   slight contact (at most 25 pairs), as before.
5. Namaste in the phone files: the palms do not quite meet (gap 0.6-10.5 mm, worst on the men near: about 10 mm),
   because the hands are simplified. In all files the fingers and thumbs of the two hands pass into each other during
   the hold; this comes from the original clip (within 4 % of it).
6. Phone far chains are coarse (500 triangles): the men's far cross chain is up to 12 mm away from the master's shape.
7. Men: the anus opening can be seen from straight below, up to about 10 mm deep (1 triangle at 10.5 mm in Run;
   far phone bodies 3 triangles at up to 10.7 mm). The women's phone bodies have no inner canal (as in round 5).
8. m_mid master: the tilak touches the forehead skin when the brows move (Angry shape and 296 clip states, at most
   19 pairs, no arm). The tilak is unchanged since round 5; the phone files have 0 (like f_mid's bindi in round 5).
9. Round-5 low items not touched this round: dastar roll look, sindoor broken by hair strands, fringe style,
   clip smoothness nits, manifest date and datablock names.

8. CREDIT
---------
sikh_turban.glb: "Sikh Turban" by harshkumar4756 (Sketchfab, https://sketchfab.com/3d-models/sikh-turban-30cddcf08c2e4f0fbdc19eb3ced5ed75),
licence CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/). It was used as a reference for the residents' dastar; no geometry
or texture of it is in these files. Everything else (bodies, rig, clips, hair, beards, headwear, jewellery, textures) is project-made.
The same credit is in each manifests/<id>.pieces.json ("credits").

9. EVERY FILE (size in bytes, md5, what it is for; "game" = size after the game's compression)
------------------------------------------------------------------------------------------
Residents_game_loader_change.diff                                    10239  32815a025ef7e8fcaadd1662fa406873  loader change for clip-only GLBs (reference, not applied)
clips/f_elder_clips.glb                                            1760280  91bdd94782037b030b13c136680785c3  clip-only GLB (skeleton + 1-triangle stub "Body" + clips), this woman only  [game 1318020]
clips/f_mid_clips.glb                                              1809596  1ecc9c9c593fb9053b7bd66c412a94fd  clip-only GLB (skeleton + 1-triangle stub "Body" + clips), this woman only  [game 1341656]
clips/f_young_clips.glb                                            1585260  5d8985da06461a164beb667432006077  clip-only GLB (skeleton + 1-triangle stub "Body" + clips), this woman only  [game 1161048]
clips/men_clips.glb                                                1778164  de0e67a53fb3b8eb14a5c48e8f319383  clip-only GLB (skeleton + 1-triangle stub "Body" + clips) shared by the 3 men  [game 1331832]
full/f_elder_full.glb                                             83617372  9965b189ed399af343682a6fe9fe0c7a  detailed version (body + every piece, all keys, all clips)
full/f_mid_full.glb                                               81364160  34c42b7a6654b891d394d85061ca71cc  detailed version (body + every piece, all keys, all clips)
full/f_young_full.glb                                             80589692  e79342b9889c63e603accee9d86324f8  detailed version (body + every piece, all keys, all clips)
full/m_elder_full.glb                                            163375892  48bd84d92c74915f695bb2941297e43b  detailed version (body + every piece, all keys, all clips)
full/m_mid_full.glb                                              166858336  0f29883a7353139fe3712195cec93ba1  detailed version (body + every piece, all keys, all clips)
full/m_young_full.glb                                            108305916  822e2fd0d9a519447a6a13a9165b92d3  detailed version (body + every piece, all keys, all clips)
manifests/f_elder.colours.json                                        2921  f42ba3f47808cb1a01c13e83dca59c39  colour variants
manifests/f_elder.pieces.json                                        35941  5ccd829a389e1b43c5409c57fd03cc54  pieces manifest
manifests/f_mid.colours.json                                          2919  da599d9b1052ce050d442ee1bc3e57aa  colour variants
manifests/f_mid.pieces.json                                          46408  104c122b2c11e155bc07700354b7de57  pieces manifest
manifests/f_young.colours.json                                        2921  2b84fa4d6579d6caf66f7223397dc929  colour variants
manifests/f_young.pieces.json                                        35545  9354255c20219ae40034a96ef6d8f447  pieces manifest
manifests/m_elder.colours.json                                       23135  ea951dc0e33410b293a5ee20b283e1fa  colour variants
manifests/m_elder.pieces.json                                        62382  33b714c3e9ca2457c2988f6de8964e83  pieces manifest
manifests/m_mid.colours.json                                         23133  d65f121cbbf687b2612386e2ba95e742  colour variants
manifests/m_mid.pieces.json                                          62699  a404f405de7a3914672b502a1e247fa3  pieces manifest
manifests/m_young.colours.json                                       23135  452fa0f569be168c21dbc85270a7dba5  colour variants
manifests/m_young.pieces.json                                        62243  16605384325f2acb4ef397e5cdb5d7bf  pieces manifest
phone/f_elder/f_elder_phone_far_Acc_Bag_Jhola.glb                    81040  f817356266bb504626a690fea1dda4de  phone far piece Acc_Bag_Jhola  [game 75252]
phone/f_elder/f_elder_phone_far_Acc_Bindi.glb                        79756  da05ad206485062ead0fbd67cbda6492  phone far piece Acc_Bindi  [game 74976]
phone/f_elder/f_elder_phone_far_Acc_Bracelets_Gold.glb               91648  b49d827c4d2ae239581a3fafb1c924c5  phone far piece Acc_Bracelets_Gold  [game 79928]
phone/f_elder/f_elder_phone_far_Acc_Cross_Pendant_Chain.glb         119888  5299ed756afe9451aff11eda6a98b084  phone far piece Acc_Cross_Pendant_Chain  [game 100080]
phone/f_elder/f_elder_phone_far_Acc_Earrings_Jhumka.glb              99988  b730b9eb6244819d701dd2649cc9b03c  phone far piece Acc_Earrings_Jhumka  [game 86056]
phone/f_elder/f_elder_phone_far_Acc_Hijab_Black.glb                 565076  62ec1d2907d0f93de23ed3332d85c993  phone far piece Acc_Hijab_Black  [game 141072]
phone/f_elder/f_elder_phone_far_Acc_Hijab_Cream.glb                 565072  acd976619eabbfb2a82d9a2f514bfaca  phone far piece Acc_Hijab_Cream  [game 141068]
phone/f_elder/f_elder_phone_far_Acc_Kara_Bracelet.glb                91660  c337d518045565c6789dbf69d45dbb88  phone far piece Acc_Kara_Bracelet  [game 79600]
phone/f_elder/f_elder_phone_far_Acc_Maang_Tikka.glb                  95208  f705c501213e58e7768379b341aa9c36  phone far piece Acc_Maang_Tikka  [game 85572]
phone/f_elder/f_elder_phone_far_Acc_Mangalsutra_Necklace.glb        121088  0fefe8f575d940681a4e3d78654722b3  phone far piece Acc_Mangalsutra_Necklace  [game 102780]
phone/f_elder/f_elder_phone_far_Acc_Necklace_Rani.glb               109688  5e4f17f35b742250c46f492f4e7d999c  phone far piece Acc_Necklace_Rani  [game 98964]
phone/f_elder/f_elder_phone_far_Acc_Sindoor.glb                      78856  847e9b323e73b661b498ab810754fc6b  phone far piece Acc_Sindoor  [game 74184]
phone/f_elder/f_elder_phone_far_Hair_Bun.glb                        402708  74dafed47958a5f435531fd6ec965da1  phone far piece Hair_Bun  [game 114824]
phone/f_elder/f_elder_phone_far_Hair_Open.glb                       727124  ef1ff8053516b709e88e6d5e3fd3cc99  phone far piece Hair_Open  [game 335192]
phone/f_elder/f_elder_phone_far_Hair_Ponytail.glb                   468176  3b6c706179b660cbfc2d7d48604e5a50  phone far piece Hair_Ponytail  [game 165636]
phone/f_elder/f_elder_phone_far_body.glb                            727052  0bdc5bb26961c252994fec49a1443300  phone far body (no clips)  [game 249024]
phone/f_elder/f_elder_phone_near_Acc_Bag_Jhola.glb                   80924  a82946a5896d0ff6099b7d6da1bb6893  phone near piece Acc_Bag_Jhola  [game 75252]
phone/f_elder/f_elder_phone_near_Acc_Bindi.glb                       86720  51753551632317161f43278e946be1a7  phone near piece Acc_Bindi  [game 81416]
phone/f_elder/f_elder_phone_near_Acc_Bracelets_Gold.glb             119544  17cc5f572022f3888cbf18b20aacee98  phone near piece Acc_Bracelets_Gold  [game 91792]
phone/f_elder/f_elder_phone_near_Acc_Cross_Pendant_Chain.glb        230348  7b22ab8a0331d0e6d31491788c88af99  phone near piece Acc_Cross_Pendant_Chain  [game 189812]
phone/f_elder/f_elder_phone_near_Acc_Earrings_Jhumka.glb            130636  a53c2f229f97b7f78c2ef018bebb971d  phone near piece Acc_Earrings_Jhumka  [game 98328]
phone/f_elder/f_elder_phone_near_Acc_Hijab_Black.glb               1529564  44e04efa31cb0a92a9b4740e6c1addf2  phone near piece Acc_Hijab_Black  [game 361528]
phone/f_elder/f_elder_phone_near_Acc_Hijab_Cream.glb               1529560  6c8ab8388b7116dad859d3b2f9e4617b  phone near piece Acc_Hijab_Cream  [game 361524]
phone/f_elder/f_elder_phone_near_Acc_Kara_Bracelet.glb               95460  97c5266bb045c2811a5b896338c83501  phone near piece Acc_Kara_Bracelet  [game 80752]
phone/f_elder/f_elder_phone_near_Acc_Maang_Tikka.glb                151124  b51f72f8c0206e1a4e963431c3330628  phone near piece Acc_Maang_Tikka  [game 115600]
phone/f_elder/f_elder_phone_near_Acc_Mangalsutra_Necklace.glb       204496  46e17f0fbf2a4f5bb10e7827d8ff365c  phone near piece Acc_Mangalsutra_Necklace  [game 169388]
phone/f_elder/f_elder_phone_near_Acc_Necklace_Rani.glb              194292  e5c90b86211aac7cebf97ce5921dc16e  phone near piece Acc_Necklace_Rani  [game 167052]
phone/f_elder/f_elder_phone_near_Acc_Sindoor.glb                     78744  c3678863d988a3da09986e93dfaa83be  phone near piece Acc_Sindoor  [game 74184]
phone/f_elder/f_elder_phone_near_Hair_Bun.glb                      1157024  9cd3f69bed747e53744eeb3d0a166bab  phone near piece Hair_Bun  [game 174808]
phone/f_elder/f_elder_phone_near_Hair_Open.glb                     1525972  0d45814fe30d2283076d3689273682e5  phone near piece Hair_Open  [game 547028]
phone/f_elder/f_elder_phone_near_Hair_Ponytail.glb                 1172520  0a426c8d598eb4e1de40be57ebc31229  phone near piece Hair_Ponytail  [game 319268]
phone/f_elder/f_elder_phone_near_body.glb                          7543980  53178af16d3532181f98d0b25ed49d9a  phone near body (no clips)  [game 1912740]
phone/f_mid/f_mid_phone_far_Acc_Bag_Jhola.glb                        79124  f788721ecdd3c9c6101bc5f12983cf73  phone far piece Acc_Bag_Jhola  [game 73348]
phone/f_mid/f_mid_phone_far_Acc_Bindi.glb                            77840  a6a61656d80448c8b9c5717cfce988ab  phone far piece Acc_Bindi  [game 73048]
phone/f_mid/f_mid_phone_far_Acc_Bracelets_Gold.glb                   89748  445cbe9dd9b0662d42b0e671f7f6b5ab  phone far piece Acc_Bracelets_Gold  [game 77816]
phone/f_mid/f_mid_phone_far_Acc_Cross_Pendant_Chain.glb             112124  c92d146f58ca0d2883c3ebc52f3c18a8  phone far piece Acc_Cross_Pendant_Chain  [game 97444]
phone/f_mid/f_mid_phone_far_Acc_Earrings_Jhumka.glb                  98192  176e027e6b047da006c474a951e307f1  phone far piece Acc_Earrings_Jhumka  [game 84064]
phone/f_mid/f_mid_phone_far_Acc_Hijab_Black.glb                     583260  9854f2d49a61071dd096620ce1b0ed89  phone far piece Acc_Hijab_Black  [game 154864]
phone/f_mid/f_mid_phone_far_Acc_Hijab_Cream.glb                     583256  e4652ee76c353820f4d2b3c7dcfde709  phone far piece Acc_Hijab_Cream  [game 154860]
phone/f_mid/f_mid_phone_far_Acc_Kara_Bracelet.glb                    89744  7cf71df27e1d43e2fbc5297c8466e087  phone far piece Acc_Kara_Bracelet  [game 77544]
phone/f_mid/f_mid_phone_far_Acc_Maang_Tikka.glb                      93360  ec930c9ea57b4e510843961db4cd1d55  phone far piece Acc_Maang_Tikka  [game 83628]
phone/f_mid/f_mid_phone_far_Acc_Mangalsutra_Necklace.glb            114436  733bba320f7add0b720b209d573729a6  phone far piece Acc_Mangalsutra_Necklace  [game 99700]
phone/f_mid/f_mid_phone_far_Acc_Necklace_Rani.glb                   106912  ecb944357889268cd011fb0d5f828b72  phone far piece Acc_Necklace_Rani  [game 97840]
phone/f_mid/f_mid_phone_far_Acc_Sindoor.glb                          76940  796c8a8fc47c3f8893f304658423eb09  phone far piece Acc_Sindoor  [game 72260]
phone/f_mid/f_mid_phone_far_Hair_Bun.glb                            395384  2514a4e735403aa556daa28d475fc23d  phone far piece Hair_Bun  [game 106960]
phone/f_mid/f_mid_phone_far_Hair_Open.glb                           468040  87ac76696688369deb370f51ddb61583  phone far piece Hair_Open  [game 263268]
phone/f_mid/f_mid_phone_far_Hair_Ponytail.glb                       326672  f612ba6752309ee6d121f03856a0d4f7  phone far piece Hair_Ponytail  [game 157524]
phone/f_mid/f_mid_phone_far_body.glb                                674208  7c8a4ea22b9efd956d22a9814b301ca3  phone far body (no clips)  [game 234616]
phone/f_mid/f_mid_phone_near_Acc_Bag_Jhola.glb                       78920  41e20145fc79d693f3a7ca2d1f663200  phone near piece Acc_Bag_Jhola  [game 73348]
phone/f_mid/f_mid_phone_near_Acc_Bindi.glb                           84716  3494cd69e4aa5f5f90a9e375af659715  phone near piece Acc_Bindi  [game 79532]
phone/f_mid/f_mid_phone_near_Acc_Bracelets_Gold.glb                 117544  2e8d789ba53e00ebdbefc67b3eef3d10  phone near piece Acc_Bracelets_Gold  [game 89624]
phone/f_mid/f_mid_phone_near_Acc_Cross_Pendant_Chain.glb            212900  7298e4f483e39acaec65fb09e55ffd51  phone near piece Acc_Cross_Pendant_Chain  [game 182696]
phone/f_mid/f_mid_phone_near_Acc_Earrings_Jhumka.glb                128676  7b7d0a6f22689b4c10cf7b2f750b17e7  phone near piece Acc_Earrings_Jhumka  [game 96124]
phone/f_mid/f_mid_phone_near_Acc_Hijab_Black.glb                   1516932  262e64e13a8ec626aa68943e9993d7b2  phone near piece Acc_Hijab_Black  [game 350168]
phone/f_mid/f_mid_phone_near_Acc_Hijab_Cream.glb                   1516928  a7fe34d9a8c5165e5513e1ff6a6d05c7  phone near piece Acc_Hijab_Cream  [game 350160]
phone/f_mid/f_mid_phone_near_Acc_Kara_Bracelet.glb                   93460  44d1a4ab64a090a6a4b401e0ffbf2eaa  phone near piece Acc_Kara_Bracelet  [game 78660]
phone/f_mid/f_mid_phone_near_Acc_Maang_Tikka.glb                    147880  4f704fb193175ad2daab0510c6847423  phone near piece Acc_Maang_Tikka  [game 121808]
phone/f_mid/f_mid_phone_near_Acc_Mangalsutra_Necklace.glb           188228  b46300236c418f8c24c41a2ddcae14ae  phone near piece Acc_Mangalsutra_Necklace  [game 161636]
phone/f_mid/f_mid_phone_near_Acc_Necklace_Rani.glb                  184336  08684ecfd0ae007a794fc27120e6c1b7  phone near piece Acc_Necklace_Rani  [game 162060]
phone/f_mid/f_mid_phone_near_Acc_Sindoor.glb                         76740  a439e7b21305605a0585396843cf4f9b  phone near piece Acc_Sindoor  [game 72260]
phone/f_mid/f_mid_phone_near_Hair_Bun.glb                          1138744  2ba22a1837710f1ee1f061065e8e99e7  phone near piece Hair_Bun  [game 155416]
phone/f_mid/f_mid_phone_near_Hair_Open.glb                          990956  253902f6a85176262e4b1a6c7b53d7b4  phone near piece Hair_Open  [game 520764]
phone/f_mid/f_mid_phone_near_Hair_Ponytail.glb                      649156  d5a473942e23234453e0f1e6f71a5995  phone near piece Hair_Ponytail  [game 291384]
phone/f_mid/f_mid_phone_near_body.glb                              6739096  2ac6f79ec6cf1b434d84a6c5d3fb7dc2  phone near body (no clips)  [game 1382124]
phone/f_young/f_young_phone_far_Acc_Bag_Jhola.glb                    77512  381c57c96a33f2242bfd5921ea6699f5  phone far piece Acc_Bag_Jhola  [game 71584]
phone/f_young/f_young_phone_far_Acc_Bindi.glb                        76228  b336e50a5541bb50c49fafb437b0265c  phone far piece Acc_Bindi  [game 71224]
phone/f_young/f_young_phone_far_Acc_Bracelets_Gold.glb               88132  3e27b0a7c49976a9fa9dbb5fe3acd05f  phone far piece Acc_Bracelets_Gold  [game 76152]
phone/f_young/f_young_phone_far_Acc_Cross_Pendant_Chain.glb         115656  a426b2ec0665594bcc99e2d7ea52f466  phone far piece Acc_Cross_Pendant_Chain  [game 96608]
phone/f_young/f_young_phone_far_Acc_Earrings_Jhumka.glb              96276  f939b0e409a763e11177bc4cf039edf9  phone far piece Acc_Earrings_Jhumka  [game 82284]
phone/f_young/f_young_phone_far_Acc_Hijab_Black.glb                 564896  68a3641241c803c02dd0e37cc6d2fbfb  phone far piece Acc_Hijab_Black  [game 139572]
phone/f_young/f_young_phone_far_Acc_Hijab_Cream.glb                 564888  ae2c5f8dededc0a344c278ae7de6e39a  phone far piece Acc_Hijab_Cream  [game 139568]
phone/f_young/f_young_phone_far_Acc_Kara_Bracelet.glb                88128  e4a777944ec4e4afce313aba85a60053  phone far piece Acc_Kara_Bracelet  [game 75820]
phone/f_young/f_young_phone_far_Acc_Maang_Tikka.glb                  91636  116a41d77baf82b31c64bee3050a7833  phone far piece Acc_Maang_Tikka  [game 81780]
phone/f_young/f_young_phone_far_Acc_Mangalsutra_Necklace.glb        117728  e1da48f59b32d9df509e6fc386dd4276  phone far piece Acc_Mangalsutra_Necklace  [game 99024]
phone/f_young/f_young_phone_far_Acc_Necklace_Rani.glb               106884  96fffe2887d7e0a8949ddcf3ceddc035  phone far piece Acc_Necklace_Rani  [game 96048]
phone/f_young/f_young_phone_far_Acc_Sindoor.glb                      75320  9d8e820926a605c0e404b4b09560468f  phone far piece Acc_Sindoor  [game 70432]
phone/f_young/f_young_phone_far_Hair_Bun.glb                        401304  f68227e16e8e90e3034f6a53ea8ce395  phone far piece Hair_Bun  [game 107328]
phone/f_young/f_young_phone_far_Hair_Open.glb                       466424  62504380620fbf6005aec228bc264e79  phone far piece Hair_Open  [game 261092]
phone/f_young/f_young_phone_far_Hair_Ponytail.glb                   324328  2d51eb90ebd470ce4fdcfb342ca026b7  phone far piece Hair_Ponytail  [game 155620]
phone/f_young/f_young_phone_far_body.glb                            711848  3016484b86fa9499d46a7e836b063737  phone far body (no clips)  [game 253340]
phone/f_young/f_young_phone_near_Acc_Bag_Jhola.glb                   77412  2a0f3dc4f048f15d39dc9bff968120a0  phone near piece Acc_Bag_Jhola  [game 71584]
phone/f_young/f_young_phone_near_Acc_Bindi.glb                       83208  cb91f7362ca4314cdbc58b7760719acb  phone near piece Acc_Bindi  [game 77676]
phone/f_young/f_young_phone_near_Acc_Bracelets_Gold.glb             116028  afb8fa56a4658e8f54240f28cedb2c2e  phone near piece Acc_Bracelets_Gold  [game 88036]
phone/f_young/f_young_phone_near_Acc_Cross_Pendant_Chain.glb        216644  79bddcbda71db53d05949fad1ed20128  phone near piece Acc_Cross_Pendant_Chain  [game 178872]
phone/f_young/f_young_phone_near_Acc_Earrings_Jhumka.glb            126816  02c97392f1003ab38c48320120908b67  phone near piece Acc_Earrings_Jhumka  [game 94416]
phone/f_young/f_young_phone_near_Acc_Hijab_Black.glb               1539440  6957d54d752b84285c2c8017dbfca300  phone near piece Acc_Hijab_Black  [game 370616]
phone/f_young/f_young_phone_near_Acc_Hijab_Cream.glb               1539436  20df458e81316bb13b114471d0e4948f  phone near piece Acc_Hijab_Cream  [game 370612]
phone/f_young/f_young_phone_near_Acc_Kara_Bracelet.glb               91948  ec941709d44e4d8edff21eb438663760  phone near piece Acc_Kara_Bracelet  [game 76964]
phone/f_young/f_young_phone_near_Acc_Maang_Tikka.glb                147568  6443105969f1caa0daa0a90b0456649b  phone near piece Acc_Maang_Tikka  [game 112056]
phone/f_young/f_young_phone_near_Acc_Mangalsutra_Necklace.glb       195756  a6f95eb2c44f4117a410b30154470296  phone near piece Acc_Mangalsutra_Necklace  [game 162036]
phone/f_young/f_young_phone_near_Acc_Necklace_Rani.glb              188112  cba07515fc7912e2dc7405e373b7065c  phone near piece Acc_Necklace_Rani  [game 162132]
phone/f_young/f_young_phone_near_Acc_Sindoor.glb                     75228  fdb3e178b70abb74f8be9174efcdd15b  phone near piece Acc_Sindoor  [game 70432]
phone/f_young/f_young_phone_near_Hair_Bun.glb                      1160092  5ae5cd81856a5be96b20a0e85bc663d4  phone near piece Hair_Bun  [game 154624]
phone/f_young/f_young_phone_near_Hair_Open.glb                      989548  5747932229892412b4bea9812cd5bfd1  phone near piece Hair_Open  [game 518616]
phone/f_young/f_young_phone_near_Hair_Ponytail.glb                  646708  f5abbf952dc1b2d1b90d90e90b3875c0  phone near piece Hair_Ponytail  [game 289596]
phone/f_young/f_young_phone_near_body.glb                          6642204  2c1f442b7cb2401b9cb7d9ddec785388  phone near body (no clips)  [game 1647580]
phone/m_elder/m_elder_phone_far_Acc_Bag_Jhola.glb                    29952  6a8596f30cc489ce4fa8409e4d1f9918  phone far piece Acc_Bag_Jhola  [game 27280]
phone/m_elder/m_elder_phone_far_Acc_Chain_Gold.glb                   42728  cb49a8b1b25b766ed4bc5550d0b14761  phone far piece Acc_Chain_Gold  [game 37504]
phone/m_elder/m_elder_phone_far_Acc_Cross_Pendant_Chain.glb          64712  7076c8254d71225dc7657ccf64965663  phone far piece Acc_Cross_Pendant_Chain  [game 52580]
phone/m_elder/m_elder_phone_far_Acc_Kara_Bracelet.glb                40588  c119d72ea7d6d55d1d424d80630150da  phone far piece Acc_Kara_Bracelet  [game 32192]
phone/m_elder/m_elder_phone_far_Acc_Parsi_Topi_Cap.glb               50804  6cd76d0501ba485b1b62845bb60e4764  phone far piece Acc_Parsi_Topi_Cap  [game 37412]
phone/m_elder/m_elder_phone_far_Acc_Taqiyah_Cap.glb                  63336  c5d0a77f0bad2c080679e465cd6d54d1  phone far piece Acc_Taqiyah_Cap  [game 43668]
phone/m_elder/m_elder_phone_far_Acc_Tilak.glb                        28248  6f016de80543077e13d696c81a141e79  phone far piece Acc_Tilak  [game 26512]
phone/m_elder/m_elder_phone_far_Acc_Turban_Black.glb                405268  ef5305262002ad122f0496e7b6c2228e  phone far piece Acc_Turban_Black  [game 83640]
phone/m_elder/m_elder_phone_far_Acc_Turban_Bottle_Green.glb         410112  aa37e3a6d685d2ba537a17b15b324d07  phone far piece Acc_Turban_Bottle_Green  [game 87700]
phone/m_elder/m_elder_phone_far_Acc_Turban_Kesri_Orange.glb         415312  849c0b95d31b94ad22128d445da8cc05  phone far piece Acc_Turban_Kesri_Orange  [game 93008]
phone/m_elder/m_elder_phone_far_Acc_Turban_Light_Pink.glb           417916  bea3a9e9608d002ea083bcec53fb17d5  phone far piece Acc_Turban_Light_Pink  [game 94416]
phone/m_elder/m_elder_phone_far_Acc_Turban_Maroon.glb               408996  8ba7af1ab852a114c65b1df2e68f8695  phone far piece Acc_Turban_Maroon  [game 86676]
phone/m_elder/m_elder_phone_far_Acc_Turban_Mustard.glb              417704  7aa68f09fd370b62065c3fbeb6e3558c  phone far piece Acc_Turban_Mustard  [game 95260]
phone/m_elder/m_elder_phone_far_Acc_Turban_Navy.glb                 406664  4f6085f989cc03526f25703edfb18703  phone far piece Acc_Turban_Navy  [game 85564]
phone/m_elder/m_elder_phone_far_Acc_Turban_Olive.glb                412696  daa7f7f21b676cdc72358148cb265dfc  phone far piece Acc_Turban_Olive  [game 89532]
phone/m_elder/m_elder_phone_far_Acc_Turban_Rani_Pink.glb            414736  bf568cc25ae29b345f405a042cb64163  phone far piece Acc_Turban_Rani_Pink  [game 91700]
phone/m_elder/m_elder_phone_far_Acc_Turban_Royal_Blue.glb           411260  5eb74817333632b0400e7ceb1ad4886a  phone far piece Acc_Turban_Royal_Blue  [game 89184]
phone/m_elder/m_elder_phone_far_Acc_Turban_Saffron.glb              416804  ecab47a2d103b32bd7b04183e664f9ff  phone far piece Acc_Turban_Saffron  [game 94372]
phone/m_elder/m_elder_phone_far_Acc_Turban_Sky_Blue.glb             416956  60e8b83d1a150b8f07aa92760d7db8c4  phone far piece Acc_Turban_Sky_Blue  [game 93608]
phone/m_elder/m_elder_phone_far_Acc_Turban_White.glb                418924  b55644e216a860b63f1106d0753c8a70  phone far piece Acc_Turban_White  [game 95308]
phone/m_elder/m_elder_phone_far_Beard.glb                           542116  3cea267bdb4e65939515a0069596ec9a  phone far piece Beard  [game 203584]
phone/m_elder/m_elder_phone_far_Beard_Moustache.glb                 540792  e3c509e99967b77417b912e581022737  phone far piece Beard_Moustache  [game 202560]
phone/m_elder/m_elder_phone_far_Beard_NoMoustache.glb               546320  7797156a39b2a30faee97585a2720590  phone far piece Beard_NoMoustache  [game 204044]
phone/m_elder/m_elder_phone_far_Beard_Punjabi_Full.glb             1563212  fef315cee09f0f3a098830fe99334fbb  phone far piece Beard_Punjabi_Full  [game 612948]
phone/m_elder/m_elder_phone_far_Hair.glb                            359044  de57d1c031cf2a341ffd12c8696ebb1b  phone far piece Hair  [game 98224]
phone/m_elder/m_elder_phone_far_Hair_Receding.glb                   351584  3106e99d18dc99e631c1dab4e99e928f  phone far piece Hair_Receding  [game 94796]
phone/m_elder/m_elder_phone_far_body.glb                            675448  1d87ded7846d9967d72d45e774d8c5f9  phone far body (no clips)  [game 192952]
phone/m_elder/m_elder_phone_near_Acc_Bag_Jhola.glb                   29708  c2c562c240650c154075ef0fe5e70597  phone near piece Acc_Bag_Jhola  [game 27280]
phone/m_elder/m_elder_phone_near_Acc_Chain_Gold.glb                 100420  6a52d63875e62bac266c06afb3767a1f  phone near piece Acc_Chain_Gold  [game 81636]
phone/m_elder/m_elder_phone_near_Acc_Cross_Pendant_Chain.glb        167872  1c5286a2b1e8c9675db25b00f1b6be0f  phone near piece Acc_Cross_Pendant_Chain  [game 140336]
phone/m_elder/m_elder_phone_near_Acc_Kara_Bracelet.glb               66656  42927df025632614eff728b78124b430  phone near piece Acc_Kara_Bracelet  [game 42216]
phone/m_elder/m_elder_phone_near_Acc_Parsi_Topi_Cap.glb              91864  64635f6d28db6bd442bb157a0e5a409a  phone near piece Acc_Parsi_Topi_Cap  [game 56304]
phone/m_elder/m_elder_phone_near_Acc_Taqiyah_Cap.glb                128832  517e33b1c485037c8a5d6a29f8252fe8  phone near piece Acc_Taqiyah_Cap  [game 73552]
phone/m_elder/m_elder_phone_near_Acc_Tilak.glb                       28004  3bc5bb07a51c1955b73c11d81caad5de  phone near piece Acc_Tilak  [game 26512]
phone/m_elder/m_elder_phone_near_Acc_Turban_Black.glb              1690240  92620a23dc0bd0d1679174d0af8902c4  phone near piece Acc_Turban_Black  [game 282352]
phone/m_elder/m_elder_phone_near_Acc_Turban_Bottle_Green.glb       1717596  68ea55d980a5911043dbbab3f750c417  phone near piece Acc_Turban_Bottle_Green  [game 291780]
phone/m_elder/m_elder_phone_near_Acc_Turban_Kesri_Orange.glb       1746700  29fc248a5331650f5e1af3daf0c0aaa6  phone near piece Acc_Turban_Kesri_Orange  [game 306380]
phone/m_elder/m_elder_phone_near_Acc_Turban_Light_Pink.glb         1749900  84f38791753b9aec16caab49c8119530  phone near piece Acc_Turban_Light_Pink  [game 306196]
phone/m_elder/m_elder_phone_near_Acc_Turban_Maroon.glb             1714284  dd74da75d2aca9697067367420cd8216  phone near piece Acc_Turban_Maroon  [game 291404]
phone/m_elder/m_elder_phone_near_Acc_Turban_Mustard.glb            1754784  bd5ea1e97eccc3dee6a7175e16ada319  phone near piece Acc_Turban_Mustard  [game 309248]
phone/m_elder/m_elder_phone_near_Acc_Turban_Navy.glb               1702028  28943e5119ad6a4385d9f270051267c6  phone near piece Acc_Turban_Navy  [game 288356]
phone/m_elder/m_elder_phone_near_Acc_Turban_Olive.glb              1728400  66ee2f8c26e28d34879ec8660a5d715a  phone near piece Acc_Turban_Olive  [game 296984]
phone/m_elder/m_elder_phone_near_Acc_Turban_Rani_Pink.glb          1739840  a42368c80364a7149ede6c1fff7225a3  phone near piece Acc_Turban_Rani_Pink  [game 302336]
phone/m_elder/m_elder_phone_near_Acc_Turban_Royal_Blue.glb         1725204  ce5126bbbf1ee8544921039ba8368d3d  phone near piece Acc_Turban_Royal_Blue  [game 296308]
phone/m_elder/m_elder_phone_near_Acc_Turban_Saffron.glb            1753216  3e6b33be2daae6e128bcd54e85d88e5d  phone near piece Acc_Turban_Saffron  [game 309032]
phone/m_elder/m_elder_phone_near_Acc_Turban_Sky_Blue.glb           1749124  499e1a73c3ebc71561a7916947dd6480  phone near piece Acc_Turban_Sky_Blue  [game 306292]
phone/m_elder/m_elder_phone_near_Acc_Turban_White.glb              1751312  92cf89394773386c272b27fed765e59b  phone near piece Acc_Turban_White  [game 306392]
phone/m_elder/m_elder_phone_near_Beard.glb                         2115708  a2b5458326391c9be92cdd7054a9d1c0  phone near piece Beard  [game 834264]
phone/m_elder/m_elder_phone_near_Beard_Moustache.glb               2210112  b3eaf98d8156362a2e4873223013af30  phone near piece Beard_Moustache  [game 862424]
phone/m_elder/m_elder_phone_near_Beard_NoMoustache.glb             2121308  5dcadfb98eabbf03e7f95f20ffaeaf64  phone near piece Beard_NoMoustache  [game 837496]
phone/m_elder/m_elder_phone_near_Beard_Punjabi_Full.glb            8878252  7040bc092430db0b500a8b7511e3e3de  phone near piece Beard_Punjabi_Full  [game 3672804]
phone/m_elder/m_elder_phone_near_Hair.glb                          1163756  82b026cad2f0f09bd1b6b0de23cdfa63  phone near piece Hair  [game 267500]
phone/m_elder/m_elder_phone_near_Hair_Receding.glb                 1143924  04cf1f8c5fd4aca7ac783709af6d4f56  phone near piece Hair_Receding  [game 256268]
phone/m_elder/m_elder_phone_near_body.glb                          5936928  8b537a3650220b345434f6dca4aa0d2a  phone near body (no clips)  [game 1232520]
phone/m_mid/m_mid_phone_far_Acc_Bag_Jhola.glb                        29952  6394865f4b2d71e4e076dc467a5202cd  phone far piece Acc_Bag_Jhola  [game 27244]
phone/m_mid/m_mid_phone_far_Acc_Chain_Gold.glb                       43104  ef2582a86e2affe213e2a693aa2ee530  phone far piece Acc_Chain_Gold  [game 37580]
phone/m_mid/m_mid_phone_far_Acc_Cross_Pendant_Chain.glb              64744  61a336bc3c09932d827cea2347dd7c1b  phone far piece Acc_Cross_Pendant_Chain  [game 52508]
phone/m_mid/m_mid_phone_far_Acc_Kara_Bracelet.glb                    40584  97b706348c9b9de26ba5b174e8a3491f  phone far piece Acc_Kara_Bracelet  [game 32248]
phone/m_mid/m_mid_phone_far_Acc_Parsi_Topi_Cap.glb                   50748  ef45c45223428917697bc3ab9b8d5821  phone far piece Acc_Parsi_Topi_Cap  [game 37416]
phone/m_mid/m_mid_phone_far_Acc_Taqiyah_Cap.glb                      62952  10dfd6fdfa415d214271285f8158d145  phone far piece Acc_Taqiyah_Cap  [game 43492]
phone/m_mid/m_mid_phone_far_Acc_Tilak.glb                            28244  344a46f807b713e22849491e0e1de965  phone far piece Acc_Tilak  [game 26668]
phone/m_mid/m_mid_phone_far_Acc_Turban_Black.glb                    405368  8d0bfcf73fa95e381f4f2d4a20cff844  phone far piece Acc_Turban_Black  [game 83744]
phone/m_mid/m_mid_phone_far_Acc_Turban_Bottle_Green.glb             410212  5336e02e3c98fe63620133aae6ef2246  phone far piece Acc_Turban_Bottle_Green  [game 87804]
phone/m_mid/m_mid_phone_far_Acc_Turban_Kesri_Orange.glb             415412  559aa39820197bbc595e5d809ab116af  phone far piece Acc_Turban_Kesri_Orange  [game 93108]
phone/m_mid/m_mid_phone_far_Acc_Turban_Light_Pink.glb               418016  50215842f20f4c067230d161e158d7af  phone far piece Acc_Turban_Light_Pink  [game 94516]
phone/m_mid/m_mid_phone_far_Acc_Turban_Maroon.glb                   409096  26a664c6f065b9624e1d141b55d6c0eb  phone far piece Acc_Turban_Maroon  [game 86780]
phone/m_mid/m_mid_phone_far_Acc_Turban_Mustard.glb                  417804  56ab8db31bddfb52d72e90564d1f4983  phone far piece Acc_Turban_Mustard  [game 95360]
phone/m_mid/m_mid_phone_far_Acc_Turban_Navy.glb                     406764  bff66f95ed2047542e3e26779c1a292a  phone far piece Acc_Turban_Navy  [game 85668]
phone/m_mid/m_mid_phone_far_Acc_Turban_Olive.glb                    412796  46ecffaa51aafdc82a2cfe37a107b995  phone far piece Acc_Turban_Olive  [game 89632]
phone/m_mid/m_mid_phone_far_Acc_Turban_Rani_Pink.glb                414836  2ae9e5608299f00b60e33d23309fe7b7  phone far piece Acc_Turban_Rani_Pink  [game 91800]
phone/m_mid/m_mid_phone_far_Acc_Turban_Royal_Blue.glb               411360  0393ae10ad2421c71776d864ed4d2fc4  phone far piece Acc_Turban_Royal_Blue  [game 89284]
phone/m_mid/m_mid_phone_far_Acc_Turban_Saffron.glb                  416904  567b299055c38978526d030c88e9c3ab  phone far piece Acc_Turban_Saffron  [game 94472]
phone/m_mid/m_mid_phone_far_Acc_Turban_Sky_Blue.glb                 417056  ebe9c912acfefcfe38d087e18c934a2b  phone far piece Acc_Turban_Sky_Blue  [game 93708]
phone/m_mid/m_mid_phone_far_Acc_Turban_White.glb                    419024  51fe8a8eda5f1d2e12907cf874eb72f6  phone far piece Acc_Turban_White  [game 95408]
phone/m_mid/m_mid_phone_far_Beard.glb                               533288  e8563004e2bda7bda098da9eee1396fb  phone far piece Beard  [game 193904]
phone/m_mid/m_mid_phone_far_Beard_Moustache.glb                     535228  d2171dbccf319b09f911d35f2b0771ae  phone far piece Beard_Moustache  [game 193468]
phone/m_mid/m_mid_phone_far_Beard_NoMoustache.glb                   541712  100fdb7c27cb3d58798a74a767e0600a  phone far piece Beard_NoMoustache  [game 200828]
phone/m_mid/m_mid_phone_far_Beard_Punjabi_Full.glb                 1497280  657ac3445564b4ee2532074eeebac613  phone far piece Beard_Punjabi_Full  [game 551100]
phone/m_mid/m_mid_phone_far_Hair.glb                                359212  ac0fe79ada4f7b41d85f02ff4320e2c1  phone far piece Hair  [game 98172]
phone/m_mid/m_mid_phone_far_Hair_Receding.glb                       351732  dd6a67e8e95b83ac34097712b51bd3bc  phone far piece Hair_Receding  [game 94820]
phone/m_mid/m_mid_phone_far_body.glb                                698648  cdac7c2e5124482557a122dc5da9543e  phone far body (no clips)  [game 198276]
phone/m_mid/m_mid_phone_near_Acc_Bag_Jhola.glb                       29708  92e1ba027e1bcae3ed785e66e9f87956  phone near piece Acc_Bag_Jhola  [game 27244]
phone/m_mid/m_mid_phone_near_Acc_Chain_Gold.glb                     100860  32a2623de4e29381744a639597444424  phone near piece Acc_Chain_Gold  [game 81960]
phone/m_mid/m_mid_phone_near_Acc_Cross_Pendant_Chain.glb            169236  5264e4d8727070795d5ff5006d57467e  phone near piece Acc_Cross_Pendant_Chain  [game 141372]
phone/m_mid/m_mid_phone_near_Acc_Kara_Bracelet.glb                   66656  b6f7295dffe72f0bb558db8c375965f5  phone near piece Acc_Kara_Bracelet  [game 42220]
phone/m_mid/m_mid_phone_near_Acc_Parsi_Topi_Cap.glb                  91760  cf4e4efc1b74db817df59048a30c22f5  phone near piece Acc_Parsi_Topi_Cap  [game 56320]
phone/m_mid/m_mid_phone_near_Acc_Taqiyah_Cap.glb                    129216  c06c21b7a46c20e0dbc95d5adaa7614e  phone near piece Acc_Taqiyah_Cap  [game 73764]
phone/m_mid/m_mid_phone_near_Acc_Tilak.glb                           34220  791192d4d6f4538325ed5f149cd65fcd  phone near piece Acc_Tilak  [game 32700]
phone/m_mid/m_mid_phone_near_Acc_Turban_Black.glb                  1689520  f57ae2593e2f9be89d9978b29937d1a9  phone near piece Acc_Turban_Black  [game 281596]
phone/m_mid/m_mid_phone_near_Acc_Turban_Bottle_Green.glb           1716876  98cd402bda842590a1ce2d27b417c071  phone near piece Acc_Turban_Bottle_Green  [game 291024]
phone/m_mid/m_mid_phone_near_Acc_Turban_Kesri_Orange.glb           1745980  1cc5d783523c21dec4e00898b01556b1  phone near piece Acc_Turban_Kesri_Orange  [game 305624]
phone/m_mid/m_mid_phone_near_Acc_Turban_Light_Pink.glb             1749180  3ec737c670d088135feb71c3950e8ddb  phone near piece Acc_Turban_Light_Pink  [game 305440]
phone/m_mid/m_mid_phone_near_Acc_Turban_Maroon.glb                 1713564  196ff7dee12e09e9e596e6a72d34fa45  phone near piece Acc_Turban_Maroon  [game 290648]
phone/m_mid/m_mid_phone_near_Acc_Turban_Mustard.glb                1754064  f84b8bb818c04881384b7d3e415c05b5  phone near piece Acc_Turban_Mustard  [game 308492]
phone/m_mid/m_mid_phone_near_Acc_Turban_Navy.glb                   1701308  75e73fe46e3814574428507b213d8e6d  phone near piece Acc_Turban_Navy  [game 287600]
phone/m_mid/m_mid_phone_near_Acc_Turban_Olive.glb                  1727680  eb5475069df78a7811c493f38c01608b  phone near piece Acc_Turban_Olive  [game 296228]
phone/m_mid/m_mid_phone_near_Acc_Turban_Rani_Pink.glb              1739120  7dfa0d770019c131f68cf4383698cec0  phone near piece Acc_Turban_Rani_Pink  [game 301580]
phone/m_mid/m_mid_phone_near_Acc_Turban_Royal_Blue.glb             1724484  a474f3e6083526c0c2f5969c615b5db8  phone near piece Acc_Turban_Royal_Blue  [game 295552]
phone/m_mid/m_mid_phone_near_Acc_Turban_Saffron.glb                1752496  1afec0d45c026c8c3804f5cd60f953dc  phone near piece Acc_Turban_Saffron  [game 308276]
phone/m_mid/m_mid_phone_near_Acc_Turban_Sky_Blue.glb               1748404  dff41b569857dd008dde986c2e494ab2  phone near piece Acc_Turban_Sky_Blue  [game 305536]
phone/m_mid/m_mid_phone_near_Acc_Turban_White.glb                  1750592  c354eedf352f7f6e858bbd5525cbef83  phone near piece Acc_Turban_White  [game 305636]
phone/m_mid/m_mid_phone_near_Beard.glb                             2105296  a7cb1006cfecca859176092d835d42d1  phone near piece Beard  [game 803852]
phone/m_mid/m_mid_phone_near_Beard_Moustache.glb                   2197948  553c9f8efaae495a78d9a620bafa8991  phone near piece Beard_Moustache  [game 829792]
phone/m_mid/m_mid_phone_near_Beard_NoMoustache.glb                 2112692  7c8a0ca13bcf0ddedf48b32d748fc801  phone near piece Beard_NoMoustache  [game 808208]
phone/m_mid/m_mid_phone_near_Beard_Punjabi_Full.glb                8736624  dd2807194087bfbdc97dc982e776d725  phone near piece Beard_Punjabi_Full  [game 3438588]
phone/m_mid/m_mid_phone_near_Hair.glb                              1163740  edfa8ccdbcab34812be47413c58a7d7c  phone near piece Hair  [game 267416]
phone/m_mid/m_mid_phone_near_Hair_Receding.glb                     1144012  8725a38eee13e095485ea0efbf68859e  phone near piece Hair_Receding  [game 256320]
phone/m_mid/m_mid_phone_near_body.glb                              5756996  197cfa762dc1d265ec2a2689665d79ba  phone near body (no clips)  [game 1254372]
phone/m_young/m_young_phone_far_Acc_Bag_Jhola.glb                    29952  6a8596f30cc489ce4fa8409e4d1f9918  phone far piece Acc_Bag_Jhola  [game 27280]
phone/m_young/m_young_phone_far_Acc_Chain_Gold.glb                   43588  4344898db1674be2142e4736a8b4ac9c  phone far piece Acc_Chain_Gold  [game 38052]
phone/m_young/m_young_phone_far_Acc_Cross_Pendant_Chain.glb          64504  c8485002dd7dfc3e6b37edefc86d5f12  phone far piece Acc_Cross_Pendant_Chain  [game 52588]
phone/m_young/m_young_phone_far_Acc_Kara_Bracelet.glb                40588  fd31f06a15ade0c2d8f6c14e7087ea7e  phone far piece Acc_Kara_Bracelet  [game 32184]
phone/m_young/m_young_phone_far_Acc_Parsi_Topi_Cap.glb               50692  8d9e621039089525b23287a1e43c5830  phone far piece Acc_Parsi_Topi_Cap  [game 37396]
phone/m_young/m_young_phone_far_Acc_Taqiyah_Cap.glb                  63076  b6159ce722a85c3fef5af5b0a7e9ce91  phone far piece Acc_Taqiyah_Cap  [game 43676]
phone/m_young/m_young_phone_far_Acc_Tilak.glb                        28248  878331a68918ef22243ff65d870ee34d  phone far piece Acc_Tilak  [game 26512]
phone/m_young/m_young_phone_far_Acc_Turban_Black.glb                404956  bc5503efc30610bb8bbfaeacfd7089fe  phone far piece Acc_Turban_Black  [game 83448]
phone/m_young/m_young_phone_far_Acc_Turban_Bottle_Green.glb         409800  257210b66616b25d18df7071eacc2062  phone far piece Acc_Turban_Bottle_Green  [game 87508]
phone/m_young/m_young_phone_far_Acc_Turban_Kesri_Orange.glb         415000  430ee4ba49347de7dda032860255c574  phone far piece Acc_Turban_Kesri_Orange  [game 92816]
phone/m_young/m_young_phone_far_Acc_Turban_Light_Pink.glb           417604  7f0e9250b2fd41ac0a61b7695807a17d  phone far piece Acc_Turban_Light_Pink  [game 94224]
phone/m_young/m_young_phone_far_Acc_Turban_Maroon.glb               408684  4c821db1d9a0b6fbac38a78f66826fe6  phone far piece Acc_Turban_Maroon  [game 86484]
phone/m_young/m_young_phone_far_Acc_Turban_Mustard.glb              417392  42636496b84903f7e33cf32507842bbf  phone far piece Acc_Turban_Mustard  [game 95068]
phone/m_young/m_young_phone_far_Acc_Turban_Navy.glb                 406352  b454de2d8aabbaa25e790ba778749774  phone far piece Acc_Turban_Navy  [game 85372]
phone/m_young/m_young_phone_far_Acc_Turban_Olive.glb                412384  cf787b913b29373df0418e2208a728e2  phone far piece Acc_Turban_Olive  [game 89340]
phone/m_young/m_young_phone_far_Acc_Turban_Rani_Pink.glb            414424  d4fde8d4e50c817abc9f6c241040e19f  phone far piece Acc_Turban_Rani_Pink  [game 91508]
phone/m_young/m_young_phone_far_Acc_Turban_Royal_Blue.glb           410948  adc4729da9cf5ac4ca4e90a98994f2ad  phone far piece Acc_Turban_Royal_Blue  [game 88992]
phone/m_young/m_young_phone_far_Acc_Turban_Saffron.glb              416492  8cce928dcf1a6486b533309e8e7ba7a4  phone far piece Acc_Turban_Saffron  [game 94180]
phone/m_young/m_young_phone_far_Acc_Turban_Sky_Blue.glb             416644  dbf5dad0d1737fd7984685f6b3359e3e  phone far piece Acc_Turban_Sky_Blue  [game 93416]
phone/m_young/m_young_phone_far_Acc_Turban_White.glb                418612  8f8f7989f7e863a6e8fdb070d7dc54c5  phone far piece Acc_Turban_White  [game 95116]
phone/m_young/m_young_phone_far_Beard.glb                           511664  a5355c38b6ef2612475ae04413d02a6a  phone far piece Beard  [game 176196]
phone/m_young/m_young_phone_far_Beard_Moustache.glb                 510276  76b7e5e92bd55251846bf9199dc80553  phone far piece Beard_Moustache  [game 175000]
phone/m_young/m_young_phone_far_Beard_NoMoustache.glb               514284  a0b4c464d18e60395f4f0dd245f2e5c8  phone far piece Beard_NoMoustache  [game 180280]
phone/m_young/m_young_phone_far_Beard_Punjabi_Full.glb              751372  39f9ff653ed58c1afd61cb4272a54889  phone far piece Beard_Punjabi_Full  [game 278840]
phone/m_young/m_young_phone_far_Hair.glb                            359140  b9c2a1ccd09c3938da2cf47f30a7775a  phone far piece Hair  [game 98192]
phone/m_young/m_young_phone_far_Hair_Receding.glb                   351748  926599f00448f5423c064d0e7de62040  phone far piece Hair_Receding  [game 94812]
phone/m_young/m_young_phone_far_body.glb                            723916  712044b940fdd06eca72947cea9cc064  phone far body (no clips)  [game 203712]
phone/m_young/m_young_phone_near_Acc_Bag_Jhola.glb                   29708  98d4fe533753101ea2ca9fb0558e588e  phone near piece Acc_Bag_Jhola  [game 27280]
phone/m_young/m_young_phone_near_Acc_Chain_Gold.glb                 100908  02b8fdfeb84fdf9061ed3ab601509ae0  phone near piece Acc_Chain_Gold  [game 82128]
phone/m_young/m_young_phone_near_Acc_Cross_Pendant_Chain.glb        168628  0ec9071d73bbd12ff0534986638cdac1  phone near piece Acc_Cross_Pendant_Chain  [game 141184]
phone/m_young/m_young_phone_near_Acc_Kara_Bracelet.glb               66656  523b1f0241632e0b4f7a3f27d3622092  phone near piece Acc_Kara_Bracelet  [game 42228]
phone/m_young/m_young_phone_near_Acc_Parsi_Topi_Cap.glb              91600  edc6784707e8d0f168b34f608f334a08  phone near piece Acc_Parsi_Topi_Cap  [game 56208]
phone/m_young/m_young_phone_near_Acc_Taqiyah_Cap.glb                129216  5399d230d38e45007ce2343e24dc023a  phone near piece Acc_Taqiyah_Cap  [game 73636]
phone/m_young/m_young_phone_near_Acc_Tilak.glb                       28004  a1463876bb1e6b658302e07e39acb7cb  phone near piece Acc_Tilak  [game 26512]
phone/m_young/m_young_phone_near_Acc_Turban_Black.glb              1689416  f2d8ed8d70026b83e16fbeb68776aae8  phone near piece Acc_Turban_Black  [game 281832]
phone/m_young/m_young_phone_near_Acc_Turban_Bottle_Green.glb       1716772  baaa7334c2172a067b3236c1b1337c3d  phone near piece Acc_Turban_Bottle_Green  [game 291260]
phone/m_young/m_young_phone_near_Acc_Turban_Kesri_Orange.glb       1745876  a15bdd0947f59444e2f9c8a36f9b60c8  phone near piece Acc_Turban_Kesri_Orange  [game 305860]
phone/m_young/m_young_phone_near_Acc_Turban_Light_Pink.glb         1749076  2177510063a04a11ffe3d281047e4805  phone near piece Acc_Turban_Light_Pink  [game 305676]
phone/m_young/m_young_phone_near_Acc_Turban_Maroon.glb             1713460  ee242c010a7ecd5a2ca46332d096b715  phone near piece Acc_Turban_Maroon  [game 290884]
phone/m_young/m_young_phone_near_Acc_Turban_Mustard.glb            1753960  8e77a6af9a9298a5c482467033c7a743  phone near piece Acc_Turban_Mustard  [game 308728]
phone/m_young/m_young_phone_near_Acc_Turban_Navy.glb               1701204  c18eece6ed976dd2e9f4997a3fdc64b3  phone near piece Acc_Turban_Navy  [game 287836]
phone/m_young/m_young_phone_near_Acc_Turban_Olive.glb              1727576  e67202b88a730f22e9ba5f8ec229465b  phone near piece Acc_Turban_Olive  [game 296464]
phone/m_young/m_young_phone_near_Acc_Turban_Rani_Pink.glb          1739016  18263752360c31a9f40002a747615434  phone near piece Acc_Turban_Rani_Pink  [game 301816]
phone/m_young/m_young_phone_near_Acc_Turban_Royal_Blue.glb         1724380  4045c46405199715a87b28372a69ac7c  phone near piece Acc_Turban_Royal_Blue  [game 295788]
phone/m_young/m_young_phone_near_Acc_Turban_Saffron.glb            1752392  f266930240e15700870ee462abf08b54  phone near piece Acc_Turban_Saffron  [game 308512]
phone/m_young/m_young_phone_near_Acc_Turban_Sky_Blue.glb           1748300  1a2807d091bd344c44bc034f871680f9  phone near piece Acc_Turban_Sky_Blue  [game 305772]
phone/m_young/m_young_phone_near_Acc_Turban_White.glb              1750488  0d43a6d27f171ccc656c2087a36fcab0  phone near piece Acc_Turban_White  [game 305872]
phone/m_young/m_young_phone_near_Beard.glb                         1936916  b5f86ab61b5b8f4d640430963fa960b2  phone near piece Beard  [game 648004]
phone/m_young/m_young_phone_near_Beard_Moustache.glb               2025080  fb74175040d006346c25b272b70519ef  phone near piece Beard_Moustache  [game 669936]
phone/m_young/m_young_phone_near_Beard_NoMoustache.glb             1931408  282d09093e11996bc7c738a487fe23ef  phone near piece Beard_NoMoustache  [game 640152]
phone/m_young/m_young_phone_near_Beard_Punjabi_Full.glb            3456976  0169c6dd70529edd8617fac02150d6d9  phone near piece Beard_Punjabi_Full  [game 1143612]
phone/m_young/m_young_phone_near_Hair.glb                          1163700  3ef958b30cf56dc0e6812ad650dd9fba  phone near piece Hair  [game 267516]
phone/m_young/m_young_phone_near_Hair_Receding.glb                 1144044  6f80b286b379779c2a797e09608db3b8  phone near piece Hair_Receding  [game 256208]
phone/m_young/m_young_phone_near_body.glb                          5864920  b5bfc2f30f02832d693bec00fc37d282  phone near body (no clips)  [game 1269408]
281 files, 910935545 bytes (868.7 MiB) in all.


(README_Residents.txt itself is not in this list.)
