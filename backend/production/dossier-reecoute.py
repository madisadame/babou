# -*- coding: utf-8 -*-
"""Prépare le dossier de réécoute des segments restés sous le seuil.

    /usr/bin/python3 backend/production/dossier-reecoute.py <slug> [--fr]

Rassemble les audios signalés « a_reecouter », les nomme de façon parlante,
en fait un fichier unique qui les enchaîne, et écrit un LISEZMOI donnant pour
chacun le texte du livre, ce qui a été dicté au moteur, la traduction et les
mots que la relecture a entendus autrement.

La note n'est pas un verdict : elle vient d'une relecture par Whisper, qui ne
connaît ni les graphies anciennes ni l'arabe translittéré, et qui, sur un
segment de trois mots, perd 33 points dès qu'un mot bouge. Ce dossier existe
pour qu'une oreille humaine tranche.
"""
import difflib, importlib.util, json, pathlib, shutil, subprocess, sys

spec = importlib.util.spec_from_file_location(
    "ctrl", str(pathlib.Path(__file__).parent / "controler-audio.py"))
ctrl = importlib.util.module_from_spec(spec); spec.loader.exec_module(ctrl)
ctrl.preparer_ffmpeg()
import imageio_ffmpeg
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

SLUG = sys.argv[1]
LANGUE = "fr" if "--fr" in sys.argv else "ar"
CHAMP_AUDIO = f"audio_{'fr' if LANGUE == 'fr' else 'arabe'}"
CHAMP_STATUT = f"statut_audio_{'fr' if LANGUE == 'fr' else 'arabe'}"
CHAMP_SCORE = f"score_audio_{'fr' if LANGUE == 'fr' else 'arabe'}"
CHAMP_TEXTE = "traduction_fr" if LANGUE == "fr" else "arabe"
CHAMP_DICTE = "traduction_fr_prononciation" if LANGUE == "fr" else "arabe_prononciation"

D = ctrl.ATELIER / "livres" / SLUG
import datetime
S = ctrl.ATELIER / "reecoute" / f"{datetime.date.today():%Y%m%d}-{SLUG}-{LANGUE}-sous-seuil"
if S.exists():
    shutil.rmtree(S)
S.mkdir(parents=True)

m = json.loads((D / "manifeste.json").read_text(encoding="utf-8"))
entendu = {}
rap = D / "rapports" / "controle-audio.json"
if rap.exists():
    entendu = {r["segment"]: r.get("entendu", "")
               for r in json.loads(rap.read_text(encoding="utf-8"))["resultats"]
               if r["langue"] == LANGUE}

lignes, fichiers = [], []
n = 0
for c in m["chapitres"]:
    for s in c.get("segments", []):
        if s.get(CHAMP_STATUT) != "a_reecouter":
            continue
        n += 1
        court = "-".join(s["id"].split("-")[-2:])
        sc = s.get(CHAMP_SCORE) or 0
        nom = f"{n:02d}-{court}-{round(sc * 100)}pc.mp3"
        shutil.copyfile(D / "audio" / s[CHAMP_AUDIO], S / nom)
        fichiers.append(nom)
        a = ctrl.normaliser(s[CHAMP_TEXTE], LANGUE)
        b = ctrl.normaliser(entendu.get(s["id"], ""), LANGUE)
        ecarts = [f"« {' '.join(a[i1:i2]) or '—'} » → « {' '.join(b[j1:j2]) or '—'} »"
                  for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b).get_opcodes()
                  if op != "equal"]
        lignes.append({"n": n, "fichier": nom, "chapitre": c["position"], "titre": c["titre"],
                       "segment": court, "score": sc, "mots": len(a),
                       "texte": s[CHAMP_TEXTE], "dicte": s.get(CHAMP_DICTE, ""),
                       "autre": s.get("traduction_fr" if LANGUE == "ar" else "arabe", ""),
                       "ecarts": ecarts})

if n:
    sil = S / "_silence.mp3"
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-t", "1.2",
                    "-i", "anullsrc=r=24000:cl=mono", "-ac", "1", "-ar", "24000",
                    "-b:a", "48k", str(sil)], check=True)
    liste = S / "_liste.txt"
    liste.write_text("".join(f"file '{f}'\nfile '{sil.name}'\n" for f in fichiers), encoding="utf-8")
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0",
                    "-i", str(liste), "-ac", "1", "-ar", "24000", "-b:a", "48k",
                    str(S / "TOUT-DANS-L-ORDRE.mp3")], check=True, cwd=S)
    liste.unlink(); sil.unlink()

doc = [f"# {SLUG} — segments {'français' if LANGUE == 'fr' else 'arabes'} sous le seuil\n",
       f"{n} segment(s). Seuil : 80 % de correspondance.\n",
       "`TOUT-DANS-L-ORDRE.mp3` les enchaîne dans l'ordre du livre, 1,2 s de silence "
       "entre chaque.\n",
       "**La note n'est pas un verdict.** Elle vient d'une relecture automatique qui ne "
       "connaît ni les graphies anciennes du livre, ni l'arabe translittéré. Sur un segment "
       "de trois mots, un seul mot entendu autrement coûte 33 points : le seuil y est hors "
       "d'atteinte. Ce qu'il faut juger, c'est **si la voix dit bien son texte**.\n"]
for l in lignes:
    doc.append(f"\n## {l['n']:02d} · {l['fichier']}")
    doc.append(f"\nChapitre {l['chapitre']} — {l['titre']} · **{l['score']:.0%}** · {l['mots']} mots\n")
    doc.append(f"- **texte** : {l['texte']}")
    if l["dicte"]:
        doc.append(f"- **dicté au moteur** : {l['dicte']}")
    if l["autre"]:
        doc.append(f"- **{'arabe' if LANGUE == 'fr' else 'français'}** : {l['autre']}")
    if l["ecarts"]:
        doc.append("- **entendu autrement** :")
        doc += [f"    - {e}" for e in l["ecarts"]]
(S / "LISEZMOI.md").write_text("\n".join(doc) + "\n", encoding="utf-8")
(S / "segments.json").write_text(json.dumps(lignes, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"{n} segment(s) préparé(s) dans {S}")
for l in lignes:
    print(f"  {l['fichier']:28s} {l['score']:4.0%} {l['mots']:3d} mots  ch{l['chapitre']}")
