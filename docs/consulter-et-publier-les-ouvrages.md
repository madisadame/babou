# Consulter les ouvrages en brouillon, et les publier

Dix des dix-sept livres de Babou sont en brouillon : les huit ouvrages
coraniques et les deux matns anciens. Ce document dit comment les consulter
avant publication, et comment les publier ensuite, sans développement nouveau.

## 1. Les consulter depuis votre compte administrateur

Rien à installer, rien à activer : l'accès existe déjà.

1. Ouvrir Babou, aller dans **Réglages → Se connecter**, et se connecter avec le
   compte administrateur.
2. Revenir à la **Bibliothèque**. Les dix brouillons y apparaissent, mêlés aux
   sept livres publics, à leur position : les deux matns en 7 et 8, les huit
   ouvrages coraniques de 20 à 27.
3. Les ouvrir et s'en servir comme de n'importe quel livre : chapitres, texte
   arabe et traduction, récitation, traduction lue, questions, progression,
   marque-pages et reprise de lecture fonctionnent à l'identique. Rien n'est
   bridé pour un brouillon.

**Pourquoi cela marche.** Les cinq tables de contenu portent la même règle,
posée dans `backend/2026-08-06-content-access.sql` :

```sql
create policy "public read books" on public.books for select
  using (
    (select public.is_admin())
    or (published and (showcase or (select public.has_content_access())))
  );
```

`is_admin()` vient en premier : un administrateur lit tout, publié ou non.
`chapters`, `chapter_segments`, `questions` et `question_choices` suivent la
même forme. Et l'application ne filtre jamais sur `published` elle-même — elle
demande les livres et laisse la base décider :

```ts
.from('books').select('*, chapters(count)').order('position')
```

C'est pour cela qu'aucun développement n'est nécessaire.

**Qui est administrateur** se lit dans la table `public.admins`, et se gère dans
l'application même : **Réglages → Administration → Administrateurs**.

### Et les relecteurs ?

L'architecture ne connaît qu'un rôle : administrateur. Il donne la lecture des
brouillons, mais aussi **le droit de modifier tout le contenu**. Il n'existe pas
de palier « lecture seule des brouillons ».

Pour une relecture religieuse, le dossier HTML est donc la voie recommandée :
il donne le même contenu, textes, audios et QCM compris, sans aucun droit sur
la base. Voir `etat/` dans l'atelier, dossier `relecture/`.

## 2. Les publier, après validation religieuse

### Avant de publier

- La relecture a réellement eu lieu, par une personne qualifiée.
- Le manifeste porte le résultat : `validation_religieuse`, avec le nom du
  relecteur et la date. **Ce champ ne se remplit qu'après une relecture réelle.**
  Les huit ouvrages portent `non_validee` et doivent le garder tant que ce n'est
  pas le cas.
- L'attribution Tanzil est dans l'application. C'est fait depuis le 30/12/2026,
  mais elle n'atteint les lecteurs qu'avec un nouveau build : la version
  actuellement distribuée ne la porte pas encore.

### Publier un ouvrage

Depuis le shell où la clé de service est exportée, un livre à la fois :

```
node backend/production/publication.mjs creation-univers --montrer
```

L'outil est idempotent : rejoué, il n'écrit que ce qui change et le dit. Sans
argument d'action, il affiche l'état actuel du livre et de ses chapitres :

```
node backend/production/publication.mjs creation-univers
```

Pour retenir un seul chapitre dont un passage n'est pas établi, sans cacher tout
le livre :

```
node backend/production/publication.mjs creation-univers --cacher --chapitre 8
```

C'est le seul moyen de retenir un contenu incomplet : `chapter_segments` n'a pas
de colonne `published`, donc un segment écrit dans un chapitre publié est visible
aussitôt.

### Revenir en arrière

```
node backend/production/publication.mjs creation-univers --cacher
```

Le livre redevient invisible des lecteurs, et reste visible des administrateurs.
Aucun contenu n'est supprimé.

### Les huit identifiants

```
creation-univers        histoires-des-prophetes   enseignements-du-coran
histoires-du-coran      djinns-et-iblis           invocations-du-coran
les-beaux-noms-d-allah  la-vie-apres-la-mort
```

Et les deux matns : `muqaddima-hadramiyya`, `ghaya-wa-taqrib`.

### Ce que la publication ne fait pas

Elle ne soumet rien à l'App Store ni à Google Play. Les contenus viennent du
serveur : un livre publié apparaît dans les applications déjà installées, sans
mise à jour. Une nouvelle soumission n'est nécessaire que pour un changement de
l'application elle-même — l'attribution Tanzil, par exemple.
