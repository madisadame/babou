# Reprendre le travail sur Babou — ce qu'une session nouvelle doit savoir

Écrit le 30 décembre 2026, à la clôture du chantier de production des contenus.
Ce document dit où en sont les choses et quels pièges ont coûté du temps. Il ne
remplace pas `CLAUDE.md`, `apps/mobile/AGENTS.md` ni
`backend/production/CLAUDE.md`, qui font autorité.

## L'état en trois phrases

Babou est fonctionnellement complète et en cours de publication sur l'App Store.
Dix-sept livres sont en base, sept publics, dix en brouillon. Le chantier a
produit huit ouvrages coraniques complets, qui attendent une relecture
religieuse humaine avant d'être publiés.

## L'état à la clôture, point par point

Relevé le 30 décembre 2026. Le détail et les mesures sont dans
`docs/rapport-final-30-12-2026.md`, rapatrié de l'atelier dans le dépôt pour
qu'il survive au débranchement du disque externe ; le rapport de la veille,
`docs/rapport-cloture-29-12-2026.md`, garde l'historique des segments anciens.

### 1. Les dix-sept ouvrages, dans l'ordre pédagogique

Ordre arrêté le 30 décembre 2026, positions 1 à 17, sans trou ni doublon.

| pos | identifiant | titre | ch. | seg. | QCM | audio ar | audio fr | publié | validation |
|---:|---|---|---:|---:|---:|---:|---:|---|---|
| 1 | `introduction-l4j20` | Avant-propos | 1 | 1 | 2 | 1 | 1 | oui | — |
| 2 | `la-transmission-de-l-islam-zsukj` | La transmission de l'islam | 7 | 52 | 35 | 18 | 27 | oui | — |
| 3 | `madhahib-nwkar` | Introduction au fiqh | 4 | 19 | 17 | 19 | 19 | oui | — |
| 4 | `babou-irchad-al-muslimin…owef8` | Irchâd al-Muslimîn « Babou » | 10 | 189 | 122 | 189 | 189 | oui | — |
| 5 | `safinat-an-naja` | Safînat an-Najâ | 29 | 112 | 228 | 111 | 112 | oui | — |
| 6 | `safinat-as-salat` | Safînat as-Salât | 12 | 92 | 88 | 92 | 92 | oui | — |
| 7 | `muqaddima-hadramiyya` | Al-Muqaddima al-Hadramiyya | 97 | 525 | 244 | 525 | 525 | **non** | — |
| 8 | `ghaya-wa-taqrib` | Matn Abî Shujâʿ | 144 | 336 | 556 | 336 | 336 | **non** | — |
| 9 | `kanz-al-barahin` | Kanz al-Barâhîn | 78 | 700 | 508 | 690 | 700 | oui | — |
| 10 | `creation-univers` | La création de l'univers | 17 | 107 | 97 | 107 | 107 | **non** | `non_validee` |
| 11 | `histoires-des-prophetes` | Les histoires des prophètes | 30 | 305 | 342 | 305 | 305 | **non** | `non_validee` |
| 12 | `histoires-du-coran` | Les histoires du Coran | 32 | 164 | 189 | 164 | 164 | **non** | `non_validee` |
| 13 | `djinns-et-iblis` | Les djinns et Iblîs | 19 | 95 | 122 | 95 | 95 | **non** | `non_validee` |
| 14 | `enseignements-du-coran` | Les enseignements du Coran | 26 | 175 | 323 | 175 | 175 | **non** | `non_validee` |
| 15 | `les-beaux-noms-d-allah` | Les beaux noms d'Allah | 21 | 112 | 134 | 112 | 112 | **non** | `non_validee` |
| 16 | `invocations-du-coran` | Les invocations du Coran | 19 | 89 | 118 | 89 | 89 | **non** | `non_validee` |
| 17 | `la-vie-apres-la-mort` | La vie après la mort | 29 | 197 | 196 | 197 | 197 | **non** | `non_validee` |

**575 chapitres · 3 270 segments · 3 321 questions.** Sept publiés, dix en
brouillon : les huit ouvrages coraniques, plus `muqaddima-hadramiyya` et
`ghaya-wa-taqrib`, qui attendaient déjà.

**La progression.** Trois ouvrages de socle — ce qu'est l'islam, comment il se
transmet, quelles en sont les sources et pourquoi il y a des écoles ; puis six
ouvrages de fiqh, du plus élémentaire au plus approfondi, en finissant par un
traité spécialisé ; puis quatre récits coraniques, de la création aux récits qui
ne sont pas ceux d'un prophète ; puis quatre ouvrages thématiques, des
enseignements aux noms divins, aux invocations, et pour finir l'au-delà.

Les huit brouillons occupent les positions 10 à 17, donc **après** les neuf
premiers : les publier un par un allonge la liste par la fin, sans jamais
déranger l'ordre déjà visible.

**Ce qui fait l'ordre, et où.** La base porte `books.position`, et
`importer.mjs` l'écrit d'après `livre.position` du manifeste : les deux sont
alignés, sinon un réimport déferait la réorganisation.
`backend/production/ordonner-bibliotheque.mjs` lit l'ordre dans les manifestes
et le reporte en base, en lecture seule tant qu'on ne passe pas `--appliquer`.
**C'est fait** : l'outil a été appliqué le 31/12/2026 et, rejoué, annonce
« la base est déjà à jour ». Vérifié de l'extérieur avec la clé publique : les
sept ouvrages publics sortent aux positions 1 à 6 et 9, et les dix brouillons
restent invisibles. Rien d'autre que `position` et les deux libellés
harmonisés n'a été écrit.

**Et ce qui l'affiche.** L'écran de bibliothèque re-triait les livres par titre
A → Z et ignorait `position`, qui n'avait donc aucun effet visible. Le bouton de
tri propose désormais trois états, « Ordre conseillé » en premier et par défaut,
puis Titre A → Z et Z → A. L'ordre conseillé est le même sur les trois
plateformes : il sort d'une seule requête, `.order('position')`, et aucun écran
ne le réarrange. **Ce changement est dans le code** : il atteindra iOS et Android
au prochain build, décidé par le propriétaire.

Deux défauts de contenu antérieurs au chantier, signalés et non comblés :
**119 questions sans justification** (94 dans `kanz-al-barahin`, 25 dans
`babou-irchad…`) et **34 champs arabes vides** dans
`la-transmission-de-l-islam-zsukj`.

**Titres harmonisés** (guillemets français, tiret cadratin, pas de point final ;
aucun mot changé), avec `--titres` :

| identifiant | avant | après |
|---|---|---|
| `madhahib-nwkar` | `Introduction au fiqh (Coran, Sunna, Madhâhib, Fiqh).` | `Introduction au fiqh — Coran, Sunna, Madhâhib, Fiqh` |
| `babou-irchad…owef8` | `"BABOU" - Irchâd al-Muslimîn - Le guide des musulmans.` | `« Babou » — Irchâd al-Muslimîn — Le guide des musulmans` |

**Les couvertures ne sont pas touchées.** `books.cover_url` est servi par la
base ; quatre livres n'ont pas de champ `couverture` dans leur manifeste parce
que leur couverture a été téléversée depuis l'espace d'administration. Renseigner
ce champ ferait écraser la couverture du propriétaire au prochain import — le
manifeste d'Irchâd al-Muslimîn le dit explicitement.

**Les titres arabes ne vont pas en base** : `COLONNES.books` n'a pas de colonne
pour eux, ils restent documentaires dans les manifestes. Deux incohérences y
sont relevées, **et non corrigées**, faute de pouvoir trancher sans l'auteur :
`ارشاد المسلمين` s'écrit sans la hamza (`إرشاد`), et les titres des matn anciens
ne sont pas vocalisés là où ceux des huit ouvrages coraniques le sont.

### 2. Les huit ouvrages coraniques

Ce sont les positions 20 à 27 du tableau. Tous les huit sont complets — texte,
traduction, récitations, audios français, QCM — tous portent
`validation_religieuse: non_validee`, et **aucun n'est publié**. Ils restent
accessibles au seul administrateur.

### 3. Consulter en administrateur, et publier

Rien à développer ni à activer : les cinq tables de contenu ouvrent leur règle
RLS par `(select public.is_admin())`, et l'application ne filtre jamais sur
`published`. Un administrateur connecté voit les dix-sept livres ; une requête
anonyme n'en rend que sept. Vérifié en exécution le 30/12.

Publier, après validation religieuse, un livre à la fois, depuis le shell qui
porte la clé de service :

```
node backend/production/publication.mjs creation-univers --montrer
```

`--cacher` revient en arrière, `--chapitre <n>` agit sur un seul chapitre.
L'outil est idempotent. **Procédure complète :
`docs/consulter-et-publier-les-ouvrages.md`.**

### 4. La bibliothèque des récitations de Saad Al-Ghamdi

Dans l'atelier, `/Volumes/DEV-TRAVAIL/Developpement/Babou-Production/sources-coran/` :

| dossier | contenu |
|---|---|
| `recitation-ghamdi/` | 6 236 fichiers, 436 Mo — un par verset du Coran |
| `assemblages-ghamdi/` | 586 fichiers, 158 Mo — les assemblages posés sur les segments |
| `recitation-ghamdi.json` | l'index qui relie un verset à son fichier |
| `tanzil/` | 1,5 Mo — le corpus Tanzil Uthmani 1.1 |

Lecture de Hafs d'après ʿÂsim, créditée dans Réglages → À propos. **Aucun
passage coranique n'est synthétisé** : `coran: true` le refuse.

### 5. Créer et intégrer un futur ouvrage

La chaîne et ses commandes sont dans **`backend/production/LISEZMOI.md`** ; les
règles permanentes de la mission — fidélité au texte, vocalisation, droits,
voix, QCM, contrôles obligatoires — dans **`backend/production/CLAUDE.md`**. Les
deux font autorité et n'ont pas été recopiés ici.

L'ordre est : manifeste → `valider.mjs` → audio → `importer.mjs` →
`publication.mjs`. Un champ de manifeste préfixé `_` est documentaire et
n'atteint jamais la base.

### 6. Les scripts de génération et de validation audio

Dans `backend/production/` :

| script | rôle |
|---|---|
| `produire-arabe.py` | voix de synthèse arabe ; saute les segments `coran: true` |
| `produire-audio.mjs` | audios français |
| `reprendre-arabe.py` | reprend les prises manquantes ou refusées |
| `controler-audio.py` | contrôle automatique, note chaque prise |
| `dossier-reecoute.py` | constitue le dossier d'écoute humaine |
| `televerser-audios.mjs`, `televerser-coran.mjs` | téléversent vers le stockage |
| `valider.mjs`, `importer.mjs`, `publication.mjs` | validation, import, publication |

Et dans l'atelier, `bin/` : `coran.py`, `citations-encadrees.py`,
`controler-huit.py`, `dossier-relecture.py`, `chaine-d.sh`.

Restent en attente d'oreille humaine : **55 audios arabes `a_reecouter`**,
**110 segments `a_verifier`**, et `safinat-an-naja-ch15-s01`, dont la prise
dort dans `etat/audios-a-ecouter/` et n'a **pas** été posée — ce livre est
publié.

### 7. Les 30 alertes Dependabot restantes

69 des 99 de départ sont fermées, **toutes parce que la dépendance a été
corrigée** — aucune rejetée ni masquée, la seule critique comprise.

| paquet | alertes | sévérité | version | correctif | pourquoi non corrigé |
|---|---:|---|---|---|---|
| `tar` | 22 | 21 hautes, 1 moyenne | 7.5.24 | 8.0.0 | casse `expo prebuild` |
| `domutils` | 2 | 1 haute, 1 moyenne | 3.2.2 | 4.1.0 | majeure, via `react-native-svg` |
| `css-what` | 3 | moyennes | 6.2.2 | 8.1.0 | majeure, via `react-native-svg` |
| `image-size` | 2 | hautes | 1.2.1 | 2.0.3 | majeure, outillage Expo |
| `decode-uri-component` | 1 | moyenne | 0.2.2 | 0.5.1 | casse la navigation |

S'y ajoutent 14 avis parus depuis l'inventaire. **Exploitabilité nulle pour
l'utilisateur** : les trois bundles livrés ont été exportés et fouillés, aucun
de ces paquets n'y figure ; ce sont des dépendances de l'outillage de
compilation. Les refus sont mesurés, pas de principe — `tar` 8 donne
`extract needs input or file`, `decode-uri-component` 0.5 donne
`d is not a function` en CommonJS et casserait la navigation sans que la
compilation le signale. Les neuf dernières exigeraient Expo 58 : une migration
de SDK, à faire **après** la publication.

### 8. Les dix anciens segments coraniques — exceptions

Quatre segments de `kanz-al-barahin` (`ch02-s02`, `ch02-s05`, `ch02-s08`,
`ch33-s06`) ont un texte qui diffère du Coran par les mots, l'ordre ou le
verbe : **aucune récitation ne leur est rattachée**, et corriger ou retirer le
marquage vous revient.

Six segments mêlent citation et commentaire. Leurs dix-huit citations sont
toutes identifiées au corpus, consignées sous `_citations_coraniques` dans le
manifeste, sans toucher au texte. La récitation n'est pas posée parce que Babou
tient **un seul fichier audio arabe par segment** : cinq citent des versets non
contigus, le sixième n'en couvre que 21 %. **Exception documentée dans
`docs/EXCEPTION-SEGMENTS-MIXTES.md`**, avec ce qu'il faudrait pour aller plus
loin.

### 9. Les tests iOS et Android restant à faire

Rien n'a été exécuté sur appareil : ni Xcode complet, ni `simctl`, ni SDK
Android sur cette machine. Ce qui reste :

- parcours complet sur un iPhone et sur un Android réels ;
- l'affichage de l'attribution Tanzil sur un écran de 375 points ;
- les listes longues, après le correctif de virtualisation ;
- les abonnements RevenueCat, qui demandent un appareil et un compte de test —
  la console web annonce « Using RevenueCat in Browser Mode ».

**Une compilation n'est pas une recette.** Deux défauts invisibles à la
compilation sont apparus le 30/12 en ouvrant les écrans, dont la troncature des
listes sur un livre publié.

### 10. Ce qui exigera un nouveau build mobile

| modification | pourquoi |
|---|---|
| l'attribution du Tanzil Project | les libellés sont dans le code, pas servis par la base |
| le correctif de virtualisation des listes (`rendusAuDepart`) | code applicatif |
| le crédit ClArTTS dans Réglages → À propos | code applicatif |

Les versions déjà distribuées ne peuvent pas les recevoir autrement.
**Publier un ouvrage, en revanche, ne demande aucun build** : les contenus
viennent du serveur. Le build se fera sur votre autorisation.

### 11. Où sont les sauvegardes

Toutes dans l'atelier,
`/Volumes/DEV-TRAVAIL/Developpement/Babou-Production/` :

| emplacement | contenu |
|---|---|
| `rapports/sauvegardes/` | 64 fichiers, 63 Mo — les exports complets de la base, écrits par `sauvegarder-contenus.mjs` |
| `sauvegardes/` | 47 fichiers, 12 Mo — les états d'avant chaque remaniement de livre |
| `etat/sauvegardes-manifestes-151`, `-14-segments`, `-positions` | les manifestes d'avant modification |
| `livres/<identifiant>/sauvegardes/` | par livre |

La plus récente sauvegarde complète date du **29/12 à 22:53** : 17 livres,
575 chapitres, 3 270 segments, 3 321 questions, 9 963 propositions. S'y ajoute
le `package-lock.json` d'avant la correction des vulnérabilités.

L'atelier entier pèse **6,8 Go** et n'est pas versionné. Seuls les manifestes
sont aussi dans le dépôt, comme copie de sauvegarde et non comme source de
vérité.

### 12. Le dépôt GitHub

`main` est aligné sur `origin/main`. **Tout le chantier est poussé**, y compris
la réorganisation de la bibliothèque et les documents de clôture. `git log
--oneline -5` donne l'état exact ; `git status` doit être vide hormis les deux
dossiers ci-dessous.

Restent non suivis par Git, et laissés tels quels car ils ne relèvent pas de ce
chantier : `play-store-assets/` et `REPRISE-APRES-HOURNEWS.md`.

### 13. Le dossier de relecture religieuse

`/Volumes/DEV-TRAVAIL/Developpement/Babou-Production/relecture/` — **202 pages
HTML, 3,8 Mo**, un sous-dossier par ouvrage. Produit par
`bin/dossier-relecture.py`. Le dossier HTML ne donne aucun droit sur la base :
donner le statut `admins` à un relecteur lui donnerait aussi l'écriture.

### 14. Avant de rendre les huit ouvrages publics

1. **La relecture religieuse par une personne qualifiée.** Seul obstacle réel.
   Aucune machine ne peut la faire ; les huit portent `non_validee`.
2. **Trancher les quatre segments de Kanz** dont le texte diffère du Coran.
3. **Décider de l'accès des relecteurs** : dossier HTML, ou statut
   d'administrateur avec l'écriture qu'il emporte.
4. **Les 119 questions sans justification**, à rédiger, jamais à inventer.
5. Puis, livre par livre, `publication.mjs … --montrer`, et renseigner
   `validation_religieuse` **seulement si la relecture a réellement eu lieu**.

Rien de tout cela n'est engagé. Aucun ouvrage n'a été publié, aucune validation
religieuse renseignée, aucune soumission faite à l'App Store ou à Google Play.

## Ce qui attend une décision du propriétaire

1. **Qui relira les huit ouvrages.** Rien ne se publie avant. Le dossier de
   relecture est prêt : 202 pages dans `relecture/` de l'atelier.
2. **Les quatre segments de Kanz dont le texte arabe diffère du Coran**
   (`ch02-s02`, `ch02-s05`, `ch02-s08`, `ch33-s06`) : corriger vers le corpus,
   ou retirer le marquage coranique. Ne jamais trancher à sa place.
3. **L'accès des relecteurs** : `admins` donne aussi l'écriture ; le dossier
   HTML ne donne aucun droit.
4. **La collision « Nouh » / « nous »** dans douze segments du livre 2, et un
   dossier d'écoute des noms translittérés.
5. **4:34** : garder tel quel dans le livre 3, ou retirer.

## Les pièges qui ont coûté du temps

### L'environnement

- **Le disque de Babou est `/Volumes/DEV-TRAVAIL`**, pas DEV-HOURNEWS. Ce
  dernier est souvent débranché, et **le cache npm pointe dessus** : toute
  commande npm réseau échoue alors avec `EACCES mkdir /Volumes/DEV-HOURNEWS`.
  Contournement sans toucher à la configuration du propriétaire :
  `export npm_config_cache=/Volumes/DEV-TRAVAIL/TEMP/npm-cache`.
- **Node 22 obligatoire** : `export PATH="/Volumes/DEV-TRAVAIL/OUTILS/NODE22/bin:$PATH"`.
- `ffprobe` n'existe pas ; utiliser `/Volumes/DEV-TRAVAIL/OUTILS/bin-ff/ffmpeg`.
  Pillow, cairosvg, reportlab, matplotlib et ImageMagick ne sont pas installés.
- Python de l'atelier : `/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO/env/bin/python3`.
- L'outil Bash réinitialise le dossier courant : commencer par un `cd`.

### La clé de service

`SUPABASE_SERVICE_ROLE_KEY` n'existe que dans l'environnement du propriétaire,
dans son onglet Terminal. **Ne jamais demander qu'elle soit collée dans la
conversation, ne jamais l'écrire nulle part.** Pour une opération qui l'exige,
écrire un script dans `bin/` de l'atelier, avec un garde-fou qui sort proprement
si la clé est absente, et demander au propriétaire de le lancer lui-même.
Modèle : `bin/chaine-d.sh`.

### La base

- `books` n'a **pas** de colonne `slug` : l'`id` en tient lieu.
- `chapter_segments` n'a **pas** de colonne `audio_ar_url` : l'audio arabe est
  dans `audio_url`, le français dans `translation_audio_fr`.
- L'importateur n'écrit que les colonnes d'une **liste blanche**. Un champ de
  manifeste préfixé `_` est documentaire et n'atteint jamais la base.
- Il refuse d'écraser une ligne retouchée hors de la chaîne. Quand cela arrive,
  **reporter la valeur de la base dans le manifeste** plutôt que `--ecraser` :
  la base porte les choix faits en administration, comme l'ordre des livres.
- Un réimport ne dépublie jamais : `published` est relu puis réappliqué.

### Le texte coranique

- Le corpus est **Tanzil Uthmani 1.1**, sous CC BY 3.0. Copie verbatim,
  **modification interdite**, attribution et lien obligatoires. Le bloc de
  copyright est dans `backend/production/manifestes/TANZIL-COPYRIGHT.txt`.
- Pour apparier un texte au corpus, comparer les **squelettes consonantiques**,
  puis réessayer **sans les alifs** : le rasm uthmanien n'écrit pas tous ceux
  que l'orthographe moderne note (« ملائكته » s'y écrit « ملئكته »). Sans cette
  seconde passe, la moitié des citations restent introuvables.
- Retirer aussi la ponctuation arabe (virgule `،`) avant de comparer.
- L'auteur de Kanz délimite ses citations par `﴿ ﴾` : voir
  `bin/citations-encadrees.py`, qui les extrait et les identifie.
- **Aucun passage coranique n'est synthétisé.** `coran: true` le refuse, et
  `produire-arabe.py` saute ces segments. Seules les récitations de Saad
  Al-Ghamdi (Hafs ʿan ʿÂsim) sont employées.

### L'application

- `Alert.alert` **ne marche pas** sur le web : utiliser `notify()` et
  `confirmAction()` de `src/lib/dialogs.ts`.
- L'application ne filtre jamais sur `published` : tout passe par la RLS. Un
  administrateur voit donc les brouillons sans développement particulier.
- L'audio est créé par `new Audio(url)` **hors du DOM** : compter les balises
  `<audio>` ne prouve rien. Pour vérifier une lecture, instrumenter
  `window.Audio` et `HTMLMediaElement.prototype.play`.
- Le moniteur réseau du navigateur intégré ne capte pas les requêtes de
  l'application, seulement les navigations.
- **La virtualisation de FlatList ne fonctionne pas sur le web** : elle s'arrête
  au premier lot, dix éléments, et ne charge jamais la suite. Toute nouvelle
  liste doit porter `initialNumToRender={rendusAuDepart(donnees.length)}`, de
  `src/lib/listes.ts`. Le défaut avait rendu soixante-huit chapitres de
  Kanz al-Barâhîn inatteignables, sur un livre publié.
- `cd apps/mobile && npm run check` avant de déclarer une tâche finie : il
  compile iOS, Android et web. **Une compilation réussie n'est pas une recette** :
  ni le débordement de la rangée de liens de l'attribution Tanzil, vu seulement
  à 375 points de large, ni la troncature des listes, vue seulement en comptant
  les chapitres à l'écran, n'auraient été trouvés autrement.

### Les dépendances

Les 99 alertes Dependabot de départ portaient toutes sur des **dépendances
transitives de l'outillage de compilation** : aucune n'apparaît dans les bundles
livrés. Corriger par `npm audit fix` et des `overrides` ciblés, jamais par
`npm audit fix --force`. **Un override ne prend pas avec `npm install` seul** :
il faut `npm update <paquet>`.

Deux correctifs sont écartés après mesure, pas par principe :
`tar` 8 casse `expo prebuild` (`extract needs input or file`), et
`decode-uri-component` 0.5 est passé en ESM, ce que `query-string` n'appelle pas
ainsi — l'override casserait la navigation **sans que la compilation le signale**.

## Les outils de l'atelier

`/Volumes/DEV-TRAVAIL/Developpement/Babou-Production/bin/` — les plus utiles :

| outil | ce qu'il fait |
|---|---|
| `coran.py` | accès au corpus Tanzil ; `verset(s, v)` rend une chaîne |
| `citations-encadrees.py` | extrait les citations `﴿ ﴾` et les identifie |
| `controler-huit.py` | contrôle automatique des huit ouvrages |
| `dossier-relecture.py` | produit les 202 pages HTML de relecture |
| `chaine-d.sh` | modèle de script à clé, avec garde-fou |

Et dans le dépôt, `backend/production/` : `importer.mjs`, `verifier.mjs`,
`valider.mjs`, `publication.mjs`, `produire-arabe.py`, `sauvegarder-contenus.mjs`.

## Ce qu'il ne faut jamais faire

- Déclarer réussi ce qui n'a pas été exécuté et vérifié.
- Renseigner une validation religieuse qui n'a pas eu lieu.
- Présenter une compilation comme un test sur appareil réel.
- Corriger silencieusement l'auteur, ou inventer un mot illisible.
- Publier un ouvrage sans l'accord explicite du propriétaire.
- Soumettre à l'App Store ou à Google Play sans son autorisation.
