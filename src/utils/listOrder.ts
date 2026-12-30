/**
 * Move one item up (-1) or down (+1) past the next *visible* item, keeping
 * hidden items (e.g. deactivated ones while they're hidden) where they are
 * relative to everything else. Returns the full new id order, or null if the
 * item can't move that way.
 */
export function moveWithinVisible<T extends { id: string }>(
	items: T[],
	id: string,
	direction: -1 | 1,
	isVisible: (item: T) => boolean,
): string[] | null {
	const from = items.findIndex((i) => i.id === id);
	if (from < 0) return null;
	let to = from + direction;
	while (to >= 0 && to < items.length && !isVisible(items[to])) to += direction;
	if (to < 0 || to >= items.length) return null;
	const next = items.map((i) => i.id);
	next.splice(from, 1);
	next.splice(to, 0, id);
	return next;
}
