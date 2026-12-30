/** The agent link with the agent's name, landing on the marketplace's offers (all four plans), above the interest form. */
export function marketplaceFormUrl(linkUrl: string, agentName?: string | null): string {
	const u = new URL(linkUrl);
	if (agentName) u.searchParams.set('agent_name', agentName);
	// Opened from the CRM: the marketplace asks the agent to authenticate with their CRM login.
	u.searchParams.set('as', 'agent');
	u.hash = 'offers';
	return u.toString();
}
