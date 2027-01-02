import bpy
import math

# =============================================================================
# Tidehop — 8 Expressive Blender Skeletal Emote Animations on Peak_Armature!
# Exported as real glTF AnimationClips via Blender NLA tracks inside
# render/assets/models/islander_character.glb!
#
# All 8 Emotes:
#   1. Emote_wave   (48f, 30fps) — Cheerful high wave + head tilt & hip sway
#   2. Emote_dance  (48f, 30fps) — Bouncy rhythmic groove + alternating knee pops
#   3. Emote_cheer  (40f, 30fps) — Joyful double-hop celebration + arms in V
#   4. Emote_clap   (32f, 30fps) — Enthusiastic front chest clap + happy nods
#   5. Emote_spin   (48f, 30fps) — Graceful 360° ballerina/ice-skater twirl
#   6. Emote_shrug  (48f, 30fps) — Expressive palms-up comedic shrug
#   7. Emote_bow    (60f, 30fps) — Theatrical royal sweep bow
#   8. Emote_float  (64f, 30fps) — Mystical zen cross-legged levitation + wing breath
# =============================================================================

ALL_BONES = [
    "Hips", "Spine", "Head",
    "UpperArm_L", "ForeArm_L", "UpperArm_R", "ForeArm_R",
    "Thigh_L", "Shin_L", "Foot_L", "Thigh_R", "Shin_R", "Foot_R",
    "Wing_L", "Wing_R",
]

def _reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)

def _apply_pose_dict(arm_obj, pose):
    """Apply a compact pose dictionary to Peak_Armature pose bones."""
    # Start from natural standing idle arm pose (arms relaxed at sides, not T-pose!)
    defaults = {
        "Hips":       (0.0, 0.0, 0.0),
        "Spine":      (0.0, 0.0, 0.0),
        "Head":       (0.0, 0.0, 0.0),
        "UpperArm_L": (-1.16, 0.0, 0.05),
        "ForeArm_L":  (0.0, 0.0, 0.22),
        "UpperArm_R": (-1.16, 0.0, -0.05),
        "ForeArm_R":  (0.0, 0.0, -0.22),
        "Thigh_L":    (0.0, 0.0, 0.0),
        "Shin_L":     (0.0, 0.0, 0.0),
        "Foot_L":     (0.0, 0.0, 0.0),
        "Thigh_R":    (0.0, 0.0, 0.0),
        "Shin_R":     (0.0, 0.0, 0.0),
        "Foot_R":     (0.0, 0.0, 0.0),
        "Wing_L":     (0.0, 0.0, 0.0),
        "Wing_R":     (0.0, 0.0, 0.0),
    }
    hip_loc = pose.get("_hip_loc", (0.0, 0.0, 0.0))
    for bname in ALL_BONES:
        pb = arm_obj.pose.bones.get(bname)
        if not pb:
            continue
        pb.rotation_mode = 'XYZ'
        rot = pose.get(bname, defaults[bname])
        pb.rotation_euler = rot
        if bname == "Hips":
            pb.location = hip_loc
        else:
            pb.location = (0.0, 0.0, 0.0)

def _keyframe_pose(arm_obj, frame, pose):
    _apply_pose_dict(arm_obj, pose)
    for bname in ALL_BONES:
        pb = arm_obj.pose.bones.get(bname)
        if not pb:
            continue
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        if bname == "Hips":
            pb.keyframe_insert(data_path="location", frame=frame)

def _smooth_action(action, linear_spin=False):
    # Blender 4.x / 5.x compatible fcurve smoothing
    fcurves = []
    if hasattr(action, "fcurves") and action.fcurves:
        fcurves = list(action.fcurves)
    elif hasattr(action, "layers"):
        for layer in action.layers:
            for strip in layer.strips:
                for bag in getattr(strip, "channelbags", []):
                    fcurves.extend(bag.fcurves)
    for fc in fcurves:
        is_hips_ry = linear_spin and ("Hips" in fc.data_path and fc.array_index == 1 and "rotation" in fc.data_path)
        for kp in fc.keyframe_points:
            if is_hips_ry:
                kp.interpolation = 'LINEAR'
            else:
                kp.interpolation = 'BEZIER'
                kp.handle_left_type = 'AUTO_CLAMPED'
                kp.handle_right_type = 'AUTO_CLAMPED'

def _build_action(arm_obj, name, keyframes, linear_spin=False):
    ad = arm_obj.animation_data
    if not ad:
        ad = arm_obj.animation_data_create()
    action = bpy.data.actions.new(name=name)
    action.use_fake_user = True
    ad.action = action
    for frame, pose in keyframes:
        _keyframe_pose(arm_obj, frame, pose)
    _smooth_action(action, linear_spin=linear_spin)

    # Push to dedicated NLA track so glTF exports every single emote as a separate AnimationClip!
    track = ad.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 1, action)
    strip.name = name
    ad.action = None
    return action

def build_all_emotes(arm_obj):
    bpy.context.scene.render.fps = 30
    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='POSE')
    _reset_pose(arm_obj)

    # Clear any old NLA tracks
    if arm_obj.animation_data:
        for tr in list(arm_obj.animation_data.nla_tracks):
            arm_obj.animation_data.nla_tracks.remove(tr)

    # -------------------------------------------------------------------------
    # 1. EMOTE: WAVE (48 frames, cheerful high right-hand wave!)
    # -------------------------------------------------------------------------
    wave_a = {
        "_hip_loc": (-0.02, 0.0, 0.0),
        "Hips": (0.0, 0.06, -0.04),
        "Spine": (-0.04, 0.05, -0.10),
        "Head": (-0.05, -0.05, 0.16),
        "UpperArm_R": (1.12, 0.0, 0.18),
        "ForeArm_R": (0.0, 0.0, -0.25),
        "UpperArm_L": (-1.16, 0.0, 0.12),
        "ForeArm_L": (0.0, 0.0, 0.28),
        "Wing_L": (0.0, 0.0, 0.10),
        "Wing_R": (0.0, 0.0, -0.10),
    }
    wave_b = {
        "_hip_loc": (0.02, 0.015, 0.0),
        "Hips": (0.0, -0.06, 0.04),
        "Spine": (-0.04, -0.05, -0.06),
        "Head": (-0.05, 0.04, 0.10),
        "UpperArm_R": (1.18, 0.0, 0.52),
        "ForeArm_R": (0.0, 0.0, -0.92),
        "UpperArm_L": (-1.16, 0.0, 0.08),
        "ForeArm_L": (0.0, 0.0, 0.24),
        "Wing_L": (0.0, 0.0, -0.08),
        "Wing_R": (0.0, 0.0, 0.08),
    }
    _build_action(arm_obj, "Emote_wave", [
        (1, wave_a), (13, wave_b), (25, wave_a), (37, wave_b), (49, wave_a)
    ])

    # -------------------------------------------------------------------------
    # 2. EMOTE: DANCE (48 frames, bouncy PEAK party groove!)
    # -------------------------------------------------------------------------
    dance_l = {
        "_hip_loc": (-0.08, -0.08, 0.0),
        "Hips": (0.05, 0.24, -0.08),
        "Spine": (0.04, -0.22, 0.14),
        "Head": (-0.06, 0.06, -0.14),
        "UpperArm_L": (0.32, 0.0, 0.45),
        "ForeArm_L": (0.0, 0.0, 1.15),
        "UpperArm_R": (-0.62, 0.0, -0.35),
        "ForeArm_R": (0.0, 0.0, -0.68),
        "Thigh_L": (-0.52, 0.0, -0.12),
        "Shin_L": (0.78, 0.0, 0.0),
        "Thigh_R": (-0.12, 0.0, 0.08),
        "Shin_R": (0.20, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, 0.22),
        "Wing_R": (0.0, 0.0, -0.22),
    }
    dance_mid = {
        "_hip_loc": (0.0, 0.04, 0.0),
        "Hips": (-0.02, 0.0, 0.0),
        "Spine": (0.0, 0.0, 0.0),
        "Head": (0.06, 0.0, 0.0),
        "UpperArm_L": (-0.25, 0.0, 0.30),
        "ForeArm_L": (0.0, 0.0, 0.85),
        "UpperArm_R": (-0.25, 0.0, -0.30),
        "ForeArm_R": (0.0, 0.0, -0.85),
        "Thigh_L": (-0.16, 0.0, -0.05),
        "Shin_L": (0.24, 0.0, 0.0),
        "Thigh_R": (-0.16, 0.0, 0.05),
        "Shin_R": (0.24, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, -0.14),
        "Wing_R": (0.0, 0.0, 0.14),
    }
    dance_r = {
        "_hip_loc": (0.08, -0.08, 0.0),
        "Hips": (0.05, -0.24, 0.08),
        "Spine": (0.04, 0.22, -0.14),
        "Head": (-0.06, -0.06, 0.14),
        "UpperArm_L": (-0.62, 0.0, 0.35),
        "ForeArm_L": (0.0, 0.0, 0.68),
        "UpperArm_R": (0.32, 0.0, -0.45),
        "ForeArm_R": (0.0, 0.0, -1.15),
        "Thigh_L": (-0.12, 0.0, -0.08),
        "Shin_L": (0.20, 0.0, 0.0),
        "Thigh_R": (-0.52, 0.0, 0.12),
        "Shin_R": (0.78, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, 0.22),
        "Wing_R": (0.0, 0.0, -0.22),
    }
    _build_action(arm_obj, "Emote_dance", [
        (1, dance_l), (13, dance_mid), (25, dance_r), (37, dance_mid), (49, dance_l)
    ])

    # -------------------------------------------------------------------------
    # 3. EMOTE: CHEER (40 frames, joyful double-hop with arms thrown high!)
    # -------------------------------------------------------------------------
    cheer_down = {
        "_hip_loc": (0.0, -0.08, 0.0),
        "Hips": (0.08, 0.0, 0.0),
        "Spine": (0.04, 0.0, 0.0),
        "Head": (-0.12, 0.0, 0.0),
        "UpperArm_L": (0.75, 0.0, 0.18),
        "ForeArm_L": (0.0, 0.0, 0.55),
        "UpperArm_R": (0.75, 0.0, -0.18),
        "ForeArm_R": (0.0, 0.0, -0.55),
        "Thigh_L": (-0.36, 0.0, -0.08),
        "Shin_L": (0.62, 0.0, 0.0),
        "Thigh_R": (-0.36, 0.0, 0.08),
        "Shin_R": (0.62, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, 0.15),
        "Wing_R": (0.0, 0.0, -0.15),
    }
    cheer_up = {
        "_hip_loc": (0.0, 0.18, 0.0),
        "Hips": (-0.06, 0.0, 0.0),
        "Spine": (-0.16, 0.0, 0.0),
        "Head": (-0.24, 0.0, 0.0),
        "UpperArm_L": (1.32, 0.0, 0.16),
        "ForeArm_L": (0.0, 0.0, 0.20),
        "UpperArm_R": (1.32, 0.0, -0.16),
        "ForeArm_R": (0.0, 0.0, -0.20),
        "Thigh_L": (-0.22, 0.0, -0.12),
        "Shin_L": (0.54, 0.0, 0.0),
        "Foot_L": (0.35, 0.0, 0.0),
        "Thigh_R": (-0.22, 0.0, 0.12),
        "Shin_R": (0.54, 0.0, 0.0),
        "Foot_R": (0.35, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, -0.35),
        "Wing_R": (0.0, 0.0, 0.35),
    }
    _build_action(arm_obj, "Emote_cheer", [
        (1, cheer_down), (11, cheer_up), (21, cheer_down), (31, cheer_up), (41, cheer_down)
    ])

    # -------------------------------------------------------------------------
    # 4. EMOTE: CLAP (32 frames, enthusiastic rhythmic front clap!)
    # -------------------------------------------------------------------------
    clap_in = {
        "_hip_loc": (0.0, -0.03, 0.0),
        "Spine": (0.05, 0.0, 0.0),
        "Head": (0.08, 0.0, 0.04),
        "UpperArm_L": (-0.56, 0.0, 0.72),
        "ForeArm_L": (0.0, 0.0, 1.18),
        "UpperArm_R": (-0.56, 0.0, -0.72),
        "ForeArm_R": (0.0, 0.0, -1.18),
        "Thigh_L": (-0.12, 0.0, 0.0),
        "Shin_L": (0.20, 0.0, 0.0),
        "Thigh_R": (-0.12, 0.0, 0.0),
        "Shin_R": (0.20, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, 0.08),
        "Wing_R": (0.0, 0.0, -0.08),
    }
    clap_out = {
        "_hip_loc": (0.0, 0.01, 0.0),
        "Spine": (0.0, 0.0, 0.0),
        "Head": (-0.02, 0.0, -0.04),
        "UpperArm_L": (-0.58, 0.0, 0.44),
        "ForeArm_L": (0.0, 0.0, 0.82),
        "UpperArm_R": (-0.58, 0.0, -0.44),
        "ForeArm_R": (0.0, 0.0, -0.82),
        "Wing_L": (0.0, 0.0, -0.06),
        "Wing_R": (0.0, 0.0, 0.06),
    }
    _build_action(arm_obj, "Emote_clap", [
        (1, clap_in), (9, clap_out), (17, clap_in), (25, clap_out), (33, clap_in)
    ])

    # -------------------------------------------------------------------------
    # 5. EMOTE: SPIN (48 frames, full smooth 360° graceful twirl!)
    # -------------------------------------------------------------------------
    def _spin_pose(ry, hop_y, tilt):
        return {
            "_hip_loc": (0.0, hop_y, 0.0),
            "Hips": (0.0, ry, tilt),
            "Spine": (-0.04, 0.0, -tilt * 0.5),
            "Head": (0.0, 0.0, 0.12),
            "UpperArm_L": (-0.10, 0.0, -0.14),
            "ForeArm_L": (0.0, 0.0, 0.28),
            "UpperArm_R": (-0.10, 0.0, 0.14),
            "ForeArm_R": (0.0, 0.0, -0.28),
            "Thigh_L": (-0.10, 0.0, -0.06),
            "Shin_L": (0.18, 0.0, 0.0),
            "Thigh_R": (0.08, 0.0, 0.08),
            "Shin_R": (0.32, 0.0, 0.0),
            "Wing_L": (0.0, 0.0, -0.24),
            "Wing_R": (0.0, 0.0, 0.24),
        }
    _build_action(arm_obj, "Emote_spin", [
        (1,  _spin_pose(0.0,            0.00,  0.04)),
        (13, _spin_pose(math.pi * 0.5,  0.07, -0.04)),
        (25, _spin_pose(math.pi * 1.0,  0.03,  0.04)),
        (37, _spin_pose(math.pi * 1.5,  0.07, -0.04)),
        (49, _spin_pose(math.pi * 2.0,  0.00,  0.04)),
    ], linear_spin=True)

    # -------------------------------------------------------------------------
    # 6. EMOTE: SHRUG (48 frames, expressive palms-up comedic shrug!)
    # -------------------------------------------------------------------------
    shrug_rest = {
        "_hip_loc": (0.0, -0.02, 0.0),
        "Spine": (0.02, 0.0, 0.0),
        "Head": (0.02, 0.0, 0.08),
        "UpperArm_L": (-0.72, 0.0, -0.10),
        "ForeArm_L": (0.0, 0.0, 0.95),
        "UpperArm_R": (-0.72, 0.0, 0.10),
        "ForeArm_R": (0.0, 0.0, -0.95),
    }
    shrug_peak = {
        "_hip_loc": (0.0, 0.02, 0.0),
        "Spine": (-0.06, 0.0, -0.05),
        "Head": (-0.06, 0.06, 0.24),
        "UpperArm_L": (-0.28, 0.0, -0.22),
        "ForeArm_L": (0.0, 0.0, 1.38),
        "UpperArm_R": (-0.28, 0.0, 0.22),
        "ForeArm_R": (0.0, 0.0, -1.38),
        "Wing_L": (0.0, 0.0, 0.14),
        "Wing_R": (0.0, 0.0, -0.14),
    }
    _build_action(arm_obj, "Emote_shrug", [
        (1, shrug_rest), (15, shrug_peak), (33, shrug_peak), (49, shrug_rest)
    ])

    # -------------------------------------------------------------------------
    # 7. EMOTE: BOW (60 frames, theatrical royal sweep bow!)
    # -------------------------------------------------------------------------
    bow_up = {
        "_hip_loc": (0.0, 0.0, 0.0),
        "Hips": (0.0, 0.0, 0.0),
        "Spine": (-0.04, 0.0, 0.0),
        "Head": (0.0, 0.0, 0.0),
        "UpperArm_L": (-1.10, 0.0, 0.15),
        "ForeArm_L": (0.0, 0.0, 0.35),
        "UpperArm_R": (-1.10, 0.0, -0.15),
        "ForeArm_R": (0.0, 0.0, -0.35),
        "Wing_L": (0.0, 0.0, 0.05),
        "Wing_R": (0.0, 0.0, -0.05),
    }
    bow_deep = {
        "_hip_loc": (0.0, -0.06, 0.0),
        "Hips": (0.28, 0.0, 0.0),
        "Spine": (0.72, 0.0, 0.0),
        "Head": (0.24, 0.0, 0.0),
        "UpperArm_L": (-0.88, 0.0, 0.72),
        "ForeArm_L": (0.0, 0.0, 1.18),
        "UpperArm_R": (-0.95, 0.0, -0.45),
        "ForeArm_R": (0.0, 0.0, -0.25),
        "Thigh_L": (-0.18, 0.0, 0.0),
        "Shin_L": (0.22, 0.0, 0.0),
        "Thigh_R": (0.14, 0.0, 0.0),
        "Shin_R": (0.12, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, -0.28),
        "Wing_R": (0.0, 0.0, 0.28),
    }
    _build_action(arm_obj, "Emote_bow", [
        (1, bow_up), (20, bow_deep), (42, bow_deep), (61, bow_up)
    ])

    # -------------------------------------------------------------------------
    # 8. EMOTE: FLOAT / MEDITATE (64 frames, mystical zen lotus levitation!)
    # -------------------------------------------------------------------------
    float_lo = {
        "_hip_loc": (0.0, 0.28, 0.0),
        "Hips": (-0.04, 0.0, 0.0),
        "Spine": (0.04, 0.0, 0.0),
        "Head": (0.08, 0.0, 0.0),
        "UpperArm_L": (-0.96, 0.0, 0.28),
        "ForeArm_L": (0.0, 0.0, 0.92),
        "UpperArm_R": (-0.96, 0.0, -0.28),
        "ForeArm_R": (0.0, 0.0, -0.92),
        "Thigh_L": (-1.28, 0.0, -0.52),
        "Shin_L": (1.65, 0.0, 0.0),
        "Foot_L": (0.22, 0.0, 0.0),
        "Thigh_R": (-1.28, 0.0, 0.52),
        "Shin_R": (1.65, 0.0, 0.0),
        "Foot_R": (0.22, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, 0.16),
        "Wing_R": (0.0, 0.0, -0.16),
    }
    float_hi = {
        "_hip_loc": (0.0, 0.42, 0.0),
        "Hips": (-0.04, 0.0, 0.0),
        "Spine": (0.01, 0.0, 0.0),
        "Head": (0.02, 0.0, 0.0),
        "UpperArm_L": (-0.90, 0.0, 0.32),
        "ForeArm_L": (0.0, 0.0, 0.98),
        "UpperArm_R": (-0.90, 0.0, -0.32),
        "ForeArm_R": (0.0, 0.0, -0.98),
        "Thigh_L": (-1.32, 0.0, -0.54),
        "Shin_L": (1.68, 0.0, 0.0),
        "Foot_L": (0.22, 0.0, 0.0),
        "Thigh_R": (-1.32, 0.0, 0.54),
        "Shin_R": (1.68, 0.0, 0.0),
        "Foot_R": (0.22, 0.0, 0.0),
        "Wing_L": (0.0, 0.0, -0.22),
        "Wing_R": (0.0, 0.0, 0.22),
    }
    _build_action(arm_obj, "Emote_float", [
        (1, float_lo), (33, float_hi), (65, float_lo)
    ])

    # Reset pose cleanly so viewport & rest pose remain spotless!
    _reset_pose(arm_obj)
    bpy.ops.object.mode_set(mode='OBJECT')
    print("AUTHORED ALL 8 BLENDER EMOTE ANIMATIONS ON PEAK_ARMATURE!")
