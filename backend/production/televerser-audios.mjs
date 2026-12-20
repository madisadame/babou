#!/usr/bin/env node
// Téléverse les audios de quelques segments, et rien d'autre.
//
//     node backend/production/televerser-audios.mjs <slug> <ch02-s01> [<ch12-s04> …]
//
// POURQUOI CET OUTIL EXISTE. « importer.mjs --audio » renvoie TOUS les fichiers
// du livre — 1 294 requêtes pour Kanz, une demi-heure — même quand un seul a
// changé. Les chemins de Storage étant déterministes (audio/<slug>/<id>-<lg>.mp3),
// réécrire un fichier à son chemin suffit : les URL déjà en base continuent de
// pointer dessus, et aucune ligne n'a besoin d'être touchée.
//
// N'écrit donc RIEN dans les tables. Ne modifie pas le manifeste. Se rejoue sans
// dommage : le téléversement est un upsert sur un chemin fixe.

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { ATELIER, URL_PROJET, BUCKET, cleService, gras, vert, rouge, jaune } from './commun.mjs';

const [slug, ...demandes] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const VERIFIER = process.argv.includes('--verifier');
if (!slug || !demandes.length) {
  console.error('Usage : node backend/production/televerser-audios.mjs <slug> <segment> [<segment> …] [--verifier]');
  console.error('  Le segment s\'écrit « ch02-s01 » ou en entier « kanz-al-barahin-ch02-s01 ».');
  process.exit(2);
}

const cle = cleService();
const DOSSIER = path.join(ATELIER, 'livres', slug);
const manifeste = JSON.parse(await readFile(path.join(DOSSIER, 'manifeste.json'), 'utf8'));
const segments = (manifeste.chapitres ?? []).flatMap((c) => c.segments ?? []);

const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' };
const chemin = (id, suffixe, ext) => `audio/${slug}/${id}-${suffixe}.${ext}`;

console.log(gras(`\nTéléversement ciblé — ${manifeste.livre?.titre ?? slug}`));
console.log(`  base        : ${URL_PROJET}`);
console.log(`  compartiment: ${BUCKET}`);
console.log(`  demandés    : ${demandes.length} segment(s)\n`);

let envoyes = 0, absents = 0;
for (const d of demandes) {
  const id = d.startsWith(slug) ? d : `${slug}-${d}`;
  const s = segments.find((x) => x.id === id);
  if (!s) { console.log(rouge(`  ✖ ${id} — absent du manifeste`)); absents++; continue; }

  for (const [champ, suffixe] of [['audio_arabe', 'ar'], ['audio_fr', 'fr']]) {
    const nom = s[champ];
    if (!nom) { console.log(jaune(`  — ${id} [${suffixe}] : aucun fichier au manifeste`)); continue; }
    const local = path.join(DOSSIER, 'audio', nom);
    let taille;
    try { taille = (await stat(local)).size; }
    catch { console.log(rouge(`  ✖ ${id} [${suffixe}] — fichier introuvable : ${local}`)); absents++; continue; }
    if (!taille) { console.log(rouge(`  ✖ ${id} [${suffixe}] — fichier vide`)); absents++; continue; }

    const ext = path.extname(nom).slice(1).toLowerCase();
    const cible = chemin(id, suffixe, ext);
    const octets = await readFile(local);
    const r = await fetch(`${URL_PROJET}/storage/v1/object/${BUCKET}/${cible}`, {
      method: 'POST',
      headers: { apikey: cle, Authorization: `Bearer ${cle}`,
                 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'x-upsert': 'true' },
      body: octets,
    });
    if (!r.ok) { console.log(rouge(`  ✖ ${cible} → ${r.status} ${await r.text()}`)); process.exitCode = 1; continue; }
    console.log(vert(`  ✓ ${cible}  (${taille} octets)`));
    envoyes++;

    if (VERIFIER) {
      const v = await fetch(`${URL_PROJET}/storage/v1/object/public/${BUCKET}/${cible}`);
      const servi = v.ok ? (await v.arrayBuffer()).byteLength : 0;
      const bon = v.ok && servi === taille;
      console.log(bon ? vert(`     relu depuis le serveur : ${servi} octets — identique`)
                      : rouge(`     relecture : HTTP ${v.status}, ${servi} octets — ATTENDU ${taille}`));
      if (!bon) process.exitCode = 1;
    }
  }
}

console.log(`\n${envoyes} fichier(s) téléversé(s)${absents ? `, ${absents} en défaut` : ''}.`);
console.log('Aucune ligne de la base n\'a été touchée : les URL pointaient déjà sur ces chemins.\n');
