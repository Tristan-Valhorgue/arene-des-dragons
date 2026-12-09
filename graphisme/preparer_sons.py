"""Prépare les sons du jeu à partir des fichiers d'origine (téléchargés, libres de droits).

Entrée  : graphisme/sons.json, une liste de lignes
          {"nom": "hit1", "type": "bruit" | "musique", "source": "chemin relatif au dossier des originaux",
           "debut": 0, "duree": 0, "titre": "...", "auteur": "...", "licence": "...", "page": "..."}
          ("debut" et "duree" en secondes, facultatifs : pour ne garder qu'un morceau du fichier)
Originaux : qg/son_dragon/ (hors du dépôt du jeu, jamais publiés tels quels)
Sorties : arene-des-dragons/snd/<nom>.mp3   (bruitages : mono 96 kb/s, silences coupés, volume égalisé ;
                                             musiques : stéréo 128 kb/s, volume égalisé, fondu de fin)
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
    """Coupe les silences du début et de la fin, puis règle le volume sur la crête (-1,5 dB)."""
    net = "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.01,areverse," \
          "silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.04,areverse"
    r = ff(*coupe(x), "-i", src, "-af", net + ",volumedetect", "-f", "null", "-")
    m = re.search(r"max_volume: (-?[\d.]+) dB", r.stderr)
    gain = min(24.0, -1.5 - float(m.group(1))) if m else 0.0
    fin = ",afade=t=out:st={:.2f}:d=0.25".format(max(0, x["duree"] - 0.25)) if x.get("duree") else ""
    r = ff(*coupe(x), "-i", src, "-af", f"{net},volume={gain:.1f}dB{fin}", "-ac", "1", "-ar", "44100",
           "-codec:a", "libmp3lame", "-b:a", "96k", dst)
    return r.returncode == 0


def musique(x, src, dst):
    """Volume égalisé (norme de sonie), fondu d'entrée court et fondu de fin pour que la boucle ne claque pas."""
    d = x.get("duree") or (duree(src) - (x.get("debut") or 0))
    af = "loudnorm=I=-17:TP=-1.5:LRA=12,afade=t=in:st=0:d=0.6"
    if d > 8:
        af += ",afade=t=out:st={:.2f}:d=2.5".format(d - 2.6)
    r = ff(*coupe(x), "-i", src, "-af", af, "-ac", "2", "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", "128k", dst)
    return r.returncode == 0


lignes = json.load(io.open(os.path.join(ICI, "sons.json"), encoding="utf-8"))
faits, manque = [], []
for x in lignes:
    src = os.path.join(ORIG, x["source"])
    dst = os.path.join(SORTIE, x["nom"] + ".mp3")
    if not os.path.exists(src):
        manque.append(x["nom"] + " <- " + x["source"])
        continue
    ok = (musique if x["type"] == "musique" else bruit)(x, src, dst)
    if ok and os.path.exists(dst) and os.path.getsize(dst) > 500:
        faits.append((x, dst))
    else:
        manque.append(x["nom"] + " (conversion ratée)")

with io.open(os.path.join(SORTIE, "CREDITS.md"), "w", encoding="utf-8", newline="\n") as f:
    f.write("# Sons d'Arène des Dragons\n\nFichiers convertis en MP3 (coupés et volume égalisé) à partir des œuvres ci-dessous.\n\n")
    f.write("| Fichier | Titre d'origine | Auteur | Licence | Source |\n|---|---|---|---|---|\n")
    for x, dst in faits:
        f.write("| {}.mp3 | {} | {} | {} | {} |\n".format(x["nom"], x.get("titre", ""), x.get("auteur", ""),
                                                        x.get("licence", ""), x.get("page", "")))

poids = sum(os.path.getsize(d) for _, d in faits)
for x, dst in faits:
    print("{:<14} {:>6.1f} s {:>6} Ko  {}".format(x["nom"], duree(dst), round(os.path.getsize(dst) / 1024), x["type"]))
print(len(faits), "sons prêts,", round(poids / 1024), "Ko au total")
if manque:
    print("MANQUE :", *manque, sep="\n  ")
    sys.exit(1)
