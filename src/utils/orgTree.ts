// Build the reporting-line tree for the org chart from the flat list the API
// returns (GET /api/v1/staff/org-chart).

export interface OrgPerson {
	id: string;
	name: string;
	isActive: boolean;
	position: string;
	positionLabel: string;
	employeeCode: string | null;
	managerId: string | null;
	region: { id: string; name: string } | null;
	businessUnit: { id: string; name: string } | null;
}

export interface OrgNode {
	person: OrgPerson;
	children: OrgNode[];
	/** Everyone below this person (direct and indirect). */
	teamSize: number;
	/**
	 * Why this is a top-level node:
	 *  'top'           an NSM (expected at the top)
	 *  'noManager'     has no manager set (needs attention, except NSM)
	 *  'managerHidden' their manager is outside what you can see (e.g. a BUH viewing their BU)
	 */
	rootReason?: 'top' | 'noManager' | 'managerHidden';
}

// Seniority order for siblings: managers first, then agents, then by name.
const RANK: Record<string, number> = {
	CRO: -1, NSM: 0, CHANNEL_MANAGER: 1, RSM: 1, CHANNEL_COORD: 2, DSA_LEAD: 2.5, MERCH_LEAD: 2.5, AMB_LEAD: 2.5, BUH: 3,
	FIELD_REP: 4, MERCHANDISER: 4, AMBASSADOR: 4, TELESALES: 4, DSA: 5,
};
const bySeniority = (a: OrgNode, b: OrgNode) =>
	(RANK[a.person.position] ?? 9) - (RANK[b.person.position] ?? 9) || a.person.name.localeCompare(b.person.name);

export function buildOrgTree(people: OrgPerson[]): OrgNode[] {
	const nodes = new Map<string, OrgNode>();
	for (const person of people) nodes.set(person.id, { person, children: [], teamSize: 0 });

	const roots: OrgNode[] = [];
	for (const node of nodes.values()) {
		const managerId = node.person.managerId;
		const manager = managerId ? nodes.get(managerId) : undefined;
		if (manager && manager !== node) {
			manager.children.push(node);
		} else {
			node.rootReason = ['CRO', 'NSM'].includes(node.person.position) ? 'top' : managerId ? 'managerHidden' : 'noManager';
			roots.push(node);
		}
	}

	// Anyone not reachable from a root is in a loop (the API prevents loops,
	// but don't lose people if data is ever inconsistent): show them as roots.
	const reached = new Set<OrgNode>();
	const walk = (n: OrgNode) => {
		if (reached.has(n)) return;
		reached.add(n);
		n.children.forEach(walk);
	};
	roots.forEach(walk);
	for (const node of nodes.values()) {
		if (!reached.has(node)) {
			node.rootReason = 'noManager';
			// Detach from the loop so the tree stays finite.
			for (const other of nodes.values()) other.children = other.children.filter((c) => c !== node);
			roots.push(node);
			walk(node);
		}
	}

	const finish = (n: OrgNode, seen: Set<OrgNode>): number => {
		seen.add(n);
		n.children = n.children.filter((c) => !seen.has(c)).sort(bySeniority);
		n.teamSize = n.children.reduce((sum, c) => sum + 1 + finish(c, seen), 0);
		return n.teamSize;
	};
	const seen = new Set<OrgNode>();
	roots.sort(bySeniority).forEach((r) => finish(r, seen));
	return roots;
}

/** Ids of every node whose subtree contains a name/code match (for search). */
export function matchingIds(roots: OrgNode[], term: string): Set<string> {
	const q = term.trim().toLowerCase();
	const keep = new Set<string>();
	if (!q) return keep;
	const visit = (n: OrgNode): boolean => {
		const self =
			n.person.name.toLowerCase().includes(q) || (n.person.employeeCode ?? '').toLowerCase().includes(q);
		const below = n.children.map(visit).some(Boolean);
		if (self || below) keep.add(n.person.id);
		return self || below;
	};
	roots.forEach(visit);
	return keep;
}
