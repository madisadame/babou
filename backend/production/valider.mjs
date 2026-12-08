#!/usr/bin/env node
//
// Contrôle qualité d'un manifeste de livre, AVANT tout import. Aucun accès
// réseau : rien ne touche la base. Sortie 1 s'il reste une anomalie bloquante.
//
//   node backend/production/valider.mjs <slug-du-livre>
//   node backend/production/valider.mjs <slug> --audio    # vérifie aussi les fichiers audio
//
// Le manifeste est lu dans l'atelier :
//   /Volumes/DEV-TRAVAIL/Developpement/Babou-Production/livres/<slug>/manifeste.json

import { stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { ATELIER, lireJson, ecrireJson, horodatage, gras, vert, rouge, jaune } from './commun.mjs';

const execF = promisify(execFile);
const slug = process.argv[2];
const AVEC_AUDIO = process.argv.includes('--audio');
if (!slug || slug.startsWith('--')) {
  console.error('Usage : node backend/production/valider.mjs <slug-du-livre> [--audio]');
  process.exit(2);
}

const DOSSIER = path.join(ATELIER, 'livres', slug);
const erreurs = [];
const avertissements = [];
const err = (m) => erreurs.push(m);
const avt = (m) => avertissements.push(m);

const FORME_ID = /^[a-z0-9][a-z0-9-]*$/;
const ARABE = /[؀-ۿ]/;
const LATIN = /[A-Za-z]/;
const DIACRITIQUES = /[ً-ْٰٓ-ٕ]/g;

const manifeste = await lireJson(path.join(DOSSIER, 'manifeste.json'));
const livre = manifeste.livre ?? {};
const chapitres = manifeste.chapitres ?? [];

// ---------------------------------------------------------------- le livre
for (const champ of ['id', 'titre', 'titre_arabe', 'categorie', 'description', 'droits']) {
  if (!livre[champ]) err(`livre : champ « ${champ} » manquant`);
}
if (livre.id && !FORME_ID.test(livre.id)) err(`livre : id « ${livre.id} » hors forme (a-z, 0-9, tirets)`);
if (livre.id && livre.id !== slug) err(`livre : id « ${livre.id} » ≠ dossier « ${slug} »`);
if (livre.droits && !livre.droits.diffusion_autorisee) {
  avt('livre : droits.diffusion_autorisee n’est pas vrai — publication interdite tant que ce point n’est pas tranché');
}
if (!livre.auteur) avt('livre : auteur non renseigné');
if (!livre.couverture) avt('livre : aucune couverture');
if (!chapitres.length) err('livre : aucun chapitre');

// ------------------------------------------------- unicité et ordonnancement
const vus = new Map();
const unique = (type, id, ou) => {
  if (!id) return err(`${ou} : id manquant`);
  if (!FORME_ID.test(id)) err(`${ou} : id « ${id} » hors forme (a-z, 0-9, tirets)`);
  if (vus.has(id)) err(`${ou} : id « ${id} » déjà utilisé par ${vus.get(id)}`);
  else vus.set(id, `${type} ${ou}`);
};
const positions = (liste, ou) => {
  const p = liste.map((x) => x.position);
  if (p.some((x) => !Number.isInteger(x) || x < 1)) return err(`${ou} : positions non entières ou < 1`);
  if (new Set(p).size !== p.length) err(`${ou} : positions en double`);
  const attendu = [...p].sort((a, b) => a - b);
  if (p.join() !== attendu.join()) err(`${ou} : positions dans le désordre`);
  if (attendu[0] !== 1 || attendu.at(-1) !== attendu.length) {
    avt(`${ou} : positions non contiguës de 1 à ${attendu.length} (${attendu.join(', ')})`);
  }
};

unique('livre', livre.id, 'livre');
positions(chapitres, 'chapitres');

let nbSegments = 0, nbTraductions = 0, nbQuestions = 0, nbAVerifier = 0, nbExplications = 0;
const audiosAttendus = [];

for (const ch of chapitres) {
  const ou = `chapitre ${ch.id ?? '?'}`;
  unique('chapitre', ch.id, ou);
  if (!ch.titre) err(`${ou} : titre manquant`);

  // Introduction pédagogique : deux à cinq phrases.
  const intro = (ch.introduction_fr ?? '').trim();
  if (!intro) err(`${ou} : introduction_fr manquante`);
  else {
    const phrases = intro.split(/[.!?…]+\s|[.!?…]+$/).filter((s) => s.trim().length > 3).length;
    if (phrases < 2 || phrases > 5) avt(`${ou} : introduction de ${phrases} phrase(s), la règle en demande 2 à 5`);
  }

  const segments = ch.segments ?? [];
  if (!segments.length) err(`${ou} : aucun segment`);
  positions(segments, `${ou} / segments`);

  for (const s of segments) {
    const os = `${ou} / segment ${s.id ?? '?'}`;
    unique('segment', s.id, os);
    nbSegments++;

    const ar = (s.arabe ?? '').trim();
    if (!ar) err(`${os} : texte arabe vide`);
    else {
      if (!ARABE.test(ar)) err(`${os} : le champ « arabe » ne contient aucun caractère arabe`);
      if (LATIN.test(ar)) avt(`${os} : caractères latins dans le texte arabe`);
      const signes = (ar.match(DIACRITIQUES) ?? []).length;
      const lettres = (ar.match(/[ء-ي]/g) ?? []).length;
      if (lettres > 0 && signes / lettres < 0.25) {
        avt(`${os} : texte peu vocalisé (${signes} signes pour ${lettres} lettres) — la règle exige la vocalisation`);
      }
    }

    if (!(s.traduction_fr ?? '').trim()) err(`${os} : traduction française manquante`);
    else nbTraductions++;
    if ((s.explication_fr ?? '').trim()) nbExplications++;

    if (!['valide', 'a_verifier'].includes(s.statut)) {
      err(`${os} : statut « ${s.statut ?? '—'} » inconnu (attendu « valide » ou « a_verifier »)`);
    }
    if (s.statut === 'a_verifier') nbAVerifier++;
    if (s.page === undefined || s.page === null) avt(`${os} : page source non renseignée`);

    for (const [champ, langue] of [['audio_arabe', 'arabe'], ['audio_fr', 'français']]) {
      if (s[champ]) audiosAttendus.push({ os, langue, fichier: path.join(DOSSIER, 'audio', s[champ]) });
    }
  }

  // ------------------------------------------------------------------ QCM
  const questions = ch.questions ?? [];
  if (!questions.length) avt(`${ou} : aucune question de fin de chapitre`);
  else positions(questions, `${ou} / questions`);

  const enonces = new Set();
  for (const q of questions) {
    const oq = `${ou} / question ${q.id ?? '?'}`;
    unique('question', q.id, oq);
    nbQuestions++;

    const enonce = (q.enonce_fr ?? '').trim();
    if (!enonce) err(`${oq} : énoncé manquant`);
    else if (enonces.has(enonce)) err(`${oq} : énoncé en double dans le chapitre`);
    else enonces.add(enonce);

    const choix = q.choix ?? [];
    if (choix.length !== 3) err(`${oq} : ${choix.length} proposition(s), la règle en impose exactement 3`);
    const cles = choix.map((c) => c.cle);
    if (new Set(cles).size !== cles.length) err(`${oq} : clés de réponse en double`);
    for (const c of choix) {
      if (!['a', 'b', 'c'].includes(c.cle)) err(`${oq} : clé « ${c.cle} » hors a/b/c`);
      if (!(c.texte_fr ?? '').trim()) err(`${oq} : proposition « ${c.cle} » sans texte`);
    }
    const textes = choix.map((c) => (c.texte_fr ?? '').trim().toLowerCase());
    if (new Set(textes).size !== textes.length) err(`${oq} : deux propositions identiques`);
    if (!cles.includes(q.bonne_reponse)) {
      err(`${oq} : bonne_reponse « ${q.bonne_reponse ?? '—'} » ne correspond à aucune proposition`);
    }
    if (q.segment_source && !vus.has(q.segment_source)) {
      avt(`${oq} : segment_source « ${q.segment_source }» introuvable dans le manifeste`);
    }
  }

  // Répartition des bonnes réponses : ni concentrée, ni cyclique.
  if (questions.length >= 5) {
    const compte = { a: 0, b: 0, c: 0 };
    for (const q of questions) if (compte[q.bonne_reponse] !== undefined) compte[q.bonne_reponse]++;
    for (const [cle, n] of Object.entries(compte)) {
      const part = n / questions.length;
      if (part > 0.6) avt(`${ou} : ${Math.round(part * 100)} % des bonnes réponses en « ${cle} »`);
      if (n === 0) avt(`${ou} : aucune bonne réponse en « ${cle} »`);
    }
    const suite = questions.map((q) => q.bonne_reponse).join('');
    // Un vrai cycle, c'est la même permutation de a/b/c qui revient. L'ancien
    // test — /^(abc)+|^(bca)+|…/ — se déclenchait dès que les TROIS premières
    // réponses formaient l'une de ces permutations, quelle que soit la suite :
    // il criait au cycle sur des séries parfaitement irrégulières. On mesure
    // maintenant la plus longue portion réellement périodique.
    let cycle = 0;
    for (let i = 0; i + 3 <= suite.length; i++) {
      if (new Set(suite.slice(i, i + 3)).size !== 3) continue; // pas une permutation
      let n = 3;
      while (i + n < suite.length && suite[i + n] === suite[i + n - 3]) n++;
      if (n > cycle) cycle = n;
    }
    // Neuf réponses d'affilée, c'est trois tours complets : le lecteur a compris.
    // Et une série entièrement cyclique reste fautive même si elle est courte.
    if (cycle >= 9 || (cycle === suite.length && suite.length >= 6)) {
      avt(`${ou} : les bonnes réponses suivent un cycle prévisible (${suite}) — ${cycle} réponse(s) d'affilée`);
    }
  }
}

// ----------------------------------------------------------------- audios
let audiosOk = 0;
if (AVEC_AUDIO) {
  const ffmpeg = process.env.BABOU_FFMPEG ??
    '/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO/env/lib/python3.12/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0';
  for (const a of audiosAttendus) {
    let taille;
    try {
      taille = (await stat(a.fichier)).size;
    } catch {
      err(`${a.os} : audio ${a.langue} introuvable (${a.fichier})`);
      continue;
    }
    if (taille < 2048) { err(`${a.os} : audio ${a.langue} vide ou tronqué (${taille} octets)`); continue; }
    try {
      const { stderr } = await execF(ffmpeg, ['-i', a.fichier], { maxBuffer: 4 << 20 }).catch((e) => e);
      const m = /Duration: (\d+):(\d+):(\d+\.\d+)/.exec(stderr ?? '');
      if (!m) { err(`${a.os} : audio ${a.langue} illisible`); continue; }
      const secondes = +m[1] * 3600 + +m[2] * 60 + +m[3];
      if (secondes < 0.4) err(`${a.os} : audio ${a.langue} de ${secondes.toFixed(2)} s — tronqué`);
      else audiosOk++;
    } catch {
      err(`${a.os} : audio ${a.langue} : ffmpeg indisponible (${ffmpeg})`);
    }
  }
} else if (audiosAttendus.length) {
  avt(`${audiosAttendus.length} fichier(s) audio déclarés, non vérifiés (relancer avec --audio)`);
}

// ---------------------------------------------------------------- rapport
const rapport = {
  livre: livre.id, titre: livre.titre, date: new Date().toISOString(),
  chapitres: chapitres.length, segments: nbSegments, traductions: nbTraductions,
  explications: nbExplications, questions: nbQuestions,
  segments_a_verifier: nbAVerifier,
  audios_declares: audiosAttendus.length, audios_controles: AVEC_AUDIO ? audiosOk : 0,
  erreurs, avertissements,
  verdict: erreurs.length ? 'BLOQUÉ' : nbAVerifier ? 'IMPORTABLE EN BROUILLON' : 'CONFORME',
};
const fichier = path.join(DOSSIER, 'rapports', `validation-${horodatage()}.json`);
await ecrireJson(fichier, rapport);

console.log(gras(`\nContrôle qualité — ${livre.titre ?? slug}`));
console.log(`  ${chapitres.length} chapitre(s) · ${nbSegments} segment(s) · ${nbTraductions} traduction(s)` +
  ` · ${nbExplications} explication(s) · ${nbQuestions} question(s)`);
if (AVEC_AUDIO) console.log(`  audios : ${audiosOk}/${audiosAttendus.length} contrôlés`);
if (nbAVerifier) console.log(jaune(`  ${nbAVerifier} segment(s) en attente de validation humaine`));
for (const a of avertissements) console.log(jaune(`  ⚠ ${a}`));
for (const e of erreurs) console.log(rouge(`  ✖ ${e}`));
console.log(erreurs.length ? rouge(`\n✖ ${erreurs.length} anomalie(s) bloquante(s). Import refusé.`)
  : vert(`\n✅ ${rapport.verdict}`));
console.log(`  rapport : ${fichier}\n`);
process.exit(erreurs.length ? 1 : 0);
