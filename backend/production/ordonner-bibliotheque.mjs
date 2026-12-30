#!/usr/bin/env node
//
// Aligne l'ordre d'affichage des livres en base sur l'ordre des manifestes.
//
//   read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY
//   node backend/production/ordonner-bibliotheque.mjs            # lecture seule
//   node backend/production/ordonner-bibliotheque.mjs --appliquer
//   node backend/production/ordonner-bibliotheque.mjs --appliquer --titres
//
// POURQUOI CET OUTIL. L'application trie par « books.position » et rien
// d'autre : `.from('books').select('*, chapters(count)').order('position')`.
// L'ordre est donc le même sur iOS, Android et le web par construction, et il
// se change sans toucher au code ni reconstruire l'application.
//
// « importer.mjs » écrit « position » d'après le manifeste. Base et manifestes
// doivent donc porter le même ordre, sinon un réimport défait la réorganisation.
// C'est le manifeste qui fait foi ici, et c'est le seul endroit où cet outil
// prend l'ordre : il ne contient aucune liste de son cru.
//
// CE QU'IL NE TOUCHE JAMAIS : les identifiants, les chapitres, les segments,
// les questions, les audios, « published », « cover_url », les droits d'accès,
// les marque-pages et la progression. Il écrit « position », et « title » pour
// les seuls libellés listés dans NORMALISATION, avec --titres.
//
// Idempotent : rejoué, il n'écrit que ce qui change et le dit.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleService, lireTout, rest, gras, vert, jaune, rouge } from './commun.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const MANIFESTES = path.join(ICI, 'manifestes');

// Harmonisation typographique des titres : guillemets français, tiret cadratin,
// pas de point final. Les mots du titre d'origine ne sont pas touchés.
const NORMALISATION = {
  'madhahib-nwkar': 'Introduction au fiqh — Coran, Sunna, Madhâhib, Fiqh',
  'babou-irchad-al-muslimin-le-guide-des-mu-owef8':
    '« Babou » — Irchâd al-Muslimîn — Le guide des musulmans',
};

const O = (n) => process.argv.includes(n);
const APPLIQUER = O('--appliquer');
const TITRES = O('--titres');

// 1. L'ordre voulu, lu dans les manifestes.
const voulu = new Map();
for (const f of fs.readdirSync(MANIFESTES).filter((n) => n.endsWith('.json')).sort()) {
  let d;
  try { d = JSON.parse(fs.readFileSync(path.join(MANIFESTES, f), 'utf8')); }
  catch { continue; }
  const l = d?.livre;
  if (!l?.id || typeof l.position !== 'number') continue;
  if (voulu.has(l.id)) {
    console.error(rouge(`✖ deux manifestes pour ${l.id}`));
    process.exit(1);
  }
  voulu.set(l.id, { position: l.position, titre: l.titre ?? '' });
}

const positions = [...voulu.values()].map((v) => v.position);
if (new Set(positions).size !== positions.length) {
  console.error(rouge('✖ positions en double dans les manifestes — rien n\'a été écrit.'));
  process.exit(1);
}

// 2. L'état de la base.
const cle = cleService();
const livres = (await lireTout(cle, 'books', 'id=not.is.null'))
  .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

const enBase = new Set(livres.map((l) => l.id));
const absents = [...voulu.keys()].filter((id) => !enBase.has(id));
const orphelins = livres.filter((l) => !voulu.has(l.id)).map((l) => l.id);
if (absents.length) {
  console.error(rouge(`✖ manifeste sans livre en base : ${absents.join(', ')}`));
  process.exit(1);
}
if (orphelins.length) {
  console.error(jaune(`  livres en base sans manifeste, laissés tels quels : ${orphelins.join(', ')}`));
}

// 3. Le plan.
const plan = [];
for (const l of livres) {
  const v = voulu.get(l.id);
  if (!v) continue;
  const titreVoulu = TITRES ? NORMALISATION[l.id] : undefined;
  plan.push({
    id: l.id,
    de: l.position,
    vers: v.position,
    titre: l.title,
    titreVers: titreVoulu && titreVoulu !== l.title ? titreVoulu : null,
    publie: l.published,
  });
}
plan.sort((a, b) => a.vers - b.vers);

console.log(gras('\nOrdre de la bibliothèque — base vs manifestes\n'));
console.log('  pos  ←  base   publié   livre');
for (const p of plan) {
  const bouge = p.de !== p.vers;
  console.log(
    `  ${String(p.vers).padStart(3)}  ←  ${String(p.de).padStart(4)}   ` +
    `${p.publie ? vert('oui   ') : jaune('non   ')}  ` +
    `${bouge ? gras(p.titre.slice(0, 48)) : p.titre.slice(0, 48)}`
  );
  if (p.titreVers) console.log(`              titre → ${p.titreVers}`);
}

const aBouger = plan.filter((p) => p.de !== p.vers);
const aRenommer = plan.filter((p) => p.titreVers);
console.log(
  `\n  ${aBouger.length} position(s) à changer, ${aRenommer.length} titre(s) à harmoniser.`
);
if (!TITRES && Object.keys(NORMALISATION).length) {
  console.log(jaune('  (--titres pour harmoniser aussi les libellés)'));
}

if (!aBouger.length && !aRenommer.length) {
  console.log(vert('\n  La base est déjà à jour — rien à faire.\n'));
  process.exit(0);
}
if (!APPLIQUER) {
  console.log(jaune('\n  Lecture seule. --appliquer pour écrire.\n'));
  process.exit(0);
}

// 4. L'écriture, une ligne à la fois, « position » et « title » seulement.
let ecrites = 0;
for (const p of [...aBouger, ...aRenommer.filter((x) => !aBouger.includes(x))]) {
  const corps = {};
  if (p.de !== p.vers) corps.position = p.vers;
  if (p.titreVers) corps.title = p.titreVers;
  await rest(cle, `books?id=eq.${encodeURIComponent(p.id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify(corps),
  });
  ecrites += 1;
  console.log(`  écrit  ${p.id} ${JSON.stringify(corps)}`);
}

// 5. Relecture : la base doit rendre exactement l'ordre voulu.
const apres = (await lireTout(cle, 'books', 'id=not.is.null'))
  .filter((l) => voulu.has(l.id))
  .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
const attendu = [...voulu.entries()].sort((a, b) => a[1].position - b[1].position).map(([id]) => id);
const obtenu = apres.map((l) => l.id);
const conforme = JSON.stringify(attendu) === JSON.stringify(obtenu);

console.log(
  conforme
    ? vert(`\n  ${ecrites} ligne(s) écrite(s). Relu en base : l'ordre des ${obtenu.length} livres est conforme.\n`)
    : rouge(`\n  ✖ Relu en base, l'ordre ne correspond pas au voulu.\n    attendu : ${attendu.join(' ')}\n    obtenu  : ${obtenu.join(' ')}\n`)
);
process.exit(conforme ? 0 : 1);
