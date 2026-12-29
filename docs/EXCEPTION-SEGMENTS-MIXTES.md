# Les dix segments coraniques sans récitation — exception documentée

Kanz al-Barâhîn, 30 décembre 2026. Les textes de l'auteur n'ont pas été
touchés, et aucune récitation n'a été rattachée à un texte qui ne lui
correspond pas.

## A. Quatre segments dont le texte diffère du Coran

| segment | le manifeste écrit | le corpus Tanzil donne |
|---|---|---|
| `ch02-s02` | `هَدَاهُمُ اللهُ` | `هَدَى ٱللَّهُ` (6:90) |
| `ch02-s05` | `أُولٰئِكَ الَّذِينَ يُسَارِعُونَ` | `أُو۟لَـٰٓئِكَ يُسَـٰرِعُونَ` (23:61) |
| `ch02-s08` | `وَآتَيْنَاهُ مِنْ لَدُنَّا عِلْمًا` | `وَعَلَّمْنَـٰهُ مِن لَّدُنَّا عِلْمًا` (18:65) |
| `ch33-s06` | `نَفْعًا وَلَا ضَرًّا` | `ضَرًّا وَلَا نَفْعًا` (10:49) |

**Aucune récitation ne leur est rattachée**, conformément à la consigne : la
voix dirait un texte différent de celui qui s'affiche. Ce ne sont pas des
divergences de graphie — les quatre portent sur les mots eux-mêmes, leur ordre
ou le verbe employé. Corriger le texte vers le corpus, ou retirer le marquage
coranique, est une décision éditoriale qui revient au propriétaire. Elle n'a
pas été prise ici.

## B. Six segments mêlant citation et commentaire

L'auteur délimite ses citations par les guillemets coraniques `﴿ ﴾`. Elles ont
donc pu être extraites et identifiées une à une au corpus Tanzil, sans toucher
au texte. Les dix-huit citations de ces six segments ont toutes été localisées.

| segment | citations | versets | couverture | contigus ? |
|---|---|---|---|---|
| `ch75-s06` | 4 | 59:10 · 47:19 · 17:24 · 17:82 | 81 % | non |
| `ch75-s08` | 1 | 33:56 | **21 %** | oui |
| `ch76-s01` | 5 | 94:4 · 9:128 · 33:45-46 · 33:56 · 22:32 | 60 % | non |
| `ch76-s07` | 3 | 40:60 · 7:56 · 2:186 | 49 % | non |
| `ch78-s06` | 2 | 17:81 · 18:29 | 81 % | non |
| `ch78-s08` | 2 | 33:57 · 4:115 | 61 % | non |

Ce relevé est consigné dans le manifeste, segment par segment, sous
`_citations_coraniques`. Ce champ **n'atteint jamais la base** : l'importateur
n'écrit que les colonnes réelles d'une liste blanche, et il a été vérifié que
le manifeste reste conforme après l'ajout.

### Pourquoi la récitation n'est pas rattachée

**Cinq segments sur six citent des versets qui ne se suivent pas.** Babou tient
un seul fichier audio arabe par segment, dans la colonne `audio_url`. Un fichier
unique ne peut donc restituer que des versets contigus. Pour `ch76-s01`, il
faudrait enchaîner 94:4, 9:128, 33:45-46, 33:56 et 22:32 : cinq passages de cinq
sourates, séparés dans le livre par le commentaire de l'auteur. Les enchaîner
dans un seul fichier les ferait entendre comme une suite continue, ce qu'ils ne
sont pas.

**Le sixième, `ch75-s08`, ne cite qu'un verset contigu, 33:56.** Un fichier
unique serait techniquement possible. Mais la citation ne représente que **21 %
du segment** : les 79 % restants sont le commentaire de l'auteur sur la portée
de ce verset. Poser la récitation ferait entendre le Coran sur un écran occupé
surtout par de la prose humaine.

### Ce qu'il faudrait pour aller plus loin

Rattacher les récitations verset par verset demanderait une colonne par
citation, ou une table de citations liée aux segments, puis un lecteur capable
d'afficher plusieurs boutons d'écoute dans un même segment et de les situer dans
le texte. Cela touche le schéma de la base, l'importateur, le contrôleur et
l'écran de lecture — pour six segments sur 3 270, dans une application en cours
de publication.

**C'est une modification structurelle disproportionnée**, et elle n'a pas été
faite. L'alternative, découper chacun de ces six segments en segments plus
petits, reviendrait à redécouper le livre de l'auteur : elle déplacerait les
positions, les ancrages de progression et les QCM qui s'y rattachent, et
changerait la façon dont le texte se présente au lecteur.

### Si le propriétaire veut trancher plus tard

Trois voies, par coût croissant :

1. **Laisser ainsi.** Les six segments s'affichent avec leur texte complet et
   leur traduction ; seul l'audio arabe manque. Le lecteur n'est privé d'aucun
   contenu écrit.
2. **Lire ces six segments par la voix de synthèse arabe**, commentaire compris.
   À écarter : la synthèse dirait alors des versets, ce que la règle du projet
   interdit — `coran: true` refuse précisément cela.
3. **Développer le support de plusieurs citations par segment.** La donnée est
   déjà prête : `_citations_coraniques` porte les références exactes, et les
   fichiers de récitation existent tous dans la bibliothèque Al-Ghamdi. Ce qui
   manque est côté base et application, pas côté contenu.
