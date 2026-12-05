/**
 * The option a key moves to in an open list, or null if the key does not move.
 * A letter jumps to the next label starting with it, wrapping round.
 */
export function listTarget(key: string, active: number, labels: string[]): number | null {
  const last = labels.length - 1;
  switch (key) {
    case 'ArrowDown':
      return Math.min(last, active + 1);
    case 'ArrowUp':
      return Math.max(0, active - 1);
    case 'Home':
      return 0;
    case 'End':
      return last;
  }
  if (key.length !== 1 || key === ' ') return null;
  const letter = key.toLowerCase();
  for (let step = 1; step <= labels.length; step++) {
    const i = (active + step) % labels.length;
    if (labels[i].toLowerCase().startsWith(letter)) return i;
  }
  return null;
}
