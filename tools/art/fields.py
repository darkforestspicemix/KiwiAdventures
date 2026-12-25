"""Who lives in the Summer Fields, built like the other animals (rigged.py): the grasshopper, the ladybird, the sand lizard, the
corn snake and the Great Pheasant. python fields.py grasshopper pheasant:1536"""
import math

import numpy as np

import mats as M
from beasts import mix, ramp
from coat import relief, smooth, unit
from crawlers import eye, gem
from kit import *
from reptiles import Animal, IVORY, SIDES, SKIN, Scales, belly_up, reptile, serpent, underjaw
from rigged import A, Rig, finish, lid, main, thin

SHELL = lambda: M.vcol(0.8, 0.0, 40.0, 'shell')


def grasshopper(size=1024):
    """Bones as a frog's (amphibians.py), so it hops like one; 'throat' is the end of its belly, and midL/R a third pair of legs."""
    green, lime, straw, red = A(0.075, 0.300, 0.020), A(0.330, 0.640, 0.045), A(0.80, 0.58, 0.16), A(0.85, 0.085, 0.020)
    dark = A(0.018, 0.050, 0.012)
    bones = {'hips': (None, A(-0.10, 0, 0.66)), 'chest': ('hips', A(0.28, 0, 0.70)), 'head': ('chest', A(0.74, 0, 0.78)), 'jaw': ('head', A(0.90, 0, 0.58)), 'throat': ('hips', A(-0.40, 0, 0.62))}
    b = Sculpt()
    b.ell((0.46, 0, 0.74), (0.40, 0.27, 0.29), k=0.05).ell((0.34, 0, 0.90), (0.44, 0.17, 0.15), k=0.08)  # the saddle on its shoulders
    b.ell((0.94, 0, 0.78), (0.23, 0.25, 0.33), k=0.03).ell((1.02, 0, 0.62), (0.15, 0.17, 0.18), k=0.06)
    for i in range(6):
        x, r = -0.02 - 0.23 * i, (0.250, 0.255, 0.240, 0.205, 0.160, 0.110)[i]
        b.ell((x, 0, 0.64 - 0.020 * i), (0.165, r, r * 0.95), k=0.025)
    reach = {'hips': [(A(-0.02, 0, 0.64), A(-0.28, 0, 0.64), 0.25)], 'throat': [(A(-0.50, 0, 0.62), A(-1.25, 0, 0.54), 0.20)], 'chest': [(A(0.20, 0, 0.74), A(0.62, 0, 0.74), 0.27)], 'head': [(A(0.84, 0, 0.76), A(1.02, 0, 0.72), 0.24)]}
    er, eyeat = 0.150, A(1.00, 0.200, 0.900)
    feel = {}
    legs = []
    for s, m in SIDES:
        h, k, f = A(-0.22, 0.24, 0.66) * m, A(-0.98, 0.52, 1.34) * m, A(-1.02, 0.66, 0.05) * m
        bones['thigh' + s], bones['shin' + s], bones['foot' + s] = ('hips', h), ('thigh' + s, k), ('shin' + s, f)
        b.path([h, h * 0.62 + k * 0.38, k], [0.130, 0.155, 0.066], 0.04).cap(k, f + A(0, 0, 0.06), 0.060, 0.042, 0.02).cap(f, f + A(0.24, 0.02 * m[1], -0.01), 0.048, 0.034, 0.02)
        reach['thigh' + s] = [(h * 0.8 + k * 0.2, k, 0.13)]
        reach['shin' + s] = [(k, f + A(0, 0, 0.10), 0.055)]
        reach['foot' + s] = [(f, f + A(0.24, 0, 0), 0.045)]
        legs += [(h, k, 0), (k, f, 1)]
        h, k, f = A(0.52, 0.20, 0.56) * m, A(0.74, 0.50, 0.62) * m, A(0.92, 0.60, 0.04) * m
        bones['upper' + s], bones['lower' + s], bones['hand' + s] = ('chest', h), ('upper' + s, k), ('lower' + s, f)
        b.cap(h, k, 0.070, 0.056, 0.04).cap(k, f, 0.050, 0.034, 0.02).cap(f, f + A(0.10, 0, 0), 0.036, 0.028, 0.02)
        reach['upper' + s], reach['lower' + s], reach['hand' + s] = [(h * 0.7 + k * 0.3, k, 0.06)], [(k, f, 0.045)], [(f, f + A(0.10, 0, 0), 0.035)]
        legs += [(h, k, 2), (k, f, 2)]
        h, k, f = A(0.24, 0.22, 0.54) * m, A(0.20, 0.58, 0.60) * m, A(0.10, 0.72, 0.04) * m
        bones['mid' + s] = ('chest', h)
        b.cap(h, k, 0.068, 0.054, 0.04).cap(k, f, 0.048, 0.034, 0.02).cap(f, f + A(0.09, 0.02 * m[1], 0), 0.036, 0.028, 0.02)
        reach['mid' + s] = [(h * 0.7 + k * 0.3, k, 0.06), (k, f, 0.045)]
        legs += [(h, k, 2), (k, f, 2)]
        q = [A(*v) * m for v in ((1.10, 0.075, 1.04), (1.28, 0.16, 1.34), (1.20, 0.30, 1.62), (0.92, 0.42, 1.82))]
        feel[s] = q
        b.path(q, [0.040, 0.030, 0.026, 0.020], 0.03)
        reach['head'] += [(q[i], q[i + 1], 0.035) for i in range(3)]
        e = eyeat * m
        b.ell(e, (er * 1.02,) * 3, k=0.02, cut=True).cap(e + A(0.11, -0.11 * m[1], 0.10), e + A(-0.07, 0.10 * m[1], 0.18), 0.042, 0.036, 0.04)
        bones['lid' + s] = ('head', e)
    an = Animal(bones, reach, 0.026)
    body = b.mesh('coat', 0.0205, SHELL())
    thin(body, 6400)
    an.skin(body)
    jb = Sculpt().ell((1.06, 0, 0.52), (0.11, 0.13, 0.075), k=0.03).cap((1.02, 0.09, 0.56), (1.12, 0.03, 0.47), 0.045, 0.030, 0.03).cap((1.02, -0.09, 0.56), (1.12, -0.03, 0.47), 0.045, 0.030, 0.03)
    jaw = jb.mesh('jawbone', 0.018, SHELL())
    thin(jaw, 400)
    an.skin(jaw, 'jaw', 'jaw')
    for s, m in SIDES:  # wing cases, folded over the back like a roof
        w = Sculpt().ell(A(-0.44, 0.115, 0.80) * m, (0.98, 0.075, 0.185), rot=(0.42 * m[1], 0.075, 0), k=0.02)
        o = w.mesh('case', 0.019, SHELL())
        thin(o, 900)
        an.skin(o, 'hips', 'case', 1.2)
        for i in range(5):  # spurs on its shins
            h, k = legs[0 if m[1] > 0 else 6][1], legs[1 if m[1] > 0 else 7][1]
            p = h + (k - h) * (0.30 + 0.12 * i)
            an.solid(tube('spur', [p, p + A(-0.07, 0, -0.01), p + A(-0.12, 0, -0.05)], 0.018, M.horn((0.95, 0.70, 0.20), (0.40, 0.05, 0.02), 0, -9, -8), 5, taper=[1.1, 0.7, 0.1], up=(0, 1, 0)), 'shin' + s)
    an.eyes(eyeat, er, 0.75, -0.10, (0.98, 0.40, 0.03), 22, 0.55, False, 'head', 'lid')
    S0, S1, part = np.array([q[0] for q in legs]), np.array([q[1] for q in legs]), np.array([q[2] for q in legs])

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        n = fbm(P, 3.0, 3, 4)
        side = np.abs(P[:, 1])
        if o['paint'] == 'lid':
            return np.tile(green * 0.8, (len(P), 1)), None, 0.4
        if o['paint'] == 'case':
            c = ramp(0.5 + 0.5 * n, tuple(straw * 0.62), tuple(straw * 0.9), tuple(straw * 1.15))
            c = mix(c, green * 1.2, smooth(P[:, 2], 0.80, 0.94) * 0.9)
            c = mix(c, A(0.20, 0.09, 0.02), smooth(np.abs(np.sin(P[:, 0] * 9 + 2 * n)), 0.22, 0.10) * smooth(P[:, 2], 0.92, 0.80) * 0.7)
            return np.clip(c, 0, 1), relief(lambda p, q: 0.004 * smooth(np.abs(np.sin(p[:, 2] * 40 + p[:, 0] * 6)), 0.0, 0.4), tx, 0.004, 0.7), 0.35
        c = ramp(0.45 + 0.5 * n, tuple(green * 0.7), tuple(green), tuple(lime * 0.8))
        ab = S1 - S0
        t = np.clip(((P[:, None] - S0) * ab).sum(-1) / (ab * ab).sum(-1), 0, 1)
        d = np.linalg.norm(P[:, None] - (S0 + t[..., None] * ab), axis=-1)
        j = d.argmin(1)
        i = np.arange(len(P))
        near, tt, pt = d[i, j], t[i, j], part[j]
        thigh = (pt == 0) * (near < 0.19) * (side > 0.27)
        c = mix(c, lime * 1.05, thigh * 0.8)
        c = mix(c, dark, thigh * smooth(np.abs(((P[:, 0] * 3.4 + P[:, 2] * 2.2) % 1) - 0.5), 0.17, 0.10) * 0.85)  # herringbone
        c = mix(c, red, thigh * smooth(tt, 0.86, 0.95))
        c = mix(c, red * (1 + 0.2 * n)[:, None], (pt == 1) * (near < 0.12) * (side > 0.30) * 1.0)
        c = mix(c, lime, (pt == 2) * (near < 0.09) * (side > 0.26) * 0.7)
        body = (side < 0.29) & (near > 0.05)
        c = mix(c, straw * 1.05, body * smooth(P[:, 2], 0.58, 0.46) * 0.9)  # belly
        ring = smooth(np.abs(((P[:, 0] + 0.02) / 0.23 + 0.5) % 1 - 0.5), 0.36, 0.46) * (P[:, 0] < 0.02) * body
        c = mix(c, dark, ring * 0.8)
        c = mix(c, A(0.95, 0.80, 0.18), smooth(np.abs(side - 0.150), 0.036, 0.018) * (P[:, 0] > 0.0) * (P[:, 0] < 0.80) * (P[:, 2] > 0.84))  # two yellow lines
        c = mix(c, lime * 0.95, (P[:, 0] > 0.82) * smooth(P[:, 2], 0.86, 0.66) * 0.9)
        c = mix(c, red * 0.9, (P[:, 2] > 1.08) * (P[:, 0] > 0.8) * smooth(P[:, 2], 1.10, 1.30) * 0.9)
        ed = np.linalg.norm(P * A(1, 0, 1) + side[:, None] * A(0, 1, 0) - eyeat, axis=1)
        c = mix(c, (0.010, 0.012, 0.004), 0.9 * smooth(ed, er * 1.30, er * 1.045))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.004 * fbm(p, 9, 3, 3), tx, 0.004, 0.8), 0.32
    finish('grasshopper', an.items, an.rig, painter, size)


def ladybird(size=1024):
    """The Toxic Ladybird. Bones as the bombardier beetle's (crawlers.py): when its cases open, what is inside glows."""
    red, dark, venom, cream = A(0.83, 0.035, 0.012), A(0.022, 0.016, 0.020), A(0.45, 0.95, 0.05), A(0.92, 0.86, 0.66)
    skin = SHELL
    b = Sculpt()
    b.ell((0.52, 0, 0.52), (0.36, 0.56, 0.30), k=0.05).ell((0.86, 0, 0.50), (0.25, 0.33, 0.25), k=0.04).ell((-0.02, 0, 0.42), (0.55, 0.50, 0.20), k=0.10)
    bones = {'body': (None, A(0.05, 0, 0.48)), 'belly': ('body', A(-0.02, 0, 0.44))}
    reach = {'body': [(A(-0.05, 0, 0.48), A(0.80, 0, 0.50), 0.40)]}
    for s, m in SIDES:
        for i, (a, out) in enumerate(((40, 0.70), (-4, 0.72), (-46, 0.80))):
            d = A(math.sin(math.radians(a)), math.cos(math.radians(a)), 0)
            x0 = 0.34 - i * 0.28
            h, k, f = (A(x0, 0, 0) + d * 0.42 + A(0, 0, 0.36)) * m, (A(x0, 0, 0) + d * (0.46 + out * 0.42) + A(0, 0, 0.50)) * m, (A(x0, 0, 0) + d * (0.44 + out) + A(0, 0, 0.02)) * m
            q = k * 0.36 + f * 0.64 + A(0, 0, 0.05)
            bones[f'thigh{s}{i}'], bones[f'shin{s}{i}'] = ('body', h), (f'thigh{s}{i}', k)
            b.cap(h, k, 0.095, 0.080, 0.04).cap(k, q, 0.070, 0.050, 0.02).cap(q, f + A(0, 0, 0.02), 0.046, 0.034, 0.02)
            reach[f'thigh{s}{i}'] = [(h * 0.8 + k * 0.2, k, 0.08)]
            reach[f'shin{s}{i}'] = [(k, q, 0.055), (q, f, 0.035)]
        q = [A(*v) * m for v in ((1.00, 0.16, 0.40), (1.16, 0.17, 0.37), (1.23, 0.06, 0.36))]
        bones['fang' + s] = ('body', q[0])
        b.path(q, [0.070, 0.055, 0.020], 0.03)
        reach['fang' + s] = [(q[0], q[2], 0.06)]
        q = [A(*v) * m for v in ((0.98, 0.17, 0.66), (1.14, 0.30, 0.86), (1.34, 0.42, 0.92), (1.50, 0.50, 0.86))]
        bones['palp' + s] = ('body', q[0])
        b.path(q, [0.044, 0.036, 0.036, 0.036], 0.03).ell(q[3], (0.085,) * 3, k=0.02)
        reach['palp' + s] = [(q[i], q[i + 1], 0.045) for i in range(3)]
        e = A(0.98, 0.225, 0.600) * m
        b.ell(e, (0.148,) * 3, k=0.02, cut=True).cap(e + A(0.11, -0.11 * m[1], 0.10), e + A(-0.07, 0.10 * m[1], 0.17), 0.040, 0.034, 0.04)
    body = b.mesh('coat', 0.0205, skin())
    thin(body, 5000)
    bb = Sculpt()
    for i in range(5):
        bb.ell((-0.16 - 0.20 * i, 0, 0.46), (0.19, 0.60 - 0.035 * (i - 1) ** 2, 0.30 - 0.020 * i), k=0.03)
    belly = bb.mesh('belly', 0.022, skin())
    thin(belly, 1000)
    cases = []
    big, y0 = 12.0, 0.012
    for s, m in SIDES:  # two halves of one dome
        bones['wing' + s] = ('body', A(0.34, 0.12, 0.88) * m)
        w = Sculpt().ell((-0.30, 0, 0.44), (0.98, 0.84, 0.74), k=0.02).ell((-0.30, 0, 0.36), (0.88, 0.74, 0.66), k=0.02, cut=True)
        w.ell(A(-0.30, -(big - y0), 0.44) * m, (big,) * 3, k=0.03, cut=True).ell((-0.30, 0, 0.42 - big), (big,) * 3, k=0.03, cut=True)
        w.ell((0.92, 0, 0.52), (0.50, 0.75, 0.50), k=0.04, cut=True)
        o = w.mesh('case', 0.0215, skin())
        thin(o, 1500)
        cases.append((o, 'wing' + s))
    rig = Rig(bones, reach, 0.024)
    body['paint'] = belly['paint'] = 'hide'
    items = [(body, rig.weights(get_mesh(body)[0])), (belly, rig.rigid(len(get_mesh(belly)[0]), 'belly'))]
    for o, bone in cases:
        o['paint'], o['detail'] = 'case', 1.3
        items.append((o, rig.rigid(len(get_mesh(o)[0]), bone)))
    solid = lambda o, bone: items.append((o, rig.rigid(len(get_mesh(o)[0]), bone)))
    for s, m in SIDES:
        c = A(0.98, 0.225, 0.600) * m
        solid(eye(c, 0.145, 0.55 * m[1], -0.12, M.eye((0.45, 0.95, 0.05))), 'body')
        l = lid(c, 0.161, 0.55, 22, 0.55, m[1])
        l.data.materials.append(skin())
        l['paint'] = 'lid'
        solid(l, 'body')
    tree = bvh([belly])
    for x in (-0.14, -0.36, -0.58, -0.80):
        for y in ((0,) if x > -0.2 else (0.17, -0.17)):
            solid(gem(tree, (x, y, 1.4), (x, y, 0.4), 0.105, 1.0), 'belly')
    tree = bvh([body])
    for y in (0.34, -0.34):  # two drops of venom on its collar
        solid(gem(tree, (0.56, y, 1.4), (0.56, y, 0.4), 0.070, 1.2), 'body')
    SPOTS = [(0.10, 0.36, 0.165), (-0.30, 0.62, 0.150), (-0.40, 0.24, 0.175), (-0.84, 0.42, 0.150), (-0.96, 0.10, 0.09)]

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        n = fbm(P, 3.0, 3, 4)
        side = np.abs(P[:, 1])
        if o['paint'] == 'lid':
            return np.tile(dark * 2.0, (len(P), 1)), None, 0.3
        if o['paint'] == 'case':
            c = ramp(0.45 + 0.5 * n, tuple(red * 0.7), tuple(red), tuple(red * 1.12 + 0.01))
            for x, y, r in SPOTS:
                q = np.hypot(P[:, 0] - x, side - y)
                c = mix(c, venom * 0.95, smooth(q, r + 0.052, r + 0.034))
                c = mix(c, dark, smooth(q, r + 0.010, r - 0.010))
            c = mix(c, dark, smooth(side, 0.040, 0.022) * 0.9)
            q = (P - A(-0.30, 0, 0.36)) / A(0.93, 0.79, 0.70)
            c = mix(c, venom * 0.55, smooth(np.linalg.norm(q, axis=1), 1.0, 0.97))  # the lining
            return np.clip(c, 0, 1), relief(lambda p, q_: 0.0025 * fbm(p, 20, 2, 3), tx, 0.004, 0.5), 0.13
        c = ramp(0.45 + 0.5 * n, tuple(dark * 0.7), tuple(dark), tuple(dark * 1.9))
        if o.name.startswith('belly'):
            c = mix(c, venom * 0.45, smooth(np.abs(((P[:, 0] + 0.16) / 0.20 + 0.5) % 1 - 0.5), 0.32, 0.44) * 0.9)
            return np.clip(c, 0, 1), None, 0.35
        c = mix(c, cream, smooth(np.hypot((P[:, 0] - 0.62) / 1.0, side - 0.42), 0.17, 0.145) * smooth(N[:, 2], -0.2, 0.1))  # white cheeks
        c = mix(c, cream, (P[:, 0] > 0.86) * smooth(np.hypot(side - 0.09, P[:, 2] - 0.70), 0.060, 0.045))
        c = mix(c, venom * 0.7, smooth(P[:, 2], 0.12, 0.05) * smooth(side, 0.6, 0.7))
        c = mix(c, venom * 0.8, (P[:, 0] > 1.30) * (P[:, 2] > 0.75))
        ed = np.linalg.norm(P * A(1, 0, 1) + side[:, None] * A(0, 1, 0) - A(0.98, 0.225, 0.600), axis=1)
        c = mix(c, (0.008, 0.006, 0.006), 0.9 * smooth(ed, 0.190, 0.152))
        return np.clip(c, 0, 1), relief(lambda p, q: 0.005 * fbm(p, 9, 3, 3), tx, 0.004, 0.8), 0.28
    finish('ladybird', items, rig, painter, size)


def sandlizard(size=1024):
    """The Sand Lizard: short, quick and emerald, with a row of eyespots down its back and a tail it can do without."""
    green, dark, brown, cream = A(0.060, 0.420, 0.055), A(0.012, 0.050, 0.016), A(0.200, 0.090, 0.030), A(0.92, 0.84, 0.50)

    def face(b):
        b.ell((1.10, 0, 0.62), (0.34, 0.27, 0.215), k=0.10).ell((1.36, 0, 0.575), (0.25, 0.185, 0.145), k=0.09).ell((0.96, 0, 0.56), (0.20, 0.29, 0.19), k=0.09)
        for y in (1, -1):
            b.ell((1.555, 0.065 * y, 0.640), (0.035, 0.028, 0.025), k=0.015, cut=True)

    def jaw(b):
        b.cap((0.98, 0.12, 0.430), (1.42, 0.070, 0.440), 0.078, 0.058, 0.05).cap((0.98, -0.12, 0.430), (1.42, -0.070, 0.440), 0.078, 0.058, 0.05).ell((1.20, 0, 0.425), (0.32, 0.14, 0.065), k=0.05).cap((1.42, 0.065, 0.44), (1.42, -0.065, 0.44), 0.058, 0.058, 0.03)

    def colour(P, N, tone, q):
        x, y, z = q.T
        c = ramp(0.5 + 0.22 * tone, tuple(green * 0.7), tuple(green), tuple(green * A(1.9, 1.3, 1.0)))
        back = smooth(np.abs(y), 0.17, 0.13) * smooth(z, 0.44, 0.52) * (x < 0.80)
        c = mix(c, brown, back * 0.95)
        c = mix(c, brown * 1.2, smooth(x, -0.95, -1.35) * 0.9)
        for y0, step, r in ((0.0, 0.25, 0.105), (0.24, 0.25, 0.085)):
            u = ((x + (0.125 if y0 else 0)) / step + 0.5) % 1 - 0.5
            d = np.hypot(u * step, np.abs(y) - y0)
            on = (x < 0.75) * (x > -2.0) * smooth(z, 0.20, 0.30)
            c = mix(c, dark, on * (d < r))
            c = mix(c, cream, on * (d < r * 0.42))
        c = mix(c, (0.62, 0.80, 0.20), belly_up(P, 0.27) * smooth(N[:, 2], 0.1, -0.4))
        c = mix(c, (0.90, 0.80, 0.16), smooth(x, 0.70, 0.90) * smooth(z, 0.52, 0.40) * 0.9)
        return mix(c, dark, ((np.abs(z - 0.60 + 0.10 * (x - 1.1)) < 0.030) & (x > 0.85) & (np.abs(y) > 0.15)).astype(float) * 0.8)
    reptile('sandlizard', size, dict(
        joints=dict(hips=(-0.42, 0, 0.40), spine=(-0.16, 0, 0.42), chest=(0.16, 0, 0.42), neck=(0.52, 0, 0.47), skull=(0.88, 0, 0.57), jaw=(0.96, 0, 0.47), eye=(1.16, 0.190, 0.720),
                    upper=(0.36, 0.25, 0.36), lower=(0.42, 0.58, 0.42), hand=(0.52, 0.70, 0.06), thigh=(-0.44, 0.23, 0.36), shin=(-0.26, 0.60, 0.44), foot=(-0.40, 0.74, 0.06)),
        tail=[(-0.60, 0, 0.38), (-0.94, 0, 0.31), (-1.28, 0, 0.24), (-1.62, 0, 0.18), (-1.96, 0, 0.13), (-2.30, 0, 0.09), (-2.62, 0, 0.06)], tailr=[0.225, 0.190, 0.150, 0.118, 0.088, 0.060, 0.028],
        torso=[((-0.36, 0, 0.39), (0.36, 0.29, 0.24)), ((0.0, 0, 0.38), (0.44, 0.35, 0.26)), ((0.34, 0, 0.42), (0.30, 0.28, 0.23))], neck=(0.215, 0.200), girth=0.28, lr=0.098, foot=0.150, er=0.118, yaw=0.62,
        skull=[((0.98, 0, 0.60), (1.38, 0, 0.58), 0.22)], face=face, jaw=jaw, mouth=lambda P: smooth(P[:, 0], 0.96, 1.06) * smooth(np.abs(P[:, 1]), 0.16, 0.12), gap=lambda P: 0.050 + 0.014 * (P[:, 0] < 0.8), iris=(1.0, 0.46, 0.03),
        lids=(0.055, 0.22, 0.045), colour=colour, budget=7000))


def cornsnake(size=1024):
    """The Corn Snake: long and slim, the colours of a ripe field, with red saddles down its back."""
    gold, red, dark, cream = A(0.88, 0.36, 0.045), A(0.62, 0.028, 0.012), A(0.035, 0.008, 0.008), A(0.95, 0.82, 0.55)

    def head(b, z):
        b.ell((0.24, 0, z + 0.02), (0.31, 0.185, 0.145), k=0.08).ell((0.46, 0, z + 0.01), (0.22, 0.140, 0.105), k=0.08)
        for y in (1, -1):
            b.ell((0.655, 0.050 * y, z + 0.045), (0.028, 0.022, 0.020), k=0.015, cut=True)

    def colour(P, N, tone, q, th):
        s = -q[:, 0]
        c = ramp(0.5 + 0.22 * tone, tuple(gold * 0.78), tuple(gold), tuple(gold * A(1.08, 1.35, 2.0)))
        u = ((s - 0.10) / 0.40) % 1 - 0.5
        on = (s > 0.05).astype(float)
        d = np.maximum(np.abs(u) / 0.30, np.abs(th) / 1.05)  # saddles
        c = mix(c, dark, on * (d < 1.12))
        c = mix(c, red * (1 + 0.12 * tone)[:, None], on * (d < 0.84))
        v = ((s + 0.10) / 0.40) % 1 - 0.5
        e = np.hypot(v / 0.24, (np.abs(th) - 1.62) / 0.34)
        c = mix(c, dark, on * (e < 1.0))
        c = mix(c, red, on * (e < 0.6))
        y = np.abs(q[:, 1])
        spear = (np.abs(y - 0.02 - 0.26 * (q[:, 0] - 0.02)) < 0.034) & (q[:, 2] > 0.04) & (q[:, 0] < 0.52)
        c = mix(c, red * 0.8, (1 - on) * spear)
        c = mix(c, dark, (1 - on) * ((np.abs(q[:, 2] - 0.02 + 0.30 * (q[:, 0] - 0.35)) < 0.036) & (y > 0.10)))
        check = ((np.floor(s / 0.115) + (q[:, 1] > 0)) % 2 == 0).astype(float)
        c = mix(c, cream, smooth(N[:, 2], -0.15, -0.5))
        return mix(c, dark * 2, smooth(N[:, 2], -0.35, -0.6) * check * on * 0.85)  # and a chequered belly
    serpent('cornsnake', size, n=16, seg=0.29, z0=0.19, radius=lambda f: 0.115 + 0.085 * math.sin(math.pi * min(1, f * 1.0 + 0.10)) ** 0.9 - 0.105 * max(0, f - 0.62) / 0.38, head=head, jaw=underjaw(0.17, 0.58), colour=colour, iris=(1.0, 0.30, 0.02), lids=(0.45, 0.14, 0.03),
            er=0.080, eyeat=(0.36, 0.128, 0.075), yaw=0.78, budget=6000, fang=0.11, slant=0.6)


def pheasant(size=1536):
    """The Great Pheasant. Bones: body, neck, head, jaw, tail, tail2, wingL/R, thigh/shin/foot L/R, lidL/R. It took the scarecrow's hat."""
    copper, ember, plum, green, teal, white, wattle = A(0.62, 0.155, 0.022), A(0.90, 0.38, 0.045), A(0.110, 0.012, 0.050), A(0.010, 0.120, 0.055), A(0.015, 0.16, 0.24), A(0.92, 0.90, 0.84), A(0.80, 0.018, 0.016)
    dark = A(0.020, 0.010, 0.010)
    bones = {'body': (None, A(-0.05, 0, 1.08)), 'neck': ('body', A(0.44, 0, 1.30)), 'head': ('neck', A(0.74, 0, 1.92)), 'jaw': ('head', A(0.94, 0, 1.86)), 'tail': ('body', A(-0.72, 0, 1.18)), 'tail2': ('tail', A(-1.55, 0, 1.36))}
    reach = {'body': [(A(-0.45, 0, 1.10), A(0.25, 0, 1.10), 0.46)], 'neck': [(A(0.46, 0, 1.34), A(0.68, 0, 1.76), 0.20)], 'head': [(A(0.80, 0, 1.96), A(0.90, 0, 1.96), 0.22)], 'tail': [(A(-0.86, 0, 1.18), A(-1.05, 0, 1.20), 0.18)]}
    b = Sculpt()
    b.ell((0.10, 0, 1.08), (0.60, 0.46, 0.46), k=0.10).ell((-0.42, 0, 1.12), (0.52, 0.36, 0.35), k=0.14).ell((0.40, 0, 1.18), (0.32, 0.34, 0.36), k=0.12).ell((-0.86, 0, 1.18), (0.28, 0.20, 0.17), k=0.10)
    b.path([(0.44, 0, 1.30), (0.62, 0, 1.62), (0.76, 0, 1.92)], [0.285, 0.205, 0.175], 0.10)
    b.ell((0.82, 0, 1.98), (0.255, 0.205, 0.215), k=0.06)
    er, eyeat = 0.098, A(0.925, 0.155, 2.035)
    for s, m in SIDES:
        b.ell(A(0.86, 0.165, 1.93) * m, (0.170, 0.055, 0.165), k=0.03).ell(A(0.90, 0.130, 1.79) * m, (0.085, 0.050, 0.120), k=0.04)  # the red of its face
        e = eyeat * m
        b.ell(e, (er * 1.02,) * 3, k=0.02, cut=True).cap(e + A(0.08, -0.07 * m[1], 0.07), e + A(-0.05, 0.07 * m[1], 0.12), 0.034, 0.030, 0.03)
        h, k, f = A(-0.06, 0.25, 0.84) * m, A(-0.24, 0.27, 0.47) * m, A(0.00, 0.28, 0.07) * m
        bones['thigh' + s], bones['shin' + s], bones['foot' + s] = ('body', h), ('thigh' + s, k), ('shin' + s, f)
        b.cap(h + A(0.02, 0, 0.06), k + A(0.03, 0, 0.09), 0.225, 0.105, 0.08).cap(k, f, 0.068, 0.056, 0.03)
        for a, ln in ((0.0, 0.34), (0.55, 0.28), (-0.55, 0.28), (math.pi, 0.18)):
            b.cap(f - A(0, 0, 0.02), f + A(math.cos(a) * ln, math.sin(a) * ln, -0.045), 0.052, 0.032, 0.02)
        reach['thigh' + s] = [(h, k + A(0, 0, 0.08), 0.14)]
        reach['shin' + s] = [(k, f + A(0, 0, 0.08), 0.06)]
        reach['foot' + s] = [(f - A(0.15, 0, 0.02), f + A(0.33, 0, -0.04), 0.05)]
        bones['wing' + s] = ('body', A(0.26, 0.40, 1.28) * m)
        bones['lid' + s] = ('head', e)
    an = Animal(bones, reach, 0.05)
    body = b.mesh('coat', 0.0215, SKIN())
    wings = []
    for s, m in SIDES:
        w = Sculpt().ell(A(-0.10, 0.455, 1.14) * m, (0.62, 0.085, 0.290), rot=(-0.10 * m[1], -0.12, 0.10 * m[1]), k=0.03).ell(A(-0.56, 0.400, 1.06) * m, (0.46, 0.060, 0.150), rot=(0, -0.10, 0.14 * m[1]), k=0.08)
        wings.append((w.mesh('wingcase', 0.021, SKIN()), 'wing' + s))
    rng = np.random.default_rng(5)
    small = lambda P: smooth(P[:, 2], 1.50, 1.70)
    sc = Scales([body, *(o for o, _ in wings)], rng, lambda P: np.full(len(P), 0.050), 60000, (0.75, 1, 1))  # the short ones of its neck

    def vane(P, wing=False):
        """Feathers laid like roof tiles, each over the one behind. Gives: how far in from its edge, 0 to 1 along it, across it (-1 to 1), a number of its own."""
        x, y, z = P.T
        s, a = (-(x - 0.30 * (z - 1.1)), z) if wing else (-x + 0.35 * np.abs(y), np.arctan2(y, z - 0.98) * 0.44)
        long_, wide = (0.105 + 0.10 * smooth(-x, 0.15, 0.6), 0.105) if wing else (0.105, 0.125)
        v, u = s / long_ + 40, a / wide + 40
        out = None
        for k in (0, 1):  # the feather of this row, and over it the end of the one before
            row = np.floor(v) - k
            w = u + 0.5 * (row % 2)
            q = (w - np.floor(w)) * 2 - 1
            t = v - row
            end = 1.05 + 0.75 * np.sqrt(np.clip(1 - q * q, 0, 1))
            own = np.sin(row * 12.9898 + np.floor(w) * 78.233) * 43758.5453
            new = (np.clip(end - t, 0, 1), np.clip(t / 1.8, 0, 1), q, own - np.floor(own))
            on = t < end
            out = new if out is None else tuple(np.where(on, b, c) for b, c in zip(new, out))
        return out
    thin(body, 8200)
    an.skin(body)
    for o, bone in wings:
        thin(o, 1500)
        an.skin(o, bone, 'wing')
    # Its tail: eleven long feathers, the middle ones as long as the rest of it.
    for i in range(11):
        j = i - 5
        ln = 2.75 - 0.30 * abs(j) - 0.02 * j * j
        a = j * 0.105
        w = 0.105 - 0.004 * abs(j)
        rows = 16
        V, F, K = [], [], []
        for r in range(rows + 1):
            t = r / rows
            x = -0.92 - ln * t * math.cos(a)
            y = ln * t * math.sin(a) + j * 0.022
            z = 1.24 + 0.52 * t - 0.42 * t * t - 0.020 * abs(j) + 0.012 * (j % 2)
            hw = w * min(1, 0.45 + t * 2.4) * (max(0, 1 - t ** 5)) ** 0.7 + 0.004
            for q in (-1, 0, 1):
                V.append((x - hw * q * math.sin(a), y + hw * q * math.cos(a), z + 0.035 * (1 - abs(q))))
        F = [[r * 3 + q, r * 3 + q + 1, r * 3 + q + 4, r * 3 + q + 3] for r in range(rows) for q in range(2)]
        F += [[len(V) + v for v in reversed(f)] for f in F]  # seen from below, too
        V += [(x, y, z - 0.012) for x, y, z in V]
        o = mesh_obj('plume', np.array(V), F, SKIN())
        P = np.array(V)
        k = smooth(P[:, 0], -1.25, -1.95)[:, None]
        an.skin(o, an.rig.rigid(len(V), 'tail') * (1 - k) + an.rig.rigid(len(V), 'tail2') * k, 'plume', 1.0)
    horn = lambda: M.horn((0.90, 0.80, 0.52), (0.36, 0.27, 0.13), 0, 0.95, 1.35)
    an.solid(tube('beak', [A(0.97, 0, 1.965), A(1.13, 0, 1.970), A(1.27, 0, 1.915), A(1.32, 0, 1.845)], 0.092, horn(), 10, taper=[1.15, 0.95, 0.55, 0.08], up=(0, 1, 0)), 'head')
    an.solid(tube('beak', [A(0.96, 0, 1.870), A(1.12, 0, 1.868), A(1.23, 0, 1.862)], 0.062, horn(), 8, taper=[1.15, 0.85, 0.15], up=(0, 1, 0)), 'jaw')
    for s, m in SIDES:
        an.solid(tube('tuft', [A(*q) * m for q in ((0.70, 0.150, 2.080), (0.55, 0.200, 2.230), (0.40, 0.235, 2.300))], 0.060, M.horn((0.03, 0.22, 0.15), (0.01, 0.06, 0.05), 0, 0, 1), 7, taper=[1.1, 0.8, 0.08], up=(0, 1, 0)), 'head')
        k, f = A(-0.24, 0.27, 0.47) * m, A(0.00, 0.28, 0.07) * m
        p = k * 0.42 + f * 0.58
        an.solid(tube('spur', [p, p + A(-0.13, 0, 0.0), p + A(-0.24, 0, 0.09)], 0.044, IVORY(), 7, taper=[1.15, 0.7, 0.06], up=(0, 1, 0)), 'shin' + s)
    an.eyes(eyeat, er, 0.72, -0.06, (1.0, 0.62, 0.04), 18, 0.75, False, 'head', 'lid')
    # The straw hat, tipped over one eye.
    up = unit(A(-0.42, -0.14, 1.0))
    c = A(0.715, 0.0, 2.125)
    hat = [lathe('hat', c, up, [(0.055, 0.190), (0.035, 0.25), (0.005, 0.32), (-0.010, 0.385), (0.008, 0.390), (0.025, 0.33), (0.060, 0.25), (0.085, 0.195), (0.205, 0.178), (0.275, 0.130), (0.300, 0.0)], SKIN(), 36)]
    hat.append(lathe('band', c, up, [(0.078, 0.202), (0.082, 0.208), (0.140, 0.197), (0.142, 0.186)], SKIN(), 36))
    for o, paint in zip(hat, ('hat', 'band')):
        an.skin(o, 'head', paint)
    hx = unit(np.cross(up, A(0, 1, 0)))
    hy = np.cross(up, hx)
    eye_d = lambda P: np.linalg.norm(P * A(1, 0, 1) + np.abs(P) * A(0, 1, 0) - eyeat, axis=1) / er
    face = lambda P: smooth(np.linalg.norm((np.abs(P) * A(0, 1, 0) + P * A(1, 0, 1) - A(0.86, 0.19, 1.93)) / A(0.185, 0.10, 0.180), axis=1), 1.12, 0.95) + smooth(np.linalg.norm((np.abs(P) * A(0, 1, 0) + P * A(1, 0, 1) - A(0.90, 0.15, 1.77)) / A(0.10, 0.08, 0.135), axis=1), 1.15, 0.95)
    legs = lambda P: smooth(P[:, 2], 0.58, 0.52)

    def high(P, N):
        e, _ = sc.at(P)
        f = np.clip(face(P), 0, 1)
        g, along, q, _ = vane(P, abs(np.median(np.abs(P[:, 1])) - 0.45) < 0.06 and np.ptp(P[:, 0]) < 1.6)
        tile = 0.026 * along * smooth(g, 0.0, 0.10) + 0.003 * np.abs(np.sin((np.abs(q) * 0.7 + along) * 26))
        return (np.where(small(P) > 0.4, 0.006 * smooth(e, 0.0, 0.6), tile) * (1 - f) * (1 - legs(P)) + 0.010 * f * vnoise(P, 34, 2) + 0.007 * legs(P) * smooth(np.abs(np.sin(P[:, 2] * 60)), 0, 0.4)) * smooth(eye_d(P), 1.05, 1.5)

    def painter(o, tx):
        P, N = tx['P'], tx['N']
        n = fbm(P, 3.0, 3, 4)
        kind = o['paint']
        if kind == 'lid':
            return np.tile(wattle * 0.8, (len(P), 1)), None, 0.5
        if kind in ('hat', 'band'):
            q = P - c
            a, r, h = np.arctan2(q @ hy, q @ hx), np.linalg.norm(q - (q @ up)[:, None] * up, axis=1), q @ up
            if kind == 'band':
                return np.tile(wattle * 0.85, (len(P), 1)) * (0.9 + 0.2 * n)[:, None], None, 0.7
            u = np.where(h > 0.09, h, r)
            weave = np.sin(u * 95) * np.sin(a * 46 + 3.14 * np.floor(u * 95 / np.pi))
            col = np.tile(A(0.80, 0.56, 0.20), (len(P), 1)) * (0.80 + 0.30 * weave + 0.20 * n)[:, None]
            return np.clip(col, 0, 1), relief(lambda p, q_: 0.004 * np.sin(np.linalg.norm(p - c, axis=1) * 95), tx, 0.004, 0.8), 0.75
        if kind == 'plume':
            x = -P[:, 0]
            col = ramp(0.5 + 0.4 * n, tuple(ember * 0.55), tuple(ember * A(0.85, 1.05, 1.6)), tuple(ember * A(1.0, 1.3, 2.4)))
            col = mix(col, dark, smooth(np.abs((x / 0.21) % 1 - 0.5), 0.17, 0.10) * smooth(x, 1.05, 1.25))
            return np.clip(col, 0, 1), None, 0.5
        e, i = sc.at(P)
        x, y, z = P.T
        g, along, across, own = vane(P, kind == 'wing')
        tone = own * 2 - 1
        edge, shaft = smooth(g, 0.26, 0.10), smooth(np.abs(across), 0.16, 0.06) * smooth(along, 0.35, 0.6)
        if kind == 'wing':
            far = smooth(x, -0.42, -0.62)
            col = ramp(0.5 + 0.28 * tone, tuple(ember * 0.50), tuple(ember * 0.75), tuple(ember * A(1.0, 1.15, 1.8)))
            col = mix(col, A(0.20, 0.30, 0.36) * (1 + 0.2 * tone)[:, None], smooth(np.abs(x + 0.02), 0.26, 0.14) * smooth(z, 0.98, 1.10))  # a grey-blue shoulder
            col = mix(col, white * A(1, 0.84, 0.58), smooth(np.abs(across), 0.55, 0.35) * smooth(g, 0.24, 0.36) * (1 - far) * 0.55)
            col = mix(col, dark * 2, far * smooth(np.abs((along * 3) % 1 - 0.5), 0.30, 0.16) * 0.85)
        else:
            col = ramp(0.5 + 0.28 * tone, tuple(copper * 0.70), tuple(copper), tuple(ember * 0.90))
            back = smooth(z, 1.15, 1.32)
            col = mix(col, ember * A(1.0, 1.15, 1.7), back * smooth(g, 0.55, 0.40) * smooth(g, 0.20, 0.30) * 0.9)
            col = mix(col, plum * 1.7, smooth(z, 0.92, 0.72) * 0.85)
            col = mix(col, ramp(0.5 + 0.4 * tone, tuple(teal * 0.9), tuple(teal * 1.4 + A(0.02, 0.05, 0.02)), tuple(green * 2.0 + 0.03)), smooth(x, -0.42, -0.66) * smooth(z, 0.95, 1.1) * 0.9)
        col = mix(col, white * A(1, 0.80, 0.50), shaft * 0.45)
        col = mix(col, dark, edge * 0.92)
        up_ = z - 1.30 - 0.55 * (0.62 - x)  # how far up its neck
        neck = smooth(up_, 0.10, 0.16) * (x > 0.1) * (kind == 'hide')
        gloss = ramp(0.55 + 0.5 * N[:, 0] * 0.6 + 0.20 * sc.tone[i] - 0.3 * N[:, 2], tuple(teal * 1.2), tuple(green * 1.6), tuple(plum * 1.4 + A(0, 0.02, 0.10)))
        col = mix(col, gloss * (0.70 + 0.5 * smooth(e, 0.05, 0.5))[:, None], neck)
        col = mix(col, white * (0.8 + 0.2 * smooth(e, 0.05, 0.4))[:, None], smooth(np.abs(up_ - 0.11), 0.085, 0.065) * (kind == 'hide') * (x > 0.1))
        col = mix(col, wattle * (0.75 + 0.5 * vnoise(P, 34, 2))[:, None], np.clip(face(P), 0, 1) * (kind == 'hide'))
        col = mix(col, A(0.42, 0.34, 0.24) * (0.6 + 0.5 * smooth(np.abs(np.sin(z * 60)), 0, 0.5))[:, None], legs(P) * (kind == 'hide'))
        col = mix(col, (0.010, 0.006, 0.006), 0.9 * smooth(eye_d(P), 1.36, 1.06) * (kind == 'hide'))
        return np.clip(col, 0, 1), relief(high, tx, 0.004, 0.9), 0.50 - 0.16 * neck
    finish('pheasant', an.items, an.rig, painter, size)


if __name__ == '__main__':
    main(globals())
