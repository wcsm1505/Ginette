// Noms des personnages dans une phrase.
/** « Le Dodo » -> « le Dodo ». */
export const inline = (name: string): string => name.replace(/^(Le|La) /, (article) => article.toLowerCase());

/** « Le Dodo » -> « du Dodo », « La Duchesse » -> « de la Duchesse », « Alice » -> « d'Alice ». */
export function ofName(name: string): string {
  if (name.startsWith("Le ")) return "du " + name.slice(3);
  if (name.startsWith("La ")) return "de la " + name.slice(3);
  return (/^[AEIOUÉH]/.test(name) ? "d'" : "de ") + name;
}
