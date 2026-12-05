import { describe, expect, it } from 'vitest';
import { listTarget } from './listNav';

const labels = ['Teental', 'Jhaptaal', 'Rupak', 'Tilwada'];

describe('listTarget', () => {
  it('steps with the arrows and stops at the ends', () => {
    expect(listTarget('ArrowDown', 1, labels)).toBe(2);
    expect(listTarget('ArrowDown', 3, labels)).toBe(3);
    expect(listTarget('ArrowUp', 1, labels)).toBe(0);
    expect(listTarget('ArrowUp', 0, labels)).toBe(0);
  });

  it('jumps to the ends with Home and End', () => {
    expect(listTarget('Home', 2, labels)).toBe(0);
    expect(listTarget('End', 0, labels)).toBe(3);
  });

  it('jumps to the next label starting with a letter, wrapping round', () => {
    expect(listTarget('t', 0, labels)).toBe(3);
    expect(listTarget('T', 3, labels)).toBe(0);
    expect(listTarget('r', 0, labels)).toBe(2);
    expect(listTarget('r', 2, labels)).toBe(2);
  });

  it('ignores other keys', () => {
    expect(listTarget('z', 0, labels)).toBeNull();
    expect(listTarget(' ', 0, labels)).toBeNull();
    expect(listTarget('Shift', 0, labels)).toBeNull();
  });
});
