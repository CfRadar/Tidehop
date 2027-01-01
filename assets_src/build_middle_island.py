import bpy
import bmesh
import math
import random
import os
from mathutils import Vector

# Clear existing objects cleanly (NEVER call read_factory_settings!)
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
for mesh in list(bpy.data.meshes):
    bpy.data.meshes.remove(mesh)
for mat in list(bpy.data.materials):
    bpy.data.materials.remove(mat)

scene = bpy.context.scene
root_col = scene.collection

def get_or_create_col(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    root_col.children.link(c)
    return c

col_walkable  = get_or_create_col("Walkable")
col_static    = get_or_create_col("Static_Props")
col_boards    = get_or_create_col("Drawing_Boards")
col_markers   = get_or_create_col("Markers")
col_colliders = get_or_create_col("Colliders")

def hex_to_rgba(h):
    h = h.lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    def s2l(c):
        return ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
    return (s2l(r), s2l(g), s2l(b), 1.0)

def make_mat(name, hex_color, roughness=0.88, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgba = hex_to_rgba(hex_color)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.14
    if emission_strength > 0.0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = rgba
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

# Cozy PEAK-Style Palette (tight material count for minimal draw calls)
M_GRASS       = make_mat("Mat_Grass_Main",      "#67ab56", 0.92)
M_CLIFF       = make_mat("Mat_Cliff_Rock",      "#8a7766", 0.94)
M_SAND        = make_mat("Mat_Sand",            "#efd5a1", 0.95)
M_STONE       = make_mat("Mat_Stone_Plaza",     "#dad0be", 0.90)
M_STONE_DARK  = make_mat("Mat_Stone_Dark",      "#736b63", 0.92)
M_STATUE      = make_mat("Mat_Statue_Marble",   "#e8e2d5", 0.80)
M_WOOD_DARK   = make_mat("Mat_Wood_Dark",       "#694127", 0.88)
M_WOOD_LIGHT  = make_mat("Mat_Wood_Light",      "#b58052", 0.86)
M_PINE        = make_mat("Mat_Pine_Leaf",       "#316b44", 0.90)
M_OAK         = make_mat("Mat_Oak_Leaf",        "#53964d", 0.90)
M_AUTUMN      = make_mat("Mat_Autumn_Leaf",     "#e08244", 0.88)
M_BUSH_1      = make_mat("Mat_Bush_Deep",       "#3f7d46", 0.91)
M_BUSH_2      = make_mat("Mat_Bush_Bright",     "#64a84d", 0.91)
M_ROOF        = make_mat("Mat_Roof_Terracotta", "#cc5b3b", 0.84)
M_TEAL        = make_mat("Mat_Teal_Accent",     "#3d8784", 0.84)
M_CREAM       = make_mat("Mat_Cream_Fabric",    "#f4e6cf", 0.88)
M_CORAL       = make_mat("Mat_Coral_Accent",    "#df6d52", 0.86)
M_EMBER       = make_mat("Mat_Ember_Glow",      "#ff7722", 0.45, emission_strength=3.8)
M_LANTERN     = make_mat("Mat_Lantern_Glow",    "#ffe494", 0.35, emission_strength=3.5)
M_CRYSTAL     = make_mat("Mat_Crystal_Glow",    "#8ef5e4", 0.25, emission_strength=2.6)
M_CANVAS      = make_mat("Mat_Canvas_Board",    "#faf4e8", 0.82)
M_MIRROR      = make_mat("Mat_Mirror_Glass",    "#b8e4f0", 0.12)
M_SIGN        = make_mat("Mat_Sign_Gold",       "#eab859", 0.82)
M_COLLIDER    = make_mat("Mat_Collider",        "#ff00ff", 1.00)

def create_mesh_obj(name, bm, col, mat=None, location=(0,0,0), rotation=(0,0,0)):
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = False
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = rotation
    if mat is not None:
        obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj

def add_empty(name, location, rot_z=0.0):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = 'ARROWS'
    emp.empty_display_size = 0.85
    emp.location = location
    emp.rotation_euler = (0.0, 0.0, rot_z)
    col_markers.objects.link(emp)
    return emp

def add_box(name, size, loc, rot=(0,0,0), mat=M_WOOD_LIGHT, col=col_static):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    return create_mesh_obj(name, bm, col, mat, loc, rot)

def add_cyl(name, radius, depth, segs, loc, rot=(0,0,0), mat=M_WOOD_DARK, col=col_static, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=radius, radius2=(r2 if r2 is not None else radius), depth=depth
    )
    return create_mesh_obj(name, bm, col, mat, loc, rot)

def add_ico(name, radius, subdiv, loc, scale=(1,1,1), rot=(0,0,0), mat=M_BUSH_1, col=col_static):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return create_mesh_obj(name, bm, col, mat, loc, rot)

def add_collider_cyl(name, radius, height, loc):
    return add_cyl(name, radius, height, 8, (loc[0], loc[1], loc[2] + height * 0.5), mat=M_COLLIDER, col=col_colliders)

def add_collider_box(name, size, loc, rot_z=0.0):
    return add_box(name, size, (loc[0], loc[1], loc[2] + size[2] * 0.5), (0, 0, rot_z), mat=M_COLLIDER, col=col_colliders)

rng = random.Random(2027)

# =============================================================================
# 1. TERRAIN HEIGHT FUNCTION (Carved Sunken Pond + Beach Slope + Blended Lookout)
# =============================================================================
POND_CX, POND_CY, POND_R = 10.5, 22.0, 10.2
LOOKOUT_CX, LOOKOUT_CY   = -27.5, 7.0

def island_radius_at(angle):
    beach_bulge = 4.5 * math.exp(-((math.atan2(math.sin(angle + 0.78), math.cos(angle + 0.78))) ** 2) / 0.28)
    east_bulge  = 6.5 * math.exp(-((math.atan2(math.sin(angle - 0.08), math.cos(angle - 0.08))) ** 2) / 0.30)
    return 41.5 + beach_bulge + east_bulge + 2.4 * math.sin(angle * 3.0 + 0.35) + 1.4 * math.cos(angle * 5.0 - 0.6)

def ground_height_at(x, y):
    r = math.hypot(x, y)
    ang = math.atan2(y, x)
    max_r = island_radius_at(ang)
    z = 0.0

    d_pond = math.hypot((x - POND_CX) * 0.92, (y - POND_CY) * 1.05)
    if d_pond < POND_R + 2.5:
        pt = max(0.0, 1.0 - d_pond / (POND_R + 2.5))
        smooth_pt = pt * pt * (3.0 - 2.0 * pt)
        z -= 1.65 * smooth_pt

    d_hill = math.hypot(x - LOOKOUT_CX, y - LOOKOUT_CY)
    if d_hill < 13.5:
        if d_hill <= 5.8:
            z = max(z, 2.0)
        else:
            ht = 1.0 - (d_hill - 5.8) / (13.5 - 5.8)
            z += 2.0 * (ht * ht * (3.0 - 2.0 * ht))

    d_beach_ang = abs(math.atan2(math.sin(ang + 0.78), math.cos(ang + 0.78)))
    if d_beach_ang < 0.65 and r > 20.0:
        ang_w = math.cos((d_beach_ang / 0.65) * math.pi * 0.5)
        rad_t = max(0.0, min(1.0, (r - 20.0) / (max_r - 18.0)))
        z -= 1.35 * ang_w * (rad_t ** 1.35)

    dock_clear = min(
        abs(math.atan2(math.sin(ang - da), math.cos(ang - da)))
        for da in [0.0, math.pi * 0.5, math.pi, math.pi * 1.5]
    )
    in_east_terrace = (11.0 < x < 38.5 and -10.5 < y < 14.5)
    if r > 27.0 and d_beach_ang > 0.60 and d_pond > POND_R + 3.0 and d_hill > 12.0 and not in_east_terrace:
        rim_t = max(0.0, min(1.0, (r - 27.0) / 11.0))
        mask = max(0.0, min(1.0, (dock_clear - 0.22) / 0.35))
        if r > max_r - 3.0:
            z -= 0.35 * (1.0 - mask * 0.3)
        else:
            z += (0.65 + 0.35 * math.sin(ang * 4.0)) * rim_t * mask

    return z

bm_ground = bmesh.new()
segs = 64
ring_radii = [0.0, 5.0, 10.0, 15.0, 20.0, 25.0, 30.0, 35.0, 39.0, -1.0]
center_v = bm_ground.verts.new((0.0, 0.0, ground_height_at(0.0, 0.0)))
ring_verts = []
for r_spec in ring_radii[1:]:
    rv = []
    for si in range(segs):
        ang = (2.0 * math.pi * si) / segs
        mr = island_radius_at(ang)
        r = mr if r_spec < 0 else min(r_spec, mr - 1.2)
        vx, vy = r * math.cos(ang), r * math.sin(ang)
        rv.append(bm_ground.verts.new((vx, vy, ground_height_at(vx, vy))))
    ring_verts.append(rv)

for si in range(segs):
    bm_ground.faces.new((center_v, ring_verts[0][si], ring_verts[0][(si + 1) % segs]))
for ri in range(len(ring_verts) - 1):
    r0, r1 = ring_verts[ri], ring_verts[ri + 1]
    for si in range(segs):
        sn = (si + 1) % segs
        bm_ground.faces.new((r0[si], r1[si], r1[sn], r0[sn]))

terrain_mesh = bpy.data.meshes.new("GROUND_walkable_base")
bm_ground.normal_update()
bm_ground.to_mesh(terrain_mesh)
bm_ground.free()
terrain_mesh.materials.append(M_GRASS)
terrain_mesh.materials.append(M_SAND)
for poly in terrain_mesh.polygons:
    poly.use_smooth = False
    c = poly.center
    ang = math.atan2(c.y, c.x)
    d_beach = abs(math.atan2(math.sin(ang + 0.78), math.cos(ang + 0.78)))
    d_pond = math.hypot((c.x - POND_CX) * 0.92, (c.y - POND_CY) * 1.05)
    poly.material_index = 1 if ((d_beach < 0.62 and math.hypot(c.x, c.y) > 20.5) or d_pond < POND_R + 0.8) else 0

col_walkable.objects.link(bpy.data.objects.new("GROUND_walkable_base", terrain_mesh))

bm_shallows = bmesh.new()
sh_segs = 18
ang_start, ang_end = -0.78 - 0.60, -0.78 + 0.60
inner_v, outer_v = [], []
for i in range(sh_segs + 1):
    t = i / float(sh_segs)
    ang = ang_start + t * (ang_end - ang_start)
    r_in = island_radius_at(ang) - 1.5
    r_out = r_in + 13.5
    inner_v.append(bm_shallows.verts.new((r_in * math.cos(ang), r_in * math.sin(ang), -0.95)))
    outer_v.append(bm_shallows.verts.new((r_out * math.cos(ang), r_out * math.sin(ang), -1.45)))
for i in range(sh_segs):
    bm_shallows.faces.new((inner_v[i], outer_v[i], outer_v[i+1], inner_v[i+1]))
create_mesh_obj("GROUND_beach_shallows", bm_shallows, col_walkable, M_SAND)

bm_cliff = bmesh.new()
top_r, mid_r, bot_r = [], [], []
for si in range(segs):
    ang = (2.0 * math.pi * si) / segs
    mr = island_radius_at(ang)
    vx, vy = mr * math.cos(ang), mr * math.sin(ang)
    vz = ground_height_at(vx, vy)
    top_r.append(bm_cliff.verts.new((vx, vy, vz)))
    rm = mr + rng.uniform(0.9, 2.2)
    mid_r.append(bm_cliff.verts.new((rm * math.cos(ang), rm * math.sin(ang), -2.2 + rng.uniform(-0.3, 0.2))))
    rb = mr * 0.88
    bot_r.append(bm_cliff.verts.new((rb * math.cos(ang), rb * math.sin(ang), -5.5)))

for si in range(segs):
    ang = (2.0 * math.pi * si) / segs
    if abs(math.atan2(math.sin(ang + 0.78), math.cos(ang + 0.78))) < 0.56:
        continue
    sn = (si + 1) % segs
    bm_cliff.faces.new((top_r[si], mid_r[si], mid_r[sn], top_r[sn]))
    bm_cliff.faces.new((mid_r[si], bot_r[si], bot_r[sn], mid_r[sn]))
create_mesh_obj("Island_Cliff_Skirt", bm_cliff, col_static, M_CLIFF)

# =============================================================================
# 2. CENTERPIECE: ICONIC ISLAND GUARDIAN STATUE PLAZA (0, 0)
# =============================================================================
add_cyl("Plaza_Stone_Base", 9.6, 0.10, 16, (0, 0, 0.02), mat=M_STONE, col=col_walkable)
add_cyl("Statue_Step1", 3.6, 0.24, 8, (0, 0, 0.18), mat=M_STONE_DARK, col=col_walkable)
add_cyl("Statue_Step2", 2.8, 0.26, 8, (0, 0, 0.42), mat=M_STONE, col=col_walkable)
add_cyl("Statue_Plinth", 1.9, 1.55, 8, (0, 0, 1.32), mat=M_STONE_DARK, col=col_static, r2=1.65)
add_cyl("Statue_Cap", 2.05, 0.22, 8, (0, 0, 2.15), mat=M_STONE, col=col_static)
add_cyl("Statue_Cloak", 1.15, 2.1, 8, (0, 0, 3.30), mat=M_STATUE, col=col_static, r2=0.72)
add_ico("Statue_Head", 0.68, 1, (0, 0, 4.85), (1.05, 1.0, 0.96), mat=M_STATUE, col=col_static)
add_cyl("Statue_HatBrim", 1.15, 0.14, 8, (0, 0, 5.32), mat=M_STATUE, col=col_static)
add_cyl("Statue_HatCrown", 0.68, 0.62, 8, (0, 0, 5.66), mat=M_STATUE, col=col_static, r2=0.45)
add_cyl("Statue_Staff", 0.10, 4.6, 6, (1.15, -0.35, 4.45), (0.05, -0.06, 0), mat=M_WOOD_DARK, col=col_static)
add_ico("Statue_Crystal", 0.46, 0, (1.28, -0.35, 6.95), (0.85, 0.85, 1.35), mat=M_CRYSTAL, col=col_static)
add_ico("Statue_PetBody", 0.46, 1, (-1.05, -0.55, 2.65), (1.0, 1.2, 0.9), mat=M_STATUE, col=col_static)
add_ico("Statue_PetHead", 0.34, 1, (-1.05, -0.95, 3.05), mat=M_STATUE, col=col_static)
add_collider_cyl("COL_center_statue", 2.15, 4.5, (0, 0, 0))

for i in range(4):
    ang = math.pi * 0.25 + i * math.pi * 0.5
    bx, by = math.cos(ang) * 5.8, math.sin(ang) * 5.8
    b_ang = ang + math.pi * 0.5
    add_box(f"Plaza_Bench_{i}", (2.1, 0.58, 0.16), (bx, by, 0.52), (0, 0, b_ang), M_WOOD_LIGHT, col_static)
    for loff in [-0.78, 0.78]:
        add_box(f"Plaza_BenchLeg_{i}_{loff}", (0.16, 0.48, 0.46), (bx + math.cos(b_ang)*loff, by + math.sin(b_ang)*loff, 0.25), (0, 0, b_ang), M_WOOD_DARK, col_static)
    add_empty(f"SEAT_plaza_0{i+1}", (bx, by, 0.60), rot_z=ang + math.pi)
    lx, ly = math.cos(ang) * 8.4, math.sin(ang) * 8.4
    add_cyl(f"Plaza_LampPost_{i}", 0.10, 2.9, 6, (lx, ly, 1.45), mat=M_WOOD_DARK, col=col_static)
    add_cyl(f"PROP_lantern_plaza_{i}", 0.22, 0.36, 6, (lx, ly, 3.0), mat=M_LANTERN, col=col_static)
    add_empty(f"LANTERN_plaza_{i}", (lx, ly, 3.0))
    add_collider_cyl(f"COL_plaza_lamp_{i}", 0.20, 3.0, (lx, ly, 0.0))
    add_collider_box(f"COL_plaza_bench_{i}", (2.15, 0.62, 0.65), (bx, by, 0.0), b_ang)

add_empty("SPAWN_default", (0.0, -8.5, 0.18), rot_z=0.0)

def add_stone_path(points, name_prefix):
    for pi in range(len(points) - 1):
        p0, p1 = Vector(points[pi]), Vector(points[pi + 1])
        steps = max(2, int((p1 - p0).length / 2.3))
        for s in range(steps):
            p = p0.lerp(p1, s / float(steps))
            jx, jy = rng.uniform(-0.18, 0.18), rng.uniform(-0.18, 0.18)
            pz = ground_height_at(p.x + jx, p.y + jy)
            add_cyl(f"Path_Stone_{name_prefix}_{pi}_{s}", rng.uniform(0.75, 1.02), 0.08, 7,
                    (p.x + jx, p.y + jy, pz + 0.02), rot=(0, 0, rng.uniform(0, 3.14)), mat=M_STONE, col=col_walkable)

add_stone_path([(0, 9.5), (0, 36.5)], "N")
add_stone_path([(9.5, 0), (14.0, 0)], "E_in")
add_stone_path([(36.5, 0), (42.5, 0)], "E_out")
add_stone_path([(0, -9.5), (0, -36.5)], "S")
add_stone_path([(-9.5, 0), (-36.5, 0)], "W")
add_stone_path([(7.0, -7.0), (17.5, -17.5)], "Beach")
add_stone_path([(-6.5, -6.5), (-9.2, -12.0)], "Camp")
add_stone_path([(-7.0, 7.0), (-14.5, 14.5)], "Art")
add_stone_path([(-11.0, -3.5), (-17.0, -6.5)], "Wardrobe")
add_stone_path([(4.0, 9.0), (4.5, 12.5)], "Pond")

# =============================================================================
# 3. ZONE 2: DEDICATED COZY CAMPFIRE & TENT CAMP
# =============================================================================
cfx, cfy = -11.5, -18.5
cfz = ground_height_at(cfx, cfy)
add_cyl("Camp_Clearing_Pad", 6.8, 0.14, 16, (cfx, cfy, cfz + 0.03), mat=M_SAND, col=col_walkable)
for i in range(16):
    ang = (2.0 * math.pi * i) / 16.0
    add_cyl(f"Camp_Stone_{i}", rng.uniform(0.32, 0.42), 0.34, 6,
            (cfx + math.cos(ang)*1.85, cfy + math.sin(ang)*1.85, cfz + 0.17),
            rot=(rng.uniform(-0.1,0.1), rng.uniform(-0.1,0.1), ang), mat=M_STONE_DARK, col=col_static)
for i in range(6):
    add_cyl(f"Camp_Log_{i}", 0.16, 2.25, 7, (cfx, cfy, cfz + (0.20 if i % 2 == 0 else 0.34)), (math.pi*0.5, 0, i*(math.pi/6.0)), M_WOOD_DARK, col=col_static)
add_ico("Campfire_Embers", 0.85, 1, (cfx, cfy, cfz + 0.32), (1.05, 1.05, 0.62), mat=M_EMBER, col=col_static)
add_empty("FIRE_camp", (cfx, cfy, cfz + 1.15))
for i in range(3):
    ang = i * (2.0 * math.pi / 3.0) + 0.4
    add_cyl(f"Camp_Tripod_{i}", 0.07, 3.2, 6, (cfx + math.cos(ang)*0.82, cfy + math.sin(ang)*0.82, cfz + 1.35),
            (0.36*math.sin(ang), -0.36*math.cos(ang), 0), M_WOOD_DARK, col=col_static)
add_ico("Camp_Pot", 0.46, 1, (cfx, cfy, cfz + 1.12), (1.0, 1.0, 0.80), mat=M_STONE_DARK, col=col_static)
add_collider_cyl("COL_campfire", 2.05, 1.6, (cfx, cfy, cfz))

# 10 Cozy Sitting Spots in a full circle (5 wide carved timber log benches x 2 seats each!)
for i in range(5):
    ang = (2.0 * math.pi * i) / 5.0 + 0.18
    lx, ly = cfx + math.cos(ang)*4.85, cfy + math.sin(ang)*4.85
    lz = ground_height_at(lx, ly)
    add_cyl(f"Camp_Bench_{i+1}", 0.34, 2.85, 8, (lx, ly, lz + 0.30), (math.pi*0.5, 0, ang), M_WOOD_LIGHT, col=col_static)
    tx, ty = -math.sin(ang) * 0.72, math.cos(ang) * 0.72
    add_empty(f"SEAT_campfire_{i*2+1:02d}", (lx - tx, ly - ty, lz + 0.64), rot_z=ang + math.pi)
    add_empty(f"SEAT_campfire_{i*2+2:02d}", (lx + tx, ly + ty, lz + 0.64), rot_z=ang + math.pi)
    add_collider_box(f"COL_camp_bench_{i+1}", (0.72, 2.90, 0.68), (lx, ly, lz), ang)

# Stacked firewood pile & camp lanterns framing the clearing
fwx, fwy = cfx + 5.6, cfy - 3.6
fwz = ground_height_at(fwx, fwy)
add_collider_box("COL_firewood", (1.25, 1.05, 0.85), (fwx, fwy, fwz), 0.3)
for row in range(3):
    for col_i in range(3 - row):
        add_cyl(f"Firewood_{row}_{col_i}", 0.13, 1.15, 6,
                (fwx + (col_i - (2 - row)*0.5)*0.27, fwy, fwz + 0.14 + row*0.22), (math.pi*0.5, 0, 0.3), M_WOOD_DARK, col=col_static)
for idx, (lx, ly) in enumerate([(cfx - 5.8, cfy + 3.2), (cfx + 5.8, cfy + 2.8), (cfx, cfy - 6.4)]):
    lz = ground_height_at(lx, ly)
    add_cyl(f"Camp_LampP_{idx}", 0.09, 2.5, 6, (lx, ly, lz + 1.25), mat=M_WOOD_DARK, col=col_static)
    add_cyl(f"PROP_lantern_camp_{idx}", 0.20, 0.32, 6, (lx, ly, lz + 2.60), mat=M_LANTERN, col=col_static)
    add_empty(f"LANTERN_camp_{idx}", (lx, ly, lz + 2.60))
    add_collider_cyl(f"COL_camp_lamp_{idx}", 0.18, 2.6, (lx, ly, lz))

def build_tent(idx, tx, ty, rot_z, tmat):
    tz = ground_height_at(tx, ty)
    cr, sr = math.cos(rot_z), math.sin(rot_z)
    l2w = lambda lx, ly, lz: (tx + lx*cr - ly*sr, ty + lx*sr + ly*cr, tz + lz)

    # Thick solidified A-frame tent shell (open front at -Y, closed back at +Y)
    bm = bmesh.new()
    w, l, h = 1.60, 2.05, 2.05
    v = [bm.verts.new((-w,-l,0.0)), bm.verts.new((w,-l,0.0)), bm.verts.new((0,-l,h)),
         bm.verts.new((-w, l,0.0)), bm.verts.new((w, l,0.0)), bm.verts.new((0, l,h))]
    bm.faces.new((v[0],v[3],v[5],v[2]))
    bm.faces.new((v[1],v[2],v[5],v[4]))
    bm.faces.new((v[3],v[4],v[5]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.07)
    create_mesh_obj(f"Camp_Tent_{idx}", bm, col_static, tmat, (tx, ty, tz), (0, 0, rot_z))

    # Wooden tent ridge poles
    add_cyl(f"Tent_{idx}_PoleF", 0.055, h + 0.15, 6, l2w(0, -l + 0.05, h*0.5), mat=M_WOOD_DARK, col=col_static)
    add_cyl(f"Tent_{idx}_PoleB", 0.055, h + 0.15, 6, l2w(0,  l - 0.05, h*0.5), mat=M_WOOD_DARK, col=col_static)

    # Raised cozy wooden groundsheet floor (z+0.09 -> ZERO grass z-fighting!)
    add_box(f"Tent_{idx}_Floor", (2.95, 3.85, 0.10), l2w(0, 0, 0.09), (0, 0, rot_z), M_WOOD_LIGHT, col=col_static)

    # Cozy Sleeping Bag + Fluffy Pillow + Supply Crate inside!
    bag_mat = M_TEAL if tmat != M_TEAL else M_CORAL
    add_box(f"Tent_{idx}_Bag",    (1.05, 2.25, 0.16), l2w(-0.34, 0.30, 0.22), (0, 0, rot_z), bag_mat, col=col_static)
    add_box(f"Tent_{idx}_Pillow", (0.85, 0.45, 0.18), l2w(-0.34, 1.20, 0.34), (0, 0, rot_z), M_CREAM, col=col_static)
    add_box(f"Tent_{idx}_Crate",  (0.62, 0.62, 0.48), l2w( 0.68, 0.90, 0.38), (0, 0, rot_z + 0.15), M_SIGN, col=col_static)

    # Warm glowing interior lantern hanging from top ridge!
    add_cyl(f"PROP_lantern_tent_{idx}", 0.15, 0.24, 6, l2w(0, -0.45, h - 0.44), mat=M_LANTERN, col=col_static)
    add_empty(f"LANTERN_tent_{idx}", l2w(0, -0.45, h - 0.44))

    add_collider_box(f"COL_tent_{idx}", (3.2, 4.1, 2.1), (tx, ty, tz), rot_z)

build_tent(1, -19.5, -21.5,  0.65, M_CORAL)
build_tent(2,  -7.5, -27.0, -0.25, M_TEAL)
build_tent(3, -19.0, -13.0,  1.25, M_CREAM)

# =============================================================================
# 4. ZONE 3: GRAND SITTING & BOARD-GAME PARADISE PAVILION (East: x=+14..+35, y=-8..+12)
#    Includes: 2-Player Tables (Chess, Connect 4), 4-Player Tables (Ludo, Carrom, Cafe),
#    and 2 Big Circular 6-Player Card & Party Tables under a Warm Lantern Pergola!
# =============================================================================
DECK_CX, DECK_CY = 24.5, 2.0
DECK_W, DECK_D = 22.0, 20.5
add_box("Cafe_Wood_Deck", (DECK_W, DECK_D, 0.22), (DECK_CX, DECK_CY, 0.11), mat=M_WOOD_LIGHT, col=col_walkable)
add_box("Cafe_Step_W", (1.2, 6.0, 0.12), (DECK_CX - DECK_W*0.5 - 0.5, 0.0, 0.06), mat=M_WOOD_LIGHT, col=col_walkable)
add_box("Cafe_Step_N", (5.0, 1.2, 0.12), (22.0, DECK_CY + DECK_D*0.5 + 0.5, 0.06), mat=M_WOOD_LIGHT, col=col_walkable)
add_box("Cafe_Step_S", (5.0, 1.2, 0.12), (22.0, DECK_CY - DECK_D*0.5 - 0.5, 0.06), mat=M_WOOD_LIGHT, col=col_walkable)
add_box("Cafe_Step_E", (1.2, 4.6, 0.12), (DECK_CX + DECK_W*0.5 + 0.5, 0.0, 0.06), mat=M_WOOD_LIGHT, col=col_walkable)

perg_xs = [14.2, 21.0, 28.0, 34.8]
perg_ys = [-7.6, 2.0, 11.6]
for px in perg_xs:
    for py in perg_ys:
        if px in (21.0, 28.0) and py == 2.0:
            continue
        add_box(f"Pergola_Post_{px}_{py}", (0.34, 0.34, 4.2), (px, py, 2.2), mat=M_WOOD_DARK, col=col_static)
        add_collider_cyl(f"COL_pergola_{px}_{py}", 0.30, 3.8, (px, py, 0.22))

for py in [-7.6, -2.8, 2.0, 6.8, 11.6]:
    add_box(f"Pergola_BeamX_{py}", (21.2, 0.24, 0.26), (DECK_CX, py, 4.25), mat=M_WOOD_DARK, col=col_static)
for px in [14.2, 24.5, 34.8]:
    add_box(f"Pergola_BeamY_{px}", (0.26, 20.0, 0.26), (px, DECK_CY, 4.12), mat=M_WOOD_DARK, col=col_static)

lantern_spots = [
    (16.0, -7.2), (24.5, -7.2), (33.0, -7.2),
    (16.0,  2.0), (24.5,  2.0), (33.0,  2.0),
    (16.0, 11.2), (24.5, 11.2), (33.0, 11.2),
    (20.5, -2.8), (29.0, -2.8), (20.5,  6.8), (29.0,  6.8),
]
for idx, (lx, ly) in enumerate(lantern_spots):
    add_cyl(f"PROP_lantern_cafe_{idx}", 0.22, 0.36, 6, (lx, ly, 3.82), mat=M_LANTERN, col=col_static)
    add_empty(f"LANTERN_cafe_{idx}", (lx, ly, 3.82))

for idx, (px, py) in enumerate([(14.6, -7.0), (14.6, 11.0), (34.4, -7.0), (34.4, 11.0)]):
    add_box(f"Deck_Planter_{idx}", (1.3, 1.3, 0.65), (px, py, 0.54), mat=M_WOOD_DARK, col=col_static)
    add_ico(f"Deck_Plant_{idx}", 0.62, 1, (px, py, 1.15), (1.1, 1.1, 0.85), mat=M_BUSH_2, col=col_static)
    add_collider_box(f"COL_deck_planter_{idx}", (1.35, 1.35, 1.2), (px, py, 0.22))

add_box("Cafe_Kiosk_Counter", (5.4, 1.35, 1.08), (18.2, 10.6, 0.76), mat=M_WOOD_DARK, col=col_static)
add_box("Cafe_Kiosk_Top",     (5.7, 1.55, 0.12), (18.2, 10.6, 1.34), mat=M_WOOD_LIGHT, col=col_static)
add_box("Cafe_Kiosk_Awning",  (6.0, 2.4,  0.22), (18.2, 10.2, 3.35), (0.25, 0, 0), M_ROOF, col=col_static)
add_cyl("Cafe_Kiosk_Mug1", 0.10, 0.20, 7, (16.8, 10.6, 1.50), mat=M_CREAM, col=col_static)
add_cyl("Cafe_Kiosk_Mug2", 0.10, 0.20, 7, (17.2, 10.6, 1.50), mat=M_CREAM, col=col_static)
add_cyl("Cafe_Kiosk_Kettle", 0.18, 0.34, 7, (19.6, 10.6, 1.56), mat=M_STONE_DARK, col=col_static)
add_collider_box("COL_cafe_kiosk", (5.8, 1.6, 2.3), (18.2, 10.6, 0.22))

def add_stool(name, sx, sy, seat_id, face_ang):
    add_cyl(f"{name}_Leg", 0.12, 0.44, 6, (sx, sy, 0.44), mat=M_WOOD_DARK, col=col_static)
    add_cyl(f"{name}_Top", 0.34, 0.12, 8, (sx, sy, 0.68), mat=M_WOOD_LIGHT, col=col_static)
    add_cyl(f"{name}_Cush", 0.29, 0.06, 8, (sx, sy, 0.76), mat=M_CORAL, col=col_static)
    add_empty(seat_id, (sx, sy, 0.80), rot_z=face_ang)

# Clean, empty tables with natural organic angles & TABLE_* center anchors for future dynamic games!
def build_empty_2p_table(idx, tx, ty, rot_z=0.0):
    add_box(f"T2_{idx}_Top", (1.65, 1.20, 0.14), (tx, ty, 1.04), (0, 0, rot_z), M_WOOD_DARK, col_static)
    add_box(f"T2_{idx}_Inlay", (1.32, 0.90, 0.03), (tx, ty, 1.12), (0, 0, rot_z), M_WOOD_LIGHT, col_static)
    add_cyl(f"T2_{idx}_Ped", 0.22, 0.76, 7, (tx, ty, 0.60), mat=M_WOOD_DARK, col=col_static)
    add_collider_box(f"COL_t2_{idx}", (1.70, 1.25, 1.05), (tx, ty, 0.22), rot_z)
    add_empty(f"TABLE_2p_{idx}", (tx, ty, 1.14), rot_z=rot_z)
    c, s = math.cos(rot_z), math.sin(rot_z)
    add_stool(f"S2_{idx}_1", tx - c*1.28, ty - s*1.28, f"SEAT_table2p_{idx}_01", rot_z - math.pi*0.5)
    add_stool(f"S2_{idx}_2", tx + c*1.28, ty + s*1.28, f"SEAT_table2p_{idx}_02", rot_z + math.pi*0.5)

def build_empty_4p_table(idx, tx, ty, rot_z=0.0):
    add_box(f"T4_{idx}_Top", (2.15, 2.15, 0.15), (tx, ty, 1.04), (0, 0, rot_z), M_WOOD_DARK, col_static)
    add_box(f"T4_{idx}_Inlay", (1.72, 1.72, 0.03), (tx, ty, 1.12), (0, 0, rot_z), M_WOOD_LIGHT, col_static)
    c, s = math.cos(rot_z), math.sin(rot_z)
    for ox in [-0.82, 0.82]:
        for oy in [-0.82, 0.82]:
            lx = tx + ox*c - oy*s
            ly = ty + ox*s + oy*c
            add_box(f"T4_{idx}_Leg_{ox}_{oy}", (0.14, 0.14, 0.78), (lx, ly, 0.61), (0, 0, rot_z), M_WOOD_DARK, col_static)
    add_collider_box(f"COL_t4_{idx}", (2.20, 2.20, 1.06), (tx, ty, 0.22), rot_z)
    add_empty(f"TABLE_4p_{idx}", (tx, ty, 1.14), rot_z=rot_z)
    for si, (ox, oy, fa) in enumerate([
        (0.0, -1.55, rot_z),
        (0.0,  1.55, rot_z + math.pi),
        (-1.55, 0.0, rot_z - math.pi*0.5),
        ( 1.55, 0.0, rot_z + math.pi*0.5),
    ]):
        sx = tx + ox*c - oy*s
        sy = ty + ox*s + oy*c
        add_stool(f"S4_{idx}_{si+1}", sx, sy, f"SEAT_table4p_{idx}_0{si+1}", fa)

def build_empty_6p_round_table(idx, tx, ty):
    add_cyl(f"T6_{idx}_Top",   1.85, 0.16, 14, (tx, ty, 1.04), mat=M_WOOD_DARK, col=col_static)
    add_cyl(f"T6_{idx}_Inlay", 1.56, 0.04, 14, (tx, ty, 1.13), mat=M_TEAL, col=col_static)
    add_cyl(f"T6_{idx}_Ped",   0.38, 0.78, 8,  (tx, ty, 0.60), mat=M_WOOD_DARK, col=col_static)
    add_collider_cyl(f"COL_t6_{idx}", 1.88, 1.08, (tx, ty, 0.22))
    add_empty(f"TABLE_6p_{idx}", (tx, ty, 1.15), rot_z=0.0)
    for si in range(6):
        ang = (2.0 * math.pi * si) / 6.0 + 0.35
        add_stool(f"S6_{idx}_{si+1}", tx + math.cos(ang)*2.40, ty + math.sin(ang)*2.40, f"SEAT_table6p_{idx}_0{si+1}", ang + math.pi)

# Natural, organic café-courtyard placement (gentle angles, open central strollway, cozy clusters!)
# 2-Player nook tables tucked cozily near the West & North-West edges
build_empty_2p_table(1, 16.8, -5.2,  0.22)
build_empty_2p_table(2, 16.6,  0.6, -0.18)
build_empty_2p_table(3, 19.6,  5.6,  0.30)

# 4-Player square tables staggered naturally in the sunlit heart of the pavilion
build_empty_4p_table(1, 22.8, -4.6, -0.16)
build_empty_4p_table(2, 24.4,  2.2,  0.24)
build_empty_4p_table(3, 26.2,  8.2, -0.14)

# 2 Big Circular 6-Player tables overlooking the East ocean & South beach breeze
build_empty_6p_round_table(1, 31.2, -3.4)
build_empty_6p_round_table(2, 31.6,  5.6)

# Extra potted greenery tucked naturally between table clusters for true paradise vibes
for idx, (px, py) in enumerate([(20.2, -1.8), (27.8, -0.4), (22.4, 8.8), (28.2, 10.6)]):
    add_cyl(f"Deck_Pot_{idx}", 0.45, 0.58, 8, (px, py, 0.51), mat=M_ROOF, col=col_static, r2=0.55)
    add_ico(f"Deck_PotBush_{idx}", 0.52, 1, (px, py, 1.05), (1.05, 1.05, 0.92), mat=M_BUSH_1, col=col_static)
    add_collider_cyl(f"COL_deck_pot_{idx}", 0.56, 1.2, (px, py, 0.22))

# =============================================================================
# 5. ZONE 4: SWIMMABLE GOLDEN BEACH & UPGRADED CURVED LOW-POLY PALM TREES!
# =============================================================================
def build_umbrella(idx, ux, uy, umat):
    z = ground_height_at(ux, uy)
    add_cyl(f"Beach_UmbP_{idx}", 0.06, 2.7, 6, (ux, uy, z+1.35), (0.08,0.05,0), M_WOOD_LIGHT, col_static)
    add_cyl(f"Beach_UmbT_{idx}", 1.85, 0.58, 8, (ux+0.1, uy-0.05, z+2.65), (0.08,0.05,0), umat, col_static, r2=0.12)
    add_collider_cyl(f"COL_umb_{idx}", 0.2, 2.5, (ux, uy, z))

def build_chair(idx, lx, ly, rot_z):
    z = ground_height_at(lx, ly)
    c, sn = math.cos(rot_z), math.sin(rot_z)
    # 4 sturdy wooden legs sunk slightly into sand so chair NEVER floats on beach slope!
    for ox in [-0.36, 0.36]:
        for oy in [-0.72, 0.72]:
            gx, gy = lx + ox*c - oy*sn, ly + ox*sn + oy*c
            add_box(f"Beach_ChLeg_{idx}_{ox}_{oy}", (0.10, 0.10, 0.44), (gx, gy, z + 0.14), (0, 0, rot_z), M_WOOD_DARK, col_static)
    add_box(f"Beach_Ch_{idx}", (0.88, 1.85, 0.14), (lx, ly, z+0.36), (0,0,rot_z), M_WOOD_LIGHT, col_static)
    add_box(f"Beach_Cu_{idx}", (0.78, 1.75, 0.08), (lx, ly, z+0.46), (0,0,rot_z), M_CREAM, col_static)
    # Cozy tilted wooden backrest!
    bx, by = lx + 0.65*sn, ly - 0.65*c
    add_box(f"Beach_Back_{idx}", (0.84, 0.68, 0.10), (bx, by, z+0.68), (0.65, 0, rot_z), M_CREAM, col_static)
    add_empty(f"SEAT_beach_0{idx}", (lx, ly, z+0.50), rot_z=rot_z)
    add_collider_box(f"COL_beach_chair_{idx}", (0.92, 1.88, 0.65), (lx, ly, z), rot_z)

build_umbrella(1, 20.0, -19.0, M_CORAL)
build_chair(1, 18.6, -20.2, -0.75); build_chair(2, 21.4, -17.6, -0.75)
build_umbrella(2, 26.5, -13.5, M_TEAL)
build_chair(3, 25.2, -14.8, -0.85); build_chair(4, 27.6, -12.0, -0.85)

bfx, bfy = 15.0, -24.5
bfz = ground_height_at(bfx, bfy)
add_ico("Beach_Embers", 0.44, 1, (bfx, bfy, bfz+0.18), (1,1,0.55), mat=M_EMBER, col=col_static)
add_empty("FIRE_beach", (bfx, bfy, bfz + 0.85))
add_collider_cyl("COL_beach_fire", 0.95, 1.1, (bfx, bfy, bfz))
for i in range(3):
    add_cyl(f"Beach_Log_{i}", 0.11, 1.2, 6, (bfx, bfy, bfz + (0.12 if i % 2 == 0 else 0.20)), (math.pi*0.5, 0, i*(math.pi/3.0)), M_WOOD_DARK, col_static)
add_cyl("Beach_Drift_1", 0.28, 2.2, 7, (bfx-2.3, bfy+1.1, bfz+0.24), (math.pi*0.5, 0, 0.55), M_WOOD_LIGHT, col_static)
add_empty("SEAT_beachfire_01", (bfx-2.3, bfy+1.1, bfz+0.52), rot_z=-0.6)
add_collider_box("COL_beach_drift", (0.62, 2.25, 0.58), (bfx-2.3, bfy+1.1, bfz), 0.55)

# UPGRADED PEAK-STYLE PALM TREE:
# 1) Single continuous swept curved trunk with palm bark ring ridges (zero disconnected gaps!)
# 2) Cluster of 3 cute coconuts tucked under the crown
# 3) 8 graceful arched, tapered, V-creased 3D palm fronds in 2 natural tiers!
def build_palm(idx, px, py, lean_ang, sc=1.0):
    z0 = ground_height_at(px, py) - 0.15
    dx, dy = math.cos(lean_ang), math.sin(lean_ang)
    height = 5.4 * sc
    bend = 1.65 * sc

    # --- A. Continuous Curved & Ringed Trunk ---
    bm_tr = bmesh.new()
    trunk_segs = 7
    sides = 7
    rings = []

    def spine_pos(t):
        # Quadratic graceful beach curve
        offset = bend * (t * t)
        return Vector((px + dx * offset, py + dy * offset, z0 + height * t))

    for ri in range(trunk_segs + 1):
        t = ri / float(trunk_segs)
        pos = spine_pos(t)
        # Tangent along curve for proper ring orientation
        t_next = min(1.0, t + 0.02)
        t_prev = max(0.0, t - 0.02)
        tang = (spine_pos(t_next) - spine_pos(t_prev)).normalized()
        up_ref = Vector((1, 0, 0)) if abs(tang.x) < 0.85 else Vector((0, 1, 0))
        side_u = tang.cross(up_ref).normalized()
        side_v = tang.cross(side_u).normalized()

        # Flared root base tapering smoothly up to crown, with subtle ringed palm-bark bulge!
        base_r = (0.38 * (1.0 - t) + 0.15 * t) * sc
        if ri == 0:
            base_r *= 1.28
        elif ri % 2 == 1 and ri < trunk_segs:
            base_r *= 1.09

        ring_v = []
        for si in range(sides):
            ang = (2.0 * math.pi * si) / sides
            p = pos + (side_u * math.cos(ang) + side_v * math.sin(ang)) * base_r
            ring_v.append(bm_tr.verts.new(p))
        rings.append(ring_v)

    for ri in range(trunk_segs):
        r0, r1 = rings[ri], rings[ri + 1]
        for si in range(sides):
            sn = (si + 1) % sides
            bm_tr.faces.new((r0[si], r0[sn], r1[sn], r1[si]))
    # Cap top & bottom
    bm_tr.faces.new(rings[-1])
    bm_tr.faces.new(list(reversed(rings[0])))
    create_mesh_obj(f"Palm_{idx}_Trunk", bm_tr, col_static, M_WOOD_LIGHT)

    # Crown top position
    crown = spine_pos(1.0)

    # --- B. 3 Cute Coconuts under the Crown ---
    for ci in range(3):
        ca = ci * (2.0 * math.pi / 3.0) + lean_ang
        cpos = (crown.x + math.cos(ca) * 0.24 * sc, crown.y + math.sin(ca) * 0.24 * sc, crown.z - 0.18 * sc)
        add_ico(f"Palm_{idx}_Coconut_{ci}", 0.16 * sc, 1, cpos, (1.0, 1.0, 1.12), mat=M_WOOD_DARK, col=col_static)

    # --- C. 8 Arched, Tapered, V-Creased 3D Palm Fronds (2 layered tiers!) ---
    bm_fr = bmesh.new()
    frond_tiers = [
        # (count, length, width, rise_z, droop_z, angle_offset)
        (5, 3.05 * sc, 0.56 * sc, 0.55 * sc, 1.35 * sc, 0.0),
        (3, 2.25 * sc, 0.44 * sc, 0.95 * sc, 0.45 * sc, 0.55),
    ]
    for count, flen, fw, rise_z, droop_z, a_off in frond_tiers:
        for fi in range(count):
            fa = (2.0 * math.pi * fi) / count + a_off + lean_ang * 0.4
            fdir = Vector((math.cos(fa), math.sin(fa), 0.0))
            fside = Vector((-math.sin(fa), math.cos(fa), 0.0))

            # 5 longitudinal stations along the arching frond
            # Each station has 3 vertices (Left, Midrib-raised, Right) for crisp V-fold leaf geometry,
            # converging to a single pointed tip vertex!
            stations = [
                # (u_along, width_mult, z_offset, v_crease_height)
                (0.00, 0.18, 0.00,          0.04 * sc),
                (0.24, 0.85, rise_z * 0.85, 0.13 * sc),
                (0.52, 1.00, rise_z * 0.65 - droop_z * 0.18, 0.12 * sc),
                (0.78, 0.62, rise_z * 0.10 - droop_z * 0.62, 0.07 * sc),
            ]
            st_verts = []
            for u, wm, zo, vh in stations:
                c_pt = crown + fdir * (u * flen) + Vector((0, 0, zo))
                w_half = fw * wm
                vL = bm_fr.verts.new(c_pt - fside * w_half - Vector((0, 0, vh * 0.5)))
                vM = bm_fr.verts.new(c_pt + Vector((0, 0, vh)))
                vR = bm_fr.verts.new(c_pt + fside * w_half - Vector((0, 0, vh * 0.5)))
                st_verts.append((vL, vM, vR))

            # Pointed tip
            tip_pt = crown + fdir * flen + Vector((0, 0, -droop_z))
            vTip = bm_fr.verts.new(tip_pt)

            # Connect quads along left & right halves of the leaf (double-sided by adding underside thickness?
            # Even better: give each frond a thin solid bottom ridge or clean double-sided faces so it never vanishes from below!)
            for si in range(len(st_verts) - 1):
                l0, m0, r0 = st_verts[si]
                l1, m1, r1 = st_verts[si + 1]
                # Top faces
                bm_fr.faces.new((l0, l1, m1, m0))
                bm_fr.faces.new((m0, m1, r1, r0))
                # Underside faces (offset slightly below midrib for solid low-poly leaf look!)
            l_last, m_last, r_last = st_verts[-1]
            bm_fr.faces.new((l_last, vTip, m_last))
            bm_fr.faces.new((m_last, vTip, r_last))

    # Solidify fronds slightly (thickness 0.04m) so they look chunky & solid from EVERY camera angle (including 1st-person looking up!)
    bmesh.ops.solidify(bm_fr, geom=bm_fr.faces[:], thickness=0.045 * sc)
    create_mesh_obj(f"Palm_{idx}_Fronds", bm_fr, col_static, M_BUSH_2)
    add_collider_cyl(f"COL_palm_{idx}", 0.44 * sc, 3.2 * sc, (px, py, z0))

build_palm(1, 24.0, -25.0, -0.8, 1.12)
build_palm(2, 31.0, -18.0, -0.5, 1.02)
build_palm(3, 12.0, -29.5, -1.2, 1.08)
build_palm(4, 28.5,  -9.5, -0.3, 0.96)

# --- LIVELY BEACH & SHORELINE DETAILS ---
for pidx, (px, py) in enumerate([(24.0, -25.0), (31.0, -18.0), (12.0, -29.5), (28.5, -9.5)]):
    for ci in range(3):
        ca = rng.uniform(0, 6.28)
        cd = rng.uniform(0.9, 2.3)
        cx, cy = px + math.cos(ca)*cd, py + math.sin(ca)*cd
        cz = ground_height_at(cx, cy)
        add_ico(f"Ground_Coconut_{pidx}_{ci}", 0.17, 1, (cx, cy, cz + 0.13), (1.05, 0.95, 0.92), (0.3, 0.2, ca), M_WOOD_DARK, col_static)

def add_starfish(idx, sx, sy, smat):
    sz = ground_height_at(sx, sy)
    bm = bmesh.new()
    vc = bm.verts.new((0, 0, 0.08))
    vb = bm.verts.new((0, 0, 0.0))
    pts = []
    for k in range(10):
        a = (2.0 * math.pi * k) / 10.0
        rad = 0.28 if (k % 2 == 0) else 0.11
        pts.append(bm.verts.new((math.cos(a)*rad, math.sin(a)*rad, 0.02)))
    for k in range(10):
        kn = (k + 1) % 10
        bm.faces.new((vc, pts[k], pts[kn]))
        bm.faces.new((vb, pts[kn], pts[k]))
    create_mesh_obj(f"Starfish_{idx}", bm, col_static, smat, (sx, sy, sz + 0.02), (0, 0, rng.uniform(0, 6.28)))

def add_seashell(idx, sx, sy):
    sz = ground_height_at(sx, sy)
    add_cyl(f"Shell_{idx}", 0.16, 0.07, 6, (sx, sy, sz + 0.04), (0.18, 0.0, rng.uniform(0, 6.28)), M_CREAM, col_static, r2=0.05)

for i in range(20):
    ang = -0.78 + rng.uniform(-0.52, 0.52)
    rad = rng.uniform(27.0, 41.5)
    sx, sy = math.cos(ang)*rad, math.sin(ang)*rad
    if i % 3 == 0: add_starfish(i, sx, sy, M_CORAL if i % 6 == 0 else M_SIGN)
    else: add_seashell(i, sx, sy)

sbx, sby = 23.2, -16.8
sbz = ground_height_at(sbx, sby)
add_box("Beach_Surfboard", (0.58, 0.10, 2.25), (sbx, sby, sbz + 0.98), (0.14, -0.10, -0.6), M_TEAL, col_static)
add_box("Beach_SurfStripe", (0.18, 0.12, 2.10), (sbx, sby, sbz + 0.98), (0.14, -0.10, -0.6), M_CREAM, col_static)

scx, scy = 28.5, -24.5
scz = ground_height_at(scx, scy)
add_box("Sandcastle_Base", (1.25, 1.25, 0.45), (scx, scy, scz + 0.22), mat=M_SAND, col=col_static)
for ox in [-0.48, 0.48]:
    for oy in [-0.48, 0.48]:
        add_cyl(f"Sandcastle_T_{ox}_{oy}", 0.22, 0.72, 7, (scx+ox, scy+oy, scz + 0.36), mat=M_SAND, col=col_static)
        add_cyl(f"Sandcastle_C_{ox}_{oy}", 0.26, 0.28, 7, (scx+ox, scy+oy, scz + 0.84), mat=M_SAND, col=col_static, r2=0.04)
add_cyl("Sandcastle_FlagPole", 0.025, 0.65, 5, (scx, scy, scz + 0.72), mat=M_WOOD_DARK, col=col_static)
add_box("Sandcastle_Flag", (0.30, 0.03, 0.18), (scx + 0.15, scy, scz + 0.94), mat=M_CORAL, col=col_static)
add_collider_box("COL_sandcastle", (1.35, 1.35, 0.95), (scx, scy, scz))

for idx, (tx, ty, tm) in enumerate([(22.8, -21.8, M_CORAL), (28.0, -15.0, M_SIGN)]):
    tz = ground_height_at(tx, ty)
    add_box(f"Beach_Towel_{idx}", (1.15, 2.00, 0.09), (tx, ty, tz + 0.08), (0.04, 0.04, -0.78), tm, col_static)
    add_cyl(f"Beach_Pillow_{idx}", 0.14, 0.95, 7, (tx - 0.55, ty + 0.55, tz + 0.16), (math.pi*0.5, 0, -0.78), M_CREAM, col_static)
bbx, bby = 25.5, -21.5
add_ico("Beach_Ball", 0.34, 1, (bbx, bby, ground_height_at(bbx, bby) + 0.32), mat=M_CORAL, col=col_static)


# =============================================================================
# 6. ZONE 5: WARDROBE & CUSTOMIZATION BOUTIQUE
# =============================================================================
wx, wy = -19.0, -6.5
wz = ground_height_at(wx, wy)
add_box("Wardrobe_Deck", (7.8, 7.2, 0.20), (wx, wy, wz+0.10), mat=M_WOOD_LIGHT, col=col_walkable)
add_box("Wardrobe_Rug",  (4.2, 3.8, 0.04), (wx+0.6, wy, wz+0.22), mat=M_CORAL, col=col_static)
for px in [wx-3.3, wx+3.3]:
    for py in [wy-3.0, wy+3.0]:
        add_box(f"Wardrobe_P_{px}_{py}", (0.28,0.28,3.6), (px, py, wz+1.98), mat=M_WOOD_DARK, col=col_static)
        add_collider_cyl(f"COL_wp_{px}_{py}", 0.26, 3.4, (px, py, wz+0.2))
add_box("Wardrobe_BackWall", (0.24, 6.2, 3.5), (wx-3.3, wy, wz+1.95), mat=M_WOOD_DARK, col=col_static)
add_collider_box("COL_wardrobe_wall", (0.4, 6.4, 3.4), (wx-3.3, wy, wz+0.2))
add_box("Wardrobe_RoofL", (8.6, 4.3, 0.28), (wx, wy-1.7, wz+4.45), ( 0.42,0,0), M_ROOF, col_static)
add_box("Wardrobe_RoofR", (8.6, 4.3, 0.28), (wx, wy+1.7, wz+4.45), (-0.42,0,0), M_ROOF, col=col_static)
add_box("Wardrobe_Chimney", (0.75, 0.75, 1.8), (wx-2.2, wy+1.5, wz+5.2), mat=M_STONE_DARK, col=col_static)
add_empty("CHIMNEY_wardrobe", (wx-2.2, wy+1.5, wz+6.2))
add_box("Wardrobe_MirrorF", (0.26, 1.85, 2.55), (wx-2.4, wy, wz+1.48), mat=M_WOOD_DARK, col=col_static)
add_box("Wardrobe_MirrorG", (0.08, 1.52, 2.22), (wx-2.26, wy, wz+1.48), mat=M_MIRROR, col=col_static)
add_empty("MIRROR_wardrobe", (wx-2.18, wy, wz+1.48), rot_z=0.0)
add_collider_box("COL_wardrobe_mirror", (0.48, 1.95, 2.6), (wx-2.4, wy, wz+0.2))
add_box("Wardrobe_Trunk",   (1.2, 0.75, 0.68), (wx-2.1, wy-2.1, wz+0.54), (0,0,0.2), M_SIGN, col=col_static)
add_collider_box("COL_wardrobe_trunk", (1.25, 0.80, 0.75), (wx-2.1, wy-2.1, wz+0.2), 0.2)
add_cyl("PROP_lantern_w1", 0.22, 0.36, 6, (wx+2.8, wy-2.5, wz+3.2), mat=M_LANTERN, col=col_static)
add_empty("LANTERN_wardrobe_1", (wx+2.8, wy-2.5, wz+3.2))
add_cyl("PROP_lantern_w2", 0.22, 0.36, 6, (wx+2.8, wy+2.5, wz+3.2), mat=M_LANTERN, col=col_static)
add_empty("LANTERN_wardrobe_2", (wx+2.8, wy+2.5, wz+3.2))
add_empty("INTERACT_wardrobe", (wx-0.5, wy, wz+0.24), rot_z=-math.pi*0.5)

# =============================================================================
# 7. ZONE 6: LARGE LIVELY SKRIBBLE AMPHITHEATER (2 Spaced Boards + 10 Seats!)
# =============================================================================
def build_skribble_board(bname, bx, by, rot_z, bw=4.0, bh=2.2, lanterns=1):
    bz = ground_height_at(bx, by)
    cr, sr = math.cos(rot_z), math.sin(rot_z)
    l2w = lambda lx, ly, lz: (bx + lx*cr - ly*sr, by + lx*sr + ly*cr, bz + lz)
    post_h = bh + 1.35
    mid_z  = 1.15 + bh * 0.5
    add_box(f"{bname}_PL", (0.28, 0.28, post_h), l2w(-bw*0.5 - 0.16, 0, post_h*0.5), (0,0,rot_z), M_WOOD_DARK, col_static)
    add_box(f"{bname}_PR", (0.28, 0.28, post_h), l2w( bw*0.5 + 0.16, 0, post_h*0.5), (0,0,rot_z), M_WOOD_DARK, col_static)
    add_box(f"{bname}_Bk", (bw + 0.28, 0.18, bh + 0.28), l2w(0, -0.10, mid_z), (0,0,rot_z), M_WOOD_LIGHT, col_static)
    add_box(f"{bname}_Rf", (bw + 0.86, 0.82, 0.22), l2w(0, 0.10, post_h + 0.08), (0.14,0,rot_z), M_ROOF, col_static)
    # Cozy wooden planter boxes at the base of each board post!
    for side in (-1, 1):
        px = side * (bw * 0.5 + 0.52)
        add_box(f"{bname}_planter_{side}", (0.72, 0.58, 0.42), l2w(px, 0.18, 0.21), (0,0,rot_z), M_WOOD_LIGHT, col_static)
        add_ico(f"{bname}_shrub_{side}", 0.34, 1, l2w(px, 0.18, 0.56), (1.1, 0.9, 0.85), mat=M_BUSH_2, col=col_static)
        add_ico(f"{bname}_flw_{side}",   0.11, 0, l2w(px + 0.10, 0.26, 0.80), (1.0,1.0,1.0), mat=(M_CORAL if side < 0 else M_SIGN), col=col_static)
    if lanterns == 2:
        for lx in (-bw * 0.28, bw * 0.28):
            add_cyl(f"PROP_lantern_{bname}_{lx:.1f}", 0.18, 0.28, 6, l2w(lx, 0.40, post_h - 0.16), mat=M_LANTERN, col=col_static)
            add_empty(f"LANTERN_{bname}_{lx:.1f}", l2w(lx, 0.40, post_h - 0.16))
    else:
        add_cyl(f"PROP_lantern_{bname}", 0.18, 0.28, 6, l2w(0, 0.40, post_h - 0.16), mat=M_LANTERN, col=col_static)
        add_empty(f"LANTERN_{bname}", l2w(0, 0.40, post_h - 0.16))
    add_collider_box(f"COL_{bname}", (bw + 0.55, 0.72, post_h), (bx, by, bz), rot_z)

    # Front-facing Canvas Quad (+Y normal, UVs [(0,0),(1,0),(1,1),(0,1)] + tex.flipY=false -> 100% upright & left-to-right!)
    bm_q = bmesh.new()
    uv_layer = bm_q.loops.layers.uv.new("UVMap")
    wh, hh = bw * 0.48, bh * 0.46
    face = bm_q.faces.new((
        bm_q.verts.new(( wh, 0.08, -hh)),
        bm_q.verts.new((-wh, 0.08, -hh)),
        bm_q.verts.new((-wh, 0.08,  hh)),
        bm_q.verts.new(( wh, 0.08,  hh)),
    ))
    for loop, uv in zip(face.loops, [(0,0), (1,0), (1,1), (0,1)]):
        loop[uv_layer].uv = uv
    create_mesh_obj(bname, bm_q, col_boards, M_CANVAS, l2w(0, 0, mid_z), (0, 0, rot_z))

# Spacious 14.5m Open Amphitheater Plaza!
sk_cx, sk_cy, sk_rot = -15.8, 19.8, -math.pi * 0.78
cr_s, sr_s = math.cos(sk_rot), math.sin(sk_rot)
sk_l2w = lambda lx, ly: (sk_cx + lx * cr_s - ly * sr_s, sk_cy + lx * sr_s + ly * cr_s)

# Center the wide circular stone plaza right in front of the stage so all 5 benches & walkways sit cleanly on stone!
pad_cx, pad_cy = sk_l2w(-1.2, 6.4)
add_cyl("Art_Stone_Pad", 14.0, 0.08, 24, (pad_cx, pad_cy, 0.02), mat=M_STONE, col=col_walkable)

# 2 Boards along the SAME stage line (zero overlap, 100% unobstructed view from every single seat!):
# 1) BIG Middle Drawing Board (7.2m x 3.6m)
build_skribble_board("BOARD_skribble_main", sk_cx, sk_cy, sk_rot, bw=7.2, bh=3.6, lanterns=2)
# 2) Right Leaderboard Board (3.4m x 3.2m) placed cleanly to the right along the stage line (local -X is viewer's right!)
lb_x, lb_y = sk_l2w(-6.4, 0.8)
build_skribble_board("BOARD_skribble_leader", lb_x, lb_y, sk_rot - 0.16, bw=3.4, bh=3.2, lanterns=1)

# 5 Spacious Two-Seater Benches (= 10 Seats!) in 2 clean curved cinema rows directly facing the Big Middle Board!
# Local +Y is straight out in front of the Big Middle Board; local -X is viewer's right, +X is viewer's left.
bench_specs = [
    # Front curved row (2 benches = 4 seats, 7.2m clear viewing distance)
    ( 2.4,  7.0),
    (-2.4,  7.0),
    # Back curved row (3 benches = 6 seats, 10.6m clear viewing distance, wide gentle arc)
    ( 4.6, 10.0),
    ( 0.0, 10.8),
    (-4.6, 10.0),
]
seat_num = 0
for b_idx, (blx, bly) in enumerate(bench_specs):
    bx, by = sk_l2w(blx, bly)
    bz = ground_height_at(bx, by)
    to_board = math.atan2(sk_cy - by, sk_cx - bx)
    bench_rot = to_board + math.pi * 0.5
    add_box(f"Skribble_Bench_{b_idx}", (2.55, 0.58, 0.14), (bx, by, bz + 0.50), (0, 0, bench_rot), M_WOOD_LIGHT, col_static)
    for loff in (-0.94, 0.94):
        lx = bx + math.cos(bench_rot) * loff
        ly = by + math.sin(bench_rot) * loff
        add_box(f"Skribble_BenchLeg_{b_idx}_{loff:.1f}", (0.16, 0.48, 0.48), (lx, ly, bz + 0.24), (0, 0, bench_rot), M_WOOD_DARK, col_static)
    add_collider_box(f"COL_skribble_bench_{b_idx}", (2.60, 0.62, 0.60), (bx, by, bz), bench_rot)
    for soff in (-0.58, 0.58):
        sx = bx + math.cos(bench_rot) * soff
        sy = by + math.sin(bench_rot) * soff
        add_empty(f"SEAT_skribble_{seat_num:02d}", (sx, sy, bz + 0.56), rot_z=bench_rot)
        seat_num += 1

# 4 Warm Lantern Posts cleanly on the OUTER perimeter (never blocking any seat or walkway!)
for l_idx, (plx, ply) in enumerate([(7.4, 4.0), (8.2, 11.8), (-9.6, 4.2), (-8.6, 12.2)]):
    lx, ly = sk_l2w(plx, ply)
    lz = ground_height_at(lx, ly)
    add_cyl(f"Sk_Post_{l_idx}", 0.11, 3.3, 6, (lx, ly, lz + 1.65), mat=M_WOOD_DARK, col=col_static)
    add_cyl(f"Sk_Lamp_{l_idx}", 0.22, 0.30, 6, (lx, ly, lz + 3.35), mat=M_LANTERN, col=col_static)
    add_empty(f"LANTERN_sk_post_{l_idx}", (lx, ly, lz + 3.35))
    add_collider_box(f"COL_sk_post_{l_idx}", (0.32, 0.32, 3.3), (lx, ly, lz), 0.0)

for idx, (plx, ply, pmat) in enumerate([(4.6, 1.4, M_CORAL), (5.2, 1.8, M_TEAL), (-4.2, 1.4, M_SIGN), (-3.8, 1.9, M_CORAL)]):
    px, py = sk_l2w(plx, ply)
    pz = ground_height_at(px, py)
    add_cyl(f"Paint_Bucket_{idx}", 0.19, 0.36, 7, (px, py, pz + 0.18), mat=M_CREAM, col=col_static)
    add_cyl(f"Paint_Top_{idx}",    0.16, 0.05, 7, (px, py, pz + 0.37), mat=pmat, col=col_static)

# --- NEW AREA: 3D COLORABLE FIGURE STUDIO (North-West: x=-14.5, y=+25.5) ---
sc_x, sc_y = -14.5, 25.5
sc_z = ground_height_at(sc_x, sc_y)
# Circular Artist Stage Pad & Turntable Pedestal
add_cyl("GROUND_sculpture_stage", 5.2, 0.16, 14, (sc_x, sc_y, sc_z + 0.08), mat=M_STONE, col=col_walkable)
add_cyl("Sculpture_Turntable", 2.0, 0.42, 12, (sc_x, sc_y, sc_z + 0.36), mat=M_WOOD_LIGHT, col=col_static)
add_cyl("Sculpture_Trim",      2.12, 0.10, 12, (sc_x, sc_y, sc_z + 0.58), mat=M_WOOD_DARK, col=col_static)

# Giant Blank White Matte 3D Figure (Cute Chunky Mascot Bear/Scout ready for future live coloring!)
# Placed in col_boards (NOT merged with static batch!) so Three.js can color individual parts in the future!
M_BLANK_CLAY = make_mat("Mat_Blank_Clay", "#fcfaf5", 0.78)
add_ico("SCULPTURE_body",  1.05, 2, (sc_x, sc_y, sc_z + 1.62), (1.0, 0.92, 1.15), mat=M_BLANK_CLAY, col=col_boards)
add_ico("SCULPTURE_head",  0.82, 2, (sc_x, sc_y, sc_z + 3.05), (1.08, 1.0, 0.96), mat=M_BLANK_CLAY, col=col_boards)
add_ico("SCULPTURE_earL",  0.28, 1, (sc_x - 0.62, sc_y, sc_z + 3.72), mat=M_BLANK_CLAY, col=col_boards)
add_ico("SCULPTURE_earR",  0.28, 1, (sc_x + 0.62, sc_y, sc_z + 3.72), mat=M_BLANK_CLAY, col=col_boards)
add_ico("SCULPTURE_armL",  0.34, 1, (sc_x - 1.18, sc_y - 0.15, sc_z + 1.92), (0.85, 0.85, 1.55), (0, 0.35, 0), M_BLANK_CLAY, col=col_boards)
add_ico("SCULPTURE_armR",  0.34, 1, (sc_x + 1.18, sc_y - 0.15, sc_z + 1.92), (0.85, 0.85, 1.55), (0, -0.35, 0), M_BLANK_CLAY, col=col_boards)
add_ico("SCULPTURE_footL", 0.38, 1, (sc_x - 0.52, sc_y - 0.18, sc_z + 0.78), (0.95, 1.25, 0.72), mat=M_BLANK_CLAY, col=col_boards)
add_ico("SCULPTURE_footR", 0.38, 1, (sc_x + 0.52, sc_y - 0.18, sc_z + 0.78), (0.95, 1.25, 0.72), mat=M_BLANK_CLAY, col=col_boards)
add_collider_cyl("COL_sculpture_stage", 2.15, 4.0, (sc_x, sc_y, sc_z))
add_empty("INTERACT_sculpture", (sc_x, sc_y - 3.2, sc_z + 0.25), rot_z=0.0)

# Artist Paint Buckets, Wooden Step Stool & Warm Studio Lanterns around the 3D Figure!
for idx, (ox, oy, pmat) in enumerate([(-2.9, -1.6, M_CORAL), (-2.5, -2.2, M_TEAL), (2.8, -1.8, M_SIGN), (3.1, -1.1, M_BUSH_2)]):
    add_cyl(f"Sculp_Buck_{idx}", 0.20, 0.38, 7, (sc_x + ox, sc_y + oy, sc_z + 0.35), mat=M_CREAM, col=col_static)
    add_cyl(f"Sculp_Paint_{idx}", 0.17, 0.05, 7, (sc_x + ox, sc_y + oy, sc_z + 0.55), mat=pmat, col=col_static)
for idx, (ox, oy) in enumerate([(-3.8, 2.5), (3.8, 2.5)]):
    add_cyl(f"Sculp_LampP_{idx}", 0.10, 3.2, 6, (sc_x + ox, sc_y + oy, sc_z + 1.65), mat=M_WOOD_DARK, col=col_static)
    add_cyl(f"PROP_lantern_sculp_{idx}", 0.22, 0.36, 6, (sc_x + ox, sc_y + oy, sc_z + 3.35), mat=M_LANTERN, col=col_static)
    add_empty(f"LANTERN_sculp_{idx}", (sc_x + ox, sc_y + oy, sc_z + 3.35))
    add_collider_cyl(f"COL_sculp_lamp_{idx}", 0.20, 3.2, (sc_x + ox, sc_y + oy, sc_z))



# =============================================================================
# 8. ZONE 7: LARGE REAL SUNKEN CRYSTAL POND, ARCHED BRIDGE & WISHING WELL
# =============================================================================
add_empty("POND_water_center", (POND_CX, POND_CY, -0.22))
for i in range(26):
    ang = (2.0 * math.pi * i) / 26.0
    # Keep BOTH Pond Footbridge entrances (South ~ -1.85 rad, North ~ +1.29 rad) wide open!
    if abs(math.atan2(math.sin(ang - 1.29), math.cos(ang - 1.29))) < 0.42: continue
    if abs(math.atan2(math.sin(ang + 1.85), math.cos(ang + 1.85))) < 0.42: continue
    rx = POND_CX + math.cos(ang) * (POND_R + 0.3)
    ry = POND_CY + math.sin(ang) * (POND_R + 0.3)
    rz = ground_height_at(rx, ry)
    pr_s = rng.uniform(0.65, 1.15)
    add_ico(f"Pond_Rock_{i}", pr_s, 1, (rx, ry, rz + 0.25), (1.25, 0.9, 0.58), (0,0,ang), M_CLIFF, col_static)
    add_collider_cyl(f"COL_pond_rock_{i}", pr_s * 0.95, 0.9, (rx, ry, rz))

for i, (lx, ly, sc) in enumerate([(-4.0, 2.2, 0.78), (3.8, -2.5, 0.85), (-2.8, -4.5, 0.72), (2.2, 4.8, 0.76), (5.2, 1.2, 0.68), (-5.5, -1.0, 0.70)]):
    add_cyl(f"Pond_Lily_{i}", sc, 0.05, 7, (POND_CX+lx, POND_CY+ly, -0.19), mat=M_BUSH_2, col=col_static)
    if i % 2 == 0:
        add_ico(f"Pond_Lotus_{i}", 0.22, 1, (POND_CX+lx, POND_CY+ly, -0.06), (1,1,0.6), mat=M_CORAL, col=col_static)

for i in range(14):
    ang = (2.0 * math.pi * i) / 14.0 + 0.2
    if abs(math.atan2(math.sin(ang - 1.29), math.cos(ang - 1.29))) < 0.45: continue
    if abs(math.atan2(math.sin(ang + 1.85), math.cos(ang + 1.85))) < 0.45: continue
    rx = POND_CX + math.cos(ang) * (POND_R - 0.6)
    ry = POND_CY + math.sin(ang) * (POND_R - 0.6)
    rz = ground_height_at(rx, ry)
    for stem in range(2):
        ox, oy = rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3)
        h = rng.uniform(1.1, 1.6)
        add_cyl(f"Reed_S_{i}_{stem}", 0.035, h, 5, (rx+ox, ry+oy, rz + h*0.5), (rng.uniform(-0.1,0.1), rng.uniform(-0.1,0.1), 0), M_BUSH_1, col=col_static)
        add_cyl(f"Reed_H_{i}_{stem}", 0.065, 0.28, 6, (rx+ox, ry+oy, rz + h - 0.1), mat=M_WOOD_DARK, col=col_static)


bridge_ang = -0.28
b_steps = 11
b_len = 22.0
for si in range(b_steps):
    u = (si / float(b_steps - 1)) * 2.0 - 1.0
    along = u * (b_len * 0.5)
    arch_z = 0.08 + 1.15 * (1.0 - u * u)
    slope = -2.30 * u / (b_len * 0.5)
    px = POND_CX - along * math.sin(bridge_ang)
    py = POND_CY + along * math.cos(bridge_ang)
    add_box(f"GROUND_pond_bridge_{si}", (2.8, (b_len / b_steps) + 0.18, 0.22), (px, py, arch_z),
            (math.atan(slope), 0, bridge_ang), M_WOOD_LIGHT, col_walkable)
    if si in (1, 3, 5, 7, 9):
        for side in [-1.25, 1.25]:
            rx = px + side * math.cos(bridge_ang)
            ry = py + side * math.sin(bridge_ang)
            add_cyl(f"Bridge_Post_{si}_{side}", 0.09, 1.1, 6, (rx, ry, arch_z + 0.58), mat=M_WOOD_DARK, col=col_static)
            add_collider_cyl(f"COL_bridge_post_{si}_{side}", 0.22, 1.2, (rx, ry, arch_z))

wwx, wwy = 22.5, 22.0
wwz = ground_height_at(wwx, wwy)
add_cyl("Well_Base", 1.15, 1.05, 8, (wwx, wwy, wwz+0.52), mat=M_STONE_DARK, col=col_static)
add_cyl("Well_PostL", 0.10, 2.2, 6, (wwx-0.95, wwy, wwz+1.55), mat=M_WOOD_DARK, col=col_static)
add_cyl("Well_PostR", 0.10, 2.2, 6, (wwx+0.95, wwy, wwz+1.55), mat=M_WOOD_DARK, col=col_static)
add_cyl("Well_Roof", 1.65, 0.95, 6, (wwx, wwy, wwz+3.05), mat=M_ROOF, col=col_static, r2=0.12)
add_cyl("PROP_lantern_well", 0.16, 0.26, 6, (wwx, wwy, wwz+2.45), mat=M_LANTERN, col=col_static)
add_empty("LANTERN_well", (wwx, wwy, wwz+2.45))
add_collider_cyl("COL_well", 1.25, 2.2, (wwx, wwy, wwz))

pbx, pby = -2.0, 29.0
pbz = ground_height_at(pbx, pby)
add_box("Picnic_Blanket", (3.8, 3.4, 0.05), (pbx, pby, pbz+0.04), (0,0,0.2), M_CORAL, col_static)
add_box("Picnic_Basket",  (0.72, 0.48, 0.42), (pbx+0.3, pby+0.2, pbz+0.26), (0,0,0.4), M_SIGN, col_static)
add_empty("SEAT_picnic_01", (pbx-0.9, pby-0.5, pbz+0.12), rot_z=0.5)
add_empty("SEAT_picnic_02", (pbx+0.9, pby-0.7, pbz+0.12), rot_z=-0.5)

# =============================================================================
# 9. ZONE 8: BLENDED LOOKOUT HILL WITH WOODEN STAIRS & RAILINGS
# =============================================================================
lz_t = 2.02
add_cyl("GROUND_lookout_deck", 5.2, 0.30, 8, (LOOKOUT_CX, LOOKOUT_CY, lz_t), mat=M_WOOD_LIGHT, col=col_walkable)

stair_dir = -0.35
s_cos, s_sin = math.cos(stair_dir), math.sin(stair_dir)
num_steps = 9
for si in range(num_steps):
    t = si / float(num_steps - 1)
    dist = 10.2 - t * 5.2
    sx = LOOKOUT_CX + s_cos * dist
    sy = LOOKOUT_CY + s_sin * dist
    sz = 0.12 + t * (lz_t - 0.02)
    add_box(f"GROUND_lookout_step_{si}", (0.85, 2.6, 0.24), (sx, sy, sz), (0, 0, stair_dir), M_WOOD_LIGHT, col=col_walkable)
for side in [-1.35, 1.35]:
    sx = LOOKOUT_CX + s_cos * 7.6 - s_sin * side
    sy = LOOKOUT_CY + s_sin * 7.6 + s_cos * side
    add_box(f"Lookout_Stringer_{side}", (5.8, 0.16, 0.28), (sx, sy, 1.15), (0, -0.36, stair_dir), M_WOOD_DARK, col=col_static)

rail_pts = []
for i in range(8):
    ang = (2.0 * math.pi * i) / 8.0
    rx = LOOKOUT_CX + math.cos(ang) * 4.7
    ry = LOOKOUT_CY + math.sin(ang) * 4.7
    rail_pts.append((ang, rx, ry))
    if abs(math.atan2(math.sin(ang - stair_dir), math.cos(ang - stair_dir))) < 0.35:
        continue
    add_cyl(f"Lookout_Post_{i}", 0.11, 1.25, 6, (rx, ry, lz_t + 0.72), mat=M_WOOD_DARK, col=col_static)

for i in range(8):
    a0, x0, y0 = rail_pts[i]
    a1, x1, y1 = rail_pts[(i + 1) % 8]
    mid_ang = math.atan2((y0+y1)*0.5 - LOOKOUT_CY, (x0+x1)*0.5 - LOOKOUT_CX)
    if abs(math.atan2(math.sin(mid_ang - stair_dir), math.cos(mid_ang - stair_dir))) < 0.55:
        continue
    seg_len = math.hypot(x1 - x0, y1 - y0)
    seg_ang = math.atan2(y1 - y0, x1 - x0)
    add_box(f"Lookout_Rail_{i}", (seg_len, 0.12, 0.12), ((x0+x1)*0.5, (y0+y1)*0.5, lz_t + 1.25), (0, 0, seg_ang), M_WOOD_DARK, col=col_static)
    add_box(f"Lookout_RailLow_{i}", (seg_len, 0.10, 0.10), ((x0+x1)*0.5, (y0+y1)*0.5, lz_t + 0.68), (0, 0, seg_ang), M_WOOD_DARK, col=col_static)
    add_collider_box(f"COL_lookout_rail_{i}", (seg_len, 0.32, 1.4), ((x0+x1)*0.5, (y0+y1)*0.5, lz_t), seg_ang)

add_cyl("Lookout_BeaconPost", 0.18, 4.4, 7, (LOOKOUT_CX - 1.8, LOOKOUT_CY + 1.8, lz_t + 2.3), mat=M_WOOD_DARK, col=col_static)
add_cyl("PROP_lantern_lookout", 0.34, 0.55, 8, (LOOKOUT_CX - 1.8, LOOKOUT_CY + 1.8, lz_t + 4.7), mat=M_LANTERN, col=col_static)
add_empty("LANTERN_lookout", (LOOKOUT_CX - 1.8, LOOKOUT_CY + 1.8, lz_t + 4.7))
add_collider_cyl("COL_lookout_beacon", 0.26, 4.4, (LOOKOUT_CX - 1.8, LOOKOUT_CY + 1.8, lz_t))
add_cyl("Lookout_TeleStand", 0.08, 1.3, 6, (LOOKOUT_CX - 3.0, LOOKOUT_CY - 0.6, lz_t + 0.8), mat=M_WOOD_DARK, col=col_static)
add_collider_cyl("COL_lookout_tele", 0.28, 1.5, (LOOKOUT_CX - 3.0, LOOKOUT_CY - 0.6, lz_t))
add_cyl("Lookout_TeleTube",  0.10, 0.95, 7, (LOOKOUT_CX - 3.1, LOOKOUT_CY - 0.6, lz_t + 1.52), (0, 1.3, 0.2), M_SIGN, col=col_static)
add_box("Lookout_Bench", (2.2, 0.50, 0.14), (LOOKOUT_CX + 1.0, LOOKOUT_CY + 2.0, lz_t + 0.62), (0, 0, 0.55), M_WOOD_LIGHT, col=col_static)
for loff in [-0.78, 0.78]:
    add_box(f"Lookout_BenchLeg_{loff}", (0.16, 0.44, 0.60), (LOOKOUT_CX + 1.0 + math.cos(0.55)*loff, LOOKOUT_CY + 2.0 + math.sin(0.55)*loff, lz_t + 0.28), (0, 0, 0.55), M_WOOD_DARK, col=col_static)
add_empty("SEAT_lookout_01", (LOOKOUT_CX + 1.0, LOOKOUT_CY + 2.0, lz_t + 0.70), rot_z=-1.0)
add_collider_box("COL_lookout_bench", (2.25, 0.56, 0.72), (LOOKOUT_CX + 1.0, LOOKOUT_CY + 2.0, lz_t), 0.55)

for i in range(8):
    ang = math.pi * 0.35 + i * (math.pi * 1.45 / 7.0)
    rx = LOOKOUT_CX + math.cos(ang) * 5.6
    ry = LOOKOUT_CY + math.sin(ang) * 5.6
    lr_s = rng.uniform(0.9, 1.35)
    add_ico(f"Lookout_RetainRock_{i}", lr_s, 1, (rx, ry, ground_height_at(rx, ry) + 0.4), (1.3, 1.0, 0.8), (0,0,ang), M_CLIFF, col_static)
    add_collider_cyl(f"COL_lookout_rock_{i}", lr_s * 0.95, 1.2, (rx, ry, ground_height_at(rx, ry)))

# =============================================================================
# 10. 4 HARBOR DOCKS + MOORED BOATS
# =============================================================================
for dname, dx, dy, rot_z in [
    ("DOCK_north_future", 0.0,  1.0,  0.0),
    ("DOCK_east_future",  1.0,  0.0, -math.pi*0.5),
    ("DOCK_south_future", 0.0, -1.0,  math.pi),
    ("DOCK_west_future", -1.0,  0.0,  math.pi*0.5),
]:
    sr = 42.5 if dname == "DOCK_east_future" else 36.8
    dl = 11.0
    cx, cy = dx*(sr + dl*0.5), dy*(sr + dl*0.5)
    add_box(f"GROUND_{dname}_deck", (4.4, dl, 0.24), (cx, cy, 0.04), (0,0,rot_z), M_WOOD_LIGHT, col_walkable)
    for side in [-1.95, 1.95]:
        for along in [1.0, 4.5, 8.0, 10.4]:
            add_cyl(f"{dname}_P_{side}_{along}", 0.20, 3.8, 6, (dx*(sr+along)-dy*side, dy*(sr+along)+dx*side, -1.1), mat=M_WOOD_DARK, col=col_static)
    for side in [-2.0, 2.0]:
        add_cyl(f"{dname}_AP_{side}", 0.16, 3.4, 6, (dx*(sr+1.2)-dy*side, dy*(sr+1.2)+dx*side, 1.75), mat=M_WOOD_DARK, col=col_static)
        add_collider_cyl(f"COL_{dname}_ap_{side}", 0.24, 3.4, (dx*(sr+1.2)-dy*side, dy*(sr+1.2)+dx*side, 0.0))
    add_box(f"{dname}_ArchTop", (4.6, 0.26, 0.34), (dx*(sr+1.2), dy*(sr+1.2), 3.45), (0,0,rot_z), M_SIGN, col=col_static)
    add_cyl(f"PROP_lantern_{dname}", 0.24, 0.36, 6, (dx*(sr+1.2), dy*(sr+1.2), 3.0), mat=M_LANTERN, col=col_static)
    add_empty(f"LANTERN_{dname}", (dx*(sr+1.2), dy*(sr+1.2), 3.0))
    add_box(f"{dname}_Crate", (0.78,0.78,0.78), (dx*(sr+3.2)-dy*1.45, dy*(sr+3.2)+dx*1.45, 0.55), (0,0,rot_z+0.2), M_WOOD_DARK, col=col_static)
    add_collider_box(f"COL_{dname}_crate", (0.82, 0.82, 0.85), (dx*(sr+3.2)-dy*1.45, dy*(sr+3.2)+dx*1.45, 0.0), rot_z+0.2)
    add_box(f"{dname}_BoatH", (1.45, 3.1, 0.55), (dx*(sr+7.5)-dy*3.6, dy*(sr+7.5)+dx*3.6, -0.58), (0,0,rot_z+0.15), M_TEAL, col=col_static)
    add_box(f"{dname}_BoatS", (1.25, 0.35, 0.10), (dx*(sr+7.5)-dy*3.6, dy*(sr+7.5)+dx*3.6, -0.32), (0,0,rot_z+0.15), M_WOOD_LIGHT, col=col_static)
    ex, ey = dx*(sr+dl-0.7), dy*(sr+dl-0.7)
    add_box(f"{dname}_Bar", (4.0, 0.20, 0.36), (ex, ey, 0.98), (0,0,rot_z), M_SIGN, col=col_static)
    add_collider_box(f"COL_{dname}_end", (4.4, 0.65, 1.7), (ex, ey, 0.0), rot_z)
    add_empty(dname, (dx*(sr+dl-2.2), dy*(sr+dl-2.2), 0.22), rot_z=rot_z)

# =============================================================================
# 11. BUSHES, TREES & FLOWERS
# =============================================================================
def build_bush(idx, bx, by, sc=1.0, berries=False):
    bz = ground_height_at(bx, by)
    bm = M_BUSH_1 if (idx % 2 == 0) else M_BUSH_2
    add_ico(f"Bush_{idx}a", 0.75*sc, 1, (bx, by, bz+0.44*sc), (1.15,1.0,0.84), (0,0,rng.uniform(0,6.28)), bm, col_static)
    add_ico(f"Bush_{idx}b", 0.52*sc, 1, (bx+0.46*sc, by+0.22*sc, bz+0.34*sc), (1.0,1.05,0.80), (0,0,rng.uniform(0,6.28)), bm, col_static)
    if berries:
        for bi in range(3):
            ba = bi * 2.1 + 0.3
            add_ico(f"Berry_{idx}_{bi}", 0.11*sc, 0, (bx+math.cos(ba)*0.55*sc, by+math.sin(ba)*0.55*sc, bz+0.62*sc), mat=M_CORAL, col=col_static)

def is_clear(x, y):
    r = math.hypot(x, y)
    if r < 10.6 or r > 37.5: return False
    if abs(x) < 3.6 or abs(y) < 3.6: return False
    if 12.0 < x < 37.5 and -9.5 < y < 14.0: return False
    if -24.0 < x < -14.0 and -11.5 < y < -1.5: return False
    if math.hypot(x + 14.5, y - 14.5) < 8.6: return False
    if math.hypot(x + 14.5, y - 25.5) < 6.8: return False
    if math.hypot(x - POND_CX, y - POND_CY) < POND_R + 2.4: return False
    if math.hypot(x - 7.5, y - 11.4) < 3.6 or math.hypot(x - 13.5, y - 32.6) < 3.6: return False
    if math.hypot(x - LOOKOUT_CX, y - LOOKOUT_CY) < 10.5: return False
    if math.hypot(x - 21.0, y + 19.5) < 12.0: return False
    if math.hypot(x + 11.5, y + 18.5) < 10.2: return False
    return True

b_count = 0
for bx, by, sc, ber in [
    (12.8,-8.8,1.15,True), (36.4,-8.2,1.2,True), (36.4,12.5,1.1,False),
    (24.5,-9.5,1.1,True),  (28.5,13.2,1.15,True),
    (-14.5,-2.5,1.0,True), (-23.2,-2.5,1.15,False), (-23.2,-10.5,1.1,True),
    (-20.5,12.5,1.1,True), (-19.5,18.5,1.2,False), (-6.5,20.5,1.0,True),
    (-1.2,23.5,1.15,True), (22.5,16.5,1.05,False), (19.5,29.5,1.1,True),
    (-22.0,12.0,1.1,True), (-33.0,3.5,1.1,False), (-20.0,3.0,1.0,True),
    (10.5,-13.0,1.1,True), (8.2,-19.0,1.05,False), (28.5,-5.5,1.1,True),
    (-4.5,10.8,0.95,False), (4.5,10.8,0.95,True), (4.5,-10.8,0.95,False), (-4.5,-10.8,0.95,True),
]:
    b_count += 1; build_bush(b_count, bx, by, sc, ber)

att = 0
while b_count < 76 and att < 700:
    att += 1
    ang = rng.uniform(0, 2.0*math.pi); dist = rng.uniform(11.2, 36.0)
    bx, by = math.cos(ang)*dist, math.sin(ang)*dist
    if is_clear(bx, by):
        b_count += 1; build_bush(b_count, bx, by, rng.uniform(0.75, 1.3), (b_count % 3 == 0))

def build_pine(idx, x, y, sc=1.0):
    z = ground_height_at(x, y)
    add_cyl(f"Pine_{idx}_Tr", 0.30*sc, 2.2*sc, 6, (x,y,z+1.1*sc), mat=M_WOOD_DARK, col=col_static, r2=0.18*sc)
    add_cyl(f"Pine_{idx}_1",  1.90*sc, 2.4*sc, 7, (x,y,z+2.6*sc), mat=M_PINE, col=col_static, r2=0.16*sc)
    add_cyl(f"Pine_{idx}_2",  1.45*sc, 2.1*sc, 7, (x,y,z+4.0*sc), mat=M_PINE, col=col_static, r2=0.12*sc)
    add_cyl(f"Pine_{idx}_3",  0.98*sc, 1.7*sc, 7, (x,y,z+5.2*sc), mat=M_PINE, col=col_static, r2=0.05*sc)
    add_collider_cyl(f"COL_pine_{idx}", 0.48*sc, 2.6*sc, (x, y, z))

def build_oak(idx, x, y, sc=1.0, aut=False):
    z = ground_height_at(x, y)
    lm = M_AUTUMN if aut else M_OAK
    add_cyl(f"Oak_{idx}_Tr", 0.36*sc, 2.6*sc, 6, (x,y,z+1.3*sc), mat=M_WOOD_DARK, col=col_static, r2=0.22*sc)
    for ci, (ox,oy,oz,rad) in enumerate([(0,0,3.6,1.6),(0.95,0.45,3.0,1.15),(-0.9,-0.4,3.1,1.2)]):
        add_ico(f"Oak_{idx}_C{ci}", rad*sc, 1, (x+ox*sc, y+oy*sc, z+oz*sc), mat=lm, col=col_static)
    add_collider_cyl(f"COL_oak_{idx}", 0.50*sc, 2.6*sc, (x, y, z))

for idx, (k, tx, ty, sc, aut) in enumerate([
    ("pine", 28.0, 15.0, 1.25, False), ("oak",  25.5, 22.0, 1.15, True),  ("pine", 21.0, 31.0, 1.10, False),
    ("oak",  11.5, 35.5, 1.05, False), ("pine", -6.0, 29.5, 1.20, False), ("oak", -10.5, 33.0, 1.10, True),
    ("pine",-21.0, 26.0, 1.25, False), ("pine",-27.0, 20.0, 1.15, False), ("oak", -33.5, 14.5, 1.05, False),
    ("pine",-34.5, -5.5, 1.15, False), ("oak", -29.5,-13.5, 1.20, True),  ("pine",-24.5,-22.0, 1.25, False),
    ("pine",-17.5,-28.5, 1.10, False), ("oak", -10.0,-31.5, 1.15, False), ("oak",   6.5,-28.5, 1.10, True),
    ("pine", 36.5, 16.5, 1.25, False), ("oak",  38.5, 12.5, 1.10, False), ("pine", 37.5, -9.5, 1.10, False),
    ("oak",  -5.5, 21.5, 1.00, False), ("pine",  9.5,-15.5, 1.10, False), ("oak",  28.0, 25.5, 1.00, False),
]):
    if k == "pine": build_pine(idx+1, tx, ty, sc)
    else: build_oak(idx+1, tx, ty, sc, aut)

for i in range(42):
    ang = rng.uniform(0, 2.0*math.pi); dist = rng.uniform(11.0, 35.5)
    fx, fy = math.cos(ang)*dist, math.sin(ang)*dist
    if not is_clear(fx, fy): continue
    add_cyl(f"Fl_{i}", 0.16, 0.10, 5, (fx, fy, ground_height_at(fx,fy)+0.09), mat=(M_CORAL if i%2==0 else M_SIGN), col=col_static)

# =============================================================================
# 11.5 COASTAL BOUNDARY MAKEOVER (Headland Boulders, Sea Rocks, Cliff Fences & Overlooks!)
# =============================================================================
# 1) Chunky Coastal Rim Boulders, Sea Stacks & Tide-Pool Rocks around the shoreline
for i in range(44):
    ang = (2.0 * math.pi * i) / 44.0 + rng.uniform(-0.03, 0.03)
    # Keep 4 Harbor Docks & the open Swimmable Beach Cove clear!
    dock_near = min(abs(math.atan2(math.sin(ang - da), math.cos(ang - da))) for da in [0.0, math.pi*0.5, math.pi, math.pi*1.5])
    beach_near = abs(math.atan2(math.sin(ang + 0.78), math.cos(ang + 0.78)))
    if dock_near < 0.16 or beach_near < 0.56:
        continue
    mr = island_radius_at(ang)
    # Rim cliff boulder perched right on the coastline edge
    rx, ry = (mr - 1.1) * math.cos(ang), (mr - 1.1) * math.sin(ang)
    rz = ground_height_at(rx, ry)
    sc = rng.uniform(1.05, 1.95)
    add_ico(f"Coast_Boulder_{i}", sc, 1, (rx, ry, rz + sc * 0.25), (1.35, 1.0, 0.78), (rng.uniform(-0.1,0.1), rng.uniform(-0.1,0.1), ang), M_CLIFF, col_static)
    add_collider_cyl(f"COL_coast_boulder_{i}", sc * 0.95, sc * 1.1, (rx, ry, rz))

    # Every 2nd spot: a matching sea rock jutting out of the turquoise surf just offshore!
    if i % 2 == 0:
        sr_dist = mr + rng.uniform(2.8, 6.2)
        sx, sy = sr_dist * math.cos(ang), sr_dist * math.sin(ang)
        ssc = rng.uniform(1.2, 2.4)
        add_ico(f"Sea_Rock_{i}", ssc, 1, (sx, sy, -0.85 + ssc * 0.35), (1.3, 1.0, 0.95), (0, 0, rng.uniform(0, 6.28)), M_STONE_DARK if i % 4 == 0 else M_CLIFF, col_static)

    # Every 3rd spot: a cozy coastal shrub hugging the cliff boulder!
    if i % 3 == 0:
        bx, by = (mr - 2.8) * math.cos(ang), (mr - 2.8) * math.sin(ang)
        bz = ground_height_at(bx, by)
        bmat = M_BUSH_1 if i % 6 == 0 else M_BUSH_2
        add_ico(f"Coast_Bush_{i}", rng.uniform(0.65, 1.05), 1, (bx, by, bz + 0.42), (1.2, 1.0, 0.8), (0, 0, ang), bmat, col_static)

# 2) Rustic Wooden Cliffside Guardrail Fences along scenic stretches (North-West, South-West, North-East)
fence_arcs = [
    (2.05, 2.75, 5),   # North-West scenic cliff walk
    (-2.85, -2.05, 6), # South-West woodland cliff rim
    (0.45, 1.15, 5),   # North-East cliff overlook past pond
]
for f_idx, (a_start, a_end, count) in enumerate(fence_arcs):
    pts = []
    for k in range(count + 1):
        a = a_start + (a_end - a_start) * (k / float(count))
        r = island_radius_at(a) - 2.4
        px, py = r * math.cos(a), r * math.sin(a)
        pz = ground_height_at(px, py)
        pts.append((px, py, pz))
        add_cyl(f"Coast_FenceP_{f_idx}_{k}", 0.11, 1.25, 6, (px, py, pz + 0.58), mat=M_WOOD_DARK, col=col_static)
    for k in range(count):
        x0, y0, z0 = pts[k]
        x1, y1, z1 = pts[k + 1]
        slen = math.hypot(x1 - x0, y1 - y0)
        sang = math.atan2(y1 - y0, x1 - x0)
        mz = (z0 + z1) * 0.5
        add_box(f"Coast_FenceTop_{f_idx}_{k}", (slen, 0.11, 0.11), ((x0+x1)*0.5, (y0+y1)*0.5, mz + 1.05), (0, 0, sang), M_WOOD_LIGHT, col=col_static)
        add_box(f"Coast_FenceMid_{f_idx}_{k}", (slen, 0.09, 0.09), ((x0+x1)*0.5, (y0+y1)*0.5, mz + 0.58), (0, 0, sang), M_WOOD_LIGHT, col=col_static)
        add_collider_box(f"COL_coast_fence_{f_idx}_{k}", (slen, 0.30, 1.25), ((x0+x1)*0.5, (y0+y1)*0.5, mz), sang)

# 3) 2 Scenic Cliffside Overlook Benches facing the Ocean & Distant Islands!
for idx, (ang, label) in enumerate([(2.40, "nw"), (-2.45, "sw")]):
    r = island_radius_at(ang) - 4.6
    bx, by = r * math.cos(ang), r * math.sin(ang)
    bz = ground_height_at(bx, by)
    b_rot = ang + math.pi * 0.5
    add_box(f"Cliff_Bench_{idx}", (2.1, 0.54, 0.14), (bx, by, bz + 0.52), (0, 0, b_rot), M_WOOD_LIGHT, col_static)
    for loff in [-0.78, 0.78]:
        add_box(f"Cliff_BenchLeg_{idx}_{loff}", (0.15, 0.44, 0.46), (bx + math.cos(b_rot)*loff, by + math.sin(b_rot)*loff, bz + 0.25), (0, 0, b_rot), M_WOOD_DARK, col_static)
    add_collider_box(f"COL_cliff_bench_{idx}", (2.15, 0.58, 0.65), (bx, by, bz), b_rot)
    add_empty(f"SEAT_overlook_{idx+1:02d}", (bx, by, bz + 0.60), rot_z=ang)

# =============================================================================
# 12. BATCH STATIC MESHES BY MATERIAL FOR LOCKED 60 FPS!
# =============================================================================
bpy.ops.object.select_all(action='DESELECT')
walk_objs = [o for o in col_walkable.objects if o.type == 'MESH']
if len(walk_objs) > 1:
    bpy.context.view_layer.objects.active = walk_objs[0]
    for o in walk_objs: o.select_set(True)
    bpy.ops.object.join()
    walk_objs[0].name = "GROUND_walkable"

by_mat = {}
for o in list(col_static.objects):
    if o.type != 'MESH' or not o.data.materials: continue
    by_mat.setdefault(o.data.materials[0].name, []).append(o)

for mname, objs in by_mat.items():
    if not objs: continue
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = objs[0]
    for o in objs: o.select_set(True)
    if len(objs) > 1: bpy.ops.object.join()
    objs[0].name = f"BATCH_{mname}"

for o in col_colliders.objects:
    o.hide_render = True
    o.hide_viewport = True

sun_data = bpy.data.lights.new(name="Cozy_Sun", type='SUN')
sun_data.energy = 3.2; sun_data.color = (1.0, 0.92, 0.78)
sun_obj = bpy.data.objects.new("Cozy_Sun", sun_data)
sun_obj.rotation_euler = (math.radians(48), math.radians(18), math.radians(-35))
root_col.objects.link(sun_obj)

cam_data = bpy.data.cameras.new("Preview_Camera")
cam_obj = bpy.data.objects.new("Preview_Camera", cam_data)
cam_obj.location = (52.0, -52.0, 38.0)
cam_obj.rotation_euler = (Vector((0, 0, 1.5)) - cam_obj.location).to_track_quat('-Z', 'Y').to_euler()
root_col.objects.link(cam_obj)
scene.camera = cam_obj

if scene.world is None: scene.world = bpy.data.worlds.new("CozyWorld")
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes.get("Background")
if bg: bg.inputs[0].default_value = hex_to_rgba("#f5c79b"); bg.inputs[1].default_value = 0.85

os.makedirs(r"D:\ALL_USER_DATA\Imagica\assets_src", exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=r"D:\ALL_USER_DATA\Imagica\assets_src\middle_island.blend")

os.makedirs(r"D:\ALL_USER_DATA\Imagica\render\assets\models", exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.data.objects:
    if obj.type in ('MESH', 'EMPTY'):
        obj.hide_viewport = False
        obj.select_set(True)

bpy.ops.export_scene.gltf(
    filepath=r"D:\ALL_USER_DATA\Imagica\render\assets\models\middle_island.glb",
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_extras=False,
    export_yup=True,
)

for o in col_colliders.objects:
    o.hide_viewport = True
    o.hide_render = True
