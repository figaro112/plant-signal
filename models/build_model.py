"""PlantSignal design 05: two-part ring on a bought jar, with a hanging electronics box, plus the sensor cap.
mm CAD, metre GLB. Toolchain: trimesh + manifold3d (see requirements.txt).
The jar sizes are placeholders taken from the shop label (10 x 10 x 13.5 cm, 0.85 L): measure the real jar,
its wooden lid and the soil sensor, then edit JAR / PARAMS / SENSOR and rerun.
"""
from pathlib import Path
import json, math
import numpy as np
import trimesh as tm
from trimesh.visual.material import PBRMaterial

OUT = Path(__file__).resolve().parent
(OUT / 'stl').mkdir(parents=True, exist_ok=True)

# Bought storage jar with acacia lid, 0.85 L (placeholder: label says 10 x 10 x 13.5 cm including the lid).
JAR = {
    'w': 100, 'd': 100, 'h': 123,      # outer size of the jar body, without the lid
    'corner_r': 10,                    # outer corner radius seen from above
    'wall': 2.5,
    'mouth': 95,                       # inside width of the jar mouth (square)
    'lid_top': 102, 'lid_top_h': 10,   # wooden lid: top plate
    'lid_plug': 92, 'lid_plug_h': 8,   # wooden lid: part that plugs into the mouth (with its silicone band)
}
PARAMS = {
    'wall': 2.4,           # ring plug wall
    'box_wall': 1.8,       # electronics box walls, floor and the cover's outer wall (thin = shorter print)
    'seal_gap': 1.5,       # self-adhesive silicone strip between the ring plug and the jar mouth, per side
    'plug_depth': 10,      # how deep the lower ring plugs into the jar mouth
    'ring_out': 112,       # outer size of the ring above the rim
    'gallery_h': 18,       # space under the wooden lid where the hose and cables leave the jar
    'seat_h': 9,           # lid seat on top of the gallery; the wooden lid plugs in here
    'box_gap': 7,          # gap between the jar wall and the box wall: drip channel, open at the bottom
    'box_w': 47,           # outer width of the electronics box
    'box_floor_z': 2,      # box floor above the table (the box hangs from the ring)
    'floor_fillet': 8,     # 45° fillets inside the box along the two long walls; shorten the floor bridge
    'hose_hole': 7.8,      # silicone hose 6 x 8 mm: hole slightly smaller than 8 mm, so the hose seals itself
    'hose_x': 38,          # hose port position along the front face (next to the box)
    'pg7_hole': 12.5,      # PG7 cable gland (pump cable, float cable, spare)
    'pg9_hole': 15.2,      # PG9 cable gland (soil-sensor cable: its DuPont plugs fit through)
    'gland_wall': 7.4,     # wall left where a gland is screwed in
    'float_hole': 8.5,     # float switch, M8 thread
    'float_tab_z': 58,     # height of the float tab above the table: the pump stops when the float drops below it
    'float_y': 20,
    'screw_hole': 3.2, 'screw_clear': 3.5,   # M3 nylon screws
    'nut_w': 5.8, 'nut_t': 2.7,              # M3 nut slot (nut slides in from the side)
    'usb_notch_w': 12, 'usb_notch_h': 10, 'usb_y': 24,   # notch in the box's outer wall
    'cover_t': 3,
    'skirt_h': 5,          # cover skirt that hangs over the outside of the ring and the box
    'vent_d': 1.6,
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


def bar(r, a, b, sections=64):
    """Cylinder of radius r from point a to point b (any direction)."""
    a = np.array(a, float); b = np.array(b, float)
    m = tm.creation.cylinder(radius=r, height=np.linalg.norm(b - a), sections=sections)
    m.apply_transform(tm.geometry.align_vectors([0, 0, 1], b - a)); m.apply_translation((a + b)/2); return m


def box(size, pos):
    m = tm.creation.box(extents=size); m.apply_translation(pos); return m


def blk(lo, hi):
    lo = np.array(lo, float); hi = np.array(hi, float); return box(hi - lo, (lo + hi) / 2)


def move(m, v):
    m = m.copy(); m.apply_translation(v); return m


def union(*m): return tm.boolean.union(list(m), engine='manifold')
def diff(a, *b): return tm.boolean.difference([a, *b], engine='manifold')


# ---------------- key heights and positions ----------------
T = P['wall']
BW = P['box_wall']
H = JAR['h']                                   # jar rim
mouth_r = JAR['corner_r'] - JAR['wall']
plug_o = JAR['mouth'] - 2 * P['seal_gap']      # ring plug, outside
plug_i = plug_o - 2 * T                        # ring plug, inside (= gallery inside)
z_seat = H + P['gallery_h']                    # bottom of the lid seat
z_top = z_seat + P['seat_h']                   # top of the lower ring and of the box walls
RO = P['ring_out']
bx0 = JAR['w'] / 2 + P['box_gap']              # box wall facing the jar
bx1 = bx0 + P['box_w']                         # outside of the box (outer wall belongs to the cover)
by = JAR['d'] / 2                              # box half depth (same depth as the jar)
zf = P['box_floor_z']
z_cab = H + P['gallery_h'] / 2                 # height of the hose port and the cable glands
fy, ftz = P['float_y'], P['float_tab_z']
gland_y = (-12, 12)                            # pump cable, float cable
ring_screws = [(-RO/2 + 3, RO/2 - 3), (-RO/2 + 3, -RO/2 + 3)]
box_screws = [(bx1 - BW - 4.5, by - BW - 4), (bx1 - BW - 4.5, -(by - BW - 4))]

# ---------------- lower ring L (with the electronics box) ----------------
ring = diff(rr(RO, RO, 12, z_top - H, H),
            rr(plug_i, plug_i, mouth_r - P['seal_gap'] - T, P['gallery_h'] + 1.5, H - 0.5),    # gallery, overlaps the seat cut so the opening goes through
            rr(JAR['mouth'], JAR['mouth'], mouth_r, P['seat_h'] + 1, z_seat))                   # lid seat
plug = diff(rr(plug_o, plug_o, mouth_r - P['seal_gap'], P['plug_depth'] + 0.5, H - P['plug_depth']),
            rr(plug_i, plug_i, mouth_r - P['seal_gap'] - T, P['plug_depth'] + 2, H - P['plug_depth'] - 1))
hose_boss = blk([P['hose_x'] - 10, -RO/2 - 7, H], [P['hose_x'] + 10, -RO/2 + 0.5, z_top])   # front = -y; full height so it starts on the bed
# float arm hangs from the plug on the box side; the gusset lets the tab print with little support
ax0, ax1 = plug_i/2 - 2.4, plug_i/2 + 1.2
arm = blk([ax0, fy - 8, ftz], [ax1, fy + 8, H - P['plug_depth'] + 0.5])
tab = blk([18, fy - 8, ftz], [ax1, fy + 8, ftz + 4])
gus = tm.convex.convex_hull(np.array([[x, y, z] for y in (fy - 8, fy + 8)
                                      for x, z in ((ax0, ftz + 4), (ax0 - 8, ftz + 4), (ax0, ftz + 12))]))
# box: floor and all four walls, so the floor is bridged between walls on every side when printed upside down;
# the top belongs to the cover
floor = blk([bx0, -by, zf], [bx1, by, zf + BW])
w_jar = blk([bx0, -by, zf], [bx0 + BW, by, z_top])
w_out = blk([bx1 - BW, -by, zf], [bx1, by, z_top])
w_front = blk([bx0, by - BW, zf], [bx1, by, z_top])
w_back = blk([bx0, -by, zf], [bx1, -by + BW, z_top])
bridge = blk([RO/2 - 0.5, -by, H], [bx0 + 0.5, by, z_top])
bosses = [blk([x - 4.5, min(y - 4.5, -by + BW - 0.5) if y < 0 else y - 4.5, z_top - 10],
              [x + 4.5, max(y + 4.5, by - BW + 0.5) if y > 0 else y + 4.5, z_top]) for x, y in box_screws]
# 45° fillets along the two long box walls shorten the floor's bridge when the part prints upside down
fil = P['floor_fillet']
fillets = [tm.convex.convex_hull(np.array([[x, y, z] for y in (-by + 0.5, by - 0.5)
                                           for x, z in ((xw, zf + BW - 0.1), (xw + d * fil, zf + BW - 0.1), (xw, zf + BW + fil))]))
           for xw, d in ((bx0 + BW - 0.1, 1), (bx1 - BW + 0.1, -1))]
lower = union(ring, plug, hose_boss, arm, tab, gus, floor, w_jar, w_out, w_front, w_back, bridge, *fillets, *bosses)

cuts = [
    bar(P['hose_hole']/2, [P['hose_x'], -plug_i/2 + 2, z_cab], [P['hose_x'], -RO/2 - 8, z_cab]),        # hose port
    cy(P['float_hole']/2, 8, ftz - 2, 26, fy),                                                        # float switch M8
    bar(P['pg9_hole']/2, [bx0 + 15, -by + BW + 1, z_cab], [bx0 + 15, -by - 1, z_cab]),             # PG9 soil sensor
    bar(P['pg7_hole']/2, [bx1 - 20, by + 1, 62], [bx1 - 20, by - BW - 1, 62]),                       # PG7 spare (back)
    blk([bx1 - BW - P['floor_fillet'] - 1, P['usb_y'] - P['usb_notch_w']/2, zf - 1], [bx1 + 1, P['usb_y'] + P['usb_notch_w']/2, zf + P['usb_notch_h']]),  # USB notch, open at the bottom
]
for y in gland_y:   # PG7 glands from the gallery into the box, nut pocket on the gallery side
    cuts.append(bar(P['pg7_hole']/2, [plug_i/2 - 1, y, z_cab], [bx0 + BW + 1, y, z_cab]))
    cuts.append(bar(8, [plug_i/2 - 1, y, z_cab], [bx0 + BW - P['gland_wall'], y, z_cab]))
# vent: small labyrinth from the gallery up inside the front wall and out at the top
vx, vy = -30, -(JAR['mouth']/2 + RO/2) / 2
cuts += [bar(P['vent_d']/2, [vx, -plug_i/2 + 1, H + 4], [vx, vy, H + 4]),
         bar(P['vent_d']/2, [vx, vy, H + 4], [vx, vy, z_top - 8]),
         bar(P['vent_d']/2, [vx, vy, z_top - 8], [vx, -RO/2 - 1, z_top - 8])]   # exits below the cover's skirt
# screw holes and nut slots
for x, y in ring_screws:
    cuts.append(cy(P['screw_hole']/2, 13, z_top - 12.5, x, y))
    cuts.append(blk([-RO/2 - 1, y - P['nut_w']/2, z_top - 7 - P['nut_t']/2], [x + 3, y + P['nut_w']/2, z_top - 7 + P['nut_t']/2]))
for x, y in box_screws:
    cuts.append(cy(P['screw_hole']/2, 11, z_top - 10.5, x, y))
    cuts.append(blk([x - 9, y - P['nut_w']/2, z_top - 5 - P['nut_t']/2], [x + 3, y + P['nut_w']/2, z_top - 5 + P['nut_t']/2]))
lower = diff(lower, *cuts)

# ---------------- upper cover U ----------------
# A flat plate over the ring and the box with a 5 mm skirt around the outside: the skirt stiffens the
# narrow frame around the wooden lid and locates the cover on the lower ring.
cl, sk = 0.3, P['skirt_h']


def footprint(grow, h, z):
    return union(rr(RO + 2*grow, RO + 2*grow, 12 + grow, h, z),
                 blk([RO/2 - 3, -by - grow, z], [bx1 + grow, by + grow, z + h]))


plate = diff(footprint(cl + BW, P['cover_t'], z_top),
             rr(JAR['lid_top'] + 1.5, JAR['lid_top'] + 1.5, 9, P['cover_t'] + 2, z_top - 1))
skirt = diff(footprint(cl + BW, sk + 0.5, z_top - sk), footprint(cl, sk + 2, z_top - sk - 1),
             blk([P['hose_x'] - 10 - cl, -RO/2 - 9, z_top - sk - 1], [P['hose_x'] + 10 + cl, -RO/2 + 1, z_top]))   # gap for the hose boss
upper = diff(union(plate, skirt),
             *[cy(P['screw_clear']/2, P['cover_t'] + 2, z_top - 1, x, y) for x, y in ring_screws + box_screws])

# ---------------- sensor cap ----------------
# The soil sensor stands in the soil on its own; the cap slides over its electronics, lets the
# cable out through a slot in the top and holds the hose end beside the sensor.
# Sensor frame: board in the x-z plane, back face at y = 0, board top edge at z = 0.
S = SENSOR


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

parts = {'lower-ring': lower, 'upper-cover': upper, 'sensor-cap': cap}
colours = {'lower-ring': '#eee9df', 'upper-cover': '#879b86', 'sensor-cap': '#365442'}
PETG = 1.27   # g/cm3

report = {'jar': JAR, 'params': P, 'sensor': SENSOR,
          'envelope_mm': [round(RO + 2*(0.3 + BW) + bx1 - RO/2, 1), round(max(RO, 2*by) + 7, 1), round(z_top + JAR['lid_top_h'], 1)],
          'parts': {}}
for name, m in parts.items():
    assert m.is_volume and m.is_watertight and len(m.split()) == 1, name
    printable = m.copy()
    # all three print upside down: the flat top face on the bed, no supports except a small one under the float tab
    printable.apply_transform(tm.transformations.rotation_matrix(math.pi, [1, 0, 0]))
    printable.apply_translation(-printable.bounds[0])
    printable.export(OUT / 'stl' / f'{name}.stl')
    chk = tm.load_mesh(OUT / 'stl' / f'{name}.stl')
    assert chk.is_volume and chk.is_watertight and len(chk.split()) == 1, name
    report['parts'][name] = {'bounds_mm': np.round(chk.extents, 1).tolist(),
                             'volume_cm3': round(float(chk.volume) / 1000, 1),
                             'solid_mass_g': round(float(chk.volume) / 1000 * PETG, 1),
                             'area_cm2': round(float(chk.area) / 100, 1)}


def material(m, name, color, alpha=1, rough=.65):
    m = m.copy(); srgb = tm.visual.color.hex_to_rgba(color)[:3].astype(float) / 255
    linear = np.where(srgb <= .04045, srgb/12.92, ((srgb + .055)/1.055)**2.4)
    m.visual = tm.visual.TextureVisuals(material=PBRMaterial(
        name=name, baseColorFactor=np.r_[linear, alpha], roughnessFactor=rough, metallicFactor=0,
        doubleSided=True, alphaMode='BLEND' if alpha < 1 else 'OPAQUE'))
    return m


def add(scene, m, name, color, alpha=1, rough=.65):
    scene.add_geometry(material(m, name, color, alpha, rough), node_name=name, geom_name=name)


def path(scene, name, pts, r, color, alpha=1, rough=.5):
    for i in range(len(pts) - 1):
        add(scene, union(bar(r, pts[i], pts[i + 1], 20), *( [tm.creation.icosphere(2, r).apply_translation(pts[i + 1])] if i < len(pts) - 2 else [])),
            f'{name}_{i}', color, alpha, rough)


def ref_jar(scene, lid_dz=0):
    glass = diff(rr(JAR['w'], JAR['d'], JAR['corner_r'], H, 0), rr(JAR['mouth'], JAR['mouth'], mouth_r, H, JAR['wall']))
    add(scene, glass, 'ref_jar', '#a6c5bb', .28, .15)
    add(scene, rr(JAR['mouth'] - 1, JAR['mouth'] - 1, mouth_r, 78, JAR['wall'] + .5), 'ref_water', '#76b5b5', .55, .15)
    seal = diff(rr(JAR['mouth'] - .2, JAR['mouth'] - .2, mouth_r, 8, H - 9), rr(plug_o - .2, plug_o - .2, mouth_r - 1.5, 10, H - 10))
    add(scene, seal, 'ref_seal_strip', '#3a3f44', 1, .9)
    lid = union(rr(JAR['lid_plug'], JAR['lid_plug'], mouth_r, JAR['lid_plug_h'] + .5, z_top - JAR['lid_plug_h']),
                rr(JAR['lid_top'], JAR['lid_top'], JAR['corner_r'], JAR['lid_top_h'], z_top))
    add(scene, move(lid, [0, 0, lid_dz]), 'ref_wooden_lid', '#9a6a3f', 1, .8)


def ref_inside(scene):
    add(scene, box([32, 24, 26], [-25, -8, JAR['wall'] + 13]), 'ref_pump', '#34453f')
    add(scene, union(cy(4, 44, ftz - 36, 26, fy), cy(9, 18, ftz - 32, 26, fy)), 'ref_float', '#d9d6cc')
    for i, y in enumerate(gland_y):
        add(scene, bar(6.5, [bx0 + BW, y, z_cab], [bx0 + BW + 9, y, z_cab]), f'ref_gland_{i}', '#2d3a36')
    add(scene, bar(7.8, [bx0 + 15, -by, z_cab], [bx0 + 15, -by - 10, z_cab]), 'ref_gland_pg9', '#2d3a36')
    add(scene, bar(6.5, [bx1 - 20, by, 62], [bx1 - 20, by + 9, 62]), 'ref_gland_spare', '#2d3a36')
    ex = bx0 + BW
    add(scene, blk([ex + .5, -42, 12], [ex + 9, 13, 94]), 'ref_breadboard', '#f4f2ec')
    add(scene, blk([ex + 14, 10, 30], [ex + 26, 38, 82]), 'ref_esp32', '#2d3a36')
    add(scene, blk([ex + 16, 20, 18], [ex + 24, 28, 30]), 'ref_usb_plug', '#9aa1a6')
    add(scene, blk([ex + 14, -40, 98], [ex + 33, 10, 124]), 'ref_relay', '#2d5fa8')
    hose = [[-37, -8, JAR['wall'] + 26], [-37, -8, 95], [10, -25, H - 14], [P['hose_x'], -40, z_cab], [P['hose_x'], -RO/2 - 9, z_cab]]
    path(scene, 'ref_hose', hose, 4, '#cfe3e3', .85, .3)
    path(scene, 'ref_pump_cable', [[-14, -8, JAR['wall'] + 24], [10, -10, 90], [34, -12, H - 12], [plug_i/2 - 2, -12, z_cab], [ex + 12, -12, z_cab], [ex + 14, -14, 112]], 1.6, '#2b2b2b')
    path(scene, 'ref_float_cable', [[26, fy, ftz + 8], [34, 14, H - 12], [plug_i/2 - 2, 12, z_cab], [ex + 12, 12, z_cab], [ex + 16, 14, 128], [ex + 18, 16, 126]], 1.6, '#3a3a3a')
    path(scene, 'ref_sensor_cable', [[ex + 9, -6, 70], [ex + 13, -30, z_cab - 2], [bx0 + 15, -by + 4, z_cab], [bx0 + 15, -by - 11, z_cab]], 1.9, '#2b2b2b')
    path(scene, 'ref_usb_cable', [[ex + 20, 24, 18], [ex + 20, 24, zf + 6], [bx1 + 6, 24, zf + 5], [bx1 + 30, 24, 1.5]], 1.8, '#2b2b2b')


def export(scene, path_):
    s = scene.copy(); s.apply_transform(tm.transformations.scale_matrix(.001)); s.export(path_)


# Assembly: jar unit closed
asm = tm.Scene()
add(asm, lower, 'lower-ring', colours['lower-ring'])
add(asm, upper, 'upper-cover', colours['upper-cover'])
ref_jar(asm)
path(asm, 'ref_hose', [[P['hose_x'], -RO/2, z_cab], [P['hose_x'], -RO/2 - 30, z_cab], [P['hose_x'] - 4, -RO/2 - 60, z_cab - 30]], 4, '#cfe3e3', .85, .3)
path(asm, 'ref_sensor_cable', [[bx0 + 15, -by, z_cab], [bx0 + 15, -by - 30, z_cab], [bx0 + 10, -by - 62, z_cab - 30]], 1.9, '#2b2b2b')
export(asm, OUT / 'jar-unit.glb')

# Opened: cover and wooden lid lifted, everything inside visible
opn = tm.Scene()
add(opn, lower, 'lower-ring', colours['lower-ring'])
add(opn, move(upper, [0, 0, 80]), 'upper-cover', colours['upper-cover'])
ref_jar(opn, lid_dz=125)
ref_inside(opn)
export(opn, OUT / 'jar-unit-opened.glb')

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
    add(pot, bar(4, pts[i], pts[i + 1], 20), f'ref_hose_{i}', '#d6e6e4', .85, .3)
pts = [[0, s_yc, s_zt - 2], [0, s_yc, s_zt + 12], [-6, s_yc - 3, s_zt + 22], [-50, s_yc - 8, s_zt + 26]]
for i in range(len(pts) - 1):
    add(pot, bar(1.9, pts[i], pts[i + 1], 20), f'ref_cable_{i}', '#2b2b2b', 1, .5)
export(pot, OUT / 'sensor-cap-on-pot.glb')

# One GLB per printed part, assembled orientation, centred
for name in parts:
    sc = tm.Scene()
    add(sc, parts[name], name, colours[name])
    b = sc.bounds; sc.apply_translation([-(b[0][0] + b[1][0])/2, -(b[0][1] + b[1][1])/2, -b[0][2]])
    export(sc, OUT / f'part-{name}.glb')

(OUT / 'mesh-report.json').write_text(json.dumps(report, indent=2))

# Embed the three viewer GLBs so prototypes/model/index.html also works when opened from disk (file://).
VIEWER = OUT.parent / 'prototypes' / 'model'
if VIEWER.is_dir():
    import base64
    embedded = {f: base64.b64encode((OUT / f).read_bytes()).decode('ascii')
                for f in ('jar-unit.glb', 'jar-unit-opened.glb', 'sensor-cap-on-pot.glb')}
    (VIEWER / 'models-data.js').write_text(
        '// Generated by models/build_model.py: viewer GLB files embedded as base64 so the viewer works from file://. Do not edit.\n'
        'window.PLANTSIGNAL_GLB = ' + json.dumps(embedded) + ';\n', encoding='utf-8')

print(json.dumps(report['parts'], indent=2))
