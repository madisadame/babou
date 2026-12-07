#!/usr/bin/env python3
"""Production des audios arabes, auto-vérifiée.

POURQUOI CE SCRIPT EXISTE À PART. La voix ClArTTS tire du bruit à chaque
génération (noise_scale 0.5, imposé par sa fiche). Mesuré le 07/12/2026 sur cinq
prises d'une même phrase : quatre à 100 %, une à 25 % — « الوضوء » rendu
« الوهوء », trois mots écorchés. Produire une seule prise et la garder revient
donc à publier un audio faux une fois sur cinq. Pour un texte religieux, non.

La parade : plusieurs prises, chacune réécoutée par Whisper et comparée mot à mot
au texte attendu ; on garde la première qui atteint le seuil. Whisper n'est chargé
qu'une fois pour tout le lot.

    /Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO/env/bin/python \
        backend/production/produire-arabe.py <slug> [--force] [--prises N]

Appelé automatiquement par « produire-audio.mjs <slug> --ar ».

Un segment dont la meilleure prise reste sous 0,80 est marqué
« statut_audio_arabe: a_reecouter » : l'import refuse alors de publier le livre.
"""
import importlib.util
import json
import os
import pathlib
import subprocess
import sys
import tempfile

spec = importlib.util.spec_from_file_location(
    "ctrl", str(pathlib.Path(__file__).parent / "controler-audio.py"))
ctrl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ctrl)

ATELIER = ctrl.ATELIER
PIPER = pathlib.Path(os.environ.get("BABOU_PIPER", "/Volumes/DEV-TRAVAIL/OUTILS/PIPER"))
MODELE_AR = PIPER / "voix" / "ar_JO-clartts-medium.onnx"
SEUIL_ACCEPTE = 0.85   # on s'arrête dès qu'une prise atteint ce score
SEUIL_ALERTE = 0.80    # en dessous, le segment part en réécoute humaine
PRISES = 4


def mp3(ffmpeg: str, entree: pathlib.Path, sortie: pathlib.Path) -> None:
    subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(entree),
                    "-ac", "1", "-ar", "24000",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-b:a", "48k", str(sortie)],
                   check=True)


def main() -> int:
    args = sys.argv[1:]
    if not args or args[0].startswith("--"):
        print("Usage : produire-arabe.py <slug> [--force] [--prises N]", file=sys.stderr)
        return 2
    slug = args[0]
    force = "--force" in args
    prises = int(args[args.index("--prises") + 1]) if "--prises" in args else PRISES

    if not MODELE_AR.exists():
        print(f"✖ modèle arabe introuvable : {MODELE_AR}", file=sys.stderr)
        print(f"  voir {PIPER}/LISEZMOI.md", file=sys.stderr)
        return 1

    dossier = ATELIER / "livres" / slug
    fichier = dossier / "manifeste.json"
    manifeste = json.loads(fichier.read_text(encoding="utf-8"))
    audio = dossier / "audio"
    audio.mkdir(parents=True, exist_ok=True)

    segments = [s for ch in manifeste.get("chapitres", []) for s in ch.get("segments", [])]
    a_faire, sautes, coraniques = [], 0, []
    for s in segments:
        if not (s.get("arabe") or "").strip():
            continue
        if s.get("coran"):
            coraniques.append(s["id"])
            continue
        cible = audio / f"{s['id']}-ar.mp3"
        if not force and cible.exists() and cible.stat().st_size > 2048:
            s["audio_arabe"] = cible.name
            sautes += 1
            continue
        a_faire.append(s)

    print("\nArabe — ClArTTS via Piper (CC BY 4.0, attribution obligatoire)")
    print(f"  {len(a_faire)} segment(s) à produire · {sautes} déjà présent(s)"
          f" · jusqu'à {prises} prises, on garde la première ≥ {SEUIL_ACCEPTE:.0%}")
    for sid in coraniques:
        print(f"  ⚠ {sid} : passage coranique — refusé, récitation authentique requise")
    if not a_faire:
        ctrl.json  # noqa: B018  (garde l'import utilisé explicite)
        fichier.write_text(json.dumps(manifeste, ensure_ascii=False, indent=1) + "\n",
                           encoding="utf-8")
        print("  rien à produire\n")
        return 0

    ctrl.preparer_ffmpeg()
    import imageio_ffmpeg
    import mlx_whisper
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

    tmp = pathlib.Path(tempfile.mkdtemp(dir=ATELIER / "tmp"))
    produits, alertes, total_prises = 0, [], 0

    for s in a_faire:
        texte = s["arabe"].strip()
        (tmp / "t.txt").write_text(texte, encoding="utf-8")
        attendu = ctrl.normaliser(texte, "ar")
        meilleur = (0.0, None, "")
        for k in range(1, prises + 1):
            wav = tmp / f"{s['id']}-{k}.wav"
            subprocess.run([str(PIPER / "env/bin/python"), "-m", "piper",
                            "-m", str(MODELE_AR), "-i", str(tmp / "t.txt"), "-f", str(wav),
                            "--noise-scale", "0.5", "--noise-w-scale", "0.333"],
                           check=True, capture_output=True)
            total_prises += 1
            entendu = mlx_whisper.transcribe(str(wav), path_or_hf_repo=ctrl.MODELE,
                                             language="ar", verbose=False)["text"].strip()
            score = ctrl.ressemblance(attendu, ctrl.normaliser(entendu, "ar"))
            if score > meilleur[0]:
                meilleur = (score, wav, entendu)
            if score >= SEUIL_ACCEPTE:
                break

        score, wav, entendu = meilleur
        cible = audio / f"{s['id']}-ar.mp3"
        mp3(ffmpeg, wav, cible)
        s["audio_arabe"] = cible.name
        s["moteur_audio_arabe"] = "clartts"
        s["score_audio_arabe"] = round(score, 3)
        produits += 1
        if score < SEUIL_ALERTE:
            s["statut_audio_arabe"] = "a_reecouter"
            alertes.append((s["id"], score, entendu))
            print(f"  ⚠ {s['id']} : {score:.0%} après {prises} prises — à réécouter")
        else:
            s.pop("statut_audio_arabe", None)
            print(f"    {s['id']} : {score:.0%} ({k} prise{'s' if k > 1 else ''})")

    fichier.write_text(json.dumps(manifeste, ensure_ascii=False, indent=1) + "\n",
                       encoding="utf-8")
    for f in tmp.glob("*"):
        f.unlink()
    tmp.rmdir()

    print(f"\n  {produits} audio(s) retenu(s) sur {total_prises} prise(s) calculée(s)")
    if alertes:
        print(f"  ⚠ {len(alertes)} segment(s) sous {SEUIL_ALERTE:.0%} : marqués « a_reecouter ».")
        print("    La publication du livre est bloquée tant qu'ils n'ont pas été réécoutés.")
    else:
        print(f"  ✅ tous les audios arabes atteignent {SEUIL_ALERTE:.0%} de correspondance")
    print("")
    return 0


if __name__ == "__main__":
    sys.exit(main())
