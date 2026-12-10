"""Variant D, Blender-only shading layered on the MToon port (these do not travel back to the VRM):
hair angel-ring highlight, view-dependent fabric glitter that twinkles in motion, a slight iris glow.
Called from bomi_blender.py when --upgrade is given. Same lights as variant C (fair comparison).
"""
import bpy


def _group(mat):
    return next((n for n in mat.node_tree.nodes if n.type == "GROUP" and n.node_tree and n.node_tree.name.startswith("MToonPort")), None)


def _add_emission(mat, G, sock_color):
    nt = mat.node_tree
    grp = _group(mat)
    if grp is None:
        return
    g = G(nt)
    emi = grp.inputs["Emission"]
    if emi.is_linked:
        prev = emi.links[0].from_socket
        g.s(emi, g.mix(1.0, prev, sock_color, "ADD"))
    else:
        nt.links.new(sock_color, emi)


def angel_ring(mat, G, P):
    nt = mat.node_tree
    g = G(nt)
    geo = g.n("ShaderNodeNewGeometry")
    vt = g.n("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="CAMERA")
    nt.links.new(geo.outputs["Normal"], vt.inputs[0])
    sep = g.n("ShaderNodeSeparateXYZ")
    nt.links.new(vt.outputs[0], sep.inputs[0])
    ny = sep.outputs["Y"]
    band = g.math("MULTIPLY", g.smooth(ny, P["ring_lo"], P["ring_lo"] + 0.08), g.math("SUBTRACT", 1.0, g.smooth(ny, P["ring_hi"], P["ring_hi"] + 0.1)))
    uv = g.n("ShaderNodeUVMap").outputs[0]
    sepuv = g.n("ShaderNodeSeparateXYZ")
    nt.links.new(uv, sepuv.inputs[0])
    noise = g.n("ShaderNodeTexNoise", noise_dimensions="1D")
    noise.inputs["Scale"].default_value = 90.0
    noise.inputs["Detail"].default_value = 1.0
    nt.links.new(sepuv.outputs["X"], noise.inputs["W"])
    strand = g.smooth(noise.outputs["Fac"], 0.35, 0.7)
    amt = g.math("MULTIPLY", g.math("MULTIPLY", band, g.math("ADD", 0.45, g.math("MULTIPLY", strand, 0.55))), P["ring"])
    col = g.mix(amt, (0, 0, 0, 1), tuple(P["ring_col"]) + (1,))
    _add_emission(mat, G, col)


def glitter(mat, G, P, strength=None, col=None):
    nt = mat.node_tree
    g = G(nt)
    geo = g.n("ShaderNodeNewGeometry")
    tc = g.n("ShaderNodeTexCoord")
    vor = g.n("ShaderNodeTexVoronoi", feature="F1")
    vor.inputs["Scale"].default_value = P["glitter_scale"]
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    # each cell gets a random facet normal; it flashes when that facet points at the camera
    rnd = g.vm("SUBTRACT", g.vm("SCALE", vor.outputs["Color"], scale=2.0), (1.0, 1.0, 1.0))
    facet = g.vm("NORMALIZE", g.vm("ADD", rnd, g.vm("SCALE", geo.outputs["Normal"], scale=1.4)))
    flash = g.smooth(g.vm("DOT_PRODUCT", facet, geo.outputs["Incoming"]), 0.965, 0.995)
    dot = g.smooth(vor.outputs["Distance"], 0.32, 0.12)
    amt = g.math("MULTIPLY", g.math("MULTIPLY", flash, dot), P["glitter"] if strength is None else strength)
    col = g.mix(amt, (0, 0, 0, 1), tuple(col or P.get("glitter_col", [1.0, 0.95, 0.98])) + (1,))
    _add_emission(mat, G, col)


def iris_glow(mat, G, P):
    nt = mat.node_tree
    grp = _group(mat)
    lit = grp.inputs["Lit"].links[0].from_socket if grp and grp.inputs["Lit"].is_linked else None
    if lit is None:
        return
    g = G(nt)
    _add_emission(mat, G, g.mix(1.0, lit, (P["iris_glow"],) * 3 + (1,), "MULTIPLY"))


def sheer(mat, G, factor):
    """organza/chiffon: scale the fabric's alpha and let it blend (dithered, averaged by EEVEE's samples)"""
    nt = mat.node_tree
    grp = _group(mat)
    g = G(nt)
    a = grp.inputs["Alpha"]
    prev = a.links[0].from_socket if a.is_linked else a.default_value
    g.s(a, g.math("MULTIPLY", prev, factor))
    grp.inputs["Cutoff"].default_value = -1.0


def iridescent(mat, G, strength):
    """thin-film-like pastel sheen: hue cycles with the viewing angle, strongest at grazing angles"""
    nt = mat.node_tree
    g = G(nt)
    geo = g.n("ShaderNodeNewGeometry")
    facing = g.vm("DOT_PRODUCT", geo.outputs["Normal"], geo.outputs["Incoming"])
    ramp = g.n("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    stops = [(0.0, (1.0, 0.62, 0.86)), (0.35, (0.62, 0.78, 1.0)), (0.65, (1.0, 0.9, 0.6)), (1.0, (1.0, 0.7, 0.9))]
    els[0].position, els[0].color = stops[0][0], stops[0][1] + (1,)
    els[1].position, els[1].color = stops[-1][0], stops[-1][1] + (1,)
    for t, c in stops[1:-1]:
        e = els.new(t)
        e.color = c + (1,)
    nt.links.new(g.math("FRACT", g.math("MULTIPLY", facing, 1.7)), ramp.inputs[0])
    edge = g.math("POWER", g.math("SUBTRACT", 1.0, g.math("ABSOLUTE", facing)), 2.0)
    col = g.mix(g.math("MULTIPLY", edge, strength), (0, 0, 0, 1), ramp.outputs["Color"])
    _add_emission(mat, G, col)


def face_glitter(mat, G, P):
    """crystalline makeup glitter: particles live in face-UV space (they stick to the skin through every morph),
    each with a random facet normal; a particle flashes only when its facet mirrors the view, so different particles
    twinkle as the camera or light moves. Confined to the makeup layer's glitter mask (lids, aegyo, inner corners)."""
    nt = mat.node_tree
    g = G(nt)
    uvn = g.n("ShaderNodeUVMap").outputs[0]
    msk = g.n("ShaderNodeTexImage")
    msk.image = bpy.data.images.load(P["face_glitter_mask"], check_existing=True)
    msk.image.colorspace_settings.name = "Non-Color"
    nt.links.new(uvn, msk.inputs["Vector"])
    vor = g.n("ShaderNodeTexVoronoi", feature="F1")
    vor.inputs["Scale"].default_value = P.get("face_glitter_scale", 700.0)
    nt.links.new(uvn, vor.inputs["Vector"])
    geo = g.n("ShaderNodeNewGeometry")
    rnd = g.vm("SUBTRACT", g.vm("SCALE", vor.outputs["Color"], scale=2.0), (1.0, 1.0, 1.0))
    facet = g.vm("NORMALIZE", g.vm("ADD", g.vm("SCALE", rnd, scale=0.55), geo.outputs["Normal"]))
    flash = g.smooth(g.vm("DOT_PRODUCT", facet, geo.outputs["Incoming"]), 0.975, 0.997)
    dot = g.smooth(vor.outputs["Distance"], 0.2, 0.06)                 # small round particles, not whole cells
    ramp = g.n("ShaderNodeValToRGB")
    cols = P.get("face_glitter_cols", [[1.0, 0.92, 0.8], [1.0, 0.85, 0.9], [0.92, 0.94, 1.0]])
    e = ramp.color_ramp.elements
    ramp.color_ramp.interpolation = "CONSTANT"
    e[0].position, e[0].color = 0.0, tuple(cols[0]) + (1,)
    e[1].position, e[1].color = 0.66, tuple(cols[-1]) + (1,)
    if len(cols) > 2:
        m = e.new(0.33)
        m.color = tuple(cols[1]) + (1,)
    sep = g.n("ShaderNodeSeparateColor")
    nt.links.new(vor.outputs["Color"], sep.inputs[0])
    nt.links.new(sep.outputs[0], ramp.inputs[0])
    amt = g.math("MULTIPLY", g.math("MULTIPLY", g.math("MULTIPLY", flash, dot), msk.outputs["Color"]), P.get("face_glitter", 1.2))
    _add_emission(mat, G, g.mix(amt, (0, 0, 0, 1), ramp.outputs["Color"]))


def cornea_gloss(mat, G, P):
    """wet cornea: a soft softbox-shaped reflection driven by the camera-space normal (moves with the view)"""
    nt = mat.node_tree
    g = G(nt)
    geo = g.n("ShaderNodeNewGeometry")
    vt = g.n("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="CAMERA")
    nt.links.new(geo.outputs["Normal"], vt.inputs[0])
    d = P.get("cornea_dir", [-0.32, 0.38, 1.0])
    n = sum(v * v for v in d) ** 0.5
    amt = g.math("MULTIPLY", g.smooth(g.vm("DOT_PRODUCT", vt.outputs[0], tuple(v / n for v in d)), 0.955, 0.99), P.get("cornea", 0.0))
    _add_emission(mat, G, g.mix(amt, (0, 0, 0, 1), (1.0, 1.0, 1.0, 1)))


def scene_extras(UP, G, scene, cam):
    """floating sparkle bokeh behind the idol: soft emissive discs facing the camera (deterministic)"""
    P = dict(DEFAULT)
    P.update(UP.get("shading", {}))
    n = int(P.get("bokeh", 0))
    if not n:
        return
    import random
    from mathutils import Vector
    rnd = random.Random(P.get("bokeh_seed", 3))
    mat = bpy.data.materials.new("Bokeh")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    g = G(nt)
    out = g.n("ShaderNodeOutputMaterial")
    tc = g.n("ShaderNodeTexCoord")
    d = g.vm("LENGTH", g.vm("SUBTRACT", tc.outputs["Generated"], (0.5, 0.5, 0.5)))
    soft = g.smooth(d, 0.5, 0.18)
    ring = g.math("ADD", g.math("MULTIPLY", g.smooth(d, 0.5, 0.42), 0.6), g.math("MULTIPLY", soft, 0.4))
    att = g.n("ShaderNodeAttribute", attribute_type="OBJECT", attribute_name="tint")
    em = g.n("ShaderNodeEmission")
    g.s(em.inputs["Color"], att.outputs["Color"])
    g.s(em.inputs["Strength"], g.math("MULTIPLY", ring, P.get("bokeh_strength", 1.4)))
    tr = g.n("ShaderNodeBsdfTransparent")
    mix = g.n("ShaderNodeMixShader")
    g.s(mix.inputs[0], ring)
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    mat.surface_render_method = "BLENDED"
    cols = P.get("bokeh_cols", [[1.0, 0.85, 0.9], [1.0, 0.95, 0.8], [0.85, 0.85, 1.0]])
    for i in range(n):
        bpy.ops.mesh.primitive_plane_add(size=1)
        o = bpy.context.object
        o.name = f"Bokeh{i}"
        # behind the idol (Blender: -Y is the idol's front after import; place on +Y side, 3-7 m back)
        o.location = Vector((rnd.uniform(-3.2, 3.2), rnd.uniform(2.5, 6.0), rnd.uniform(0.3, 3.0)))
        o.scale = (rnd.uniform(0.05, 0.22),) * 3
        o["tint"] = rnd.choice(cols)
        o.data.materials.append(mat)
        c = o.constraints.new("TRACK_TO")
        c.target = cam
        c.track_axis = "TRACK_Z"
        c.up_axis = "UP_Y"
        o.visible_shadow = False


DEFAULT = {"ring": 0.32, "ring_lo": 0.38, "ring_hi": 0.62, "ring_col": [1.0, 0.93, 0.85],
           "glitter": 0.9, "glitter_scale": 520.0, "iris_glow": 0.16, "ring_materials": ["BOB_F00_000_Hair_00_HAIR_01"],
           "glitter_materials": ["CLOTH"], "sheer": {}, "iridescent": {}, "bokeh": 0}


def apply(UP, G):
    P = dict(DEFAULT)
    P.update(UP.get("shading", {}))
    done = {"ring": [], "glitter": [], "iris": []}
    for m in bpy.data.materials:
        if not m.node_tree or not _group(m):
            continue
        n = m.name
        if any(k in n for k in P["ring_materials"]):
            angel_ring(m, G, P)
            done["ring"].append(n)
        elif any(k in n for k in P["glitter_materials"]) and "HAIR" not in n and "SKIN" not in n:
            glitter(m, G, P)
            done["glitter"].append(n)
        elif "EyeIris" in n:
            iris_glow(m, G, P)
            if P.get("cornea"):
                cornea_gloss(m, G, P)
            done["iris"].append(n)
        elif "Face_00_SKIN" in n and P.get("face_glitter_mask") and n.startswith("ID"):
            face_glitter(m, G, P)
            done.setdefault("face_glitter", []).append(n)
    done["sheer"], done["iridescent"] = [], []
    for m in bpy.data.materials:
        if not m.node_tree or not _group(m) or m.name.endswith("_outline"):
            continue
        for k, f in P["sheer"].items():
            if k in m.name:
                sheer(m, G, f)
                done["sheer"].append(m.name)
                break
        for k, f in P["iridescent"].items():
            if k in m.name:
                iridescent(m, G, f)
                done["iridescent"].append(m.name)
                break
    print("D shading:", {k: len(v) for k, v in done.items()})
    return done
