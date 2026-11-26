"""PlantSignal design 04: base unit (tank + electronics) and sensor cap.
mm CAD, metre GLB. Toolchain: trimesh + manifold3d (see requirements.txt).
All tank and pot sizes are placeholders: measure the real container and pot, then edit PARAMS and rerun.
"""
from pathlib import Path
import json, math
import numpy as np
import trimesh as tm
from trimesh.visual.material import PBRMaterial

OUT = Path(__file__).resolve().parent
(OUT / 'stl').mkdir(parents=True, exist_ok=True)

PARAMS = {
    'tank_w': 110, 'tank_d': 110, 'tank_h': 120,   # bought glass/plastic container (placeholder)
    'tank_clearance': 3,                            # gap around the tank on each side
    'wall': 2.4, 'floor': 2.4,                      # printed wall and floor thickness
    'elec_bay_w': 44,                               # inner width of the electronics bay
    'corner_r': 12,
    'hose_d': 9.5,                                  # hose port in the cover: hose 6 x 8 mm + float wires
    'float_hole': 8.5,                              # float switch M8 thread
}
# Soil sensor v2.0, typical sizes: measure the real sensor and edit.
SENSOR = {
    'board_w': 23.0,      # board width
    'board_t': 1.6,       # PCB thickness
    'front_h': 6.5,       # tallest part on the front face (connector with plug) above the PCB
    'back_h': 1.5,        # solder joints on the back face
    'elec_h': 32.0,       # board top edge down to the marked line
    'head': 6.0,          # room above the board top for the plugged cable
    'cover_gap': 2.0,     # cap stops this far above the marked line
    'edge_grip': 1.8,     # how far the side grooves hold each board edge
    'clear': 0.3,         # print clearance per side
    'wall': 1.8, 'top': 2.4,
    'hose_hole': 8.5,     # silicone hose 6 x 8 mm, outer 8 + clearance
    'hose_offset': 42.0,  # sensor centre to hose centre
    'cable_slot': 4.0,
}
P = PARAMS


def outline(w, d, r, n=32):
    r = min(r, w / 2, d / 2)
    pts = []
    for cx, cy_, start in [(w/2-r, d/2-r, 0), (-w/2+r, d/2-r, 90), (-w/2+r, -d/2+r, 180), (w/2-r, -d/2+r, 270)]:
        for a in np.linspace(start, start + 90, n, endpoint=False):
            pts.append([cx + r * math.cos(math.radians(a)), cy_ + r * math.sin(math.radians(a))])
    return np.array(pts)


def loft(w, d, r, profiles):
    N = 128
    rings = [np.column_stack([outline(w - 2*k, d - 2*k, r - k), np.full(N, z)]) for z, k in profiles]
    verts = np.vstack(rings).tolist(); faces = []
    for j in range(len(rings) - 1):
        for i in range(N):
            a = j*N + i; b = j*N + (i+1) % N; c = (j+1)*N + i; e = (j+1)*N + (i+1) % N
            faces.extend([[a, b, c], [b, e, c]])
    bottom = len(verts); verts.append([0, 0, profiles[0][0]])
    top = len(verts); verts.append([0, 0, profiles[-1][0]])
    for i in range(N):
        faces.extend([[bottom, (i+1) % N, i], [top, (len(rings)-1)*N + i, (len(rings)-1)*N + (i+1) % N]])
    m = tm.Trimesh(vertices=verts, faces=faces, process=True)
    assert m.is_volume
    return m


def rr(w, d, r, h, z=0, x=0, y=0):
    m = loft(w, d, r, [(z, 0), (z + h, 0)]); m.apply_translation([x, y, 0]); return m


def cy(r, h, z=0, x=0, y=0):
    m = tm.creation.cylinder(radius=r, height=h, sections=96); m.apply_translation([x, y, z + h/2]); return m


def box(size, pos):
    m = tm.creation.box(extents=size); m.apply_translation(pos); return m


def move(m, v):
    m = m.copy(); m.apply_translation(v); return m


def union(*m): return tm.boolean.union(list(m), engine='manifold')
def diff(a, *b): return tm.boolean.difference([a, *b], engine='manifold')


# ---------------- base unit ----------------
T, F, R = P['wall'], P['floor'], P['corner_r']
bay = P['tank_w'] + 2*P['tank_clearance']          # tank bay inner (square)
bay_d = P['tank_d'] + 2*P['tank_clearance']
EB = P['elec_bay_w']
OX = T + bay + T + EB + T
OY = bay_d + 2*T
H = round(F + P['tank_h'] + 8, 1)                  # top rim height
tank_x = -OX/2 + T + bay/2                         # tank bay centre
elec_x = OX/2 - T - EB/2                           # electronics bay centre
part_x = tank_x + bay/2 + T/2                      # partition centre

outer = loft(OX, OY, R, [(0, 1.5), (1.5, 0), (H, 0)])
shell = diff(
    outer,
    rr(bay, bay_d, 8, H, F, tank_x),                         # tank bay
    rr(EB, bay_d, 6, H, F, elec_x),                          # electronics bay
    box([T + 2, 24, 12], [part_x, 0, H - 6]),                # cable notch in the partition, above water
    *[box([T + 2, 30, 3], [OX/2 - T/2, 0, z]) for z in (H - 18, H - 26, 18, 26)],   # vents, electronics side
    box([14, T + 2, 9], [elec_x, OY/2 - T/2, 14]),           # USB cable slot, back
    rr(10, T + 4, 5, 72, F + 22, tank_x + 34, -OY/2 + T/2),  # water-level window, front
)

# Cover: plate + locating lip, refill opening, hose port, sensor-cable port, vent, float hanger
plate = rr(OX, OY, R, 3, H)
lip_o = rr(OX - 2*T - 0.6, OY - 2*T - 0.6, R - T, 4, H - 4)
lip_i = rr(OX - 2*T - 4.6, OY - 2*T - 4.6, R - T - 2, 6, H - 5)
lip = diff(lip_o, lip_i, box([T + 1.2, OY, 10], [part_x, 0, H - 4]))
fill_x, fill_y = tank_x - 12, 8
hose_x, hose_y = tank_x + 30, -35
float_x, float_y = tank_x + 28, 30
post_len = H - (F + 45)
post = box([10, 10, post_len], [float_x, float_y, H - post_len/2])
foot = box([28, 14, 3], [float_x + 9, float_y, H - post_len + 1.5])
cover = union(plate, lip, post, foot)
cover = diff(
    cover,
    rr(56, 70, 14, 10, H - 1, fill_x, fill_y),                        # refill opening
    cy(P['hose_d']/2 + 1, 10, H - 1, hose_x, hose_y),                 # hose port (hose + float wires)
    cy(P['float_hole']/2, 6, H - post_len - 1, float_x + 16, float_y),  # float switch M8 thread hole
    cy(3.5, 10, H - 1, elec_x, -42),                                  # soil-sensor cable port
    *[box([2.5, 26, 10], [elec_x + dx, 22, H + 1.5]) for dx in (-12, -6, 0, 6, 12)],   # vent
)

# Refill lid with locating lip and finger notch
lid = union(rr(64, 78, 18, 3, H + 3, fill_x, fill_y),
            rr(55.2, 69.2, 13.6, 3, H, fill_x, fill_y))
lid = diff(lid, cy(7, 6, H + 4.6, fill_x, fill_y + 39))

# ---------------- sensor cap ----------------
# The soil sensor stands in the soil on its own; the cap slides over its electronics, lets the
# cable out through a slot in the top and holds the hose end beside the sensor.
# Sensor frame: board in the x-z plane, back face at y = 0, board top edge at z = 0.
S = SENSOR


def blk(lo, hi):
    lo = np.array(lo, float); hi = np.array(hi, float); return box(hi - lo, (lo + hi) / 2)


def rblk(lo, hi, r):
    lo = np.array(lo, float); hi = np.array(hi, float)
    m = [blk([lo[0] + r, lo[1], lo[2]], [hi[0] - r, hi[1], hi[2]]), blk([lo[0], lo[1] + r, lo[2]], [hi[0], hi[1] - r, hi[2]])]
    m += [cy(r, hi[2] - lo[2], lo[2], x, y) for x in (lo[0] + r, hi[0] - r) for y in (lo[1] + r, hi[1] - r)]
    return union(*m)


s_hw = S['board_w']/2 + S['clear']
s_mid = S['board_w']/2 - S['edge_grip']
s_yb = -S['back_h'] - S['clear']
s_yf = S['board_t'] + S['front_h'] + S['clear']
s_zl = -(S['elec_h'] - S['cover_gap'])
s_zi = S['head']
s_zt = s_zi + S['top']
s_yc = (s_yb + s_yf) / 2
s_hx = S['hose_offset']
sw = S['wall']
cap = union(
    rblk([-s_hw - sw, s_yb - sw, s_zl], [s_hw + sw, s_yf + sw, s_zt], 3),
    blk([s_hw, s_yc - 5, s_zt - 5], [s_hx, s_yc + 5, s_zt]),                        # hose arm
    cy(S['hose_hole']/2 + 2, 16, s_zt - 16, s_hx, s_yc),                            # hose ring
)
cap = diff(
    cap,
    blk([-s_hw, -S['clear'], s_zl - 1], [s_hw, S['board_t'] + S['clear'], 0]),       # side grooves, stop at board top
    blk([-s_mid, s_yb, s_zl - 1], [s_mid, s_yf, s_zi]),                             # component pocket + plug room
    blk([-S['cable_slot']/2, S['board_t'] + 1, s_zi - .1], [S['cable_slot']/2, s_yf + sw + 1, s_zt + 1]),  # cable slot, open to the front
    cy(S['hose_hole']/2, 18, s_zt - 17, s_hx, s_yc),                                # hose hole
)

parts = {'base-shell': shell, 'cover': cover, 'refill-lid': lid, 'sensor-cap': cap}
colours = {'base-shell': '#eee9df', 'cover': '#eee9df', 'refill-lid': '#879b86', 'sensor-cap': '#365442'}

report = {'params': P, 'sensor': SENSOR, 'envelope_mm': [round(OX, 1), round(OY, 1), round(H + 6, 1)], 'parts': {}}
for name, m in parts.items():
    assert m.is_volume and m.is_watertight and len(m.split()) == 1, name
    printable = m.copy()
    if name in ('cover', 'refill-lid', 'sensor-cap'):   # print upside down: top face on the bed, no supports
        printable.apply_transform(tm.transformations.rotation_matrix(math.pi, [1, 0, 0]))
    printable.apply_translation(-printable.bounds[0])
    printable.export(OUT / 'stl' / f'{name}.stl')
    chk = tm.load_mesh(OUT / 'stl' / f'{name}.stl')
    assert chk.is_volume and chk.is_watertight and len(chk.split()) == 1, name
    report['parts'][name] = {'bounds_mm': np.round(chk.extents, 1).tolist(),
                             'volume_cm3': round(float(chk.volume) / 1000, 1),
                             'area_cm2': round(float(chk.area) / 100, 1)}


def material(m, name, color, alpha=1, rough=.65):
    m = m.copy(); srgb = tm.visual.color.hex_to_rgba(color)[:3].astype(float) / 255
    linear = np.where(srgb <= .04045, srgb/12.92, ((srgb + .055)/1.055)**2.4)
    m.visual = tm.visual.TextureVisuals(material=PBRMaterial(
        name=name, baseColorFactor=np.r_[linear, alpha], roughnessFactor=rough, metallicFactor=0,
        doubleSided=True, alphaMode='BLEND' if alpha < 1 else 'OPAQUE'))
    return m


def tube(a, b, r):
    a = np.array(a, float); b = np.array(b, float)
    m = tm.creation.cylinder(radius=r, height=np.linalg.norm(b - a), sections=20)
    m.apply_transform(tm.geometry.align_vectors([0, 0, 1], b - a)); m.apply_translation((a + b)/2); return m


def add(scene, m, name, color, alpha=1, rough=.65):
    scene.add_geometry(material(m, name, color, alpha, rough), node_name=name, geom_name=name)


def references(scene):
    tw, td, th_ = P['tank_w'], P['tank_d'], P['tank_h']
    glass = diff(rr(tw, td, 6, th_, F + .5, tank_x), rr(tw - 4, td - 4, 4, th_, F + 2.5, tank_x))
    add(scene, glass, 'ref_tank', '#a6c5bb', .28, .15)
    add(scene, rr(tw - 5, td - 5, 4, 70, F + 3, tank_x), 'ref_water', '#76b5b5', .55, .15)
    add(scene, box([30, 24, 26], [hose_x, hose_y, F + 16]), 'ref_pump', '#34453f')
    add(scene, cy(6, 18, F + 34, float_x + 16, float_y), 'ref_float', '#d9d6cc')
    add(scene, box([10, 80, 54], [elec_x + 14, 0, F + 50]), 'ref_breadboard', '#f4f2ec')
    add(scene, box([4, 52, 28], [elec_x + 7, 0, F + 52]), 'ref_esp32', '#2d3a36')
    add(scene, box([16, 26, 18], [elec_x - 10, -30, F + 10]), 'ref_relay', '#2d5fa8')
    for i, (a, b) in enumerate(zip([[hose_x, hose_y, F + 29], [hose_x, hose_y, H + 30]], [[hose_x, hose_y, H + 30], [hose_x, hose_y, H + 30]])):
        if np.linalg.norm(np.subtract(a, b)) > 0:
            add(scene, tube(a, b, 4.5), f'ref_hose_{i}', '#cfe3e3', .8, .3)


BAND = 8   # mm: filament colour change height (forest green below, ivory above)


def add_shell(scene, m, name='base-shell'):
    lo = tm.boolean.intersection([m, box([OX + 10, OY + 10, BAND], [0, 0, BAND/2])], engine='manifold')
    hi = tm.boolean.intersection([m, box([OX + 10, OY + 10, H], [0, 0, BAND + H/2])], engine='manifold')
    add(scene, lo, name + '-band', '#25463b'); add(scene, hi, name, colours['base-shell'])


def export(scene, path):
    s = scene.copy(); s.apply_transform(tm.transformations.scale_matrix(.001)); s.export(path)


# Assembly: base unit closed
asm = tm.Scene()
add_shell(asm, parts['base-shell'])
for name in ('cover', 'refill-lid'):
    add(asm, parts[name], name, colours[name])
add(asm, box([14, 6, 9], [elec_x, OY/2 + 1, 14]), 'ref_usb', '#2d3a36')
add(asm, diff(rr(P['tank_w'], P['tank_d'], 6, P['tank_h'], F + .5, tank_x), rr(P['tank_w'] - 4, P['tank_d'] - 4, 4, P['tank_h'], F + 2.5, tank_x)), 'ref_tank', '#a6c5bb', .28, .15)
add(asm, rr(P['tank_w'] - 5, P['tank_d'] - 5, 4, 70, F + 3, tank_x), 'ref_water', '#76b5b5', .7, .15)
export(asm, OUT / 'base-unit.glb')

# Exploded: cover + lid lifted, references visible
exp = tm.Scene()
add_shell(exp, parts['base-shell'])
add(exp, move(parts['cover'], [0, 0, 95]), 'cover', colours['cover'])
add(exp, move(parts['refill-lid'], [0, 0, 135]), 'refill-lid', colours['refill-lid'])
references(exp)
export(exp, OUT / 'base-unit-exploded.glb')

# Sensor cap on a pot: sensor pushed into the soil up to its line, hose and cable leaving the cap
pot = tm.Scene()
soil_z = -S['elec_h']
pot_r, pot_c = 75, [20, -40]
add(pot, diff(cy(pot_r + 6, 108, -120, *pot_c), cy(pot_r, 110, -119, *pot_c)), 'ref_pot', '#b9684a', 1, .8)
add(pot, cy(pot_r - .3, soil_z + 60, -60, *pot_c), 'ref_soil', '#42362a', 1, .98)
add(pot, blk([-S['board_w']/2, 0, -98], [S['board_w']/2, S['board_t'], 0]), 'ref_sensor', '#202020', 1, .4)
add(pot, cap, 'sensor-cap', colours['sensor-cap'])
pts = [[s_hx, s_yc, s_zt - 14], [s_hx, s_yc, s_zt + 14], [s_hx + 6, s_yc, s_zt + 26], [s_hx + 22, s_yc + 2, s_zt + 33], [s_hx + 60, s_yc + 4, s_zt + 34]]
for i in range(len(pts) - 1):
    add(pot, tube(pts[i], pts[i + 1], 4), f'ref_hose_{i}', '#d6e6e4', .85, .3)
pts = [[0, s_yc, s_zt - 2], [0, s_yc, s_zt + 12], [-6, s_yc - 3, s_zt + 22], [-50, s_yc - 8, s_zt + 26]]
for i in range(len(pts) - 1):
    add(pot, tube(pts[i], pts[i + 1], 1.9), f'ref_cable_{i}', '#2b2b2b', 1, .5)
export(pot, OUT / 'sensor-cap-on-pot.glb')

# One GLB per printed part, assembled orientation, centred, for shopping-list images
for name in parts:
    sc = tm.Scene()
    if name == 'base-shell': add_shell(sc, parts[name])
    else: add(sc, parts[name], name, colours[name])
    b = sc.bounds; sc.apply_translation([-(b[0][0] + b[1][0])/2, -(b[0][1] + b[1][1])/2, -b[0][2]])
    export(sc, OUT / f'part-{name}.glb')

(OUT / 'mesh-report.json').write_text(json.dumps(report, indent=2))

# Embed the three viewer GLBs so prototypes/model/index.html also works when opened from disk (file://).
VIEWER = OUT.parent / 'prototypes' / 'model'
if VIEWER.is_dir():
    import base64
    embedded = {f: base64.b64encode((OUT / f).read_bytes()).decode('ascii')
                for f in ('base-unit.glb', 'base-unit-exploded.glb', 'sensor-cap-on-pot.glb')}
    (VIEWER / 'models-data.js').write_text(
        '// Generated by models/build_model.py: viewer GLB files embedded as base64 so the viewer works from file://. Do not edit.\n'
        'window.PLANTSIGNAL_GLB = ' + json.dumps(embedded) + ';\n', encoding='utf-8')

print(json.dumps(report, indent=2))
