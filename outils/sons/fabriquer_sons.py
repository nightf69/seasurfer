"""Monte les sons du jeu à partir des fichiers d'origine (sons/SOURCES.md) : niveau, boucle sans couture.
Usage : python3 -I outils/sons/fabriquer_sons.py dossier_des_originaux dossier_de_sortie
Dans le dossier des originaux, un sous-dossier par fichier : hawaii/hawaii.mp3, plage1/plage1.flac, etc.
Chaque boucle est précédée de 0,125 s de sa propre fin et suivie de 0,3 s de son début : le lecteur peut sauter sans clic."""
import subprocess, sys, glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np
SR = 44100
def lire(nom):
    f = glob.glob('%s/%s/%s.*' % (O, nom, nom))[0]
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, 'f4').reshape(-1, 2).copy()
def ecrire(z, nom, debit):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', debit, '%s/%s.mp3' % (D, nom)], input=np.clip(z, -.98, .98).astype('f4').tobytes(), check=True)
def niveau(x, but):
    """Ramène la puissance moyenne des passages forts à `but` (dB)."""
    m = x.mean(1); n = SR // 2; e = np.sqrt((m[:len(m) // n * n].reshape(-1, n) ** 2).mean(1)); return x * 10 ** ((but - 20 * np.log10(np.percentile(e, 80) + 1e-9)) / 20)
def boucle(x, nom, debit, fondu=0.0):
    """fondu : la fin se fond dans le début sur cette durée, pour un morceau qui ne boucle pas tout seul."""
    f = int(fondu * SR); y = x[f:].copy() if f else x.copy()
    if f: k = np.linspace(0, 1, f)[:, None]; y[-f:] = y[-f:] * np.cos(k * np.pi / 2) + x[:f] * np.sin(k * np.pi / 2)
    p = int(.125 * SR); ecrire(np.concatenate([y[-p:], y, y[:int(.3 * SR)]]), nom, debit); print('%s : boucle de %.5f s' % (nom, len(y) / SR))
def bords(x, seuil=.004):
    """Enlève le silence des deux bouts."""
    q = np.where(np.abs(x).max(1) > seuil)[0]; return x[q[0]:q[-1] + 1]
def mer():
    """27 secondes de ressac : les huit enregistrements, à des hauteurs et des instants tirés au sort, en rond."""
    r = np.random.default_rng(5); n = 27 * SR; z = np.zeros((n, 2)); l = [bords(lire('plage%d' % i)) for i in (1, 2, 3, 4)] + [bords(lire('eau%d' % i)) for i in (1, 2, 3, 4)]; l = [q / (np.sqrt((q ** 2).mean()) + 1e-9) for q in l]
    for t in np.arange(0, 27, .62):
        q = l[r.integers(len(l))]; v = r.uniform(.55, .95); i = np.arange(0, len(q) - 1, v); q = np.stack([np.interp(i, np.arange(len(q)), q[:, c]) for c in (0, 1)], 1); e = np.sin(np.linspace(0, np.pi, len(q))) ** .8; pan = r.uniform(.6, 1.4); q = q * e[:, None] * np.array([pan, 2 - pan]) * r.uniform(.5, 1)
        k = (int((t + r.uniform(0, .5)) * SR) + np.arange(len(q))) % n; np.add.at(z, k, q)
    return niveau(z, -21)
if __name__ == '__main__':
    O, D = sys.argv[1:3]
    T = [lambda: boucle(niveau(bords(lire('hawaii')), -19), 'accueil', '96k', 1.2), lambda: boucle(niveau(bords(lire('horizon')), -18), 'session', '112k', .4), lambda: boucle(niveau(lire('beachstage'), -18), 'competition', '112k'), lambda: boucle(niveau(lire('spaghetti'), -18), 'sansfin', '112k'), lambda: boucle(mer(), 'mer', '96k')]
    T += [lambda i=i, n=n: ecrire(niveau(bords(lire(n)), -20), 'mouette%d' % i, '96k') for i, n in enumerate(['goel1', 'goel5', 'goel6', 'goelg2'], 1)]
    with ThreadPoolExecutor(4) as p: [f.result() for f in [p.submit(t) for t in T]]
