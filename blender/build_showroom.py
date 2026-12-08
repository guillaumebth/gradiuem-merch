# Construit le showroom Gradium dans Blender, précalcule la lumière et exporte public/v2/showroom.glb.
#
# Lancer (Blender en arrière-plan, n'ouvre aucune fenêtre) :
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P blender/build_showroom.py -- [--fast] [--no-bake] [--preview]
#
# Coordonnées : on écrit tout en repère « three.js » (y vers le haut, la caméra regarde vers -z)
# et la fonction v() convertit vers Blender (z vers le haut). Mêmes mesures que lib/showroom.ts.

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
FAST = "--fast" in ARGS  # bake rapide pour itérer
NO_BAKE = "--no-bake" in ARGS
PREVIEW = "--preview" in ARGS  # rendu Cycles depuis la caméra du site
FLAT = "--flat" in ARGS  # pas de lumière précalculée : surfaces blanches unies (choix actuel du site)
LAYOUT = "rack" if "--rack" in ARGS else "wall"  # « wall » : mur de vitrine (version actuelle)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "public", "v2")
OUT_DIR = os.path.join(ROOT, "blender", "out")
os.makedirs(OUT_DIR, exist_ok=True)
FONT = os.path.expanduser("~/Library/Fonts/GeistMono-Regular.otf")  # Geist Mono : licence libre (OFL)

# --- Mesures (identiques à lib/showroom.ts / l'ancienne scène) -------------------------------
WALL_Z = -3.2
ROOM_X = 6.2
ROOM_FRONT = 7.0
CEIL = 4.6
POSTS = [-5.4, -4.05, -2.7, -1.35, 0.0, 1.35, 2.7, 4.05, 5.4]
RAILS = [0.12, 1.55, 3.0]
RACK = dict(x0=-1.75, x1=0.35, y=2.05, z=-1.7)
TABLE = dict(x=1.95, z=-1.15, w=1.5, d=0.7, top=0.92, shelf=0.22)
TUBE_R = 0.0241  # tube d'échafaudage Ø 48,3 mm


def v(x, y, z):
    """three.js -> Blender"""
    return Vector((x, -z, y))


# --- Scène propre -------------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices:
    d.use = True
scene.cycles.device = "GPU"
scene.view_settings.view_transform = "AgX"

COL_BAKE = bpy.data.collections.new("bake")  # grandes surfaces dont la lumière est précalculée
COL_PROPS = bpy.data.collections.new("props")  # mobilier métal, verre, adhésif, néons
COL_PREVIEW = bpy.data.collections.new("preview_only")  # vêtements + caméra, jamais exportés
for c in (COL_BAKE, COL_PROPS, COL_PREVIEW):
    scene.collection.children.link(c)


# --- Matériaux ----------------------------------------------------------------------------------
def principled(name, color, metallic=0.0, roughness=0.5, emission=None, strength=0.0, alpha=1.0, transmission=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    if emission:
        b.inputs["Emission Color"].default_value = (*emission, 1)
        b.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    if transmission:
        b.inputs["Transmission Weight"].default_value = transmission
    return m


def lin(hex_):
    h = hex_.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


M = {
    "galva": principled("galva", lin("#c3c8cd"), 1.0, 0.33),
    "coupler": principled("coupler", lin("#8e949a"), 1.0, 0.45),
    "bolt": principled("bolt", lin("#6f757b"), 1.0, 0.38),
    "alu": principled("alu", lin("#d6d9dc"), 1.0, 0.22),
    "rubber": principled("rubber", lin("#161616"), 0.0, 0.75),
    "tape": principled("tape", lin("#0037ff"), 0.0, 0.55),
    "tape_white": principled("tape_white", lin("#f4f4f2"), 0.0, 0.6),
    "neon": principled("neon", (1, 1, 1), 0.0, 0.3, emission=(0.94, 0.97, 1.0), strength=12.0),
    "glass": principled("glass", lin("#dfeee9"), 0.0, 0.03, transmission=1.0),
    "frosted": principled("frosted", lin("#f3f4f5"), 0.0, 0.55, transmission=0.6),
    "ink": principled("ink", lin("#111111"), 0.0, 0.6),
    "batten": principled("batten", lin("#e9eaeb"), 0.0, 0.45),
    "cable": principled("cable", lin("#202020"), 0.0, 0.6),
}
# Surfaces précalculées (couleur de base seulement, la lumière vient du bake)
M_FLOOR = principled("bake_floor", lin("#b5b8bc"), 0.0, 0.7)
M_WALL = principled("bake_wall", lin("#ececeb"), 0.0, 0.9)
M_CEIL = principled("bake_ceiling", lin("#f2f2f2"), 0.0, 0.9)


# --- Géométrie ----------------------------------------------------------------------------------
def link(obj, col):
    col.objects.link(obj)
    return obj


def mesh_obj(name, bm, mat, col=COL_PROPS, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    me.materials.append(mat)
    return link(bpy.data.objects.new(name, me), col)


def cyl(name, a, b, r, mat, seg=20, cap=True):
    """Cylindre entre deux points three.js"""
    A, B = v(*a), v(*b)
    d = B - A
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, segments=seg, radius1=r, radius2=r, depth=d.length)
    o = mesh_obj(name, bm, mat, smooth=True)
    o.location = (A + B) / 2
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return o


def box(name, c, size, mat, col=COL_PROPS, bevel=0.0):
    """Boîte centrée en c (three.js), taille (x, y, z) three.js"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    sx, sy, sz = size
    bmesh.ops.scale(bm, vec=(sx, sz, sy), verts=bm.verts)
    o = mesh_obj(name, bm, mat, col)
    o.location = v(*c)
    if bevel:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    return o


def plane(name, corners_uv, mat, col):
    """Quad à partir de 4 coins three.js (ordre : bas-gauche, bas-droite, haut-droite, haut-gauche)"""
    bm = bmesh.new()
    vs = [bm.verts.new(v(*p)) for p in corners_uv]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for loop, co in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop[uv].uv = co
    return mesh_obj(name, bm, mat, col)


def rotate_children(empty_name, children, pivot, yaw):
    """Fait pivoter un groupe d'objets autour d'un axe vertical (three.js yaw, radians)"""
    e = bpy.data.objects.new(empty_name, None)
    link(e, COL_PROPS)
    e.location = v(*pivot)
    bpy.context.view_layer.update()  # sinon la matrice du pivot vaut encore l'identité
    for c in children:
        c.parent = e
        c.matrix_parent_inverse = e.matrix_world.inverted()
    e.rotation_euler = (0, 0, yaw)
    return e


# Collier d'échafaudage orthogonal : deux colliers (un par tube), deux boulons en T avec écrous
def coupler(p, axis_a, axis_b, offset):
    """p = croisement ; axis_a / axis_b = axes des deux tubes ('x','y','z') ; offset = vecteur entre les deux tubes"""
    parts = []
    ax = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}
    pa = Vector(p)
    pb = pa + Vector(offset)
    for centre, axis in ((pa, axis_a), (pb, axis_b)):
        d = Vector(ax[axis]) * 0.03
        parts.append(cyl("cp_sleeve", tuple(centre - d), tuple(centre + d), TUBE_R + 0.0075, M["coupler"], 18))
        # boulon qui ressort sur le côté du collier
        side = Vector(offset).cross(Vector(ax[axis])).normalized() * (TUBE_R + 0.02)
        parts.append(cyl("cp_bolt", tuple(centre + side * 0.6), tuple(centre + side * 1.6), 0.006, M["bolt"], 8))
        parts.append(cyl("cp_nut", tuple(centre + side * 1.15), tuple(centre + side * 1.45), 0.011, M["bolt"], 6))
    # plaque centrale entre les deux colliers
    mid = (pa + pb) / 2
    parts.append(cyl("cp_rivet", tuple(mid - Vector(offset) * 0.35), tuple(mid + Vector(offset) * 0.35), 0.018, M["coupler"], 14))
    return parts


def base_plate(x, z, jack=0.06):
    """Platine + vérin fileté sous un montant"""
    box("plate", (x, 0.004, z), (0.15, 0.008, 0.15), M["galva"])
    cyl("jack", (x, 0.008, z), (x, 0.008 + jack, z), 0.016, M["bolt"], 12)
    cyl("jack_nut", (x, jack * 0.6, z), (x, jack * 0.6 + 0.018, z), 0.032, M["coupler"], 6)


def end_cap(a, b):
    """Bouchon en plastique noir au bout d'un tube (de a vers l'extérieur b)"""
    cyl("cap", a, b, TUBE_R + 0.0015, M["rubber"], 20)


def tape(x, y, z, axis="y", r=TUBE_R + 0.0012, h=0.05):
    if axis == "y":
        cyl("tape", (x, y - h / 2, z), (x, y + h / 2, z), r, M["tape"], 20)
    else:
        cyl("tape", (x - h / 2, y, z), (x + h / 2, y, z), r, M["tape"], 20)


# --- La pièce -----------------------------------------------------------------------------------
floor = plane("bake_floor", [(-ROOM_X, 0, ROOM_FRONT), (ROOM_X, 0, ROOM_FRONT), (ROOM_X, 0, WALL_Z), (-ROOM_X, 0, WALL_Z)], M_FLOOR, COL_BAKE)
plane("bake_wall_left", [(-ROOM_X, 0, ROOM_FRONT), (-ROOM_X, 0, WALL_Z), (-ROOM_X, CEIL, WALL_Z), (-ROOM_X, CEIL, ROOM_FRONT)], M_WALL, COL_BAKE)
plane("bake_wall_right", [(ROOM_X, 0, WALL_Z), (ROOM_X, 0, ROOM_FRONT), (ROOM_X, CEIL, ROOM_FRONT), (ROOM_X, CEIL, WALL_Z)], M_WALL, COL_BAKE)
plane("bake_ceiling", [(-ROOM_X, CEIL, WALL_Z), (ROOM_X, CEIL, WALL_Z), (ROOM_X, CEIL, ROOM_FRONT), (-ROOM_X, CEIL, ROOM_FRONT)], M_CEIL, COL_BAKE)
plane("bake_wall_top", [(-ROOM_X, 3.5, WALL_Z - 0.04), (ROOM_X, 3.5, WALL_Z - 0.04), (ROOM_X, CEIL, WALL_Z - 0.04), (-ROOM_X, CEIL, WALL_Z - 0.04)], M_WALL, COL_BAKE)
# Petits retours de mur de chaque côté du caisson lumineux
plane("bake_wall_return_l", [(-ROOM_X, 0, WALL_Z - 0.04), (-5.6, 0, WALL_Z - 0.04), (-5.6, 3.5, WALL_Z - 0.04), (-ROOM_X, 3.5, WALL_Z - 0.04)], M_WALL, COL_BAKE)
plane("bake_wall_return_r", [(5.6, 0, WALL_Z - 0.04), (ROOM_X, 0, WALL_Z - 0.04), (ROOM_X, 3.5, WALL_Z - 0.04), (5.6, 3.5, WALL_Z - 0.04)], M_WALL, COL_BAKE)


# Caisson lumineux en polycarbonate alvéolaire : texture d'émission générée (cannelures + ossature visible derrière)
def lightbox_texture(w=2048, h=640):
    xs = np.linspace(-5.6, 5.6, w)
    ys = np.linspace(0, 3.5, h)
    X, Y = np.meshgrid(xs, ys)
    val = np.full_like(X, 1.0)
    # cannelures tous les 4 cm
    phase = (X / 0.04) % 1.0
    val -= 0.06 * np.exp(-((phase - 0.5) ** 2) / 0.004)
    # ossature derrière la plaque : montants tous les 1,35 m (décalés) + une lisse à mi-hauteur, flous
    for px in [p + 0.675 for p in POSTS[:-1]]:
        val -= 0.16 * np.exp(-((X - px) ** 2) / (2 * 0.05**2))
    val -= 0.12 * np.exp(-((Y - 1.75) ** 2) / (2 * 0.05**2))
    # rétroéclairage un peu plus fort au centre, plus doux vers le sol et les côtés
    val *= 0.82 + 0.18 * np.exp(-((Y - 2.0) ** 2) / (2 * 1.4**2)) * np.exp(-(X**2) / (2 * 6.0**2))
    img = bpy.data.images.new("lightbox_emit", w, h, float_buffer=True)
    rgba = np.stack([val * 0.97, val * 0.99, val, np.ones_like(val)], -1).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


M_LIGHTBOX = principled("bake_lightbox", lin("#f3f5f7"), 0.0, 0.85)
_n = M_LIGHTBOX.node_tree.nodes
_tex = _n.new("ShaderNodeTexImage")
_tex.image = lightbox_texture()
M_LIGHTBOX.node_tree.links.new(_tex.outputs["Color"], _n["Principled BSDF"].inputs["Emission Color"])
_n["Principled BSDF"].inputs["Emission Strength"].default_value = 1.5
plane("bake_lightbox", [(-5.6, 0, WALL_Z - 0.02), (5.6, 0, WALL_Z - 0.02), (5.6, 3.5, WALL_Z - 0.02), (-5.6, 3.5, WALL_Z - 0.02)], M_LIGHTBOX, COL_BAKE)

# Cadre alu du caisson (profilé en U)
for y in (0.015, 3.485):
    box("lb_frame", (0, y, WALL_Z + 0.0), (11.24, 0.03, 0.05), M["alu"])
for x in (-5.605, 5.605):
    box("lb_frame", (x, 1.75, WALL_Z + 0.0), (0.03, 3.5, 0.05), M["alu"])
# Plinthe alu le long des murs
for x in (-ROOM_X + 0.006, ROOM_X - 0.006):
    box("skirting", (x, 0.04, (ROOM_FRONT + WALL_Z) / 2), (0.012, 0.08, ROOM_FRONT - WALL_Z), M["alu"])

# --- Grille d'échafaudage devant le caisson -----------------------------------------------------
PZ = WALL_Z + 0.07  # plan des montants
RZ = PZ + 0.058  # plan des lisses (devant les montants)
for x in POSTS:
    cyl("post", (x, 0.07, PZ), (x, 3.52, PZ), TUBE_R, M["galva"])
    end_cap((x, 3.52, PZ), (x, 3.535, PZ))
    base_plate(x, PZ)
for y in RAILS:
    cyl("rail", (-5.75, y, RZ), (5.75, y, RZ), TUBE_R, M["galva"])
    end_cap((-5.75, y, RZ), (-5.765, y, RZ))
    end_cap((5.75, y, RZ), (5.765, y, RZ))
for x in POSTS:
    for y in RAILS:
        coupler((x, y, PZ), "y", "x", (0, 0, RZ - PZ))
# Deux contreventements en diagonale (comme sur un vrai échafaudage)
DZ = RZ + 0.058
for x0, x1 in ((-5.4, -4.05), (4.05, 5.4)):
    cyl("brace", (x0, 0.25, DZ), (x1, 2.9, DZ), TUBE_R, M["galva"])
# Bandes bleues sur quelques montants
for x in (-4.05, 0.0, 4.05):
    tape(x, 1.0, PZ)
    tape(x, 1.07, PZ)

# --- Plafond : lisses en tube + réglettes néon suspendues ---------------------------------------
NEON_ROWS = [-2.3, 0.7, 3.7]
for z in NEON_ROWS:
    cyl("ceil_rail", (-6.1, 4.42, z), (6.1, 4.42, z), TUBE_R, M["galva"])
    for x in (-5.4, 0.0, 5.4):
        cyl("ceil_hang", (x, 4.42, z), (x, CEIL, z), 0.012, M["galva"], 10)
    for x in (-3.3, -1.1, 1.1, 3.3):
        # réglette : boîtier blanc + tube lumineux + embouts, suspendue par deux câbles
        box("batten", (x, 4.12, z), (1.56, 0.035, 0.07), M["batten"], bevel=0.004)
        cyl("neon_tube", (x - 0.74, 4.08, z), (x + 0.74, 4.08, z), 0.013, M["neon"], 16)
        for s in (-1, 1):
            cyl("neon_cap", (x + s * 0.74, 4.08, z), (x + s * 0.765, 4.08, z), 0.016, M["batten"], 12)
            cyl("wire", (x + s * 0.6, 4.14, z), (x + s * 0.6, 4.42, z), 0.0018, M["cable"], 6)
        # lumière réelle pour le bake (le tube seul serait trop bruité)
        L = bpy.data.lights.new("neon_area", "AREA")
        L.shape = "RECTANGLE"
        L.size, L.size_y = 1.5, 0.06
        L.energy = 260
        lo = link(bpy.data.objects.new("neon_area", L), COL_PREVIEW)
        lo.location = v(x, 4.06, z)
        lo.rotation_euler = (0, 0, 0)  # une lampe de zone éclaire vers -Z Blender = vers le bas

def tape_zone(xa, xb, za, zb, t=0.048):
    for z in (za, zb):
        box("floor_tape", ((xa + xb) / 2, 0.0008, z), (xb - xa + t, 0.0012, t), M["tape_white"])
    for x in (xa, xb):
        box("floor_tape", (x, 0.0008, (za + zb) / 2), (t, 0.0012, zb - za - t), M["tape_white"])


if LAYOUT == "rack":  # ancienne version : portant au milieu de la pièce + table
    # --- Portant -------------------------------------------------------------------------------------
    x0, x1, ry, rz = RACK["x0"], RACK["x1"], RACK["y"], RACK["z"]
    for x in (x0, x1):
        cyl("rack_post", (x, 0.115, rz), (x, ry + 0.12, rz), TUBE_R, M["galva"])
        end_cap((x, ry + 0.12, rz), (x, ry + 0.135, rz))
        cyl("rack_foot", (x, 0.115 - 0.058, rz - 0.42), (x, 0.115 - 0.058, rz + 0.42), TUBE_R, M["galva"])
        for s in (-1, 1):
            end_cap((x, 0.057, rz + s * 0.42), (x, 0.057, rz + s * 0.435))
            # roulette : chape + roue
            zc = rz + s * 0.36
            box("castor_fork", (x, 0.052 - 0.012, zc), (0.05, 0.012, 0.05), M["bolt"])
            cyl("castor_wheel", (x - 0.012, 0.026, zc), (x + 0.012, 0.026, zc), 0.026, M["rubber"], 20)
        coupler((x, 0.057, rz), "z", "y", (0, 0.058, 0))
        coupler((x, ry, rz), "y", "x", (0, 0, 0.058))
        tape(x, 1.1, rz)
        tape(x, 1.17, rz)
    RBZ = rz + 0.058
    cyl("rack_bar", (x0 - 0.16, ry, RBZ), (x1 + 0.16, ry, RBZ), TUBE_R, M["galva"])
    end_cap((x0 - 0.16, ry, RBZ), (x0 - 0.175, ry, RBZ))
    end_cap((x1 + 0.16, ry, RBZ), (x1 + 0.175, ry, RBZ))

    # Néon vertical sur pied, à droite du portant, avec son câble au sol
    nx, nz = x1 + 0.3, rz - 0.18
    box("neon_base", (nx, 0.008, nz), (0.22, 0.016, 0.22), M["galva"], bevel=0.003)
    cyl("neon_stem", (nx, 0.016, nz), (nx, 0.08, nz), 0.012, M["bolt"], 10)
    cyl("neon_v_cap", (nx, 0.08, nz), (nx, 0.11, nz), 0.02, M["rubber"], 16)
    cyl("neon_v", (nx, 0.11, nz), (nx, 2.28, nz), 0.016, M["neon"], 16)
    cyl("neon_v_cap", (nx, 2.28, nz), (nx, 2.31, nz), 0.02, M["rubber"], 16)
    cyl("neon_cable", (nx + 0.11, 0.006, nz), (nx + 0.11, 0.006, WALL_Z + 0.2), 0.005, M["cable"], 8)
    L = bpy.data.lights.new("neon_v_area", "AREA")
    L.shape = "RECTANGLE"
    L.size, L.size_y = 0.05, 2.1
    L.energy = 90
    lo = link(bpy.data.objects.new("neon_v_area", L), COL_PREVIEW)
    lo.location = v(nx, 1.2, nz + 0.03)
    lo.rotation_euler = (math.radians(90), 0, 0)  # éclaire vers l'avant (+z three)

    # --- Table ---------------------------------------------------------------------------------------
    tx, tz, tw, td, top, shelf = TABLE["x"], TABLE["z"], TABLE["w"], TABLE["d"], TABLE["top"], TABLE["shelf"]
    hx, hz = tw / 2, td / 2
    for cx in (tx - hx, tx + hx):
        for cz in (tz - hz, tz + hz):
            cyl("leg", (cx, 0.07, cz), (cx, top - 0.012, cz), TUBE_R, M["galva"])
            base_plate(cx, cz)
    for h in (top - 0.04, shelf - 0.03):
        # lisses longues devant/derrière, courtes sur les côtés (décalées d'un diamètre)
        for cz in (tz - hz, tz + hz):
            oz = 0.058 if cz > tz else -0.058
            cyl("t_rail", (tx - hx - 0.08, h, cz + oz), (tx + hx + 0.08, h, cz + oz), TUBE_R, M["galva"])
            end_cap((tx - hx - 0.08, h, cz + oz), (tx - hx - 0.095, h, cz + oz))
            end_cap((tx + hx + 0.08, h, cz + oz), (tx + hx + 0.095, h, cz + oz))
            for cx in (tx - hx, tx + hx):
                coupler((cx, h, cz), "y", "x", (0, 0, oz))
    tape(tx - hx, 0.55, tz + hz)
    tape(tx + hx, 0.55, tz + hz)
    glass = box("glass_top", (tx, top, tz), (tw + 0.22, 0.015, td + 0.2), M["glass"], bevel=0.003)
    # petits plots transparents entre tubes et verre
    for cx in (tx - hx, tx + hx):
        for cz in (tz - hz, tz + hz):
            cyl("glass_pad", (cx, top - 0.012, cz), (cx, top - 0.0075, cz), 0.02, M["rubber"], 12)
    box("shelf", (tx, shelf, tz), (tw + 0.1, 0.012, td + 0.08), M["frosted"], bevel=0.002)

    # --- Panneau d'acrylique dépoli suspendu, typo mono noire (réf. 3) ------------------------------
    PX, PZP, PW, PH, PB = 3.3, -2.45, 0.9, 1.25, 1.05
    panel_parts = [box("panel", (PX, PB + PH / 2, PZP), (PW, PH, 0.01), M["frosted"], bevel=0.002)]
    for s in (-1, 1):
        panel_parts.append(cyl("panel_wire", (PX + s * (PW / 2 - 0.05), PB + PH, PZP), (PX + s * (PW / 2 - 0.05), 4.42, PZP), 0.0015, M["cable"], 6))
        panel_parts.append(cyl("panel_clip", (PX + s * (PW / 2 - 0.05), PB + PH - 0.02, PZP - 0.012), (PX + s * (PW / 2 - 0.05), PB + PH - 0.02, PZP + 0.012), 0.012, M["alu"], 12))


    def text_mesh(body, size, x, y, z, align="LEFT"):
        cu = bpy.data.curves.new("txt", "FONT")
        cu.body = body
        cu.size = size
        cu.align_x = align
        cu.space_line = 1.25
        if os.path.exists(FONT):
            cu.font = bpy.data.fonts.load(FONT)
        t = bpy.data.objects.new("txt", cu)
        link(t, COL_PROPS)
        t.location = v(x, y, z)
        t.rotation_euler = (math.radians(90), 0, 0)  # face vers +z three
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(t.evaluated_get(dg))
        me.materials.clear()
        me.materials.append(M["ink"])
        o = link(bpy.data.objects.new("text", me), COL_PROPS)
        o.matrix_world = t.matrix_world.copy()
        bpy.data.objects.remove(t)
        return o


    tl = PX - PW / 2 + 0.06
    panel_parts += [
        text_mesh("GRADIUM\nSHOWROOM 001", 0.05, tl, PB + PH - 0.13, PZP + 0.007),
        text_mesh("FW/26  —  MERCH\nREAL-TIME VOICE AI\nTEXT → VOICE  <50 MS\nNO DATA RETAINED", 0.026, tl, PB + 0.33, PZP + 0.007),
        text_mesh("PARIS\n2026", 0.026, PX + PW / 2 - 0.06, PB + PH - 0.1, PZP + 0.007, "RIGHT"),
    ]
    rotate_children("panel_pivot", panel_parts, (PX, 0, PZP), -0.3)

    tape_zone(-2.2, 0.8, -2.4, -1.0)
    tape_zone(TABLE["x"] - 0.95, TABLE["x"] + 1.0, -1.8, -0.5)
    box("floor_tape", (0, 0.0008, 0.6), (11.0, 0.0012, 0.048), M["tape_white"])
    # marquages en croix aux coins des zones
    for x, z in ((-2.45, -0.75), (TABLE["x"] + 1.25, -0.25)):
        box("floor_tape", (x, 0.0008, z), (0.16, 0.0012, 0.048), M["tape_white"])
        box("floor_tape", (x, 0.0008, z), (0.048, 0.0012, 0.16), M["tape_white"])

# --- Adhésif blanc au sol (zones) ---------------------------------------------------------------
# --- Mur de vitrine en métal brossé (réf. vitrine du deck) ---------------------------------------
# Quatre emplacements : barre murale + cintre, patère à casquette, tablette en acrylique,
# tubes LED verticaux entre les emplacements, caissons lumineux à images floues sur les côtés.
WALL = dict(z=-2.55, x0=-0.8, x1=0.8, top=3.2, bar_y=2.02, bar_out=0.16)
BAYS = [0.0]  # un seul panneau pour l'instant : le tee


def brushed_texture(w=1024, h=512, seed=3):
    """Métal brossé : stries horizontales fines, légèrement irrégulières"""
    rng = np.random.default_rng(seed)
    rows = rng.normal(0, 1, (h, 1))
    streak = rng.normal(0, 1, (h, w))
    k = 61  # flou horizontal = stries
    c = np.cumsum(np.pad(streak, ((0, 0), (k, k)), mode="wrap"), axis=1)
    streak = (c[:, 2 * k :] - c[:, : -2 * k])[:, :w] / (2 * k)
    val = 0.78 + 0.035 * rows + 0.05 * streak
    img = bpy.data.images.new("brushed", w, h)
    rgba = np.stack([val * 0.985, val * 0.99, val, np.ones_like(val)], -1).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


def blur_texture(name, seed, w=512, h=704):
    """Image floue en niveaux de gris pour les caissons lumineux (formes douces, comme une photo défocalisée)"""
    rng = np.random.default_rng(seed)
    Y, X = np.mgrid[0:h, 0:w] / max(w, h)
    val = np.full((h, w), 0.93)
    for _ in range(5):
        cx, cy = rng.uniform(0, w / max(w, h)), rng.uniform(0, h / max(w, h))
        ang = rng.uniform(0, math.pi)
        u = (X - cx) * math.cos(ang) + (Y - cy) * math.sin(ang)
        vv = -(X - cx) * math.sin(ang) + (Y - cy) * math.cos(ang)
        val -= rng.uniform(0.18, 0.4) * np.exp(-(u**2) / (2 * rng.uniform(0.04, 0.12) ** 2) - (vv**2) / (2 * rng.uniform(0.01, 0.04) ** 2))
    val = np.clip(val, 0.35, 1)
    img = bpy.data.images.new(name, w, h)
    rgba = np.stack([val, val * 1.0, val * 1.01, np.ones_like(val)], -1).astype(np.float32)
    img.pixels.foreach_set(np.clip(rgba, 0, 1).ravel())
    img.pack()
    return img


def textured(name, img, metallic=0.0, roughness=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree.nodes.new("ShaderNodeTexImage")
    t.image = img
    b = m.node_tree.nodes["Principled BSDF"]
    m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    return m


if LAYOUT == "wall":
    wz, wx0, wx1, wtop = WALL["z"], WALL["x0"], WALL["x1"], WALL["top"]
    wcx, ww = (wx0 + wx1) / 2, wx1 - wx0
    M_BRUSHED = textured("wall_metal", brushed_texture(), 0.55, 0.38)
    # le panneau, posé sur une plinthe en retrait (ombre au sol)
    box("wall_panel", (wcx, 0.04 + (wtop - 0.04) / 2, wz - 0.03), (ww, wtop - 0.04, 0.06), M_BRUSHED)
    box("wall_plinth", (wcx, 0.02, wz - 0.05), (ww - 0.04, 0.04, 0.03), M["rubber"])
    # joints verticaux entre les tôles (tous les ~1,55 m) et chants alu
    for x in ():
        box("wall_joint", (x, 0.04 + (wtop - 0.04) / 2, wz + 0.0005), (0.004, wtop - 0.04, 0.002), M["bolt"])
    box("wall_cap", (wcx, wtop + 0.006, wz - 0.03), (ww + 0.02, 0.012, 0.075), M["alu"])
    for x in (wx0 - 0.006, wx1 + 0.006):
        box("wall_edge", (x, wtop / 2, wz - 0.03), (0.012, wtop, 0.075), M["alu"])

    for bx in BAYS:
        # barre murale ronde sur deux équerres
        bz = wz + WALL["bar_out"]
        by = WALL["bar_y"]
        # barre plus généreuse : le tee est présenté en grand (×1,35 côté site)
        cyl("bar", (bx - 0.42, by, bz), (bx + 0.42, by, bz), 0.02, M["alu"], 24)
        for s_ in (-1, 1):
            cyl("bar_end", (bx + s_ * 0.42, by, bz), (bx + s_ * 0.428, by, bz), 0.021, M["alu"], 24)
            box("bar_bracket", (bx + s_ * 0.34, by, wz + WALL["bar_out"] / 2), (0.016, 0.04, WALL["bar_out"]), M["alu"])
            box("bar_plate", (bx + s_ * 0.34, by, wz + 0.003), (0.055, 0.11, 0.008), M["alu"], bevel=0.002)

    # tubes LED verticaux dans un profilé alu, entre les emplacements
    for x in (-0.64, 0.64):
        box("led_channel", (x, 1.65, wz + 0.012), (0.03, 2.2, 0.024), M["alu"])
        cyl("led_tube", (x, 0.56, wz + 0.026), (x, 2.74, wz + 0.026), 0.009, M["neon"], 12)

    # caissons lumineux à images floues, fixés sur l'échafaudage de chaque côté du mur
    for i, (lx, ly, lw, lh) in enumerate(((-3.85, 1.7, 0.9, 1.3), (3.85, 1.55, 0.9, 1.3), (-4.45, 3.0, 0.55, 0.42))):
        lz = WALL_Z + 0.24
        img = blur_texture(f"blur_{i}", seed=11 + i * 7, w=512, h=int(512 * lh / lw))
        plane(f"lightpanel_{i}", [(lx - lw / 2, ly - lh / 2, lz + 0.031), (lx + lw / 2, ly - lh / 2, lz + 0.031), (lx + lw / 2, ly + lh / 2, lz + 0.031), (lx - lw / 2, ly + lh / 2, lz + 0.031)], textured(f"lightpanel_{i}", img, 0.0, 0.9), COL_PROPS)
        t_ = 0.035
        for yy in (ly - lh / 2 - t_ / 2, ly + lh / 2 + t_ / 2):
            box("lb_box", (lx, yy, lz), (lw + 2 * t_, t_, 0.07), M["alu"])
        for xx in (lx - lw / 2 - t_ / 2, lx + lw / 2 + t_ / 2):
            box("lb_box", (xx, ly, lz), (t_, lh, 0.07), M["alu"])
        box("lb_back", (lx, ly, lz - 0.03), (lw, lh, 0.01), M["alu"])

    # adhésif au sol devant le mur
    tape_zone(wx0, wx1, wz + 0.25, -1.55)
    box("floor_tape", (0, 0.0008, 0.6), (11.0, 0.0012, 0.048), M["tape_white"])


# --- Monde : gris doux (la pièce est fermée, il ne sert qu'aux reflets) -------------------------
world = bpy.data.worlds.new("world")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.75, 0.77, 0.8, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.35
scene.world = world

# Lumière d'appoint côté caméra (la pièce est ouverte vers nous)
L = bpy.data.lights.new("fill", "AREA")
L.shape = "RECTANGLE"
L.size, L.size_y = 8, 3
L.energy = 220
lo = link(bpy.data.objects.new("fill", L), COL_PREVIEW)
lo.location = v(0, 2.6, 6.8)
lo.rotation_euler = (math.radians(80), 0, 0)

if LAYOUT == "rack":
    # --- Vêtements (seulement pour le rendu d'aperçu) -----------------------------------------------
    GARMENTS = [
        ("hoodie", 0.82, 0.984, (-1.85, None, RACK["z"])),
        ("tee", 0.8, 1.113, (-0.7, None, RACK["z"])),
        ("jacket", 0.82, 1.045, (0.45, None, RACK["z"])),
        ("cap", 0.34, 1.084, (2.1, top + 0.012, tz)),
        ("sleeve", 0.32, 0.67, (2.95, top + 0.012, tz - 0.08)),
        ("bag", 0.34, 0.609, (2.55, shelf + 0.012, tz)),
    ]
    for name, w, a, (gx, gy, gz) in GARMENTS:
        h = w / a
        yc = (RACK["y"] - 0.17 - h / 2) if gy is None else gy + h / 2
        m = bpy.data.materials.new("g_" + name)
        m.use_nodes = True
        nt = m.node_tree
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(PUBLIC, name + ".webp"))
        bsdf = nt.nodes["Principled BSDF"]
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])
        bsdf.inputs["Roughness"].default_value = 0.9
        plane("g_" + name, [(gx - w / 2, yc - h / 2, gz + 0.01), (gx + w / 2, yc - h / 2, gz + 0.01), (gx + w / 2, yc + h / 2, gz + 0.01), (gx - w / 2, yc + h / 2, gz + 0.01)], m, COL_PREVIEW)


# --- Bake de la lumière ---------------------------------------------------------------------------
BAKE_SIZES = {
    "bake_floor": (2048, 1700),
    "bake_lightbox": (2048, 640),
    "bake_wall_left": (1024, 448),
    "bake_wall_right": (1024, 448),
    "bake_ceiling": (1024, 840),
    "bake_wall_top": (1024, 96),
    "bake_wall_return_l": (64, 256),
    "bake_wall_return_r": (64, 256),
}


def blur(a, r):
    """Flou boîte séparable (enlève le grain du bake, la lumière est douce de toute façon)"""
    if r <= 0:
        return a
    k = 2 * r + 1
    for axis in (0, 1):
        pad = [(0, 0)] * a.ndim
        pad[axis] = (r, r)
        p = np.pad(a, pad, mode="edge")
        c = np.cumsum(p, axis=axis)
        c = np.insert(c, 0, 0, axis=axis)
        a = (np.take(c, range(k, c.shape[axis]), axis=axis) - np.take(c, range(0, c.shape[axis] - k), axis=axis)) / k
    return a


def bake_all():
    scene.cycles.samples = 64 if FAST else 768
    scene.cycles.use_denoising = False
    bake = scene.render.bake
    bake.margin = 6
    bake.use_pass_direct = True
    bake.use_pass_indirect = True
    bake.use_pass_color = True
    results = {}
    # l'adhésif au sol est exporté à part : on ne veut pas son « ombre » noire dans la texture du sol
    hidden = [o for o in COL_PROPS.objects if o.name.startswith("floor_tape")]
    for o in hidden:
        o.hide_render = True
    for o in COL_BAKE.objects:
        w, h = BAKE_SIZES[o.name]
        if FAST:
            w, h = max(32, w // 4), max(16, h // 4)
        img = bpy.data.images.new(o.name + "_raw", w, h, float_buffer=True)
        mat = o.data.materials[0]
        n = mat.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        mat.node_tree.nodes.active = n
        for other in bpy.context.view_layer.objects:
            other.select_set(False)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        print("bake", o.name, w, h, flush=True)
        bpy.ops.object.bake(type="COMBINED", pass_filter={"EMIT", "DIRECT", "INDIRECT", "DIFFUSE"}, use_clear=True)
        px = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(px)
        results[o.name] = px.reshape(h, w, 4)[..., :3]
        mat.node_tree.nodes.remove(n)
    for o in hidden:
        o.hide_render = False
    return results


def finish_bakes(results):
    # Une exposition commune : le sol médian vers ~0.42 (linéaire), le caisson sature en blanc
    floor_med = float(np.median(results["bake_floor"]))
    k = 0.42 / max(floor_med, 1e-4)
    print("exposure", k, flush=True)
    for name, rgb in results.items():
        r = 0 if FAST else (3 if name == "bake_floor" else 2)
        lin_ = np.clip(blur(rgb * k, r), 0, 1)
        srgb = np.where(lin_ <= 0.0031308, lin_ * 12.92, 1.055 * np.power(lin_, 1 / 2.4) - 0.055)
        h, w = srgb.shape[:2]
        img = bpy.data.images.new(name + "_lm", w, h, alpha=False)
        img.colorspace_settings.name = "sRGB"
        rgba = np.concatenate([srgb, np.ones((h, w, 1))], -1).astype(np.float32)
        img.pixels.foreach_set(rgba.ravel())
        path = os.path.join(OUT_DIR, name + ".png")
        img.filepath_raw = path
        img.file_format = "PNG"
        img.save()
        # Matériau final exporté : la texture précalculée en couleur de base (rendue « unlit » côté site)
        o = bpy.data.objects[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = img
        b = m.node_tree.nodes["Principled BSDF"]
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
        b.inputs["Roughness"].default_value = 1.0
        o.data.materials[0] = m


def join_props():
    """Fusionne le mobilier par matériau : quelques objets au lieu de centaines (plus rapide sur le web)"""
    by_mat = {}
    for o in list(COL_PROPS.objects):
        if o.type != "MESH":
            continue
        by_mat.setdefault(o.data.materials[0].name, []).append(o)
    # applique parents / modificateurs avant de fusionner (met d'abord à jour les matrices des groupes pivotés)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    for mat_name, objs in by_mat.items():
        bm = bmesh.new()
        for o in objs:
            oe = o.evaluated_get(dg)
            me = bpy.data.meshes.new_from_object(oe)
            me.transform(oe.matrix_world)
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
        out = mesh_obj("props_" + mat_name, bm, bpy.data.materials[mat_name], COL_PROPS)
        for p in out.data.polygons:
            p.use_smooth = True
        for o in objs:
            bpy.data.objects.remove(o)
    for o in list(COL_PROPS.objects):
        if o.type == "EMPTY":
            bpy.data.objects.remove(o)


def preview(path, samples):
    cam = bpy.data.cameras.new("cam")
    cam.sensor_fit = "VERTICAL"
    cam.angle_y = math.radians(40)
    co = link(bpy.data.objects.new("cam", cam), COL_PREVIEW)
    co.location = v(0.1, 1.6, 5.2)
    d = v(0, 1.3, -1.6) - co.location
    co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    scene.render.resolution_x, scene.render.resolution_y = 1728, 1117
    scene.render.resolution_percentage = 60
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def export_glb():
    for o in bpy.context.view_layer.objects:
        o.select_set(o.users_collection[0] in (COL_BAKE, COL_PROPS) and o.type == "MESH")
    path = os.path.join(PUBLIC, "showroom.glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_image_format="WEBP",
        export_image_quality=88,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
    )
    print("exported", path, os.path.getsize(path) // 1024, "KB", flush=True)


# --- Environnement pour les reflets du métal : panorama 360° rendu depuis le milieu de la pièce --
def render_env():
    cam = bpy.data.cameras.new("env")
    cam.type = "PANO"
    cam.panorama_type = "EQUIRECTANGULAR"
    co = link(bpy.data.objects.new("env", cam), COL_PREVIEW)
    co.location = v(0, 1.6, 0.5)
    co.rotation_euler = (math.radians(90), 0, math.radians(-90))
    scene.camera = co
    scene.render.resolution_x, scene.render.resolution_y = 1024, 512
    scene.render.resolution_percentage = 100
    scene.cycles.samples = 32 if FAST else 256
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = "HDR"
    scene.render.filepath = os.path.join(PUBLIC, "showroom-env.hdr")
    bpy.ops.render.render(write_still=True)
    scene.render.image_settings.file_format = "PNG"


def flatten_bake_surfaces():
    """Surfaces unies sans texture : le site les peint en blanc lui-même"""
    for o in COL_BAKE.objects:
        o.data.materials[0] = principled(o.name, lin("#f2f2f2"), 0.0, 0.9)


if NO_BAKE:
    if PREVIEW:
        preview(os.path.join(OUT_DIR, "preview_raw.png"), 48 if FAST else 128)
else:
    if FLAT:
        flatten_bake_surfaces()
    else:
        finish_bakes(bake_all())
    render_env()
    join_props()
    export_glb()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "showroom.blend"), compress=True)
print("done", flush=True)
