# Prépare un vêtement exporté de CLO3D (OBJ, en mm, drapé sur un avatar) pour le showroom :
# 1. texture : les photos du devant / dos sont plaquées sur les pièces du patron (mêmes UV que CLO),
#    alignées sur le bas et le milieu du vêtement, le reste prend la couleur du tissu ;
# 2. on enlève l'avatar : le vêtement retombe sur le cintre (simulation de tissu sur une copie allégée,
#    puis le maillage détaillé suit la copie) ;
# 3. export GLB (Draco + WEBP), origine sur l'axe de la barre murale, devant vers +z (three.js).
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P blender/clo_garment.py -- \
#       ~/Downloads/tee.obj blender/src/tee_front.png blender/src/tee_back.png public/v2/tee.glb [--debug dossier]

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
OBJ, FRONT, BACK, OUT = args[:4]


def opt(name, default, cast=str):
    return cast(args[args.index(name) + 1]) if name in args else default


DEBUG = opt("--debug", None)
FRAMES = opt("--frames", 60, int)
HANGER_HALF = opt("--hanger", 0.19, float)  # demi-largeur des épaules du cintre (m) = hangerHalf côté site
TEX = opt("--tex", 4096, int)
GROW = opt("--grow", 1.08, float)  # tee un peu plus grand…
WIDEN = opt("--widen", 1.1, float)
DEFLATE = opt("--deflate", 0.0, float)  # 0 = garde le volume du drapé CLO ; 0,6 = poitrine écrasée (expérimental)  # …et plus large / carré (coupe boxy de la photo) ; les prints restent proportionnés
# pièces du patron CLO (ordre des matériaux de l'OBJ)
M_RIB_F, M_RIB_B, M_BACK, M_FRONT, M_SLEEVE_L, M_SLEEVE_R = range(6)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
if DEBUG:
    os.makedirs(DEBUG, exist_ok=True)


def v(x, y, z):
    """three.js (y en haut, z vers nous) -> Blender (z en haut)"""
    return Vector((x, -z, y))


# --- Import : mm -> m, transformations appliquées ---------------------------------------------------
bpy.ops.wm.obj_import(filepath=os.path.expanduser(OBJ))
tee = [o for o in scene.objects if o.type == "MESH"][0]
tee.name = "tee"
tee.scale = (0.001, 0.001, 0.001)
bpy.context.view_layer.objects.active = tee
tee.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = tee.data
for vv in me.vertices:
    vv.co.x *= GROW * WIDEN
    vv.co.y *= GROW * WIDEN
    vv.co.z *= GROW
co = np.array([vv.co[:] for vv in me.vertices])
mat_of = np.array([p.material_index for p in me.polygons])

# Placement : centré en x, le haut du col à 3,5 cm sous la barre ; en profondeur, centré sur les épaules
top = co[:, 2].max()
shoulders = co[co[:, 2] > top - 0.08]
off = Vector((-(co[:, 0].min() + co[:, 0].max()) / 2, -shoulders[:, 1].mean(), -0.035 - top))
for vv in me.vertices:
    vv.co += off
co = np.array([vv.co[:] for vv in me.vertices])
print("tee", len(me.vertices), "sommets, haut", round(co[:, 2].max(), 3), "bas", round(co[:, 2].min(), 3), flush=True)


# --- Texture : photos plaquées sur le patron ----------------------------------------------------------
def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[::-1]  # ligne 0 = haut


def piece_uv(mi):
    uvl = me.uv_layers.active.data
    return np.array([uvl[li].uv[:] for p in me.polygons if p.material_index == mi for li in p.loop_indices])


def hem_span(mask_or_uv, is_uv):
    """bas du vêtement : hauteur et largeur (pixels de la photo ou UV)"""
    if is_uv:
        uv = mask_or_uv
        vb = uv[:, 1].min()
        row = uv[uv[:, 1] < vb + 0.004]
        return vb, row[:, 0].min(), row[:, 0].max()
    ys, xs = np.where(mask_or_uv)
    yb = ys.max()
    row = xs[ys > yb - 6]
    return yb, row.min(), row.max()


photo_f, photo_b = load(FRONT), load(BACK)
body = np.concatenate([photo_f[photo_f[..., 3] > 0.9][:, :3], photo_b[photo_b[..., 3] > 0.9][:, :3]])
# couleur du tissu : la médiane des pixels clairs (sans les prints)
light = body[body.mean(1) > np.percentile(body.mean(1), 40)]
FABRIC = np.median(light, axis=0)
print("couleur tissu (linéaire)", np.round(FABRIC, 3), flush=True)

atlas = np.ones((TEX, TEX, 3), np.float32) * FABRIC


def paste(photo, mi, neck):
    """neck : encolure de la photo à ne pas reprendre (cx, cy, demi-l, demi-h en fractions de la silhouette) ;
    on y voit le col et l'étiquette intérieure, que le patron CLO a déjà en pièces à part"""
    uv = piece_uv(mi)
    vb, ul, ur = hem_span(uv, True)
    mask = photo[..., 3] > 0.5
    ys, xs = np.where(mask)
    bx0, by0, bw, bh = xs.min(), ys.min(), xs.max() - xs.min(), ys.max() - ys.min()
    yy, xx = np.mgrid[0 : mask.shape[0], 0 : mask.shape[1]]
    cx, cy, rx, ry = neck
    photo = photo.copy()
    photo[((xx - bx0 - cx * bw) / (rx * bw)) ** 2 + ((yy - by0 - cy * bh) / (ry * bh)) ** 2 < 1, 3] = 0
    yb, xl, xr = hem_span(mask, False)
    k = (ur - ul) / (xr - xl)  # UV par pixel (le patron CLO est à la même échelle en u et v)
    uc, xc = (ul + ur) / 2, (xl + xr) / 2
    # zone de l'atlas couverte par la pièce
    u0, u1 = uv[:, 0].min() - 0.01, uv[:, 0].max() + 0.01
    v0, v1 = uv[:, 1].min() - 0.01, uv[:, 1].max() + 0.01
    i0, i1 = max(0, int(u0 * TEX)), min(TEX, int(u1 * TEX))
    j0, j1 = max(0, int(v0 * TEX)), min(TEX, int(v1 * TEX))  # j = ligne depuis le bas
    J, I = np.mgrid[j0:j1, i0:i1]
    U, V = (I + 0.5) / TEX, (J + 0.5) / TEX
    X = xc + (U - uc) / k
    Y = yb - (V - vb) / (k * WIDEN)  # le maillage est élargi : on étire d'autant en hauteur, le print garde ses proportions
    h, w = mask.shape
    # échantillonnage bilinéaire
    x0 = np.clip(np.floor(X).astype(int), 0, w - 2)
    y0 = np.clip(np.floor(Y).astype(int), 0, h - 2)
    fx, fy = np.clip(X - x0, 0, 1)[..., None], np.clip(Y - y0, 0, 1)[..., None]
    p = photo
    s = (p[y0, x0] * (1 - fx) * (1 - fy) + p[y0, x0 + 1] * fx * (1 - fy) + p[y0 + 1, x0] * (1 - fx) * fy + p[y0 + 1, x0 + 1] * fx * fy)
    inside = (X >= 0) & (X < w - 1) & (Y >= 0) & (Y < h - 1)
    a = np.where(inside, s[..., 3], 0)[..., None]
    region = atlas[j0:j1, i0:i1]
    atlas[j0:j1, i0:i1] = region * (1 - a) + s[..., :3] * a
    print("pièce", mi, "échelle", round(1 / k / TEX, 3), "px photo par px atlas", flush=True)


paste(photo_f, M_FRONT, (0.5, -0.01, 0.19, 0.14))
paste(photo_b, M_BACK, (0.5, -0.01, 0.19, 0.075))

img = bpy.data.images.new("tee_color", TEX, TEX, alpha=False)
img.pixels.foreach_set(np.concatenate([atlas, np.ones((TEX, TEX, 1), np.float32)], -1).ravel())
img.pack()
if DEBUG:
    img.filepath_raw = os.path.join(DEBUG, "atlas.png")
    img.file_format = "PNG"
    img.save()

# Matières : une seule texture pour tout le tee, l'intérieur en tissu uni un peu plus sombre
fabric = bpy.data.materials.new("fabric")
fabric.use_nodes = True
b = fabric.node_tree.nodes["Principled BSDF"]
t = fabric.node_tree.nodes.new("ShaderNodeTexImage")
t.image = img
fabric.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
b.inputs["Roughness"].default_value = 0.92
inside = bpy.data.materials.new("inside")
inside.use_nodes = True
inside.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*(FABRIC * 0.8), 1)
inside.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
fn = np.array([p.normal[1] for p in me.polygons if p.material_index == M_FRONT]).mean()
print("normale moyenne du devant (y Blender, <0 = vers l'extérieur)", round(float(fn), 3), flush=True)
me.materials.clear()
me.materials.append(fabric)
me.materials.append(inside)
for p in me.polygons:
    p.material_index = 0
    p.use_smooth = True

# Coutures : CLO exporte chaque pièce à part ; on soude les bords qui se touchent
bm = bmesh.new()
bm.from_mesh(me)
n0 = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0012)
bm.to_mesh(me)
bm.free()
print("soudure", n0, "->", len(me.vertices), flush=True)


# --- Sans avatar : le tee se « dégonfle » ------------------------------------------------------------
# Sur un cintre, rien ne tient la poitrine : devant et dos se rapprochent, les manches retombent.
# On écrase d'abord la poitrine (propre) ; la simulation fait ensuite retomber les manches et donne les plis.
def smooth01(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


P = np.array([vv.co[:] for vv in me.vertices])
ztop = P[:, 2].max()
# profondeur : écrasée sous les épaules (×0,4), intacte au col pour garder l'encolure ronde.
# Le « milieu » en profondeur suit une courbe lisse en fonction de la hauteur (pas de marches).
body = np.abs(P[:, 0]) < 0.17
zs = np.linspace(P[:, 2].min(), ztop, 40)
mids = np.array([P[body & (np.abs(P[:, 2] - z) < 0.03), 1].mean() if (body & (np.abs(P[:, 2] - z) < 0.03)).any() else np.nan for z in zs])
ok = ~np.isnan(mids)
mids = np.interp(zs, zs[ok], mids[ok])
for _ in range(4):
    mids[1:-1] = (mids[:-2] + 2 * mids[1:-1] + mids[2:]) / 4
yc_v = np.interp(P[:, 2], zs, mids)
keep = 1 - DEFLATE * smooth01((ztop - P[:, 2] - 0.05) / 0.12)
P[:, 1] = yc_v + (P[:, 1] - yc_v) * keep
me.vertices.foreach_set("co", P.astype(np.float32).ravel())
me.update()
print("dégonflé : profondeur", round(float(P[:, 1].max() - P[:, 1].min()), 3), "m", flush=True)


# --- Cintre de collision (mêmes courbes que le site) -------------------------------------------------
def tube(name, pts, r):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1)
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    ob = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob.select_set(False)
    return ob


h = HANGER_HALF
ctrl = [(-h, -0.128), (-h * 0.72, -0.112), (-h * 0.36, -0.09), (0, -0.072), (h * 0.36, -0.09), (h * 0.72, -0.112), (h, -0.128)]
dense = []
for (x0, y0), (x1, y1) in zip(ctrl[:-1], ctrl[1:]):
    for tt in np.linspace(0, 1, 8, endpoint=False):
        dense.append((x0 + (x1 - x0) * tt, y0 + (y1 - y0) * tt))
dense.append(ctrl[-1])
dense = np.array(dense)
for _ in range(3):
    dense[1:-1] = (dense[:-2] + 2 * dense[1:-1] + dense[2:]) / 4
colliders = [
    tube("hanger_arms", [v(x, y, 0) for x, y in dense], 0.0075),
    tube("hanger_bar", [v(-h * 0.93, -0.134, 0), v(h * 0.93, -0.134, 0)], 0.004),
    tube("hanger_stem", [v(0, 0.0, 0), v(0, -0.074, 0)], 0.006),
]
for s_ in (-1, 1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0105, location=v(s_ * h, -0.128, 0), segments=16, ring_count=10)
    colliders.append(bpy.context.active_object)
for ob in colliders:
    cb = bmesh.new()
    cb.from_mesh(ob.data)
    bmesh.ops.remove_doubles(cb, verts=cb.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(cb, faces=cb.faces)
    cb.to_mesh(ob.data)
    cb.free()
    ob.modifiers.new("col", "COLLISION")
    ob.collision.thickness_outer = 0.004
    ob.collision.cloth_friction = 40

# --- Copie allégée pour la simulation -----------------------------------------------------------------
proxy = tee.copy()
proxy.data = tee.data.copy()
proxy.name = "proxy"
scene.collection.objects.link(proxy)
dec = proxy.modifiers.new("dec", "DECIMATE")
dec.ratio = 0.3
bpy.context.view_layer.objects.active = proxy
bpy.ops.object.modifier_apply(modifier="dec")
bm = bmesh.new()
bm.from_mesh(proxy.data)
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.to_mesh(proxy.data)
bm.free()
print("copie de simulation", len(proxy.data.vertices), "sommets", flush=True)

# Liaison : chaque point du tee détaillé est accroché au triangle le plus proche de la copie
# (coordonnées barycentriques + petite hauteur le long de la normale), pour suivre sa déformation.
from mathutils.bvhtree import BVHTree

P0 = np.array([vv.co[:] for vv in proxy.data.vertices])
TRI = np.array([p.vertices[:] for p in proxy.data.polygons])
bvh = BVHTree.FromPolygons([Vector(p) for p in P0], TRI.tolist())
HI = np.array([vv.co[:] for vv in tee.data.vertices])
fidx = np.empty(len(HI), int)
locs = np.empty((len(HI), 3))
for i, c in enumerate(HI):
    loc, nrm, fi, dist = bvh.find_nearest(Vector(c))
    fidx[i] = fi
    locs[i] = loc


def tri_frame(P, tris):
    a, b, c = P[tris[:, 0]], P[tris[:, 1]], P[tris[:, 2]]
    n = np.cross(b - a, c - a)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return a, b, c, n


a, b, c, n = tri_frame(P0, TRI[fidx])
v0, v1, v2 = b - a, c - a, locs - a
d00, d01, d11 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1)
d20, d21 = (v2 * v0).sum(1), (v2 * v1).sum(1)
den = d00 * d11 - d01 * d01 + 1e-18
wb = (d11 * d20 - d01 * d21) / den
wc = (d00 * d21 - d01 * d20) / den
wa = 1 - wb - wc
hgt = ((HI - locs) * n).sum(1)
print("liaison : écart max au maillage simulé", round(float(np.abs(hgt).max()) * 1000, 1), "mm", flush=True)

# le milieu du col au dos reste contre la tige (le tee ne glisse pas d'un côté)
pco = np.array([vv.co[:] for vv in proxy.data.vertices])
ptop = pco[:, 2].max()
held = [i for i, p in enumerate(pco) if abs(p[0]) < 0.03 and p[2] > ptop - 0.012 and p[1] > 0]
pin = proxy.vertex_groups.new(name="pin")
pin.add(held, 1.0, "REPLACE")
print("épingles", len(held), flush=True)

cl = proxy.modifiers.new("cloth", "CLOTH")
st = cl.settings
st.quality = 10
st.mass = 0.03
st.air_damping = 2
st.tension_stiffness = 12
st.compression_stiffness = 10
st.shear_stiffness = 4
st.bending_stiffness = 1.0  # jersey épais : plis larges, pas de froissé
st.tension_damping = 6
st.compression_damping = 6
st.shear_damping = 6
st.bending_damping = 0.6
st.vertex_group_mass = "pin"
st.pin_stiffness = 0.6
cs = cl.collision_settings
cs.use_collision = True
cs.distance_min = 0.003
cs.use_self_collision = True
cs.self_distance_min = 0.003
cs.self_friction = 8
cs.collision_quality = 5
cl.point_cache.frame_start = 1
cl.point_cache.frame_end = FRAMES
scene.frame_start, scene.frame_end = 1, FRAMES

if DEBUG:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(DEBUG, "start.blend"))

for f in range(1, FRAMES + 1):
    scene.frame_set(f)
    if f % 10 == 0:
        dg = bpy.context.evaluated_depsgraph_get()
        m_ = proxy.evaluated_get(dg).to_mesh()
        c_ = np.array([vv.co[:] for vv in m_.vertices])
        proxy.evaluated_get(dg).to_mesh_clear()
        print("frame", f, "haut", round(c_[:, 2].max(), 3), "bas", round(c_[:, 2].min(), 3), "x", round(c_[:, 0].min(), 3), round(c_[:, 0].max(), 3), flush=True)

dg = bpy.context.evaluated_depsgraph_get()
m_ = proxy.evaluated_get(dg).to_mesh()
P1 = np.array([vv.co[:] for vv in m_.vertices])
proxy.evaluated_get(dg).to_mesh_clear()
a, b, c, n = tri_frame(P1, TRI[fidx])
NEW = a * wa[:, None] + b * wb[:, None] + c * wc[:, None] + n * hgt[:, None]
tee.data.vertices.foreach_set("co", NEW.astype(np.float32).ravel())
tee.data.update()
# sécurité : enlève les rares sommets partis en vrille pendant la simulation (et leurs faces)
bm = bmesh.new()
bm.from_mesh(tee.data)
stray = [vv for vv in bm.verts if vv.co.z > 0.0 or vv.co.z < -0.95 or abs(vv.co.x) > 0.45 or abs(vv.co.y) > 0.3]
stray += [vv for e in bm.edges if e.calc_length() > 0.04 for vv in e.verts]
bmesh.ops.delete(bm, geom=list(set(stray)), context="VERTS")
bm.to_mesh(tee.data)
bm.free()
print("sommets écartés", len(set(stray)), flush=True)
for ob in colliders + [proxy]:
    bpy.data.objects.remove(ob)

# épaisseur du tissu (l'intérieur a sa matière unie)
so = tee.modifiers.new("thick", "SOLIDIFY")
so.thickness = 0.0016
so.offset = -1  # normales CLO vers l extérieur : on épaissit vers l intérieur
so.material_offset = 1
so.use_even_offset = False  # (en « even », les coins pincés partent en pointe)
bpy.context.view_layer.objects.active = tee
bpy.ops.object.modifier_apply(modifier="thick")

if DEBUG:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(DEBUG, "tee.blend"))

bpy.ops.object.select_all(action="DESELECT")
tee.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    use_selection=True,
    export_apply=True,
    export_format="GLB",
    export_image_format="WEBP",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_yup=True,
)
print("exported", OUT, os.path.getsize(OUT) // 1024, "KB", flush=True)
