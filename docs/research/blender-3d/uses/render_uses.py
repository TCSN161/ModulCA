# Concept renders for the public "uses" pages, from the same data as the 2D plans.
#
#   EXPORT_SCENES=<abs>/scenes.json npx vitest run src/features/showcase/exportScenes.test.ts
#   blender --background --factory-startup --python render_uses.py -- <abs>/scenes.json <outdir> [slug ...]
#
# Plan frame: x west->east, z north->south (m, per 3 x 3 m module).
# Blender: X east, Y north, Z up, so Y = 3 - z and the glazed front looks to -Y.
import bpy, json, math, os, random, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
SCENES, OUT, ONLY = argv[0], argv[1], argv[2:]
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
SAMPLES = int(os.environ.get("SAMPLES", "96"))
SCALE = int(os.environ.get("SCALE", "100"))
PNG = os.environ.get("PNG") == "1"  # lossless original (then make the .jpg of the site from it)
HERO = os.environ.get("HERO") == "1"  # wide home-page frame, building on the right: hero.jpg

H = 2.70   # clear height
T = 0.20   # wall thickness drawn
BASE = 0.18


def mat(name, color, rough=0.6, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


def noisy(name, c1, c2, scale, rough=0.8, stretch=(1, 1, 1)):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = mat(name, c1, rough)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeNewGeometry")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 6
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position = 0.35
    r.color_ramp.elements[1].position = 0.7
    r.color_ramp.elements[0].color = (*c1, 1)
    r.color_ramp.elements[1].color = (*c2, 1)
    nt.links.new(tc.outputs["Position"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    nt.links.new(n.outputs["Fac"], r.inputs["Fac"])
    nt.links.new(r.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def glass():
    m = bpy.data.materials.get("glass")
    if m:
        return m
    m = bpy.data.materials.new("glass")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    tr.inputs["Color"].default_value = (0.92, 0.95, 0.94, 1)
    gl = nt.nodes.new("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = 0.02
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = 0.06
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def box(x0, y0, z0, x1, y1, z1, m, bevel=0.008):
    me = bpy.data.meshes.new("b")
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    me.from_pydata(v, [], f)
    me.materials.append(m)
    o = bpy.data.objects.new("b", me)
    bpy.context.collection.objects.link(o)
    if bevel and min(x1 - x0, y1 - y0, z1 - z0) > bevel * 3:
        md = o.modifiers.new("bv", "BEVEL")
        md.width = bevel
        md.segments = 2
    return o


def cladding(m_wood):
    return m_wood


def mats():
    return dict(
        dark=noisy("dark", (0.016, 0.017, 0.014), (0.032, 0.032, 0.027), 18, 0.55, (6, 6, 0.4)),
        slat=noisy("slat", (0.33, 0.17, 0.07), (0.52, 0.30, 0.13), 14, 0.55, (5, 5, 0.3)),
        back=mat("back", (0.16, 0.085, 0.04), 0.65),
        floor=noisy("floor", (0.34, 0.20, 0.10), (0.50, 0.32, 0.17), 9, 0.45, (0.4, 7, 1)),
        frame=mat("frame", (0.012, 0.012, 0.012), 0.35, 0.4),
        roof=mat("roof", (0.014, 0.015, 0.013), 0.5),
        led=mat("led", (1, 0.6, 0.25), 0.5, emit=(1.0, 0.55, 0.2), strength=9),
        grass=noisy("grass", (0.025, 0.060, 0.010), (0.085, 0.160, 0.028), 3.2, 0.95),
        gravel=noisy("gravel", (0.16, 0.15, 0.13), (0.55, 0.51, 0.45), 45, 0.9),
        stone=noisy("stone", (0.30, 0.27, 0.22), (0.46, 0.42, 0.35), 7, 0.85),
    )


def import_item(path, it, ox):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in new if o.type == "MESH" for c in o.bound_box]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    size = hi - lo
    want = Vector((it["modelW"], it["modelD"], it["height"]))
    near = lambda a, b: abs(a - b) <= 0.05 * b
    if near(size.x, want.x) and near(size.y, want.y):
        s = Vector((1, 1, 1))
    else:
        s = Vector([want[i] / size[i] if size[i] > 0.001 else 1 for i in range(3)])
    root = bpy.data.objects.new("item", None)
    bpy.context.collection.objects.link(root)
    inner = bpy.data.objects.new("inner", None)
    bpy.context.collection.objects.link(inner)
    for o in new:
        if o.parent not in new:
            m = o.matrix_world.copy()
            o.parent = inner
            o.matrix_world = m
    inner.parent = root
    inner.scale = s
    c = (lo + hi) / 2
    inner.location = (-c.x * s.x, -c.y * s.y, -lo.z * s.z)
    root.rotation_euler.z = it["rotationY"]
    root.location = (ox + it["x"] + it["width"] / 2, 3 - (it["z"] + it["depth"] / 2), BASE + it["baseY"])


def M_wood():
    return mat("wood", (0.50, 0.30, 0.14), 0.5)


def primitive_item(it, ox):
    c = it["color"].lstrip("#")
    rgb = tuple((int(c[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
    m = mat("c" + c, rgb, 0.6)
    x0, x1 = ox + it["x"], ox + it["x"] + it["width"]
    y1, y0 = 3 - it["z"], 3 - (it["z"] + it["depth"])
    z0 = BASE + it["baseY"]
    h = it["height"]
    label = it["label"].lower()
    if "cushion" in label:
        box(x0, y0, z0, x1, y1, z0 + h, m, 0.07)
    elif "board game" in label:
        box(x0, y0, z0, x1, y1, z0 + h, m, 0.006)
        box(x0 + 0.06, y0 + 0.06, z0 + h, x1 - 0.06, y1 - 0.06, z0 + h + 0.004, mat("boardfield", (0.72, 0.62, 0.42), 0.8), 0)
        for k, rgb in enumerate(((0.55, 0.06, 0.03), (0.05, 0.14, 0.45), (0.75, 0.52, 0.04), (0.04, 0.30, 0.08))):
            for j in range(2):
                px, py = x0 + 0.09 + k * 0.095, y0 + 0.1 + j * 0.24 + (k % 2) * 0.03
                box(px, py, z0 + h, px + 0.035, py + 0.035, z0 + h + 0.06, mat("pawn%d" % k, rgb, 0.4), 0.008)
    elif "piano" in label:
        black = mat("piano", (0.012, 0.012, 0.012), 0.35)
        white = mat("keys", (0.80, 0.78, 0.72), 0.3)
        top = z0 + h
        box(x0, y0, top - 0.10, x1, y1, top - 0.02, black, 0.012)
        box(x0 + 0.05, y0 + 0.02, top - 0.02, x1 - 0.05, y0 + 0.19, top - 0.004, white, 0)
        n = int((x1 - x0 - 0.1) / 0.045)
        for i in range(n):
            if i % 7 not in (2, 6):
                kx = x0 + 0.05 + i * 0.045 + 0.03
                box(kx, y0 + 0.085, top - 0.004, kx + 0.024, y0 + 0.19, top + 0.012, black, 0)
        box(x0 + 0.3, y1 - 0.09, top, x1 - 0.3, y1 - 0.07, top + 0.24, black)
        for px in (x0 + 0.18, x1 - 0.22):
            box(px, (y0 + y1) / 2 - 0.02, z0, px + 0.04, (y0 + y1) / 2 + 0.02, top - 0.1, black)
            box(px - 0.02, y0, z0, px + 0.06, y1, z0 + 0.03, black)
    elif "speaker" in label:
        box(x0, y0, z0, x1, y1, z0 + h, m, 0.02)
        for zc, r in ((h - 0.2, 0.065), (h - 0.45, 0.11)):
            bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=0.02, location=((x0 + x1) / 2, y0 - 0.006, z0 + zc), rotation=(math.pi / 2, 0, 0))
            bpy.context.object.data.materials.append(mat("cone", (0.09, 0.09, 0.09), 0.25, 0.5))
    elif "guitar" in label:
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        dark = mat("fret", (0.05, 0.025, 0.012), 0.4)
        for zc, r in ((0.28, 0.18), (0.50, 0.135)):
            bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=0.09, location=(mx, my, z0 + zc), rotation=(math.pi / 2, 0, 0))
            bpy.context.object.data.materials.append(m)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.055, depth=0.095, location=(mx, my - 0.002, z0 + 0.40), rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(dark)
        box(mx - 0.028, my - 0.03, z0 + 0.58, mx + 0.028, my, z0 + 1.0, dark)
        box(mx - 0.045, my - 0.035, z0 + 0.98, mx + 0.045, my, z0 + 1.1, m)
        box(mx - 0.12, my - 0.06, z0, mx + 0.12, my + 0.1, z0 + 0.05, mat("stand", (0.012, 0.012, 0.012), 0.4))
        box(mx - 0.015, my + 0.05, z0, mx + 0.015, my + 0.08, z0 + 0.55, mat("stand", (0.012, 0.012, 0.012), 0.4))
    elif "mower" in label:
        green = mat("mowerg", (0.08, 0.22, 0.04), 0.4)
        black = mat("mowerk", (0.012, 0.012, 0.012), 0.5)
        box(x0 + 0.06, y0 + 0.05, z0 + 0.12, x1 - 0.06, y0 + 0.85, z0 + 0.34, green, 0.07)
        box(x0 + 0.17, y0 + 0.22, z0 + 0.34, x1 - 0.17, y0 + 0.6, z0 + 0.52, black, 0.05)
        for px in (x0 + 0.02, x1 - 0.09):
            for py in (y0 + 0.17, y0 + 0.72):
                bpy.ops.mesh.primitive_cylinder_add(radius=0.12, depth=0.07, location=(px + 0.035, py, z0 + 0.12), rotation=(0, math.pi / 2, 0))
                bpy.context.object.data.materials.append(black)
        for px in (x0 + 0.1, x1 - 0.13):
            o = box(px, y0 + 0.8, z0 + 0.3, px + 0.03, y0 + 0.83, z0 + 1.05, black)
        box(x0 + 0.1, y0 + 0.8, z0 + 1.02, x1 - 0.1, y0 + 0.84, z0 + 1.06, black)
    elif "partition" in label:
        # drawn as a glazed cabin wall so the benches stay visible
        for fx in (x0, (x0 + x1) / 2, x1 - 0.05):
            box(fx, y0, z0, fx + 0.05, y1, z0 + h, M_wood())
        box(x0, y0, z0 + h - 0.06, x1, y1, z0 + h, M_wood())
        box(x0 + 0.05, (y0 + y1) / 2 - 0.004, z0, x1 - 0.05, (y0 + y1) / 2 + 0.004, z0 + h - 0.06, glass(), 0)
    elif "easel" in label:
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        for dx in (-0.28, 0.24):
            box(mx + dx, my, z0, mx + dx + 0.04, my + 0.04, z0 + 1.55, M_wood())
        box(mx - 0.02, my + 0.22, z0, mx + 0.02, my + 0.26, z0 + 1.65, M_wood())
        box(mx - 0.34, my - 0.05, z0 + 0.72, mx + 0.34, my + 0.01, z0 + 0.77, M_wood())
        box(mx - 0.31, my - 0.035, z0 + 0.77, mx + 0.31, my - 0.01, z0 + 1.55, mat("canvas", (0.82, 0.79, 0.72), 0.9))
        for i, rgb in enumerate(((0.45, 0.14, 0.05), (0.10, 0.18, 0.09), (0.60, 0.40, 0.08))):
            box(mx - 0.22 + i * 0.12, my - 0.04, z0 + 0.92 + i * 0.1, mx + 0.0 + i * 0.1, my - 0.036, z0 + 1.1 + i * 0.12, mat("paint%d" % i, rgb, 0.8), 0)
    elif "chair" in label and "armchair" not in label:
        face = it.get("facing", "south")
        box(x0, y0, z0 + 0.42, x1, y1, z0 + 0.48, m, 0.015)
        k = 0.05
        back = {"south": (x0, y1 - k, x1, y1), "north": (x0, y0, x1, y0 + k),
                "west": (x1 - k, y0, x1, y1), "east": (x0, y0, x0 + k, y1)}[face]
        box(back[0], back[1], z0 + 0.48, back[2], back[3], z0 + h, m, 0.012)
        for px in (x0 + 0.02, x1 - 0.06):
            for py in (y0 + 0.02, y1 - 0.06):
                box(px, py, z0, px + 0.04, py + 0.04, z0 + 0.42, m)
    elif "sofa" in label or "armchair" in label:
        face = it.get("facing", "south")
        box(x0, y0, z0 + 0.12, x1, y1, z0 + 0.42, m, 0.06)
        k = 0.22
        back = {"south": (x0, y1 - k, x1, y1), "north": (x0, y0, x1, y0 + k),
                "west": (x1 - k, y0, x1, y1), "east": (x0, y0, x0 + k, y1)}[face]
        box(back[0], back[1], z0 + 0.4, back[2], back[3], z0 + max(h, 0.75), m, 0.07)
        for px in (x0 + 0.04, x1 - 0.1):
            for py in (y0 + 0.04, y1 - 0.1):
                box(px, py, z0, px + 0.06, py + 0.06, z0 + 0.13, mat("leg", (0.02, 0.015, 0.01), 0.4))
    elif "table" in label or "desk" in label or "bench" in label:
        box(x0, y0, z0 + h - 0.05, x1, y1, z0 + h, m, 0.012)
        for px in (x0 + 0.03, x1 - 0.08):
            for py in (y0 + 0.03, y1 - 0.08):
                box(px, py, z0, px + 0.05, py + 0.05, z0 + h - 0.05, m)
    else:
        box(x0, y0, z0, x1, y1, z0 + h, m, 0.015)


def slats(x0, x1, y, z0, z1, m, step=0.11, w=0.05, d=0.025, axis="x"):
    n = int((x1 - x0) / step)
    for i in range(n):
        a = x0 + i * step + (step - w) / 2
        if axis == "x":
            box(a, y - d, z0, a + w, y, z1, m, 0.004)
        else:
            box(y - d, a, z0, y, a + w, z1, m, 0.004)


def building(mods, M, behind=False, covered=False):
    """One row. behind = another row stands in front of it; covered = another row stands behind it."""
    n = len(mods)
    W = n * 3.0
    top = BASE + H
    box(-0.06, -0.06, 0.02, W + 0.06, 3.06, BASE - 0.02, M["frame"])
    box(0, 0, BASE - 0.02, W, 3, BASE, M["floor"], 0)
    for i, mod in enumerate(mods):
        ox = i * 3.0
        walled = mod["front"] != "open"
        if walled or mod["type"] == "summer-kitchen":
            box(ox, 3 - T, BASE, ox + 3, 3, top, M["back"], 0)
            slats(ox + 0.1, ox + 2.9, 3 - T, BASE, top - 0.05, M["slat"])
        elif not covered:
            slats(ox + 0.1, ox + 2.9, 2.98, BASE, top, M["slat"], step=0.22)
        for it in mod["items"]:
            # things outside the footprint (grill) only where nothing is built next to them
            if it.get("outside") and i != n - 1:
                continue
            if it.get("glb"):
                import_item(os.path.join(REPO, "public", it["glb"].lstrip("/")), it, ox)
            else:
                primitive_item(it, ox)
        # ceiling light + front LED line
        box(ox + 0.25, 2.62, top - 0.035, ox + 2.75, 2.68, top - 0.015, M["led"], 0)
        if not behind:
            box(ox + 0.1, -0.2, top - 0.012, ox + 2.9, -0.16, top - 0.002, M["led"], 0)
        light = bpy.data.lights.new("in", "AREA")
        light.energy, light.size, light.color = 55, 1.4, (1.0, 0.68, 0.40)
        lo = bpy.data.objects.new("in", light)
        lo.location = (ox + 1.5, 1.4, top - 0.1)
        bpy.context.collection.objects.link(lo)
        if mod["front"] == "glass":
            for fx in (ox + 0.03, ox + 1.015, ox + 1.98, ox + 2.90):
                box(fx, 0.04, BASE, fx + 0.065, 0.12, top, M["frame"])
            box(ox, 0.04, BASE, ox + 3, 0.12, BASE + 0.06, M["frame"])
            box(ox, 0.04, top - 0.07, ox + 3, 0.12, top, M["frame"])
            box(ox + 0.09, 0.075, BASE + 0.06, ox + 2.91, 0.082, top - 0.07, glass(), 0)
            box(ox + 1.90, 0.0, BASE + 0.95, ox + 1.93, 0.04, BASE + 1.25, M["frame"])
        elif mod["front"] == "doors":
            for a, b in ((0.0, 0.55), (2.45, 3.0)):
                box(ox + a, 0, BASE, ox + b, T, top, M["dark"], 0)
                slats(ox + a, ox + b, 0, BASE, top, M["dark"], step=0.12, w=0.07)
            box(ox + 0.55, 0, BASE + 2.3, ox + 2.45, T, top, M["dark"], 0)
            for hinge, sign in ((ox + 0.55, -1), (ox + 2.45, 1)):
                leaf = box(-0.95 if sign > 0 else 0, -0.025, BASE, 0 if sign > 0 else 0.95, 0.025, BASE + 2.3, M["slat"])
                leaf.location = (hinge, -0.03, 0)
                leaf.rotation_euler.z = math.radians(112) * sign
        elif mod["front"] == "solid":
            box(ox, 0, BASE, ox + 3, T, top, M["dark"], 0)
            slats(ox + 0.05, ox + 2.95, 0, BASE, top, M["dark"], step=0.12, w=0.07)
            box(ox + 0.45, -0.05, BASE, ox + 1.38, -0.025, BASE + 2.15, M["slat"])
            box(ox + 1.25, -0.08, BASE + 1.0, ox + 1.29, -0.05, BASE + 1.15, M["frame"])
        # glazed wall between a glazed room and an open terrace
        if i and {mods[i - 1]["front"], mod["front"]} == {"glass", "open"}:
            for fy in (0.12, 1.0, 1.9, 2.74):
                box(ox - 0.03, fy, BASE, ox + 0.03, fy + 0.06, top, M["frame"])
            box(ox - 0.004, 0.12, BASE, ox + 0.004, 2.8, top, glass(), 0)
        # closed module next to an open one: a clad wall, on the closed side
        if i and "open" in (mods[i - 1]["front"], mod["front"]) and {"solid", "doors"} & {mods[i - 1]["front"], mod["front"]}:
            a = ox if walled else ox - T
            box(a, 0, BASE, a + T, 3, top, M["dark"], 0)
            face = a if walled else a + T + 0.025
            slats(0.02, 2.98, face, BASE, top, M["dark"], step=0.12, w=0.07, axis="y")
        if mod.get("wallWest"):
            box(ox - 0.06, 0.12, BASE, ox + 0.06, 3 - T, top, M["back"], 0)
        # divider between two enclosed modules
        if i and mods[i - 1]["front"] != "open" and walled and (mod["front"] != mods[i - 1]["front"] or mod["type"] != mods[i - 1]["type"]):
            if mod["front"] == "solid" or mods[i - 1]["front"] == "solid":
                box(ox - 0.06, T, BASE, ox + 0.06, 3 - T, top, M["back"], 0)
    # end walls (timber inside, dark cladding outside); open ends get posts
    for side, ox, mod in ((0, 0.0, mods[0]), (1, W - T, mods[-1])):
        if mod["front"] == "open":
            px = 0.0 if side == 0 else W - 0.1
            for py in (0.02, 2.88):
                box(px, py, BASE, px + 0.1, py + 0.1, top, M["frame"])
            continue
        box(ox, 0, BASE, ox + T, 3, top, M["dark"], 0)
        if side == 0:
            slats(0.02, 2.98, 0.0, BASE, top, M["dark"], step=0.12, w=0.07, axis="y")
            slats(0.1, 2.8, T + 0.025, BASE, top - 0.05, M["slat"], axis="y")
        else:
            slats(0.1, 2.8, W - T, BASE, top - 0.05, M["slat"], axis="y")
            slats(0.02, 2.98, W + 0.025, BASE, top, M["dark"], step=0.12, w=0.07, axis="y")
    y0, y1 = (0.0 if behind else -0.35), (3.0 if covered else 3.12)
    box(-0.12, y0, top, W + 0.12, y1, top + 0.22, M["roof"], 0 if behind or covered else 0.015)
    box(-0.15, y0 - (0 if behind else 0.03), top + 0.22, W + 0.15, y1 + (0 if covered else 0.03), top + 0.25, M["frame"])
    return W


def buildings(mods, cols, M):
    """Rows from north to south; the last one is the entry side, where the camera stands."""
    rows = [mods[i:i + cols] for i in range(0, len(mods), cols)]
    for k, row in enumerate(rows):
        before = set(bpy.data.objects)
        building(row, M, behind=k < len(rows) - 1, covered=k > 0)
        for o in set(bpy.data.objects) - before:
            if o.parent is None:
                o.location.y += 3.0 * (len(rows) - 1 - k)
    return cols * 3.0, len(rows) * 3.0


def leaf_clump(name, color, n=1100, leaf=0.045):
    me = bpy.data.meshes.new(name)
    v, f = [], []
    for i in range(n):
        while True:
            p = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
            if p.length <= 1:
                break
        a = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))).normalized()
        b = a.orthogonal().normalized()
        k = len(v)
        v += [p + a * leaf * 1.6, p + b * leaf, p - a * leaf * 1.6, p - b * leaf]
        f.append((k, k + 1, k + 2, k + 3))
    me.from_pydata(v, [], f)
    m = mat(name, color, 0.7)
    m.node_tree.nodes["Principled BSDF"].inputs["Subsurface Weight"].default_value = 0.0
    me.materials.append(m)
    return me


def put(me, loc, scale, rz=None):
    o = bpy.data.objects.new("leaf", me)
    o.location, o.scale = loc, scale
    o.rotation_euler = (0, 0, random.uniform(0, 6.28) if rz is None else rz)
    bpy.context.collection.objects.link(o)


def garden(W, D, M):
    back = D - 3.0  # plants behind the house move with its depth
    box(-40, -30, -0.2, W + 40, 60, 0.0, M["grass"], 0)
    box(-0.7, -1.0, 0.0, W + 0.7, D + 0.7, 0.015, M["gravel"], 0)
    for i in range(9):
        t = i / 8
        x = W * 0.38 - 2.4 * t * t + random.uniform(-0.05, 0.05)
        y = -1.35 - i * 0.62
        box(x - 0.5, y - 0.22, 0.0, x + 0.5, y + 0.22, 0.03, M["stone"], 0.02)
    greens = [(0.030, 0.085, 0.015), (0.075, 0.145, 0.022), (0.140, 0.170, 0.030), (0.050, 0.105, 0.035)]
    clumps = [leaf_clump("lc%d" % i, c) for i, c in enumerate(greens)]
    petals = leaf_clump("petal", (0.75, 0.62, 0.70), 140, 0.035)
    blade = leaf_clump("blade", (0.42, 0.30, 0.12), 380, 0.03)
    for _ in range(70):
        x = random.uniform(-14, W + 14)
        y = random.uniform(8.5, 22) + back
        h = random.uniform(1.6, 3.6)
        for j in range(5):
            put(random.choice(clumps), (x + random.uniform(-1, 1), y + random.uniform(-1, 1), 0.8 + j * h * 0.42),
                (h * 0.62, h * 0.62, h * 0.55))
    for _ in range(150):
        x = random.uniform(-9, W + 9)
        y = random.uniform(4.6, 7.8) + back
        s = random.uniform(0.35, 0.85)
        put(random.choice(clumps), (x, y, s * 0.6), (s, s, s * 0.85))
        if random.random() < 0.25:
            put(petals, (x, y - s * 0.4, s * 1.1), (s * 0.7, s * 0.7, s * 0.35))
    for side in (-1, 1):
        cx = -2.1 if side < 0 else W + 2.1
        for _ in range(26):
            x = cx + random.uniform(-0.9, 0.9) + side * random.uniform(0, 1.2)
            y = random.uniform(-0.4, 4.4 + back)
            s = random.uniform(0.22, 0.55)
            put(random.choice(clumps + [blade]), (x, y, s * 0.55), (s, s, s * (1.3 if random.random() < 0.3 else 0.8)))
    # lawn tufts in the foreground
    tuft = leaf_clump("tuft", (0.07, 0.14, 0.02), 60, 0.09)
    for _ in range(2600):
        x = random.uniform(-7, W + 7)
        y = random.uniform(-9, -1.05)
        if abs(x - (W * 0.38 - 2.4 * ((-1.35 - y) / 4.96) ** 2)) < 0.65:
            continue
        s = random.uniform(0.05, 0.11)
        put(tuft, (x, y, 0.02), (s, s, s * 0.55))


# camera angle per scene (degrees; negative = from the west side). A single module
# seen from the left hides what stands on its west wall, so some look from the right.
AZIMUTH = {"music-room": 8, "craft-workshop": 21, "library": -15, "playroom": 21, "garden-storage": 20,
           "lounge-kitchen-terrace": -24, "office-gym-bath": -17}


def sky_and_camera(W, D, slug):
    sc = bpy.context.scene
    world = bpy.data.worlds.new("w")
    sc.world = world
    world.use_nodes = True
    nt = world.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.80, 0.50, 0.28, 1)
    e[1].position, e[1].color = 0.5, (0.16, 0.24, 0.38, 1)
    mid = ramp.color_ramp.elements.new(0.16)
    mid.color = (0.70, 0.58, 0.52, 1)
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    bg = nt.nodes["Background"]
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.95
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.color, sun.angle = 3.8, (1.0, 0.68, 0.40), math.radians(2)
    so = bpy.data.objects.new("sun", sun)
    so.rotation_euler = (math.radians(70), 0, math.radians(-52))
    sc.collection.objects.link(so)

    cam = bpy.data.cameras.new("c")
    cam.lens = 57
    co = bpy.data.objects.new("c", cam)
    target = Vector((W / 2, 1.0, 1.35))
    # long rows and the 2 x 2 block need a little more room on the sides
    dist = 6.2 + W * 1.12 + max(0.0, W - 6.0) * 0.28 + (D - 3.0) * 0.5
    az = math.radians(AZIMUTH.get(slug, -27))
    co.location = (target.x + dist * math.sin(az), target.y - dist * math.cos(az), 2.55)
    co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.use_dof = True
    cam.dof.focus_distance = (target - co.location).length - 1.0
    cam.dof.aperture_fstop = 1.1
    if HERO:
        cam.lens = 46
        cam.shift_x = -0.17
    sc.collection.objects.link(co)
    sc.camera = co


def render(path):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                sc.cycles.device = "GPU"
                break
        except TypeError:
            continue
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.transparent_max_bounces = 16
    sc.render.resolution_x, sc.render.resolution_y = (2000, 1100) if HERO else (1600, 1200)
    sc.render.resolution_percentage = SCALE
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.85
    sc.render.image_settings.file_format = "PNG" if PNG else "JPEG"
    sc.render.image_settings.quality = 82
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("RENDERED", path, sc.cycles.device)


for scene in json.load(open(SCENES, encoding="utf-8")):
    if ONLY and scene["slug"] not in ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(sum(map(ord, scene["slug"])))
    M = mats()
    W, D = buildings(scene["modules"], scene["cols"], M)
    garden(W, D, M)
    sky_and_camera(W, D, scene["slug"])
    render(os.path.join(OUT, ("hero" if HERO else scene["slug"]) + (".png" if PNG else ".jpg")))
