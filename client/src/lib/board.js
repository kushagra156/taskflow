// Pure helpers for drag-and-drop, kept separate so they are easy to unit test.

export const listKey = (id) => `list-${id}`;
export const cardKey = (id) => `card-${id}`;

export function findCardLocation(lists, cardId) {
  for (const list of lists) {
    const index = list.cards.findIndex((c) => c.id === cardId);
    if (index !== -1) return { listId: list.id, index };
  }
  return null;
}

// Works out where a dragged card should land.
// `overKey` is either a card key (drop onto a card) or a list key (drop onto an empty area).
export function computeMove(lists, cardId, overKey) {
  const from = findCardLocation(lists, cardId);
  if (!from) return null;

  let listId;
  let index;
  if (overKey.startsWith('list-')) {
    listId = Number(overKey.slice(5));
    const list = lists.find((l) => l.id === listId);
    index = list ? list.cards.length : 0;
  } else {
    const overId = Number(overKey.slice(5));
    const to = findCardLocation(lists, overId);
    if (!to) return null;
    listId = to.listId;
    index = to.index;
  }

  // Dropping at the end of the same list: the card is removed first, so shift by one.
  if (listId === from.listId && index >= lists.find((l) => l.id === listId).cards.length) {
    index = index - 1;
  }
  if (listId === from.listId && index === from.index) return null;
  return { listId, position: index };
}

// Optimistically applies a move to a copy of the lists.
export function applyMove(lists, cardId, listId, position) {
  const copy = lists.map((l) => ({ ...l, cards: [...l.cards] }));
  const from = findCardLocation(copy, cardId);
  const [card] = copy.find((l) => l.id === from.listId).cards.splice(from.index, 1);
  const target = copy.find((l) => l.id === listId);
  target.cards.splice(Math.min(position, target.cards.length), 0, { ...card, listId });
  return copy;
}

export function dueState(dueDate, now = new Date()) {
  if (!dueDate) return null;
  const due = new Date(dueDate);
  const days = Math.ceil((due - now) / 86400000);
  if (days < 0) return 'overdue';
  if (days <= 2) return 'soon';
  return 'later';
}
