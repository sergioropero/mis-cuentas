/** Replaces the item that is the same, or adds it at the end. */
export function upsert<Item>(items: Item[], item: Item, isSame: (candidate: Item) => boolean): Item[] {
  return items.some(isSame) ? items.map((candidate) => (isSame(candidate) ? item : candidate)) : [...items, item];
}
