# 3D-моделі світильників з прайсу 7Seven.
# Запуск: blender -b -noaudio --python models/svitlo/build_lights.py -- [OUT_DIR]
# Одиниці: метри. Площина стелі z = 0, світильник звисає вниз (-z),
# точка кріплення в початку координат. Для кожної позиції: <id>.glb.
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else os.path.dirname(os.path.abspath(__file__)))
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene

# ---------- матеріали ----------
def mat(name, rgb, metal=0.0, rough=0.5, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = (*rgb, 1)  # колір у Workbench
    return m

WHITE = mat('Білий', (0.92, 0.92, 0.9), rough=0.4)
BLACK = mat('Чорний', (0.03, 0.03, 0.03), rough=0.45)
CHROME = mat('Хром', (0.85, 0.85, 0.87), metal=1.0, rough=0.12)
GOLD = mat('Золото', (0.83, 0.62, 0.3), metal=1.0, rough=0.25)
ALU = mat('Алюміній', (0.7, 0.71, 0.73), metal=1.0, rough=0.35)
FABRIC = mat('Тканина', (0.95, 0.92, 0.85), rough=0.9)
GLASS = mat('Кришталь', (0.95, 0.97, 1.0), metal=0.3, rough=0.05)
LIGHT = mat('Світло', (1.0, 0.9, 0.72), emit=6.0)
RED = mat('Індикатор', (1.0, 0.05, 0.03), emit=4.0)

# ---------- примітиви ----------
def _fin(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o

def cyl(r, h, z, m, x=0, y=0, v=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=(x, y, z))
    return _fin(bpy.context.object, m)

def cone(r1, r2, h, z, m, open_=False, thick=0.0, v=48, x=0, y=0):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=h, location=(x, y, z),
                                    end_fill_type='NOTHING' if open_ else 'NGON')
    o = bpy.context.object
    if thick:
        mod = o.modifiers.new('s', 'SOLIDIFY'); mod.thickness = thick
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return _fin(o, m)

def box(sx, sy, sz, loc, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    o = _fin(o, m)
    for p in o.data.polygons:
        p.use_smooth = False
    return o

def sph(r, loc, m, scale=(1, 1, 1), seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return _fin(o, m)

def drop(r, loc, m):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=loc)
    o = bpy.context.object
    o.scale = (1, 1, 1.8)
    bpy.ops.object.transform_apply(scale=True)
    return _fin(o, m)

def tube(pts, r, m):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1)
    sp.order_u = 3; sp.use_endpoint_u = True
    cu.bevel_depth = r; cu.bevel_resolution = 4; cu.resolution_u = 16
    o = bpy.data.objects.new('c', cu); SC.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    return _fin(bpy.context.object, m)

def rotz(pts, a):
    c, s = math.cos(a), math.sin(a)
    return [(x * c - y * s, x * s + y * c, z) for x, y, z in pts]

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')  # курсор у (0,0,0): точка кріплення
    return o

# ---------- позиції прайсу ----------
def lamp():  # закладна + вбудований світильник GX53
    return [cyl(0.05, 0.005, -0.0025, WHITE), cyl(0.036, 0.001, -0.0055, LIGHT),
            cyl(0.0375, 0.025, 0.0125, WHITE)]

def lus():  # класична люстра, 5 ріжків
    P = [cyl(0.06, 0.03, -0.015, CHROME), cyl(0.006, 0.4, -0.23, CHROME),
         sph(0.065, (0, 0, -0.47), CHROME), cone(0.035, 0.0, 0.08, -0.57, CHROME)]
    arm = [(0.04, 0, -0.47), (0.17, 0, -0.56), (0.27, 0, -0.5), (0.28, 0, -0.42)]
    for i in range(5):
        a = i * 2 * math.pi / 5
        P.append(tube(rotz(arm, a), 0.007, CHROME))
        x, y, _ = rotz([(0.28, 0, 0)], a)[0]
        P += [cyl(0.022, 0.03, -0.41, CHROME, x, y),
              sph(0.028, (x, y, -0.37), LIGHT),
              cone(0.085, 0.05, 0.12, -0.36, FABRIC, open_=True, thick=0.003, x=x, y=y)]
    return P

def lus2():  # важка люстра: два яруси свічок + кришталь
    P = [cyl(0.08, 0.04, -0.02, GOLD), cyl(0.009, 0.35, -0.215, GOLD)]
    for z, r in [(-0.42, 0.05), (-0.5, 0.075), (-0.6, 0.06), (-0.7, 0.04)]:
        P.append(sph(r, (0, 0, z), GOLD, scale=(1, 1, 0.75)))
    P.append(cone(0.03, 0.0, 0.09, -0.78, GOLD))
    for n, R, zc, zt in [(8, 0.38, -0.6, -0.5), (6, 0.22, -0.42, -0.34)]:
        for i in range(n):
            a = i * 2 * math.pi / n + (math.pi / n if n == 6 else 0)
            arm = [(0.05, 0, zc), (R * 0.55, 0, zc - 0.1), (R, 0, zc - 0.04), (R, 0, zt - 0.02)]
            P.append(tube(rotz(arm, a), 0.008, GOLD))
            x, y, _ = rotz([(R, 0, 0)], a)[0]
            P += [cyl(0.03, 0.012, zt - 0.02, GOLD, x, y),
                  cyl(0.012, 0.09, zt + 0.03, WHITE, x, y),
                  sph(0.011, (x, y, zt + 0.09), LIGHT, scale=(1, 1, 1.7))]
            xm, ym, _ = rotz([(R * 0.55, 0, 0)], a)[0]
            P.append(drop(0.014, (xm, ym, zc - 0.16), GLASS))
            P.append(drop(0.01, (xm, ym, zc - 0.12), GLASS))
    for i in range(16):
        a = i * 2 * math.pi / 16
        P.append(drop(0.012, (0.11 * math.cos(a), 0.11 * math.sin(a), -0.66), GLASS))
    return P

def lus3():  # люстра-тарілка (накладна)
    return [cyl(0.25, 0.06, -0.03, WHITE, v=96), cyl(0.252, 0.008, -0.004, CHROME, v=96),
            cyl(0.235, 0.002, -0.0605, LIGHT, v=96)]

def pidv():  # підвісний світильник з куполом
    return [cyl(0.05, 0.025, -0.0125, BLACK), cyl(0.0025, 0.8, -0.425, BLACK),
            cyl(0.018, 0.05, -0.845, BLACK),
            cone(0.15, 0.03, 0.2, -0.92, BLACK, open_=True, thick=0.003),
            cone(0.146, 0.028, 0.196, -0.92, WHITE, open_=True, thick=0.001),
            sph(0.045, (0, 0, -0.9), LIGHT)]

def nakl():  # накладний циліндр
    return [cyl(0.05, 0.12, -0.06, WHITE), cyl(0.044, 0.004, -0.118, BLACK),
            cyl(0.03, 0.001, -0.1205, LIGHT)]

def spot1():  # поворотний спот
    head = [cyl(0.03, 0.045, -0.03, WHITE), cyl(0.024, 0.001, -0.0528, LIGHT)]
    h = join(head, 'h')
    h.rotation_euler = (math.radians(25), 0, 0)
    bpy.ops.object.transform_apply(rotation=True)
    return [cyl(0.045, 0.006, -0.003, WHITE), cyl(0.032, 0.008, -0.007, BLACK), h]

def spot2():  # подвійний карданний
    P = [box(0.185, 0.1, 0.008, (0, 0, -0.004), WHITE)]
    for x, tilt in [(-0.045, 12), (0.045, -12)]:
        c = join([box(0.07, 0.07, 0.055, (0, 0, -0.03), BLACK),
                  cyl(0.024, 0.001, -0.058, LIGHT)], 'c')
        c.rotation_euler = (0, math.radians(tilt), 0)
        bpy.ops.object.transform_apply(rotation=True)
        c.location.x = x
        bpy.ops.object.transform_apply(location=True)
        P.append(c)
    return P

def pan():  # квадратна панель 600x600
    return [box(0.6, 0.6, 0.012, (0, 0, -0.006), WHITE), box(0.58, 0.58, 0.001, (0, 0, -0.0125), LIGHT)]

def dat():  # пожежний датчик
    P = [cyl(0.055, 0.025, -0.0125, WHITE), sph(0.045, (0, 0, -0.025), WHITE, scale=(1, 1, 0.35))]
    P.append(cyl(0.047, 0.003, -0.0265, BLACK))  # щілина димової камери
    P.append(sph(0.003, (0.022, 0, -0.039), RED))
    return P

def line():  # світлова лінія, 1 м (профіль у стелі)
    L = 1.0
    return [box(L, 0.05, 0.035, (0, 0, 0.0175), ALU), box(L, 0.07, 0.002, (0, 0, -0.001), ALU),
            box(L - 0.004, 0.03, 0.001, (0, 0, -0.0025), LIGHT)]

def track_seg(L, loc=(0, 0, 0), rz=0.0):
    P = [box(L, 0.026, 0.004, (0, 0, 0.048), BLACK),
         box(L, 0.004, 0.05, (0, 0.011, 0.025), BLACK), box(L, 0.004, 0.05, (0, -0.011, 0.025), BLACK),
         box(L, 0.044, 0.002, (0, 0, -0.001), BLACK)]
    o = join(P, 't')
    o.rotation_euler.z = rz; o.location = loc
    bpy.ops.object.transform_apply(location=True, rotation=True)
    return o

def trek():  # магнітний трек 1 м + спот і лінійний модуль
    P = [track_seg(1.0),
         box(0.3, 0.018, 0.012, (0.25, 0, 0.004), BLACK), box(0.296, 0.012, 0.001, (0.25, 0, -0.0025), LIGHT)]
    sp = join([cyl(0.006, 0.03, -0.015, BLACK), cyl(0.025, 0.08, -0.07, BLACK),
               cyl(0.019, 0.001, -0.1105, LIGHT)], 's')
    sp.location.x = -0.25
    bpy.ops.object.transform_apply(location=True)
    return P + [sp]

def trot():  # поворот треку 90°
    return [track_seg(0.15, (0.075 - 0.013, 0, 0)), track_seg(0.137, (0, 0.0685 + 0.013 - 0.013, 0), math.pi / 2)]

def tend():  # заглушка треку
    return [track_seg(0.12, (0.06, 0, 0)), box(0.006, 0.044, 0.052, (-0.003, 0, 0.024), BLACK)]

ITEMS = [
    ('lamp', 'Закладна + монтаж світильника', lamp),
    ('lus', 'Закладна + монтаж люстри', lus),
    ('lus2', 'Важка люстра (посилена закладна)', lus2),
    ('lus3', 'Люстра-тарілка (накладна)', lus3),
    ('pidv', 'Підвісний світильник', pidv),
    ('nakl', 'Накладний світильник', nakl),
    ('spot1', 'Поворотний спот', spot1),
    ('spot2', 'Подвійний спот (карданний)', spot2),
    ('pan', 'Квадратна світлова панель', pan),
    ('dat', 'Пожежний датчик', dat),
    ('line', 'Світлова лінія (1 м)', line),
    ('trek', 'Магнітний трек (1 м)', trek),
    ('trot', 'Поворот треку', trot),
    ('tend', 'Заглушка треку', tend),
]

built = []
for iid, name, fn in ITEMS:
    SC.cursor.location = (0, 0, 0)
    o = join(fn(), iid)
    o['name_ua'] = name
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, iid + '.glb'), use_selection=True,
                              export_format='GLB', export_extras=True)
    built.append(o)
    print('OK', iid, tuple(round(d, 3) for d in o.dimensions))

# розкласти в ряд для одного .blend
x = 0.0
for o in built:
    w = o.dimensions.x
    o.location.x = x + w / 2
    x += w + 0.25
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'svitlo.blend'))
print('SAVED', OUT)
