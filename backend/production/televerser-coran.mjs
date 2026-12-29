#!/usr/bin/env node
// Bibliothèque centrale des récitations coraniques.
//
//     read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY
//     node backend/production/televerser-coran.mjs [--verifier]
//
// POURQUOI. Un même verset est cité par plusieurs ouvrages. Le téléverser une
// fois par segment multiplierait les copies dans Storage pour un contenu
// identique. Les récitations vivent donc à UN seul endroit, coran/<récitant>/,
// nommées par leur référence, et chaque segment coranique pointe dessus.
//
// Idempotent : la liste des objets déjà en place est relue, et seul ce qui
// manque ou dont la taille diffère est renvoyé. Interrompu, il reprend.
//
// Droits : déclaration du propriétaire, voir droits/recitations-al-ghamdi.md.
// Aucune ligne des tables n'est touchée ici.

import { readFile, stat, readdir } from 'node:fs/promises';
import path from 'node:path';
import { ATELIER, URL_PROJET, BUCKET, cleService, gras, vert, rouge, jaune } from './commun.mjs';

const RECITANT = 'ghamdi';
const VERIFIER = process.argv.includes('--verifier');
const SOURCE = path.join(ATELIER, 'sources-coran', 'recitation-ghamdi');
const PREFIXE = `coran/${RECITANT}`;
const cle = cleService();

const entete = { apikey: cle, Authorization: `Bearer ${cle}` };

async function dejaEnPlace() {
  const vus = new Map();
  for (let page = 0; ; page++) {
    const r = await fetch(`${URL_PROJET}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers: { ...entete, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: PREFIXE, limit: 1000, offset: page * 1000 }),
    });
    if (!r.ok) throw new Error(`liste Storage : ${r.status} ${await r.text()}`);
    const lot = await r.json();
    for (const o of lot) vus.set(o.name, o.metadata?.size ?? null);
    if (lot.length < 1000) return vus;
  }
}

// Deux jeux de fichiers rejoignent la même bibliothèque : les versets, un par
// référence, et les suites — plusieurs versets d'affilée mis bout à bout pour
// les segments qui en citent plusieurs. Les suites sont rangées à part pour
// qu'on ne les confonde jamais avec une récitation d'origine.
const SUITES = path.join(ATELIER, 'sources-coran', 'assemblages-ghamdi');
const fichiers = (await readdir(SOURCE)).filter((f) => f.endsWith('.mp3')).sort()
  .map((f) => ['', f]);
let suites = [];
try { suites = (await readdir(SUITES)).filter((f) => f.endsWith('.mp3')).sort().map((f) => ['suites/', f]); }
catch { /* aucune suite produite pour l'instant */ }
fichiers.push(...suites);
const dossierDe = (sous) => (sous === 'suites/' ? SUITES : SOURCE);
console.log(gras(`\nBibliothèque coranique — récitation ${RECITANT}`));
console.log(`  base        : ${URL_PROJET}`);
console.log(`  compartiment: ${BUCKET}/${PREFIXE}`);
console.log(`  à la source : ${fichiers.length} fichier(s), dont ${suites.length} suite(s)`);

const enPlace = await dejaEnPlace();
console.log(`  déjà servis : ${enPlace.size} fichier(s)`);

const aFaire = [];
for (const [sous, f] of fichiers) {
  const taille = (await stat(path.join(dossierDe(sous), f))).size;
  const vu = enPlace.get(sous ? `${sous}${f}` : f);
  if (vu === undefined || Number(vu) !== taille) aFaire.push([sous, f, taille]);
}
console.log(`  à envoyer   : ${aFaire.length} fichier(s)\n`);
if (!aFaire.length) console.log(vert('  Rien à faire : la bibliothèque est complète.\n'));

let envoyes = 0, rates = 0;
const LOT = 6;
for (let i = 0; i < aFaire.length; i += LOT) {
  await Promise.all(aFaire.slice(i, i + LOT).map(async ([sous, f, taille]) => {
    const octets = await readFile(path.join(dossierDe(sous), f));
    const r = await fetch(`${URL_PROJET}/storage/v1/object/${BUCKET}/${PREFIXE}/${sous}${f}`, {
      method: 'POST',
      headers: { ...entete, 'Content-Type': 'audio/mpeg', 'x-upsert': 'true' },
      body: octets,
    });
    if (!r.ok) { console.log(rouge(`  ✖ ${f} → ${r.status} ${await r.text()}`)); rates++; return; }
    envoyes++;
  }));
  if ((i / LOT) % 25 === 0 || i + LOT >= aFaire.length) {
    process.stdout.write(`\r  ${Math.min(i + LOT, aFaire.length)}/${aFaire.length} envoyé(s)…   `);
  }
}
if (aFaire.length) console.log('');

if (VERIFIER) {
  console.log('\n  relecture d\'un échantillon depuis le serveur…');
  const tirage = [...fichiers.filter((_, i) => i % 400 === 0), ...suites];
  let bons = 0;
  for (const [sous, f] of tirage) {
    const attendu = (await stat(path.join(dossierDe(sous), f))).size;
    const v = await fetch(`${URL_PROJET}/storage/v1/object/public/${BUCKET}/${PREFIXE}/${sous}${f}`);
    const servi = v.ok ? (await v.arrayBuffer()).byteLength : 0;
    if (v.ok && servi === attendu) bons++;
    else console.log(rouge(`  ✖ ${f} : HTTP ${v.status}, ${servi} octets, attendu ${attendu}`));
  }
  console.log(bons === tirage.length ? vert(`  ✓ ${bons}/${tirage.length} relus, identiques à la source`)
                                     : rouge(`  ✖ ${bons}/${tirage.length} seulement`));
  if (bons !== tirage.length) process.exitCode = 1;
}

console.log(`\n${envoyes} fichier(s) téléversé(s)${rates ? jaune(`, ${rates} en échec`) : ''}.`);
console.log(`URL publique d'un verset : ${URL_PROJET}/storage/v1/object/public/${BUCKET}/${PREFIXE}/002255.mp3\n`);
if (rates) process.exitCode = 1;
