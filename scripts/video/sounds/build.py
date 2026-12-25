#!/usr/bin/env python3
"""Builds the recorded sound kit: kit.json and the .opus packs in this folder.

You don't need to run this to make videos; the packs are committed. It's here
so anyone can see which recording every sound came from, and rebuild or extend
the kit. Everything in it is CC0 (see CREDITS.md).

    python3 -m venv /tmp/kit && /tmp/kit/bin/pip install numpy scipy soundfile
    git clone https://github.com/sgossner/VCSL              <src>/vcsl
    git clone https://github.com/sgossner/VSCO-2-CE         <src>/vsco-2-ce
    git clone https://github.com/sfzinstruments/virtuosity_drums <src>/virtuosity_drums
    git clone https://github.com/sfzinstruments/karoryfer.growlybass <src>/karoryfer.growlybass
    git clone https://github.com/regahr/sound-stash         <src>/sound-stash
    /tmp/kit/bin/python scripts/video/sounds/build.py --src <src>

What it does to each recording: mixes the drum kit's microphones, trims the
silence before the hit, measures the pitch and the loudness, finds the sync
point (where the ear hears the attack), fades the tail, and packs it. It adds
no effects: the character is the instrument's and the room's.
"""
import argparse
import glob
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from math import gcd

import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter, resample_poly, sosfiltfilt

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000
GAP = int(0.06 * SR)       # silence between sounds, so one attack never smears into the last tail
MARKER = 4800              # a click at 0.1 s opens each pack: the loader lines up on it
NOTES = {'C': 0, 'C#': 1, 'DB': 1, 'D': 2, 'D#': 3, 'EB': 3, 'E': 4, 'F': 5, 'F#': 6, 'GB': 6, 'G': 7, 'G#': 8, 'AB': 8, 'A': 9, 'A#': 10, 'BB': 10, 'B': 11}


# ---------------------------------------------------------------- reading

def read(path):
    x, sr = sf.read(path, always_2d=True, dtype='float64')
    if sr != SR:
        g = gcd(sr, SR)
        x = resample_poly(x, SR // g, sr // g, axis=0)
    return x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, axis=1)


def drum(src, piece, name, close=1.0, over=1.0, room=0.4):
    """One hit on the kit, from its microphones. They were recorded together, so the small delays
    between them are real: that is the sound of the room."""
    root = os.path.join(src, 'virtuosity_drums', 'Samples')
    total = None
    for mic, gain in (('kickmic' if piece == 'kick' else 'snaremic', close), ('oh', over), ('room', room)):
        for ext in ('.flac', '.wav'):
            p = os.path.join(root, mic, piece, f'{mic}_{piece}_{name}{ext}')
            if os.path.exists(p):
                x = read(p) * gain
                if total is None:
                    total = x
                else:
                    n = max(len(total), len(x))
                    total = np.pad(total, ((0, n - len(total)), (0, 0))) + np.pad(x, ((0, n - len(x)), (0, 0)))
                break
    if total is None:
        raise SystemExit(f'no recording for {piece} {name}')
    return total


# ---------------------------------------------------------------- measuring

def k_weight(x):
    """The loudness filter of ITU-R BS.1770, so levels are matched the way ears and platforms judge them."""
    b1 = np.array([1.53512485958697, -2.69169618940638, 1.19839281085285])
    a1 = np.array([1.0, -1.69065929318241, 0.73248077421585])
    b2 = np.array([1.0, -2.0, 1.0])
    a2 = np.array([1.0, -1.99004745483398, 0.99007225036621])
    return lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)


def loudness(x):
    """Loudest 150 ms, in dB, K-weighted."""
    w = int(0.15 * SR)
    p = (k_weight(np.pad(x, ((0, w), (0, 0)))) ** 2).sum(1)
    c = np.concatenate([[0], np.cumsum(p)])
    return 10 * np.log10(max(1e-12, ((c[w:] - c[:-w]) / w).max()))


def tuned(x, note):
    """The note's real pitch as a fractional MIDI number, and how far its partials disagree about it.

    Reads the first four partials in the spectrum, each within 0.7 of a semitone of where the note's
    name says it should be, and averages them by strength. (Period detectors are fooled by the other
    strings ringing along on a bass or a piano; the spectrum isn't.)"""
    m = x.mean(1)
    on = onset(x)
    s = m[on + int(0.05 * SR): on + int(0.85 * SR)]
    if len(s) < 0.15 * SR:
        s = m[on + int(0.015 * SR):]
    n = 1 << 18
    mag = np.abs(np.fft.rfft(s * np.hanning(len(s)), n))
    f = 440 * 2 ** ((note - 69) / 12)
    found = []
    for k in range(1, 5):
        lo, hi = (int(round(f * k * 2 ** (c / 12) * n / SR)) for c in (-0.7, 0.7))
        if hi >= len(mag) - 1:
            break
        i = lo + int(np.argmax(mag[lo:hi + 1]))
        if lo < i < hi:
            a, b, c = np.log(mag[i - 1:i + 2] + 1e-12)
            den = a - 2 * b + c
            i = i + (0.5 * (a - c) / den if den else 0)
            found.append((12 * np.log2(i * SR / n / k / 440) + 69, mag[int(i)] / k ** 0.5))
    if not found:
        return float(note), 1.0
    best = max(w for _, w in found)
    found = [(p, w) for p, w in found if w > 0.1 * best]
    pitch = sum(p * w for p, w in found) / sum(w for _, w in found)
    return pitch, max(abs(p - pitch) for p, _ in found)


def envelope(x, ms=3):
    w = max(1, int(ms / 1000 * SR))
    e = np.sqrt(np.convolve((x ** 2).sum(1), np.ones(w) / w, 'same'))
    return e


def onset(x, th=0.06):
    e = envelope(x, 1)
    head = e[:int(1.0 * SR)]
    return int(np.argmax(head > th * head.max()))


# ---------------------------------------------------------------- one sound

def cut(x, length, fade=None, pre=0.004, hp=None, onset_th=0.06, start=None):
    """Trims to just before the hit, and fades the tail so it never sounds cut off."""
    if hp:
        x = sosfiltfilt(butter(2, hp, 'high', fs=SR, output='sos'), x, axis=0)
    a = int(start * SR) if start is not None else max(0, onset(x, onset_th) - int(pre * SR))
    y = x[a:a + int(length * SR)].copy()
    n = len(y)
    f = min(n, int((fade if fade is not None else 0.35 * length) * SR))
    y[n - f:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, f)))[:, None] ** 1.5
    a = min(n, int(0.0015 * SR)) if not start else min(n, int(0.03 * SR))
    y[:a] *= np.linspace(0, 1, a)[:, None]
    return y


def attack(y, window=0.12, level=0.7, smooth=2.5):
    """Where the ear puts the hit: when the envelope first reaches `level` of the attack's height.
    Low notes need the envelope smoothed over a whole wave, or it follows the wave itself."""
    e = envelope(y[:int(window * SR)], smooth)
    return int(np.argmax(e >= level * e.max()))


def swell(y):
    """Where a swell lands: the loudest moment of a sound that grows."""
    e = envelope(y, 60)
    return int(np.argmax(e))


# ---------------------------------------------------------------- the kit
# Each entry: (instrument, recordings, options). A recording is (file or drum hit, note or None, velocity 0-1).

def named(path):
    m = re.findall(r'(?:^|_)([A-Ga-g](?:#|b)?)(-?\d)(?=[_.])', os.path.basename(path))
    n, o = m[0]
    return NOTES[n.upper()] + 12 * (int(o) + 1)


def recipe(src):
    V, O = os.path.join(src, 'vcsl'), os.path.join(src, 'vsco-2-ce')
    struck, memb = f'{V}/Idiophones/Struck Idiophones', f'{V}/Membranophones/Struck Membranophones'
    G, S = os.path.join(src, 'karoryfer.growlybass'), os.path.join(src, 'sound-stash', 'sounds')

    def d(piece, names, **k):
        return [(('drum', piece, n, k), None, v) for n, v in names]

    def rr(base, n, v):
        return [(f'{base}_rr{i}', v) for i in range(1, n + 1)]

    def f(folder, names):
        return [(os.path.join(folder, n + '.wav'), None, v) for n, v in names]

    def pitched(folder, pattern, notes, layers, shift):
        out = []
        for tag, v in layers:
            for n in notes:
                hits = sorted(glob.glob(os.path.join(glob.escape(folder), pattern.format(n=n, v=tag))))
                if not hits:
                    raise SystemExit(f'nothing matches {pattern.format(n=n, v=tag)} in {folder}')
                out += [(h, named(h) + shift, v) for h in hits]
        return out

    packs = {}
    packs['drums'] = dict(channels=2, kbps=112, sounds=[
        ('kick', d('kick', rr('snoff_vl2', 2, .35) + rr('snoff_vl3', 4, .65) + rr('snoff_vl4', 4, .95), close=1, over=1.6, room=.5), dict(length=.85, hp=28)),
        ('snare', d('snare', [(f'center_vl{n}', v) for ns, v in (((5, 6, 7), .16), ((11, 12, 13), .34), ((18, 19, 20), .5), ((24, 25, 26), .66), ((29, 30, 31), .8), ((33, 34, 35, 36), .95)) for n in ns], close=1, over=1.1, room=.45), dict(length=.55, hp=70)),
        ('rimshot', d('snare', [(f'rimshot_vl{n}', v) for n, v in ((6, .6), (8, .75), (10, .85), (11, .95), (12, 1))], close=1, over=1.1, room=.5), dict(length=.7, hp=80)),
        ('stick', d('snare', [(f'crossstick_vl{n}', v) for n, v in ((7, .3), (8, .35), (9, .5), (10, .55), (11, .65), (12, .7), (13, .8), (14, .85), (15, .95), (16, 1))], close=.8, over=1.2, room=.6), dict(length=.32, hp=120)),
        ('flam', d('snare', [(f'flam_vl{n}', v) for n, v in ((7, .55), (9, .75), (12, .95))], close=1, over=1.1, room=.45), dict(length=.6, hp=70)),
        ('snareroll', d('snare', [('roll_vl3', .5), ('roll_vl4', .8)], close=.8, over=1.2, room=.5), dict(length=4.2, start=1.0, hp=80, fade=.25)),
        ('hat', d('hh', [(f'closed_vl{l}_rr{r}', v) for l, v in ((1, .25), (2, .5), (3, .75), (4, 1)) for r in range(1, 5)], close=0, over=1, room=.18), dict(length=.32, hp=220)),
        ('hathalf', d('hh', [(f'34_vl{l}_rr{r}', v) for l, v in ((2, .45), (3, .8)) for r in (1, 2)], close=0, over=1, room=.18), dict(length=.8, hp=220)),
        ('hatopen', d('hh', [(f'open_vl{l}_rr{r}', v) for l, v in ((2, .5), (3, .85)) for r in (1, 2)], close=0, over=1, room=.18), dict(length=1.3, hp=200)),
        ('hatfoot', d('hh', [(f'pedal_vl{l}_rr{r}', v) for l, v in ((2, .4), (3, .8)) for r in (1, 2, 3)], close=0, over=1, room=.2), dict(length=.35, hp=200)),
        ('ride', d('ride', [(f'ride_vl{l}_rr{r}', v) for l, v, k in ((1, .3, 2), (2, .6, 4), (3, .9, 3)) for r in range(1, k + 1)], close=0, over=1, room=.15), dict(length=2.0, hp=200)),
        ('ridebell', d('ride', [(f'bell_vl{l}_rr{r}', v) for l, v in ((2, .5), (3, .9)) for r in (1, 2)], close=0, over=1, room=.15), dict(length=2.2, hp=200)),
        ('crash', d('crash', [(f'crash_vl{l}_rr{r}', v) for l, v, k in ((2, .5, 2), (3, .95, 3)) for r in range(1, k + 1)], close=0, over=1, room=.25), dict(length=4.0, hp=150)),
        ('tomhigh', d('htom', [(f'center_vl{n}', v) for n, v in ((5, .3), (8, .5), (11, .7), (13, .82), (15, .92), (16, 1))], close=.25, over=1, room=.45), dict(length=.85, hp=50)),
        ('tomlow', d('ltom', [(f'center_vl{n}', v) for n, v in ((6, .3), (9, .5), (12, .7), (14, .85), (15, .95), (16, 1))], close=.25, over=1, room=.45), dict(length=1.3, hp=36)),
    ])
    packs['percussion'] = dict(channels=2, kbps=104, sounds=[
        ('clap', f(f'{struck}/Claps', [(f'Clap_rr{i}', .9) for i in range(1, 7)]), dict(length=.5, hp=120)),
        ('clapsolo', f(f'{struck}/Claps', [('SoloClap_vl2', .4), ('SoloClap_vl3', .7), ('SoloClap_vl4', 1)]), dict(length=.28, hp=120)),
        ('cajonbass', f(f'{struck}/Cajon', [(f'Cajon_{h}_rr{r}', v) for h, v in (('hit3_p', .35), ('hit2_mp', .5), ('hit3_mp', .65), ('hit2_f', .8), ('hit3_f', .95)) for r in (1, 2)]), dict(length=.45, hp=36)),
        ('cajonslap', f(f'{struck}/Cajon', [(f'Cajon_hit1_{l}_rr{r}', v) for l, v in (('mp', .4), ('f', .7), ('fff', 1)) for r in (1, 2)]), dict(length=.38, hp=110)),
        ('shakerdown', f(f'{struck}/Shaker, Small', [('Mid_ShakerDouble_Down_rr1', .7), ('Mid_ShakerDouble_Down_rr2', .8), ('Mid_ShakerHighFaster_Down_rr1', .5), ('Mid_ShakerLowFaster_Down_rr1', .6)]), dict(length=.24, hp=300, fade=.08)),
        ('shakerup', f(f'{struck}/Shaker, Small', [('Mid_ShakerHighFaster_Up_rr1', .6), ('Mid_ShakerHighFaster_Up_rr2', .6), ('Mid_ShakerLowFaster_Up_rr1', .6), ('Mid_ShakerDouble_Up_rr2', .4)]), dict(length=.18, hp=300, fade=.06)),
        ('tambourine', f(f'{struck}/Tambourine 1', [('Tamb1_Shake_rr1_Mid', .4), ('Tamb1_Shake_rr2_Mid', .4), ('Tamb1_Hit_v2_rr1_Mid', .9)]), dict(length=.45, hp=300)),
        ('slapstick', f(f'{struck}/Slapstick', [('slapstick_rr1', 1), ('slapstick_rr2', 1), ('slapstick_rr3', 1)]), dict(length=.4, hp=100)),
        ('woodblock', f(f'{struck}/Woodblock', [('wood_click_mp', .4), ('wood_click3_vl2', .6), ('wood_click_f_rr1', .75), ('wood_click_f_rr2', .75), ('wood_click_ff', 1)]), dict(length=.3, hp=150)),
        ('claves', f(f'{struck}/Claves/Legacy', [('claves_mp', .4), ('claves_mf_2', .6), ('claves_mf_3', .6), ('claves_mf', .7), ('claves_ff', 1)]), dict(length=.26, hp=300)),
        ('swell', f(struck, [('Suspended Cymbal 1/susCymb1_cresc_1.5s', .5), ('Suspended Cymbal 1/susCymb1_cresc_2s', .6), ('Suspended Cymbal 2/susCymb2_cresc_2.5s2', .7), ('Suspended Cymbal 2/susCymb2_cresc_4s', .9)]), dict(length=8.0, hp=140, swell=True, ring=2.6, fade=1.8)),
        ('cymbal', f(struck, [('Suspended Cymbal 1/susCymb1_hit_mp1', .4), ('Suspended Cymbal 2/susCymb2_hit_mf1', .6), ('Suspended Cymbal 1/susCymb1_hit_fff1', .95), ('Suspended Cymbal 2/susCymb2_hit_fff1', 1)]), dict(length=4.5, hp=120, fade=2.2)),
        ('cymbalbow', f(struck, [('Suspended Cymbal 1/susCymb1_scrape_1', .6)]), dict(length=4.0, hp=200, fade=1.5)),
        ('gong', f(f'{struck}/Gong 1', [('gong_mf', .6), ('gong_f', .95)]), dict(length=6.0, hp=36, fade=3.0, window=.2)),
        ('bassdrum', f(memb, [('Bass Drum 1/BDrumNew_hit_v3_rr1_Sum', .45), ('Bass Drum 1/BDrumNew_hit_v3_rr2_Sum', .45), ('Bass Drum 1/BDrumNew_hit_v5_rr1_Sum', .7), ('Bass Drum 1/BDrumNew_hit_v5_rr2_Sum', .7), ('Bass Drum 1/BDrumNew_hit_v7_rr1_Sum', .95), ('Bass Drum 1/BDrumNew_hit_v7_rr2_Sum', .95)]), dict(length=1.5, hp=26)),
        ('boomdrum', f(f'{memb}/Bass Drum 2', [('bassdrum_hit_mf1', .5), ('bassdrum_hit_f', .8), ('bassdrum_hit_ff', 1)]), dict(length=3.4, hp=26, fade=1.8)),
        ('drumrub', f(f'{memb}/Bass Drum 2', [('bassdrum_cresc_short', .8)]), dict(length=9.0, hp=28, swell=True, ring=2.0, fade=1.6, lead=4.0)),
        ('framedrum', f(f'{memb}/Frame Drum', [('HDrumL_Hit_v2_rr1_Sum', .4), ('HDrumL_Hit_v3_rr1_Sum', .9), ('HDrumL_Hit_v3_rr2_Sum', .9)]), dict(length=1.0, hp=36)),
        ('framemuted', f(f'{memb}/Frame Drum', [('HDrumL_HitMuted_v2_rr2_Sum', .4), ('HDrumL_HitMuted_v3_rr1_Sum', .9), ('HDrumL_HitMuted_v3_rr2_Sum', .9)]), dict(length=.45, hp=40)),
        ('brake', f(struck, [('Brake Drum/BrakeDrum1_Hammer_v2_rr1_Mid', .7), ('Brake Drum/BrakeDrum1_Hammer_v3_rr1_Mid', 1), ('Brake Drum/BrakeDrum2_Hammer3_v3_rr1_Mid', .8)]), dict(length=.7, hp=150)),
        ('anvil', f(f'{struck}/Anvil', [('Anvil_Hit2_v3_rr1_Mid', .9), ('Anvil_Hit3_v3_rr1_Mid', 1)]), dict(length=.8, hp=200)),
        ('triangle', f(f'{struck}/Triangles', [('Triangle1_Hit_v2_rr1_Mid', .7), ('Triangle1_Hit_v2_rr2_Mid', .7)]), dict(length=2.2, hp=600, fade=1.1)),
        ('marktree', f(f'{struck}/Mark Trees/Legacy', [('windchimes_fastAsc1', .7), ('windchimes_desc1', .6)]), dict(length=4.5, hp=400, fade=2.0)),
        ('belltree', f(f'{struck}/Bell Tree/Stroke', [('BellTree_Stroke_6_Mid', .7)]), dict(length=2.6, hp=400, fade=1.2)),
        ('ratchet', f(f'{struck}/Ratchet', [('Ratchet1_Crank_rr1_Mid', .7), ('Ratchet1_Crank_rr3_Mid', .7), ('Ratchet2_Crank_v1_rr1_Mid', .7)]), dict(length=.4, hp=150)),
    ])
    ub = f'{O}/Strings/Solo Contrabass/Pizz'
    packs['bass'] = dict(channels=1, kbps=72, sounds=[
        ('upright', pitched(ub, 'BKCtbss_Pizz_{n}_{v}_rr?.wav', ['E0', 'F#0', 'G0', 'A#0', 'C1', 'E1'], [('v3', .8)], 12)
            + pitched(ub, 'BKCtbss_Pizz_{n}_{v}_rr?.wav', ['D1', 'F#1', 'G#1', 'A1', 'C#2', 'E2'], [('v1', .8)], 12), dict(length=1.9, hp=30, pitch=True, fade=.8)),
        ('electric', pitched(f'{G}/sustain', '{n}_{v}_rr[12].wav', ['db2', 'e2', 'gb2', 'a2', 'c3', 'eb3', 'gb3', 'a3', 'c4', 'eb4'], [('f', .7)], -12), dict(length=1.8, hp=28, pitch=True, fade=.7)),
        ('electricshort', pitched(f'{G}/staccato', '{n}_{v}_rr[123].wav', ['e2', 'gb2', 'a2', 'c3', 'eb3', 'gb3', 'a3', 'c4', 'eb4'], [('staccato', .9)], -12), dict(length=.36, hp=28, pitch=True, fade=.12)),
        ('bassslide', [(f'{G}/scrape/scrape_{a}_rr{b}.wav', None, .7) for a, b in ((1, 2), (1, 3), (2, 2))], dict(length=1.0, hp=60)),
    ])
    pf = f'{V}/Chordophones/Zithers/Upright Piano, Knight'
    pn = ['A0', 'C#1', 'F1', 'A1', 'C#2', 'F2', 'A2', 'C#3', 'F3', 'A3', 'C#4', 'F4', 'A4', 'C#5', 'F5']
    packs['piano'] = dict(channels=2, kbps=96, sounds=[
        ('piano', pitched(f'{pf}/Sustains', 'Player_{v}_rr1_{n}.wav', pn, [('vl1', .35), ('vl2', .8)], 12), dict(length=3.6, hp=24, pitch=True, fade=1.7)),
        ('pianolow', pitched(f'{pf}/Sustains', 'Player_{v}_rr1_{n}.wav', ['A-1', 'D#0', 'G0'], [('vl2', .9)], 12), dict(length=5.0, hp=22, pitch=True, fade=2.6)),
        ('pianorelease', pitched(f'{pf}/Releases', 'Player_{v}_{n}.wav', ['A1', 'C#2', 'F2', 'A2', 'C#3'], [('rel_rr1', .5)], 12), dict(length=.35, hp=60)),
        ('pedaldown', [(p, None, .5) for p in sorted(glob.glob(glob.escape(f'{pf}/Pedal/On') + '/*.wav'))], dict(length=.7, hp=40, window=.3)),
        ('pedalup', [(p, None, .5) for p in sorted(glob.glob(glob.escape(f'{pf}/Pedal/Off') + '/*.wav'))], dict(length=.6, hp=40, window=.3)),
    ])
    vib = f'{struck}/Vibraphone/Soft Mallets'
    packs['mallets'] = dict(channels=2, kbps=88, sounds=[
        ('vibes', pitched(vib, 'Vibes_soft_{n}_{v}_rr?_Main.wav', ['C3', 'E3', 'G3', 'B3', 'D4', 'F4', 'A4', 'C5', 'E5'], [('v2', .7)], 12), dict(length=2.8, hp=100, pitch=True, fade=1.4)),
        ('marimba', pitched(f'{struck}/Marimba', 'Marimba_hit_Outrigger_{n}_{v}_01.wav', ['F1', 'C2', 'G2', 'B2', 'F3', 'C4', 'G4', 'B4', 'F5', 'C6'], [('loud', .8)], 12), dict(length=1.1, hp=50, pitch=True, fade=.55)),
        ('handchime', pitched(f'{struck}/Hand Chimes', 'sus_{n}_{v}_main.wav', ['C4', 'E4', 'G#4', 'C5', 'E5', 'G#5', 'C6'], [('r01', .7)], 12), dict(length=2.8, hp=150, pitch=True, fade=1.5)),
        ('glock', pitched(f'{struck}/Glockenspiel', 'glock_{v}_{n}_01.wav', ['G4', 'C5', 'G5', 'C6', 'G6'], [('medium', .7)], 12), dict(length=2.0, hp=300, pitch=True, fade=1.0)),
    ])
    vc, vn, va = f'{O}/Strings/Cello Section', f'{O}/Strings/Violin Section', f'{O}/Strings/Viola Section'
    packs['strings'] = dict(channels=2, kbps=96, sounds=[
        ('cellospic', pitched(f'{vc}/spic', 'spic_{n}_{v}_RR?.wav', ['C1', 'E1', 'G1', 'B1', 'D2', 'F2', 'A2', 'C3', 'E3'], [('v2', .8)], 12), dict(bowed=True, length=.6, hp=45, pitch=True, fade=.3)),
        ('violinspic', pitched(f'{vn}/Spic', 'VlnEns_Spic_{n}_{v}_rr?.wav', ['G2', 'B2', 'D3', 'F#3', 'A3', 'C4', 'E4', 'G4', 'B4'], [('v2', .8)], 12), dict(bowed=True, length=.55, hp=120, pitch=True, fade=.3)),
        ('violapizz', pitched(f'{va}/pizz', 'ViolaEns_pizz_{n}_{v}_rr?.wav', ['C2', 'E2', 'G2', 'B2', 'D3'], [('v2', .7)], 12), dict(length=.8, hp=90, pitch=True, fade=.4)),
        ('violinpizz', pitched(f'{vn}/Pizz', 'VlnEns_Pizz_{n}_{v}_rr?.wav', ['F#3', 'A3', 'C4', 'E4', 'G4', 'B4', 'D5'], [('v2', .7)], 12), dict(length=.7, hp=120, pitch=True, fade=.35)),
        ('cello', pitched(f'{vc}/susvib', 'susvib_{n}_{v}_1.wav', ['C1', 'E1', 'G1', 'B1', 'D2', 'F2', 'A2', 'C3'], [('v1', .5)], 12), dict(bowed=True, length=4.4, hp=45, pitch=True, fade=1.2, onset_th=.02, window=.6)),
        ('violins', pitched(f'{vn}/susVib', 'VlnEns_susVib_{n}_{v}.wav', ['G2', 'B2', 'D3', 'F#3', 'A3', 'C4', 'E4', 'G4'], [('v1', .5)], 12), dict(bowed=True, length=4.4, hp=120, pitch=True, fade=1.2, onset_th=.02, window=.6)),
        ('violintrem', pitched(f'{vn}/Trem', 'VlnEns_Trem_{n}_{v}.wav', ['A2', 'D3', 'A3', 'E4'], [('v2', .7)], 12), dict(bowed=True, length=4.4, hp=120, pitch=True, fade=.5, onset_th=.02, window=.6)),
    ])
    packs['foley'] = dict(channels=2, kbps=112, sounds=[
        ('mouse', f(f'{S}/ui', [('r3_click_send', .8), ('r3_click_new', .8)]), dict(length=.16, fade=.05, hp=90)),
        ('key', [(('key', f'{S}/ui/r3_typing.wav', i), None, .7) for i in range(12)], dict(length=.11, fade=.03, hp=90, start=0)),
        ('mouthpop', f(f'{S}/ui', [(f'r3_pop_{i}', .7) for i in range(1, 5)]), dict(length=.17, fade=.05, hp=90)),
        ('tap', f(f'{S}/ui', [(f'r3_tap_{i}', .7) for i in range(1, 5)]), dict(length=.2, fade=.08, hp=90)),
        ('tickroll', f(f'{S}/ui', [('r3_tick_roll', .7)]), dict(length=.8, fade=.2, hp=150)),
        ('clink', f(f'{S}/ui', [('r3_clink', .7)]), dict(length=.5, fade=.25, hp=150)),
        ('snap', f(f'{S}/ui', [('r3_snap_body', .8), ('r3_snap', .8)]), dict(length=.12, fade=.04, hp=120)),
        ('smallbell', f(f'{S}/ui', [('r6_text_chime', .7)]), dict(length=1.5, fade=.6, hp=200)),
        ('air', f(f'{S}/air-and-whoosh', [('r3_door_air', .7), ('r3_air_brush', .7), ('r3_air_out', .7)]), dict(length=.85, start=0, fade=.12, hp=60, swell=True)),
        ('longair', f(f'{S}/air-and-whoosh', [('r3_slide_whoosh', .8), ('r6_morph_swell', .8)]), dict(length=2.6, start=0, fade=.2, hp=50, swell=True)),
        ('breath', f(f'{S}/air-and-whoosh', [('r5_blow_a', .7), ('r5_blow_b', .7), ('r_puff_a', .6), ('r_puff_b', .6)]), dict(length=.58, start=0, fade=.12, hp=70, swell=True)),
        ('paper', f(f'{S}/paper', [('r3_paper', .7), ('r_tinder_slide', .7)]), dict(length=.95, start=0, fade=.12, hp=100, swell=True)),
        ('cloth', f(f'{S}/cloth-and-body', [(f'r_cloth_{c}', .6) for c in 'abcdef']), dict(length=.8, start=0, fade=.15, hp=70, swell=True)),
        ('pencil', f(f'{S}/drawing', [('r3_pencil_lp7k', .6)]), dict(length=2.9, start=0, fade=.1, hp=100)),
        ('thud', f(f'{S}/wood-and-drill', [('r5_logo_thud', .8), ('r5_stick_land_a', .6), ('r5_stick_land_b', .6)]), dict(length=.7, fade=.35, hp=40)),
        ('room', f(f'{S}/room', [('r3_room', .3)]), dict(length=12.0, start=6, fade=.05, hp=40)),
    ])
    return packs


def keystrokes(path, count=14):
    """Single key presses out of a recording of someone typing, so each letter on screen gets its own."""
    x = read(path)
    e = envelope(x, 4)
    hits, at = [], 0
    while at < len(e):
        seg = e[at:at + int(.07 * SR)]
        i = at + int(np.argmax(seg))
        if e[i] > .22 * e.max() and i + int(.05 * SR) < len(e) and e[i] == e[max(0, i - int(.05 * SR)):i + int(.05 * SR)].max():
            hits.append(i)
            at = i + int(.06 * SR)
        else:
            at += int(.03 * SR)
    out = []
    for i, h in enumerate(hits):
        end = min(len(x), h + int(.11 * SR), hits[i + 1] - int(.012 * SR) if i + 1 < len(hits) else len(x))
        if end - h > int(.045 * SR):
            out.append(x[max(0, h - int(.012 * SR)):end])
    return sorted(out, key=lambda k: -len(k))[:count]


def one(job):
    src, name, rec, note, vel, o = job
    if isinstance(rec, tuple) and rec[0] == 'key':
        x = keystrokes(rec[1])[rec[2]]
    else:
        x = drum(src, rec[1], rec[2], **rec[3]) if isinstance(rec, tuple) else read(rec)
    if o.get('swell') and o.get('ring'):
        peak = swell(x)
        a = max(0, peak - int(o['lead'] * SR)) if o.get('lead') else max(0, onset(x, .02) - int(.01 * SR))
        y = cut(x, min(o['length'], (peak - a) / SR + o['ring']), fade=o['fade'], hp=o.get('hp'), start=a / SR)
    else:
        y = cut(x, min(o['length'], len(x) / SR), fade=o.get('fade'), hp=o.get('hp'), onset_th=o.get('onset_th', .06), start=o.get('start'))
    pitch, unsure = tuned(x, note) if o.get('pitch') else (note, 0)
    if o.get('swell'):
        sync = swell(y)
    elif o.get('pitch') and not o.get('bowed'):     # struck and plucked notes speak at once
        sync = attack(y, .1, .4, max(2.5, 1000 / (440 * 2 ** ((note - 69) / 12))))
    else:
        sync = attack(y, o.get('window', .12), .6 if o.get('bowed') else .7, 12 if o.get('bowed') else 2.5)
    level = loudness(y)
    peak = float(np.abs(y).max())
    return dict(name=name, y=(y / peak * .7).astype(np.float32), sync=sync, note=pitch, named=note, unsure=unsure, vel=vel,
                gain=-20 - (level - 20 * np.log10(peak / .7)), src=rec if isinstance(rec, str) else f'{os.path.basename(rec[1])} {rec[2]}', spike=20 * np.log10(peak) - level)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--src', required=True, help='folder holding the five source libraries')
    ap.add_argument('--out', default=HERE)
    ap.add_argument('--only', help='comma-separated pack names, to look at one while working on it (writes no kit.json)')
    ap.add_argument('--report', action='store_true', help='print every sound: length, sync point, pitch, level')
    a = ap.parse_args()
    packs = recipe(a.src)
    kit = dict(about='Recorded sounds for the soundtracks: real instruments and objects, all CC0. See CREDITS.md. Built by build.py.',
               rate=SR, marker=MARKER, packs={}, sounds={})
    with ProcessPoolExecutor(max_workers=min(4, os.cpu_count() or 1)) as pool:
        for pname, p in packs.items():
            if a.only and pname not in a.only.split(','):
                continue
            jobs = [(a.src, name, rec, note, vel, o) for name, recs, o in p['sounds'] for rec, note, vel in recs]
            done = list(pool.map(one, jobs, chunksize=2))
            tape = [np.zeros((MARKER * 2, 2), np.float32)]
            tape[0][MARKER] = .9
            at = MARKER * 2
            for s in done:
                note = s['note']
                take = [at, len(s['y']), s['sync'], None if note is None else round(float(note), 2), s['vel'], round(float(s['gain']), 1)]
                kit['sounds'].setdefault(s['name'], dict(pack=pname, takes=[]))['takes'].append(take)
                tape += [s['y'], np.zeros((GAP, 2), np.float32)]
                at += len(s['y']) + GAP
                if a.report:
                    print(f"{pname}/{s['name']:14s} {len(s['y'])/SR:5.2f}s sync {s['sync']/SR*1000:6.0f}ms note {'-' if note is None else '%.2f' % note:>6s} (named {s['named']}, spread {s['unsure']:.2f}) vel {s['vel']:.2f} gain {s['gain']:+5.1f} peak-over-loudness {s['spike']:4.1f}  {os.path.basename(s['src'])}")
            tape = np.concatenate(tape)
            out = os.path.join(a.out, f'{pname}.opus')
            with tempfile.TemporaryDirectory() as t:
                w = os.path.join(t, 'pack.wav')
                sf.write(w, tape if p['channels'] == 2 else tape.mean(1), SR, subtype='FLOAT')
                subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', w, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags', '+bitexact',
                                '-c:a', 'libopus', '-b:a', f"{p['kbps']}k", '-vbr', 'on', '-compression_level', '10', '-application', 'audio', out], check=True)
            kit['packs'][pname] = dict(file=f'{pname}.opus', channels=p['channels'])
            print(f"{pname}: {len(done)} sounds, {len(tape)/SR:.0f} s, {os.path.getsize(out)/1024:.0f} KB", file=sys.stderr)
    if not a.only:
        with open(os.path.join(a.out, 'kit.json'), 'w') as fh:
            head = {k: v for k, v in kit.items() if k != 'sounds'}
            body = ',\n'.join(f'  {json.dumps(n)}: ' + json.dumps(s, separators=(',', ':')) for n, s in kit['sounds'].items())
            fh.write(json.dumps(head)[:-1] + ', "sounds": {\n' + body + '\n}}\n')


if __name__ == '__main__':
    main()
