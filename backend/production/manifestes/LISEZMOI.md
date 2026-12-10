# Manifestes versionnés

**Copie de sauvegarde, pas la source de vérité.** Les manifestes de travail
vivent dans l'atelier, sur le disque externe :
`/Volumes/DEV-TRAVAIL/Developpement/Babou-Production/livres/<slug>/manifeste.json`.
C'est là que les outils lisent et écrivent. Ces fichiers-ci en sont le reflet.

## Pourquoi les verser au dépôt

Un manifeste contient beaucoup de choses **qui n'existent nulle part ailleurs** —
ni en base, ni dans l'application. Relevé le 10/12/2026 sur six livres :

| champ | segments | ce que c'est |
|---|---|---|
| `arabe_prononciation` | 187 | ce qu'on fait DIRE, distinct de ce qu'on affiche |
| `coran` / `_coran` | 77 | le marquage qui interdit la synthèse |
| `statut` | 468 | validé, à vérifier, à réécouter |
| `source` / `page` | 465 / 310 | d'où vient le texte dans le livre photographié |
| `ecoute_validee_par` / `_le` | 36 | **les validations à l'oreille du propriétaire** |
| `traduction_fr_prononciation` | 34 | idem pour le français |
| `score_audio_arabe`, `debit_…` | 393 | les mesures des prises retenues |

`exporter.mjs` sait régénérer un manifeste **depuis la base**, mais la base ne
connaît aucun de ces champs : un export les perdrait tous. Si le disque externe
lâche, ce travail est à refaire — y compris les écoutes du propriétaire.

Un mégaoctet de texte pour s'en prémunir : le reste de l'atelier (photographies,
audios, caches, WAV intermédiaires) reste sur le disque, comme le veut
`CLAUDE.md`.

## Rafraîchir la copie

Après une étape de production qui modifie un manifeste :

```bash
A=/Volumes/DEV-TRAVAIL/Developpement/Babou-Production
for f in "$A"/livres/*/manifeste.json; do
  s=$(basename "$(dirname "$f")"); [ "$s" = atelier-essai ] && continue
  cp "$f" backend/production/manifestes/"$s".json
done
```

Vérifier qu'aucun secret ne s'y est glissé avant de commiter — le disque n'est
pas chiffré, mais le dépôt est partagé :

```bash
grep -lE 'eyJ[A-Za-z0-9_-]{20,}|service_role|BEGIN [A-Z ]*PRIVATE KEY' backend/production/manifestes/*.json
```

`atelier-essai` est un bac à sable, volontairement exclu.
