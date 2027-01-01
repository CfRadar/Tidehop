import bpy
import bmesh
import math
import os

# ============================================================================
# Tidehop Cozy 3D Table Games Asset Pack (PEAK-Inspired Warm Low-Poly Style)
# Builds: Tic-Tac-Toe, Connect 4, Checkers, Ludo, Carrom, UNO/Cards, Mafia/Werewolf
# ============================================================================

def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)
    for light in list(bpy.data.lights):
        bpy.data.lights.remove(light, do_unlink=True)
    for cam in list(bpy.data.cameras):
        bpy.data.cameras.remove(cam, do_unlink=True)

def hex_rgba(h):
    h = h.lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    # sRGB -> linear
    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b), 1.0)

MAT_CACHE = {}
def get_mat(name, hex_col, roughness=0.52, metallic=0.0, emission=None, emission_strength=0.0):
    if name in MAT_CACHE:
        return MAT_CACHE[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_rgba(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    MAT_CACHE[name] = mat
    return mat

def set_smooth(obj, smooth=True):
    if obj.type == 'MESH' and obj.data:
        for p in obj.data.polygons:
            p.use_smooth = smooth

def make_box(name, size, loc=(0,0,0), rot=(0,0,0), mat=None, bevel=0.0, parent=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, bevel > 0)
    if parent:
        obj.parent = parent
    return obj

def make_cyl(name, r, h, segs=20, loc=(0,0,0), rot=(0,0,0), mat=None, bevel=0.0, parent=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, True)
    if parent:
        obj.parent = parent
    return obj

def make_torus(name, major_r, minor_r, maj_seg=24, min_seg=12, loc=(0,0,0), mat=None, parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=maj_seg, minor_segments=min_seg,
        location=loc
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj, True)
    if parent:
        obj.parent = parent
    return obj

def make_empty(name, loc=(0,0,0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e

def build_all():
    clear_scene()

    # Palette matching Tidehop's cozy PEAK island style
    m_wood_walnut = get_mat("Mat_TG_Walnut",   "#5a3924", 0.58)
    m_wood_oak    = get_mat("Mat_TG_Oak",      "#c68f56", 0.52)
    m_wood_maple  = get_mat("Mat_TG_Maple",    "#edd4a6", 0.44)
    m_cream       = get_mat("Mat_TG_Cream",    "#fff5e1", 0.48)
    m_coral       = get_mat("Mat_TG_Coral",    "#e05344", 0.36)
    m_gold        = get_mat("Mat_TG_Gold",     "#f4be3b", 0.32, metallic=0.15)
    m_blue        = get_mat("Mat_TG_Blue",     "#3370c4", 0.38)
    m_cobalt      = get_mat("Mat_TG_Cobalt",   "#26538f", 0.42)
    m_pine        = get_mat("Mat_TG_Pine",     "#3d8a55", 0.42)
    m_teal        = get_mat("Mat_TG_Teal",     "#2ea89c", 0.36)
    m_espresso    = get_mat("Mat_TG_Espresso", "#261d17", 0.42)
    m_felt        = get_mat("Mat_TG_Felt",     "#2f6347", 0.85)
    m_pocket      = get_mat("Mat_TG_Pocket",   "#18120e", 0.80)
    m_ruby        = get_mat("Mat_TG_Ruby",     "#d62b4b", 0.28)
    m_metal_gold  = get_mat("Mat_TG_MetalGold","#f2c249", 0.26, metallic=0.65)
    m_glow_amber  = get_mat("Mat_TG_Lantern",  "#ffe28a", 0.20, emission="#ffba42", emission_strength=3.5)
    m_glow_moon   = get_mat("Mat_TG_Moon",     "#b8e8ff", 0.20, emission="#6ecbff", emission_strength=3.2)

    # Studio backdrop table for preview rendering (not exported into game GLB)
    make_box("STUDIO_Table", (5.8, 3.6, 0.12), loc=(0, 0, -0.06), mat=get_mat("Mat_Studio_Wood", "#8d6342", 0.68))

    # =========================================================================
    # 1. TIC-TAC-TOE (3x3 Cozy Walnut & Maple Board + Chunky 3D X & O Pieces)
    # =========================================================================
    ttt = make_empty("GAME_TTT", loc=(-1.75, 0.72, 0.0))
    make_box("BOARD_ttt_base", (0.76, 0.76, 0.048), loc=(0, 0, 0.024), mat=m_wood_walnut, bevel=0.014, parent=ttt)
    make_box("BOARD_ttt_inlay", (0.68, 0.68, 0.012), loc=(0, 0, 0.048), mat=m_wood_maple, bevel=0.004, parent=ttt)
    # Raised walnut grid bars
    for off in (-0.112, 0.112):
        make_box("BOARD_ttt_barX", (0.66, 0.026, 0.024), loc=(0, off, 0.056), mat=m_wood_walnut, bevel=0.005, parent=ttt)
        make_box("BOARD_ttt_barY", (0.026, 0.66, 0.024), loc=(off, 0, 0.056), mat=m_wood_walnut, bevel=0.005, parent=ttt)
    # Sample 3D X & O pieces arranged on board
    def add_x(nm, x, y):
        px = make_empty(nm, loc=(x, y, 0.072), parent=ttt)
        make_box(nm + "_a", (0.145, 0.036, 0.034), rot=(0, 0, math.pi * 0.25), mat=m_coral, bevel=0.008, parent=px)
        make_box(nm + "_b", (0.145, 0.036, 0.034), rot=(0, 0, -math.pi * 0.25), mat=m_coral, bevel=0.008, parent=px)
    add_x("PIECE_ttt_x_1", -0.224,  0.224)
    add_x("PIECE_ttt_x_2",  0.000,  0.000)
    add_x("PIECE_ttt_x_3",  0.224, -0.224)
    make_torus("PIECE_ttt_o_1", 0.062, 0.021, loc=( 0.224,  0.224, 0.072), mat=m_teal, parent=ttt)
    make_torus("PIECE_ttt_o_2", 0.062, 0.021, loc=(-0.224, -0.224, 0.072), mat=m_teal, parent=ttt)

    # =========================================================================
    # 2. CONNECT 4 (Iconic Upright Cobalt Rack + Coral & Gold Discs!)
    # =========================================================================
    c4 = make_empty("GAME_C4", loc=(-0.58, 0.72, 0.0))
    # Sturdy base feet
    make_box("BOARD_c4_footL", (0.07, 0.30, 0.045), loc=(-0.39, 0, 0.022), mat=m_wood_walnut, bevel=0.01, parent=c4)
    make_box("BOARD_c4_footR", (0.07, 0.30, 0.045), loc=( 0.39, 0, 0.022), mat=m_wood_walnut, bevel=0.01, parent=c4)
    make_box("BOARD_c4_tray",  (0.76, 0.14, 0.036), loc=(0, 0, 0.020), mat=m_cobalt, bevel=0.008, parent=c4)
    # Upright side posts & top bar
    make_box("BOARD_c4_postL", (0.048, 0.068, 0.62), loc=(-0.37, 0, 0.34), mat=m_cobalt, bevel=0.01, parent=c4)
    make_box("BOARD_c4_postR", (0.048, 0.068, 0.62), loc=( 0.37, 0, 0.34), mat=m_cobalt, bevel=0.01, parent=c4)
    make_box("BOARD_c4_top",   (0.78,  0.070, 0.046), loc=(0, 0, 0.64), mat=m_cobalt, bevel=0.01, parent=c4)
    # 7x6 grid ribs (vertical & horizontal dividers)
    for col in range(8):
        x = -0.35 + col * 0.10
        make_box(f"BOARD_c4_v{col}", (0.018, 0.062, 0.58), loc=(x, 0, 0.34), mat=m_blue, bevel=0.004, parent=c4)
    for row in range(7):
        z = 0.055 + row * 0.095
        make_box(f"BOARD_c4_h{row}", (0.72, 0.062, 0.018), loc=(0, 0, z), mat=m_blue, bevel=0.004, parent=c4)
    # Sample dropped discs
    sample_c4 = [(2,0,1),(3,0,2),(4,0,1),(3,1,1),(4,1,2),(3,2,2),(2,1,2),(4,2,1),(5,0,1)]
    for idx, (col, row, who) in enumerate(sample_c4):
        cx = -0.30 + col * 0.10
        cz = 0.102 + row * 0.095
        make_cyl(f"PIECE_c4_{idx}", 0.039, 0.042, 20, loc=(cx, 0, cz), rot=(math.pi * 0.5, 0, 0),
                 mat=(m_coral if who == 1 else m_gold), bevel=0.006, parent=c4)

    # =========================================================================
    # 3. CHECKERS (Beveled Mahogany 8x8 Board + Stacked Discs & Crowned Kings)
    # =========================================================================
    chk = make_empty("GAME_CHECKERS", loc=(0.62, 0.72, 0.0))
    make_box("BOARD_chk_frame", (0.86, 0.86, 0.046), loc=(0, 0, 0.023), mat=m_wood_walnut, bevel=0.014, parent=chk)
    sq_size = 0.092
    for r in range(8):
        for c in range(8):
            sx = (c - 3.5) * sq_size
            sy = (r - 3.5) * sq_size
            is_dark = ((r + c) % 2 == 1)
            make_box(f"BOARD_chk_s_{r}_{c}", (sq_size - 0.002, sq_size - 0.002, 0.012),
                     loc=(sx, sy, 0.048), mat=(m_wood_walnut if is_dark else m_cream), parent=chk)
            if is_dark and r < 2:
                make_cyl(f"PIECE_chk_p1_{r}_{c}", 0.035, 0.020, 18, loc=(sx, sy, 0.064), mat=m_coral, bevel=0.004, parent=chk)
            elif is_dark and r > 5:
                make_cyl(f"PIECE_chk_p2_{r}_{c}", 0.035, 0.020, 18, loc=(sx, sy, 0.064), mat=m_espresso, bevel=0.004, parent=chk)
    # One dramatic crowned King in the center!
    make_cyl("PIECE_chk_king_base", 0.036, 0.020, 18, loc=(-0.046, 0.046, 0.064), mat=m_coral, bevel=0.004, parent=chk)
    make_cyl("PIECE_chk_king_top",  0.034, 0.018, 18, loc=(-0.046, 0.046, 0.083), mat=m_coral, bevel=0.004, parent=chk)
    make_torus("PIECE_chk_king_crown", 0.020, 0.006, loc=(-0.046, 0.046, 0.096), mat=m_metal_gold, parent=chk)

    # =========================================================================
    # 4. LUDO (Cozy 4-Color Wooden Board + Turned Pawns + Rounded 3D Die!)
    # =========================================================================
    ludo = make_empty("GAME_LUDO", loc=(1.82, 0.72, 0.0))
    make_box("BOARD_ludo_base", (0.88, 0.88, 0.044), loc=(0, 0, 0.022), mat=m_wood_walnut, bevel=0.012, parent=ludo)
    make_box("BOARD_ludo_top",  (0.80, 0.80, 0.010), loc=(0, 0, 0.046), mat=m_cream, parent=ludo)
    yard_cols = [m_coral, m_blue, m_pine, m_gold]
    yard_pos  = [(-0.24, -0.24), (-0.24, 0.24), (0.24, 0.24), (0.24, -0.24)]
    for i, (yx, yy) in enumerate(yard_pos):
        make_box(f"BOARD_ludo_yard_{i}", (0.31, 0.31, 0.014), loc=(yx, yy, 0.052), mat=yard_cols[i], bevel=0.004, parent=ludo)
        make_box(f"BOARD_ludo_yin_{i}",  (0.21, 0.21, 0.016), loc=(yx, yy, 0.054), mat=m_cream, bevel=0.003, parent=ludo)
        # 2 cute turned-wood pawns per player
        for p_off in ((-0.05, -0.05), (0.05, 0.05)):
            px, py = yx + p_off[0], yy + p_off[1]
            make_cyl(f"PIECE_ludo_b_{i}", 0.024, 0.045, 14, loc=(px, py, 0.084), mat=yard_cols[i], bevel=0.004, parent=ludo)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.020, location=(ludo.location.x + px, ludo.location.y + py, 0.115))
            sp = bpy.context.active_object
            sp.name = f"PIECE_ludo_h_{i}"
            sp.data.materials.append(yard_cols[i])
            set_smooth(sp, True)
    # Colored home strips & golden center star
    make_box("BOARD_ludo_strip0", (0.26, 0.055, 0.014), loc=(-0.21, 0, 0.052), mat=m_coral, parent=ludo)
    make_box("BOARD_ludo_strip1", (0.055, 0.26, 0.014), loc=(0,  0.21, 0.052), mat=m_blue,  parent=ludo)
    make_box("BOARD_ludo_strip2", (0.26, 0.055, 0.014), loc=( 0.21, 0, 0.052), mat=m_pine,  parent=ludo)
    make_box("BOARD_ludo_strip3", (0.055, 0.26, 0.014), loc=(0, -0.21, 0.052), mat=m_gold,  parent=ludo)
    make_box("BOARD_ludo_center", (0.14, 0.14, 0.022), loc=(0, 0, 0.058), mat=m_metal_gold, bevel=0.006, parent=ludo)
    # Chunky rounded 3D Die with crisp dark pips!
    die_root = make_empty("PROP_ludo_dice", loc=(0.0, 0.0, 0.105), parent=ludo)
    die_root.rotation_euler = (0.0, 0.0, 0.42)
    make_box("PROP_ludo_dice_body", (0.072, 0.072, 0.072), mat=m_cream, bevel=0.014, parent=die_root)
    for px, py in ((-0.016, -0.016), (0.016, 0.016), (-0.016, 0.016), (0.016, -0.016), (0.0, 0.0)):
        make_cyl("PROP_ludo_pip_top", 0.006, 0.004, 10, loc=(px, py, 0.036), mat=m_espresso, parent=die_root)
    for px, pz in ((-0.015, -0.015), (0.0, 0.0), (0.015, 0.015)):
        make_cyl("PROP_ludo_pip_front", 0.006, 0.004, 10, loc=(px, -0.036, pz), rot=(math.pi * 0.5, 0, 0), mat=m_espresso, parent=die_root)

    # =========================================================================
    # 5. CARROM (Maple & Rosewood Board + 4 Corner Pockets + Coins + Striker!)
    # =========================================================================
    car = make_empty("GAME_CARROM", loc=(-1.35, -0.68, 0.0))
    # Recessed maple playing surface + 4 raised rosewood border rails
    make_box("BOARD_car_surface", (0.86, 0.86, 0.036), loc=(0, 0, 0.018), mat=m_wood_maple, bevel=0.004, parent=car)
    make_box("BOARD_car_railN", (0.98, 0.068, 0.058), loc=(0,  0.456, 0.029), mat=m_wood_walnut, bevel=0.012, parent=car)
    make_box("BOARD_car_railS", (0.98, 0.068, 0.058), loc=(0, -0.456, 0.029), mat=m_wood_walnut, bevel=0.012, parent=car)
    make_box("BOARD_car_railE", (0.068, 0.85, 0.058), loc=( 0.456, 0, 0.029), mat=m_wood_walnut, bevel=0.012, parent=car)
    make_box("BOARD_car_railW", (0.068, 0.85, 0.058), loc=(-0.456, 0, 0.029), mat=m_wood_walnut, bevel=0.012, parent=car)
    # 4 recessed dark corner pockets
    for px in (-0.37, 0.37):
        for py in (-0.37, 0.37):
            make_cyl(f"BOARD_car_pk_{px}_{py}", 0.048, 0.008, 18, loc=(px, py, 0.036), mat=m_pocket, parent=car)
    # Red center circle + 4 baseline bars with red end circles
    make_torus("BOARD_car_ring", 0.132, 0.005, loc=(0, 0, 0.038), mat=m_ruby, parent=car)
    for bpos, bsize in [((0, -0.30, 0.038), (0.50, 0.010, 0.003)), ((0, 0.30, 0.038), (0.50, 0.010, 0.003)),
                        ((-0.30, 0, 0.038), (0.010, 0.50, 0.003)), ((0.30, 0, 0.038), (0.010, 0.50, 0.003))]:
        make_box("BOARD_car_line", bsize, loc=bpos, mat=m_wood_walnut, parent=car)
    for bx, by in [(-0.25,-0.30),(0.25,-0.30),(-0.25,0.30),(0.25,0.30),(-0.30,-0.25),(-0.30,0.25),(0.30,-0.25),(0.30,0.25)]:
        make_cyl("BOARD_car_dot", 0.014, 0.004, 12, loc=(bx, by, 0.038), mat=m_ruby, parent=car)
    # Racked coins (Ruby Queen + White/Black inner & outer rings)
    make_cyl("PIECE_car_queen", 0.026, 0.014, 18, loc=(0, 0, 0.044), mat=m_ruby, bevel=0.003, parent=car)
    for i in range(6):
        ang = i * (math.pi / 3.0)
        make_cyl(f"PIECE_car_r1_{i}", 0.025, 0.014, 16, loc=(math.cos(ang)*0.056, math.sin(ang)*0.056, 0.044),
                 mat=(m_cream if i % 2 == 0 else m_espresso), bevel=0.003, parent=car)
    for i in range(12):
        ang = i * (math.pi / 6.0)
        make_cyl(f"PIECE_car_r2_{i}", 0.025, 0.014, 16, loc=(math.cos(ang)*0.110, math.sin(ang)*0.110, 0.044),
                 mat=(m_espresso if i % 2 == 0 else m_cream), bevel=0.003, parent=car)
    # Golden-ringed Striker on bottom baseline!
    make_cyl("PIECE_car_striker", 0.036, 0.018, 20, loc=(0.06, -0.30, 0.046), mat=m_gold, bevel=0.004, parent=car)
    make_torus("PIECE_car_striker_ring", 0.022, 0.004, loc=(0.06, -0.30, 0.056), mat=m_pine, parent=car)

    # =========================================================================
    # 6. UNO & CLASSIC CARDS (Cozy Green Felt Mat + Draw Deck + Fanned Hands!)
    # =========================================================================
    cards = make_empty("GAME_UNO_CARDS", loc=(0.02, -0.68, 0.0))
    make_cyl("BOARD_cards_mat", 0.48, 0.016, 32, loc=(0, 0, 0.008), mat=m_felt, bevel=0.004, parent=cards)
    make_torus("BOARD_cards_trim", 0.475, 0.012, maj_seg=32, loc=(0, 0, 0.014), mat=m_metal_gold, parent=cards)
    # Stacked Draw Deck
    for k in range(8):
        make_box(f"PROP_deck_{k}", (0.095, 0.140, 0.007), loc=(-0.10, 0.0, 0.020 + k * 0.0075),
                 rot=(0, 0, 0.08 + (k % 2) * 0.03), mat=m_espresso, bevel=0.002, parent=cards)
    make_box("PROP_deck_top_oval", (0.068, 0.102, 0.003), loc=(-0.10, 0.0, 0.081), rot=(0, 0, 0.28), mat=m_coral, parent=cards)
    # Fanned Colorful Discard Pile
    disc_cols = [m_blue, m_gold, m_pine, m_coral]
    for k, cm in enumerate(disc_cols):
        make_box(f"PROP_discard_{k}", (0.095, 0.140, 0.007), loc=(0.10 + (k - 1.5) * 0.010, (k % 2) * 0.012, 0.020 + k * 0.008),
                 rot=(0, 0, -0.25 + k * 0.22), mat=cm, bevel=0.002, parent=cards)
    # 4 Curved Fanned Player Card Hands around the mat edge (visible to spectators!)
    for side in range(4):
        ang = side * (math.pi * 0.5)
        hx = math.cos(ang) * 0.34
        hy = math.sin(ang) * 0.34
        hand_root = make_empty(f"PROP_hand_{side}", loc=(hx, hy, 0.055), parent=cards)
        hand_root.rotation_euler = (0, 0, ang + math.pi * 0.5)
        for ci in range(5):
            fan = (ci - 2) * 0.18
            make_box(f"PROP_hcard_{side}_{ci}", (0.072, 0.108, 0.005),
                     loc=(math.sin(fan) * 0.09, 0.0, math.cos(fan) * 0.025 + ci * 0.002),
                     rot=(0.45, fan * 0.7, 0.0), mat=disc_cols[ci % 4], bevel=0.001, parent=hand_root)

    # =========================================================================
    # 7. MAFIA & WEREWOLF (Atmospheric Center Lantern/Moon Totem + Role Scrolls!)
    # =========================================================================
    sd = make_empty("GAME_MAFIA_WEREWOLF", loc=(1.40, -0.68, 0.0))
    make_cyl("BOARD_sd_ring", 0.44, 0.022, 24, loc=(0, 0, 0.011), mat=m_wood_walnut, bevel=0.005, parent=sd)
    # Center Glowing Lantern / Moon Crystal Pedestal
    make_cyl("PROP_sd_ped", 0.11, 0.055, 16, loc=(0, 0, 0.048), mat=m_espresso, bevel=0.006, parent=sd)
    make_cyl("PROP_sd_glass", 0.075, 0.165, 10, loc=(0, 0, 0.155), mat=m_glow_amber, parent=sd)
    make_cyl("PROP_sd_cap", 0.115, 0.036, 10, loc=(0, 0, 0.252), mat=m_espresso, bevel=0.006, parent=sd)
    make_torus("PROP_sd_handle", 0.042, 0.008, loc=(0, 0, 0.285), mat=m_metal_gold, parent=sd)
    # Floating Moon-Crystal Totem beside it (glows blue during Werewolf Night!)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.052, location=(sd.location.x + 0.18, sd.location.y + 0.12, 0.11))
    mc = bpy.context.active_object
    mc.name = "PROP_sd_moon_crystal"
    mc.scale = (0.85, 0.85, 1.45)
    mc.data.materials.append(m_glow_moon)
    # 6 Secret Role Scroll Cards & Vote Tokens arranged in a circle!
    for i in range(6):
        ang = i * (math.pi / 3.0)
        sx, sy = math.cos(ang) * 0.30, math.sin(ang) * 0.30
        make_box(f"PROP_sd_card_{i}", (0.095, 0.135, 0.008), loc=(sx, sy, 0.026), rot=(0, 0, ang), mat=m_cream, bevel=0.002, parent=sd)
        make_cyl(f"PROP_sd_tok_{i}", 0.026, 0.016, 14, loc=(sx * 0.72, sy * 0.72, 0.030), mat=(m_coral if i == 0 else m_metal_gold), bevel=0.003, parent=sd)

    # =========================================================================
    # Cozy Studio Lighting & Camera for High-Res Preview
    # =========================================================================
    world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = hex_rgba("#f5e6cf")
        bg.inputs[1].default_value = 0.75

    # Warm Key Sun Light
    sun_data = bpy.data.lights.new("Sun_Key", type='SUN')
    sun_data.energy = 3.2
    sun_data.color = hex_rgba("#fff0d6")[:3]
    sun_obj = bpy.data.objects.new("Sun_Key", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(48), math.radians(15), math.radians(-35))

    # Soft Fill Area Light
    fill_data = bpy.data.lights.new("Fill_Soft", type='AREA')
    fill_data.energy = 45.0
    fill_data.size = 4.0
    fill_data.color = hex_rgba("#d8ecff")[:3]
    fill_obj = bpy.data.objects.new("Fill_Soft", fill_data)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.location = (-2.8, -2.8, 3.2)
    fill_obj.rotation_euler = (math.radians(42), 0, math.radians(-42))

    # Studio Camera framing all 7 tabletop games clearly!
    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 38.0
    cam_obj = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.04, -3.55, 2.75)
    cam_obj.rotation_euler = (math.radians(52), 0, 0)
    bpy.context.scene.camera = cam_obj

    # Render with EEVEE Next (super fast & crisp!)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in scene.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 960
    scene.render.filepath = "d:/ALL_USER_DATA/Imagica/context/preview_table_games.png"
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'

    os.makedirs("d:/ALL_USER_DATA/Imagica/assets_src", exist_ok=True)
    os.makedirs("d:/ALL_USER_DATA/Imagica/context", exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath="d:/ALL_USER_DATA/Imagica/assets_src/table_games.blend")
    bpy.ops.render.render(write_still=True)

build_all()
print("PREVIEW_RENDERED_OK")
