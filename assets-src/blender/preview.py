# Pictures of rave.glb the way the page draws it, for looking at without a browser, and a check that nothing in the
# scenery stands between any camera and Momo or the desk.
#
#   assets-src/blender/blender.sh -P preview.py -- ../../public/models/rave.glb ../../.qa/model [shot ...]
#
# It loads the model, gives every surface a material that does what src/webgl/stage.js's shader does (light baked into
# 'env' doubled; props lit by the moon, the bulbs and the two washes per vertex; 'glow' and 'cutout' as they are; fog
# with distance), sets the crowd down where the page does with their sticks up, stands Momo's arms at the decks the
# way src/dj/puppet.js does at rest, and renders the page's cameras (src/webgl/shots.js) with EEVEE.
import bpy
import json
import math
import os
import sys
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GLB = os.path.abspath(argv[0] if argv else '../../public/models/rave.glb')
OUT = os.path.abspath(argv[1] if len(argv) > 1 else '../../.qa/model')
ONLY = set(argv[2:])
os.makedirs(OUT, exist_ok=True)

# the page's lighting (stage.js), the key from the moon (see README: the moon is behind him to his left)
AMBIENT = (0.3, 0.32, 0.42)
KEY, KEY_COL = Vector((0.35, 0.75, -0.55)).normalized(), (0.36, 0.42, 0.62)
FILL, FILL_COL = Vector((0.2, 0.5, 0.85)).normalized(), (0.42, 0.34, 0.26)
# the moving lights at an ordinary moment of a verse: two washes, the bulbs, the neon from the street
LIGHTS = [((-3.2, 3.6, 1.5), (0.17, 0.66, 0.61), 8.0), ((3.0, 3.4, 6.2), (0.82, 0.19, 0.49), 9.0), ((0, 3.2, 5.5), (0.55, 0.4, 0.21), 9.0), ((-7.5, -1.5, 4.0), (0.5, 0.11, 0.39), 9.0)]
FOG = (0.03, 0.035, 0.075)
FOG_NEAR, FOG_FAR = 16.0, 80.0

SHOTS = {
    'front': ((0, 2.5, 6.6), (0, 1.42, 0.4), 35),
    'momo': ((0.35, 1.95, 3.1), (0, 1.6, 0), 30),
    'face': ((0.18, 1.86, 1.75), (0, 1.8, -0.1), 26),
    'low': ((0, 0.12, 3.4), (0, 1.55, 0), 50),
    'back': ((2.9, 3.5, -0.3), (-0.25, 1.0, 1.2), 46),
    'back_tall': ((0.7, 5.4, -2.3), (0, 1.1, 0.75), 46),
    'top': ((0, 3.55, 0.99), (0, 1.1, 0.99), 37),
    'deckA': ((1.3, 1.8, 2.05), (0.66, 1.04, 0.95), 34),
    'side': ((3.0, 1.75, 2.15), (-0.2, 1.28, 0.72), 31),
    'crowd': ((0.1, 2.75, -1.5), (0, 0.35, 6.5), 52),
    'wide': ((-2.7, 2.9, 9.1), (0.2, 1.8, 0), 46),
    'moon': ((-1.2, 0.35, 8.6), (5, 7, -30), 40),
    'city': ((-3.2, 1.25, 7.3), (-7.5, 0.6, 16), 44),
    'sky': ((0.6, 0.5, 7.2), (0, 5.2, 2.2), 62),
    'train': ((3.2, 2.4, -2.6), (-4, -4.5, -22), 48),
}
TURN = {   # Momo alone, round him at the height of his head
    'momo_front': ((0, 1.7, 4.2), (0, 1.45, -0.16), 30),
    'momo_side': ((4.2, 1.7, -0.16), (0, 1.45, -0.16), 30),
    'momo_back': ((0, 1.7, -4.5), (0, 1.45, -0.16), 30),
    'momo_34': ((2.9, 2.1, 2.9), (0, 1.45, -0.16), 30),
}
CLOSE = {   # not the page's cameras: close looks at the corners of the roof, for checking
    'qa_shrine': ((-3.6, 1.2, -1.2), (-6.4, 0.2, -4.6), 50),
    'qa_stairs': ((2.2, 1.4, 2.4), (5.8, 0.6, -2.4), 50),
    'qa_acs': ((-3.2, 1.6, 6.8), (-6.8, 0.2, 2.4), 50),
    'qa_laundry': ((3.0, 1.5, 2.0), (6.8, 0.6, 6.0), 50),
}
SPOTS = [(-1.2, 3.7), (0.9, 3.9), (2.5, 4.1), (-2.9, 4.2), (4.0, 4.6), (-4.3, 4.8), (0.0, 5.0), (-1.7, 5.5), (1.7, 5.4), (3.3, 5.9), (-3.4, 6.1), (5.0, 6.4), (-5.1, 6.6),
         (0.6, 6.5), (-0.9, 7.1), (2.4, 7.0), (-2.6, 7.6), (4.1, 7.8), (-4.2, 8.3), (1.2, 8.2), (-0.4, 8.9), (3.0, 9.0), (-2.0, 9.4), (5.4, 9.3), (-5.6, 9.6), (1.8, 9.8)]
STICKS = [(1.0, 0.24, 0.6), (0.21, 0.88, 0.88)]


def B(v):
    """page -> Blender"""
    return Vector((v[0], -v[2], v[1]))


C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))   # page -> Blender, as a rotation


def rot_page_to_blender(R):
    return C @ R @ C.transposed()


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
scene = bpy.context.scene
objs = {o.name: o for o in scene.objects}
print(f'{len(objs)} objects')


# ── materials that shade like the page ─────────────────────────────────────────────
def page_material(src, mode, fogged, alpha_clip=False):
    """mode 0 lit here, 1 light baked (doubled), 2 as it is"""
    img = None
    if src and src.node_tree:
        for n in src.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                img = n.image
    m = bpy.data.materials.new(f'page_{src.name if src else "none"}_{mode}_{fogged}')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    L = nt.links.new
    out = N('ShaderNodeOutputMaterial')
    em = N('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 1.0
    tex = N('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Closest'
    if img:
        img.colorspace_settings.name = 'Non-Color'
    vc = N('ShaderNodeVertexColor')
    # base = colour ^ (1/2.2): the vertex colours came in linear; the page works on their sRGB values
    gam = N('ShaderNodeGamma')
    gam.inputs['Gamma'].default_value = 1 / 2.2
    L(vc.outputs['Color'], gam.inputs['Color'])
    mul = N('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    L(tex.outputs['Color'], mul.inputs[6])
    L(gam.outputs['Color'], mul.inputs[7])
    col = mul.outputs[2]
    geo = N('ShaderNodeNewGeometry')
    if mode < 1.5:
        # light: ambient + key + fill (props), or 2 (baked); plus the moving lights
        def const(v):
            c = N('ShaderNodeCombineXYZ')
            c.inputs[0].default_value, c.inputs[1].default_value, c.inputs[2].default_value = v
            return c.outputs[0]

        def vmath(op, a, b=None, scale=None):
            n = N('ShaderNodeVectorMath')
            n.operation = op
            L(a, n.inputs[0]) if not isinstance(a, (tuple, list)) else None
            if isinstance(a, (tuple, list)):
                n.inputs[0].default_value = a
            if b is not None:
                if isinstance(b, (tuple, list)):
                    n.inputs[1].default_value = b
                else:
                    L(b, n.inputs[1])
            if scale is not None:
                if isinstance(scale, float):
                    n.inputs['Scale'].default_value = scale
                else:
                    L(scale, n.inputs['Scale'])
            return n.outputs['Value'] if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else n.outputs['Vector']

        def fmath(op, a, b=None):
            n = N('ShaderNodeMath')
            n.operation = op
            for k, x in enumerate((a, b)):
                if x is None:
                    continue
                if isinstance(x, float):
                    n.inputs[k].default_value = x
                else:
                    L(x, n.inputs[k])
            return n.outputs[0]

        nrm = geo.outputs['Normal']
        if mode < 0.5:
            light = const(AMBIENT)
            for d, c in ((KEY, KEY_COL), (FILL, FILL_COL)):
                lam = fmath('MAXIMUM', vmath('DOT_PRODUCT', nrm, tuple(B(d))), 0.0)
                light = vmath('ADD', light, vmath('SCALE', const(c), scale=lam))
        else:
            light = const((2.0, 2.0, 2.0))
        for (p, c, r) in LIGHTS:
            d = vmath('SUBTRACT', tuple(B(p)), geo.outputs['Position'])
            dist = vmath('LENGTH', d)
            a = fmath('MAXIMUM', fmath('SUBTRACT', 1.0, fmath('DIVIDE', dist, r)), 0.0)
            a2 = fmath('MULTIPLY', a, a)
            ndl = fmath('MAXIMUM', vmath('DOT_PRODUCT', nrm, vmath('NORMALIZE', d)), 0.0)
            f = fmath('MULTIPLY', a2, fmath('ADD', 0.3, fmath('MULTIPLY', ndl, 0.7)))
            light = vmath('ADD', light, vmath('SCALE', const(c), scale=f))
        mul2 = vmath('MULTIPLY', col, light)
        col = mul2
    # fog
    cam = N('ShaderNodeCameraData')
    fg = N('ShaderNodeMapRange')
    fg.inputs['From Min'].default_value = FOG_NEAR
    fg.inputs['From Max'].default_value = FOG_FAR
    fg.interpolation_type = 'SMOOTHSTEP'
    L(cam.outputs['View Z Depth'], fg.inputs['Value'])
    fk = N('ShaderNodeMath')
    fk.operation = 'MULTIPLY'
    L(fg.outputs['Result'], fk.inputs[0])
    fk.inputs[1].default_value = fogged
    mix = N('ShaderNodeMix')
    mix.data_type = 'RGBA'
    L(fk.outputs[0], mix.inputs['Factor'])
    L(col, mix.inputs[6])
    mix.inputs[7].default_value = (*FOG, 1)
    # the page writes these numbers straight to the screen: undo the view transform's encoding
    g2 = N('ShaderNodeGamma')
    g2.inputs['Gamma'].default_value = 2.2
    L(mix.outputs[2], g2.inputs['Color'])
    L(g2.outputs['Color'], em.inputs['Color'])
    if alpha_clip:
        mixs = N('ShaderNodeMixShader')
        tr = N('ShaderNodeBsdfTransparent')
        gt = N('ShaderNodeMath')
        gt.operation = 'GREATER_THAN'
        L(tex.outputs['Alpha'], gt.inputs[0])
        gt.inputs[1].default_value = 0.5
        L(gt.outputs[0], mixs.inputs[0])
        L(tr.outputs[0], mixs.inputs[1])
        L(em.outputs[0], mixs.inputs[2])
        L(mixs.outputs[0], out.inputs['Surface'])
        try:
            m.surface_render_method = 'DITHERED'
        except Exception:
            pass
    else:
        L(em.outputs[0], out.inputs['Surface'])
    return m


CACHE = {}
NOFOG = ('sky', 'moon')
for o in scene.objects:
    if o.type != 'MESH':
        continue
    if o.data.color_attributes:
        o.data.color_attributes.active_color_index = 0
        try:
            o.data.color_attributes.render_color_index = 0
        except Exception:
            pass
    root = o
    while root.parent:
        root = root.parent
    for slot in o.material_slots:
        src = slot.material
        name = src.name.split('.')[0] if src else 'none'
        mode = 1 if name == 'env' else 2 if name in ('glow', 'cutout') else 0
        fogged = 0.0 if root.name in NOFOG or o.name in NOFOG else (0.5 if mode == 2 else 1.0)
        key = (name, mode, fogged)
        if key not in CACHE:
            CACHE[key] = page_material(src, mode, fogged, alpha_clip=(name == 'cutout'))
        slot.material = CACHE[key]


def tint(o, rgb):
    """the page's uTint: multiply a glow object's colour"""
    for slot in o.material_slots:
        m = slot.material.copy()
        slot.link = 'OBJECT'
        nt = m.node_tree
        for n in nt.nodes:
            if n.type == 'EMISSION':
                link = n.inputs['Color'].links[0]
                src = link.from_socket
                mixn = nt.nodes.new('ShaderNodeMix')
                mixn.data_type = 'RGBA'
                mixn.blend_type = 'MULTIPLY'
                mixn.inputs['Factor'].default_value = 1.0
                nt.links.new(src, mixn.inputs[6])
                mixn.inputs[7].default_value = (*[min(1.0, c) ** 2.2 for c in rgb], 1)
                nt.links.new(mixn.outputs[2], n.inputs['Color'])
        slot.material = m


# ── posing: Momo's arms at rest over the decks (puppet.js reach()), the crowd set down, bulbs lit ─────────────────
def page_quat_from_down(d):
    return Vector((0, -1, 0)).rotation_difference(Vector(d).normalized())


def smoothstep(x, a, b):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def world_page(o):
    w = o.matrix_world.translation
    return Vector((w.x, w.z, -w.y))


def set_page(o, pos, q):
    R = rot_page_to_blender(q.to_matrix())
    M = Matrix.Translation(B(pos)) @ R.to_4x4()
    o.matrix_world = M


ELBOW, REACH_ = Vector((1, -0.1, -0.25)), Vector((1, 0.2, -0.4))


def pose_arm(s, side, tip):
    up, fo, hd = objs.get(f'arm_{s}_upper'), objs.get(f'arm_{s}_fore'), objs.get(f'hand_{s}')
    if not up:
        return
    S = world_page(up)
    a, b = up['length'], fo['length']
    back = (S - tip)
    back.y = 0
    back.normalize()
    Wr = tip + Vector((0, 0.225, 0)) + back * 0.07
    end = tip.copy()
    d = Wr - S
    ln = d.length
    d.normalize()
    mx = (a + b) * 0.995
    st = ln / mx if ln > mx else 1
    a, b = a * st, b * st
    ln = max(ln, abs(a - b) + 0.02)
    cosA = max(-1, min(1, (a * a + ln * ln - b * b) / (2 * a * ln)))
    sinA = math.sqrt(1 - cosA * cosA)
    straight = smoothstep(ln / (up['length'] + fo['length']), 0.5, 0.88)
    pole = Vector((side * ELBOW.x, ELBOW.y + (REACH_.y - ELBOW.y) * straight, ELBOW.z + (REACH_.z - ELBOW.z) * straight))
    pole -= d * pole.dot(d)
    pole.normalize()
    E = S + d * (a * cosA) + pole * (a * sinA)
    set_page(up, S, page_quat_from_down(E - S))
    set_page(fo, E, page_quat_from_down(Wr - E))
    qh = page_quat_from_down(end - Wr) @ Quaternion(Vector((0, -1, 0)), side * 0.4)
    set_page(hd, Wr, qh)


for s, side in (('l', 1), ('r', -1)):
    pose_arm(s, side, Vector((side * 0.62, 1.3, 0.5)))
for n in ('mouth', 'carry', 'carry_label'):
    if n in objs:
        objs[n].hide_render = True
for o in scene.objects:
    if o.name.startswith('bulb_'):
        tint(o, (1.4, 1.4, 1.4))
    if o.name.startswith('tower_light_') and int(o.name.split('_')[-1]) % 2 == 0:
        tint(o, (1.0, 0.4, 0.3))

protos = sorted([o for o in scene.objects if o.get('kind') == 'crowd'], key=lambda o: int(o.name.split('_')[1]))


def copy_tree(o, parent=None):
    c = o.copy()
    scene.collection.objects.link(c)
    c.parent = parent
    if parent is not None:
        c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
    for ch in o.children:
        copy_tree(ch, c)
    return c


def walk(o):
    yield o
    for c in o.children:
        yield from walk(c)


def page_euler(x, y, z):
    return (Matrix.Rotation(x, 3, 'X') @ Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(z, 3, 'Z'))


placed = []
POSES = [(2.85, -0.25), (2.5, -0.4), (0.9, -1.8), (2.2, -0.6), (1.4, -1.2)]
proto_home = {o.name: o.matrix_world.copy() for o in protos}


def place_crowd():
    k = 0
    spots = [(x, -0.5, z, i) for i, (x, z) in enumerate(SPOTS)]
    for i, nm in enumerate(('ac_top_0', 'ac_top_1', 'ac_top_2')):
        if nm in objs:
            p = world_page(objs[nm])
            spots.append((p.x, p.y, p.z, 40 + i))
    for (x, y, z, i) in spots:
        proto = protos[(i * 5 + 3) % len(protos)]
        m = proto if k < len(protos) else copy_tree(proto)
        k += 1
        ry = math.atan2(-x * 0.9, -z) + (((i * 53) % 9) - 4) * 0.04
        m.matrix_world = Matrix.Translation(B((x, y, z))) @ Matrix.Rotation(ry, 4, 'Z')
        pz, px = POSES[i % len(POSES)]
        for o in walk(m):
            for s, side in (('_arm_l', 1), ('_arm_r', -1)):
                if o.name.split('.')[0].endswith(s):
                    R = rot_page_to_blender(page_euler(px + 0.1 * side * (i % 3 - 1), 0, side * (pz + 0.15 * ((i + side) % 2))))
                    o.rotation_mode = 'QUATERNION'
                    o.rotation_quaternion = R.to_quaternion()
            if '_stick_' in o.name:
                tint(o, [c * 2.2 for c in STICKS[(i + (0 if '_stick_l' in o.name else 1)) % 2]])
        placed.append(m)


# ── the camera, the render ────────────────────────────────────────────────────────
cam_data = bpy.data.cameras.new('cam')
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam_data.sensor_fit = 'VERTICAL'
cam_data.clip_start = 0.12
cam_data.clip_end = 400
for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try:
        scene.render.engine = eng
        break
    except TypeError:
        continue
scene.render.resolution_x, scene.render.resolution_y = 640, 360
scene.render.resolution_percentage = 100
scene.render.filter_size = 0.5
try:
    scene.eevee.taa_render_samples = 1
except Exception:
    pass
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = (FOG[0] ** 2.2, FOG[1] ** 2.2, FOG[2] ** 2.2, 1)


def look(pos, at, fov, up=(0, 1, 0)):
    """three.js lookAt: the camera's -z on the target, its y as near the page's 'up' as it can be"""
    cam.location = B(pos)
    d = (B(at) - B(pos)).normalized()
    x = d.cross(B(up)).normalized()
    y = x.cross(d)
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = Matrix((x, y, -d)).transposed().to_quaternion()
    cam_data.angle_y = math.radians(fov)


def render(name, pos, at, fov, size=(640, 360), up=(0, 1, 0)):
    if ONLY and name not in ONLY:
        return
    scene.render.resolution_x, scene.render.resolution_y = size
    look(pos, at, fov, up)
    scene.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('rendered', name)


# the crowd line-up first, where the prototypes stand
everything = [o for o in scene.objects if o.type == 'MESH']
proto_meshes = set()
for p in protos:
    for o in walk(p):
        proto_meshes.add(o.name)
if protos:
    xs = [p.matrix_world.translation.x for p in protos]
    for o in everything:
        o.hide_render = o.name not in proto_meshes
    mid = (min(xs) + max(xs)) / 2
    for p in protos:
        for o in walk(p):
            for s, side in (('_arm_l', 1), ('_arm_r', -1)):
                if o.name.endswith(s):
                    R = rot_page_to_blender(page_euler(-0.3, 0, side * 2.6))
                    o.rotation_mode = 'QUATERNION'
                    o.rotation_quaternion = R.to_quaternion()
            if '_stick_' in o.name:
                tint(o, [c * 2.2 for c in STICKS[0 if '_stick_l' in o.name else 1]])
    bg.inputs['Color'].default_value = (0.08, 0.08, 0.1, 1)
    # seven to a picture, from the front and from behind
    half = (len(xs) + 1) // 2
    for k, part in enumerate((xs[:half], xs[half:])):
        c = (min(part) + max(part)) / 2
        render(f'lineup_{k}', (c, 0.75, 9.2), (c, 0.55, 0), 20, (1280, 300))
        render(f'lineup_{k}_back', (c, 0.95, -9.2), (c, 0.55, 0), 20, (1280, 300))
    # Momo alone, round about
    mine = {o.name for o in walk(objs['momo'])} | {n for n in objs if n.startswith(('arm_', 'hand_'))}
    for o in everything:
        o.hide_render = o.name not in mine
    objs['mouth'].hide_render = True
    for n, (p, a, f) in TURN.items():
        render(n, p, a, f, (480, 480))
    bg.inputs['Color'].default_value = (FOG[0] ** 2.2, FOG[1] ** 2.2, FOG[2] ** 2.2, 1)
    for o in everything:
        o.hide_render = False
    for n in ('mouth', 'carry', 'carry_label'):
        if n in objs:
            objs[n].hide_render = True

for n, (p, a, f) in CLOSE.items():
    render(n, p, a, f, (480, 270))
place_crowd()
train = objs.get('train')
home = train.matrix_world.copy() if train else None
for n, (p, a, f) in SHOTS.items():
    if train:
        # the page slides the train along the line; put it where this shot can see it
        train.matrix_world = Matrix.Translation((-12, 0, 0)) @ home if n == 'train' else home
    render(n, p, a, f, up=(0, 0, 1) if n == 'top' else (0, 1, 0))

# ── the sight check: from every camera to points on Momo and the desk, does anything of the scenery get in the way? ──
skip = set()
for o in scene.objects:
    root = o
    while root.parent:
        root = root.parent
    if root.name in ('momo',) or root.get('kind') == 'crowd' or root.name.startswith('cat_') or o.get('ctl') or o.name.startswith(('deck_', 'platter_', 'record_', 'label_', 'tonearm_', 'pitch_', 'start_', 'meter_', 'mixer', 'carry', 'cables', 'bulb_')):
        skip.add(o.name)
dg = bpy.context.evaluated_depsgraph_get()
verts, faces, owner = [], [], []
for o in scene.objects:
    if o.type != 'MESH' or o.name in skip or o.hide_render:
        continue
    me = o.evaluated_get(dg).to_mesh()
    mw = o.matrix_world
    off = len(verts)
    verts += [mw @ v.co for v in me.vertices]
    for p in me.polygons:
        faces.append([off + k for k in p.vertices])
        owner.append(o.name)
    o.evaluated_get(dg).to_mesh_clear()
tree = BVHTree.FromPolygons(verts, faces)
targets = {'momo': [], 'desk': []}
for n in ('head', 'body', 'ear_l', 'ear_r', 'eye_l', 'eye_r', 'phones', 'arm_l_upper', 'arm_r_upper', 'arm_l_fore', 'arm_r_fore', 'hand_l', 'hand_r'):
    o = objs.get(n)
    if o:
        vs = o.data.vertices
        for k in range(0, len(vs), max(1, len(vs) // 40)):
            targets['momo'].append(o.matrix_world @ vs[k].co)
for o in scene.objects:
    if o.get('ctl') or o.name.startswith(('platter_', 'tonearm_')):
        targets['desk'].append(o.matrix_world.translation + Vector((0, 0, 0.03)))
report = {}
STAGE = (-2.25, 2.25, -1.65, 2.4)   # x0, x1, z0, z1 (page): the stage, the table, the stool, the crates: the desk itself


def on_desk(p):
    q = Vector((p.x, p.z, -p.y))
    return STAGE[0] < q.x < STAGE[1] and STAGE[2] < q.z < STAGE[3] and q.y < 1.15
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
scene.render.resolution_x, scene.render.resolution_y = 640, 360
for n, (p, a, f) in list(SHOTS.items()):
    look(p, a, f, (0, 0, 1) if n == 'top' else (0, 1, 0))
    bpy.context.view_layer.update()
    eye = B(p)
    rep = {}
    for k, pts in targets.items():
        seen, blocked, desk, by = 0, 0, 0, {}
        for t in pts:
            c = world_to_camera_view(scene, cam, t)
            if not (0 <= c.x <= 1 and 0 <= c.y <= 1 and c.z > 0):
                continue      # not in this shot's frame
            seen += 1
            d = t - eye
            hit = tree.ray_cast(eye, d.normalized(), d.length - 0.03)
            if hit[0] is None:
                continue
            if on_desk(hit[0]):
                desk += 1     # the table's own edge, a crate of the stage: the desk itself
                continue
            blocked += 1
            w = hit[0]
            key = f'{owner[hit[2]]} near ({w.x:.1f}, {w.z:.1f}, {-w.y:.1f})'
            by[key] = by.get(key, 0) + 1
        rep[k] = {'points': len(pts), 'in_frame': seen, 'blocked_by_scenery': blocked, 'behind_the_desk_itself': desk, 'by': dict(sorted(by.items(), key=lambda kv: -kv[1])[:4])}
    report[n] = rep
with open(os.path.join(OUT, 'sightcheck.json'), 'w') as fh:
    json.dump(report, fh, indent=1)
print('sight check: points in frame / hidden by scenery / behind the desk itself')
for n, rep in report.items():
    mo, de = rep['momo'], rep['desk']
    print(f"  {n:<10} momo {mo['in_frame']:3d}/{mo['points']} {mo['blocked_by_scenery']:3d} {mo['behind_the_desk_itself']:3d}   desk {de['in_frame']:2d}/{de['points']} {de['blocked_by_scenery']:2d} {de['behind_the_desk_itself']:2d}  {mo['by'] or ''} {de['by'] or ''}")

# ── one sheet of everything: the shots three to a row, Momo round about, the crowd ─────────────────────────
import numpy as np  # noqa: E402


def load(name, w, h):
    path = os.path.join(OUT, name + '.png')
    if not os.path.exists(path):
        return np.zeros((h, w, 4), np.float32)
    im = bpy.data.images.load(path)
    iw, ih = im.size
    a = np.array(im.pixels[:], np.float32).reshape(ih, iw, 4)
    bpy.data.images.remove(im)
    ys = (np.arange(h) * ih // h)
    xs = (np.arange(w) * iw // w)
    return a[ys][:, xs]


rows = []
names = list(SHOTS)
for i in range(0, len(names), 3):
    rows.append(np.concatenate([load(n, 640, 360) for n in (names[i:i + 3] + [''] * 3)[:3]], 1))
rows.append(np.concatenate([load(n, 480, 480) for n in TURN], 1))
rows.append(np.concatenate([load(n, 480, 270) for n in CLOSE], 1))
rows.append(np.concatenate([load('lineup_0', 960, 225), load('lineup_1', 960, 225)], 1))
rows.append(np.concatenate([load('lineup_0_back', 960, 225), load('lineup_1_back', 960, 225)], 1))
sheet = np.concatenate(rows[::-1], 0)    # Blender's pixels run from the bottom up
sheet[..., 3] = 1
img = bpy.data.images.new('sheet', sheet.shape[1], sheet.shape[0])
img.pixels[:] = sheet.ravel()
img.filepath_raw = os.path.join(OUT, 'sheet.jpg')
img.file_format = 'JPEG'
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.quality = 88
img.save_render(os.path.join(OUT, 'sheet.jpg'), scene=scene)
print('sheet', os.path.join(OUT, 'sheet.jpg'), sheet.shape[1], 'x', sheet.shape[0])
