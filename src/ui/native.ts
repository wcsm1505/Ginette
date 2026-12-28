// Pont vers l'application iPhone (dossier ios/) : vibrations, presse-papiers et copie de sauvegarde. Sans effet dans un navigateur.
interface NativeMessage {
  haptic?: string;
  delay?: number;
  copy?: string;
  save?: string;
  theme?: "dark" | "light";
}
declare global {
  interface Window {
    webkit?: { messageHandlers?: { ginette?: { postMessage(message: NativeMessage): void } } };
    __ginetteBackup?: string;
  }
}

const port = window.webkit?.messageHandlers?.ginette;
export const native = !!port;
export const post = (message: NativeMessage): void => port?.postMessage(message);
/** Sauvegarde que l'application iPhone garde dans un fichier, au cas où le stockage web serait vidé. */
export const nativeBackup: string | null = window.__ginetteBackup ?? null;
