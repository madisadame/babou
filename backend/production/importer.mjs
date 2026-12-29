#!/usr/bin/env node
//
// Import d'un livre de l'atelier vers Supabase. Idempotent : relancé, il ne
// crée aucun doublon et ne réécrit que ce qui a réellement changé.
//
//   read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY
//   node backend/production/importer.mjs <slug>              # simulation (rien n'est écrit)
//   node backend/production/importer.mjs <slug> --appliquer
//   node backend/production/importer.mjs <slug> --appliquer --audio
//
//   --audio      téléverse les fichiers audio et renseigne les URL
//   --publier    publie livre et chapitres (refusé si un segment attend une validation)
//   --ecraser    autorise à réécrire une ligne retouchée depuis l'espace d'administration
//   --purger     supprime les lignes de ce livre absentes du manifeste
//
// Par défaut tout arrive EN BROUILLON (published = false) : invisible des
// lecteurs, visible des seuls administrateurs. C'est la préproduction de Babou.
//
// Avant la moindre écriture, l'état actuel du livre est sauvegardé dans
// l'atelier. Les contenus retouchés en administration ne sont jamais écrasés
// sans --ecraser. Ce contrôle s'appuie sur le journal d'empreintes de
// `etat/empreintes/<slug>.json`, qui consigne pour chaque ligne écrite son
// empreinte ET les colonnes sur lesquelles elle porte : sans ces colonnes, un
// champ facultatif qui apparaît au manifeste suffirait à faire passer pour
// retouchée une ligne intacte.

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  ATELIER, URL_PROJET, BUCKET, COLONNES, cleService, entetes, lireTout, upsert, rest,
  empreinte, identiques, lireJson, ecrireJson, horodatage, gras, vert, rouge, jaune,
} from './commun.mjs';

const slug = process.argv[2];
const O = (n) => process.argv.includes(n);
const APPLIQUER = O('--appliquer'), AVEC_AUDIO = O('--audio'), PUBLIER = O('--publier');
const ECRASER = O('--ecraser'), PURGER = O('--purger');
if (!slug || slug.startsWith('--')) {
  console.error('Usage : node backend/production/importer.mjs <slug> [--appliquer] [--audio] [--publier] [--ecraser] [--purger]');
  process.exit(2);
}

const cle = cleService();
const DOSSIER = path.join(ATELIER, 'livres', slug);
const JOURNAL = path.join(ATELIER, 'etat', 'empreintes', `${slug}.json`);
const manifeste = await lireJson(path.join(DOSSIER, 'manifeste.json'));
const livre = manifeste.livre;
const chapitres = manifeste.chapitres ?? [];
if (livre.id !== slug) { console.error(`✖ livre.id « ${livre.id} » ≠ dossier « ${slug} »`); process.exit(1); }

const enAttente = chapitres.flatMap((c) => c.segments ?? []).filter((s) => s.statut !== 'valide');
if (PUBLIER) {
  if (enAttente.length) {
    console.error(rouge(`\n✖ Publication refusée : ${enAttente.length} segment(s) attendent une validation humaine.`));
    console.error(`   ${enAttente.slice(0, 5).map((s) => s.id).join(', ')}${enAttente.length > 5 ? '…' : ''}\n`);
    process.exit(1);
  }
  if (!livre.droits?.diffusion_autorisee) {
    console.error(rouge('\n✖ Publication refusée : droits.diffusion_autorisee n’est pas vrai dans le manifeste.\n'));
    process.exit(1);
  }
  // Un audio arabe dont la meilleure prise reste douteuse ne part pas en
  // production : la voix est de synthèse et le texte est religieux.
  const aReecouter = chapitres.flatMap((c) => c.segments ?? [])
    .filter((s) => s.statut_audio_arabe === 'a_reecouter');
  if (aReecouter.length) {
    console.error(rouge(`\n✖ Publication refusée : ${aReecouter.length} audio(s) arabe(s) à réécouter.`));
    for (const s of aReecouter.slice(0, 5)) {
      console.error(`   ${s.id} — correspondance ${Math.round((s.score_audio_arabe ?? 0) * 100)} %`);
    }
    console.error('   Réécoutez-les, puis retirez « statut_audio_arabe » du manifeste.\n');
    process.exit(1);
  }
}
const publie = PUBLIER;

// ------------------------------------------------- téléversement des audios
const urlPublique = (chemin) => `${URL_PROJET}/storage/v1/object/public/${BUCKET}/${chemin}`;
const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg',
                png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
let televerses = 0, deja = 0, reutilises = 0;

// Ce qui est déjà en place, avec la même taille, n'est pas renvoyé. Les
// chemins étant déterministes, un fichier inchangé est déjà à son adresse :
// le renvoyer coûterait plus de mille requêtes sur un gros livre, pour rien.
// La liste est demandée une fois par préfixe, puis gardée.
const dejaLa = new Map();
async function inventaire(prefixe) {
  if (dejaLa.has(prefixe)) return dejaLa.get(prefixe);
  const vus = new Map();
  for (let page = 0; ; page++) {
    const r = await fetch(`${URL_PROJET}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers: { apikey: cle, Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: prefixe, limit: 1000, offset: page * 1000 }),
    });
    if (!r.ok) break;              // en cas de doute, on téléverse : jamais l'inverse
    const lot = await r.json();
    for (const o of lot) vus.set(o.name, Number(o.metadata?.size ?? -1));
    if (lot.length < 1000) break;
  }
  dejaLa.set(prefixe, vus);
  return vus;
}

async function televerser(fichierLocal, chemin) {
  const octets = await readFile(fichierLocal);
  if (!octets.length) throw new Error(`fichier vide : ${fichierLocal}`);
  const coupe = chemin.lastIndexOf('/');
  const vus = await inventaire(chemin.slice(0, coupe));
  if (vus.get(chemin.slice(coupe + 1)) === octets.length) { reutilises++; return urlPublique(chemin); }
  const ext = path.extname(fichierLocal).slice(1).toLowerCase();
  const r = await fetch(`${URL_PROJET}/storage/v1/object/${BUCKET}/${chemin}`, {
    method: 'POST',
    headers: { apikey: cle, Authorization: `Bearer ${cle}`,
               'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'x-upsert': 'true' },
    body: octets,
  });
  if (!r.ok) throw new Error(`téléversement ${chemin} → ${r.status} ${await r.text()}`);
  televerses++;
  return urlPublique(chemin);
}

// Chemins déterministes, à la différence des noms aléatoires de l'espace
// d'administration : c'est ce qui rend l'import rejouable sans doublon.
const cheminAudio = (segmentId, suffixe, ext) => `audio/${slug}/${segmentId}-${suffixe}.${ext}`;

// Récitations coraniques : la bibliothèque centrale, jamais une copie. Un
// segment qui porte « coran_refs » reçoit l'adresse du fichier déjà en place
// sous coran/<récitant>/, téléversé une fois pour toute la collection par
// televerser-coran.mjs. Deux segments qui citent le même verset partagent donc
// le même fichier, et un verset cité par trois livres ne pèse qu'une fois.
const RECITANT = 'ghamdi';
const num = ([s, v]) => `${String(s).padStart(3, '0')}${String(v).padStart(3, '0')}`;
const cheminRecitation = (refs) => (refs.length === 1
  ? `coran/${RECITANT}/${num(refs[0])}.mp3`
  : `coran/${RECITANT}/suites/${num(refs[0])}-${num(refs[refs.length - 1])}.mp3`);
const cheminCouverture = (ext) => `covers/${slug}.${ext}`;

// ------------------------------------------------- état de publication réel
// La publication ne se décide jamais par accident. Ce livre peut déjà être
// publié et vivre dans l'application installée chez des lecteurs : un import
// qui écrirait published = false le ferait disparaître de leur bibliothèque.
// On relit donc l'état réel en base et on le conserve ligne par ligne. Une
// ligne nouvelle arrive en brouillon ; seul --publier change un état, et
// seulement vers « publié », après les contrôles ci-dessus.
const etatPublication = new Map();
for (const l of await lireTout(cle, 'books', `id=eq.${slug}`)) etatPublication.set(`book:${l.id}`, l.published);
for (const c of await lireTout(cle, 'chapters', `book_id=eq.${slug}`)) etatPublication.set(`chapter:${c.id}`, c.published);
const publicationDe = (type, id) => {
  if (publie) return true;
  const actuel = etatPublication.get(`${type}:${id}`);
  return actuel === undefined ? false : actuel;
};

// ------------------------------- segments incertains dans un chapitre publié
// Le refus de --publier ne suffit pas. « chapter_segments » n'a pas de colonne
// « published » : un segment écrit dans un chapitre déjà publié est visible des
// lecteurs à la seconde où il arrive, sans qu'aucun drapeau n'ait été demandé.
// Le garde-fou de --publier ne protégeait donc que l'acte de publier, pas
// l'acte d'écrire dans ce qui est déjà publié. Constaté le 08/12/2026 sur
// Irchâd al-Muslimîn : les huit chapitres en base étaient publiés, et un import
// ordinaire aurait mis en ligne quatre passages que la transcription n'a pas pu
// établir avec certitude. Pour un texte religieux, non.
const incertainsPublies = [];
for (const ch of chapitres) {
  if (!etatPublication.get(`chapter:${ch.id}`)) continue; // chapitre pas encore publié
  for (const s of ch.segments ?? []) {
    if (s.statut !== 'valide') incertainsPublies.push({ chapitre: ch.id, segment: s.id, statut: s.statut });
  }
}
if (incertainsPublies.length && APPLIQUER) {
  console.error(rouge(`\n✖ Import refusé : ${incertainsPublies.length} segment(s) incertain(s) iraient dans un chapitre DÉJÀ PUBLIÉ,`));
  console.error(rouge('  donc sous les yeux des lecteurs immédiatement.'));
  for (const x of incertainsPublies) console.error(`   ${x.segment} (statut : ${x.statut})`);
  console.error('\n  Trois issues : faire valider ces passages, les retirer du manifeste,');
  console.error('  ou dépublier leur chapitre le temps de les établir.\n');
  process.exit(1);
}

// --------------------------------------------------- construction des lignes
const lignes = { books: [], chapters: [], chapter_segments: [], questions: [], question_choices: [] };

const ligneLivre = {
  id: livre.id,
  title: livre.titre,
  description: livre.description ?? '',
  category: livre.categorie ?? '',
  position: livre.position ?? 0,
  published: publicationDe('book', livre.id),
};
if (livre.vitrine !== undefined) ligneLivre.showcase = !!livre.vitrine;
lignes.books.push(ligneLivre);

for (const ch of chapitres) {
  lignes.chapters.push({
    id: ch.id, book_id: livre.id, position: ch.position,
    title: ch.titre, description: (ch.introduction_fr ?? '').trim(),
    published: publicationDe('chapter', ch.id),
  });
  for (const s of ch.segments ?? []) {
    const r = {
      id: s.id, chapter_id: ch.id, position: s.position,
      arabic: s.arabe, translation_fr: s.traduction_fr ?? null,
      explanation_fr: (s.explication_fr ?? '').trim() || null,
    };
    if (s.traduction_shimaore) r.translation_shimaore = s.traduction_shimaore;
    if (AVEC_AUDIO) {
      // Les colonnes audio ne sont touchées qu'avec --audio : sans ce drapeau,
      // un import ne peut pas effacer une URL déjà en base.
      // Un passage coranique n'est jamais synthétisé ni recopié : il pointe
      // vers la récitation de la bibliothèque, à son unique adresse.
      r.audio_url = s.coran_refs?.length
        ? urlPublique(cheminRecitation(s.coran_refs))
        : s.audio_arabe
          ? await televerser(path.join(DOSSIER, 'audio', s.audio_arabe),
              cheminAudio(s.id, 'ar', path.extname(s.audio_arabe).slice(1).toLowerCase()))
          : null;
      r.translation_audio_fr = s.audio_fr
        ? await televerser(path.join(DOSSIER, 'audio', s.audio_fr),
            cheminAudio(s.id, 'fr', path.extname(s.audio_fr).slice(1).toLowerCase()))
        : null;
    }
    lignes.chapter_segments.push(r);
  }
  for (const q of ch.questions ?? []) {
    lignes.questions.push({
      id: q.id, chapter_id: ch.id, position: q.position, prompt_fr: q.enonce_fr,
      correct_choice_key: q.bonne_reponse, explanation_fr: (q.explication_fr ?? '').trim() || null,
    });
    (q.choix ?? []).forEach((c, i) => lignes.question_choices.push({
      id: `${q.id}-${c.cle}`, question_id: q.id, position: i + 1,
      choice_key: c.cle, text_fr: c.texte_fr,
    }));
  }
}

if (AVEC_AUDIO && livre.couverture) {
  const f = path.join(DOSSIER, livre.couverture);
  try {
    await stat(f);
    ligneLivre.cover_url = await televerser(f, cheminCouverture(path.extname(f).slice(1).toLowerCase()));
  } catch { console.log(jaune(`  ⚠ couverture introuvable : ${f}`)); }
}

// --------------------------------------------------------- état actuel en base
const idsCh = chapitres.map((c) => c.id);
const enBase = {
  books: await lireTout(cle, 'books', `id=eq.${slug}`),
  chapters: await lireTout(cle, 'chapters', `book_id=eq.${slug}`),
};
const idsChBase = [...new Set([...idsCh, ...enBase.chapters.map((c) => c.id)])];
const filtreCh = idsChBase.length ? `chapter_id=in.(${idsChBase.join(',')})` : 'chapter_id=eq.__aucun__';
enBase.chapter_segments = await lireTout(cle, 'chapter_segments', filtreCh);
enBase.questions = await lireTout(cle, 'questions', filtreCh);
const idsQ = [...new Set([...lignes.questions.map((q) => q.id), ...enBase.questions.map((q) => q.id)])];
enBase.question_choices = idsQ.length
  ? await lireTout(cle, 'question_choices', `question_id=in.(${idsQ.join(',')})`)
  : [];

const journal = await lireJson(JOURNAL).catch(() => ({ empreintes: {} }));

// --------------------------------------------------------------- comparaison
const plan = {}, conflits = [], orphelins = [];
for (const table of Object.keys(lignes)) {
  const parId = new Map(enBase[table].map((r) => [r.id, r]));
  const nouveaux = [], modifies = [], inchanges = [];
  for (const r of lignes[table]) {
    const colonnes = Object.keys(r).filter((c) => COLONNES[table].includes(c));
    const actuel = parId.get(r.id);
    if (!actuel) { nouveaux.push(r); continue; }
    if (identiques(actuel, r, colonnes)) { inchanges.push(r); continue; }
    // L'empreinte témoin se relit sur LES COLONNES QUI ONT SERVI À LA POSER,
    // jamais sur celles que le manifeste produit aujourd'hui. Un champ
    // facultatif qui apparaît — une couverture, par exemple — élargit le jeu
    // de colonnes et change l'empreinte : la ligne passerait pour retouchée
    // alors que personne n'y a touché, et le réflexe deviendrait --ecraser.
    // Un garde-fou qui crie au loup ne protège plus de rien.
    const temoin = journal.empreintes?.[`${table}:${r.id}`];
    if (temoin) {
      // Journaux d'avant le 10/12/2026 : une simple chaîne, sans ses colonnes.
      const ancien = typeof temoin === 'string';
      const attendue = ancien ? temoin : temoin.h;
      const colonnesTemoin = ancien ? colonnes : temoin.c;
      if (empreinte(actuel, colonnesTemoin) !== attendue) {
        conflits.push(`${table} ${r.id} — retouché hors de cette chaîne (administration ?)`
          + (ancien ? '  [journal ancien, sans colonnes témoins : si un champ vient'
                    + ' d\'apparaître au manifeste, comparer à la main avant --ecraser]' : ''));
      }
    }
    modifies.push(r);
  }
  plan[table] = { nouveaux, modifies, inchanges };
  const voulus = new Set(lignes[table].map((r) => r.id));
  for (const r of enBase[table]) if (!voulus.has(r.id)) orphelins.push({ table, id: r.id });
}

// ------------------------------------------------------------------- rapport
console.log(gras(`\nImport — ${livre.titre} (${slug})`));
console.log(`  base       : ${URL_PROJET}`);
console.log(`  état cible : ${publie ? vert('TOUT PUBLIÉ (--publier)') : jaune('nouvelles lignes en brouillon, existant inchangé')}`);
console.log(`  audios     : ${AVEC_AUDIO ? 'téléversés' : 'non touchés (--audio absent)'}`);
const dejaPubliees = [...etatPublication.values()].filter(Boolean).length;
console.log(`  publication: ${publie ? 'TOUT publié (--publier)' : `état conservé (${dejaPubliees} ligne(s) déjà publiée(s) en base, les nouvelles restent en brouillon)`}`);
if (enAttente.length) console.log(jaune(`  ${enAttente.length} segment(s) en attente de validation humaine`));
if (incertainsPublies.length) {
  console.log(rouge(`  dont ${incertainsPublies.length} dans un chapitre DÉJÀ PUBLIÉ — l'import les refusera`));
}
console.log('');
for (const [table, p] of Object.entries(plan)) {
  console.log(`  ${table.padEnd(18)} +${String(p.nouveaux.length).padStart(4)} nouveau(x)` +
    `  ~${String(p.modifies.length).padStart(4)} modifié(s)  =${String(p.inchanges.length).padStart(4)} inchangé(s)`);
}
if (orphelins.length) {
  console.log(jaune(`\n  ${orphelins.length} ligne(s) en base absente(s) du manifeste :`));
  for (const o of orphelins.slice(0, 10)) console.log(jaune(`    ${o.table} ${o.id}`));
  if (orphelins.length > 10) console.log(jaune(`    … et ${orphelins.length - 10} autre(s)`));
  console.log(jaune(PURGER ? '    → seront supprimées (--purger)' : '    → conservées. --purger pour les supprimer.'));
}
if (conflits.length) {
  console.log(rouge(`\n  ${conflits.length} conflit(s) :`));
  for (const c of conflits) console.log(rouge(`    ${c}`));
  if (!ECRASER) {
    console.log(rouge('\n✖ Import interrompu. Ces lignes ont changé en base depuis le dernier import.'));
    console.log('   Reportez la correction dans le manifeste, ou relancez avec --ecraser.\n');
    process.exit(1);
  }
  console.log(jaune('    → écrasées (--ecraser)'));
}

const aEcrire = Object.values(plan).reduce((n, p) => n + p.nouveaux.length + p.modifies.length, 0);
if (!APPLIQUER) {
  console.log(jaune(`\n⏸  Simulation. ${aEcrire} ligne(s) seraient écrites. Relancer avec --appliquer.\n`));
  process.exit(0);
}
if (!aEcrire && !orphelins.length) { console.log(vert('\n✅ Base déjà conforme au manifeste. Rien à écrire.\n')); process.exit(0); }

// ---------------------------------------------------------- sauvegarde puis écriture
const ts = horodatage();
const sauvegarde = path.join(ATELIER, 'rapports', 'sauvegardes', `${slug}-${ts}.json`);
await ecrireJson(sauvegarde, { date: new Date().toISOString(), base: URL_PROJET, livre: slug, avant: enBase });
console.log(`\n  sauvegarde de l'état actuel : ${sauvegarde}`);

const ORDRE = ['books', 'chapters', 'chapter_segments', 'questions', 'question_choices'];
for (const table of ORDRE) {
  const lot = [...plan[table].nouveaux, ...plan[table].modifies];
  if (!lot.length) continue;
  // PostgREST exige que TOUTES les lignes d'un même envoi portent exactement
  // les mêmes clés : sinon « PGRST102 : All object keys must match », et aucune
  // ligne ne passe. Or certaines colonnes ne sont posées que si le manifeste
  // les renseigne — « translation_shimaore ». Mesuré le 10/12/2026 sur
  // « Introduction au fiqh » : un seul segment sur dix-neuf avait sa traduction
  // shimaore, et l'import des dix-neuf a échoué en bloc.
  //
  // On groupe donc par jeu de clés au lieu d'uniformiser. Uniformiser voudrait
  // écrire « translation_shimaore: null » sur les dix-huit autres, c'est-à-dire
  // EFFACER une traduction shimaore saisie par l'administration — exactement ce
  // que l'absence de colonne est censée empêcher, comme pour les colonnes audio
  // sans --audio.
  const parCles = new Map();
  for (const l of lot) {
    const signature = Object.keys(l).sort().join('|');
    if (!parCles.has(signature)) parCles.set(signature, []);
    parCles.get(signature).push(l);
  }
  for (const groupe of parCles.values()) {
    for (let i = 0; i < groupe.length; i += 200) await upsert(cle, table, groupe.slice(i, i + 200));
  }
  console.log(`  ${table} : ${lot.length} ligne(s) écrite(s)`
    + (parCles.size > 1 ? ` (${parCles.size} jeux de colonnes)` : ''));
}

if (PURGER && orphelins.length) {
  for (const table of [...ORDRE].reverse()) {
    const ids = orphelins.filter((o) => o.table === table).map((o) => o.id);
    if (!ids.length) continue;
    await rest(cle, `${table}?id=in.(${ids.join(',')})`, { method: 'DELETE' });
    console.log(`  ${table} : ${ids.length} ligne(s) supprimée(s)`);
  }
}

// Empreintes de ce qui vient d'être écrit : base du contrôle anti-écrasement.
const empreintes = {};
for (const table of ORDRE) {
  for (const r of lignes[table]) {
    const colonnes = Object.keys(r).filter((c) => COLONNES[table].includes(c));
    empreintes[`${table}:${r.id}`] = { h: empreinte(r, colonnes), c: colonnes };
  }
}
// version 2 : chaque empreinte consigne les colonnes sur lesquelles elle porte.
await ecrireJson(JOURNAL, { version: 2, livre: slug, date: new Date().toISOString(), base: URL_PROJET, publie, empreintes });

console.log(vert(`\n✅ Import terminé.`));
console.log(`   ${aEcrire} ligne(s) écrite(s) · ${televerses} fichier(s) téléversé(s)`
  + (reutilises ? ` · ${reutilises} déjà en place, non renvoyé(s)` : '')
  + (deja ? ` · ${deja} déjà présent(s)` : ''));
// Dire la vérité sur ce que les lecteurs voient, et non ce que les drapeaux
// demandaient. Sans --publier, ce message annonçait « Contenu en BROUILLON —
// visible des seuls administrateurs » même quand le livre était DÉJÀ publié et
// que l'import venait d'écrire sous les yeux des lecteurs. Mesuré le
// 10/12/2026 sur les trois premiers livres, publiés de longue date : l'import
// de leurs 49 audios les a rendus audibles sur-le-champ, et annonçait le
// contraire. Un rapport faux est pire que pas de rapport, et celui-ci porte
// sur la seule chose qu'on ne peut pas reprendre : ce qui est déjà vu.
if (publie) console.log('   Contenu PUBLIÉ');
else if (dejaPubliees) console.log(jaune(`   Écrit dans du contenu DÉJÀ PUBLIÉ (${dejaPubliees} ligne(s))`
  + ' — visible des lecteurs immédiatement. Les lignes NOUVELLES, elles, sont en brouillon.'));
else console.log('   Contenu en BROUILLON — visible des seuls administrateurs');
console.log(`   Contrôle : node backend/production/verifier.mjs ${slug}\n`);
