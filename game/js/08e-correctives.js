/* MODULE 8e: 🩹 AUTO CORRECTIVE SHAPE KEYS — the fix-up shapes some bodies
   switch on by themselves when a joint bends far (Naina v12/v13, Zara v11/v12,
   Carol v9/v10 and the Male v9/v10, made in Blender).

   Those bodies carry shape keys such as Fix_Sq_Groin.L, Fix_Sq_Cleft.R,
   Labia_Part, Leg_Spread_L, Arm_Raise_L, Glute_Flex.L, Anus_Squat … that
   Blender turns on from the bone angles with drivers. A GLB file can't keep
   drivers: its own clips carry the values baked in, so the clips look right,
   but a pose made in the game (🦴 Rig Studio / Rest Pose, 🎞 Keyframe Studio,
   the game's own walk, sit, fight and MoCap moves on the game's rig) left
   them at 0, and deep poses broke (both thighs far forward: the skin between
   the legs hung out as flaps). Here, every time such a body is drawn, the
   keys are worked out from the bones, exactly as Blender would.

   The maths and the tables (CORRECTIVE_VARS, CORRECTIVE_FORMULAS, eulerXYZ,
   swingTwistY, evaluateCorrectiveKeys) are the body's author's, unchanged
   (checked by the author against every baked frame of the files: within
   0.0002). They want each bone's rotation relative to its rest pose in the
   ORIGINAL skeleton's own frames: q_rel = inverse(rest) * now, the bone's
   LOCAL rotation in glTF node space.

   The game doesn't pose the model's own bones: js/07-autorigger.js builds
   its own (hips, thighL, shinL, uArmL …, all made with no turn, so at bind
   they line up with the rig's space) and binds the skin to them, even for a
   model with its own skeleton (js/08c-nativeanim.js plays that skeleton's
   clips on the game's bones). So, for each bone a formula reads:
   - which game bone stands for it: the one the model's clips drive
     (rig.native.map), else the one nearest to it on the same side; the
     model's .L is the side the original bone is really on (a model turned
     round in the Rig Studio ("flipped") has its .L on the game's right);
   - R0, the original bone's rest orientation in the rig's space: from the
     skeleton kept at load (nativeAnim / nativeRaw: bindWQ, turned 180° about
     the vertical for a flipped model). With no skeleton kept, a Blender-style
     frame (Y along the bone, no roll) from the joints is used instead.
   That is written on the game bone (bone.userData.lvsCk = {n, q, s}), so
   copies of the rig (THREE.SkeletonUtils.clone: the Citizens, residents,
   studio previews) carry it too.

   The conversion. A game bone at bind has orientation B (from the
   skeleton's boneInverses; no turn for the game's bones), its parent Bp.
   The game's retargeting gives the original bone the same change of
   orientation as its game bone (D = now * inverse(bind), in a common frame),
   so with q the game bone's local rotation (relative to its parent):
       D_bone relative to D_parent  =  Bp * q * inverse(B)
       q_rel  =  inverse(R0) * Bp * q * inverse(B) * R0
   (the original parent's own rest drops out). Bp, B and R0 are fixed, so
   each frame this is two quaternion products per bone. A skeleton that is
   the model's own (nothing rebuilt: an added object, a raw copy) works the
   same way with R0 = B: q_rel = inverse(rest local) * q. Ctl_* control
   bones (loc_*): their move from rest in their own rest frame, when the rig
   has them (a model's extra bones keep their names), else 0.

   When: SkinnedMesh.prototype.onBeforeRender, which three.js calls just
   before each draw of a mesh, after the game has posed the bones; the
   influences set there are used by that very draw. So it works for every
   renderer and scene (the city, the Cast, Citizens, residents, every studio
   preview) with nothing to call. Meshes without these keys leave at once
   (one property read). Worked out once per skeleton per frame.

   Other writers of the same keys (shape-key sliders in the Rest Pose and
   Keyframe studios, js/06t-women.js writing the face each frame, a clip's
   baked weights): what was written here is remembered. If the value is
   still that, nobody else touched it and their value from before (the
   "base") stays. If it changed, someone set it: a hand-set value, and the
   automatic value is ADDED to it (clamped to 0..1.5, the author's rule).
   Except a clip's baked value: for a key the model's own clips bake (looked
   up in its clips when the rig is built; unknown for a skeleton the game
   didn't build: any key), a value within 0.03 (+5%) of the automatic one is
   taken as the clip's (its bones give the same number) and the automatic
   value is used, not doubled. LVS.Correctives.enabled = false puts the
   others' values back and stops.

   Only meshes that carry one of these four bodies' corrective keys (found
   by their names) are touched; keys are never added; no other body changes.
   Children never wear these bodies (js/06q-ages.js, js/06c-cast.js). */
LVS.Correctives = (function () {
  /* ================= the body's author's tables and maths (unchanged) ================= */
  var CORRECTIVE_VARS = {
  Naina: [
    {"key":"Anus_Squat","vars":[["c","Ctl_Anus","loc_z"],["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Glute_Flex.L","vars":[["c","Ctl_Glute.L","loc_x"],["t","Thigh.L","euler_x"]]},
    {"key":"Glute_Flex.R","vars":[["c","Ctl_Glute.R","loc_x"],["t","Thigh.R","euler_x"]]},
    {"key":"Fix_Cr_ThighSpike","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"],["kl","Shin.R","euler_x"],["kr","Shin.L","euler_x"]]},
    {"key":"Fix_Sq_Cleft.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Cleft.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_Groin.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Groin.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_Glute.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Glute.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_InThigh.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_InThigh.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_GroinFill.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_GroinFill.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_ThighSpike.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_ThighSpike.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_DeepCrease.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_DeepCrease.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_CleftFlat","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Kn_Thigh.R","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"],["kl","Shin.R","euler_x"],["kr","Shin.L","euler_x"]]},
    {"key":"Fix_Kn_Crease.R","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"],["kl","Shin.R","euler_x"],["kr","Shin.L","euler_x"]]},
    {"key":"Fix_Sq_HipFlow.L","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_HipFlow.R","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Labia_Part","vars":[["zl","Thigh.L","swing_z"],["zr","Thigh.R","swing_z"],["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"],["c","Ctl_Vulva","loc_y"],["o","Ctl_Vulva","loc_x"]]},
    {"key":"Arm_Raise_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Arm_Up_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Leg_Spread_L","vars":[["x","Thigh.L","swing_x"],["z","Thigh.L","swing_z"]]},
    {"key":"Arm_Raise_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Arm_Up_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Leg_Spread_R","vars":[["x","Thigh.R","swing_x"],["z","Thigh.R","swing_z"]]}
  ],
  Zara: [
    {"key":"Anus_Squat","vars":[["c","Ctl_Anus","loc_z"],["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Labia_Part","vars":[["zl","Thigh.L","swing_z"],["zr","Thigh.R","swing_z"],["c","Ctl_Vulva","loc_y"],["o","Ctl_Vulva","loc_x"]]},
    {"key":"Fix_Sq_Cleft","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Glute_Flex.L","vars":[["c","Ctl_Glute.L","loc_x"],["t","Thigh.L","euler_x"]]},
    {"key":"Glute_Flex.R","vars":[["c","Ctl_Glute.R","loc_x"],["t","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_Groin","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_HipFlow.L","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_HipFlow.R","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_AnusCrack","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Arm_Raise_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Arm_Up_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Leg_Spread_L","vars":[["x","Thigh.L","swing_x"],["z","Thigh.L","swing_z"]]},
    {"key":"Arm_Raise_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Arm_Up_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Leg_Spread_R","vars":[["x","Thigh.R","swing_x"],["z","Thigh.R","swing_z"]]}
  ],
  Carol: [
    {"key":"Anus_Squat","vars":[["c","Ctl_Anus","loc_z"],["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Labia_Part","vars":[["zl","Thigh.L","swing_z"],["zr","Thigh.R","swing_z"],["c","Ctl_Vulva","loc_y"]]},
    {"key":"Glute_Flex.L","vars":[["c","Ctl_Glute.L","loc_x"],["t","Thigh.L","euler_x"]]},
    {"key":"Glute_Flex.R","vars":[["c","Ctl_Glute.R","loc_x"],["t","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_Cleft.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Cleft.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_Groin.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Groin.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_Glute.L","vars":[["h","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Glute.R","vars":[["h","Thigh.R","euler_x"]]},
    {"key":"Fix_Kn_Thigh.R","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Kn_Crease.R","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_GroinFill","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Kn_Crease.L","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_VulvaOpen","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"],["zl","Thigh.L","swing_z"],["zr","Thigh.R","swing_z"]]},
    {"key":"Fix_Sq_Mons","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Hood","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Perineum","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Anus","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_VulvaSym","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_HipFlow.L","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_HipFlow.R","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Arm_Raise_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Arm_Up_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Leg_Spread_L","vars":[["x","Thigh.L","swing_x"],["z","Thigh.L","swing_z"]]},
    {"key":"Arm_Raise_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Arm_Up_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Leg_Spread_R","vars":[["x","Thigh.R","swing_x"],["z","Thigh.R","swing_z"]]}
  ],
  Male: [
    {"key":"Anus_Squat","vars":[["c","Ctl_Anus","loc_y"],["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Fix_Sq_Cleft","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Glute_Flex.L","vars":[["c","Ctl_Glute.L","loc_x"],["t","Thigh.L","euler_x"]]},
    {"key":"Glute_Flex.R","vars":[["c","Ctl_Glute.R","loc_x"],["t","Thigh.R","euler_x"]]},
    {"key":"Fix_Sq_AnusCrack","vars":[["l","Thigh.R","euler_x"],["r","Thigh.L","euler_x"]]},
    {"key":"Arm_Raise_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Arm_Up_L","vars":[["x","UpperArm.L","swing_x"],["z","UpperArm.L","swing_z"]]},
    {"key":"Leg_Spread_L","vars":[["x","Thigh.L","swing_x"],["z","Thigh.L","swing_z"]]},
    {"key":"Arm_Raise_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Arm_Up_R","vars":[["x","UpperArm.R","swing_x"],["z","UpperArm.R","swing_z"]]},
    {"key":"Leg_Spread_R","vars":[["x","Thigh.R","swing_x"],["z","Thigh.R","swing_z"]]}
  ]
};

  var CORRECTIVE_FORMULAS = {
  Naina: {
    'Anus_Squat': ({c, l, r}) => Math.max(c,0.85*Math.min(1,Math.max(0,(-(l+r)/2-0.6)/1.1))),
    'Glute_Flex.L': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Glute_Flex.R': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Fix_Cr_ThighSpike': ({kl, kr, l, r}) => Math.min(1,Math.max(0,(0.18-Math.abs(-Math.max(l,r)-1.45))/0.06))*Math.min(1,Math.max(0,(Math.max(kl,kr)-1.52)/0.15)),
    'Fix_Sq_Cleft.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Cleft.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Groin.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Groin.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Glute.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Glute.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_InThigh.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_InThigh.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_GroinFill.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_GroinFill.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_ThighSpike.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_ThighSpike.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.072))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    // Naina v13: very deep hip bends (0 up to ~103 deg of flex, 1 at ~126 deg)
    'Fix_Sq_DeepCrease.L': ({h}) => Math.min(1,Math.max(0,(-h-1.8)/0.4)),
    'Fix_Sq_DeepCrease.R': ({h}) => Math.min(1,Math.max(0,(-h-1.8)/0.4)),
    'Fix_Sq_CleftFlat': ({l, r}) => Math.min(1,Math.max(0,(-(l+r)/2-1.8)/0.4)),
    'Fix_Kn_Thigh.R': ({kl, kr, l, r}) => Math.min(1,Math.max(0,(-r-1.1)/0.3))*Math.min(1,Math.max(0,(0.5+l)/0.25))*Math.min(1,Math.max(0,(kl-1.25)/0.15))*Math.min(1,Math.max(0,(kr-1.0)/0.12)),
    'Fix_Kn_Crease.R': ({kl, kr, l, r}) => Math.min(1,Math.max(0,(-r-1.1)/0.3))*Math.min(1,Math.max(0,(0.5+l)/0.25))*Math.min(1,Math.max(0,(kl-1.25)/0.15))*Math.min(1,Math.max(0,(kr-1.0)/0.12)),
    'Fix_Sq_HipFlow.L': ({l, r}) => Math.min(1,Math.max(0,(-r-0.6)/1.072)),
    'Fix_Sq_HipFlow.R': ({l, r}) => Math.min(1,Math.max(0,(-l-0.6)/1.072)),
    'Labia_Part': ({c, l, o, r, zl, zr}) => (Math.max(Math.min(1,Math.max(0,(Math.max(0,-zl)+Math.max(0,zr)-0.55)/0.5)),Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.072)))*(1-Math.min(1,Math.max(0,c))))*(1-Math.min(1,Math.max(0,o))),
    'Arm_Raise_L': ({x, z}) => Math.min(1,Math.max(0,((x-(0.5045))*(0.8579)+(z-(-0.2724))*(-0.5784)))),
    'Arm_Up_L': ({x, z}) => Math.min(1,Math.max(0,((x-(1.3059))*(1.7829)+(z-(-0.8127))*(-1.4104)))),
    'Leg_Spread_L': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.0612))*(0.3138)+(z-(0.2412))*(-0.7688)))),
    'Arm_Raise_R': ({x, z}) => Math.min(1,Math.max(0,((x-(0.4968))*(0.8635)+(z-(0.2595))*(0.5625)))),
    'Arm_Up_R': ({x, z}) => Math.min(1,Math.max(0,((x-(1.3098))*(1.7967)+(z-(0.7891))*(1.3458)))),
    'Leg_Spread_R': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.0774))*(0.3534)+(z-(-0.2695))*(0.7545))))
  },
  Zara: {
    'Anus_Squat': ({c, l, r}) => Math.max(c,0.85*Math.min(1,Math.max(0,(-(l+r)/2-0.6)/1.1))),
    'Labia_Part': ({c, o, zl, zr}) => (Math.min(1,Math.max(0,(Math.max(0,-zl)+Math.max(0,zr)-0.55)/0.5))*(1-Math.min(1,Math.max(0,c))))*(1-Math.min(1,Math.max(0,o))),
    'Fix_Sq_Cleft': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.528)),
    'Glute_Flex.L': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Glute_Flex.R': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Fix_Sq_Groin': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.528)),
    'Fix_Sq_HipFlow.L': ({l, r}) => Math.min(1,Math.max(0,(-r-0.6)/1.53)),
    'Fix_Sq_HipFlow.R': ({l, r}) => Math.min(1,Math.max(0,(-l-0.6)/1.53)),
    'Fix_Sq_AnusCrack': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.53)),
    'Arm_Raise_L': ({x, z}) => Math.min(1,Math.max(0,((x-(0.4868))*(0.4425)+(z-(-0.9485))*(-1.0251)))),
    'Arm_Up_L': ({x, z}) => Math.min(1,Math.max(0,((x-(0.8418))*(0.9142)+(z-(-1.7708))*(-2.7533)))),
    'Leg_Spread_L': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.0766))*(0.1415)+(z-(0.1055))*(-0.8070)))),
    'Arm_Raise_R': ({x, z}) => Math.min(1,Math.max(0,((x-(0.4968))*(0.2103)+(z-(0.9924))*(1.0352)))),
    'Arm_Up_R': ({x, z}) => Math.min(1,Math.max(0,((x-(0.6852))*(-0.4914)+(z-(1.9201))*(1.4406)))),
    'Leg_Spread_R': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.1151))*(0.1964)+(z-(-0.1419))*(0.7960))))
  },
  Carol: {
    'Anus_Squat': ({c, l, r}) => Math.max(c,0.85*Math.min(1,Math.max(0,(-(l+r)/2-0.6)/1.1))),
    'Labia_Part': ({c, zl, zr}) => Math.min(1,Math.max(0,(Math.max(0,-zl)+Math.max(0,zr)-0.55)/0.5))*(1-Math.min(1,Math.max(0,c))),
    'Glute_Flex.L': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Glute_Flex.R': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Fix_Sq_Cleft.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.262))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Cleft.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.262))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Groin.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.262))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Groin.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.262))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Glute.L': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.262))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Sq_Glute.R': ({h}) => Math.min(1,Math.max(0,(-h-0.6)/1.262))*Math.min(1,Math.max(0,(-h-0.85)/0.3)),
    'Fix_Kn_Thigh.R': ({l, r}) => Math.min(1,Math.max(0,(-r-1.1)/0.3))*Math.min(1,Math.max(0,(0.5+l)/0.25)),
    'Fix_Kn_Crease.R': ({l, r}) => Math.min(1,Math.max(0,(-r-1.1)/0.3))*Math.min(1,Math.max(0,(0.5+l)/0.25)),
    'Fix_Sq_GroinFill': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.262))*Math.min(1,Math.max(0,(-Math.min(l,r)-0.85)/0.3)),
    'Fix_Kn_Crease.L': ({l, r}) => Math.min(1,Math.max(0,(-l-1.1)/0.3))*Math.min(1,Math.max(0,(0.6+r)/0.2)),
    'Fix_Sq_VulvaOpen': ({l, r, zl, zr}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.262))*Math.min(1,Math.max(0,(Math.max(0,-zl)+Math.max(0,zr)-0.55)/0.5)),
    'Fix_Sq_Mons': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.262)),
    'Fix_Sq_Hood': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.262)),
    'Fix_Sq_Perineum': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.262)),
    'Fix_Sq_Anus': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.262)),
    'Fix_Sq_VulvaSym': ({l, r}) => Math.min(1,Math.max(0,(-Math.max(l,r)-0.6)/1.262)),
    'Fix_Sq_HipFlow.L': ({l, r}) => Math.min(1,Math.max(0,(-r-0.6)/1.262)),
    'Fix_Sq_HipFlow.R': ({l, r}) => Math.min(1,Math.max(0,(-l-0.6)/1.262)),
    'Arm_Raise_L': ({x, z}) => Math.min(1,Math.max(0,((x-(0.5585))*(0.7938)+(z-(-0.3545))*(-0.7063)))),
    'Arm_Up_L': ({x, z}) => Math.min(1,Math.max(0,((x-(1.2616))*(1.3939)+(z-(-0.9801))*(-1.9715)))),
    'Leg_Spread_L': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.0627))*(0.0761)+(z-(0.0573))*(-0.8147)))),
    'Arm_Raise_R': ({x, z}) => Math.min(1,Math.max(0,((x-(0.5452))*(0.8142)+(z-(0.3708))*(0.6835)))),
    'Arm_Up_R': ({x, z}) => Math.min(1,Math.max(0,((x-(1.2657))*(1.6370)+(z-(0.9756))*(1.8180)))),
    'Leg_Spread_R': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.0622))*(0.1022)+(z-(-0.0771))*(0.8123))))
  },
  Male: {
    'Anus_Squat': ({c, l, r}) => Math.max(c,Math.min(1,Math.max(0,(-(l+r)/2-0.6)/1.1))),
    'Fix_Sq_Cleft': ({l, r}) => Math.min(1,Math.max(0,(-(l+r)/2-0.6)/0.937)),
    'Glute_Flex.L': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Glute_Flex.R': ({c, t}) => Math.min(1.5,Math.max(0,c+0.6*Math.min(1,Math.max(0,(t+0.05)/0.25)))),
    'Fix_Sq_AnusCrack': ({l, r}) => Math.min(1,Math.max(0,(-(l+r)/2-0.6)/0.937)),
    'Arm_Raise_L': ({x, z}) => Math.min(1,Math.max(0,((x-(0.5224))*(0.6661)+(z-(-0.7750))*(-0.9157)))),
    'Arm_Up_L': ({x, z}) => Math.min(1,Math.max(0,((x-(1.0419))*(2.2038)+(z-(-1.4892))*(-2.0654)))),
    'Leg_Spread_L': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.1006))*(0.1676)+(z-(0.1225))*(-0.8020)))),
    'Arm_Raise_R': ({x, z}) => Math.min(1,Math.max(0,((x-(0.5224))*(0.6661)+(z-(0.7750))*(0.9157)))),
    'Arm_Up_R': ({x, z}) => Math.min(1,Math.max(0,((x-(1.0419))*(2.2037)+(z-(1.4892))*(2.0654)))),
    'Leg_Spread_R': ({x, z}) => Math.min(1,Math.max(0,((x-(-0.1333))*(0.1666)+(z-(-0.1181))*(0.8006))))
  }
};

// ---------- quaternion helpers ([x, y, z, w] arrays)
function qmul(a, b) {
  const [x1, y1, z1, w1] = a, [x2, y2, z2, w2] = b;
  return [w1*x2 + x1*w2 + y1*z2 - z1*y2, w1*y2 - x1*z2 + y1*w2 + z1*x2, w1*z2 + x1*y2 - y1*x2 + z1*w2, w1*w2 - x1*x2 - y1*y2 - z1*z2];
}
function qinv(a) { const n = a[0]*a[0] + a[1]*a[1] + a[2]*a[2] + a[3]*a[3]; return [-a[0]/n, -a[1]/n, -a[2]/n, a[3]/n]; }
function qnorm(a) { const n = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0]/n, a[1]/n, a[2]/n, a[3]/n]; }
function qmat(q) {
  const [x, y, z, w] = qnorm(q);
  return [[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]];
}
// Blender-compatible Euler XYZ (R = Rz*Ry*Rx), picking the smaller of the two solutions like Blender does
function eulerXYZ(q) {
  const m = qmat(q), cy = Math.hypot(m[0][0], m[1][0]);
  if (cy > 16e-7) {
    let a = [Math.atan2(m[2][1], m[2][2]), Math.atan2(-m[2][0], cy), Math.atan2(m[1][0], m[0][0])];
    const b = [Math.atan2(-m[2][1], -m[2][2]), Math.atan2(-m[2][0], -cy), Math.atan2(-m[1][0], -m[0][0])];
    if (Math.abs(b[0]) + Math.abs(b[1]) + Math.abs(b[2]) < Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2])) a = b;
    return a;
  }
  return [Math.atan2(-m[1][2], m[1][1]), Math.atan2(-m[2][0], cy), 0];
}
// Blender 'Swing and Y Twist': returns [swing_x, twist_y, swing_z]
function swingTwistY(q) {
  const [x, y, z, w] = qnorm(q), tl = Math.hypot(y, w);
  const tw = tl > 1e-9 ? [0, y/tl, 0, w/tl] : [0, 0, 0, 1];
  let sw = qmul([x, y, z, w], qinv(tw));
  if (sw[3] < 0) sw = sw.map(v => -v);
  const as = v => 2*Math.asin(Math.max(-1, Math.min(1, v)));
  return [as(sw[0]), 2*Math.atan2(tw[1], tw[3]), as(sw[2])];
}
function channel(state, ch) {
  const [kind, ax] = ch.split('_'), i = 'xyz'.indexOf(ax);
  if (kind === 'loc') return state.loc[i];
  return (kind === 'swing' ? swingTwistY(state.q) : eulerXYZ(state.q))[i];
}
// Generic: getBone(name) -> { q: [x,y,z,w] relative to rest, loc: [x,y,z] relative to rest (bone rest frame) } or null.
// Returns { keyName: value } for every AUTO corrective key of that character.
function evaluateCorrectiveKeys(character, getBone) {
  const vars = CORRECTIVE_VARS[character], fns = CORRECTIVE_FORMULAS[character], out = {};
  if (!vars) throw new Error('unknown character ' + character + ' (use Naina, Zara, Carol or Male)');
  const cache = {};
  for (const k of vars) {
    const env = {};
    for (const [name, bone, ch] of k.vars) {
      if (!(bone in cache)) cache[bone] = getBone(bone) || { q: [0, 0, 0, 1], loc: [0, 0, 0] };
      env[name] = channel(cache[bone], ch);
    }
    out[k.key] = fns[k.key](env);
  }
  return out;
}

  /* ================= the game's adapter ================= */
  var api = { enabled: true };

  // which of the four bodies a mesh's keys belong to (null: none of them)
  var SPECIFIC = /^(Fix_|Glute_Flex|Anus_Squat|Labia_Part)/;
  function profileOf(d) {
    if (!d) return null;
    var best = null, bm = 0, bs = 0;
    for (var P in CORRECTIVE_VARS) {
      var L = CORRECTIVE_VARS[P], m = 0, sp = false;
      for (var i = 0; i < L.length; i++) if (d[L[i].key] !== undefined) { m++; if (SPECIFIC.test(L[i].key)) sp = true; }
      if (!sp || m < 6 || m < 0.6 * L.length) continue;
      if (m > bm || (m === bm && L.length < bs)) { best = P; bm = m; bs = L.length; }   // a tie: the body whose list it fills best
    }
    return best;
  }
  function isAutoKey(P, nm) { return CORRECTIVE_VARS[P].some(function (k) { return k.key === nm; }); }
  var _need = {};
  function bonesOf(P) {
    if (_need[P]) return _need[P];
    var s = {}; CORRECTIVE_VARS[P].forEach(function (k) { k.vars.forEach(function (v) { s[v[1]] = 1; }); });
    return (_need[P] = Object.keys(s));
  }
  var ALL = null;
  function allBones() { if (!ALL) { var s = {}; Object.keys(CORRECTIVE_VARS).forEach(function (P) { bonesOf(P).forEach(function (b) { s[b] = 1; }); }); ALL = Object.keys(s); } return ALL; }

  // names: GLTFLoader drops the "." (Thigh.L -> ThighL); exporters add prefixes ("mixamorig:", "Armature|")
  function clean(s) { return String(s || "").replace(/^.*[:|]/, "").toLowerCase().replace(/[^a-z0-9]/g, ""); }
  // the same bones under the names the game reads (Mixamo style; js/08c-nativeanim.js)
  var ALIAS = { "Thigh.L": "LeftUpLeg", "Thigh.R": "RightUpLeg", "Shin.L": "LeftLeg", "Shin.R": "RightLeg", "UpperArm.L": "LeftArm", "UpperArm.R": "RightArm" };
  // the game's bones for each: [left, right], and the next joint down the limb ([left, right])
  var ROLE = { Thigh: [[9, 11], [10, 12]], Shin: [[10, 12], [19, 20]], UpperArm: [[4, 7], [5, 8]] };

  function findOrig(na, N) {
    var B = na.bones, c = clean(N), i;
    for (i = 0; i < B.length; i++) if (clean(B[i].raw) === c) return i;
    var al = ALIAS[N];
    if (al) for (i = 0; i < B.length; i++) if (B[i].name === al) return i;
    return -1;
  }

  // bind orientation and place of every bone of a skeleton (from its boneInverses)
  var _m = null, _p = null, _s = null, _q = null;
  function tmp() { if (!_m) { _m = new THREE.Matrix4(); _p = new THREE.Vector3(); _s = new THREE.Vector3(); _q = new THREE.Quaternion(); } }
  function bindOf(sk) {
    tmp();
    var out = [];
    for (var i = 0; i < sk.bones.length; i++) {
      var bi = sk.boneInverses && sk.boneInverses[i];
      if (!bi) { out.push(null); continue; }
      _m.copy(bi).invert().decompose(_p, _q, _s);
      out.push({ q: [_q.x, _q.y, _q.z, _q.w], p: [_p.x, _p.y, _p.z], m: _m.clone() });
    }
    return out;
  }
  function arr(q) { return [q.x, q.y, q.z, q.w]; }
  var FLIPQ = [0, 1, 0, 0];   // half a turn about the vertical (a model turned round)

  /* A Blender-style rest frame (Y along the bone, roll 0) for a bone going
     along d (the rig's space), when the model kept no skeleton. In glTF
     axes Blender's +Y is -Z, and its bone frame is the shortest turn from
     its Y onto the bone, after the Z-up -> Y-up turn (-90° about X). */
  function blenderFrame(d, flipped) {
    var v = new THREE.Vector3(d[0], d[1], d[2]);
    if (flipped) { v.x = -v.x; v.z = -v.z; }
    if (v.lengthSq() < 1e-12) return flipped ? FLIPQ.slice() : [0, 0, 0, 1];
    v.normalize();
    var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), v);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
    var r = arr(q);
    return flipped ? qmul(FLIPQ, r) : r;
  }

  /* Called for every rig the game builds (js/07-autorigger.js, wrapped
     below): marks the game bones that stand for the bones the formulas read.
     Does nothing for a rig whose meshes carry none of these keys. */
  function tagRig(rig, src, flipped) {
    if (!rig || !rig.bones || !rig.skeleton) return null;
    var prof = null;
    (rig.skinnedMeshes || []).forEach(function (m) { if (!prof) prof = profileOf(m.morphTargetDictionary); });
    if (!prof && rig.root) rig.root.traverse(function (o) { if (!prof && o.isSkinnedMesh) prof = profileOf(o.morphTargetDictionary); });
    if (!prof) return null;
    var ud = (src && src.userData) || {}, na = ud.nativeAnim || ud.nativeRaw || null;
    if (na && !(na.bones && na.bones.length)) na = null;
    var bind = bindOf(rig.skeleton), bones = rig.bones, map = rig.native && rig.native.map, F = flipped ? FLIPQ : [0, 0, 0, 1];
    var sc = na && na.norm && na.norm.scale ? 1 / na.norm.scale : 1;
    var pos = function (k) { return bind[k] ? bind[k].p : [0, 0, 0]; };
    var out = {};
    bones.forEach(function (b) { if (b.userData && b.userData.lvsCk) delete b.userData.lvsCk; });
    bonesOf(prof).forEach(function (N) {
      var ob = na ? findOrig(na, N) : -1, k = -1, R0;
      if (/^Ctl_/.test(N)) {
        // a control bone: only if the rig kept it (a model's own extra bones keep their names)
        var c = clean(N);
        for (var i = 0; i < bones.length; i++) if (clean(bones[i].name) === c) k = i;
        if (k < 0 || ob < 0) return;
        R0 = qmul(F, arr(na.bones[ob].bindWQ));
      } else {
        var part = N.replace(/\.[LR]$/, ""), role = ROLE[part]; if (!role) return;
        var L = /\.L$/.test(N);
        // the game bone the model's clips drive with it
        if (ob >= 0 && map) for (var r = 0; r < 2; r++) if (map[role[0][r]] === ob) k = role[0][r];
        // else the game bone nearest to it (the same side of the body)
        if (k < 0 && ob >= 0 && na.bones[ob].bindP) {
          var bp = na.bones[ob].bindP, x = flipped ? -bp[0] : bp[0], z = flipped ? -bp[2] : bp[2], best = Infinity;
          role[0].forEach(function (kk) { var p = pos(kk), dd = (p[0] - x) * (p[0] - x) + (p[1] - bp[1]) * (p[1] - bp[1]) + (p[2] - z) * (p[2] - z); if (dd < best) { best = dd; k = kk; } });
        }
        // else by the side: a Blender .L is the model's +x, which a flipped model has on the game's right
        if (k < 0) k = role[0][L !== !!flipped ? 0 : 1];
        if (!bones[k]) return;
        if (ob >= 0) R0 = qmul(F, arr(na.bones[ob].bindWQ));
        else {
          var s0 = role[0].indexOf(k), nx = role[1][s0 < 0 ? 0 : s0], a = pos(k), e = pos(nx);
          R0 = blenderFrame([e[0] - a[0], e[1] - a[1], e[2] - a[2]], flipped);
        }
      }
      bones[k].userData.lvsCk = { n: N, q: R0, s: sc };
      out[N] = { bone: k, orig: ob >= 0 ? na.bones[ob].raw : null };
    });
    // the keys the model's own clips bake (only those can come from a clip; any other value someone writes is theirs)
    var baked = {};
    if (na && na.clips) na.clips.forEach(function (cl) {
      (cl.morph || []).forEach(function (M) {
        var nn = M.names.length, V = M.values;
        M.names.forEach(function (nm, ii) { if (baked[nm] || !isAutoKey(prof, nm)) return; for (var t = ii; t < V.length; t += nn) if (Math.abs(V[t]) > 0.003) { baked[nm] = 1; return; } });
      });
    });
    var bl = Object.keys(baked);
    (rig.skinnedMeshes || []).forEach(function (m) { if (m.userData && profileOf(m.morphTargetDictionary)) { m.userData.lvsCkBaked = bl; m._lvsCk = null; } });
    rig.skeleton._lvsCk = undefined;   // planned again at the next draw
    rig.correctives = { profile: prof, bones: out, baked: bl };
    return rig.correctives;
  }

  /* ---- per skeleton: what each formula bone needs, worked out once ---- */
  function entry(sk, bind, i, R0, s) {
    var b = sk.bones[i], pi = sk.bones.indexOf(b.parent);
    if (!bind[i] || pi < 0 || !bind[pi]) return null;
    var Bp = bind[pi].q, B = bind[i].q;
    // the rest place in the parent (for loc_*)
    tmp(); _m.copy(bind[pi].m).invert().multiply(bind[i].m).decompose(_p, _q, _s);
    return { bone: b, A: qmul(qinv(R0), Bp), C: qmul(qinv(B), R0), P: [_p.x, _p.y, _p.z], s: s || 1 };
  }
  function planOf(sk) {
    if (sk._lvsCk !== undefined) return sk._lvsCk;
    var plan = null;
    try {
      var bones = sk.bones, bind = bindOf(sk), e = {}, n = 0, i, tagged = false;
      for (i = 0; i < bones.length; i++) {
        var t = bones[i].userData && bones[i].userData.lvsCk;
        if (!t) continue;
        tagged = true;
        var en = entry(sk, bind, i, t.q, t.s);
        if (en) { e[t.n] = en; n++; }
      }
      // the model's own skeleton (not rebuilt by the game): its bones by name, its rest from the bind
      var game = bones[0] && bones[0].name === "hips" && bones[9] && bones[9].name === "thighL";
      if (!tagged && !game) {
        var by = {};
        for (i = 0; i < bones.length; i++) {
          by[clean(bones[i].name)] = i;
          var pl = LVS.NativeAnim && LVS.NativeAnim.plain ? LVS.NativeAnim.plain(bones[i].name) : "";
          if (pl && by["@" + pl] === undefined) by["@" + pl] = i;
        }
        allBones().forEach(function (N) {
          var k = by[clean(N)];
          if (k === undefined && ALIAS[N]) k = by["@" + ALIAS[N]];
          if (k === undefined || !bind[k]) return;
          var en2 = entry(sk, bind, k, bind[k].q, 1);
          if (en2) { e[N] = en2; n++; }
        });
      }
      if (n) plan = { e: e, r: null, f: -1, prof: null, vals: null };
    } catch (err) { if (window.console) console.warn("Corrective keys: skeleton skipped:", err.message); }
    sk._lvsCk = plan;
    return plan;
  }
  // a formula bone now: rotation from its rest in its own frame, and (Ctl_*) its move
  function relOf(en) {
    var q = en.bone.quaternion, r = qmul(qmul(en.A, [q.x, q.y, q.z, q.w]), en.C);
    var p = en.bone.position, d = [p.x - en.P[0], p.y - en.P[1], p.z - en.P[2], 0];
    var l = qmul(qmul(en.A, d), qinv(en.A));
    return { q: r, loc: [l[0] * en.s, l[1] * en.s, l[2] * en.s] };
  }
  // what the model's own clip is doing now (js/08c-nativeanim.js apply: its control bones' slides, its key values), or null
  function clipNow(sk) {
    var u = sk.bones[0] && sk.bones[0].userData;
    return u && u.lvsClipT && performance.now() - u.lvsClipT < 250 ? u : null;
  }
  function ctlOf(cn, N) {
    var c = cn && cn.lvsCtl; if (!c) return null;
    if (c[N]) return c[N];
    var want = clean(N);
    for (var k in c) if (clean(k) === want) return c[k];    // (GLTFLoader drops the dot: Ctl_Glute.L is Ctl_GluteL)
    return null;
  }
  function valuesOf(plan, prof, renderer, sk) {
    var f = renderer && renderer.info ? renderer.info.render.frame : -2;
    if (plan.vals && plan.prof === prof && plan.r === renderer && plan.f === f && f >= 0) return plan.vals;
    var e = plan.e, cn = sk ? clipNow(sk) : null;
    plan.vals = evaluateCorrectiveKeys(prof, function (N) {
      if (e[N]) return relOf(e[N]);
      var l = /^Ctl_/.test(N) ? ctlOf(cn, N) : null;      // a control bone the game didn't keep: as the clip slides it
      return l ? { q: [0, 0, 0, 1], loc: l } : null;
    });
    plan.prof = prof; plan.r = renderer; plan.f = f;
    return plan.vals;
  }

  /* ---- per mesh: its keys, and the values others wrote ---- */
  var states = new WeakMap();
  function keysOf(mesh) {
    var d = mesh.morphTargetDictionary, c = mesh._lvsCk;
    if (c && c.d === d) return c;
    var prof = profileOf(d), keys = [], bl = mesh.userData && mesh.userData.lvsCkBaked, mb = [];
    if (prof) CORRECTIVE_VARS[prof].forEach(function (k) { if (d[k.key] !== undefined) { keys.push(k.key, d[k.key]); mb.push(!bl || bl.indexOf(k.key) >= 0); } });
    c = mesh._lvsCk = { d: d, prof: prof, keys: keys, mayBake: mb };   // (mayBake: a clip of the model's could carry it; unknown -> yes)
    return c;
  }
  function release(inf, st, keys) {
    for (var j = 0; j < keys.length; j += 2) if (inf[keys[j + 1]] === st.last[j >> 1]) inf[keys[j + 1]] = st.base[j >> 1];
    states.delete(inf);
  }
  function update(mesh, renderer) {
    var inf = mesh.morphTargetInfluences;
    if (!inf || !mesh.morphTargetDictionary || !mesh.skeleton) return null;
    var c = keysOf(mesh);
    if (!c.prof) return null;
    var st = states.get(inf);
    if (!api.enabled) { if (st) release(inf, st, c.keys); return null; }
    var plan = planOf(mesh.skeleton);
    if (!plan) return null;
    var vals = valuesOf(plan, c.prof, renderer, mesh.skeleton), K = c.keys, n = K.length >> 1;
    var ck = clipNow(mesh.skeleton), clipK = ck && ck.lvsClipKeys;
    if (!st || st.last.length !== n) { st = { last: new Float64Array(n).fill(NaN), base: new Float64Array(n) }; states.set(inf, st); }
    for (var j = 0; j < n; j++) {
      var idx = K[j * 2 + 1], a = vals[K[j * 2]] || 0, v = inf[idx];
      if (v !== st.last[j]) {
        // someone else set it since: a clip's baked value is about the automatic one (use that, don't double it); else it is theirs, add to it
        // (a value the clip itself carries for this key right now is the clip's, never a hand value)
        var fromClip = clipK && clipK["k:" + K[j * 2]] !== undefined && Math.abs(v - clipK["k:" + K[j * 2]]) < 0.01;
        st.base[j] = fromClip || (c.mayBake[j] && a > 0 && Math.abs(v - a) <= 0.03 + 0.05 * a) ? 0 : (v || 0);
      }
      var w = st.base[j] + a;
      inf[idx] = w < 0 ? 0 : w > 1.5 ? 1.5 : w;
      st.last[j] = inf[idx];
    }
    return vals;
  }

  // three.js calls this just before every draw of a skinned mesh
  if (window.THREE && THREE.SkinnedMesh) {
    var proto = THREE.SkinnedMesh.prototype, prev = proto.onBeforeRender;
    proto.onBeforeRender = function (renderer) {
      if (prev) prev.apply(this, arguments);
      if (this.morphTargetInfluences && this.skeleton) {
        try { update(this, renderer); } catch (err) { if (!api._warned) { api._warned = true; if (window.console) console.warn("Corrective keys:", err.message); } }
      }
    };
  }
  // every rig the game builds gets its bones marked (the Rig Studio, Cast, Citizens, studios: all build through here)
  if (LVS.AutoRigger && LVS.AutoRigger.buildRiggedCharacter && !LVS.AutoRigger.buildRiggedCharacter._lvsCk) {
    var build = LVS.AutoRigger.buildRiggedCharacter;
    var wrapped = function (srcGrp, joints, extraBones, coreImpact, flipped) {
      var rig = build.apply(this, arguments);
      try { tagRig(rig, srcGrp, !!flipped); } catch (err) { if (window.console) console.warn("Corrective keys not set up:", err.message); }
      return rig;
    };
    wrapped._lvsCk = true;
    LVS.AutoRigger.buildRiggedCharacter = wrapped;
  }

  api.VARS = CORRECTIVE_VARS; api.FORMULAS = CORRECTIVE_FORMULAS;
  api.evaluate = evaluateCorrectiveKeys; api.eulerXYZ = eulerXYZ; api.swingTwistY = swingTwistY;
  api.profileOf = profileOf; api.tagRig = tagRig; api.update = update;
  // the rotation a formula reads for bone N on this skeleton ([x, y, z, w]; null: not found), for tests and the console
  api.relOf = function (sk, N) { var p = planOf(sk); return p && p.e[N] ? relOf(p.e[N]) : null; };
  api.replan = function (sk) { if (sk) sk._lvsCk = undefined; };
  return api;
})();
