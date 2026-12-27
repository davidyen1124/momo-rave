"""Beat map for one record: where every beat falls, how many whole bars there are, the sections and how full each
bar is. The page's decks play a recording a sixteenth at a time against this map (src/audio/deck.js), and the DJ
plans his mixes in its bars (src/dj/brain.js).

1. Beat This! (a neural beat and downbeat tracker) finds the beats and where the bar lines fall.
2. Demucs splits the song into drums, bass, vocals and the rest; a least-squares fit of the sharp drum onsets to the
   beat grid gives the tempo and the first downbeat to the millisecond, and the tracker's beats, smoothed, follow any
   drift in the tempo.
3. Each bar is measured (loudness, drums, bass, vocals); four-bar blocks are named intro, verse, build, drop, break
   or outro from those, and the last bars of the song that fade or ring out are left off the end. `voice` is the bar
   where the words start, and the outro starts where they have ended: the DJ changes records there.

Setup (once; torch needs Python 3.12):  uv venv --python 3.12 .venv-audio
                                        uv pip install --python .venv-audio beat-this demucs librosa soundfile
Run:  npm run songs -- public/songs/<id>.mp3 --title "Title" --family "para para" [--parapara]
      (writes src/tracks/<id>.json and prints the bars; read them, and correct a section by hand if it is wrong)
Stems are cached in .songmap/ (ignored by git).
"""
import argparse
import hashlib
import json
import pathlib
import subprocess
import sys

import librosa
import numpy as np
import soundfile as sf

SR = 44100
HOP = 128
FPS = SR / HOP
ROOT = pathlib.Path(__file__).resolve().parent.parent


def stems(path):
    key = hashlib.sha1(pathlib.Path(path).read_bytes()).hexdigest()[:12]
    cache = ROOT / '.songmap' / key
    wav = cache / 'song.wav'
    if not (cache / 'htdemucs' / 'song' / 'drums.wav').exists():
        cache.mkdir(parents=True, exist_ok=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(path), '-ar', str(SR), '-ac', '2', str(wav)], check=True)
        subprocess.run([sys.executable, '-I', '-m', 'demucs', '-n', 'htdemucs', '-d', 'cpu', '-o', str(cache), str(wav)], check=True)
    out = {}
    for name in ('drums', 'other', 'bass', 'vocals'):
        x, _ = sf.read(cache / 'htdemucs' / 'song' / f'{name}.wav')
        out[name] = x.mean(1).astype(np.float32)
    x, _ = sf.read(wav)
    out['mix'] = x.mean(1).astype(np.float32)
    return wav, out


def flux(y, lo, hi):
    S = np.abs(librosa.stft(y, n_fft=1024, hop_length=HOP))
    f = librosa.fft_frequencies(sr=SR, n_fft=1024)
    m = (f >= lo) & (f < hi)
    L = np.log1p(100 * S[m])
    d = np.concatenate([[0], np.maximum(0, np.diff(L, axis=1)).sum(0)])
    return d / (np.percentile(d, 99) + 1e-9)


def fit_grid(beats, downs, onsets):
    """Tempo and first downbeat: Beat This! picks the beat phase, the sharp drum onsets pin it to the millisecond."""
    b = float(np.median(np.diff(beats)))
    k = np.concatenate([[0], np.cumsum(np.maximum(1, np.round(np.diff(beats) / b)))])
    (t0, b), *_ = np.linalg.lstsq(np.vstack([np.ones(len(k)), k]).T, beats, rcond=None)
    bar_beat = np.bincount(np.round((downs - t0) / b).astype(int) % 4, minlength=4).argmax()
    sx, d0 = b / 4, t0 + bar_beat * b
    if len(onsets) > 16:
        for _ in range(4):
            n = np.round((onsets - d0) / sx)
            r = onsets - (d0 + n * sx)
            ok = np.abs(r) < 0.02
            if ok.sum() < 16:
                break
            (d0, sx), *_ = np.linalg.lstsq(np.vstack([np.ones(ok.sum()), n[ok]]).T, onsets[ok], rcond=None)
    while d0 - 16 * sx > beats[0] - 0.05:
        d0 -= 16 * sx
    while d0 < beats[0] - 0.05:
        d0 += 16 * sx
    return d0, 4 * sx


def follow(d0, beat, tracked, n):
    """n + 1 beat times from d0: the steady grid, nudged towards the tracker's beats where the tempo drifts."""
    grid = d0 + beat * np.arange(n + 1)
    res = np.full(n + 1, np.nan)
    for i, t in enumerate(grid):
        j = np.searchsorted(tracked, t)
        near = [tracked[x] for x in (j - 1, j) if 0 <= x < len(tracked)]
        if near:
            c = min(near, key=lambda x: abs(x - t))
            if abs(c - t) < beat * 0.2:
                res[i] = c - t
    # a running median over four bars smooths the tracker's 20 ms steps; gaps take their neighbours' value
    ok = ~np.isnan(res)
    if ok.sum() < 8:
        return grid
    idx = np.arange(n + 1)
    res = np.interp(idx, idx[ok], res[ok])
    sm = np.array([np.median(res[max(0, i - 8):i + 9]) for i in idx])
    # only a drift that builds up is followed; a steady offset was already fitted
    sm -= np.median(sm)
    return grid + sm


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('song')
    ap.add_argument('--id')
    ap.add_argument('--title', required=True)
    ap.add_argument('--family', required=True, help='the style, two or three words, as the page prints it')
    ap.add_argument('--parapara', action='store_true', help='the crowd dances the para para routine to it')
    a = ap.parse_args()
    from beat_this.inference import File2Beats

    rid = a.id or pathlib.Path(a.song).stem
    wav, st = stems(a.song)
    dur = len(st['mix']) / SR
    tracked, downs = File2Beats(checkpoint_path='final0', device='cpu', dbn=False)(str(wav))
    e = flux(st['drums'], 2000, 14000)
    pk = librosa.util.peak_pick(e, pre_max=10, post_max=10, pre_avg=50, post_avg=50, delta=0.25, wait=15)
    pk = pk[e[pk] > 0.6]
    d0, beat = fit_grid(tracked, downs, pk / FPS)
    bpm = 60 / beat

    if d0 < 0:
        sys.exit(f'the first downbeat is {-d0 * 1000:.0f} ms before the start of the file: give the song a little air in front')

    # per bar: how loud, how much drum, bass, voice
    nb_all = int((dur - d0) / (4 * beat))
    def rms(x, t0, t1):
        s = x[max(0, int(t0 * SR)):int(t1 * SR)]
        return float(np.sqrt(np.mean(s ** 2) + 1e-12))
    feats = []
    for b in range(nb_all):
        t0, t1 = d0 + b * 4 * beat, d0 + (b + 1) * 4 * beat
        feats.append([rms(st[k], t0, t1) for k in ('mix', 'drums', 'bass', 'vocals')])
    F = np.array(feats)
    db = 20 * np.log10(F / F.max(0))
    # the end: the last bar still within 14 dB of the loudest, so a fade or a ring-out is left off
    loud = np.where(db[:, 0] > -14)[0]
    bars = int(loud[-1]) + 1 if len(loud) else nb_all
    bars = min(bars, nb_all, int((dur - d0 - 0.1) / (4 * beat)))
    bars -= bars % 4 if bars % 4 and bars > 16 else 0
    # the drums say best where the beats are; the tracker is up to 40 ms off and is only for a song with hardly any
    on = pk / FPS
    g = d0 + beat * np.arange(bars * 4 + 1)
    hit = [np.abs(on - t).min() < 0.045 if len(on) else False for t in g]
    beats = follow(d0, beat, on if np.mean(hit) > 0.5 else np.asarray(tracked), bars * 4)

    # energy 0..1 per bar: loudness, drums and bass
    norm = lambda v: np.clip((v + 24) / 24, 0, 1)
    E = 0.45 * norm(db[:bars, 0]) + 0.3 * norm(db[:bars, 1]) + 0.25 * norm(db[:bars, 2])
    E = np.convolve(np.pad(E, 1, mode='edge'), [0.25, 0.5, 0.25], mode='valid')
    E = (E - E.min()) / (E.max() - E.min() + 1e-9)

    # sections in blocks of four bars
    blocks = [(i, min(i + 4, bars)) for i in range(0, bars, 4)]
    be = np.array([E[s:t].mean() for s, t in blocks])
    drums = np.array([db[s:t, 1].mean() for s, t in blocks])
    hi = np.quantile(be, 0.72)
    names = []
    for k, (s, t) in enumerate(blocks):
        if be[k] >= hi and drums[k] > -9:
            names.append('drop')
        elif drums[k] < -16 or be[k] < 0.3:
            names.append('break')
        else:
            names.append('verse')
    # a build: the block (or two) before a drop that is not already one, if the music is climbing into it
    for k in range(1, len(names)):
        if names[k] == 'drop' and names[k - 1] != 'drop':
            names[k - 1] = 'build'
            if k >= 2 and names[k - 2] == 'break' and be[k - 1] > be[k - 2]:
                pass
    # the intro runs until the first verse or drop; the outro is everything after the last drop that winds down,
    # and at least the last eight bars (the next record is mixed in over it)
    k = 0
    while k < len(names) - 1 and names[k] in ('break', 'verse') and be[k] < np.median(be):
        names[k] = 'intro'
        k += 1
    if names[0] != 'intro':
        names[0] = 'intro'
    last_drop = max([i for i, n in enumerate(names) if n == 'drop'] or [len(names) - 3])
    for i in range(last_drop + 1, len(names)):
        names[i] = 'outro'
    for i in range(max(1, len(names) - 2), len(names)):
        names[i] = 'outro'
    sections = []
    for (s, t), n in zip(blocks, names):
        if sections and sections[-1]['name'] == n:
            sections[-1]['end'] = t
        else:
            sections.append({'name': n, 'start': s, 'end': t})
    for sec in sections:
        sec['energy'] = round(float(E[sec['start']:sec['end']].mean()), 3)

    # level: the loud bars brought to about the same loudness on every record
    top = 20 * np.log10(np.mean(F[:bars, 0][E > 0.6]) + 1e-9) if (E > 0.6).any() else 20 * np.log10(F[:bars, 0].mean())
    gain = round(float(np.clip(-12.5 - top, -9, 6)), 2)

    # where the words start (after an intro's calls): a mix puts this bar on the change, so that two voices never meet
    sung = [b for b in range(8, bars - 1) if db[b, 3] > -8 and db[b + 1, 3] > -9]
    voice = 4 * round(sung[0] / 4) if sung else 16

    out = {
        'id': rid, 'title': a.title, 'family': a.family, 'bpm': round(float(bpm), 3), 'bars': bars,
        'parapara': a.parapara, 'voice': voice, 'gain': gain, 'duration': round(dur, 3),
        'sections': sections, 'energy': [round(float(x), 3) for x in E],
        'beats': [round(float(x), 4) for x in beats],
    }
    path = ROOT / 'src' / 'tracks' / f'{rid}.json'
    path.write_text(json.dumps(out, separators=(',', ':')) + '\n')

    print(f'{a.song}: {dur:.1f} s, {bpm:.3f} BPM, first downbeat {d0:.3f} s, {bars} bars used of {nb_all}, gain {gain:+.1f} dB')
    print('bar  mix  drum bass  voc  energy  section')
    names_by_bar = {}
    for sec in sections:
        for b in range(sec['start'], sec['end']):
            names_by_bar[b] = sec['name'] if b == sec['start'] else '·'
    for b in range(nb_all):
        bar = '#' * int(E[b] * 20) if b < bars else '(cut)'
        print(f'{b:3d} {db[b,0]:+5.1f} {db[b,1]:+5.1f} {db[b,2]:+5.1f} {db[b,3]:+5.1f}  {bar:20s} {names_by_bar.get(b, "")}')
    print(' → '.join(f"{s['name']} {s['start']}-{s['end']}" for s in sections))
    print(f'the words start at bar {voice}')
    print(f'wrote {path.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
