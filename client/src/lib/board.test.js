import { describe, expect, test } from 'vitest';
import { applyMove, computeMove, dueState } from './board';

const lists = () => [
  { id: 1, cards: [{ id: 10 }, { id: 11 }, { id: 12 }] },
  { id: 2, cards: [{ id: 20 }] },
  { id: 3, cards: [] },
];

describe('computeMove', () => {
  test('moves onto a card in another list', () => {
    expect(computeMove(lists(), 10, 'card-20')).toEqual({ listId: 2, position: 0 });
  });
  test('moves into an empty list', () => {
    expect(computeMove(lists(), 10, 'list-3')).toEqual({ listId: 3, position: 0 });
  });
  test('reorders inside the same list', () => {
    expect(computeMove(lists(), 10, 'card-12')).toEqual({ listId: 1, position: 2 });
  });
  test('returns null when nothing changes', () => {
    expect(computeMove(lists(), 11, 'card-11')).toBeNull();
  });
  test('dropping on the own list area sends the card to the end', () => {
    expect(computeMove(lists(), 10, 'list-1')).toEqual({ listId: 1, position: 2 });
  });
});

describe('applyMove', () => {
  test('moves a card across lists without mutating the input', () => {
    const input = lists();
    const out = applyMove(input, 10, 2, 1);
    expect(out[0].cards.map((c) => c.id)).toEqual([11, 12]);
    expect(out[1].cards.map((c) => c.id)).toEqual([20, 10]);
    expect(input[0].cards).toHaveLength(3);
  });
});

describe('dueState', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  test('classifies dates', () => {
    expect(dueState(null, now)).toBeNull();
    expect(dueState('2026-01-01T00:00:00Z', now)).toBe('overdue');
    expect(dueState('2026-01-11T12:00:00Z', now)).toBe('soon');
    expect(dueState('2026-02-01T00:00:00Z', now)).toBe('later');
  });
});
