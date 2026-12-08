"""BOMI pipeline comparison, Blender side (variants C and D). Blender 5.2 LTS, EEVEE.

  blender -b --factory-startup --python-exit-code 1 -P bomi_blender.py -- \
      --variant C --vrm bomi_stage_dress.vrm --bake bake.json --out <dir> [--stills] [--clip] [--samples 32] \
      [--save out.blend] [--upgrade upgrade.json] [--frames 0:151]

Import: Blender's built-in glTF importer reads the VRM (a glTF binary). The VRM add-on is not used (its
execution was not approved on this machine), so MToon is ported here as a node group: the same formula as
UniVRM/three-vrm MToon 0.x, smoothstep(shadeShift, shadeShift + 1 - shadeToony, (N.L*0.5+0.5)*att*2-1),
lit/shade colours and textures, GI term, _SphereAdd matcap, emission, alpha test/blend, parametric rim and
world-space outlines (inverted hull). Cast shadows (att) come from EEVEE: Shader to RGB of a white diffuse lit
by the key sun alone, divided by the analytic K*E*N.L (K measured: 0.01696 per W/m2 on this build).

Motion: the Three.js lab bakes per frame the world matrix of every bone, every morph weight and the camera.
Blender poses each bone with pose_world = T W_pose W_rest^-1 T^-1 B_rest (T = glTF->Blender axes and the
three-vrm VRM0 180 deg turn), so bone-axis conventions of either importer never matter, and sets the camera
to T W_cam. Every variant therefore shows identical pose, expression, spring-bone hair and framing.
"""
import argparse
import json
import math
import os
import struct
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--variant", default="C")
ap.add_argument("--vrm", required=True)
ap.add_argument("--bake", required=True)
ap.add_argument("--spec", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--stills", action="store_true")
ap.add_argument("--clip", action="store_true")
ap.add_argument("--samples", type=int, default=32)
ap.add_argument("--still-samples", type=int, default=64)
ap.add_argument("--save", default="")
ap.add_argument("--upgrade", default="", help="variant D: JSON with a \"shading\" block for d_shading.py")
ap.add_argument("--frames", default="")
ap.add_argument("--export-glb", default="")
ap.add_argument("--no-outline", action="store_true")
ap.add_argument("--only", default="", help="comma list of still names to render")
ap.add_argument("--neutral", action="store_true", help="validation: neutral white key + fill, no rims, no bloom, no bokeh")
A = ap.parse_args(argv)
os.makedirs(A.out, exist_ok=True)
T0 = time.time()
timing = {}
K_DIFFUSE = 0.01696  # Shader-to-RGB of a white diffuse per W/m2 sun at normal incidence (EEVEE, Blender 5.2.5)


def srgb2lin(c):
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c[:3]]


def hex2lin(h):
    h = h.lstrip("#")
    return srgb2lin([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]) + [1.0]


# ------------------------------------------------------------------ import
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
spec = json.load(open(A.spec))
bake = json.load(open(A.bake))

with open(A.vrm, "rb") as f:
    f.read(12)
    n, _ = struct.unpack("<II", f.read(8))
    GJ = json.loads(f.read(n))
    bn, _ = struct.unpack("<II", f.read(8))
    BIN = f.read(bn)
work = os.path.join(A.out, "_work")
os.makedirs(work, exist_ok=True)
glb = os.path.join(work, "bomi.glb")
with open(A.vrm, "rb") as src, open(glb, "wb") as dst:
    dst.write(src.read())
t = time.time()
bpy.ops.import_scene.gltf(filepath=glb, import_shading="NORMALS", bone_heuristic="TEMPERANCE", guess_original_bind_pose=True)
timing["import_s"] = time.time() - t
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in list(meshes):
    if len(o.data.vertices) == 0:
        bpy.data.objects.remove(o)
        meshes.remove(o)

# shape keys: the importer names them target_N; restore VRoid names from the primitive extras
for o in meshes:
    sk = o.data.shape_keys
    if not sk:
        continue
    gm = next((m for m in GJ["meshes"] if m["name"].startswith(o.data.name.split(".")[0]) or m["name"].split(".")[0] == o.name), None)
    names = None
    for m in GJ["meshes"]:
        nm = (m["primitives"][0].get("extras") or {}).get("targetNames") or (m.get("extras") or {}).get("targetNames")
        if nm and len(nm) == len(sk.key_blocks) - 1:
            names = nm
            break
    if names:
        for kb, nm in zip(sk.key_blocks[1:], names):
            kb.name = nm

# textures straight from the glb (independent of importer naming)
img_cache = {}


def gl_image(tex_index):
    if tex_index is None:
        return None
    src = GJ["textures"][tex_index]["source"]
    if src in img_cache:
        return img_cache[src]
    im = GJ["images"][src]
    bv = GJ["bufferViews"][im["bufferView"]]
    data = BIN[bv.get("byteOffset", 0): bv.get("byteOffset", 0) + bv["byteLength"]]
    ext = ".png" if im.get("mimeType", "image/png").endswith("png") else ".jpg"
    p = os.path.join(work, f"tex_{src}{ext}")
    with open(p, "wb") as fo:
        fo.write(data)
    img = bpy.data.images.load(p)
    img.alpha_mode = "STRAIGHT"
    img_cache[src] = img
    return img


MP = {m["name"]: m for m in GJ["extensions"]["VRM"]["materialProperties"]}

# ------------------------------------------------------------------ variant D upgrades (character work)
# Geometry/texture/colour upgrades live in the VRM itself (experiments/bomi_pipeline/upgrade_bomi.py, passed via
# --vrm); --upgrade only adds the Blender-only shading layer (d_shading.py) after the MToon port.
UP = json.load(open(A.upgrade)) if A.upgrade else {}
if A.neutral and UP:
    UP.setdefault("shading", {})["bokeh"] = 0

# ------------------------------------------------------------------ lights (world space, Blender axes)
Agl = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
Ry180 = Matrix.Rotation(math.pi, 4, "Y") if bake.get("vrm0", True) else Matrix.Identity(4)
# three-vrm turned the VRM0 scene by 180 deg about Y; map Three world -> Blender world of the unrotated import
T = Agl @ Ry180.inverted()
Tinv = T.inverted()


def gl2bl_dir(v):
    return (T.to_3x3() @ Vector(v)).normalized()


LOOK = {
    "key_dir": gl2bl_dir((-1.6, 3.2, 4.2)), "key_col": [c * 0.74 for c in hex2lin("#fff0e8")[:3]] + [1], "key_E": 4.0,
    "amb_col": hex2lin("#efe6f6"), "amb": 0.22,
    "rimA_dir": gl2bl_dir((-3.5, 2.6, -4.0)), "rimA_col": hex2lin("#ffb8d6"), "rimA": 0.55,
    "rimB_dir": gl2bl_dir((3.8, 2.2, -3.6)), "rimB_col": hex2lin("#c8e4ff"), "rimB": 0.45,
    "rim_power": 3.0, "outline_scale": 1.0, "matcap": 0.7,
}
LOOK.update(UP.get("look", {}))
for _k, _dst, _gain in (("key_col_hex", "key_col", 0.74), ("rimA_hex", "rimA_col", 1.0), ("rimB_hex", "rimB_col", 1.0)):
    if _k in LOOK:  # recipe colours as hex
        LOOK[_dst] = [c * _gain for c in hex2lin(LOOK[_k])[:3]] + [1]
if A.neutral:  # plain studio light: neutral white key, flat ambient fill, no coloured rims
    LOOK.update(key_col=[0.56, 0.56, 0.56, 1], amb_col=[1.0, 1.0, 1.0, 1], amb=0.19, rimA=0.0, rimB=0.0)
sun_d = bpy.data.lights.new("Key", "SUN")
sun_d.energy = LOOK["key_E"]
sun_d.color = (1, 1, 1)
sun_d.angle = math.radians(1.5)
sun = bpy.data.objects.new("Key", sun_d)
scene.collection.objects.link(sun)
sun.rotation_euler = (-LOOK["key_dir"]).to_track_quat("-Z", "Y").to_euler()  # light travels along -key_dir

# ------------------------------------------------------------------ MToon port
class G:
    def __init__(self, nt):
        self.nt = nt

    def n(self, t, **kw):
        node = self.nt.nodes.new(t)
        for k, v in kw.items():
            setattr(node, k, v)
        return node

    def s(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, sock)
        elif v is not None:
            sock.default_value = v

    def math(self, op, a, b=0.0, clamp=False):
        m = self.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.s(m.inputs[0], a)
        self.s(m.inputs[1], b)
        return m.outputs[0]

    def vm(self, op, a, b=None, scale=None):
        m = self.n("ShaderNodeVectorMath", operation=op)
        self.s(m.inputs[0], a)
        if b is not None:
            self.s(m.inputs[1], b)
        if scale is not None:
            self.s(m.inputs["Scale"], scale)
        return m.outputs["Value" if op in ("DOT_PRODUCT", "LENGTH") else "Vector"]

    def mix(self, fac, a, b, blend="MIX"):
        m = self.n("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        self.s(m.inputs[0], fac)
        self.s(m.inputs[6], a)
        self.s(m.inputs[7], b)
        return m.outputs[2]

    def smooth(self, x, a, b):
        m = self.n("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP", clamp=True)
        self.s(m.inputs[0], x)
        self.s(m.inputs[1], a)
        self.s(m.inputs[2], b)
        return m.outputs[0]


def build_mtoon_group():
    ng = bpy.data.node_groups.new("MToonPort", "ShaderNodeTree")
    I_ = [("Lit", "Color", (1, 1, 1, 1)), ("Shade", "Color", (0.8, 0.8, 0.8, 1)), ("Alpha", "Float", 1.0),
          ("ShadeShift", "Float", 0.0), ("ShadeToony", "Float", 0.9), ("Matcap", "Color", (0, 0, 0, 1)),
          ("Emission", "Color", (0, 0, 0, 1)), ("RimColor", "Color", (0, 0, 0, 1)), ("RimPower", "Float", 5.0),
          ("RimLift", "Float", 0.0), ("Cutoff", "Float", -1.0), ("ShadowStrength", "Float", 1.0),
          ("KeyDir", "Vector", (0, 0, 1)), ("KeyCol", "Color", (1, 1, 1, 1)), ("AmbCol", "Color", (0.4, 0.4, 0.4, 1)),
          ("RimADir", "Vector", (0, 1, 0)), ("RimACol", "Color", (0, 0, 0, 1)), ("RimBDir", "Vector", (0, 1, 0)),
          ("RimBCol", "Color", (0, 0, 0, 1)), ("LightRimPower", "Float", 3.0), ("KeyE", "Float", 4.0)]
    for nm, kind, d in I_:
        sk = ng.interface.new_socket(nm, in_out="INPUT", socket_type=f"NodeSocket{kind}")
        sk.default_value = d
    ng.interface.new_socket("Shader", in_out="OUTPUT", socket_type="NodeSocketShader")
    g = G(ng)
    gi, go = g.n("NodeGroupInput"), g.n("NodeGroupOutput")
    I = gi.outputs  # noqa: E741
    geo = g.n("ShaderNodeNewGeometry")
    N, V = geo.outputs["Normal"], geo.outputs["Incoming"]
    L = g.vm("NORMALIZE", I["KeyDir"])
    ndl = g.vm("DOT_PRODUCT", N, L)
    # cast-shadow attenuation from EEVEE (key sun only reaches the diffuse probe; world light is camera-only)
    dif = g.n("ShaderNodeBsdfDiffuse")
    s2r = g.n("ShaderNodeShaderToRGB")
    g.nt.links.new(dif.outputs[0], s2r.inputs[0])
    lum = g.n("ShaderNodeRGBToBW")
    g.nt.links.new(s2r.outputs[0], lum.inputs[0])
    expect = g.math("MULTIPLY", g.math("MAXIMUM", ndl, 0.001), g.math("MULTIPLY", I["KeyE"], K_DIFFUSE))
    ratio = g.math("DIVIDE", lum.outputs[0], expect, clamp=True)
    trust = g.smooth(ndl, 0.04, 0.16)  # near the terminator the ratio is ill-conditioned: keep MToon's own falloff
    att = g.math("ADD", g.math("MULTIPLY", g.math("SUBTRACT", ratio, 1.0), trust), 1.0)
    att = g.math("ADD", g.math("MULTIPLY", g.math("SUBTRACT", att, 1.0), I["ShadowStrength"]), 1.0)
    x = g.math("SUBTRACT", g.math("MULTIPLY", g.math("MULTIPLY", g.math("ADD", g.math("MULTIPLY", ndl, 0.5), 0.5), att), 2.0), 1.0)
    hi = g.math("ADD", I["ShadeShift"], g.math("MAXIMUM", g.math("SUBTRACT", 1.0, I["ShadeToony"]), 0.002))
    s = g.smooth(x, I["ShadeShift"], hi)
    base = g.mix(s, I["Shade"], I["Lit"])
    col = g.mix(1.0, base, I["KeyCol"], "MULTIPLY")
    gi_term = g.mix(1.0, I["Lit"], I["AmbCol"], "MULTIPLY")
    col = g.mix(1.0, col, gi_term, "ADD")
    col = g.mix(1.0, col, I["Matcap"], "ADD")
    # MToon parametric rim
    ndv = g.vm("DOT_PRODUCT", N, V)
    fres = g.math("POWER", g.math("ADD", g.math("SUBTRACT", 1.0, ndv, clamp=True), I["RimLift"], clamp=True), I["RimPower"])
    col = g.mix(1.0, col, g.mix(fres, (0, 0, 0, 1), I["RimColor"]), "ADD")
    # directional pastel rim from the two back lights (fresnel x N.L_rim), the anime "edge light"
    lfres = g.math("POWER", g.math("SUBTRACT", 1.0, ndv, clamp=True), I["LightRimPower"])
    for d, c in (("RimADir", "RimACol"), ("RimBDir", "RimBCol")):
        w = g.math("MULTIPLY", lfres, g.math("MAXIMUM", g.vm("DOT_PRODUCT", N, g.vm("NORMALIZE", I[d])), 0.0))
        col = g.mix(1.0, col, g.mix(w, (0, 0, 0, 1), I[c]), "ADD")
    col = g.mix(1.0, col, I["Emission"], "ADD")
    em = g.n("ShaderNodeEmission")
    g.s(em.inputs["Color"], col)
    # alpha: test (Cutoff >= 0) or blend
    a_test = g.math("GREATER_THAN", I["Alpha"], I["Cutoff"])
    use_test = g.math("GREATER_THAN", I["Cutoff"], -0.5)
    alpha = g.math("ADD", g.math("MULTIPLY", use_test, a_test), g.math("MULTIPLY", g.math("SUBTRACT", 1.0, use_test), I["Alpha"]))
    tr = g.n("ShaderNodeBsdfTransparent")
    mx = g.n("ShaderNodeMixShader")
    g.s(mx.inputs[0], alpha)
    g.nt.links.new(tr.outputs[0], mx.inputs[1])
    g.nt.links.new(em.outputs[0], mx.inputs[2])
    g.nt.links.new(mx.outputs[0], go.inputs[0])
    return ng


MT = build_mtoon_group()


def tex_node(nt, img, coord=None, noncolor=False):
    tn = nt.nodes.new("ShaderNodeTexImage")
    tn.image = img
    if noncolor:
        tn.image.colorspace_settings.name = "Non-Color"
    if coord is not None:
        nt.links.new(coord, tn.inputs[0])
    return tn


def port_material(mat):
    mp = MP.get(mat.name) or MP.get(mat.name.split(".")[0])
    if not mp or mp.get("shader") != "VRM/MToon":
        return False
    fp, vp, tp = mp["floatProperties"], mp["vectorProperties"], mp["textureProperties"]
    nt = mat.node_tree
    nt.nodes.clear()
    g = G(nt)
    out = g.n("ShaderNodeOutputMaterial")
    grp = g.n("ShaderNodeGroup")
    grp.node_tree = MT
    nt.links.new(grp.outputs[0], out.inputs[0])
    uv = g.n("ShaderNodeUVMap").outputs[0]
    col = vp.get("_Color", [1, 1, 1, 1])
    main = gl_image(tp.get("_MainTex"))
    if main:
        tm = tex_node(nt, main, uv)
        lit = g.mix(1.0, tm.outputs["Color"], srgb2lin(col) + [1], "MULTIPLY")
        g.s(grp.inputs["Lit"], lit)
        g.s(grp.inputs["Alpha"], g.math("MULTIPLY", tm.outputs["Alpha"], col[3]))
    else:
        g.s(grp.inputs["Lit"], srgb2lin(col) + [1])
        g.s(grp.inputs["Alpha"], col[3])
    sc = vp.get("_ShadeColor", [0.97, 0.81, 0.86, 1])
    shade_img = gl_image(tp.get("_ShadeTexture")) or main
    if shade_img:
        ts = tex_node(nt, shade_img, uv)
        g.s(grp.inputs["Shade"], g.mix(1.0, ts.outputs["Color"], srgb2lin(sc) + [1], "MULTIPLY"))
    else:
        g.s(grp.inputs["Shade"], srgb2lin(sc) + [1])
    g.s(grp.inputs["ShadeShift"], fp.get("_ShadeShift", 0.0))
    g.s(grp.inputs["ShadeToony"], fp.get("_ShadeToony", 0.9))
    # matcap (_SphereAdd): view-space normal -> uv
    sph = gl_image(tp.get("_SphereAdd"))
    if sph and LOOK["matcap"] > 0:
        geo = g.n("ShaderNodeNewGeometry")
        vt = g.n("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="CAMERA")
        nt.links.new(geo.outputs["Normal"], vt.inputs[0])
        # camera space: +x right, +y up, camera looks down -z
        muv = g.vm("ADD", g.vm("SCALE", vt.outputs[0], scale=0.5), (0.5, 0.5, 0.0))
        tsph = tex_node(nt, sph, muv)
        g.s(grp.inputs["Matcap"], g.mix(1.0, tsph.outputs["Color"], (LOOK["matcap"],) * 3 + (1,), "MULTIPLY"))
    emi = gl_image(tp.get("_EmissionMap"))
    ec = vp.get("_EmissionColor", [0, 0, 0, 1])
    if emi and max(ec[:3]) > 0:
        te = tex_node(nt, emi, uv)
        g.s(grp.inputs["Emission"], g.mix(1.0, te.outputs["Color"], srgb2lin(ec) + [1], "MULTIPLY"))
    rc = vp.get("_RimColor")
    if rc:
        g.s(grp.inputs["RimColor"], srgb2lin(rc) + [1])
        g.s(grp.inputs["RimPower"], fp.get("_RimFresnelPower", 1.0) or 1.0)
        g.s(grp.inputs["RimLift"], fp.get("_RimLift", 0.0) or 0.0)
    for k, v in (("KeyDir", tuple(LOOK["key_dir"])), ("KeyCol", tuple(LOOK["key_col"])),
                 ("AmbCol", tuple(x * LOOK["amb"] for x in LOOK["amb_col"][:3]) + (1,)),
                 ("RimADir", tuple(LOOK["rimA_dir"])), ("RimACol", tuple(x * LOOK["rimA"] for x in LOOK["rimA_col"][:3]) + (1,)),
                 ("RimBDir", tuple(LOOK["rimB_dir"])), ("RimBCol", tuple(x * LOOK["rimB"] for x in LOOK["rimB_col"][:3]) + (1,)),
                 ("LightRimPower", LOOK["rim_power"]), ("KeyE", LOOK["key_E"])):
        g.s(grp.inputs[k], v)
    blend = int(fp.get("_BlendMode", 0))
    g.s(grp.inputs["Cutoff"], fp.get("_Cutoff", 0.5) if blend == 1 else -1.0)
    mat.surface_render_method = "DITHERED"
    mat.use_backface_culling = int(fp.get("_CullMode", 2)) == 2
    mat["mtoon"] = {"blend": blend, "outline_mode": int(fp.get("_OutlineWidthMode", 0)), "outline_w": fp.get("_OutlineWidth", 0.0),
                    "outline_col": vp.get("_OutlineColor", [0, 0, 0, 1])}
    return True


ported = 0
for m in bpy.data.materials:
    if m.node_tree and port_material(m):
        ported += 1
print(f"MToon port: {ported} materials")
if UP:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import d_shading  # noqa: E402
    d_shading.apply(UP, G)

# outlines: inverted hull, one outline material per slot (MToon's outline pass keeps the slot's alpha test, and is
# off where the slot's outline mode is 0), so cut-out cloth regions never show a hull
def outline_material(src):
    mt = src.get("mtoon", {}) if src else {}
    om = bpy.data.materials.new(f"OL_{src.name if src else 'none'}")
    nt = om.node_tree
    nt.nodes.clear()
    g = G(nt)
    out = g.n("ShaderNodeOutputMaterial")
    em = g.n("ShaderNodeEmission")
    em.inputs["Color"].default_value = srgb2lin(mt.get("outline_col", [0.275, 0.09, 0.125])) + [1]
    tr = g.n("ShaderNodeBsdfTransparent")
    mx = g.n("ShaderNodeMixShader")
    alpha = 0.0
    if mt.get("outline_mode") == 1:
        alpha = 1.0
        mp = MP.get(src.name) or {}
        img = gl_image((mp.get("textureProperties") or {}).get("_MainTex"))
        if img and mt.get("blend", 0) != 0:
            tn = tex_node(nt, img, g.n("ShaderNodeUVMap").outputs[0])
            alpha = g.math("GREATER_THAN", tn.outputs["Alpha"], 0.5)
    g.s(mx.inputs[0], alpha)
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs[0])
    om.surface_render_method = "DITHERED"
    om.use_backface_culling = True
    return om


for o in ([] if A.no_outline else meshes):
    srcs = list(o.data.materials)
    ws = [m.get("mtoon", {}).get("outline_w", 0) for m in srcs if m and m.get("mtoon", {}).get("outline_mode") == 1]
    if not ws:
        continue
    for m in srcs:
        o.data.materials.append(outline_material(m))
    mod = o.modifiers.new("Outline", "SOLIDIFY")
    mod.thickness = -max(ws) * 0.01 * LOOK["outline_scale"]  # MToon world width is in cm
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(srcs)
    mod.use_quality_normals = True
    # taper the hull to zero on hands/fingers: at 0.7 mm it engulfs the thin nail geometry (dark nails)
    hand_groups = [vg.index for vg in o.vertex_groups if any(k in vg.name for k in ("Hand", "Thumb", "Index", "Middle", "Ring", "Little"))]
    if hand_groups:
        wv = o.vertex_groups.new(name="OutlineWidth")
        for v in o.data.vertices:
            hw = sum(g.weight for g in v.groups if g.group in hand_groups)
            wv.add([v.index], max(0.0, 1.0 - 2.0 * hw), "REPLACE")
        mod.vertex_group = "OutlineWidth"
        mod.thickness_vertex_group = 0.0

# ------------------------------------------------------------------ set: gradient cyc, floor, contact shadow
bg = spec["background"]
w = bpy.data.worlds.new("Studio")
scene.world = w
wnt = w.node_tree
wnt.nodes.clear()
wg = G(wnt)
wout = wg.n("ShaderNodeOutputWorld")
lp = wg.n("ShaderNodeLightPath")
tc = wg.n("ShaderNodeTexCoord")
sep = wg.n("ShaderNodeSeparateXYZ")
wnt.links.new(tc.outputs["Generated"], sep.inputs[0])
k = wg.smooth(sep.outputs["Z"], -0.15, 0.6)
grad = wg.mix(k, hex2lin(bg["bottom"]), hex2lin(bg["top"]))
bgn = wg.n("ShaderNodeBackground")
wg.s(bgn.inputs["Color"], grad)
blk = wg.n("ShaderNodeBackground")
blk.inputs["Color"].default_value = (0, 0, 0, 1)
wm = wg.n("ShaderNodeMixShader")
wnt.links.new(lp.outputs["Is Camera Ray"], wm.inputs[0])
wnt.links.new(blk.outputs[0], wm.inputs[1])
wnt.links.new(bgn.outputs[0], wm.inputs[2])
wnt.links.new(wm.outputs[0], wout.inputs[0])

bpy.ops.mesh.primitive_circle_add(vertices=96, radius=30, fill_type="NGON")
floor = bpy.context.object
floor.name = "Floor"
fm = bpy.data.materials.new("Floor")
fnt = fm.node_tree
fnt.nodes.clear()
fg = G(fnt)
fo_ = fg.n("ShaderNodeOutputMaterial")
fd = fg.n("ShaderNodeBsdfDiffuse")
fs2r = fg.n("ShaderNodeShaderToRGB")
fnt.links.new(fd.outputs[0], fs2r.inputs[0])
fl = fg.n("ShaderNodeRGBToBW")
fnt.links.new(fs2r.outputs[0], fl.inputs[0])
fgeo = fg.n("ShaderNodeNewGeometry")
fndl = fg.vm("DOT_PRODUCT", fgeo.outputs["Normal"], tuple(LOOK["key_dir"]))
fvis = fg.math("DIVIDE", fl.outputs[0], fg.math("MULTIPLY", fg.math("MAXIMUM", fndl, 0.001), LOOK["key_E"] * K_DIFFUSE), clamp=True)
fshade = fg.math("ADD", 0.78, fg.math("MULTIPLY", fvis, 0.22))
cc = fg.n("ShaderNodeCombineColor")
for i in range(3):
    fnt.links.new(fshade, cc.inputs[i])
fcol = fg.mix(1.0, hex2lin(bg["floor"]), cc.outputs[0], "MULTIPLY")
fem = fg.n("ShaderNodeEmission")
fg.s(fem.inputs["Color"], fcol)
fnt.links.new(fem.outputs[0], fo_.inputs[0])
floor.data.materials.append(fm)

# ------------------------------------------------------------------ render settings
scene.render.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"
scene.render.resolution_x = spec["stills"]["w"]
scene.render.resolution_y = spec["stills"]["h"]
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.filter_size = 1.2
scene.render.image_settings.file_format = "PNG"
scene.render.fps = spec["fps"]
ee = scene.eevee
ee.taa_render_samples = A.samples
for attr, val in (("use_shadows", True), ("shadow_ray_count", 2), ("shadow_step_count", 8), ("use_raytracing", False)):
    if hasattr(ee, attr):
        setattr(ee, attr, val)
sun_d.use_shadow = True
if hasattr(sun_d, "shadow_jitter"):
    sun_d.shadow_jitter = False
# compositor: gentle highlight bloom (Glare), the same grade/vignette as variant B is applied in post
try:
    if A.neutral:
        raise RuntimeError("neutral validation render: no bloom")
    cg = bpy.data.node_groups.new("Comp", "CompositorNodeTree")
    scene.compositing_node_group = cg
    cg.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl, gl_, go_ = cg.nodes.new("CompositorNodeRLayers"), cg.nodes.new("CompositorNodeGlare"), cg.nodes.new("NodeGroupOutput")
    for nm, val in (("Type", "Bloom"), ("Threshold", 0.92), ("Strength", 0.18), ("Size", 0.5), ("Quality", "High")):
        if nm in gl_.inputs:
            try:
                gl_.inputs[nm].default_value = val
            except Exception as e:  # noqa: BLE001
                print("glare input", nm, e)
    cg.links.new(rl.outputs["Image"], gl_.inputs["Image"])
    cg.links.new(gl_.outputs["Image"], go_.inputs[0])
except Exception as e:  # noqa: BLE001
    print("compositor setup failed:", e)

cam_d = bpy.data.cameras.new("Cam")
cam_d.sensor_fit = "VERTICAL"
cam_d.clip_start = 0.05
cam_d.clip_end = 100
cam = bpy.data.objects.new("Cam", cam_d)
scene.collection.objects.link(cam)
scene.camera = cam
if UP:  # optional set dressing from the upgrade/look JSON (sparkle bokeh etc.)
    import d_shading  # noqa: E402
    d_shading.scene_extras(UP, G, scene, cam)

# ------------------------------------------------------------------ baked motion
pbones = arm.pose.bones
bl_rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}  # armature space
REST = {k: Matrix([v[0:4], v[4:8], v[8:12], v[12:16]]).transposed() for k, v in bake["rest"].items()}  # three column-major
AW, AWi = arm.matrix_world.copy(), arm.matrix_world.inverted()
order = []


def visit(b):
    order.append(b.name)
    for c in b.children:
        visit(c)


for b in arm.data.bones:
    if b.parent is None:
        visit(b)
missing = [n for n in order if n not in REST]
print(f"bones: {len(order)} blender, {len(REST)} baked, {len(missing)} not baked")
for pb in pbones:
    pb.rotation_mode = "QUATERNION"
key_meshes = [o for o in meshes if o.data.shape_keys]


def m16(v):
    return Matrix([v[0:4], v[4:8], v[8:12], v[12:16]]).transposed()


def apply_frame(fr, key_frame=None):
    arm_pose = {}
    for name in order:
        if name not in REST or name not in fr["bones"]:
            continue
        Wp = m16(fr["bones"][name])
        world = T @ Wp @ REST[name].inverted() @ Tinv @ (AW @ bl_rest[name])
        arm_pose[name] = AWi @ world
    for name in order:
        if name not in arm_pose:
            continue
        b = arm.data.bones[name]
        pb = pbones[name]
        if b.parent and b.parent.name in arm_pose:
            basis = (bl_rest[b.parent.name].inverted() @ bl_rest[name]).inverted() @ (arm_pose[b.parent.name].inverted() @ arm_pose[name])
        else:
            basis = bl_rest[name].inverted() @ arm_pose[name]
        pb.matrix_basis = basis
        if key_frame is not None:
            pb.keyframe_insert("location", frame=key_frame)
            pb.keyframe_insert("rotation_quaternion", frame=key_frame)
            pb.keyframe_insert("scale", frame=key_frame)
    for o in key_meshes:
        for kb in o.data.shape_keys.key_blocks[1:]:
            kb.value = fr["morph"].get(kb.name, 0.0)
            if key_frame is not None:
                kb.keyframe_insert("value", frame=key_frame)
    cm = T @ m16(fr["cam"]["m"])
    cam.matrix_world = cm
    cam_d.angle = math.radians(fr["cam"]["fov"])
    if key_frame is not None:
        cam.keyframe_insert("location", frame=key_frame)
        cam.keyframe_insert("rotation_euler", frame=key_frame)
        cam_d.keyframe_insert("lens", frame=key_frame)


def grade_note():
    return "grade/vignette applied by post_grade.py"


# ------------------------------------------------------------------ render
if A.stills:
    t = time.time()
    ee.taa_render_samples = A.still_samples
    for fr in bake["stills"]:
        if A.only and fr["name"] not in A.only.split(","):
            continue
        apply_frame(fr)
        bpy.context.view_layer.update()
        scene.render.filepath = os.path.join(A.out, f"{fr['name']}.png")
        bpy.ops.render.render(write_still=True)
        print("wrote", fr["name"])
    timing["stills_s"] = time.time() - t
    ee.taa_render_samples = A.samples

if A.clip or A.save:
    t = time.time()
    clip = bake["clip"]
    rng = range(len(clip))
    if A.frames:
        a, b = (int(x) for x in A.frames.split(":"))
        rng = range(a, min(b, len(clip)))
    for i in rng:
        apply_frame(clip[i], key_frame=i + 1)
    scene.frame_start, scene.frame_end = rng.start + 1, rng.stop
    timing["keyframe_s"] = time.time() - t

if A.clip:
    t = time.time()
    fdir = os.path.join(A.out, "clip_frames")
    os.makedirs(fdir, exist_ok=True)
    scene.render.filepath = os.path.join(fdir, "f")
    bpy.ops.render.render(animation=True)
    timing["clip_s"] = time.time() - t
    timing["clip_frames"] = scene.frame_end - scene.frame_start + 1
    timing["clip_fps"] = timing["clip_frames"] / timing["clip_s"]

if A.save:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A.save), compress=True)
if A.export_glb:
    bpy.ops.export_scene.gltf(filepath=A.export_glb, export_format="GLB", export_animations=False, export_morph=True, export_skins=True)
timing["total_s"] = time.time() - T0
json.dump({"variant": A.variant, "blender": bpy.app.version_string, "engine": scene.render.engine, "samples": A.samples,
           "still_samples": A.still_samples, "size": [scene.render.resolution_x, scene.render.resolution_y], **timing},
          open(os.path.join(A.out, "timing_blender.json"), "w"), indent=1)
print("TIMING", json.dumps(timing))
