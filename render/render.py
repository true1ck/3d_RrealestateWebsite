"""Path-traced stills for the tour, rendered with Blender Cycles.

    pip install bpy
    python3 render.py sky-home lobby --preview     # quick check
    python3 render.py                              # everything, full quality
"""
import math, os, random, sys
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, 'assets')
OUT = os.path.join(HERE, '..', 'public', 'media')
PREVIEW = '--preview' in sys.argv


# ---------------------------------------------------------------- materials
def material(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, emit=None, strength=0.0,
             glass=False, ior=1.45, sheen=0.0, bump=0.0, bump_scale=60.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['IOR'].default_value = ior
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Coat Weight'].default_value = coat
    if glass:
        b.inputs['Transmission Weight'].default_value = 1.0
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    if bump:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = bump_scale
        noise.inputs['Detail'].default_value = 8
        bn = nt.nodes.new('ShaderNodeBump')
        bn.inputs['Strength'].default_value = bump
        bn.inputs['Distance'].default_value = 0.02
        nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
        nt.links.new(noise.outputs['Fac'], bn.inputs['Height'])
        nt.links.new(bn.outputs['Normal'], b.inputs['Normal'])
    return m


def marble(name, base, vein, rough=0.06, scale=0.55, tile=1.2):
    """Veined stone with thin grout joints."""
    m = material(name, base, rough, coat=0.3)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 10
    noise.inputs['Distortion'].default_value = 1.6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.455, (*base, 1)
    els[1].position, els[1].color = 0.5, (*vein, 1)
    e = els.new(0.545)
    e.color = (*base, 1)
    brick = nt.nodes.new('ShaderNodeTexBrick')
    brick.offset = 0
    brick.inputs['Scale'].default_value = 1
    brick.inputs['Brick Width'].default_value = tile
    brick.inputs['Row Height'].default_value = tile
    brick.inputs['Mortar Size'].default_value = 0.002
    brick.inputs['Color1'].default_value = brick.inputs['Color2'].default_value = (1, 1, 1, 1)
    brick.inputs['Mortar'].default_value = (0.35, 0.33, 0.3, 1)
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    nt.links.new(geo.outputs['Position'], noise.inputs['Vector'])
    nt.links.new(geo.outputs['Position'], brick.inputs['Vector'])
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], mix.inputs['A'])
    nt.links.new(brick.outputs['Color'], mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    return m


def timber(name, scale=0.6, tint=(1, 1, 1), rough_mul=1.0, rotate=0.0):
    """Photographed hardwood (three.js examples), box-projected in world space."""
    m = material(name)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale,) * 3
    mp.inputs['Rotation'].default_value = (0, 0, rotate)
    nt.links.new(geo.outputs['Position'], mp.inputs['Vector'])

    def tex(kind, linear):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(ASSETS, f'hardwood2_{kind}.jpg'), check_existing=True)
        if linear:
            t.image.colorspace_settings.name = 'Non-Color'
        t.projection, t.projection_blend = 'BOX', 0.2
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t

    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    mix.inputs['B'].default_value = (*tint, 1)
    nt.links.new(tex('diffuse', False).outputs['Color'], mix.inputs['A'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['To Min'].default_value = 0.12 * rough_mul
    mr.inputs['To Max'].default_value = 0.45 * rough_mul
    nt.links.new(tex('roughness', True).outputs['Color'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], b.inputs['Roughness'])
    bn = nt.nodes.new('ShaderNodeBump')
    bn.inputs['Strength'].default_value = 0.25
    bn.inputs['Distance'].default_value = 0.01
    nt.links.new(tex('bump', True).outputs['Color'], bn.inputs['Height'])
    nt.links.new(bn.outputs['Normal'], b.inputs['Normal'])
    return m


def pbr(name, asset, scale=0.5, tint=(1, 1, 1), rough_add=0.0, bump=0.6, sheen=0.0, rotate=0.0):
    """Scanned Poly Haven material, box-projected in world space."""
    m = material(name, sheen=sheen)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale,) * 3
    mp.inputs['Rotation'].default_value = (0, 0, rotate)
    nt.links.new(geo.outputs['Position'], mp.inputs['Vector'])

    def tex(kind, linear):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(ASSETS, 'ph', 'textures', f'{asset}_{kind}.jpg'), check_existing=True)
        if linear:
            t.image.colorspace_settings.name = 'Non-Color'
        t.projection, t.projection_blend = 'BOX', 0.2
        nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t.outputs['Color']

    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1
    mix.inputs['B'].default_value = (*tint, 1)
    nt.links.new(tex('diff', False), mix.inputs['A'])
    nt.links.new(mix.outputs['Result'], b.inputs['Base Color'])
    add = nt.nodes.new('ShaderNodeMath')
    add.inputs[1].default_value = rough_add
    nt.links.new(tex('rough', True), add.inputs[0])
    nt.links.new(add.outputs[0], b.inputs['Roughness'])
    bn = nt.nodes.new('ShaderNodeBump')  # height from the roughness map keeps box projection seam-free
    bn.inputs['Strength'].default_value = bump * 0.4
    bn.inputs['Distance'].default_value = 0.012
    nt.links.new(tex('diff', False), bn.inputs['Height'])
    nt.links.new(bn.outputs['Normal'], b.inputs['Normal'])
    return m


def haze(m, distance=850.0, color=(0.3, 0.2, 0.3)):
    """Aerial perspective: far surfaces fade into the dusk horizon."""
    nt = m.node_tree
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    surface = out.inputs['Surface'].links[0].from_socket
    cam = nt.nodes.new('ShaderNodeCameraData')
    fac = nt.nodes.new('ShaderNodeMapRange')
    fac.inputs['From Min'].default_value = 90
    fac.inputs['From Max'].default_value = distance
    fac.inputs['To Max'].default_value = 0.92
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*color, 1)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(cam.outputs['View Distance'], fac.inputs['Value'])
    nt.links.new(fac.outputs['Result'], mix.inputs['Fac'])
    nt.links.new(surface, mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m


def scan(name, loc, rot=0.0, scale=1.0, only=None):
    """Place a Poly Haven model. `only` keeps one variant from a multi-plant file."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, 'ph', 'models', name, f'{name}.gltf'))
    new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    if only is not None:
        meshes = sorted((o for o in new if o.type == 'MESH'), key=lambda o: -o.dimensions.z)
        keep = meshes[only % len(meshes)]
        for o in meshes:
            if o is not keep:
                new.remove(o)
                bpy.data.objects.remove(o)
        keep.location.x = keep.location.y = 0
    root = link(bpy.data.objects.new(name + '_root', None))
    for o in new:
        if o.parent not in new:
            o.parent = root
    root.location, root.rotation_euler.z, root.scale = loc, rot, (scale,) * 3
    return root


def reupholster(root, mat):
    for o in root.children_recursive:
        if o.type == 'MESH' and 'fabric' in o.name.lower():
            o.data.materials.clear()
            o.data.materials.append(mat)


def thin_glass(name, tint=(0.92, 0.96, 0.97), mirror=0.06):
    """Architectural glazing: see-through with a fresnel reflection, no refraction noise."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = (*tint, 1)
    gl = nt.nodes.new('ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.004
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.12
    add = nt.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = 0.5
    add.inputs[2].default_value = mirror
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lw.outputs['Fresnel'], add.inputs[0])
    nt.links.new(add.outputs[0], mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return m


# ---------------------------------------------------------------- geometry
def link(obj):
    bpy.context.collection.objects.link(obj)
    return obj


def mesh_obj(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return link(bpy.data.objects.new(name, me))


def box(size, loc, mat, bevel=0.008, rot=0.0, segments=2):
    x, y, z = (s / 2 for s in size)
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh_obj('box', v, f, mat)
    o.location, o.rotation_euler.z = loc, rot
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.width, mod.segments = min(bevel, min(size) * 0.45), segments
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def cushion(size, loc, mat, rot=0.0):
    return box(size, loc, mat, bevel=min(size) * 0.42, rot=rot, segments=5)


def prism(points, z, h, mat, bevel=0.01):
    n = len(points)
    v = [(x, y, z) for x, y in points] + [(x, y, z + h) for x, y in points]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    f += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    o = mesh_obj('prism', v, f, mat)
    if bevel:
        mod = o.modifiers.new('bevel', 'BEVEL')
        mod.width, mod.segments, mod.limit_method = bevel, 2, 'ANGLE'
    return o


def cyl(r, h, loc, mat, r2=None, seg=48):
    r2 = r if r2 is None else r2
    v, f = [], []
    for i in range(seg):
        a = i / seg * math.tau
        v += [(r * math.cos(a), r * math.sin(a), 0), (r2 * math.cos(a), r2 * math.sin(a), h)]
    for i in range(seg):
        j = (i + 1) % seg
        f.append((i * 2, j * 2, j * 2 + 1, i * 2 + 1))
    f += [tuple(range(0, seg * 2, 2))[::-1], tuple(range(1, seg * 2, 2))]
    o = mesh_obj('cyl', v, f, mat)
    o.location = loc
    mod = o.modifiers.new('bevel', 'BEVEL')
    mod.width, mod.segments, mod.limit_method = 0.006, 2, 'ANGLE'
    return o


def torus(r, t, loc, mat):
    nu, nv = 128, 12
    v = [((r + t * math.cos(j / nv * math.tau)) * math.cos(i / nu * math.tau),
          (r + t * math.cos(j / nv * math.tau)) * math.sin(i / nu * math.tau),
          t * math.sin(j / nv * math.tau)) for i in range(nu) for j in range(nv)]
    f = [(i * nv + j, ((i + 1) % nu) * nv + j, ((i + 1) % nu) * nv + (j + 1) % nv, i * nv + (j + 1) % nv)
         for i in range(nu) for j in range(nv)]
    o = mesh_obj('torus', v, f, mat, smooth=True)
    o.location = loc
    return o


def model(name, loc, rot=0.0, scale=1.0):
    """Import a glTF asset and stand it on `loc`."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, name + '.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    for o in [o for o in new if o.name.lower().startswith('firefly')]:
        new.remove(o)
        bpy.data.objects.remove(o)
    root = link(bpy.data.objects.new(name + '_root', None))
    for o in new:
        if o.parent not in new:
            o.parent = root
    root.location, root.rotation_euler.z, root.scale = loc, rot, (scale,) * 3
    return root


def area(loc, energy, size, color=(1, 0.78, 0.55), rot=(0, 0, 0), size_y=None):
    l = bpy.data.lights.new('area', 'AREA')
    l.energy, l.color, l.size = energy, color, size
    if size_y:
        l.shape, l.size_y = 'RECTANGLE', size_y
    o = link(bpy.data.objects.new('area', l))
    o.location, o.rotation_euler = loc, rot
    o.visible_camera = o.visible_glossy = False
    return o


def point(loc, energy, color=(1, 0.72, 0.45), radius=0.08):
    l = bpy.data.lights.new('point', 'POINT')
    l.energy, l.color, l.shadow_soft_size = energy, color, radius
    o = link(bpy.data.objects.new('point', l))
    o.location = loc
    return o


# ---------------------------------------------------------------- sky and city
def dusk_sky(strength=1.0, sun_azimuth=0.9):
    """Blue-hour gradient with an after-glow around the set sun and soft cloud streaks."""
    w = bpy.data.worlds.new('dusk')
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    new = nt.nodes.new
    tc = new('ShaderNodeTexCoord')
    sep = new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])

    def ramp(stops, src):
        r = new('ShaderNodeValToRGB')
        els = r.color_ramp.elements
        while len(els) < len(stops):
            els.new(0.5)
        for el, (p, c) in zip(els, stops):
            el.position, el.color = p, (*c, 1)
        nt.links.new(src, r.inputs['Fac'])
        return r.outputs['Color']

    cool = ramp([(0.0, (0.16, 0.14, 0.2)), (0.06, (0.19, 0.23, 0.4)), (0.25, (0.07, 0.14, 0.34)), (0.8, (0.012, 0.03, 0.11))], sep.outputs['Z'])
    warm = ramp([(0.0, (1.0, 0.27, 0.07)), (0.07, (0.95, 0.42, 0.2)), (0.22, (0.25, 0.2, 0.38)), (0.8, (0.012, 0.03, 0.11))], sep.outputs['Z'])
    dot = new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = (math.cos(sun_azimuth), math.sin(sun_azimuth), 0)
    nt.links.new(tc.outputs['Generated'], dot.inputs[0])
    towards = new('ShaderNodeMapRange')
    towards.inputs['From Min'].default_value = -0.1
    towards.inputs['From Max'].default_value = 1.0
    nt.links.new(dot.outputs['Value'], towards.inputs['Value'])
    mix = new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(towards.outputs['Result'], mix.inputs['Factor'])
    nt.links.new(cool, mix.inputs['A'])
    nt.links.new(warm, mix.inputs['B'])
    mp = new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.2, 1.2, 9)
    nt.links.new(tc.outputs['Generated'], mp.inputs[0])
    noise = new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 2.2
    noise.inputs['Detail'].default_value = 9
    noise.inputs['Roughness'].default_value = 0.62
    nt.links.new(mp.outputs[0], noise.inputs['Vector'])
    cloud = ramp([(0.5, (0, 0, 0)), (0.72, (1, 1, 1))], noise.outputs['Fac'])
    clouds = new('ShaderNodeMix')
    clouds.data_type, clouds.blend_type = 'RGBA', 'MULTIPLY'
    clouds.inputs['B'].default_value = (1.9, 1.35, 1.25, 1)
    nt.links.new(cloud, clouds.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], clouds.inputs['A'])
    bg = new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = strength
    out = new('ShaderNodeOutputWorld')
    nt.links.new(clouds.outputs['Result'], bg.inputs['Color'])
    nt.links.new(bg.outputs[0], out.inputs['Surface'])


def window_material(name, wall, lit=0.34, cell=(1.6, 3.2)):
    """Building skin: a grid of rooms, a random share of them lit."""
    m = material(name, wall, 0.25, 0.4)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    new = nt.nodes.new

    def math_node(op, a, v=None):
        n = new('ShaderNodeMath')
        n.operation = op
        for i, x in enumerate((a, v)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                nt.links.new(x, n.inputs[i])
        return n.outputs[0]

    geo = new('ShaderNodeNewGeometry')
    sep = new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], sep.inputs[0])
    u = math_node('DIVIDE', math_node('ADD', sep.outputs['X'], sep.outputs['Y']), cell[0])
    v = math_node('DIVIDE', sep.outputs['Z'], cell[1])
    comb = new('ShaderNodeCombineXYZ')
    nt.links.new(math_node('FLOOR', u), comb.inputs[0])
    nt.links.new(math_node('FLOOR', v), comb.inputs[1])
    noise = new('ShaderNodeTexWhiteNoise')
    nt.links.new(comb.outputs[0], noise.inputs['Vector'])
    on = math_node('LESS_THAN', noise.outputs['Value'], lit)
    fu, fv = math_node('FRACT', u), math_node('FRACT', v)
    inside = math_node('MULTIPLY',
                       math_node('MULTIPLY', math_node('GREATER_THAN', fu, 0.12), math_node('LESS_THAN', fu, 0.88)),
                       math_node('MULTIPLY', math_node('GREATER_THAN', fv, 0.25), math_node('LESS_THAN', fv, 0.78)))
    strength = math_node('MULTIPLY', math_node('MULTIPLY', on, inside),
                         math_node('MULTIPLY', math_node('POWER', math_node('FRACT', math_node('MULTIPLY', noise.outputs['Value'], 37.0)), 2.0), 4.0))
    ramp = new('ShaderNodeValToRGB')
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (1.0, 0.45, 0.16, 1)
    els[1].position, els[1].color = 1.0, (0.55, 0.72, 1.0, 1)
    e = els.new(0.7)
    e.color = (1.0, 0.72, 0.42, 1)
    nt.links.new(math_node('FRACT', math_node('MULTIPLY', noise.outputs['Value'], 91.0)), ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Emission Color'])
    nt.links.new(strength, b.inputs['Emission Strength'])
    return m


def city(ground_z=0.0, inner=70, outer=900, max_h=60, seed=3):
    rnd = random.Random(seed)
    skins = [window_material(f'skin{i}', c, lit) for i, (c, lit) in enumerate(
        [((0.05, 0.07, 0.11), 0.3), ((0.12, 0.11, 0.12), 0.42), ((0.03, 0.05, 0.08), 0.22)])]
    roof = material('roof', (0.04, 0.045, 0.055), 0.8)
    street = material('street', (0.012, 0.012, 0.015), 0.7)
    lamp = material('streetlamp', (0, 0, 0), emit=(1.0, 0.55, 0.2), strength=9)
    for m in (*skins, roof, street, lamp):
        haze(m)
    box((outer * 2.4, outer * 2.4, 0.2), (0, 0, ground_z - 0.1), street, bevel=0)
    step = 30
    for gx in range(-outer, outer, step):
        for gy in range(-outer, outer, step):
            r = math.hypot(gx, gy)
            if r < inner or r > outer:
                continue
            for _ in range(5):  # streetlights along the blocks
                box((0.6, 0.6, 0.3), (gx - 14 + rnd.random() * 2, gy - 14 + rnd.random() * 30, ground_z + 0.3), lamp, bevel=0)
            if rnd.random() < 0.1:
                continue
            h = 5 + rnd.random() ** 2.6 * max_h
            w, d = 10 + rnd.random() * 11, 10 + rnd.random() * 11
            x, y = gx + rnd.random() * 4 - 2, gy + rnd.random() * 4 - 2
            skin = rnd.choice(skins)
            box((w, d, h), (x, y, ground_z + h / 2), skin, bevel=0)
            box((w * 0.96, d * 0.96, 0.6), (x, y, ground_z + h + 0.3), roof, bevel=0)
            if h > 25:
                box((w * 0.55, d * 0.55, h * 0.18), (x, y, ground_z + h * 1.09), skin, bevel=0)


# ---------------------------------------------------------------- camera and render
def camera(pos, look, lens=24, shift_y=0.0, level=True, fstop=None):
    cam = bpy.data.cameras.new('cam')
    cam.lens, cam.shift_y, cam.clip_end = lens, shift_y, 5000
    o = link(bpy.data.objects.new('cam', cam))
    o.location = pos
    d = Vector(look) - Vector(pos)
    if level:  # keep verticals straight, frame with lens shift
        d.z = 0
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    if fstop:
        cam.dof.use_dof = True
        cam.dof.focus_distance = (Vector(look) - Vector(pos)).length
        cam.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o


def render(name, exposure=0.0):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 24 if PREVIEW else 72
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = 0.05 if PREVIEW else 0.025
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 7
    s.cycles.transparent_max_bounces = 24
    s.cycles.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y = (640, 360) if PREVIEW else (1600, 900)
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'JPEG'
    s.render.image_settings.quality = 92
    s.render.filepath = os.path.join(HERE, 'preview' if PREVIEW else OUT, name + '.jpg')
    bpy.ops.render.render(write_still=True)
    print('RENDERED', s.render.filepath, flush=True)


# ---------------------------------------------------------------- scenes
def sky_home():
    """Level 24 living and dining room with curved glazing over the city."""
    dusk_sky(1.3, sun_azimuth=1.15)
    city(ground_z=-78, inner=55, max_h=55)
    floor = pbr('floor', 'herringbone_parquet', 0.42, (0.9, 0.85, 0.8), rough_add=-0.18)
    plaster = material('plaster', (0.78, 0.74, 0.68), 0.85, bump=0.05)
    bronze = material('bronze', (0.3, 0.19, 0.1), 0.28, 1.0)
    black = material('black', (0.012, 0.012, 0.013), 0.35, 0.8)
    linen = pbr('linen', 'rough_linen', 2.2, (0.82, 0.68, 0.5), sheen=0.6)
    rug = pbr('rug', 'poly_wool_herringbone', 1.1, (1.0, 0.92, 0.82), bump=1.0, sheen=0.7)
    cove = material('cove', (0, 0, 0), emit=(1.0, 0.62, 0.32), strength=14)
    stone = pbr('stone', 'marble_01', 0.7, rough_add=-0.1, bump=0.05)

    R, cx, cy = 9.0, 0.0, -3.0  # glazing arc
    arc = lambda a, r=R: (cx + r * math.sin(a), cy + r * math.cos(a))
    a0, a1, n = -1.25, 1.25, 14
    edge = [arc(a0 + (a1 - a0) * i / 40) for i in range(41)]
    outline = edge + [(edge[-1][0], -6), (edge[0][0], -6)]
    prism(outline, -0.3, 0.3, floor, bevel=0)
    prism(outline, 3.15, 0.35, plaster)
    pane = thin_glass('pane', mirror=0.035)
    for i in range(n):
        a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        p, q = arc(a), arc(b)
        mesh_obj('pane', [(*p, 0), (*q, 0), (*q, 3.15), (*p, 3.15)], [(0, 1, 2, 3)], pane)
        box((0.05, 0.09, 3.15), (*p, 1.575), black, rot=-a)
        mid = arc((a + b) / 2)
        length = math.dist(p, q)
        for z in (0.03, 3.12):
            box((length, 0.09, 0.06), (*mid, z), black, rot=-(a + b) / 2)
        box((length, 0.04, 0.02), (*arc((a + b) / 2, R - 0.32), 3.142), cove, bevel=0, rot=-(a + b) / 2)
        # balcony slab, warm strip and glass rail beyond the glazing
        box((length * 1.25, 1.4, 0.3), (*arc((a + b) / 2, R + 0.72), -0.17), plaster, rot=-(a + b) / 2)
        rail = arc((a + b) / 2, R + 1.36)
        box((length * 1.16, 0.02, 1.0), (*rail, 0.5), pane, bevel=0, rot=-(a + b) / 2)
        box((length * 1.16, 0.06, 0.05), (*rail, 1.03), bronze, rot=-(a + b) / 2)
    for x in (-8.7, 8.7):
        box((0.4, 9, 3.2), (x, -1.5, 1.6), plaster)

    box((5.2, 3.4, 0.025), (-0.5, 2.2, 0.012), rug, bevel=0.012)
    # sofas facing each other across a stone table
    model('GlamVelvetSofa', (-2.4, 2.35, 0.025), rot=math.pi / 2, scale=1.18)
    reupholster(model('GlamVelvetSofa', (0.05, 0.65, 0.025), scale=1.3), linen)
    scan('mid_century_lounge_chair', (2.45, 2.0, 0.025), rot=-math.pi / 2 - 0.35, scale=0.92)
    cyl(0.62, 0.07, (0.15, 2.35, 0.34), stone)
    cyl(0.34, 0.34, (0.15, 2.35, 0.02), bronze, r2=0.22)
    model('GlassVaseFlowers', (0.0, 2.45, 0.41), scale=1.5)
    model('GlassHurricaneCandleHolder', (0.45, 2.2, 0.41), scale=0.9)
    point((0.45, 2.2, 0.55), 3, radius=0.02)
    for i, (w, h) in enumerate(((0.34, 0.04), (0.3, 0.035))):
        box((w, 0.24, h), (-0.2, 2.1, 0.43 + i * 0.038), material(f'book{i}', (0.05 + i * 0.3, 0.06 + i * 0.2, 0.09 + i * 0.1), 0.6), rot=0.3 + i * 0.2)
    # dining
    cyl(0.95, 0.05, (3.9, 2.9, 0.73), stone)
    cyl(0.42, 0.73, (3.9, 2.9, 0), bronze, r2=0.11)
    for k in range(5):
        a = k / 5 * math.tau + 0.5
        model('SheenChair', (3.9 + 1.25 * math.cos(a), 2.9 + 1.25 * math.sin(a), 0), rot=a - math.pi / 2, scale=1.12)
    for z, r in ((2.25, 0.62), (2.42, 0.38)):
        torus(r, 0.014, (3.9, 2.9, z), cove)
    cyl(0.004, 0.75, (4.52, 2.9, 2.25), black)
    model('GlassVaseFlowers', (3.9, 2.9, 0.78), scale=1.8)
    # floor lamp, console and planting
    cyl(0.18, 0.025, (-3.6, 3.6, 0), black)
    cyl(0.012, 1.5, (-3.6, 3.6, 0), bronze)
    cyl(0.24, 0.32, (-3.6, 3.6, 1.42), material('shade', (0.8, 0.66, 0.45), 0.9, emit=(1.0, 0.6, 0.3), strength=2.6), r2=0.17)
    scan('potted_plant_01', (-4.5, 3.3, 0), scale=1.5)
    scan('pachira_aquatica_01', (-5.7, 1.9, 0), scale=1.2, only=0)
    scan('potted_plant_02', (5.6, 1.4, 0), rot=2.1, scale=1.6)
    scan('modern_wooden_cabinet', (-6.6, 2.0, 0), rot=math.pi / 2)
    area((0, 1.2, 3.1), 70, 4.0, size_y=2.5)
    area((0, -4.5, 2.4), 55, 3.0, color=(1, 0.86, 0.72), rot=(math.radians(80), 0, 0))
    camera((0.9, -3.4, 1.42), (0.1, 3.0, 1.42), lens=23, shift_y=-0.015)
    render('sky-home', exposure=0.1)


def lobby():
    """Double-height arrival hall."""
    dusk_sky(1.0)
    city(ground_z=-0.3, inner=45, max_h=45)
    floor = pbr('floor', 'marble_01', 0.35, (1.0, 0.95, 0.86), rough_add=-0.2, bump=0.03)
    wall = pbr('wall', 'brown_planks_07', 0.55, (1.0, 0.82, 0.68))
    plaster = material('plaster', (0.7, 0.65, 0.57), 0.8, bump=0.06)
    bronze = material('bronze', (0.36, 0.23, 0.11), 0.24, 1.0)
    black = material('black', (0.012, 0.012, 0.013), 0.3, 0.8)
    glow = material('glow', (0, 0, 0), emit=(1.0, 0.6, 0.28), strength=9)
    soft_glow = material('soft', (0, 0, 0), emit=(1.0, 0.66, 0.36), strength=4)
    desk_stone = marble('desk', (0.07, 0.055, 0.045), (0.45, 0.3, 0.16), scale=1.4, tile=9)
    linen = pbr('linen', 'rough_linen', 2.2, (0.8, 0.66, 0.48), sheen=0.6)

    box((24, 20, 0.3), (0, 2, -0.15), floor, bevel=0)
    box((24, 20, 0.3), (0, 2, 6.55), plaster, bevel=0)
    box((11, 0.3, 6.4), (0.5, 9, 3.2), wall, bevel=0)
    for i in range(31):  # timber fins with concealed light between them
        x = -4.9 + i * 0.36
        box((0.09, 0.14, 6.4), (x, 8.78, 3.2), wall, bevel=0.012)
        if i % 4 == 2:
            box((0.025, 0.02, 5.8), (x + 0.18, 8.845, 3.1), glow, bevel=0)
    box((4.6, 1.0, 1.08), (0.5, 6.6, 0.58), desk_stone, bevel=0.03)
    box((4.75, 1.12, 0.07), (0.5, 6.6, 1.15), floor, bevel=0.012)
    box((4.4, 0.05, 0.04), (0.5, 6.12, 0.06), glow, bevel=0)
    for x in (-0.9, 1.9):
        model('AnisotropyBarnLamp', (x, 6.6, 1.39), rot=math.pi, scale=1.3)
    pane = thin_glass('pane')
    for side in (-1, 1):  # glazed side walls
        for k in range(9):
            y = -7 + k * 2.0
            box((0.08, 0.1, 6.4), (side * 9.5, y, 3.2), black)
            if k < 8:
                mesh_obj('g', [(side * 9.5, y, 0), (side * 9.5, y + 2, 0), (side * 9.5, y + 2, 6.4), (side * 9.5, y, 6.4)], [(0, 1, 2, 3)], pane)
    for x, y in ((-6.2, 5.6), (7.2, 5.6), (-6.2, -0.5), (7.2, -0.5)):
        cyl(0.42, 6.4, (x, y, 0), plaster)
        cyl(0.47, 0.12, (x, y, 0), bronze)
        torus(0.5, 0.012, (x, y, 0.13), glow)
    for r, z, x, y in ((1.9, 5.0, 0.3, 3.4), (1.25, 4.35, 1.1, 3.0), (0.75, 3.95, -0.4, 3.8)):
        torus(r, 0.028, (x, y, z), soft_glow)
        torus(r, 0.042, (x, y, z + 0.03), bronze)
        for a in (0.4, 2.5, 4.6):
            cyl(0.004, 6.4 - z, (x + r * math.cos(a), y + r * math.sin(a), z), black)
    for z in (6.38,):
        for x in (-7.8, 8.6):
            box((0.06, 15, 0.02), (x, 2, z), glow, bevel=0)
    rug = pbr('rug', 'poly_wool_herringbone', 1.1, (0.6, 0.48, 0.38), bump=1.0, sheen=0.7)
    for side in (-1, 1):
        cx = side * 4.1 + 0.4
        box((3.4, 4.2, 0.02), (cx, 2.4, 0.01), rug)
        reupholster(model('GlamVelvetSofa', (cx + side * 1.0, 2.4, 0.02), rot=-side * math.pi / 2, scale=1.2), linen)
        for dy in (-0.75, 0.75):
            scan('mid_century_lounge_chair', (cx - side * 1.15, 2.4 + dy * 1.1, 0.02), rot=side * math.pi / 2, scale=0.9)
        cyl(0.55, 0.06, (cx, 2.4, 0.36), desk_stone)
        cyl(0.28, 0.36, (cx, 2.4, 0.02), bronze)
        model('GlassVaseFlowers', (cx, 2.4, 0.42), scale=1.7)
    for x in (-3.2, 4.2):
        cyl(0.38, 0.75, (x, 7.9, 0), desk_stone, r2=0.5)
        scan('potted_plant_01', (x, 7.9, 0.75), rot=x, scale=1.7)
        point((x, 7.3, 0.2), 8)
    area((0.5, 3, 6.3), 190, 5, size_y=5)
    area((0.5, 7.4, 6.3), 90, 7, size_y=0.6, rot=(math.radians(25), 0, 0))
    area((0, -6, 3.5), 80, 5, color=(0.85, 0.88, 1), rot=(math.radians(85), 0, 0))
    camera((0.5, -6.2, 1.65), (0.5, 8, 1.65), lens=22, shift_y=0.1)
    render('lobby', exposure=0.4)


def rooftop():
    """Infinity pool above the city."""
    dusk_sky(1.25, sun_azimuth=1.75)
    city(ground_z=-106, inner=55, max_h=75, seed=11)
    deck = pbr('deck', 'plank_flooring_02', 0.5, (0.8, 0.66, 0.55))
    coping = marble('coping', (0.6, 0.55, 0.47), (0.3, 0.24, 0.18), rough=0.25, scale=1.5, tile=1.0)
    tile = marble('tile', (0.03, 0.2, 0.22), (0.06, 0.3, 0.3), rough=0.15, tile=0.15)
    bronze = material('bronze', (0.3, 0.19, 0.09), 0.3, 1.0)
    linen = pbr('linen', 'rough_linen', 2.2, (1.3, 1.22, 1.08), sheen=0.5)
    glow = material('glow', (0, 0, 0), emit=(1.0, 0.6, 0.28), strength=10)
    aqua = material('aqua', (0, 0, 0), emit=(0.1, 0.75, 0.8), strength=5)
    water = material('water', (0.72, 0.93, 0.95), 0.015, glass=True, ior=1.333, bump=0.12, bump_scale=2.2)
    water.node_tree.nodes['Bump'].inputs['Distance'].default_value = 0.12

    # pool: x -3..7, y 0..15, far edge spills over the parapet
    for size, loc in (((6, 26, 0.5), (-6.15, 5, -0.25)), ((2.6, 26, 0.5), (8.45, 5, -0.25)), ((10.3, 8, 0.5), (2.0, -4.1, -0.25))):
        box(size, loc, deck, bevel=0)
    for x in (-3.15, 7.15):
        box((0.3, 15.1, 0.08), (x, 7.45, 0.01), coping)
    box((10.6, 0.3, 0.08), (2, -0.1, 0.01), coping)
    box((10, 15, 0.1), (2, 7.5, -1.35), tile, bevel=0)
    for x in (-3.05, 7.05):
        box((0.1, 15, 1.35), (x, 7.5, -0.66), tile, bevel=0)
    box((10, 0.1, 1.35), (2, 0.05, -0.66), tile, bevel=0)
    box((10, 0.14, 1.28), (2, 15.0, -0.7), tile)
    mesh_obj('water', [(-3, 0.1, -0.06), (7, 0.1, -0.06), (7, 15.05, -0.06), (-3, 15.05, -0.06)], [(0, 1, 2, 3)], water)
    for y in (2.5, 6.5, 10.5, 13.8):
        for x in (-2.96, 6.96):
            box((0.04, 0.5, 0.1), (x, y, -0.5), aqua, bevel=0)
            area((x * 0.93 + 0.14, y, -0.5), 12, 0.3, color=(0.15, 0.85, 0.9), rot=(0, math.radians(90 if x > 0 else -90), 0))
    # loungers
    for y in (1.6, 4.4, 7.2, 10.0):
        for dx in (-0.0,):
            box((2.0, 0.8, 0.1), (-4.8 + dx, y, 0.22), deck, bevel=0.02)
            for lx in (-5.65, -3.95):
                box((0.07, 0.72, 0.18), (lx, y, 0.09), bronze)
            cushion((1.35, 0.76, 0.15), (-4.5, y, 0.35), linen)
            back = cushion((0.75, 0.76, 0.15), (-5.42, y, 0.56), linen)
            back.rotation_euler.y = math.radians(38)
            cushion((0.24, 0.55, 0.14), (-5.58, y, 0.75), linen).rotation_euler.y = math.radians(38)
        cyl(0.24, 0.04, (-4.6, y + 1.4, 0.45), coping)
        cyl(0.03, 0.45, (-4.6, y + 1.4, 0), bronze)
        model('GlassHurricaneCandleHolder', (-4.6, y + 1.4, 0.49))
        point((-4.6, y + 1.4, 0.64), 6, radius=0.03)
    # parapet glass, pergola, planting
    pane = thin_glass('pane')
    for k in range(13):
        y = -5 + k * 1.75
        box((0.02, 1.7, 1.1), (-9.1, y, 0.55), pane, bevel=0)
    box((0.07, 24, 0.05), (-9.1, 5.5, 1.12), bronze)
    for y in (1.0, 5.0, 9.0):
        for x in (7.8, 9.6):
            box((0.14, 0.14, 3.0), (x, y, 1.5), bronze)
        box((2.1, 0.16, 0.16), (8.7, y, 3.05), bronze)
        box((1.8, 0.03, 0.02), (8.7, y, 2.96), glow, bevel=0)
    for y in (0.0, 4.0, 8.0, 12.0):
        box((1.1, 1.6, 0.5), (-8.3, y, 0.25), coping, bevel=0.03)
        for j in range(3):
            model('DiffuseTransmissionPlant', (-8.3, y - 0.45 + j * 0.45, 0.4), rot=j * 2.0 + y, scale=0.9 + (j % 2) * 0.35)
        point((-7.6, y, 0.15), 5)
    model('SheenWoodLeatherSofa', (8.6, 3.0, 0), rot=-math.pi / 2)
    cyl(0.45, 0.05, (7.9, 3.0, 0.4), coping)
    cyl(0.2, 0.4, (7.9, 3.0, 0), bronze)
    camera((-0.6, -5.2, 1.75), (1.0, 12, 1.75), lens=23, shift_y=-0.09)
    render('rooftop', exposure=0.15)


def superellipse(a, b, n=96):
    pts = []
    for i in range(n):
        t = i / n * math.tau
        c, s = math.cos(t), math.sin(t)
        pts.append((a * math.copysign(abs(c) ** 0.6, c), b * math.copysign(abs(s) ** 0.6, s)))
    return pts


def tower():
    """The 32-level building, with real rooms behind its glass."""
    rnd = random.Random(21)
    slab = material('slab', (0.62, 0.58, 0.52), 0.45, bump=0.04)
    bronze = material('bronze', (0.28, 0.18, 0.09), 0.32, 1.0)
    black = material('black', (0.015, 0.015, 0.018), 0.3, 0.8)
    core = material('core', (0.05, 0.045, 0.04), 0.8)
    strip = material('strip', (0, 0, 0), emit=(1.0, 0.58, 0.26), strength=7)
    pane = thin_glass('pane', tint=(0.72, 0.82, 0.9), mirror=0.16)
    rooms = [material(f'room{i}', (0.35, 0.28, 0.2), 0.9, emit=c, strength=s) for i, (c, s) in enumerate(
        [((1.0, 0.55, 0.22), 2.2), ((1.0, 0.66, 0.36), 1.2), ((1.0, 0.5, 0.2), 0.6), ((0.6, 0.75, 1.0), 0.5)])]
    dim = material('dim', (0.03, 0.035, 0.045), 0.6)
    curtain = material('curtain', (0.5, 0.42, 0.32), 0.9, emit=(1.0, 0.6, 0.3), strength=0.45)
    furn = material('furn', (0.06, 0.045, 0.035), 0.7)
    base, fh, levels = 7.4, 3.2, 31
    plate, glass_line, inner = superellipse(14, 9), superellipse(12.4, 7.5, 40), superellipse(12.25, 7.35, 40)
    for level in range(levels + 1):
        z = base + level * fh
        prism(plate, z - 0.34, 0.34, slab, bevel=0.04)
        for i in range(len(plate)):  # light strip under each slab edge
            p, q = Vector((*plate[i], 0)), Vector((*plate[(i + 1) % len(plate)], 0))
            m = (p + q) / 2
            box(((q - p).length, 0.03, 0.05), (m.x * 1.002, m.y * 1.002, z - 0.3), strip, bevel=0, rot=math.atan2(q.y - p.y, q.x - p.x))
        if level == levels:
            break
        h = fh - 0.34
        flat = None
        for i in range(40):
            p, q = Vector((*glass_line[i], 0)), Vector((*glass_line[(i + 1) % 40], 0))
            ang, length = math.atan2(q.y - p.y, q.x - p.x), (q - p).length
            mesh_obj('g', [(p.x, p.y, z), (q.x, q.y, z), (q.x, q.y, z + h), (p.x, p.y, z + h)], [(0, 1, 2, 3)], pane)
            box((0.07, 0.11, h), (p.x, p.y, z + h / 2), black, bevel=0, rot=ang)
            rp, rq = Vector((*plate[i * 96 // 40], 0)) * 0.985, Vector((*plate[((i + 1) * 96 // 40) % 96], 0)) * 0.985
            mesh_obj('rail', [(rp.x, rp.y, z), (rq.x, rq.y, z), (rq.x, rq.y, z + 1.05), (rp.x, rp.y, z + 1.05)], [(0, 1, 2, 3)], pane)
            box(((rq - rp).length, 0.05, 0.04), ((rp.x + rq.x) / 2, (rp.y + rq.y) / 2, z + 1.06), bronze, bevel=0, rot=math.atan2(rq.y - rp.y, rq.x - rp.x))
            if i % 3 == 0:  # one flat spans three bays
                flat = rnd.choice(rooms) if rnd.random() < 0.66 else dim
            # back wall of the room, set behind the glass
            bp, bq = p * 0.72, q * 0.72
            mesh_obj('room', [(bp.x, bp.y, z), (bq.x, bq.y, z), (bq.x, bq.y, z + h), (bp.x, bp.y, z + h)], [(0, 1, 2, 3)], flat)
            if i % 3 == 0:
                mesh_obj('party', [(bp.x, bp.y, z), (p.x * 0.99, p.y * 0.99, z), (p.x * 0.99, p.y * 0.99, z + h), (bp.x, bp.y, z + h)], [(0, 1, 2, 3)], core)
            if flat != dim:
                mid = (p + q) / 2
                if rnd.random() < 0.28:  # drawn curtain
                    box((length * (0.25 + rnd.random() * 0.5), 0.04, h * 0.98), (mid.x * 0.965, mid.y * 0.965, z + h / 2), curtain, bevel=0, rot=ang)
                if rnd.random() < 0.6:
                    box((0.6 + rnd.random(), 0.5, 0.5 + rnd.random() * 0.5), (mid.x * 0.85, mid.y * 0.85, z + 0.4), furn, bevel=0, rot=ang)
    top = base + levels * fh
    for x in (-9.6, -3.3, 3.3, 9.6):
        for y in (-9.15, 9.15):
            box((0.3, 0.55, top - base + 4.6), (x, y, base + (top - base + 4.6) / 2), bronze)
    for x in (-11, -5.5, 0, 5.5, 11):
        for y in (-7, 7):
            box((0.3, 0.3, 4.6), (x, y, top + 2.3), bronze)
        box((0.3, 14.3, 0.3), (x, 0, top + 4.6), bronze)
        box((0.07, 14, 0.04), (x, 0, top + 4.42), strip, bevel=0)
    # lobby and podium
    stone = marble('floor', (0.6, 0.53, 0.43), (0.24, 0.18, 0.12))
    box((28, 18, 0.3), (0, 0, 0.15), stone)
    lob = superellipse(12.6, 7.8, 36)
    for i in range(36):
        p, q = Vector((*lob[i], 0)), Vector((*lob[(i + 1) % 36], 0))
        mesh_obj('lg', [(p.x, p.y, 0.3), (q.x, q.y, 0.3), (q.x, q.y, base - 0.34), (p.x, p.y, base - 0.34)], [(0, 1, 2, 3)], pane)
        box((0.08, 0.1, base - 0.64), (p.x, p.y, (base - 0.64) / 2 + 0.3), black, bevel=0)
    box((9, 0.3, 6), (0, -4, 3.3), timber('lw', 0.5))
    for k in range(17):
        box((0.06, 0.04, 5.6), (-4.2 + k * 0.52, -4.18, 3.2), strip, bevel=0)
    for x in (-8.5, -3, 3, 8.5):
        cyl(0.45, base - 0.64, (x, -5.6, 0.3), slab)
        area((x * 0.8, -5.2, base - 0.5), 260, 1.2)
    box((11, 4.6, 0.3), (0, -10.6, 4.3), slab, bevel=0.05)
    box((10.6, 0.05, 0.06), (0, -12.88, 4.14), strip, bevel=0)
    for x in (-5, 5):
        cyl(0.09, 4.2, (x, -12.4, 0), bronze)
    for x in (-3, 0, 3):
        area((x, -11, 4.1), 90, 0.5)


def forecourt():
    paving = marble('paving', (0.09, 0.085, 0.085), (0.13, 0.12, 0.11), rough=0.16, tile=1.5)
    bronze = material('bz', (0.25, 0.16, 0.08), 0.35, 1.0)
    glow = material('bollard', (0, 0, 0), emit=(1.0, 0.6, 0.28), strength=14)
    planter = material('planter', (0.12, 0.11, 0.1), 0.7)
    box((64, 52, 0.12), (0, -6, 0.0), paving, bevel=0)
    for x in (-6.5, 6.5):
        for y in range(-30, -11, 3):
            cyl(0.07, 0.75, (x, y, 0.05), bronze)
            cyl(0.075, 0.07, (x, y, 0.8), glow)
    for x in (-10, 10):
        box((3.2, 18, 0.55), (x, -21, 0.3), planter, bevel=0.06)
        for k in range(16):
            model('DiffuseTransmissionPlant', (x + (k % 2) * 0.9 - 0.45, -29 + k * 1.1, 0.5), rot=k * 1.7, scale=1.5 + (k % 3) * 0.4)
        for y in (-28, -22, -16):
            point((x * 0.82, y, 0.25), 40)
    wet = material('pool', (0.01, 0.02, 0.03), 0.015, coat=1.0, bump=0.03, bump_scale=3)
    for x in (-3.8, 3.8):
        box((2.6, 14, 0.04), (x, -21, 0.08), wet, bevel=0)


def skyline():
    dusk_sky(1.0, sun_azimuth=1.95)
    city(ground_z=0, inner=75, max_h=62, seed=5)
    tower()
    forecourt()
    camera((-92, -168, 52), (-30, 0, 62), lens=30, shift_y=0.04)
    render('skyline', exposure=0.15)


def arrival():
    dusk_sky(1.0, sun_azimuth=1.95)
    city(ground_z=0, inner=75, max_h=62, seed=5)
    tower()
    forecourt()
    camera((3.5, -41, 1.7), (0, 0, 1.7), lens=24, shift_y=0.2)
    render('arrival', exposure=0.0)


def architecture():
    dusk_sky(1.15, sun_azimuth=2.3)
    city(ground_z=0, inner=75, max_h=62, seed=5)
    tower()
    camera((-34, -46, 58), (-6, 0, 58), lens=45)
    render('architecture', exposure=0.15)


SCENES = {'sky-home': sky_home, 'lobby': lobby, 'rooftop': rooftop,
          'skyline': skyline, 'arrival': arrival, 'architecture': architecture}

if __name__ == '__main__':
    wanted = [a for a in sys.argv[1:] if not a.startswith('-')] or list(SCENES)
    for name in wanted:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        random.seed(1)
        SCENES[name]()
