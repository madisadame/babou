import { Platform } from 'react-native';

/**
 * Combien d'éléments une FlatList doit rendre d'emblée.
 *
 * POURQUOI. Sur le web, la virtualisation de FlatList s'arrête au premier lot :
 * dix éléments rendus, et le défilement n'en charge jamais d'autres. Mesuré le
 * 30/12/2026 sur la bibliothèque et sur la liste des chapitres, jusqu'à 1 400
 * points de haut, avec un vrai défilement à la molette comme par programme. La
 * page de Kanz al-Barâhîn annonçait « 78 chapitres » et n'en donnait que dix —
 * sur un livre publié, donc pour tous les lecteurs.
 *
 * Les listes de Babou tiennent en quelques dizaines à quelques centaines
 * d'éléments : les rendre toutes sur le web ne coûte rien et rend le contenu
 * atteignable. Sur iOS et Android, la virtualisation fonctionne : on n'y touche
 * pas, pour ne pas alourdir l'ouverture d'un livre de 144 chapitres.
 */
export function rendusAuDepart(total: number): number {
  return Platform.OS === 'web' ? Math.max(total, 10) : 10;
}
