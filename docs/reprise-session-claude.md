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
