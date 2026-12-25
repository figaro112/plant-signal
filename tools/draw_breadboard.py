"""Draw the as-built one-breadboard wiring layout -> assets/electronics/breadboard.png

One 30-row half of the 750-pin breadboard plus one rail strip on the right
(+ = 5 V from VIN, - = GND). The ESP32's side-A pins sit in column f,
rows 16-30, USB end toward row 1; its body lies over a-e and side B hangs past
the left edge. Run: python3 tools/draw_breadboard.py
"""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle, Circle

COLS = "abcdefghij"
ROWS = 30


def cx(col):  # x of a column letter; gap between e and f
    i = COLS.index(col)
    return i + (1.0 if i >= 5 else 0.0)


def ry(row):  # row 1 at the top
    return -(row - 1)


RAIL_P = cx("j") + 2.0   # + line (next to the red line)
RAIL_M = cx("j") + 3.0   # - line (next to the blue line)
RED, BLUE, BLACK = "#d62728", "#1f77b4", "#222222"
C_FLOAT, C_RELAY, C_SENS, C_PUMP = "#2ca02c", "#1f5fbf", "#e377c2", "#8c564b"
ESP_ROW0 = 16            # VIN row

fig, ax = plt.subplots(figsize=(19, 14), dpi=100)
ax.set_aspect("equal")
ax.axis("off")

# board and rail strip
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
    ax.text(cx("j") + 0.75, ry(r), str(r), ha="center", va="center", fontsize=8, color="#777")
for c in COLS:
    ax.text(cx(c), 0.9, c, ha="center", fontsize=10, color="#777")

# USB plug over rows 1-11 (a-e): keep those holes empty
ax.add_patch(Rectangle((cx("a") - .2, ry(12) + .3), 4.4, 11.0, fc="#ffffff", ec="#888",
             ls="--", alpha=.85, zorder=4))
ax.text(cx("c"), ry(6), "USB-C plug\nand cable\n(lies over\nrows 1–11;\nkeep a–e\nempty here)",
        ha="center", va="center", fontsize=10, color="#555", zorder=5)

# ESP32: side A in column f rows 16-30, body over a-e, side B past the left edge
pinsA = ["VIN", "GND", "D13", "D12", "D14", "D27", "D26", "D25",
         "D33", "D32", "D35", "D34", "VN", "VP", "EN"]
pinsB = ["3V3", "GND", "D15", "D2", "D4", "RX2", "TX2", "D5",
         "D18", "D19", "D21", "RX0", "TX0", "D22", "D23"]
xA = cx("f")
xB = xA - 10
ax.add_patch(FancyBboxPatch((xB - 0.6, ry(30) - 0.7), 10 + 1.2, 15.6,
             boxstyle="round,pad=0.1", fc="#1d3d5c", ec="#0b1f33", alpha=.93, zorder=6))
ax.add_patch(Rectangle((xB + 3.6, ry(ESP_ROW0) + 0.6), 2.8, 1.4, fc="#aaa", ec="#555", zorder=7))
ax.text(xB + 5, ry(23), "ESP32\nDevKit V1\n(chip side up,\nUSB toward row 1)",
        ha="center", va="center", color="white", fontsize=12, weight="bold", zorder=8)
usedA = {"VIN", "GND", "D27", "D26", "D34"}
for i, (a, b) in enumerate(zip(pinsA, pinsB)):
    r = ESP_ROW0 + i
    ax.add_patch(Circle((xA, ry(r)), .25, fc="gold", ec="k", zorder=9))
    ax.text(xA - .45, ry(r), a, ha="right", va="center", fontsize=9, color="white", zorder=9,
            weight="bold" if a in usedA else "normal")
    ax.add_patch(Circle((xB, ry(r)), .25, fc="gold", ec="k", zorder=9))
    ax.text(xB + .45, ry(r), b, ha="left", va="center", fontsize=9, color="white", zorder=9,
            weight="bold" if i < 2 else "normal")
ax.text(xB - 0.6, ry(31.6), "side B hangs past the board edge (tape over the bare pins)",
        fontsize=10, style="italic")


def wire(p, q, color, lw=3, via=None):
    pts = [p] + (via or []) + [q]
    xs, ys = zip(*pts)
    ax.plot(xs, ys, color=color, lw=lw, solid_capstyle="round", zorder=10)
    for x, y in (p, q):
        ax.add_patch(Circle((x, y), .16, fc=color, ec="k", lw=.5, zorder=11))


# VIN / GND to the rails
wire((cx("g"), ry(16)), (RAIL_P, ry(16)), RED)
wire((cx("g"), ry(17)), (RAIL_M, ry(17)), "#7b4a2a")
ax.text(RAIL_M + .6, ry(16.5), "VIN → +   GND → −", va="center", fontsize=9)

# float switch screw terminal rows 5/6 (h)
ax.add_patch(Rectangle((cx("h") - .5, ry(6) - .5), 1.0, 2.0, fc="#2a9d8f", ec="k", zorder=8))
wire((cx("g"), ry(21)), (cx("g"), ry(5)), C_FLOAT, via=[(cx("g") + .35, ry(20.6)),
     (cx("g") + .35, ry(5.4))])
wire((cx("i"), ry(6)), (RAIL_M, ry(6)), "#999999")
ax.text(RAIL_M + .6, ry(5.5), "FLOAT SWITCH terminal\nrow 5 ← D27 (green)\nrow 6 → − (white)",
        va="center", fontsize=10, color=C_FLOAT, weight="bold")

# pump row 11: pump red, relay NO, diode band
wire((cx("g"), ry(11)), (cx("g") - 1.8, ry(11)), RED, via=[])
ax.text(cx("a") + 3.0, ry(11), "pump red (+)", ha="right", va="center", fontsize=10,
        color=C_PUMP, weight="bold", zorder=12)
ax.plot([cx("j"), RAIL_M], [ry(11), ry(10)], color="#c96", lw=5, zorder=12)
ax.plot([cx("j") + .25, cx("j") + .25], [ry(10.75), ry(11.15)], color="k", lw=3, zorder=13)
wire((RAIL_M, ry(12)), (RAIL_M + 1.4, ry(12)), BLACK)
ax.text(RAIL_M + 1.6, ry(11.4), "1N4148: band on row 11, other leg −\npump black (−) → − rail",
        va="center", fontsize=9)

# capacitor at the end of the rails
ax.add_patch(Circle(((RAIL_P + RAIL_M) / 2, ry(31.3)), .6, fc="#333", ec="k", zorder=12))
ax.plot([RAIL_P, RAIL_P], [ry(30), ry(30.8)], color="#888", lw=2)
ax.plot([RAIL_M, RAIL_M], [ry(30), ry(30.8)], color="#888", lw=2)
ax.text(RAIL_M + 1.0, ry(31.3), "470 µF across the rails at row 30\nlong leg → +, stripe → −",
        va="center", fontsize=9)

# relay module off the board
RX = RAIL_M + 7.5
ax.add_patch(FancyBboxPatch((RX, ry(26)), 6.0, 7.0, boxstyle="round,pad=0.1",
             fc="#b0203a", ec="k", alpha=.9))
ax.text(RX + 3, ry(21.4), "RELAY 5 V\njumper on H", ha="center", color="white",
        fontsize=11, weight="bold")
inp = {"DC+": ry(20.3), "DC−": ry(21.3), "IN": ry(22.3)}
for k, y in inp.items():
    ax.add_patch(Circle((RX, y), .22, fc="gold", ec="k", zorder=9))
    ax.text(RX + .4, y, k, va="center", color="white", fontsize=9)
out = {"NO": ry(23.6), "COM": ry(24.6), "NC": ry(25.6)}
for k, y in out.items():
    ax.add_patch(Circle((RX + 6.0, y), .22, fc="gold", ec="k", zorder=9))
    ax.text(RX + 5.6, y, k, va="center", ha="right", color="white", fontsize=9)
ax.text(RX + 6.4, out["NC"], "NC: empty", va="center", fontsize=9)
# DC+ purple, DC- grey from rail row 1
wire((RAIL_P, ry(1)), (RX, inp["DC+"]), "#7e57c2", lw=2.5, via=[(RAIL_P + .3, ry(0.3)),
     (RX - 1.6, ry(0.3)), (RX - 1.6, inp["DC+"])])
wire((RAIL_M, ry(1)), (RX, inp["DC−"]), "#888888", lw=2.5, via=[(RAIL_M + .3, ry(0.6)),
     (RX - 1.2, ry(0.6)), (RX - 1.2, inp["DC−"])])
# IN blue from D26 (row 22, g)
wire((cx("g"), ry(22)), (RX, inp["IN"]), C_RELAY, lw=2.5,
     via=[(cx("g") + .3, ry(22.4)), (RAIL_M + .5, ry(22.4)), (RAIL_M + .5, ry(23.0)),
          (RX - .8, ry(23.0)), (RX - .8, inp["IN"])])
# COM orange -> + rail (row 15), NO blue -> row 11 (h)
wire((RX + 6.0, out["COM"]), (RAIL_P, ry(15)), "#ff7f0e", lw=2.5,
     via=[(RX + 7.6, out["COM"]), (RX + 7.6, ry(14.4)), (RAIL_P + .3, ry(14.4))])
wire((RX + 6.0, out["NO"]), (cx("h"), ry(11)), C_RELAY, lw=2.5,
     via=[(RX + 8.2, out["NO"]), (RX + 8.2, ry(9.4)), (cx("h") + .2, ry(9.4))])

# soil sensor (planned)
ax.add_patch(Circle((cx("g"), ry(27)), .22, fc=C_SENS, ec="k", zorder=12))
ax.annotate("soil sensor AOUT → row 27 (D34)", xy=(cx("g"), ry(27)),
            xytext=(RAIL_M + .6, ry(28.3)), fontsize=10, color=C_SENS, weight="bold",
            arrowprops=dict(arrowstyle="-|>", color=C_SENS, lw=2))
for r, lab in ((16, "soil sensor VCC → 3V3\n(female plug on the pin)"),
               (17, "soil sensor GND → GND\n(female plug on the pin)")):
    ax.annotate(lab, xy=(xB, ry(r)), xytext=(xB - 10.5, ry(r) + (2.2 if r == 16 else -1.6)),
                fontsize=10, color=C_SENS, weight="bold",
                arrowprops=dict(arrowstyle="-|>", color=C_SENS, lw=2))

ax.text(xB - 10.5, 4.4, "PlantSignal — as built, 19 December 2026", fontsize=18, weight="bold")
ax.text(xB - 10.5, 3.2, "One 30-row breadboard + one rail strip. Rail + is 5 V from VIN only; "
        "3.3 V goes straight from side B's 3V3 pin to the sensor. Both ESP32 GND pins are the same ground.",
        fontsize=10.5)
ax.set_xlim(xB - 11, RX + 13)
ax.set_ylim(ry(32.5), 5.2)
fig.savefig("assets/electronics/breadboard.png", bbox_inches="tight", facecolor="white")
print("saved")
