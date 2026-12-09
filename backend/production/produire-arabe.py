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
import shutil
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

# DÉBIT — CHOIX DU PROPRIÉTAIRE, 09/12/2026.
#
# « length_scale » est la durée de chaque phonème. La fiche de la voix la donne
# à 1,00 ; le propriétaire a trouvé cette lecture trop rapide. Cinq variantes
# lui ont été soumises à l'écoute (1,00 · 1,25 · 1,45, avec et sans pauses,
# rapport dans « reecoute/20261209-debit-arabe/ ») et il a retenu 1,45 avec les
# pauses. 45 % plus lent qu'avant : la ṣalāt ibrāhīmiyya passe de 18,8 à 23,2
# secondes.
#
# RÉSERVE, à garder en tête et non levée : à 1,45 le moteur a perdu l'article
# « ال » de « الرَّأسِ » sur un segment de trois mots, deux prises de suite, là
# où il le disait à 1,00. Sur un texte si court la mesure est fragile, mais le
# défaut s'est répété. La sélection des prises est là pour l'attraper — un
# segment qui reste sous 0,80 part en réécoute humaine et bloque la publication.
#
# Ne pas changer ce réglage sans l'accord du propriétaire : c'est le débit de
# toute la voix arabe de Babou, et en changer rend tous les audios du catalogue
# incohérents entre eux.
DEBIT = float(os.environ.get("BABOU_DEBIT_AR", "1.45"))


def mp3(ffmpeg: str, entree: pathlib.Path, sortie: pathlib.Path) -> None:
    subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(entree),
                    "-ac", "1", "-ar", "24000",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-b:a", "48k", str(sortie)],
                   check=True)


CHAMPS_AUDIO = ["audio_arabe", "moteur_audio_arabe", "score_audio_arabe", "statut_audio_arabe",
                "debit_audio_arabe"]
# « audio_fr » n'est volontairement PAS de la liste : ce script relit le
# manifeste au moment d'écrire, mais il reporte les champs tels qu'il les a en
# mémoire — et il efface ceux qui n'y sont pas. Un lot français qui se termine
# pendant un lot arabe verrait donc ses fichiers débranchés de leurs segments.
# Chaque langue reste maîtresse de ses propres champs.


def ecrire_fusionne(fichier: pathlib.Path, manifeste: dict) -> None:
    """Réécrit le manifeste SANS écraser ce qui a changé pendant la production.

    Ce script charge le manifeste au démarrage, travaille plusieurs minutes,
    puis écrit. Entre les deux, le même fichier a pu être complété — une
    transcription, une traduction. Réécrire la copie gardée en mémoire efface
    ce travail sans prévenir. Mesuré le 07/12/2026 : quarante-sept segments
    transcrits perdus de cette façon.

    On relit donc le fichier au moment d'écrire, et on n'y reporte QUE les
    champs audio, segment par segment, retrouvés par identifiant.
    """
    courant = json.loads(fichier.read_text(encoding="utf-8"))
    par_id = {x["id"]: x for ch in courant.get("chapitres", []) for x in ch.get("segments", [])}
    absents = []
    for ch in manifeste.get("chapitres", []):
        for x in ch.get("segments", []):
            cible = par_id.get(x["id"])
            if cible is None:
                if any(c in x for c in CHAMPS_AUDIO):
                    absents.append(x["id"])
                continue
            for champ in CHAMPS_AUDIO:
                if champ in x:
                    cible[champ] = x[champ]
                else:
                    cible.pop(champ, None)
    fichier.write_text(json.dumps(courant, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if absents:
        print(f"  ⚠ {len(absents)} segment(s) sonorisés mais absents du manifeste actuel : "
              f"{', '.join(absents[:3])}{'…' if len(absents) > 3 else ''}")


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
        # On ne saute un segment que si son audio est là ET qu'une note a été
        # consignée pour lui. Un fichier seul ne prouve rien : s'il reste d'un
        # passage interrompu avant son écriture finale, il n'a jamais été
        # relu, et la condition « le fichier existe » le dispensait de l'être
        # à tout jamais. Constaté le 08/12/2026 : trente-six audios laissés le
        # 07/12 à 17h50 ont ainsi traversé tous les passages suivants sans
        # qu'aucun ne les examine, et sans moteur ni note au manifeste.
        # Un audio produit à un autre débit n'est pas « déjà présent » : il est
        # périmé. Sans ce test, le changement de débit du 09/12/2026 n'aurait
        # touché que les segments sans audio, et le livre aurait mélangé deux
        # vitesses de lecture d'un chapitre à l'autre.
        if (not force and cible.exists() and cible.stat().st_size > 2048
                and s.get("score_audio_arabe") is not None
                and s.get("debit_audio_arabe") == DEBIT):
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
        ecrire_fusionne(fichier, manifeste)
        print("  rien à produire\n")
        return 0

    ctrl.preparer_ffmpeg()
    import imageio_ffmpeg
    import mlx_whisper
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

    tmp = pathlib.Path(tempfile.mkdtemp(dir=ATELIER / "tmp"))
    produits, alertes, total_prises = 0, [], 0

    for s in a_faire:
        # « arabe » est le texte du livre : il est affiché, il est comparé, il
        # n'est jamais retouché. « arabe_prononciation », quand il est présent,
        # ne sert QU'À nourrir le moteur — une graphie d'appoint pour un passage
        # que la phonémisation écorche. Constaté le 08/12/2026 sur
        # « وَسُنَنُ الوُضُوءِ السِّوَاكُ » : le moteur rendait « الوضوء » par
        # « نولو » sur douze prises ; une virgule avant « السِّوَاكُ » suffit à
        # rétablir le mot. Le score reste calculé contre le texte du livre, donc
        # une graphie d'appoint ne peut pas gonfler artificiellement un score.
        texte = s["arabe"].strip()
        dit = (s.get("arabe_prononciation") or texte).strip()
        (tmp / "t.txt").write_text(dit, encoding="utf-8")
        attendu = ctrl.normaliser(texte, "ar")
        # Le score de départ est négatif, pas 0.0 : une prise qui obtient
        # exactement 0 % doit quand même être retenue comme repli, sinon
        # « meilleur » reste None et la conversion en MP3 part en vrille sur un
        # chemin inexistant. Mesuré le 07/12/2026 sur un segment court dont
        # Whisper n'a rien rendu. Une prise à 0 % est de toute façon marquée
        # « a_reecouter » plus bas : elle ne peut pas être publiée.
        #
        # ON NOTE LE MP3, PAS LE WAV.
        #
        # POURQUOI. La chaîne livre un MP3 (mono, 24 kHz, 48 kb/s) et notait le
        # WAV dont il sort. Les deux ne disent pas toujours la même chose :
        # mesuré le 08/12/2026 sur « وَتَثلِيثُ الغَسلِ », une prise notée 100 %
        # en WAV se lit « وتفليث » après conversion — le ث devient ف — tandis
        # qu'une autre prise y survit intacte. Noter le WAV, c'est donc valider
        # un fichier et en publier un autre. Le réglage d'encodage n'est pas en
        # cause : réencodée de 48 à 128 kb/s, une prise saine reste saine.
        # C'est la prise elle-même qui est fragile, et seule la lecture du
        # fichier livré peut le dire. Le surcoût est d'une conversion par prise,
        # négligeable devant la synthèse et la relecture.
        meilleur = (-1.0, None, "")
        for k in range(1, prises + 1):
            wav = tmp / f"{s['id']}-{k}.wav"
            subprocess.run([str(PIPER / "env/bin/python"), "-m", "piper",
                            "-m", str(MODELE_AR), "-i", str(tmp / "t.txt"), "-f", str(wav),
                            "--noise-scale", "0.5", "--noise-w-scale", "0.333",
                            "--length-scale", str(DEBIT)],
                           check=True, capture_output=True)
            total_prises += 1
            candidat = tmp / f"{s['id']}-{k}.mp3"
            mp3(ffmpeg, wav, candidat)
            # ctrl.LECTURE : glouton strict. Sans lui, la note du même fichier
            # change d'un passage à l'autre — voir le commentaire de « LECTURE »
            # dans controler-audio.py.
            entendu = mlx_whisper.transcribe(str(candidat), path_or_hf_repo=ctrl.MODELE,
                                             language="ar", verbose=False,
                                             **ctrl.LECTURE)["text"].strip()
            score = ctrl.ressemblance(attendu, ctrl.normaliser(entendu, "ar"))
            if score > meilleur[0]:
                meilleur = (score, candidat, entendu)
            if score >= SEUIL_ACCEPTE:
                break

        score, candidat, entendu = meilleur
        score = max(score, 0.0)
        cible = audio / f"{s['id']}-ar.mp3"
        shutil.copyfile(candidat, cible)
        s["audio_arabe"] = cible.name
        s["moteur_audio_arabe"] = "clartts"
        # Le débit est consigné sur le segment : c'est lui qui dira plus tard
        # quels audios ont été produits avant le choix du 09/12/2026 et lesquels
        # après, sans avoir à les réécouter un par un.
        s["debit_audio_arabe"] = DEBIT
        s["score_audio_arabe"] = round(score, 3)
        produits += 1
        if score < SEUIL_ALERTE:
            s["statut_audio_arabe"] = "a_reecouter"
            alertes.append((s["id"], score, entendu))
            print(f"  ⚠ {s['id']} : {score:.0%} après {prises} prises — à réécouter")
        else:
            s.pop("statut_audio_arabe", None)
            print(f"    {s['id']} : {score:.0%} ({k} prise{'s' if k > 1 else ''})")

    ecrire_fusionne(fichier, manifeste)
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
