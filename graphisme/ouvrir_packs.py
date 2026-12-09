"""Ouvre les archives de sons téléchargées (qg/son_dragon/zip-*/) : n'extrait que les fichiers audio, à plat dans <dossier>/sons/."""
import os, sys, zipfile
racine = sys.argv[1]
AUDIO = (".ogg", ".wav", ".mp3", ".flac", ".aif", ".aiff")
for d in sorted(os.listdir(racine)):
    p = os.path.join(racine, d)
    if not (os.path.isdir(p) and d.startswith("zip-")):
        continue
    for z in os.listdir(p):
        if not z.lower().endswith(".zip"):
            continue
        out = os.path.join(p, "sons")
        os.makedirs(out, exist_ok=True)
        n = autres = 0
        with zipfile.ZipFile(os.path.join(p, z)) as f:
            for i in f.infolist():
                nom = i.filename.replace("\\", "/")
                if i.is_dir() or "__MACOSX" in nom:
                    continue
                if not nom.lower().endswith(AUDIO) or i.file_size > 60_000_000:
                    autres += 1
                    continue
                parties = [x for x in nom.split("/") if x not in ("", ".", "..")]
                plat = "__".join(parties[-2:]) if len(parties) > 1 else parties[-1]
                plat = "".join(c if c.isalnum() or c in " ._-()&+" else "_" for c in plat)
                with f.open(i) as src, open(os.path.join(out, plat), "wb") as dst:
                    dst.write(src.read())
                n += 1
        print(f"{d}: {n} sons extraits, {autres} autres fichiers laissés")
