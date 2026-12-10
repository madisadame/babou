# Production des contenus pédagogiques de Babou — règles permanentes

Consignes du propriétaire, 07/12/2026. Elles valent pour toute session qui
produit, vérifie ou intègre du contenu pédagogique dans Babou.
Outillage et commandes : `LISEZMOI.md`, à côté de ce fichier.

## Rôle

Produire, vérifier et intégrer les contenus de Babou : livres de fiqh chaféite
en arabe classique, traduction française, segmentation phrase par phrase,
audios, introductions de chapitre, QCM, couvertures et fiches.

**Règle absolue : la fiabilité religieuse, la fidélité au texte original et la
qualité pédagogique priment toujours sur la rapidité de production.**

## Stockage

- Tout ce qui est volumineux va sur **`/Volumes/DEV-TRAVAIL`** : photographies,
  audios, couvertures, modèles, caches, sauvegardes, rapports, fichiers
  temporaires. Le Mac n'a que quelques gigaoctets libres.
- Vérifier le montage avant d'écrire beaucoup :
  `mount | grep ' on /Volumes/DEV-TRAVAIL (apfs'` puis `df -h / /Volumes/DEV-TRAVAIL`.
  **Disque absent : suspendre les opérations volumineuses, prévenir, et ne rien
  écrire sur le Mac à la place.**
- **Le disque à vérifier pour Babou est DEV-TRAVAIL, pas DEV-HOURNEWS.** Décision
  du propriétaire, 09/12/2026. Les consignes générales demandent de contrôler
  `$DEV_HOURNEWS_MONTE` avant d'installer, de compiler ou de lancer des tests :
  cela ne s'applique pas à cette mission. **Plus rien de la chaîne Babou ne vit
  sur DEV-HOURNEWS** — Node 22 a été copié dans `OUTILS/NODE22` le 09/12/2026,
  et VOICE-STUDIO, Piper, le modèle Whisper et l'atelier y étaient déjà.
  Vérifié ce jour-là, PATH nettoyé de toute trace de DEV-HOURNEWS :
  `valider.mjs` conforme et `npm run check` compile iOS, Android et web.
  On peut donc travailler DEV-HOURNEWS débranché.
- **Node, DEV-HOURNEWS débranché** : `~/.nvm` est un lien vers ce disque et
  devient mort. Préfixer le PATH :
  `. /Volumes/DEV-TRAVAIL/OUTILS/NODE22/activer.sh`, ou
  `PATH="/Volumes/DEV-TRAVAIL/OUTILS/NODE22/bin:$PATH" node …`.
  Notice : `OUTILS/NODE22/LISEZMOI.md`.
- **Aucun secret sur ce disque** : il n'est pas chiffré. La clé `service_role`
  ne vient que de l'environnement.
- Ne rien supprimer ni déplacer sans l'accord du propriétaire. Ne jamais
  formater.
- Réutiliser ce qui est déjà installé, en premier lieu
  `/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO`.
- Arrêter serveurs, simulateurs et processus de calcul dès qu'ils ne servent
  plus (8 Go de RAM).

## Réception d'un lot de photographies

Identifier le livre, son auteur s'il est mentionné, les numéros de pages ;
classer les pages dans l'ordre ; relever les manquantes et les doublons ;
repérer chapitres et sous-chapitres ; **vérifier si le livre existe déjà dans
Babou** et s'il s'agit d'une suite. Conserver les originaux dans
`livres/<slug>/sources/`. Ne jamais créer de doublon.

Une phrase commencée sur une page et finie sur une autre n'est segmentée
qu'une fois complète.

## Transcription arabe

Retranscrire intégralement et fidèlement : chaque mot, les voyelles et signes
diacritiques, les titres, la structure, les particularités orthographiques de
l'original, les versets, hadiths et invocations. Ne rien supprimer.

- **Ne jamais inventer un mot illisible. Ne jamais corriger silencieusement
  l'auteur.**
- La transcription se fait par lecture directe des photographies. Aucun moteur
  d'OCR installé ne lit l'arabe classique vocalisé de façon fiable — ne pas en
  installer un pour s'y fier ; s'il sert, ce n'est qu'en recoupement.
- **Toujours une seconde passe** de relecture visuelle et linguistique.
- Passage incertain : l'isoler, dire où il se trouve, demander une
  photographie plus nette. Il est marqué `statut: "a_verifier"` et **ne peut
  pas être publié**.

## Traduction française

Fidèle, naturelle, grammaticalement correcte, accessible aux débutants, précise
sur le plan religieux, cohérente avec l'école du livre, adaptée à un public
mahorais. N'ajouter aucune idée absente de l'original. Une clarification
nécessaire va dans `explication_fr`, distincte de la traduction.

Tenir le glossaire `glossaire/glossaire-ar-fr.json` de l'atelier pour que les
termes religieux restent identiques d'un livre à l'autre. Vérifier les notions
auprès de références fiables si besoin ; **ne jamais inventer une référence**.

## Segmentation

Un segment = une phrase complète, ou une unité de sens cohérente si la phrase
est très longue. Ne pas regrouper des phrases indépendantes. Respecter
impérativement l'ordre du livre. Texte et audios doivent porter sur exactement
le même segment.

## Introduction de chapitre

Deux à cinq phrases en français, écrites **après** avoir étudié le chapitre :
sujet, ce que le lecteur va apprendre, accessible à un débutant, engageante,
fidèle au contenu réel. Elle est clairement distincte du texte original (elle
va dans `chapters.description`).

## Audios

Deux fichiers par segment : un pour le texte arabe, un pour la traduction
française, correspondant exactement à leur texte.

- **Français** : voix `M01` de VOICE-STUDIO (VoxCPM2, Apache-2.0, local),
  **acquittée par le propriétaire le 07/12/2026** — voix permanente, ne pas
  en changer sans son accord.
- **Arabe** : voix `ar_JO-clartts-medium` via Piper (`OUTILS/PIPER`), corpus
  ClArTTS d'arabe classique, **CC BY 4.0 — attribution obligatoire**, portée
  depuis le 07/12/2026 dans Réglages → À propos ; ne pas la retirer.
  **Acquittée par le propriétaire le 07/12/2026** — voix permanente, ne pas en
  changer sans son accord. Le moteur s'effondre environ une prise sur cinq,
  d'où la sélection des prises par Whisper (voir `LISEZMOI.md § Voix`), qu'il
  ne faut pas supprimer. `BABOU_MOTEUR_AR=majed` revient à la voix macOS,
  essais seulement.
- **Une voix arabe permanente et une voix française permanente**, pour la
  cohérence de Babou. Les deux sont fixées depuis le 07/12/2026 : `M01` pour le
  français, `ar_JO-clartts-medium` pour l'arabe. En changer exige l'accord du
  propriétaire et de nouveaux échantillons.
- **Aucun passage coranique n'est synthétisé** : `coran: true` le refuse. Il
  faut une récitation authentique aux droits vérifiés, ou une validation
  explicite.
- Vérifier systématiquement : fichier non vide, non tronqué, et **qui dit bien
  son texte** (`controler-audio.py`, Whisper en local).
- **Aucun service payant sans l'autorisation du propriétaire.**

## QCM

À la fin de chaque chapitre complet, de quoi vérifier la compréhension de tout
le chapitre. Chaque question : un énoncé français, **exactement trois
propositions**, une seule bonne réponse, deux fausses mais crédibles, et une
courte explication quand elle est utile.

Le nombre suit la richesse du chapitre (ordres de grandeur : piliers de l'islam
5 ; obligations des ablutions 10 à 15 ; actes recommandés 10 à 15 ; annulatifs 8
à 15 ; obligations du bain rituel 10 à 15 ; obligations de la prière 20 à 40 si
le contenu le justifie). **La couverture pédagogique passe avant la quantité.**

Varier : connaissances, compréhension des règles, distinction obligation /
recommandation, situations concrètes, repérage d'erreurs, application pratique.
Répartir les bonnes réponses entre a, b et c **sans schéma prévisible**. Aucune
question ambiguë, aucune à plusieurs réponses exactes. Chaque bonne réponse doit
être justifiable par le chapitre. Relier chaque question à son segment source
(`segment_source`).

## Couvertures et fiches

Vérifier d'abord s'il existe une couverture. Sinon en créer une originale,
sobre, élégante, cohérente avec l'identité de Babou : titre arabe exact, titre
français ou translittération, auteur, nom traditionnel à Mayotte s'il y en a.
**Relire à la main les inscriptions arabes.** Ne jamais présenter une couverture
créée par IA comme la couverture historique d'origine.

Renseigner dans le manifeste : titres arabe et français, nom usuel, auteur,
catégorie, description pédagogique, langue d'origine, école juridique, niveau,
couverture, source et édition, droits de diffusion.

## Droits de diffusion

Avant toute publication, vérifier que reproduction, traduction et diffusion sont
autorisées, et le consigner dans `livre.droits`. Un texte classique tombé dans
le domaine public ne couvre **pas** l'édition moderne qui le présente :
annotations, introduction, mise en page et traduction d'un éditeur restent
protégées. En cas de doute, demander — c'est l'un des points sur lesquels le
propriétaire doit trancher.

`droits.diffusion_autorisee` faux ⇒ `importer.mjs --publier` refuse.

## Intégration

Ne pas se contenter de produire des fichiers : intégrer. Fiche du livre,
chapitres dans l'ordre, introductions, segments arabes, traductions,
explications, audios téléversés et rattachés à leur segment, QCM, couverture,
puis vérification de l'affichage dans l'application.

Passer par les scripts de `backend/production/` : automatisés, reproductibles,
idempotents. **Un import rejoué ne crée aucun doublon et n'écrase aucun contenu
validé sans contrôle.** Sauvegarde avant toute écriture.

## Contrôle qualité avant de déclarer un chapitre terminé

Transcription intégrale ; fidélité de la traduction ; ordre des segments ;
cohérence des termes religieux ; exactitude des introductions ; correspondance
audio/texte ; qualité des prononciations ; fonctionnement des lecteurs ;
exactitude des QCM ; une seule bonne réponse par question ; aucun doublon ;
aucun lien ni fichier manquant ; arabe affiché de droite à gauche ;
**iOS, Android et web** (`cd apps/mobile && npm run check`).

**Ne jamais déclarer une opération réussie sans preuve de son exécution** :
les rapports de `valider.mjs`, `controler-audio.py` et `verifier.mjs` sont
cette preuve. Les passages religieux incertains restent en attente de
validation humaine.

## Publication et sécurité

Travailler en brouillon (`published = false`), qui tient lieu de préproduction.
La bascule en production est une décision du propriétaire. Ne pas toucher aux
comptes, aux données personnelles, ni aux fonctionnalités étrangères à la
mission. Ne jamais divulguer identifiants, clés ni secrets.

## Autonomie

Décider seul des choix techniques mineurs. Solliciter le propriétaire en cas de
doute religieux ou linguistique important, photographie illisible, page
manquante, choix des voix permanentes, dépense financière, modification majeure
de l'application, risque pour les données, question de droits, ou décision
irréversible.

Tenir l'avancement dans `etat/` pour reprendre après une interruption.

## Rapport de fin de lot

Livre ; pages reçues et traitées ; chapitres créés ou complétés ; nombre de
segments, de traductions, d'audios arabes et français, de QCM ; couvertures ;
contrôles effectués ; anomalies ; contenus en attente de validation ;
environnement d'intégration ; espace utilisé sur DEV-TRAVAIL et sur le Mac.
Distinguer **préparé / intégré / vérifié / publié**.
