/** Adresse d'un fichier du dossier public/, valable sur GitHub Pages comme dans l'application iPhone. */
export const asset = (path: string): string => new URL(path, document.baseURI).href;
