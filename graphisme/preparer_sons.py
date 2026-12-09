"""Prépare les sons du jeu à partir des fichiers d'origine (téléchargés, libres de droits).

Entrée  : graphisme/sons.json, une liste de lignes
          {"nom": "hit1", "type": "bruit" | "musique", "source": "chemin relatif au dossier des originaux"
           (ou une liste de couches à superposer : {"f": chemin, "decalage": s, "gain": dB, "debut": s, "duree": s}),
           "debut": 0, "duree": 0, "titre": "...", "auteur": "...", "licence": "...", "page": "..."}
          ("debut" et "duree" en secondes, facultatifs : pour ne garder qu'un morceau du fichier)
Originaux : qg/son_dragon/ (hors du dépôt du jeu, jamais publiés tels quels)
Sorties : arene-des-dragons/snd/<nom>.mp3   (bruitages : mono 96 kb/s, silences coupés, volume moyen égalisé ;
                                             musiques : stéréo 112 kb/s, volume égalisé, fondu de fin)
          arene-des-dragons/snd/CREDITS.md  (titres, auteurs, licences)
Lancer  : python graphisme/preparer_sons.py   (depuis arene-des-dragons/ ; il faut ffmpeg)
"""
import io, json, os, re, subprocess, sys

ICI = os.path.dirname(os.path.abspath(__file__))
JEU = os.path.dirname(ICI)
ORIG = os.path.join(os.path.dirname(JEU), "son_dragon")
SORTIE = os.path.join(JEU, "snd")
os.makedirs(SORTIE, exist_ok=True)


def ff(*args):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", *args], capture_output=True, text=True,
                          encoding="utf-8", errors="replace")


def duree(chemin):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", chemin],
                       capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def coupe(x):
    a = []
    if x.get("debut"):
        a += ["-ss", str(x["debut"])]
    if x.get("duree"):
        a += ["-t", str(x["duree"])]
    return a


def bruit(x, src, dst):
    """Coupe les silences du début et de la fin, amène le volume moyen à -16 dB (ou x["niveau"]) et écrête à -1 dB."""
    net = "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.01,areverse,"           "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04,areverse"
    r = ff(*coupe(x), "-i", src, "-af", net + ",volumedetect", "-f", "null", "-")
    m = re.search(r"mean_volume: (-?[\d.]+) dB", r.stderr)
    gain = max(-30.0, min(30.0, x.get("niveau", -16.0) - float(m.group(1)))) if m else 0.0
    fin = ",afade=t=out:st={:.2f}:d=0.25".format(max(0, x["duree"] - 0.25)) if x.get("duree") else ""
    r = ff(*coupe(x), "-i", src, "-af",
           f"{net},volume={gain:.1f}dB,alimiter=limit=0.89:attack=2:release=40:level=0{fin}",
           "-ac", "1", "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", "96k", dst)
    return r.returncode == 0


def musique(x, src, dst):
    """Volume égalisé (norme de sonie), fondu d'entrée court et fondu de fin pour que la boucle ne claque pas."""
    d = x.get("duree") or (duree(src) - (x.get("debut") or 0))
    af = "loudnorm=I=-17:TP=-1.5:LRA=12,afade=t=in:st=0:d=0.6"
    if d > 8:
        af += ",afade=t=out:st={:.2f}:d=2.5".format(d - 2.6)
    r = ff(*coupe(x), "-i", src, "-af", af, "-ac", "2", "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", "112k", dst)
    return r.returncode == 0


def melange(couches, dst):
    """Plusieurs sons superposés : chaque couche peut avoir un décalage (s), un gain (dB), un début et une durée."""
    args, filtres = [], []
    for i, c in enumerate(couches):
        args += coupe(c) + ["-i", os.path.join(ORIG, c["f"])]
        f = "[{}:a]aresample=44100,aformat=channel_layouts=mono".format(i)
        if c.get("gain"):
            f += ",volume={}dB".format(c["gain"])
        if c.get("decalage"):
            f += ",adelay={}".format(int(c["decalage"] * 1000))
        filtres.append(f + "[c{}]".format(i))
    filtres.append("".join("[c{}]".format(i) for i in range(len(couches))) +
                   "amix=inputs={}:duration=longest:normalize=0[m]".format(len(couches)))
    r = ff(*args, "-filter_complex", ";".join(filtres), "-map", "[m]", "-c:a", "pcm_s16le", dst)
    return r.returncode == 0


def niveau(chemin):
    r = ff("-i", chemin, "-af", "volumedetect", "-f", "null", "-")
    m = re.search(r"mean_volume: (-?[\d.]+) dB", r.stderr)
    return float(m.group(1)) if m else 0.0


lignes = json.load(io.open(os.path.join(ICI, "sons.json"), encoding="utf-8"))
faits, manque = [], []
TMP = os.path.join(SORTIE, "_melange.wav")
for x in lignes:
    dst = os.path.join(SORTIE, x["nom"] + ".mp3")
    if isinstance(x["source"], list):
        absents = [c["f"] for c in x["source"] if not os.path.exists(os.path.join(ORIG, c["f"]))]
        if absents or not melange(x["source"], TMP):
            manque.append(x["nom"] + " <- " + ", ".join(absents or ["mélange raté"]))
            continue
        src = TMP
    else:
        src = os.path.join(ORIG, x["source"])
    if not os.path.exists(src):
        manque.append(x["nom"] + " <- " + str(x["source"]))
        continue
    ok = (musique if x["type"] == "musique" else bruit)(x, src, dst)
    if ok and os.path.exists(dst) and os.path.getsize(dst) > 500:
        faits.append((x, dst))
    else:
        manque.append(x["nom"] + " (conversion ratée)")

with io.open(os.path.join(SORTIE, "CREDITS.md"), "w", encoding="utf-8", newline="\n") as f:
    f.write("# Sons d'Arène des Dragons\n\n")
    f.write("## Mentions obligatoires\n\n")
    for x, _ in faits:
        if x["type"] == "musique" and "MacLeod" in x.get("auteur", ""):
            f.write('"{}" Kevin MacLeod (incompetech.com)  \nLicensed under Creative Commons: By Attribution 4.0 License  \n'
                    'http://creativecommons.org/licenses/by/4.0/\n\n'.format(x["titre"]))
    if any("Little Robot" in x.get("auteur", "") for x, _ in faits):
        f.write("Sound effects from the Fantasy Sound Effects Library by Little Robot Sound Factory "
                "(www.littlerobotsoundfactory.com), licensed under Creative Commons Attribution 3.0 "
                "(https://creativecommons.org/licenses/by/3.0/).\n\n")
    f.write("Tous les fichiers ont été modifiés : coupés, parfois superposés, volume égalisé, convertis en MP3.\n\n## Détail\n\n")
    f.write("| Fichier | Titre d'origine | Auteur | Licence | Source |\n|---|---|---|---|---|\n")
    for x, dst in faits:
        f.write("| {}.mp3 | {} | {} | {} | {} |\n".format(x["nom"], x.get("titre", ""), x.get("auteur", ""),
                                                        x.get("licence", ""), x.get("page", "")))

if os.path.exists(TMP):
    os.remove(TMP)
poids = sum(os.path.getsize(d) for _, d in faits)
for x, dst in faits:
    print("{:<14} {:>6.1f} s {:>6} Ko  {:>6.1f} dB moyen  {}".format(x["nom"], duree(dst), round(os.path.getsize(dst) / 1024), niveau(dst), x["type"]))
print(len(faits), "sons prêts,", round(poids / 1024), "Ko au total")
if manque:
    print("MANQUE :", *manque, sep="\n  ")
    sys.exit(1)
