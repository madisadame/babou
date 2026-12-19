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

# POURQUOI LA RELECTURE EST FORCÉE EN GLOUTON STRICT.
#
# Whisper décode en glouton, puis REPREND AU HASARD (temperature 0,2 puis 0,4
# jusqu'à 1,0) dès qu'il juge sa propre sortie trop répétitive — c'est son
# garde-fou anti-radotage, « compression_ratio_threshold » à 2,4. Or les textes
# de ce livre SONT répétitifs : la ṣalāt ibrāhīmiyya redit mot pour mot
# « عَبدِكَ وَرَسُولِكَ النَّبِيِّ الأُمِّيِّ وَعَلَى آلِهِ وَأَزوَاجِهِ وَذُرِّيَّتِهِ ». Le garde-fou se
# déclenche donc sur une lecture juste, et la mesure part en tirage aléatoire.
#
# Mesuré le 09/12/2026 sur un seul et même MP3 de ce passage, octet pour octet
# le même : 12 %, puis 15 %, puis 28 %, puis 89 % — selon le processus, et selon
# ce qui avait été relu AVANT lui dans le même processus. Dans un cas Whisper
# n'entendait que 11 mots sur 44, dans un autre les 44. Une note qui dépend du
# rang du fichier dans le lot ne prouve rien, ni dans un sens ni dans l'autre :
# elle peut condamner un audio juste comme absoudre un audio faux.
#
# En glouton strict, le même fichier rend le même texte à chaque fois : vérifié
# le 09/12/2026, 84 % quatre fois de suite, sur trois processus et trois ordres
# de lot différents. Le repli échantillonné est donc retiré, et le report du
# contexte d'un segment sur le suivant avec lui.
LECTURE = {"temperature": 0.0, "condition_on_previous_text": False}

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

# LE GLYPHE ﷺ DOIT ÊTRE DÉPLIÉ, PAS EFFACÉ.
#
# « ﷺ » (U+FDFA) est une ligature : un seul caractère qui vaut les quatre mots
# « صلى الله عليه وسلم ». Les deux nettoyages ci-dessous ne gardent que des
# lettres — l'arabe que [ء-ي], le français que [a-z0-9] — et faisaient donc
# disparaître ce caractère du texte attendu. Le texte attendu ne demandait alors
# RIEN à cet endroit, et un audio qui n'y disait rien d'intelligible passait le
# contrôle.
#
# Mesuré le 19/12/2026 sur ce livre. Côté arabe, Piper rend le glyphe brut
# « لتفتيفي » — une suite de syllabes sans sens — sur les huit segments sondés,
# et les huit notaient pourtant 73 à 97 %. Côté français, VoxCPM2 le rend
# « sous Allah », « Muhammad Iw », « Allélieu à Salam » : sur les 282 segments
# concernés, 9 % seulement laissaient entendre la formule entière, et 38 % rien
# du tout — tous au-dessus du seuil. La salutation sur le Prophète était donc
# absente de l'audio de 40 % du livre sans qu'aucun contrôle ne le voie.
#
# Déplier le glyphe des DEUX côtés rend le défaut visible sans rien relâcher :
# le texte attendu reste celui du livre, et la note est toujours calculée contre
# lui — une graphie d'appoint ne peut pas la gonfler.
SALUTATION_AR = " صلى الله عليه وسلم "
SALUTATION_FR = " salla llahu alayhi wa sallam "


def normaliser(texte: str, langue: str) -> list[str]:
    t = texte.strip()
    t = t.replace("\ufdfa", SALUTATION_AR if langue == "ar" else SALUTATION_FR)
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


# ---------------------------------------------------------------------------
# LA NOTE NE SUFFIT PAS : IL FAUT CHERCHER LES TROUS.
#
# Mesuré le 19/12/2026 sur les 1 293 audios de kanz-al-barahin. La note est une
# ressemblance d'ensemble : un segment de 316 mots auquel il en manque 61 d'un
# seul tenant obtient encore 86 %, donc « ok ». Trois segments étaient dans ce
# cas — ch62-s03 (61 mots perdus, 86 %), ch64-s03 (8 mots, 84 %) et, de peu,
# ch68-s09 — et la seule note les aurait laissés passer.
#
# D'où ce second contrôle, indépendant du seuil : la plus longue suite de mots
# attendus que l'on n'entend pas. VoxCPM2 ne tronque pas toujours la fin ; il
# lui arrive d'escamoter un passage au milieu et de reprendre correctement,
# auquel cas ni la durée ni la fin du texte ne trahissent rien.
#
# Deux précautions contre les fausses alertes :
#   — un « replace » dont la sortie fait au moins 60 % de l'entrée est une
#     mauvaise transcription, pas un trou : Whisper écorche les noms arabes
#     translittérés (« Maʿqil b. Yasâr » → « Mahil Beyassar ») sans rien perdre ;
#   — les mots de la formule de salutation ne comptent pas à eux seuls, Whisper
#     l'entendant mal en français comme en arabe.
TROU_MAX = 8  # mots consécutifs manquants au-delà desquels on alerte

# UN TROU SUR UN FICHIER LONG DOIT ÊTRE CONFIRMÉ MORCEAU PAR MORCEAU.
#
# Whisper abandonne parfois en cours de route, et il le cache. Mesuré le
# 19/12/2026 sur ch58-s03 : MP3 de 27,0 s, sortie d'un seul segment, texte
# interrompu au milieu d'une phrase — et pourtant un horodatage de fin à 30,0 s,
# soit AU-DELÀ de la durée du fichier, parce qu'il rend la frontière de sa
# fenêtre et non l'endroit où il s'est tu. Un garde-fou fondé sur cet horodatage
# a donc été écrit puis retiré le même jour : il laissait passer ch58-s03,
# ch55-s03 et ch62-s03, les trois cas qu'il visait, tout en inventant 36 fausses
# alertes sur des fichiers d'une seconde et demie lus jusqu'à 1,2 s — la
# respiration finale de loudnorm.
#
# Il n'y a pas de signal fiable dans la sortie de Whisper. La seule manière de
# trancher est de relire les morceaux séparément : trop courts pour qu'il
# abandonne. Les trois segments ci-dessus ont ainsi été innocentés — chaque
# morceau dit son texte, zéro trou, 97 %, 94 % et 94 % bout à bout, alors que la
# lecture d'un seul tenant annonçait des trous de 69, 42 et 58 mots.
#
#   ⇒ TOUT TROU SIGNALÉ SUR UN FICHIER DE PLUS DE ~25 s DOIT ÊTRE VÉRIFIÉ AVEC
#     « outils/verifier-morceaux.py » AVANT D'ÊTRE TENU POUR UN DÉFAUT.


def plus_grand_trou(attendu: list[str], entendu: list[str]) -> tuple[int, str]:
    """Plus longue suite de mots attendus absents de ce qui est entendu."""
    if len(attendu) < 12:
        return 0, ""          # trop court pour que la mesure ait un sens
    pire, passage = 0, ""
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, attendu, entendu).get_opcodes():
        if tag not in ("delete", "replace"):
            continue
        if tag == "replace" and (j2 - j1) >= 0.6 * (i2 - i1):
            continue
        manquants = [m for m in attendu[i1:i2] if m not in MOTS_SALUTATION]
        if len(manquants) > pire:
            pire, passage = len(manquants), " ".join(attendu[i1:i2])
    return pire, passage


MOTS_SALUTATION = set(SALUTATION_FR.split()) | set(SALUTATION_AR.split())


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
            language="ar" if langue == "ar" else "fr", verbose=False, **LECTURE,
        )
        entendu = sortie.get("text", "")
        duree_fichier = fichier.stat().st_size / 6000  # MP3 48 kb/s : 6000 o/s
        att_n, ent_n = normaliser(attendu, langue), normaliser(entendu, langue)
        score = ressemblance(att_n, ent_n)
        trou, passage = plus_grand_trou(att_n, ent_n)
        etat = "ok" if score >= SEUIL and trou < TROU_MAX else "ALERTE"
        resultats.append({"segment": sid, "langue": langue, "score": round(score, 3),
                          "trou": trou, "duree": round(duree_fichier, 1),
                          "a_confirmer_par_morceaux": trou >= TROU_MAX and duree_fichier > 25,
                          "etat": etat, "entendu": entendu.strip()})
        marque = "  " if etat == "ok" else "⚠ "
        print(f"{marque}{sid} [{langue}] {score:.0%}"
              + (f" · trou de {trou} mots" if trou >= TROU_MAX else ""))
        if etat != "ok":
            motif = []
            if score < SEUIL:
                motif.append(f"{score:.0%} de correspondance")
            if trou >= TROU_MAX:
                motif.append(f"{trou} mots consécutifs manquants"
                             + (" — À CONFIRMER avec verifier-morceaux.py, fichier long"
                                if duree_fichier > 25 else ""))
            alertes.append(f"{sid} [{langue}] : " + ", ".join(motif))
            print(f"     attendu : {attendu.strip()[:90]}")
            print(f"     entendu : {entendu.strip()[:90]}")
            if trou >= TROU_MAX:
                print(f"     manque  : {passage[:90]}")

    rapport = dossier / "rapports" / "controle-audio.json"
    rapport.parent.mkdir(parents=True, exist_ok=True)
    rapport.write_text(json.dumps(
        {"livre": slug, "seuil": SEUIL, "trou_max": TROU_MAX, "modele": MODELE,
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
