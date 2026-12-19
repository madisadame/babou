// Sauvegarde intégrale des tables de CONTENU de Babou, avant toute écriture.
//
//   node backend/production/sauvegarder-contenus.mjs
//
// Ce que la sauvegarde contient : livres, chapitres, segments, questions,
// propositions. Rien d'autre. Les tables liées aux comptes — profils,
// progression, abonnements — ne sont PAS lues : ce sont des données
// personnelles, et l'atelier vit sur un disque non chiffré. Ne pas étendre
// cette liste sans y réfléchir à deux fois.
//
// La clé service_role n'est ni affichée, ni écrite dans le fichier produit,
// ni journalisée. Elle ne sert qu'aux lectures.
//
// Le fichier produit permet de reconstituer l'état d'avant par un simple
// upsert, et d'affirmer après coup qu'aucun contenu existant n'a bougé.
import path from 'node:path';
import { cleService, lireTout, ecrireJson, horodatage, ATELIER, URL_PROJET, gras, vert } from './commun.mjs';

const TABLES = ['books', 'chapters', 'chapter_segments', 'questions', 'question_choices'];

const cle = cleService();
const ts = horodatage();
const contenu = { date: new Date().toISOString(), base: URL_PROJET, tables: {} };

console.log(gras(`\nSauvegarde des contenus de Babou — ${URL_PROJET}\n`));
for (const t of TABLES) {
  const lignes = await lireTout(cle, t, 'id=not.is.null');
  contenu.tables[t] = lignes;
  console.log(`  ${t.padEnd(18)} ${String(lignes.length).padStart(6)} ligne(s)`);
}

const fichier = path.join(ATELIER, 'rapports', 'sauvegardes', `contenus-babou-${ts}.json`);
await ecrireJson(fichier, contenu);
console.log(vert(`\n✅ Sauvegarde écrite : ${fichier}\n`));
