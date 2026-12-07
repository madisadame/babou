#!/usr/bin/env node
//
// Contrôle d'un livre APRÈS import : la base est relue et comparée au
// manifeste, et chaque média est réellement demandé au serveur. Un import qui
// ne s'est pas plaint ne prouve rien ; ce script est la preuve.
//
//   read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY
//   node backend/production/verifier.mjs <slug>
//   node backend/production/verifier.mjs <slug> --anon   # vérifie aussi ce que voit un lecteur

import path from 'node:path';
import { readFile } from 'node:fs/promises';
import {
  ATELIER, URL_PROJET, cleService, lireTout,
  lireJson, ecrireJson, horodatage, gras, vert, rouge, jaune,
} from './commun.mjs';

const slug = process.argv[2];
const AVEC_ANON = process.argv.includes('--anon');
if (!slug || slug.startsWith('--')) {
  console.error('Usage : node backend/production/verifier.mjs <slug> [--anon]');
  process.exit(2);
}

const cle = cleService();
const DOSSIER = path.join(ATELIER, 'livres', slug);
const manifeste = await lireJson(path.join(DOSSIER, 'manifeste.json'));
const livre = manifeste.livre;
const chapitres = manifeste.chapitres ?? [];

const ecarts = [];
const notes = [];

const [bk] = await lireTout(cle, 'books', `id=eq.${slug}`);
if (!bk) { console.error(rouge(`\n✖ Livre « ${slug} » absent de la base.\n`)); process.exit(1); }

const verifier = (ou, attendu, trouve, champ) => {
  if ((attendu ?? null) !== (trouve ?? null)) {
    ecarts.push(`${ou} · ${champ} : attendu ${JSON.stringify(attendu)}, trouvé ${JSON.stringify(trouve)}`);
  }
};

verifier('livre', livre.titre, bk.title, 'title');
verifier('livre', livre.categorie ?? '', bk.category, 'category');

const chBase = await lireTout(cle, 'chapters', `book_id=eq.${slug}`);
const chParId = new Map(chBase.map((c) => [c.id, c]));
if (chBase.length !== chapitres.length) {
  ecarts.push(`chapitres : ${chapitres.length} au manifeste, ${chBase.length} en base`);
}

const ids = chapitres.map((c) => c.id);
const filtre = ids.length ? `chapter_id=in.(${ids.join(',')})` : 'chapter_id=eq.__aucun__';
const segBase = await lireTout(cle, 'chapter_segments', filtre);
const segParId = new Map(segBase.map((s) => [s.id, s]));
const qBase = await lireTout(cle, 'questions', filtre);
const qParId = new Map(qBase.map((q) => [q.id, q]));
const idsQ = qBase.map((q) => q.id);
const chxBase = idsQ.length ? await lireTout(cle, 'question_choices', `question_id=in.(${idsQ.join(',')})`) : [];
const chxParQ = new Map();
for (const c of chxBase) {
  if (!chxParQ.has(c.question_id)) chxParQ.set(c.question_id, []);
  chxParQ.get(c.question_id).push(c);
}

const medias = new Set();
let nbSeg = 0, nbQ = 0, nbAudioAr = 0, nbAudioFr = 0;

for (const ch of chapitres) {
  const ou = `chapitre ${ch.id}`;
  const c = chParId.get(ch.id);
  if (!c) { ecarts.push(`${ou} : absent de la base`); continue; }
  verifier(ou, ch.titre, c.title, 'title');
  verifier(ou, (ch.introduction_fr ?? '').trim(), c.description, 'description (introduction)');
  verifier(ou, ch.position, c.position, 'position');
  if (c.book_id !== slug) ecarts.push(`${ou} : rattaché à « ${c.book_id} »`);

  // L'ordre d'affichage est celui des positions : on vérifie qu'il est sans trou.
  const posSeg = (ch.segments ?? []).map((s) => s.position).sort((a, b) => a - b);
  if (posSeg.some((p, i) => p !== i + 1)) notes.push(`${ou} : positions de segments non contiguës`);

  for (const s of ch.segments ?? []) {
    nbSeg++;
    const os = `${ou} / segment ${s.id}`;
    const r = segParId.get(s.id);
    if (!r) { ecarts.push(`${os} : absent de la base`); continue; }
    verifier(os, s.arabe, r.arabic, 'arabic');
    verifier(os, s.traduction_fr ?? null, r.translation_fr, 'translation_fr');
    verifier(os, s.position, r.position, 'position');
    if (r.chapter_id !== ch.id) ecarts.push(`${os} : rattaché à « ${r.chapter_id} »`);
    if (r.audio_url) { nbAudioAr++; medias.add(r.audio_url); }
    else if (s.audio_arabe) notes.push(`${os} : audio arabe produit mais aucune URL en base`);
    if (r.translation_audio_fr) { nbAudioFr++; medias.add(r.translation_audio_fr); }
    else if (s.audio_fr) notes.push(`${os} : audio français produit mais aucune URL en base`);
  }

  for (const q of ch.questions ?? []) {
    nbQ++;
    const oq = `${ou} / question ${q.id}`;
    const r = qParId.get(q.id);
    if (!r) { ecarts.push(`${oq} : absente de la base`); continue; }
    verifier(oq, q.enonce_fr, r.prompt_fr, 'prompt_fr');
    verifier(oq, q.bonne_reponse, r.correct_choice_key, 'correct_choice_key');
    const choix = chxParQ.get(q.id) ?? [];
    if (choix.length !== 3) ecarts.push(`${oq} : ${choix.length} proposition(s) en base, 3 attendues`);
    const cles = choix.map((c) => c.choice_key);
    if (!cles.includes(r.correct_choice_key)) {
      ecarts.push(`${oq} : bonne réponse « ${r.correct_choice_key} » sans proposition correspondante`);
    }
    if (new Set(cles).size !== cles.length) ecarts.push(`${oq} : clés de proposition en double en base`);
  }
}
if (bk.cover_url) medias.add(bk.cover_url);

// --------------------------------------------------- les médias sont-ils servis ?
let mediasOk = 0;
for (const url of medias) {
  try {
    const r = await fetch(url, { method: 'HEAD' });
    const taille = Number(r.headers.get('content-length') ?? 0);
    if (!r.ok) ecarts.push(`média inaccessible (${r.status}) : ${url}`);
    else if (taille > 0 && taille < 2048) ecarts.push(`média suspect (${taille} octets) : ${url}`);
    else mediasOk++;
  } catch (e) {
    ecarts.push(`média injoignable : ${url} (${e.message})`);
  }
}

// ------------------------------------------- ce que voit un lecteur non abonné
let vuAnon = null;
if (AVEC_ANON) {
  const env = await readFile(path.join(import.meta.dirname, '..', '..', 'apps', 'mobile', '.env'), 'utf8').catch(() => '');
  const anon = /EXPO_PUBLIC_SUPABASE_ANON_KEY=(.+)/.exec(env)?.[1]?.trim();
  if (!anon) notes.push('--anon : clé publique introuvable dans apps/mobile/.env');
  else {
    const r = await fetch(`${URL_PROJET}/rest/v1/books?id=eq.${slug}&select=id,published,showcase`, {
      headers: { apikey: anon },
    });
    vuAnon = (await r.json()).length > 0;
    notes.push(vuAnon
      ? `lecteur sans compte : ce livre lui est VISIBLE (published=${bk.published}, showcase=${bk.showcase})`
      : `lecteur sans compte : ce livre lui est invisible (attendu pour un brouillon ou un livre payant)`);
  }
}

const rapport = {
  livre: slug, titre: bk.title, date: new Date().toISOString(), base: URL_PROJET,
  publie: bk.published, vitrine: bk.showcase,
  chapitres: chBase.length, segments: nbSeg, questions: nbQ,
  audios_arabes: nbAudioAr, audios_francais: nbAudioFr,
  medias_servis: `${mediasOk}/${medias.size}`,
  visible_sans_compte: vuAnon, ecarts, notes,
  verdict: ecarts.length ? 'ÉCARTS' : 'CONFORME',
};
const fichier = path.join(DOSSIER, 'rapports', `verification-${horodatage()}.json`);
await ecrireJson(fichier, rapport);

console.log(gras(`\nVérification après import — ${bk.title}`));
console.log(`  base       : ${URL_PROJET}`);
console.log(`  état       : ${bk.published ? vert('publié') : jaune('brouillon')}${bk.showcase ? ' · vitrine' : ''}`);
console.log(`  contenu    : ${chBase.length} chapitre(s) · ${nbSeg} segment(s) · ${nbQ} question(s)`);
console.log(`  audios     : ${nbAudioAr} arabe(s) · ${nbAudioFr} français`);
console.log(`  médias     : ${mediasOk}/${medias.size} réellement servis par le serveur`);
for (const n of notes) console.log(jaune(`  ⚠ ${n}`));
for (const e of ecarts) console.log(rouge(`  ✖ ${e}`));
console.log(ecarts.length ? rouge(`\n✖ ${ecarts.length} écart(s) entre le manifeste et la base.`)
  : vert('\n✅ Base conforme au manifeste, médias servis.'));
console.log(`  rapport : ${fichier}\n`);
process.exit(ecarts.length ? 1 : 0);
