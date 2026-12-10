# Chaîne de production des contenus pédagogiques

De photographies d'un livre arabe jusqu'au chapitre jouable dans Babou :
transcription, traduction, segmentation, audios, QCM, import et contrôles.

Les **règles permanentes** de cette mission sont dans `CLAUDE.md`, à côté de ce
fichier. Ce fichier-ci décrit l'outillage et les commandes.

## Où vivent les choses

| Quoi | Où | Pourquoi |
|---|---|---|
| Scripts de la chaîne | `backend/production/` (ce dossier, dans Git) | Du code doit être versionné et rester en phase avec `backend/schema.sql`. Hors de Git, une erreur d'import serait irrattrapable. |
| Atelier : photos, manifestes, audios, couvertures, rapports, sauvegardes | `/Volumes/DEV-TRAVAIL/Developpement/Babou-Production/` | Volumineux. Le disque interne du Mac n'a que quelques gigaoctets libres. |
| Moteurs vocaux, modèles d'IA, Python | `/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO/` | Déjà installé (11 Go). Réutilisé, pas redéployé. |
| Clé `service_role` | **variable d'environnement uniquement** | DEV-TRAVAIL n'est pas chiffré : aucun secret n'y est écrit. |

Carte de l'atelier :

```
Babou-Production/
├── livres/<slug>/
│   ├── sources/            photographies d'origine, jamais modifiées
│   ├── manifeste.json      la vérité du livre : texte, traduction, QCM, audios
│   ├── audio/              <segment>-ar.mp3 et <segment>-fr.mp3
│   ├── couverture.png
│   └── rapports/           validations, vérifications, contrôle audio
├── etat/empreintes/<slug>.json   ce que le dernier import a écrit (anti-écrasement)
├── rapports/sauvegardes/         état de la base avant chaque écriture
├── glossaire/                    termes religieux arabe → français
├── echantillons/                 essais de voix
└── tmp/
```

## Le manifeste

Un livre = un `manifeste.json`. Il porte **plus** de champs que la base : page
source, statut de validation, école, niveau, droits, segment source d'une
question. Ces champs servent à la production et au contrôle ; ils restent dans
l'atelier. **Le schéma de Babou n'a pas été modifié** pour les accueillir.

Correspondance avec la base :

| Manifeste | Base |
|---|---|
| `livre.titre`, `.description`, `.categorie`, `.position` | `books.title`, `.description`, `.category`, `.position` |
| `livre.couverture` (fichier) | `books.cover_url` (URL publique après téléversement) |
| `chapitre.titre` | `chapters.title` |
| `chapitre.introduction_fr` | `chapters.description` |
| `segment.arabe`, `.traduction_fr`, `.explication_fr` | `chapter_segments.arabic`, `.translation_fr`, `.explanation_fr` |
| `segment.audio_arabe`, `.audio_fr` | `chapter_segments.audio_url`, `.translation_audio_fr` |
| `question.enonce_fr`, `.bonne_reponse`, `.explication_fr` | `questions.prompt_fr`, `.correct_choice_key`, `.explanation_fr` |
| `question.choix[]` | `question_choices` (id = `<question>-<cle>`) |
| `segment.page`, `.statut`, `.coran`, `question.segment_source`, `livre.droits`, `.auteur`, `.ecole`, `.niveau`, `.source` | — restent dans l'atelier |

`segment.statut` vaut `valide` ou `a_verifier`. Un seul `a_verifier` **interdit
la publication** (`--publier` est refusé) ; l'import en brouillon reste permis.
`segment.coran: true` interdit la synthèse vocale de ce segment.

## Les commandes, dans l'ordre

```bash
node backend/production/valider.mjs <slug>                 # contrôle qualité, hors ligne
node backend/production/valider.mjs <slug> --audio         # + fichiers audio
node backend/production/produire-audio.mjs <slug>          # audios arabe + français
/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO/env/bin/python \
  backend/production/controler-audio.py <slug>             # l'audio dit-il son texte ?
node backend/production/importer.mjs <slug>                # SIMULATION, rien n'est écrit
node backend/production/importer.mjs <slug> --appliquer --audio
node backend/production/verifier.mjs <slug> --anon          # relit la base, teste les médias
```

La clé d'écriture, sans la laisser dans l'historique du shell :

```bash
read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY
```

## Ce qui protège les contenus déjà en place

- **Simulation par défaut.** `importer.mjs` n'écrit rien sans `--appliquer`.
- **Brouillon par défaut.** `published = false` : le contenu n'est visible que
  des administrateurs. C'est la préproduction de Babou — il n'y a pas de second
  projet Supabase. `--publier` est la seule bascule, et il refuse un livre dont
  un segment attend une validation ou dont les droits ne sont pas tranchés.
- **Sauvegarde avant écriture.** L'état des lignes du livre est écrit dans
  `rapports/sauvegardes/<slug>-<horodatage>.json`.
- **Anti-écrasement.** Chaque import mémorise l'empreinte de ce qu'il a écrit,
  **et les colonnes sur lesquelles elle porte**. Si une ligne a changé en base
  depuis (retouche dans l'espace d'administration), l'import s'arrête et nomme
  la ligne. `--ecraser` passe outre, en connaissance de cause.
  Les colonnes sont consignées depuis le 10/12/2026 (journal `version: 2`) :
  sans elles, un champ facultatif qui apparaît au manifeste — une couverture,
  par exemple — élargit le jeu de colonnes, change l'empreinte, et fait passer
  pour retouchée une ligne que personne n'a touchée. Un journal antérieur n'a
  pas ces colonnes : le contrôle s'y rabat sur le jeu courant, comme avant, et
  le dit dans son message. Chaque livre repasse en `version: 2` à son import
  suivant.
- **Aucune suppression implicite.** Les lignes en base absentes du manifeste
  sont signalées, jamais supprimées sans `--purger`.
- **Idempotence.** Les identifiants et les chemins de stockage sont
  déterministes (`audio/<slug>/<segment>-ar.mp3`), contrairement aux noms
  aléatoires de l'espace d'administration. Rejouer un import ne crée donc aucun
  doublon.

## Voix

**Français — réglé et acquitté par le propriétaire le 07/12/2026.** C'est la
voix française permanente de Babou. VOICE-STUDIO, voix `M01` (variante V-M2
« narrateur documentaire »), moteur VoxCPM2 en MLX. Apache-2.0, usage commercial autorisé,
voix originale créée à partir d'une description écrite — ni une personne réelle,
ni une voix commerciale. Local, hors ligne, gratuit.
Coût machine : 60 à 90 s de chargement du modèle, puis 5 à 15 s de calcul par
seconde de voix sur ce Mac M1 de 8 Go. Un chapitre de cinquante segments se
produit en une à deux heures : lancer les lots longs en arrière-plan.

⚠️ **Le Mac respire mal pendant ces calculs.** Charger un modèle de 3 Go sur
8 Go de RAM fait gonfler le fichier d'échange, qui vit sur le disque interne :
mesuré le 07/12/2026, l'espace libre de `/` est passé de 7,6 à 1,8 Go pendant la
génération, puis est revenu. Rien n'est écrit durablement sur le Mac (les
modèles restent sur DEV-TRAVAIL, `HF_HOME` les y envoie), mais : fermer les
applications gourmandes, ne pas lancer un gros lot en même temps qu'un build
Xcode ou un export Expo, et surveiller `df -h /`.

**Arabe — réglé et acquitté par le propriétaire le 07/12/2026.** C'est la
voix arabe permanente de Babou. Piper + voix
`ar_JO-clartts-medium`, dans `/Volumes/DEV-TRAVAIL/OUTILS/PIPER` (installé le
07/12/2026). Corpus **ClArTTS** d'arabe **classique** lu par un homme, qui garde
les désinences casuelles complètes — le registre même de Babou.
**CC BY 4.0 : diffusion commerciale autorisée, attribution OBLIGATOIRE.**
Le moteur est en GPL-3.0, qui porte sur le logiciel et non sur les sons produits ;
la chaîne l'appelle comme programme externe, hors du dépôt, et cela doit rester ainsi.

Pourquoi ni VOICE-STUDIO ni macOS : Qwen3-TTS ne déclare que dix langues, l'arabe
n'en fait pas partie, et VoxCPM2 vise le chinois et l'anglais. `say -v Majed` reste
accessible par `BABOU_MOTEUR_AR=majed`, **en repli d'essai seulement** : sa licence
de diffusion n'est pas établie et il prononce moins bien.

Vitesse : environ 1,2 s par segment. Un chapitre de cinquante segments se produit
en une minute, contre une à deux heures pour le français.

**Acquittement.** Le propriétaire a écouté les trois échantillons
(`echantillons/arabe/ClArTTS-1..3.mp3`) le 07/12/2026 et a retenu la voix. Mesures
du même jour : ClArTTS 92 % de moyenne contre 83 % pour Majed, et ClArTTS réussit
la phrase que Majed écorchait. Chiffres : `echantillons/comparaison-voix-arabes.json`.
Licences détaillées : `/Volumes/DEV-TRAVAIL/OUTILS/PIPER/LICENCES.md`.

⚠️ **Le moteur s'effondre environ une prise sur cinq.** Un doute avait d'abord
porté sur la prononciation de « الْأَصْغَرَ » ; c'était une erreur d'analyse. Cinq
prises de la même phrase donnent 25 %, 100 %, 100 %, 100 %, 100 % : le défaut est
aléatoire, pas constant. C'est la raison d'être de `produire-arabe.py`, qui
calcule jusqu'à quatre prises et retient la première au-dessus de 85 %. **Ne pas
supprimer cette sélection** : sans elle, une prise sur cinq part en base avec des
mots faux. Un segment resté sous 80 % est marqué `a_reecouter` et
`importer.mjs --publier` refuse le livre entier.

**Attribution CC BY 4.0 : faite** le 07/12/2026, dans Réglages → À propos
(`apps/mobile/src/app/settings.tsx`, clés `settings.credits*` de
`src/i18n/fr.ts`), avec les liens vers <https://www.clartts.com/> et vers la
licence :

> Voix arabe de synthèse produite avec Piper (GPL-3.0) à partir du corpus
> ClArTTS, sous licence CC BY 4.0. Ce n'est pas une récitation humaine.

Ne pas retirer cette mention tant qu'un audio arabe de synthèse est diffusé :
c'est la contrepartie de la licence.

**Le Coran ne se synthétise pas.** Un segment marqué `coran: true` est refusé
par `produire-audio.mjs`. Il faut une récitation authentique dont les droits
sont vérifiés, ou une validation explicite.

## Faire entrer dans l'atelier un livre déjà en base

Les premiers livres de Babou ont été saisis dans l'espace d'administration, pas
par cette chaîne. Pour leur ajouter quelque chose — des audios, une traduction,
un chapitre — il faut d'abord en tirer un manifeste :

```bash
node backend/production/exporter.mjs <slug> [--ecraser]
```

Ce script ne lit que la base, il n'y écrit jamais. **Son contrat : le manifeste
produit, réimporté tel quel, ne change RIEN.** Le vérifier d'une simulation
(`importer.mjs <slug>` sans `--appliquer`) qui doit annoncer *0 ligne*.

⚠️ **Un livre déjà publié n'a pas d'étape de brouillon.** `chapter_segments`
n'a pas de colonne `published` : ce qu'on y écrit est sous les yeux des lecteurs
à la seconde où il arrive, sans qu'aucun drapeau n'ait été demandé. L'absence de
`--publier` ne protège que l'acte de publier, pas l'acte d'écrire dans ce qui
l'est déjà. **Pour ces livres, l'import EST la mise en production : c'est une
décision du propriétaire.** Les 49 audios des trois premiers livres ont été
importés le 10/12/2026 sur cette base, avec son accord explicite.

Ces livres ne respectent pas forcément les règles de la chaîne : `valider.mjs`
les juge à l'aune d'un matn arabe traduit, et refusera un livre de commentaire
français pour « texte arabe vide ». `importer.mjs` ne l'appelle pas ; lire le
rapport et décider, plutôt que de s'y fier mécaniquement.

## Contrôles

`valider.mjs` (hors ligne) vérifie : identifiants uniques et bien formés,
positions ordonnées et sans trou, présence et vocalisation du texte arabe,
présence des traductions, statuts de validation, introductions de 2 à 5 phrases,
QCM à exactement trois propositions avec une seule bonne réponse existante, pas
d'énoncé ni de proposition en double, répartition des bonnes réponses ni
concentrée ni cyclique, et — avec `--audio` — fichiers présents, non vides, non
tronqués.

`controler-audio.py` réécoute chaque fichier avec Whisper large-v3-turbo (MIT,
local) et compare mot à mot à son texte, diacritiques retirés pour l'arabe.
Alerte sous 80 % de correspondance. C'est ce qui attrape un audio qui dit autre
chose que son segment.

`verifier.mjs` relit la base après import, compare champ par champ au
manifeste, et **demande réellement chaque média au serveur** (requête HEAD).
Avec `--anon`, il dit en plus ce qu'un lecteur sans compte voit du livre.

## Limites connues

- **L'affichage de l'arabe de droite à gauche et le fonctionnement des lecteurs
  audio** ne se vérifient pas en base : ils se contrôlent dans l'application
  (`cd apps/mobile && npm run check`, puis à l'œil sur les trois plateformes).
- **Pas de projet Supabase de préproduction.** Le brouillon (`published=false`)
  en tient lieu. Un vrai second projet serait plus sûr ; c'est une décision du
  propriétaire.
- **Le bucket `media` est en lecture publique** (limite déjà connue du projet,
  voir `backend/README.md`) : un audio téléversé est atteignable par URL directe
  même pour un livre en brouillon.
- **Les timings karaoké** (`chapter_segments.words`) ne sont pas produits ici :
  ils se font dans l'espace d'administration (`src/app/admin/timings`).
- **Le shimaoré** est prévu par le schéma mais non produit par la chaîne : les
  colonnes `*_shimaore` sont laissées intactes, sauf si le manifeste les
  renseigne.
