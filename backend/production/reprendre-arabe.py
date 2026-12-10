"""Reprise ciblée des segments arabes signalés, au débit retenu.

    /Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO/env/bin/python \
        backend/production/reprendre-arabe.py <slug> [--prises N]

À lancer après « produire-arabe.py » quand il a marqué des segments
« a_reecouter ». La chaîne s'arrête à quatre prises ; ce script en refait
huit sur les seuls segments signalés.

Le moteur ClArTTS s'effondre environ une prise sur cinq ; la chaîne s'arrête à
quatre prises. Sur un segment court, une seule prise ratée suffit à passer sous
le seuil. On rejoue donc les segments signalés avec huit prises.

LE SCORE EST ICI UN ARBITRE LÉGITIME, parce que le texte dicté ne change pas :
on compare deux prises de la MÊME dictée, lues par le même instrument devenu
déterministe. On ne remplace l'audio que si la nouvelle prise note STRICTEMENT
mieux. (Ce n'est pas le cas quand la dictée change : le 09/12/2026 côté
français, une note de 91 % disait « pour répéter le lavage » et une de 80 %
disait la phrase juste — le score est aveugle à une amorce fantôme. Ici rien ne
change que la prise.)
"""
import importlib.util, json, pathlib, shutil, subprocess, sys

SLUG = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("-") else None
if not SLUG:
    print("Usage : reprendre-arabe.py <slug> [--prises N]", file=sys.stderr)
    sys.exit(2)
spec = importlib.util.spec_from_file_location("ctrl", "/Users/damsa/Developer/Babou/backend/production/controler-audio.py")
ctrl = importlib.util.module_from_spec(spec); spec.loader.exec_module(ctrl)
ctrl.preparer_ffmpeg()
import imageio_ffmpeg, mlx_whisper
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
PIPER = pathlib.Path("/Volumes/DEV-TRAVAIL/OUTILS/PIPER")
MODELE_AR = PIPER / "voix" / "ar_JO-clartts-medium.onnx"
D = ctrl.ATELIER / "livres" / SLUG
TMP = ctrl.ATELIER / "tmp" / f"reprise-ar-{SLUG}"
TMP.mkdir(parents=True, exist_ok=True)
DEBIT = "1.45"   # le débit retenu par le propriétaire le 09/12/2026
PRISES = int(sys.argv[sys.argv.index("--prises") + 1]) if "--prises" in sys.argv else 8
SEUIL_ACCEPTE, SEUIL_ALERTE = 0.85, 0.80

def mp3(entree, sortie):
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(entree), "-ac", "1",
                    "-ar", "24000", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-b:a", "48k",
                    str(sortie)], check=True)

f = D / "manifeste.json"
m = json.loads(f.read_text(encoding="utf-8"))
cibles = [s for c in m["chapitres"] for s in c.get("segments", [])
          if s.get("statut_audio_arabe") == "a_reecouter"]
print(f"{len(cibles)} segment(s) à reprendre · jusqu'à {PRISES} prises · débit {DEBIT}\n")

ameliores, inchanges, journal = 0, 0, []
for s in cibles:
# L'étiquette doit être UNIQUE dans le livre. Les identifiants du premier
# livre finissaient par un suffixe aléatoire unique ; ceux des livres créés
# ici finissent par « -s01 », « -s02 »… qui se répètent d'un chapitre à
# l'autre. On prend donc les deux derniers segments de l'identifiant.
    morceaux = s["id"].split("-")
    court = "-".join(morceaux[-2:]) if len(morceaux) >= 2 else s["id"]
    attendu = ctrl.normaliser(s["arabe"], "ar")
    dit = (s.get("arabe_prononciation") or s["arabe"]).strip()
    (TMP / "t.txt").write_text(dit, encoding="utf-8")
    ancien = s.get("score_audio_arabe") or 0.0
    meilleur = (-1.0, None, "")
    for k in range(1, PRISES + 1):
        wav = TMP / f"{court}-{k}.wav"
        subprocess.run([str(PIPER / "env/bin/python"), "-m", "piper", "-m", str(MODELE_AR),
                        "-i", str(TMP / "t.txt"), "-f", str(wav),
                        "--noise-scale", "0.5", "--noise-w-scale", "0.333",
                        "--length-scale", DEBIT], check=True, capture_output=True)
        cand = TMP / f"{court}-{k}.mp3"
        mp3(wav, cand)
        entendu = mlx_whisper.transcribe(str(cand), path_or_hf_repo=ctrl.MODELE, language="ar",
                                         verbose=False, **ctrl.LECTURE)["text"].strip()
        sc = ctrl.ressemblance(attendu, ctrl.normaliser(entendu, "ar"))
        if sc > meilleur[0]:
            meilleur = (sc, cand.read_bytes(), entendu)
        if sc >= SEUIL_ACCEPTE:
            break
    score, octets, entendu = meilleur
    retenu = score > ancien
    if retenu:
        (D / "audio" / f"{s['id']}-ar.mp3").write_bytes(octets)
        ameliores += 1
    else:
        inchanges += 1
    journal.append({"segment": court, "mots": len(attendu), "ancien": round(ancien, 3),
                    "nouveau": round(score, 3), "retenu": retenu, "entendu": entendu,
                    "prises": k})
    fleche = "→" if retenu else "·"
    print(f"{court:7s} {len(attendu):3d} mots  {ancien:4.0%} {fleche} {score:4.0%}"
          f"  ({k} prise{'s' if k > 1 else ''})" + ("" if retenu else "  gardé l'ancien"), flush=True)

# Écriture fusionnée : on relit le manifeste et on ne touche QUE les champs
# arabes des segments repris. Un lot français en cours garde les siens.
vivant = json.loads(f.read_text(encoding="utf-8"))
par_id = {s["id"]: s for c in vivant["chapitres"] for s in c.get("segments", [])}
for j in journal:
    s = next(x for x in par_id.values() if "-".join(x["id"].split("-")[-2:]) == j["segment"])
    if j["retenu"]:
        s["score_audio_arabe"] = j["nouveau"]
        s["debit_audio_arabe"] = float(DEBIT)
    if (s["score_audio_arabe"] or 0) >= SEUIL_ALERTE:
        s.pop("statut_audio_arabe", None)
    else:
        s["statut_audio_arabe"] = "a_reecouter"
f.write_text(json.dumps(vivant, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

restants = [j["segment"] for j in journal if max(j["ancien"], j["nouveau"] if j["retenu"] else 0) < SEUIL_ALERTE]
(D / "rapports" / "reprise-arabe.json").write_text(
    json.dumps({"debit": DEBIT, "prises": PRISES, "journal": journal, "restants": restants},
               ensure_ascii=False, indent=2), encoding="utf-8")
for x in TMP.glob("*"):
    x.unlink()
print(f"\n{ameliores} amélioré(s) · {inchanges} inchangé(s) · {len(restants)} encore sous {SEUIL_ALERTE:.0%}")
print("restants :", " ".join(restants))
