// Pont vers l'application iPhone (ios/) : vibrations et copie de sauvegarde. Sans effet dans un navigateur.
const port = window.webkit?.messageHandlers?.ginette;
export const native = !!port;
export const post = (msg) => port?.postMessage(msg);
/** Sauvegarde que l'application iPhone conserve dans un fichier, au cas où le stockage web serait vidé. */
export const nativeBackup = window.__ginetteBackup ?? null;
