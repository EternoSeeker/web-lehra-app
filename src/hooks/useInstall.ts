import { useState, useSyncExternalStore } from 'react';
import { dismissedRecently, installEvents, installKind, rememberDismissal } from '../install';
import { useMediaQuery } from './useMediaQuery';

/** Whether to offer installing, how, and whether the offer is showing. */
export function useInstall() {
  const event = useSyncExternalStore(installEvents.subscribe, installEvents.current, () => null);
  const touch = useMediaQuery('(pointer: coarse)');
  const standalone = useMediaQuery('(display-mode: standalone)');
  const [open, setOpen] = useState(() => !dismissedRecently());

  const kind = installKind({
    userAgent: navigator.userAgent,
    // The screen, not the window: a narrow desktop window is not a phone.
    phone: touch && Math.min(screen.width, screen.height) <= 600,
    // Safari on iOS says so in its own way.
    installed: standalone || (navigator as { standalone?: boolean }).standalone === true,
    canPrompt: event !== null,
  });

  const dismiss = () => {
    rememberDismissal();
    setOpen(false);
  };

  const install = async () => {
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === 'dismissed') rememberDismissal();
    installEvents.clear();
  };

  return { kind, open: open && kind !== null, show: () => setOpen(true), dismiss, install };
}
