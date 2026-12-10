#!/usr/bin/env node
// Exporte un livre DÉJÀ EN BASE vers un manifeste d'atelier.
//
//   node exporter.mjs <slug-du-livre> [--ecraser]
//
// À quoi cela sert : les premiers livres de Babou ont été saisis dans l'espace
// d'administration, pas par cette chaîne. Pour leur ajouter quelque chose — des
// audios, une traduction, un chapitre — il faut d'abord les faire entrer dans
// l'atelier. Le manifeste produit ici est fidèle à la base : réimporté tel
// quel, il ne doit RIEN changer. C'est le contrat, et `verifier.mjs` le vérifie.
//
// Ce script ne lit que la base. Il n'écrit rien en base, jamais.
//
//   read -rs SUPABASE_SERVICE_ROLE_KEY && export SUPABASE_SERVICE_ROLE_KEY

import path from 'node:path';
import { access } from 'node:fs/promises';
import { ATELIER, cleService, lireTout, ecrireJson, gras, rouge, vert } from './commun.mjs';

const slug = process.argv[2];
const ECRASER = process.argv.includes('--ecraser');
if (!slug) { console.error('usage : node exporter.mjs <slug-du-livre> [--ecraser]'); process.exit(1); }

const cle = cleService();
const DOSSIER = path.join(ATELIER, 'livres', slug);
const FICHIER = path.join(DOSSIER, 'manifeste.json');

// Un manifeste déjà présent contient peut-être un travail non encore importé.
// L'écraser sans le dire ferait disparaître ce travail en silence.
const existe = await access(FICHIER).then(() => true, () => false);
if (existe && !ECRASER) {
  console.error(rouge(`\n✖ ${FICHIER} existe déjà.`));
  console.error("   Il contient peut-être un travail non importé. Relancez avec --ecraser si vous");
  console.error('   voulez vraiment le remplacer par l’état de la base.\n');
  process.exit(1);
}

const livres = await lireTout(cle, 'books', `id=eq.${slug}`);
if (!livres.length) { console.error(rouge(`✖ aucun livre « ${slug} » en base`)); process.exit(1); }
const L = livres[0];

const chapitres = (await lireTout(cle, 'chapters', `book_id=eq.${slug}`))
  .sort((a, b) => a.position - b.position);
if (!chapitres.length) { console.error(rouge('✖ ce livre n’a aucun chapitre')); process.exit(1); }

const filtreCh = `chapter_id=in.(${chapitres.map((c) => c.id).join(',')})`;
const segments = await lireTout(cle, 'chapter_segments', filtreCh);
const questions = await lireTout(cle, 'questions', filtreCh);
const idsQ = questions.map((q) => q.id);
const choix = idsQ.length
  ? await lireTout(cle, 'question_choices', `question_id=in.(${idsQ.join(',')})`)
  : [];

// Les contenus venus de la base sont réputés validés : ils sont déjà devant
// les lecteurs. Les marquer « a_verifier » bloquerait toute republication sans
// rien apprendre à personne.
const manifeste = {
  _note: `Exporté de la base le ${new Date().toISOString().slice(0, 10)} par exporter.mjs. `
       + 'Fidèle à la base : réimporté tel quel, il ne change rien.',
  livre: {
    id: L.id,
    titre: L.title,
    titre_arabe: '',            // absent de la base : à compléter à la main
    auteur: '',                 // idem
    categorie: L.category ?? '',
    description: L.description ?? '',
    position: L.position ?? 0,
    ...(L.showcase !== undefined && L.showcase !== null ? { vitrine: !!L.showcase } : {}),
    publie_en_base: !!L.published,
    droits: { diffusion_autorisee: false, source: 'à renseigner' },
  },
  chapitres: chapitres.map((c) => ({
    id: c.id,
    position: c.position,
    titre: c.title,
    introduction_fr: c.description ?? '',
    publie_en_base: !!c.published,
    segments: segments
      .filter((s) => s.chapter_id === c.id)
      .sort((a, b) => a.position - b.position)
      .map((s) => ({
        id: s.id,
        position: s.position,
        // null et chaîne vide ne sont pas la même chose en base, et l'import
        // les distingue : les confondre ici réécrirait des lignes que le
        // manifeste est censé rendre à l'identique. Le contrat de ce script
        // est qu'un export réimporté tel quel ne change RIEN.
        arabe: s.arabic ?? null,
        traduction_fr: s.translation_fr ?? null,
        ...(s.translation_shimaore ? { traduction_shimaore: s.translation_shimaore } : {}),
        ...(s.explanation_fr ? { explication_fr: s.explanation_fr } : {}),
        // Les URL déjà en base sont notées pour mémoire. La production d'audio
        // regarde « audio_arabe » / « audio_fr », qui sont des NOMS DE FICHIERS
        // locaux : un segment déjà sonorisé en base reste donc à reproduire
        // seulement si l'on veut remplacer son audio.
        ...(s.audio_url ? { audio_arabe_en_base: s.audio_url } : {}),
        ...(s.translation_audio_fr ? { audio_fr_en_base: s.translation_audio_fr } : {}),
        statut: 'valide',
        source: 'base',
      })),
    questions: questions
      .filter((q) => q.chapter_id === c.id)
      .sort((a, b) => a.position - b.position)
      .map((q) => ({
        id: q.id,
        position: q.position,
        enonce_fr: q.prompt_fr ?? '',
        bonne_reponse: q.correct_choice_key,
        ...(q.explanation_fr ? { explication_fr: q.explanation_fr } : {}),
        choix: choix
          .filter((x) => x.question_id === q.id)
          .sort((a, b) => a.position - b.position)
          .map((x) => ({ cle: x.choice_key, texte_fr: x.text_fr ?? '' })),
      })),
  })),
};

await ecrireJson(FICHIER, manifeste);

const nbSeg = manifeste.chapitres.reduce((n, c) => n + c.segments.length, 0);
const nbQ = manifeste.chapitres.reduce((n, c) => n + c.questions.length, 0);
const sansAudioAr = manifeste.chapitres.flatMap((c) => c.segments).filter((s) => !s.audio_arabe_en_base).length;
const sansAudioFr = manifeste.chapitres.flatMap((c) => c.segments).filter((s) => !s.audio_fr_en_base).length;

console.log(gras(`\nExport de « ${L.title} »`));
console.log(`  chapitres  : ${manifeste.chapitres.length} (${chapitres.filter((c) => c.published).length} publié(s))`);
console.log(`  segments   : ${nbSeg}`);
console.log(`  questions  : ${nbQ}`);
console.log(`  sans audio : ${sansAudioAr} en arabe, ${sansAudioFr} en français`);
console.log(`  écrit      : ${FICHIER}`);
console.log(vert('\n→ Complétez « titre_arabe », « auteur » et « droits », puis :'));
console.log(`     node importer.mjs ${slug}            (simulation : doit annoncer 0 modification)\n`);
