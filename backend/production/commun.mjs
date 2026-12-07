// Briques communes de la chaîne de production pédagogique de Babou.
//
// Aucune dépendance : Node 22 suffit. Aucun secret n'est lu dans un fichier —
// la clé « service_role » ne vient que de l'environnement, comme dans
// backend/export.mjs. L'atelier de production (photos, audios, manifestes,
// rapports) vit sur /Volumes/DEV-TRAVAIL, disque NON CHIFFRÉ : on n'y écrit
// jamais de clé.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

export const ATELIER =
  process.env.BABOU_ATELIER ?? '/Volumes/DEV-TRAVAIL/Developpement/Babou-Production';

export const URL_PROJET =
  process.env.SUPABASE_URL ?? 'https://xjmjdwxmszfqnhdtnnru.supabase.co';

export const BUCKET = 'media';

// Colonnes réellement présentes en base (backend/schema.sql + migrations).
// Tout champ du manifeste absent de ces listes reste dans l'atelier : il sert à
// la production et au contrôle, pas à l'application. C'est volontaire — le
// schéma de Babou n'est pas modifié pour accueillir des métadonnées d'atelier.
export const COLONNES = {
  books: ['id', 'title', 'description', 'category', 'cover_url', 'position', 'published', 'showcase'],
  chapters: ['id', 'book_id', 'position', 'title', 'description', 'audio_url', 'published'],
  chapter_segments: [
    'id', 'chapter_id', 'position', 'arabic', 'translation_fr', 'translation_shimaore',
    'audio_url', 'translation_audio_fr', 'translation_audio_shimaore',
    'explanation_fr', 'explanation_shimaore', 'explanation_audio_fr', 'explanation_audio_shimaore',
  ],
  questions: [
    'id', 'chapter_id', 'position', 'prompt_fr', 'prompt_shimaore',
    'correct_choice_key', 'explanation_fr', 'explanation_shimaore',
  ],
  question_choices: ['id', 'question_id', 'position', 'choice_key', 'text_fr', 'text_shimaore'],
};

export function cleService() {
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!cle) {
    console.error(
      '\n❌ SUPABASE_SERVICE_ROLE_KEY manquante.\n\n' +
        '   Supabase → Project Settings → API → service_role, puis, sans la\n' +
        "   laisser dans l'historique du shell :\n\n" +
        '     read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY\n',
    );
    process.exit(1);
  }
  return cle;
}

export function entetes(cle, extra = {}) {
  return { apikey: cle, Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json', ...extra };
}

export async function rest(cle, chemin, options = {}) {
  const r = await fetch(`${URL_PROJET}/rest/v1/${chemin}`, {
    ...options,
    headers: entetes(cle, options.headers ?? {}),
  });
  const corps = await r.text();
  if (!r.ok) throw new Error(`${options.method ?? 'GET'} ${chemin} → ${r.status} ${corps}`);
  return corps ? JSON.parse(corps) : null;
}

// Lecture paginée : PostgREST plafonne les réponses.
export async function lireTout(cle, table, filtre) {
  const PAGE = 1000;
  const lignes = [];
  for (let de = 0; ; de += PAGE) {
    const r = await fetch(`${URL_PROJET}/rest/v1/${table}?${filtre}&select=*&limit=${PAGE}&offset=${de}`, {
      headers: entetes(cle),
    });
    if (!r.ok) throw new Error(`lecture ${table} → ${r.status} ${await r.text()}`);
    const lot = await r.json();
    lignes.push(...lot);
    if (lot.length < PAGE) return lignes;
  }
}

export async function upsert(cle, table, lignes) {
  if (!lignes.length) return [];
  return rest(cle, `${table}?on_conflict=id`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(lignes),
  });
}

// Empreinte d'une ligne, utilisée pour savoir si un import changerait quelque
// chose et pour détecter une retouche faite dans l'espace d'administration.
export function empreinte(ligne, colonnes) {
  const net = {};
  for (const c of colonnes) net[c] = ligne[c] ?? null;
  return createHash('sha256').update(JSON.stringify(net)).digest('hex').slice(0, 16);
}

export function identiques(a, b, colonnes) {
  return colonnes.every((c) => (a[c] ?? null) === (b[c] ?? null));
}

export async function lireJson(fichier) {
  return JSON.parse(await readFile(fichier, 'utf8'));
}

export async function ecrireJson(fichier, valeur) {
  await mkdir(path.dirname(fichier), { recursive: true });
  await writeFile(fichier, JSON.stringify(valeur, null, 1) + '\n', 'utf8');
}

export function horodatage() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, 'Z');
}

export const gras = (s) => `\u001b[1m${s}\u001b[0m`;
export const vert = (s) => `\u001b[32m${s}\u001b[0m`;
export const rouge = (s) => `\u001b[31m${s}\u001b[0m`;
export const jaune = (s) => `\u001b[33m${s}\u001b[0m`;
