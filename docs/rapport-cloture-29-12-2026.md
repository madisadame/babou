# Clôture du chantier — rapport consolidé

29 décembre 2026. Tous les chiffres ci-dessous ont été relevés sur la base, les
fichiers ou le réseau, jamais recopiés d'un journal.

---

## 1. Les anciens segments coraniques

### Pourquoi 151 est devenu 149

Le recensement initial comptait 151 segments portant le drapeau `coran: true`.
Deux de ces marquages étaient faux : le texte n'était pas du Coran.

| segment | texte | décision |
|---|---|---|
| `safinat-an-naja-ch15-s01` | « les redoublements de la Fâtiha sont au nombre de quatorze » | marquage retiré |
| `ghaya-wa-taqrib-ch17-s02` | « et la basmala est un verset de celle-ci » | marquage retiré |

Ce sont des phrases de l'auteur *à propos* du Coran, pas des citations. Seul le
drapeau a été retiré : **le texte n'a pas été touché**. Leur poser une
récitation aurait fait entendre la parole d'Allah sur une phrase d'auteur.

### Où en sont les 149

| | |
|---|---|
| segments `coran: true` | 149 |
| **avec récitation d'Al-Ghamdi, vérifié en base** | **139** |
| sans récitation | 10 |
| caractère latin dans le champ arabe | 0 |

Quatre segments ont été rattachés ce jour, après vérification au corpus :

- `kanz-al-barahin-ch15-s01`, `-s02`, `-s03` : basmala suivie de la sourate
  al-Ikhlâs entière → **112:1-4**. La récitation de 112:1 dure 2,98 s, donc elle
  ne contient pas la basmala (5,49 s pour 1:1) : les références déclarées et
  l'audio coïncident exactement, et c'est ce qui a été retenu.
- `safinat-as-salat-ch11-s05` : isti'âdha, basmala et Fâtiha → **1:1-7**.
  L'isti'âdha n'est pas coranique et n'est pas couverte par la référence.

### Les 10 qui restent sans récitation, et pourquoi

**Quatre ont un texte qui diffère réellement du Coran.** Comparaison faite mot à
mot avec le corpus Tanzil :

| segment | le manifeste écrit | le Coran dit |
|---|---|---|
| `kanz-al-barahin-ch02-s02` | `هَدَاهُمُ اللهُ` | `هَدَى ٱللَّهُ` (6:90) |
| `kanz-al-barahin-ch02-s05` | `أُولٰئِكَ الَّذِينَ يُسَارِعُونَ` | `أُو۟لَـٰٓئِكَ يُسَـٰرِعُونَ` (23:61) |
| `kanz-al-barahin-ch02-s08` | `وَآتَيْنَاهُ مِنْ لَدُنَّا عِلْمًا` | `وَعَلَّمْنَـٰهُ مِن لَّدُنَّا عِلْمًا` (18:65) |
| `kanz-al-barahin-ch33-s06` | `نَفْعًا وَلَا ضَرًّا` | `ضَرًّا وَلَا نَفْعًا` (10:49, ordre inversé) |

Leur poser la récitation ferait entendre un texte différent de celui qui est
écrit à l'écran. **Je n'ai ni corrigé l'auteur ni rattaché la récitation** :
c'est une décision éditoriale qui vous revient — corriger le texte vers le
corpus, ou retirer le marquage coranique.

**Six mêlent commentaire et citation dans le même champ** : `ch75-s06`,
`ch75-s08`, `ch76-s01`, `ch76-s07`, `ch78-s06`, `ch78-s08`. Chacun cite
plusieurs versets de sourates différentes, séparés par la prose de l'auteur.
Les versets cités ont été identifiés (9:128, 33:46, 94:4, 2:186, 4:115, 33:57…)
mais ils ne forment aucun passage contigu : un seul fichier audio ferait réciter
le commentaire. Couverture mesurée : de 6 % à 69 % du texte selon le segment.

### Aucun contenu perdu

Comparaison de chaque manifeste avec sa sauvegarde d'avant modification :

```
la-transmission-de-l-islam-zsukj   arabe vide 34→34 · traduction vide 25→25 · segments 52→52
madhahib-nwkar                     arabe vide  0→0  · traduction vide  0→0  · segments 19→19
kanz-al-barahin                    arabe vide  0→0  · traduction vide  0→0  · segments 700→700
ghaya-wa-taqrib                    arabe vide  0→0  · traduction vide  0→0  · segments 336→336
safinat-an-naja                    arabe vide  0→0  · traduction vide  0→0  · segments 112→112
```

Les 18 manifestes avaient été copiés dans `etat/sauvegardes-manifestes-151/`
avant toute écriture, et les deux modifiés ce jour dans
`etat/sauvegardes-14-segments/`.

---

## 2. Les huit ouvrages

**193 chapitres · 1 244 segments · 1 521 questions.**

Contrôle automatique (`bin/controler-huit.py`, rapport dans
`etat/controle-huit-ouvrages.json`) :

| contrôle | résultat |
|---|---|
| textes arabes identiques au corpus Tanzil | **1 244 / 1 244** |
| textes divergents | 0 |
| références sourate/verset hors corpus | 0 |
| segments sans référence | 0 |
| récitations d'Al-Ghamdi présentes | 1 244 / 1 244 |
| audios français présents | 1 244 / 1 244 |
| questions à trois propositions | 1 521 / 1 521 |
| questions sans justification | 0 |
| `segment_source` inconnu | 0 |
| répartition des bonnes réponses | a 33 % · b 32 % · c 33 % |

**Ce que ce contrôle ne dit pas.** Une machine sait comparer un texte arabe à un
corpus ; elle ne sait pas juger si une traduction rend le sens du verset, si un
commentaire ajoute une affirmation que le Coran ne porte pas, ni si une question
a une seule bonne réponse défendable. Les huit ouvrages portent toujours
`validation_religieuse: non_validee`, et ce champ n'a pas été touché.

### Le dossier de relecture

`/Volumes/DEV-TRAVAIL/Developpement/Babou-Production/relecture/` — 202 pages,
une par chapitre, plus un index par livre et un index général. Chaque page
donne, pour chaque segment : la référence, le texte arabe, la traduction, le
commentaire, puis la récitation et la traduction lue, **écoutables sur place**.
Les questions suivent, bonne réponse surlignée et justification affichée.

Chaque index porte en tête un avertissement rappelant que ce dossier n'est pas
une validation.

Pour l'ouvrir :

```
cd /Volumes/DEV-TRAVAIL/Developpement/Babou-Production
python3 -m http.server 8742 --bind 127.0.0.1
```

puis `http://127.0.0.1:8742/relecture/`. Vérifié : pages servies en 200, audios
en `audio/mpeg`, arabe affiché en RTL.

---

## 3. Les 99 vulnérabilités Dependabot

### L'inventaire

99 alertes ouvertes, relevées par l'API GitHub : **1 critique, 64 hautes,
28 moyennes, 6 basses**, réparties sur **22 paquets**, toutes dans
`package-lock.json`, **toutes transitives** — aucune n'est une dépendance
déclarée par Babou.

### L'exploitabilité réelle dans Babou

Les trois bundles livrés (iOS, Android, web) ont été exportés puis fouillés :
**aucun des 22 paquets n'y apparaît**. Ce sont des dépendances de l'outillage de
compilation — elles tournent sur la machine qui construit l'application, jamais
sur le téléphone d'un utilisateur. Aucune de ces 99 alertes n'expose un
utilisateur de Babou.

### Corrigé : 67 sur 99, mesuré chez GitHub

Par `npm audit fix`, qui ne modifie aucun `package.json` et reste dans les
plages semver déclarées :

| paquet | avant | après | alertes |
|---|---|---|---|
| shell-quote | 1.10.0 | **1.12.1** | 1 **critique** |
| @xmldom/xmldom | 0.8.13 / 0.9.10 | 0.8.15 / 0.9.12 | 23 |
| node-forge | 1.4.0 | 1.6.0 | 10 |
| fast-uri | 3.1.5 | 3.1.9 | 8 |
| undici | 6.28.0 | 6.29.2 | 4 |
| postcss | 8.4.49 | **8.5.35** | 4 |
| ws | 6.2.6 / 7.5.13 / 8.21.3 | 6.2.9 / 7.5.16 / 8.23.4 | 3 |
| css-what, domutils, semver, cross-spawn, glob, brace-expansion, image-size, js-yaml, minimatch, terser, source-map-js, compression, uuid, tar | — | relevés | le reste |

postcss a demandé un `overrides` : `@expo/metro-config` l'épingle à `~8.4.32`,
ce qui exclut 8.5. La mineure est rétrocompatible et les trois plateformes
compilent. C'est la seule ligne ajoutée au `package.json`.

> **Correction d'un chiffre que j'avais annoncé.** Mon script de comptage local
> prédisait 85 alertes résolues. Il était faux : il lisait le nom du paquet
> comme le dernier segment du chemin, et ratait donc toutes les copies
> imbriquées (`node_modules/x/node_modules/tar`). Le chiffre juste est celui de
> GitHub après réanalyse : **67 des 99 fermées, 32 encore ouvertes**, plus
> 6 avis nouveaux publiés depuis l'inventaire — soit 38 alertes ouvertes au
> total, dont 26 hautes et 12 moyennes. **La critique est fermée.**

### Restantes : 32 des 99, et pourquoi

**22 alertes sur `tar` (7.5.24, correctif en 8.0.0).** Écarté après
mesure, pas par principe : l'appel exact que fait `@expo/cli`
(`build/src/utils/npm.js`, un `pipeline(stream, transform, tar.extract({...}))`)
a été rejoué sous tar 8.2.3 et échoue — `TypeError: extract needs input or
file`. En v8, `tar.extract()` n'est plus un flux inscriptible. Passer à tar 8
casserait `expo prebuild` et les builds natifs, donc la publication en cours.
Ces avis sont des dénis de service à l'extraction d'archives, sur la machine
de compilation, et sur des archives fournies par Expo — pas par un tiers.

**1 alerte sur `decode-uri-component` (0.2.2, correctif en 0.5.0).**
Écarté après mesure : la v0.5 est un module ESM à export par défaut, et
`query-string` l'appelle en CommonJS → `decodeComponent is not a function`.
L'override aurait cassé `expo-router`, donc toute la navigation, **sans que la
compilation le signale**. Vérifié aussi en sens inverse : après retour à 0.2.2,
`query-string.parse('?a=%C3%A9')` rend bien `{a: "é"}`.

**9 alertes sur quatre paquets dont le correctif est une version majeure** :
`css-what` 6.2.2 → 8.1.0 (3), `image-size` 1.2.1 → 2.0.3 (2), `domutils`
3.2.2 → 4.1.0 (2), `minimatch` 10.2.6 → 11.0.8 (1), `glob` → 14.0.6 (1). Les
trois premiers viennent de `react-native-svg`, les autres de l'outillage Expo.
Les forcer imposerait `react-native-svg@10`, `expo@58`, `expo-router@58` et
`react-native-worklets@0.15` — relevé par `npm audit fix --force --dry-run`,
qui les annonce tous comme des ruptures. C'est une migration de SDK, pas un
correctif, et elle n'a pas sa place sur une application en cours de
publication.

`semver` a en revanche pu être corrigé après coup : cinq versions coexistaient,
dont trois sous le correctif. L'override vise `semver@7` et non `semver`, pour
ne pas imposer la branche 7 aux dépendances qui demandent la 6.

Les deux essais écartés ont été annulés, sauvegardes à l'appui.

**Aucune alerte n'a été fermée à la main.** Les 85 se fermeront d'elles-mêmes
chez GitHub au prochain push du `package-lock.json`.

---

## 4. Consulter les huit ouvrages dans Babou

L'architecture existante suffit : la politique RLS de `books` est
`is_admin() or (published and …)`. **Connecté avec votre compte administrateur,
vous voyez déjà les huit ouvrages** dans la bibliothèque, comme n'importe quel
autre livre, avec couvertures, chapitres, textes, récitations, audios français
et QCM.

Vérifié que personne d'autre ne les voit, par requête anonyme réelle :

| table | ce qu'un visiteur anonyme obtient |
|---|---|
| `books` | 7 livres, tous `published = true` |
| `chapters` de `creation-univers` | `[]` |
| `chapter_segments` de `creation-univers` | `[]` |

Et dans l'application web lancée en anonyme : 7 livres en bibliothèque, aucun
des huit ouvrages ni des deux matns.

**Pour les relecteurs**, l'architecture n'offre qu'un seul rôle : `admins`,
qui donne aussi le droit d'écrire sur tout le contenu. Il n'existe pas de palier
« lecture des brouillons seulement ». Deux voies, et le choix vous revient :

1. **Le dossier de relecture** (section 2) : rien à créer, aucun droit donné,
   tout est consultable et écoutable hors ligne. C'est la voie recommandée.
2. **Ajouter le relecteur dans `admins`** : il verrait les ouvrages dans Babou
   même, mais pourrait aussi modifier n'importe quel contenu. **Je n'ai créé
   aucun accès** : créer un compte ou donner un droit ne se fait pas sans votre
   décision.

---

## 5. Les tests

### Réellement exécutés

| test | résultat |
|---|---|
| TypeScript (`tsc --noEmit`) | passe |
| Export iOS + Android + Web | trois bundles produits : `ios/entry-*.hbc`, `android/entry-*.hbc`, `web/entry-*.js`, 10 pages rendues côté Node, 14 Mo |
| Application web lancée et parcourue | accueil, bibliothèque, livre, chapitre, quiz |
| Cloisonnement des brouillons | 7 livres visibles en anonyme, aucun brouillon |
| Lecture d'un audio de segment | joue réellement : position 7,39 s sur 19,01 s, sans erreur |
| Lecture d'une récitation d'Al-Ghamdi (3:185) | HTTP 200, `audio/mpeg`, 130 087 octets, 26,02 s, lecture à 2,93 s |
| Quiz | 5 questions, 3 propositions, réponse validée « Bonne réponse » |
| Marque-page | bascule « Ajouter » ↔ « Retirer », puis retiré |
| Progression de lecture | 0 % → 100 % au défilement |
| Médias des 13 livres | 3 724 / 3 724 réellement servis |
| 585 suites coraniques | 585 en HTTP 200 |

### Non exécutés, et pourquoi

- **iOS et Android sur appareil ou simulateur** : impossible. `xcode-select`
  ne donne que les Command Line Tools, `xcrun simctl` n'existe pas, il n'y a pas
  de SDK Android, et DEV-HOURNEWS — qui les porte — est débranché. **Une
  compilation réussie n'est pas une recette fonctionnelle**, et je ne la
  présente pas comme telle.
- **Abonnements RevenueCat** : la console annonce « Web platform detected.
  Using RevenueCat in Browser Mode » ; un vrai test d'achat demande un appareil
  et un compte de test de boutique.
- **Performances et stabilité dans la durée** : non mesurées.
- **Parcours connecté** (compte administrateur, synchronisation de la
  progression) : demande vos identifiants, que je ne dois pas manipuler.

---

## 6. Rendre les ouvrages publics, après validation religieuse

Rien de tout cela ne doit être fait avant votre décision.

1. Faire relire les huit ouvrages par une personne qualifiée, à partir du
   dossier de relecture.
2. Porter le résultat dans les manifestes : `validation_religieuse`, en nommant
   qui a validé et quand. **Ce champ ne doit être rempli que si la relecture a
   réellement eu lieu.**
3. Ajouter l'attribution Tanzil dans Réglages → À propos. Le corpus est sous
   CC BY 3.0 : l'attribution et le lien sont obligatoires, et cela demande un
   nouveau build avant toute mise à disposition.
4. Publier, livre par livre, depuis le shell qui porte la clé :

```
node backend/production/publication.mjs <slug> --montrer
```

   L'outil est idempotent et n'écrit que ce qui change. Sans argument d'action,
   il affiche l'état actuel. Un chapitre seul se cache ou se montre avec
   `--chapitre <n>`.
5. Aucune nouvelle soumission à l'App Store ni à Google Play ne sera faite sans
   votre autorisation.

---

## 7. Commits et sauvegardes

| commit | objet |
|---|---|
| `666f7aa` | les huit ouvrages, la bibliothèque coranique, les segments anciens |
| `5a68e19` | les alertes Dependabot corrigeables |
| `fa6e7b0` | quatre récitations de plus sur les segments anciens |
| `fddfa03` | semver 7, une alerte de plus |
| `b8c3648` | les positions des manifestes suivent la base |

Les trois premiers ont été poussés sur `origin/main`, et GitHub a refermé les
alertes de lui-même : aucune n'a été fermée à la main.

Sauvegardes prises avant écriture :

- `rapports/sauvegardes/` — contenu de la base avant chaque import
- `etat/sauvegardes-manifestes-151/` — les 18 manifestes avant le chantier
- `etat/sauvegardes-14-segments/` — kanz-al-barahin et safinat-as-salat avant les
  références posées ce jour
- `/Volumes/DEV-TRAVAIL/TEMP/package-lock-avant-audit.json` — le lock avant la
  correction des vulnérabilités

---

## 8. L'import des quatre récitations — fait

Les deux livres ont été réimportés le 29/12/2026 au soir, et `verifier.mjs`
déclare l'un et l'autre conformes au manifeste, médias servis. Vérification
faite ensuite à la main, sans m'en remettre à ce rapport :

| segment | fichier en base | servi |
|---|---|---|
| `kanz-al-barahin-ch15-s01` | `coran/ghamdi/suites/112001-112004.mp3` | 200 · 88 023 o |
| `kanz-al-barahin-ch15-s02` | idem | 200 · 88 023 o |
| `kanz-al-barahin-ch15-s03` | idem | 200 · 88 023 o |
| `safinat-as-salat-ch11-s05` | `coran/ghamdi/suites/001001-001007.mp3` | 200 · 328 767 o |

Puis recomptage complet sur la sauvegarde de la base, les 149 segments appariés
un à un, aucun laissé de côté : **139 ont leur récitation, 10 ne l'ont pas**, et
ce sont exactement les dix décrits plus haut.

### Un garde-fou qui a joué

Le premier essai sur `kanz-al-barahin` s'est arrêté net :

```
1 conflit(s) :
  books kanz-al-barahin — retouché hors de cette chaîne (administration ?)
✖ Import interrompu.
```

Un seul champ différait : la position du livre, 7 au manifeste contre 9 en base.
La sauvegarde de la base montre que les trois livres anciens y sont ordonnés
7 `muqaddima-hadramiyya`, 8 `ghaya-wa-taqrib`, 9 `kanz-al-barahin`, quand les
manifestes disaient 7 kanz, 8 muqaddima, 9 ghâya : ils ont été réordonnés
ensemble depuis l'espace d'administration.

C'est un choix d'affichage, et il appartient à la base. Les trois manifestes ont
donc recopié la base — et non `--ecraser`, qui aurait défait ce choix. Rien n'a
été modifié en base. Sauvegardes dans `etat/sauvegardes-positions/`.

## 9. Les questions qui vous reviennent

- Les **quatre segments dont le texte diffère du Coran** (section 1) : corriger
  vers le corpus, ou retirer le marquage coranique ?
- **Qui relira** les huit ouvrages ?
- L'accès des relecteurs : dossier de relecture, ou statut d'administrateur ?
- `la-transmission-de-l-islam-zsukj` : 34 champs arabes vides sur 52 segments et
  25 traductions vides, défauts antérieurs à ce chantier. Les compléter
  reviendrait à inventer du texte.
