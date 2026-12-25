"""Draw the one-breadboard layout planned for the printed box -> assets/electronics/breadboard-print-plan.png

One 30-row half of the 750-pin breadboard plus one rail strip (5 V + / GND -).
ESP32 side-A pins in column a, rows 1-15 (VIN in row 1, USB end); the body and
side B hang past the left edge, so b-e and f-j stay free. The as-built layout
for the temporary box is drawn by draw_breadboard.py.
Run: python3 tools/draw_breadboard_print.py
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle, Circle

COLS = "abcdefghij"
ROWS = 30


def cx(col):
    i = COLS.index(col)
    return i + (1.0 if i >= 5 else 0.0)


def ry(row):
    return -(row - 1)


RAIL_P = cx("j") + 2.0
RAIL_M = cx("j") + 3.0
RED, BLUE, BLACK = "#d62728", "#1f77b4", "#222222"
C_FLOAT, C_RELAY, C_SENS, C_PUMP = "#9467bd", "#ff7f0e", "#2ca02c", "#8c564b"

fig, ax = plt.subplots(figsize=(19, 13.3), dpi=100)
ax.set_aspect("equal")
ax.axis("off")

ax.add_patch(FancyBboxPatch((-0.8, ry(30) - 0.8), cx("j") + 1.6, 30.6,
             boxstyle="round,pad=0.1", fc="#f4f2ec", ec="#999"))
ax.add_patch(FancyBboxPatch((RAIL_P - 0.7, ry(30) - 0.8), 2.4, 30.6,
             boxstyle="round,pad=0.1", fc="#f4f2ec", ec="#999"))
ax.plot([RAIL_P - 0.45] * 2, [0.6, ry(30) - 0.6], color=RED, lw=2)
ax.plot([RAIL_M + 0.45] * 2, [0.6, ry(30) - 0.6], color=BLUE, lw=2)
ax.text(RAIL_P - .3, 1.3, "+ 5 V", ha="right", color=RED, fontsize=12, weight="bold")
ax.text(RAIL_M + .3, 1.3, "− GND", ha="left", color=BLUE, fontsize=12, weight="bold")
for r in range(1, ROWS + 1):
    for c in COLS:
        ax.add_patch(Rectangle((cx(c) - .17, ry(r) - .17), .34, .34, fc="#bbb", ec="none"))
    for x in (RAIL_P, RAIL_M):
        ax.add_patch(Rectangle((x - .17, ry(r) - .17), .34, .34, fc="#bbb", ec="none"))
    ax.text((cx("e") + cx("f")) / 2, ry(r), str(r), ha="center", va="center", fontsize=8, color="#777")
for c in COLS:
    ax.text(cx(c), 0.9, c, ha="center", fontsize=10, color="#777")

pinsA = ["VIN", "GND", "D13", "D12", "D14", "D27", "D26", "D25",
         "D33", "D32", "D35", "D34", "VN", "VP", "EN"]
pinsB = ["3V3", "GND", "D15", "D2", "D4", "RX2", "TX2", "D5",
         "D18", "D19", "D21", "RX0", "TX0", "D22", "D23"]
xB = cx("a") - 10
ax.add_patch(FancyBboxPatch((xB - 0.6, ry(15) - 0.9), 10 + 1.2, 16.4,
             boxstyle="round,pad=0.1", fc="#1d3d5c", ec="#0b1f33", alpha=.93))
ax.add_patch(Rectangle((xB + 3.6, ry(1) + 0.6), 2.8, 1.6, fc="#aaa", ec="#555"))
ax.text(xB + 6.7, ry(1) + 1.4, "USB-C: needs room past the board end", ha="left", va="center", fontsize=10)
ax.text(xB + 5, ry(8), "ESP32\nDevKit V1\n(chip side up)", ha="center", va="center",
        color="white", fontsize=13, weight="bold")
used = {"VIN", "GND", "D27", "D26", "D34"}
for i, (a, b) in enumerate(zip(pinsA, pinsB)):
    r = i + 1
    ax.add_patch(Circle((cx("a"), ry(r)), .25, fc="gold", ec="k", zorder=5))
    ax.text(cx("a") - .45, ry(r), a, ha="right", va="center", fontsize=9, color="white",
            weight="bold" if a in used else "normal")
    ax.add_patch(Circle((xB, ry(r)), .25, fc="gold", ec="k", zorder=5))
    ax.text(xB + .45, ry(r), b, ha="left", va="center", fontsize=9, color="white",
            weight="bold" if i < 2 else "normal")
ax.text(cx("a") + .3, ry(16.6), "← side A: pins in column a", ha="left", fontsize=10, style="italic")
ax.text(xB - 0.4, ry(16.6), "side B hangs past the board edge", ha="left", fontsize=10, style="italic")


def wire(p, q, color, lw=3, via=None):
    pts = [p] + (via or []) + [q]
    xs, ys = zip(*pts)
    ax.plot(xs, ys, color=color, lw=lw, solid_capstyle="round", zorder=6)
    for x, y in (p, q):
        ax.add_patch(Circle((x, y), .16, fc=color, ec="k", lw=.5, zorder=7))


wire((cx("e"), ry(1)), (RAIL_P, ry(1)), RED)
wire((cx("e"), ry(2)), (RAIL_M, ry(2)), BLACK)
ax.add_patch(Circle(((RAIL_P + RAIL_M) / 2, ry(4)), .55, fc="#333", ec="k", zorder=8))
ax.text(RAIL_M + 1.2, ry(4), "470 µF\nlong leg → +\nstripe → −", va="center", fontsize=9)

ax.add_patch(Rectangle((cx("c") - .5, ry(21) - .5), 1.0, 2.0, fc="#2a9d8f", ec="k", zorder=8))
wire((cx("d"), ry(6)), (cx("d"), ry(20)), C_FLOAT, via=[(cx("d") + .3, ry(6) - .5),
     (cx("d") + .3, ry(19.5))])
wire((cx("e"), ry(21)), (RAIL_M, ry(21)), BLACK)
ax.text(cx("a") - .8, ry(20.5), "screw terminal\nFLOAT SWITCH\nrow 20 → D27\nrow 21 → GND",
        ha="right", va="center", fontsize=10, color=C_FLOAT, weight="bold")

ax.add_patch(Circle((cx("c"), ry(12)), .2, fc=C_SENS, ec="k", zorder=9))
ax.annotate("", xy=(cx("c"), ry(12)), xytext=(cx("c") + 3.3, ry(13.6)),
            arrowprops=dict(arrowstyle="-|>", color=C_SENS, lw=2.5))
ax.text(cx("c") + 3.4, ry(13.9), "sensor AOUT\n(cable from the PG9 gland)",
        fontsize=9, color=C_SENS, weight="bold", va="top")
for r, lab in ((1, "sensor VCC (female plug on 3V3)"), (2, "sensor GND (female plug on GND)")):
    ax.annotate(lab, xy=(xB, ry(r)), xytext=(xB - 9.5, ry(r) + (1.2 if r == 1 else -1.6)),
                fontsize=10, color=C_SENS, weight="bold",
                arrowprops=dict(arrowstyle="-|>", color=C_SENS, lw=2))

RX = RAIL_M + 3.0
ax.add_patch(FancyBboxPatch((RX, ry(13)), 6.0, 6.0, boxstyle="round,pad=0.1",
             fc="#1f4e9c", ec="k", alpha=.9))
ax.text(RX + 3, ry(8.2), "RELAY 5 V\njumper on H", ha="center", color="white",
        fontsize=11, weight="bold")
pins = {"DC+": ry(9.5), "DC−": ry(10.5), "IN": ry(11.5)}
for k, y in pins.items():
    ax.add_patch(Circle((RX, y), .22, fc="gold", ec="k", zorder=9))
    ax.text(RX + .4, y, k, va="center", color="white", fontsize=9)
wire((RAIL_P, ry(9)), (RX, pins["DC+"]), RED, lw=2.5, via=[(RAIL_P + .5, ry(9.5))])
wire((RAIL_M, ry(10)), (RX, pins["DC−"]), BLACK, lw=2.5, via=[(RAIL_M + .5, ry(10.5))])
wire((cx("c"), ry(7)), (RX, pins["IN"]), C_RELAY, lw=2.5,
     via=[(cx("c") + .2, ry(7) + .4), (RAIL_M + 1.2, ry(7) + .4), (RAIL_M + 1.2, ry(11.5))])
out = {"NO": ry(13.6), "COM": ry(14.6), "NC": ry(15.6)}
ax.add_patch(Rectangle((RX + 4.6, ry(16.1)), 1.4, 3.0, fc="#2a9d8f", ec="k"))
for k, y in out.items():
    ax.text(RX + 6.3, y, k + (" (empty)" if k == "NC" else ""), va="center", fontsize=9)
wire((RAIL_P, ry(14)), (RX + 5.3, out["COM"]), RED, lw=2.5, via=[(RAIL_P + .5, ry(15.2)),
     (RX + 3.0, ry(15.2)), (RX + 3.0, out["COM"])])

ax.add_patch(Rectangle((cx("h") - .5, ry(26) - .5), 1.0, 2.0, fc="#2a9d8f", ec="k", zorder=8))
wire((RX + 5.3, out["NO"]), (cx("j"), ry(25)), C_PUMP, lw=2.5,
     via=[(RX + 7.6, out["NO"]), (RX + 7.6, ry(25)), (RAIL_M + .5, ry(25) + .45),
          (cx("j") + .4, ry(25) + .45)])
wire((cx("j"), ry(26)), (RAIL_M, ry(26)), BLACK)
ax.plot([cx("f")] * 2, [ry(25), ry(26)], color="#c96", lw=6, zorder=9)
ax.plot([cx("f") - .2, cx("f") + .2], [ry(25.25)] * 2, color="k", lw=3, zorder=10)
ax.text(cx("e") - .3, ry(25.5), "1N4148\nband ↑ row 25", ha="right", va="center", fontsize=9)
ax.text(cx("h"), ry(31.2), "screw terminal PUMP\nrow 25 = red (+) ← relay NO\nrow 26 = black (−) → GND",
        ha="center", va="top", fontsize=10, color=C_PUMP, weight="bold")

ax.text(xB - 10, 4.2, "PlantSignal — one breadboard, planned for the printed box",
        fontsize=18, weight="bold")
ax.text(xB - 10, 3.0, "Rail + is 5 V from VIN only; 3.3 V goes straight from side B's 3V3 pin to the sensor. "
        "Both ESP32 GND pins are the same ground.", fontsize=11)
ax.set_xlim(xB - 10.5, RX + 12)
ax.set_ylim(ry(30) - 4.5, 5)
fig.savefig("assets/electronics/breadboard-print-plan.png", bbox_inches="tight", facecolor="white")
print("saved")
