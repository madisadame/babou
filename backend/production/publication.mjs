#!/usr/bin/env node
//
// Montre ou cache un livre, ou l'un de ses chapitres, dans l'application.
//
//   read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY
//   node backend/production/publication.mjs <slug>                       # état actuel
//   node backend/production/publication.mjs <slug> --cacher --chapitre 8
//   node backend/production/publication.mjs <slug> --montrer --chapitre 8
//   node backend/production/publication.mjs <slug> --cacher               # le livre entier
//
// POURQUOI CET OUTIL. « chapter_segments » n'a pas de colonne « published » :
// un segment écrit dans un chapitre publié est visible du lecteur aussitôt.
// Cacher le chapitre est donc le seul moyen de retenir un contenu incomplet ou
// dont un passage n'est pas établi. L'importateur, lui, ne touche jamais à
// l'état de publication sans --publier : c'est ici, et nulle part ailleurs,
// qu'on le change à dessein.
//
// Idempotent : rejoué, il n'écrit que ce qui change et le dit.
import { cleService, lireTout, rest, gras, vert, jaune, rouge } from './commun.mjs';

const slug = process.argv[2];
const O = (n) => process.argv.includes(n);
const valeur = (n) => {
  const i = process.argv.indexOf(n);
  return i === -1 ? null : process.argv[i + 1];
};
const CACHER = O('--cacher'), MONTRER = O('--montrer');
const CHAPITRE = valeur('--chapitre');

if (!slug || slug.startsWith('--')) {
  console.error('Usage : publication.mjs <slug> [--cacher|--montrer] [--chapitre <position ou id>]');
  process.exit(2);
}
if (CACHER && MONTRER) {
  console.error(rouge('✖ --cacher et --montrer en même temps.'));
  process.exit(2);
}

const cle = cleService();
const livres = await lireTout(cle, 'books', `id=eq.${slug}`);
if (!livres.length) { console.error(rouge(`✖ livre inconnu en base : ${slug}`)); process.exit(1); }
const chapitres = (await lireTout(cle, 'chapters', `book_id=eq.${slug}`))
  .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

console.log(gras(`\nPublication — ${livres[0].title} (${slug})`));
console.log(`  livre : ${livres[0].published ? vert('VISIBLE') : jaune('caché')}`);
for (const c of chapitres) {
  console.log(`    ch${String(c.position).padStart(2)}  ${c.published ? vert('VISIBLE') : jaune('caché  ')}  ${c.title.slice(0, 44)}`);
}

if (!CACHER && !MONTRER) { console.log(jaune('\n  Lecture seule. --cacher ou --montrer pour changer.\n')); process.exit(0); }

const cible = CACHER ? false : true;
let touchees = [];

if (CHAPITRE) {
  const c = chapitres.find((x) => String(x.position) === String(CHAPITRE) || x.id === CHAPITRE);
  if (!c) { console.error(rouge(`\n✖ chapitre introuvable : ${CHAPITRE}\n`)); process.exit(1); }
  if (c.published === cible) {
    console.log(jaune(`\n  ch${c.position} est déjà ${cible ? 'visible' : 'caché'} — rien à faire.\n`));
    process.exit(0);
  }
  await rest(cle, `chapters?id=eq.${encodeURIComponent(c.id)}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ published: cible }),
  });
  touchees = [`ch${c.position} — ${c.title}`];
} else {
  if (livres[0].published === cible) {
    console.log(jaune(`\n  le livre est déjà ${cible ? 'visible' : 'caché'} — rien à faire.\n`));
    process.exit(0);
  }
  await rest(cle, `books?id=eq.${encodeURIComponent(slug)}`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ published: cible }),
  });
  touchees = [`le livre — ${livres[0].title}`];
}

// On relit la base : on ne déclare rien fait sans l'avoir vérifié.
const apres = CHAPITRE
  ? (await lireTout(cle, 'chapters', `book_id=eq.${slug}`)).find((x) => String(x.position) === String(CHAPITRE) || x.id === CHAPITRE)
  : (await lireTout(cle, 'books', `id=eq.${slug}`))[0];
if (apres.published !== cible) {
  console.error(rouge('\n✖ l’écriture n’a pas pris : la base dit encore le contraire.\n'));
  process.exit(1);
}
console.log((cible ? vert('\n✅ rendu visible : ') : vert('\n✅ caché : ')) + touchees.join(', '));
console.log('   vérifié en relisant la base\n');
