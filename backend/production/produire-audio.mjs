#!/usr/bin/env node
//
// Production des audios d'un livre, en local et hors ligne. Idempotent : un
// fichier déjà présent n'est pas régénéré (sauf --force).
//
//   node backend/production/produire-audio.mjs <slug>            # français + arabe
//   node backend/production/produire-audio.mjs <slug> --fr
//   node backend/production/produire-audio.mjs <slug> --ar
//   node backend/production/produire-audio.mjs <slug> --force
//
// FRANÇAIS — VOICE-STUDIO (/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO), voix M01,
//   moteur VoxCPM2 en MLX, Apache-2.0, usage commercial autorisé. Le modèle est
//   chargé UNE fois pour tout le lot : ne jamais appeler ce script segment par
//   segment.
//
// ARABE — Piper + voix « ar_JO-clartts-medium » (/Volumes/DEV-TRAVAIL/OUTILS/PIPER),
//   corpus ClArTTS d'arabe CLASSIQUE, CC BY 4.0 : diffusion commerciale
//   autorisée, **attribution obligatoire** dans les crédits de l'application.
//   Le moteur Piper est en GPL-3.0, qui porte sur le logiciel et non sur les
//   sons produits. Ni VOICE-STUDIO ni Qwen3-TTS ne savent lire l'arabe.
//   BABOU_MOTEUR_AR=majed repasse à la voix macOS (repli d'essai seulement :
//   licence de diffusion non établie, et prononciation inférieure).
//   Voix ACQUITTÉE par le propriétaire le 07/12/2026, après écoute des trois
//   échantillons. ⚠️ Le moteur s'effondre environ une prise sur cinq, au
//   hasard : c'est produire-arabe.py qui calcule plusieurs prises et retient la
//   première au-dessus de 85 % de correspondance. Ne pas court-circuiter.
//
// Les passages coraniques ne sont JAMAIS synthétisés : un segment marqué
// « coran: true » dans le manifeste est ignoré et signalé.

import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { ATELIER, lireJson, ecrireJson, gras, vert, rouge, jaune } from './commun.mjs';

const execF = promisify(execFile);
const slug = process.argv[2];
const O = (n) => process.argv.includes(n);
const FORCE = O('--force');
const FR = O('--fr') || !O('--ar');
const AR = O('--ar') || !O('--fr');
if (!slug || slug.startsWith('--')) {
  console.error('Usage : node backend/production/produire-audio.mjs <slug> [--fr] [--ar] [--force]');
  process.exit(2);
}

const STUDIO = process.env.BABOU_VOICE_STUDIO ?? '/Volumes/DEV-TRAVAIL/OUTILS/VOICE-STUDIO';
const FFMPEG = process.env.BABOU_FFMPEG ??
  path.join(STUDIO, 'env/lib/python3.12/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0');
const VOIX_FR = process.env.BABOU_VOIX_FR ?? 'M01';
const MOTEUR_AR = process.env.BABOU_MOTEUR_AR ?? 'clartts';
const VOIX_AR_MACOS = process.env.BABOU_VOIX_AR ?? 'Majed';
const PIPER = process.env.BABOU_PIPER ?? '/Volumes/DEV-TRAVAIL/OUTILS/PIPER';
const MODELE_AR = path.join(PIPER, 'voix', 'ar_JO-clartts-medium.onnx');

const DOSSIER = path.join(ATELIER, 'livres', slug);
const AUDIO = path.join(DOSSIER, 'audio');
const TMP = path.join(ATELIER, 'tmp', slug);
await mkdir(AUDIO, { recursive: true });
await mkdir(TMP, { recursive: true });

const fichierManifeste = path.join(DOSSIER, 'manifeste.json');
const manifeste = await lireJson(fichierManifeste);

// Écrire le manifeste SANS écraser ce qui a changé pendant la production.
// Ce script lit le manifeste au démarrage et n'écrit qu'après la synthèse, qui
// dure des heures en français. Entre les deux, le même fichier a pu être
// complété — une transcription, une traduction. Réécrire la copie gardée en
// mémoire efface ce travail sans prévenir : mesuré le 07/12/2026, quarante-sept
// segments transcrits perdus ainsi. On relit donc au moment d'écrire et on ne
// reporte QUE les champs audio, retrouvés par identifiant.
const CHAMPS_FR = ['audio_fr'];
const CHAMPS_AR = ['audio_arabe', 'moteur_audio_arabe', 'score_audio_arabe', 'statut_audio_arabe'];

// On ne reporte QUE les champs de la langue qu'on vient de produire.
//
// POURQUOI. Un lot français dure des heures. Pendant ce temps, l'arabe est
// réécouté et le verdict humain est inscrit dans le manifeste — c'est très
// exactement le moment où il arrive. Si le lot français reportait aussi les
// champs arabes, il les réécrirait tels qu'il les a lus au démarrage et
// effacerait ce verdict sans rien dire. Constaté le 07/12/2026 : le verdict de
// vingt-six prises a dû attendre la fin du lot pour être appliqué.
// Un lot arabe ne touche donc pas « audio_fr », et réciproquement.
const CHAMPS_AUDIO = [...CHAMPS_FR, ...CHAMPS_AR];
async function ecrireFusionne(fichier, travail, champs = CHAMPS_AUDIO) {
  const courant = await lireJson(fichier);
  const parId = new Map((courant.chapitres ?? []).flatMap((c) => c.segments ?? []).map((x) => [x.id, x]));
  const absents = [];
  for (const s of (travail.chapitres ?? []).flatMap((c) => c.segments ?? [])) {
    const cible = parId.get(s.id);
    if (!cible) { if (champs.some((c) => c in s)) absents.push(s.id); continue; }
    for (const champ of champs) {
      if (champ in s) cible[champ] = s[champ];
    }
  }
  await ecrireJson(fichier, courant);
  if (absents.length) {
    console.log(jaune(`  ⚠ ${absents.length} segment(s) sonorisés mais absents du manifeste actuel : `
      + `${absents.slice(0, 3).join(', ')}${absents.length > 3 ? '…' : ''}`));
  }
}
const segments = (manifeste.chapitres ?? []).flatMap((c) => c.segments ?? []);

const existe = async (f) => { try { return (await stat(f)).size > 2048; } catch { return false; } };

// MP3 mono 24 kHz, 48 kb/s, normalisé à −16 LUFS : intelligible, et léger pour
// une application téléchargée sur un réseau mahorais.
async function versMp3(entree, sortie) {
  await execF(FFMPEG, ['-y', '-i', entree, '-ac', '1', '-ar', '24000',
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-b:a', '48k', sortie], { maxBuffer: 8 << 20 });
  if (!(await existe(sortie))) throw new Error(`conversion vide : ${sortie}`);
}

let produits = 0, sautes = 0, refuses = 0, muets = 0;
let arabeDelegue = false;
const anomalies = [];

// ------------------------------------------------------------------ français
if (FR) {
  const aFaire = [];
  for (const s of segments) {
    const nom = `${s.id}-fr.mp3`;
    if (!FORCE && (await existe(path.join(AUDIO, nom)))) { s.audio_fr = nom; sautes++; continue; }
    const texte = (s.traduction_fr ?? '').trim();
    if (!texte) {
      // Un segment sans traduction française n'est pas forcément une panne.
      // « La transmission de l'islam » en compte 25 qui ne portent qu'une
      // « explication_fr » : du commentaire, que la table ne sait pas sonoriser
      // et que l'application n'offre pas à écouter. Les compter comme des
      // anomalies faisait rendre 1 à un lot parfait — mesuré le 10/12/2026,
      // 27 audios produits sur 27 et pourtant « ⚠ Terminé avec des réserves »,
      // deux fois 25 avertissements. Un rapport qui crie au loup ne protège
      // plus de rien, et la sortie en échec est là pour qui enchaîne les
      // commandes. On ne signale donc que le vrai manque : un segment qui a
      // son texte arabe mais pas sa traduction, resté à traduire.
      if ((s.arabe ?? '').trim()) anomalies.push(`${s.id} : texte arabe sans traduction française`);
      else muets++;
      continue;
    }
    // Ce qu'on fait DIRE peut différer de ce qu'on AFFICHE, comme en arabe avec
    // « arabe_prononciation ». Le livre n'est pas touché : « traduction_fr »
    // reste ce que le lecteur lit, « traduction_fr_prononciation » n'est que ce
    // qu'on tend au synthétiseur.
    //
    // POURQUOI. Les actes recommandés sont des listes d'infinitifs : « répéter
    // le lavage trois fois ; ». Sans majuscule ni point, VoxCPM2 croit entrer
    // au milieu d'une phrase et invente une syllabe d'amorce. Mesuré le
    // 09/12/2026 sur Irchâd al-Muslimîn, cinq prises sur cinq : « PAS répéter
    // le lavage », « POINT commencer par le côté droit », « POINTEZ laver les
    // mains », « POUR INVERSER l'eau sur la tête ». Dans un chapitre de fiqh,
    // « point commencer » dit à peu près le contraire de « commencer ». Six
    // segments étaient atteints, et quatre notaient au-dessus du seuil de 80 %
    // : la note ne voit pas une syllabe de trop devant une longue phrase.
    const dit = (s.traduction_fr_prononciation ?? texte).trim();
    aFaire.push({ id: s.id, tts: dit });
  }
  if (aFaire.length) {
    console.log(gras(`\nFrançais — ${aFaire.length} segment(s), voix ${VOIX_FR} (VoxCPM2, local)`));
    console.log('  le modèle est chargé une seule fois (60 à 90 s), puis 5 à 15 s de calcul par seconde de voix…');
    const listeJson = path.join(TMP, 'segments-fr.json');
    await writeFile(listeJson, JSON.stringify(aFaire, null, 1), 'utf8');
    const brut = path.join(TMP, 'brut-fr');
    await mkdir(brut, { recursive: true });
    await execF(path.join(STUDIO, 'env/bin/python'),
      [path.join(STUDIO, 'outils/voix.py'), 'segments', VOIX_FR, listeJson, brut, '--prises', '1'],
      { cwd: STUDIO, maxBuffer: 64 << 20 });
    // Ne reparcourir QUE ce qui a été soumis. Parcourir tous les segments
    // reconvertissait en MP3 les WAV des segments sautés — dont le MP3 était
    // déjà là — et comptait chacun comme « produit » : 19 produits et 15 déjà
    // présents annoncés pour un livre qui n'a que 19 segments (10/12/2026). Et
    // pour un segment jamais soumis, l'absence de WAV passait pour une panne,
    // soit un échec annoncé sur un travail jamais demandé.
    const parId = new Map(segments.map((s) => [s.id, s]));
    for (const { id } of aFaire) {
      const s = parId.get(id);
      const wav = path.join(brut, `${id}_v1.wav`);
      if (!(await existe(wav))) { anomalies.push(`${id} : audio français non produit`); continue; }
      const nom = `${id}-fr.mp3`;
      await versMp3(wav, path.join(AUDIO, nom));
      s.audio_fr = nom;
      produits++;
    }
  } else {
    console.log(gras(`\nFrançais — rien à produire (${sautes} déjà présent(s))`));
  }
}

// --------------------------------------------------------------------- arabe
// Le manifeste est écrit MAINTENANT : produire-arabe.py le relit, le complète
// et le réécrit. L'écrire après l'appel effacerait son travail.
// Seuls les champs français : « manifeste » a été lu au démarrage, ses champs
// arabes sont donc périmés de toute la durée du lot français.
await ecrireFusionne(fichierManifeste, manifeste, CHAMPS_FR);

if (AR && MOTEUR_AR === 'clartts') {
  // Délégué à Python : la sélection des prises a besoin de Whisper, et Whisper
  // ne doit être chargé qu'une fois pour tout le lot.
  arabeDelegue = true;
  const { status } = spawnSync(
    path.join(STUDIO, 'env/bin/python'),
    [path.join(import.meta.dirname, 'produire-arabe.py'), slug, ...(FORCE ? ['--force'] : [])],
    { stdio: 'inherit' },
  );
  if (status !== 0) anomalies.push('production arabe en échec (voir ci-dessus)');
} else if (AR) {
  // Repli d'essai : voix macOS, une seule prise, aucune vérification.
  const manifeste2 = await lireJson(fichierManifeste);
  const segments2 = (manifeste2.chapitres ?? []).flatMap((c) => c.segments ?? []);
  console.log(gras(`\nArabe — ${VOIX_AR_MACOS} (macOS — REPLI D'ESSAI, licence de diffusion non établie)`));
  for (const s of segments2) {
    if (!(s.arabe ?? '').trim()) continue;
    if (s.coran) {
      refuses++;
      anomalies.push(`${s.id} : passage coranique — AUCUNE synthèse vocale, récitation authentique requise`);
      continue;
    }
    const nom = `${s.id}-ar.mp3`;
    const cible = path.join(AUDIO, nom);
    if (!FORCE && (await existe(cible))) { s.audio_arabe = nom; sautes++; continue; }
    const aiff = path.join(TMP, `${s.id}-ar.aiff`);
    try {
      await execF('say', ['-v', VOIX_AR_MACOS, '-r', '130', '-o', aiff, s.arabe], { maxBuffer: 8 << 20 });
      await versMp3(aiff, cible);
      await rm(aiff, { force: true });
      s.audio_arabe = nom;
      s.moteur_audio_arabe = 'majed';
      produits++;
    } catch (e) {
      anomalies.push(`${s.id} : synthèse arabe échouée (${e.message.split('\n')[0]})`);
    }
  }
  await ecrireFusionne(fichierManifeste, manifeste2, CHAMPS_AR);
}

console.log('');
// Sans cette distinction, le résumé annoncerait « 0 fichier produit » alors que
// produire-arabe.py vient d'en produire : un rapport faux est pire que pas de rapport.
console.log(`  français : ${produits} fichier(s) produit(s) · ${sautes} déjà présent(s)` +
  (muets ? ` · ${muets} sans traduction (commentaire, muet par construction)` : '') +
  (refuses ? ` · ${jaune(refuses + ' refusé(s) (coranique)')}` : ''));
if (arabeDelegue) console.log('  arabe    : voir le compte rendu ci-dessus');
for (const a of anomalies) console.log(jaune(`  ⚠ ${a}`));
console.log(`  dossier : ${AUDIO}`);
console.log(anomalies.length ? jaune('\n⚠ Terminé avec des réserves.\n') : vert('\n✅ Audios produits.\n'));
console.log('  Contrôle texte/audio :');
console.log(`    ${path.join(STUDIO, 'env/bin/python')} backend/production/controler-audio.py ${slug}\n`);

// Sortir en échec quand il reste des réserves : un lot interrompu ne doit pas
// passer pour un lot réussi auprès de qui enchaîne les commandes. Un passage
// coranique refusé n'est pas une panne, c'est la règle qui s'applique : il ne
// fait pas échouer le lot à lui seul.
const pannes = anomalies.filter((a) => !a.includes('passage coranique'));
if (pannes.length) process.exit(1);
