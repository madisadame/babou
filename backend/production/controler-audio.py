#!/usr/bin/env python3
"""Contrôle que chaque audio dit bien le texte de son segment.

Un fichier audio non vide ne prouve rien : il peut dire autre chose, être
tronqué, ou sauter une phrase. Ce script réécoute chaque fichier avec Whisper
large-v3-turbo (MIT, local, déjà installé dans VOICE-STUDIO) et compare la
transcription au texte attendu, mot à mot.

    /Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO/env/bin/python \
        backend/production/controler-audio.py <slug> [--fr] [--ar]

Seuil d'alerte : moins de 80 % des mots attendus retrouvés.
"""
import difflib
import json
import os
import re
import sys
import unicodedata
from pathlib import Path

ATELIER = Path(os.environ.get("BABOU_ATELIER", "/Volumes/DEV-TRAVAIL/Developpement/Babou-Production"))
STUDIO = Path(os.environ.get("BABOU_VOICE_STUDIO", "/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO"))
MODELE = "mlx-community/whisper-large-v3-turbo"
SEUIL = 0.80

# Whisper et les modèles restent sur le disque externe : rien n'est écrit sur le Mac.
os.environ.setdefault("HF_HOME", str(STUDIO / "modeles" / "hf"))
os.environ.setdefault("HF_HUB_OFFLINE", "1")


def preparer_ffmpeg() -> None:
    """mlx_whisper appelle « ffmpeg » par le PATH, alors que VOICE-STUDIO ne
    fournit qu'un binaire au nom versionné (imageio-ffmpeg). On lui expose donc
    un lien « ffmpeg » dans l'atelier et on met ce dossier en tête du PATH.
    Rien n'est installé sur le Mac, et VOICE-STUDIO n'est pas modifié."""
    import imageio_ffmpeg

    binaire = Path(imageio_ffmpeg.get_ffmpeg_exe())
    dossier = ATELIER / "outils-bin"
    dossier.mkdir(parents=True, exist_ok=True)
    lien = dossier / "ffmpeg"
    if not lien.exists() or (lien.is_symlink() and lien.resolve() != binaire):
        lien.unlink(missing_ok=True)
        lien.symlink_to(binaire)
    os.environ["PATH"] = f"{dossier}{os.pathsep}{os.environ.get('PATH', '')}"

DIACRITIQUES_AR = re.compile(r"[ً-ْٰٓ-ٖـ]")


def normaliser(texte: str, langue: str) -> list[str]:
    t = texte.strip()
    if langue == "ar":
        t = DIACRITIQUES_AR.sub("", t)
        t = t.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه")
        t = re.sub(r"[^ء-ي\s]", " ", t)
    else:
        t = unicodedata.normalize("NFD", t.lower())
        t = "".join(c for c in t if unicodedata.category(c) != "Mn")
        t = re.sub(r"[^a-z0-9\s]", " ", t)
    return [m for m in t.split() if m]


def ressemblance(attendu: list[str], entendu: list[str]) -> float:
    if not attendu:
        return 0.0
    return difflib.SequenceMatcher(None, attendu, entendu).ratio()


def main() -> int:
    args = sys.argv[1:]
    if not args or args[0].startswith("--"):
        print("Usage : controler-audio.py <slug> [--fr] [--ar]", file=sys.stderr)
        return 2
    slug = args[0]
    fr = "--fr" in args or "--ar" not in args
    ar = "--ar" in args or "--fr" not in args

    dossier = ATELIER / "livres" / slug
    manifeste = json.loads((dossier / "manifeste.json").read_text(encoding="utf-8"))
    audio = dossier / "audio"

    taches = []
    for ch in manifeste.get("chapitres", []):
        for s in ch.get("segments", []):
            if fr and s.get("audio_fr"):
                taches.append((s["id"], "fr", s.get("traduction_fr", ""), audio / s["audio_fr"]))
            if ar and s.get("audio_arabe"):
                taches.append((s["id"], "ar", s.get("arabe", ""), audio / s["audio_arabe"]))

    if not taches:
        print("Aucun audio déclaré dans le manifeste.")
        return 0

    preparer_ffmpeg()
    import mlx_whisper

    print(f"\nContrôle texte/audio — {manifeste['livre'].get('titre', slug)}")
    print(f"  {len(taches)} fichier(s), Whisper large-v3-turbo en local\n")

    resultats, alertes = [], []
    for sid, langue, attendu, fichier in taches:
        if not fichier.exists():
            alertes.append(f"{sid} [{langue}] : fichier absent ({fichier.name})")
            continue
        sortie = mlx_whisper.transcribe(
            str(fichier), path_or_hf_repo=MODELE,
            language="ar" if langue == "ar" else "fr", verbose=False,
        )
        entendu = sortie.get("text", "")
        score = ressemblance(normaliser(attendu, langue), normaliser(entendu, langue))
        etat = "ok" if score >= SEUIL else "ALERTE"
        resultats.append({"segment": sid, "langue": langue, "score": round(score, 3),
                          "etat": etat, "entendu": entendu.strip()})
        marque = "  " if etat == "ok" else "⚠ "
        print(f"{marque}{sid} [{langue}] {score:.0%}")
        if etat != "ok":
            alertes.append(f"{sid} [{langue}] : {score:.0%} de correspondance")
            print(f"     attendu : {attendu.strip()[:90]}")
            print(f"     entendu : {entendu.strip()[:90]}")

    rapport = dossier / "rapports" / "controle-audio.json"
    rapport.parent.mkdir(parents=True, exist_ok=True)
    rapport.write_text(json.dumps(
        {"livre": slug, "seuil": SEUIL, "modele": MODELE,
         "resultats": resultats, "alertes": alertes,
         "verdict": "ALERTES" if alertes else "CONFORME"},
        ensure_ascii=False, indent=1), encoding="utf-8")

    print("")
    if alertes:
        print(f"⚠ {len(alertes)} alerte(s) sur {len(taches)} fichier(s).")
    else:
        print(f"✅ Les {len(taches)} audios disent bien leur texte (≥ {SEUIL:.0%}).")
    print(f"  rapport : {rapport}\n")
    return 1 if alertes else 0


if __name__ == "__main__":
    sys.exit(main())
