# Babou — rapport final de clôture

30 décembre 2026. Tous les chiffres sont relevés sur la base, les fichiers ou le
réseau. Ce qui n'a pas pu être testé est dit comme tel.

---

## 1. Attribution Tanzil — faite

Les conditions du corpus exigent quatre choses. Les quatre sont en place :

| exigence | ce qui a été fait |
|---|---|
| source clairement indiquée | « Texte coranique (Uthmani, version 1.1) — Copyright © 2007-2026 Tanzil Project » dans Réglages → À propos |
| lien vers tanzil.net | trois liens : Tanzil Project, ses mises à jour, la licence CC BY 3.0 |
| bloc de copyright dans les fichiers dérivés | `backend/production/manifestes/TANZIL-COPYRIGHT.txt`, copié dans l'atelier |
| texte non modifié | aucun texte arabe n'a été retouché ; les divergences sont signalées, jamais corrigées |

Le nom du récitateur et sa lecture sont également portés : « Récitations
coraniques par le cheikh Saad Al-Ghamdi, selon la lecture de Hafs d'après
ʿÂsim. »

**Vérification.** Les trois plateformes compilent. L'écran a été ouvert dans
l'application : le texte, les trois liens et la mention du récitateur s'y
affichent, sans erreur de console.

**Un défaut corrigé que la compilation ne voyait pas.** À 375 points de large —
la largeur d'un iPhone — la rangée de liens sortait de l'écran et « Licence
CC BY 3.0 » était coupé, donc inatteignable, alors que la licence exige
précisément qu'on puisse l'atteindre. La rangée passe désormais à la ligne.
Revu à 375 points après correction : le lien est entier et cliquable.

**iOS et Android ne sont pas testables ici** : pas de Xcode complet, pas de
`simctl`, pas de SDK Android. Le rendu a été contrôlé à la largeur d'un
téléphone dans le moteur web, ce qui n'est pas la même chose qu'un appareil.

**L'attribution n'atteindra les lecteurs qu'au prochain build.** Les libellés
sont dans le code, pas servis par la base. L'architecture actuelle n'offre aucun
moyen de les livrer aux versions déjà distribuées.

---

## 2. Inventaire des livres — dix-sept, et non treize ni quinze

| pos | identifiant | titre | ch. | seg. | QCM | audio ar | audio fr | publié | validation |
|---:|---|---|---:|---:|---:|---:|---:|---|---|
| 1 | `introduction-l4j20` | Avant-propos | 1 | 1 | 2 | 1 | 1 | oui | — |
| 2 | `la-transmission-de-l-islam-zsukj` | La transmission de l'islam | 7 | 52 | 35 | 18 | 27 | oui | — |
| 3 | `madhahib-nwkar` | Introduction au fiqh | 4 | 19 | 17 | 19 | 19 | oui | — |
| 4 | `babou-irchad-al-muslimin…owef8` | Irchâd al-Muslimîn | 10 | 189 | 122 | 189 | 189 | oui | — |
| 5 | `safinat-an-naja` | Safînat an-Najâ | 29 | 112 | 228 | 111 | 112 | oui | — |
| 6 | `safinat-as-salat` | Safînat as-Salât | 12 | 92 | 88 | 92 | 92 | oui | — |
| 7 | `muqaddima-hadramiyya` | Al-Muqaddima al-Hadramiyya | 97 | 525 | 244 | 525 | 525 | **non** | — |
| 8 | `ghaya-wa-taqrib` | Matn Abî Shujâʿ | 144 | 336 | 556 | 336 | 336 | **non** | — |
| 9 | `kanz-al-barahin` | Kanz al-Barâhîn | 78 | 700 | 508 | 690 | 700 | oui | — |
| 20 | `creation-univers` | La création de l'univers | 17 | 107 | 97 | 107 | 107 | **non** | `non_validee` |
| 21 | `histoires-des-prophetes` | Les histoires des prophètes | 30 | 305 | 342 | 305 | 305 | **non** | `non_validee` |
| 22 | `enseignements-du-coran` | Les enseignements du Coran | 26 | 175 | 323 | 175 | 175 | **non** | `non_validee` |
| 23 | `histoires-du-coran` | Les histoires du Coran | 32 | 164 | 189 | 164 | 164 | **non** | `non_validee` |
| 24 | `djinns-et-iblis` | Les djinns et Iblîs | 19 | 95 | 122 | 95 | 95 | **non** | `non_validee` |
| 25 | `invocations-du-coran` | Les invocations du Coran | 19 | 89 | 118 | 89 | 89 | **non** | `non_validee` |
| 26 | `les-beaux-noms-d-allah` | Les beaux noms d'Allah | 21 | 112 | 134 | 112 | 112 | **non** | `non_validee` |
| 27 | `la-vie-apres-la-mort` | La vie après la mort | 29 | 197 | 196 | 197 | 197 | **non** | `non_validee` |

**Totaux : 575 chapitres · 3 270 segments · 3 321 questions.** Sept livres
publiés, dix en brouillon.

**Conditions d'accès.** Les sept publiés sont visibles de tous, y compris sans
compte. Les dix brouillons ne sont visibles que d'un administrateur. Vérifié par
requête anonyme réelle : `books` rend 7 lignes, et les chapitres comme les
segments d'un brouillon rendent une liste vide.

### D'où venait la confusion

Les « treize ouvrages » que j'annonçais étaient le **périmètre du chantier** :
les huit ouvrages coraniques plus les cinq livres anciens gérés par l'atelier
(`kanz-al-barahin`, `ghaya-wa-taqrib`, `safinat-an-naja`, `safinat-as-salat`,
`muqaddima-hadramiyya`). Les « quinze » que laissait supposer le rapport
venaient de l'addition 7 publiés + 8 coraniques.

Ni l'un ni l'autre n'est le nombre de livres en base. **Il y en a dix-sept** :
les treize du chantier, plus quatre livres créés avant l'atelier et qui n'ont
jamais eu de manifeste de production — `introduction-l4j20`,
`la-transmission-de-l-islam-zsukj`, `madhahib-nwkar` et
`babou-irchad-al-muslimin…owef8`. C'est aussi pourquoi leur colonne validation
est vide : ce champ n'existe que dans les manifestes de l'atelier, et seuls les
huit ouvrages coraniques le portent.

### Les écarts d'audio, expliqués

- `kanz-al-barahin` : 690 audios arabes sur 700. Les dix manquants sont les dix
  segments coraniques sans récitation, traités en section 4.
- `la-transmission-de-l-islam-zsukj` : 18 sur 52, et 27 traductions sur 52.
  **34 segments y ont un champ arabe vide et 25 une traduction vide.** Défaut
  antérieur à la chaîne de production ; le compléter reviendrait à inventer du
  texte.
- `safinat-an-naja` : 111 sur 112. Le segment manquant est traité en section 4.
- `ghaya-wa-taqrib` : 336 sur 336 depuis aujourd'hui.

---

## 3. Les alertes Dependabot

### Ce qui est corrigé

**69 des 99 alertes de départ sont fermées**, et la mesure distingue bien les
deux cas que vous demandiez :

```
état des 69 alertes fermées : {'fixed': 69}
fermées à la main (dismissed) : 0
```

**Toutes ont été fermées parce que la dépendance a été corrigée. Aucune n'a été
rejetée ni masquée.** La seule alerte critique en fait partie.

Correctifs appliqués : shell-quote 1.12.1 (la critique), @xmldom/xmldom,
node-forge, fast-uri, undici, ws, cross-spawn, brace-expansion, js-yaml, terser,
source-map-js, compression, image-size partiel, uuid, postcss 8.5.35,
semver 7.8.6, **minimatch 11.0.31**, **glob 14.0.9**, **ua-parser-js 1.0.42 et
0.7.42**.

Les quatre derniers ont été obtenus aujourd'hui. minimatch et glob portent un
numéro majeur, ce qui ne dit rien de leur risque : les deux ont été chargés hors
du projet et appelés comme l'outillage les appelle avant d'être adoptés.

### Ce qui reste : 30 des 99, plus 14 avis parus depuis

| paquet | alertes | sévérité | version | correctif | pourquoi non corrigé |
|---|---:|---|---|---|---|
| `tar` | 22 | 21 hautes, 1 moyenne | 7.5.24 | 8.0.0 | casse `expo prebuild` |
| `domutils` | 2 | 1 haute, 1 moyenne | 3.2.2 | 4.1.0 | majeure, via `react-native-svg` |
| `css-what` | 3 | moyennes | 6.2.2 | 8.1.0 | majeure, via `react-native-svg` |
| `image-size` | 2 | hautes | 1.2.1 | 2.0.3 | majeure, outillage Expo |
| `decode-uri-component` | 1 | moyenne | 0.2.2 | 0.5.1 | casse la navigation |

**Exploitabilité réelle dans Babou : nulle pour l'utilisateur.** Les trois
bundles livrés ont été exportés et fouillés : **aucun de ces paquets n'y figure**.
Ce sont des dépendances de l'outillage de compilation, qui tournent sur la
machine qui construit l'application, jamais sur un téléphone. Aucune n'est une
dépendance déclarée par Babou : le `package.json` racine n'a ni `dependencies`
ni `devDependencies`.

**Exposition en production : aucune.** Les avis `tar` décrivent des dénis de
service à l'extraction d'archives, sur des archives fournies par Expo, sur la
machine de build.

### Les mesures qui justifient les refus

- **tar 8** : l'appel exact de `@expo/cli` (`pipeline(stream, transform,
  tar.extract({...}))`) rejoué sous tar 8 donne `TypeError: extract needs input
  or file`. En v8, `tar.extract()` n'est plus un flux inscriptible.
- **decode-uri-component 0.5.1** : chargé en CommonJS comme `query-string` le
  fait, il donne `d is not a function`. La branche 0.5 est passée à un export
  ESM par défaut. L'override casserait `expo-router`, donc la navigation,
  **sans que la compilation le signale**.
- **Les neuf dernières** exigeraient `react-native-svg@10`, `expo@58`,
  `expo-router@58` et `react-native-worklets@0.15` : `npm audit fix --force
  --dry-run` les annonce toutes comme des ruptures. C'est une migration de SDK,
  pas un correctif, et elle n'a pas sa place sur une application en revue.

### Solutions envisageables

1. **tar** : attendre qu'Expo adapte son appel à l'API de tar 8. Rien à faire
   côté Babou ; la question se réglera avec une version d'Expo.
2. **decode-uri-component** : disparaîtra quand `query-string` passera à une
   version qui l'appelle en ESM, ou s'en détachera.
3. **domutils, css-what, image-size** : se résoudront à la prochaine montée de
   SDK Expo, **après la publication**, pas pendant.

---

## 4. Les dix segments coraniques sans récitation

Les textes de l'auteur n'ont pas été touchés, et aucune récitation n'a été
rattachée à un texte qui ne lui correspond pas.

### Quatre segments dont le texte diffère du Coran

`ch02-s02`, `ch02-s05`, `ch02-s08`, `ch33-s06` de `kanz-al-barahin`. Les
divergences portent sur les mots eux-mêmes, leur ordre ou le verbe employé — pas
sur la graphie. **Aucune récitation ne leur est rattachée**, comme demandé.
Corriger le texte ou retirer le marquage est une décision qui vous revient.

### Six segments mêlant citation et commentaire — étudiés

L'auteur délimite ses citations par les guillemets coraniques `﴿ ﴾`. Elles ont
donc pu être extraites et identifiées **sans toucher au texte** : les dix-huit
citations de ces six segments sont toutes localisées au corpus.

| segment | versets cités | couverture | contigus ? |
|---|---|---:|---|
| `ch75-s06` | 59:10 · 47:19 · 17:24 · 17:82 | 81 % | non |
| `ch75-s08` | 33:56 | 21 % | oui |
| `ch76-s01` | 94:4 · 9:128 · 33:45-46 · 33:56 · 22:32 | 60 % | non |
| `ch76-s07` | 40:60 · 7:56 · 2:186 | 49 % | non |
| `ch78-s06` | 17:81 · 18:29 | 81 % | non |
| `ch78-s08` | 33:57 · 4:115 | 61 % | non |

Le relevé est consigné dans le manifeste sous `_citations_coraniques`. Ce champ
**n'atteint jamais la base** : l'importateur n'écrit que les colonnes d'une liste
blanche. Le manifeste reste conforme après l'ajout — vérifié.

**Pourquoi la récitation n'est toujours pas rattachée.** Babou tient un seul
fichier audio arabe par segment. Cinq de ces six segments citent des versets qui
ne se suivent pas : un fichier unique les ferait entendre comme une suite
continue, ce qu'ils ne sont pas. Le sixième ne cite qu'un verset contigu, mais
sur 21 % du segment : les 79 % restants sont le commentaire de l'auteur.

**L'exception est documentée** dans `docs/EXCEPTION-SEGMENTS-MIXTES.md`, avec ce
qu'il faudrait pour aller plus loin : une colonne par citation ou une table de
citations, un lecteur capable d'afficher plusieurs boutons d'écoute dans un même
segment — soit le schéma de la base, l'importateur, le contrôleur et l'écran de
lecture, pour six segments sur 3 270, pendant une publication. La donnée est
prête si vous décidez un jour de le faire.

### Une lacune comblée, et une mise de côté

Les deux segments dont j'ai retiré le marquage coranique hier portaient de la
prose d'auteur : ils avaient droit à la voix de synthèse arabe comme les autres.

- `ghaya-wa-taqrib-ch17-s02` : produit, vérifié à 100 % en une prise. **Conservé.**
- `safinat-an-naja-ch15-s01` : 0,638 après quatre prises — il énumère les
  redoublements de la Fâtiha, une liste grammaticale que la réécoute automatique
  ne sait pas contrôler. **L'audio n'a pas été posé** : ce livre est publié, et un
  audio douteux n'y a pas sa place. Le fichier attend une écoute dans
  `etat/audios-a-ecouter/`.

---

## 5. Consulter les huit ouvrages — procédure confirmée

**Rien à développer, rien à activer.** Connectez-vous dans Réglages avec votre
compte administrateur : les dix brouillons apparaissent dans la bibliothèque, à
leurs positions (7, 8, puis 20 à 27), et se comportent comme n'importe quel
livre.

Deux raisons, vérifiées dans le code :

1. Les **cinq** tables de contenu commencent leur règle par
   `(select public.is_admin())` — `books`, `chapters`, `chapter_segments`,
   `questions`, `question_choices`. Un administrateur lit tout.
2. L'application **ne filtre jamais** sur `published` : elle demande
   `.from('books').select('*, chapters(count)').order('position')` et laisse la
   base décider.

Rien n'est bridé pour un brouillon : lecture arabe et française, récitations,
audios français, chapitres, QCM, progression, marque-pages et reprise de lecture
passent par les mêmes écrans que les livres publics, déjà éprouvés.

**Et cet accès ne fuit pas.** Requête anonyme réelle : 7 livres, tous publiés ;
`chapters` et `chapter_segments` d'un brouillon rendent `[]`. Dans l'application
ouverte sans compte, la bibliothèque affiche 7 livres et aucun des huit titres.

La procédure complète est dans `docs/consulter-et-publier-les-ouvrages.md`.

---

## 6. Publier après validation — procédure prête

Aucun développement n'est nécessaire. Depuis le shell qui porte la clé, un livre
à la fois :

```
node backend/production/publication.mjs creation-univers --montrer
```

Sans argument d'action, l'outil affiche l'état. `--cacher` revient en arrière,
`--chapitre <n>` agit sur un seul chapitre — utile pour retenir un chapitre dont
un passage n'est pas établi, puisque `chapter_segments` n'a pas de colonne
`published`. L'outil est idempotent et n'écrit que ce qui change.

**Les huit ouvrages gardent `validation_religieuse: non_validee`.** Ce champ n'a
pas été touché, et ne doit l'être qu'après une relecture réelle par une personne
qualifiée. **Aucun ouvrage n'a été publié.**

Publier un livre ne demande aucune soumission : les contenus viennent du
serveur. Seule l'attribution Tanzil, qui est dans le code, exigera un nouveau
build — sur votre autorisation.

---

## 7. Clôture

### Intégrité de la base

| contrôle | résultat |
|---|---|
| chapitres sans livre | 0 |
| segments sans chapitre | 0 |
| questions sans chapitre | 0 |
| propositions sans question | 0 |
| questions sans trois propositions | 0 |
| bonne réponse absente des propositions | 0 |
| questions sans énoncé | 0 |
| propositions au texte vide | 0 |
| positions en double | 0 |
| répartition des bonnes réponses | a 1 103 · b 1 100 · c 1 118 |

Deux défauts de contenu, tous deux antérieurs à ce chantier et signalés sans
être comblés : **119 questions sans justification** (94 sur 508 dans
`kanz-al-barahin`, 25 sur 122 dans `babou-irchad…`) — le manifeste lui-même ne
les porte pas, et l'écran les masque proprement, `{tr(question.explanation) ? …
: null}` — et les **34 champs arabes vides** de
`la-transmission-de-l-islam-zsukj`.

### Médias

120 médias tirés au sort parmi les 6 424 de la base : **120 servis en HTTP 200,
aucun échec.** Les quatre récitations rattachées hier ont été vérifiées une à
une.

### Sauvegardes

64 fichiers, 63 Mo. La plus récente est complète et date du 29/12 à 22:53 :
17 livres, 575 chapitres, 3 270 segments, 3 321 questions, 9 963 propositions.
S'y ajoutent les 18 manifestes d'avant le chantier, les sauvegardes des
manifestes modifiés et le `package-lock.json` d'avant la correction des
vulnérabilités.

### Droits d'accès

Vérifiés en clé anonyme : 7 livres visibles, 10 masqués, chapitres et segments
des brouillons inaccessibles. Aucun compte ni droit n'a été créé.

### GitHub

`main` est aligné sur `origin/main`. Huit commits poussés pour ce chantier.
Restent non commités `REPRISE-APRES-HOURNEWS.md` et `play-store-assets/`, qui
ne relèvent pas de ce travail et ont été laissés tels quels.

### Tests réellement exécutés

| test | plateforme | résultat |
|---|---|---|
| TypeScript | — | passe |
| Export iOS + Android + Web | les trois | trois bundles, 10 pages rendues |
| Attribution Tanzil affichée | web | texte, trois liens, récitateur |
| Attribution à 375 points | web | défaut trouvé **et corrigé** |
| Bibliothèque, livre, chapitre | web | parcourus |
| Lecture d'un audio de segment | web | 7,39 s sur 19,01 |
| Récitation d'Al-Ghamdi (3:185) | web | 200, 130 087 o, 26,02 s |
| Quiz | web | 7 questions, propositions, validation |
| Marque-page, progression | web | bascule et 0 → 100 % |
| Cloisonnement des brouillons | base | 7 visibles, 10 masqués |
| Intégrité référentielle | base | 0 anomalie |
| Médias | réseau | 120/120 |

### Tests qui demandent un appareil ou une personne

- **iOS et Android sur appareil ou simulateur.** Impossible ici : ni Xcode
  complet, ni `simctl`, ni SDK Android. **Une compilation n'est pas une
  recette**, et le défaut d'affichage trouvé aujourd'hui en est la preuve.
- ~~L'accès administrateur dans l'application~~ — **fait**, voir ci-dessous.
- **Les abonnements RevenueCat** : la console annonce « Using RevenueCat in
  Browser Mode ». Un vrai test demande un appareil et un compte de test.
- **La relecture religieuse des huit ouvrages.** Aucune machine ne peut la
  faire. Les huit portent `non_validee`.
- **Les 55 audios arabes `a_reecouter` et les 110 segments `a_verifier`.**

### L'accès administrateur, vérifié en exécution

Testé le 30/12 dans l'application, avec le compte administrateur connecté :

| ce qui a été vérifié | résultat |
|---|---|
| les dix-sept livres dans la bibliothèque | 17 sur 17, les dix brouillons compris |
| les huit ouvrages coraniques, filtre « Le Coran » | les huit |
| ouverture d'un brouillon, `invocations-du-coran` | 19 chapitres, texte arabe, traduction, référence « Coran 3:8 », explication |
| récitation d'Al-Ghamdi | `coran/ghamdi/003009.mp3` joue à 5,12 s sur 14,18 s, sans erreur, et enchaîne seule de 3:8 à 3:9 |
| traduction française lue | `invocations-du-coran-ch01-s01-fr.mp3` joue à 3,30 s sur 9,28 s |
| QCM | 6 questions, réponse validée, « Bonne réponse » et sa justification |
| marque-page | ☆ → ★, le chapitre apparaît dans Marque-pages |
| progression | 0 % → 100 % au défilement |
| reprise de lecture | « REPRENDRE LA LECTURE — Les invocations du Coran · Détenteur du pouvoir — Chapitre 2 · 100 % lu » |

**Aucune fuite.** Repris en clé anonyme juste après : 7 livres visibles, tous
publiés ; `chapters`, `chapter_segments` et `questions` d'un brouillon rendent
0 ligne ; sur les 141 chapitres visibles sans compte, aucun n'appartient à un
brouillon.

**Ce qui a été remis en état** : la carte « Reprise de lecture » était masquée
dans vos réglages ; elle a été affichée le temps du test, puis remasquée. Le
marque-page posé a été retiré. En revanche, **le chapitre 2 des « Invocations du
Coran » est marqué lu à 100 % sur votre compte** : c'est la trace du test de
progression, et elle n'est pas effaçable sans réinitialiser toute votre
progression.

### Un défaut sérieux trouvé pendant ce test

La bibliothèque n'affichait que **dix livres sur dix-sept**, et la page d'un
livre **dix chapitres sur soixante-dix-huit**. Sur le web, la virtualisation de
FlatList s'arrête au premier lot et ne charge jamais la suite : ni la molette,
ni un défilement par programme, ni une fenêtre de 1 400 points n'y changent
rien.

**Kanz al-Barâhîn est publié** : tous les lecteurs du web en voyaient dix
chapitres sur soixante-dix-huit, les autres hors d'atteinte, sans message ni
bouton. Et le catalogue aurait été tronqué dès la publication des huit ouvrages.

Six listes étaient touchées. Corrigé par `rendusAuDepart`, qui rend tout sur le
web et laisse iOS et Android intacts. Vérifié : 17 livres sur 17, 78 chapitres
sur 78, 144 sur 144, les trois plateformes compilent.

C'est la deuxième fois ce jour qu'un défaut invisible à la compilation
apparaît en ouvrant l'écran. Cela confirme ce que dit déjà ce rapport : **une
compilation n'est pas une recette.**

### Commits de cette session

| commit | objet |
|---|---|
| `7bd971a` | l'attribution du Tanzil Project |
| `ebc08fd` | minimatch 11 et glob 14 |
| `8714f65` | les citations encadrées, et une voix arabe de plus |
| `fa6e86f` | ua-parser-js |
| `ca08e16` | la documentation et le document de reprise |
| `3edbbf8` | le web tronquait toutes les listes à dix éléments |

Et ceux de la veille : `666f7aa`, `5a68e19`, `fa6e7b0`, `fddfa03`, `b8c3648`.

### Documents produits

- `docs/consulter-et-publier-les-ouvrages.md`
- `docs/reprise-session-claude.md`
- `docs/EXCEPTION-SEGMENTS-MIXTES.md`
- `backend/production/manifestes/TANZIL-COPYRIGHT.txt`
- `bin/citations-encadrees.py` dans l'atelier

---

## Ce qui reste entre vos mains

1. **La relecture religieuse.** Seul obstacle à la publication des huit ouvrages.
2. **Les quatre segments de Kanz** dont le texte diffère du Coran.
3. **L'accès des relecteurs** : dossier HTML, ou statut d'administrateur.
4. **Les 119 questions sans justification**, à rédiger, pas à inventer.
5. **Le nouveau build** qui portera l'attribution Tanzil aux lecteurs.
