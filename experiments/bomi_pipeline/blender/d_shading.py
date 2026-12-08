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


def glitter(mat, G, P):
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
    amt = g.math("MULTIPLY", g.math("MULTIPLY", flash, dot), P["glitter"])
    col = g.mix(amt, (0, 0, 0, 1), (1.0, 0.95, 0.98, 1))
    _add_emission(mat, G, col)


def iris_glow(mat, G, P):
    nt = mat.node_tree
    grp = _group(mat)
    lit = grp.inputs["Lit"].links[0].from_socket if grp and grp.inputs["Lit"].is_linked else None
    if lit is None:
        return
    g = G(nt)
    _add_emission(mat, G, g.mix(1.0, lit, (P["iris_glow"],) * 3 + (1,), "MULTIPLY"))


DEFAULT = {"ring": 0.32, "ring_lo": 0.38, "ring_hi": 0.62, "ring_col": [1.0, 0.93, 0.85],
           "glitter": 0.9, "glitter_scale": 520.0, "iris_glow": 0.16, "ring_materials": ["BOB_F00_000_Hair_00_HAIR_01"]}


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
        elif "CLOTH" in n:
            glitter(m, G, P)
            done["glitter"].append(n)
        elif "EyeIris" in n:
            iris_glow(m, G, P)
            done["iris"].append(n)
    print("D shading:", {k: len(v) for k, v in done.items()})
    return done
