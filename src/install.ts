// Offering to install the app on a phone. Browsers differ: Chrome and its kin
// hand over an event that opens their own install dialog, while iPhones and
// Firefox can only be told where the menu item is.

/** How this browser can install the app, or null if there is nothing to offer. */
export type InstallKind = 'prompt' | 'ios' | 'ios-in-app' | 'menu' | null;

export interface InstallContext {
  userAgent: string;
  /** Touch screen, phone-sized. */
  phone: boolean;
  /** Already running from the home screen. */
  installed: boolean;
  /** The browser has offered its install dialog. */
  canPrompt: boolean;
}

export function installKind({ userAgent, phone, installed, canPrompt }: InstallContext): InstallKind {
  if (!phone || installed) return null;
  if (canPrompt) return 'prompt';
  if (/iPhone|iPod|iPad/.test(userAgent)) {
    // Browsers inside other apps have no "Add to Home Screen".
    return /FBAN|FBAV|Instagram|Line\/|GSA\//.test(userAgent) ? 'ios-in-app' : 'ios';
  }
  // Chrome without the event has the app already, or will send it shortly.
  return /Android.*Firefox/.test(userAgent) ? 'menu' : null;
}

/** Chrome's `beforeinstallprompt`, which TypeScript does not know. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const set = (event: InstallPromptEvent | null) => {
  deferred = event;
  for (const listener of listeners) listener();
};

export const installEvents = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  current: () => deferred,
  /** The dialog can be opened only once per event. */
  clear: () => set(null),
};

// Listened for on import: the event can arrive before React has mounted.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // we offer it ourselves
    set(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => set(null));
}

const DISMISSED_KEY = 'lehra-baithak:install-dismissed';
const ASK_AGAIN_AFTER = 14 * 24 * 60 * 60 * 1000;

export function dismissedRecently(now = Date.now()): boolean {
  try {
    return now - Number(localStorage.getItem(DISMISSED_KEY)) < ASK_AGAIN_AFTER;
  } catch {
    return false;
  }
}

export function rememberDismissal(now = Date.now()): void {
  try {
    localStorage.setItem(DISMISSED_KEY, String(now));
  } catch {
    /* private mode: it will simply ask again */
  }
}
