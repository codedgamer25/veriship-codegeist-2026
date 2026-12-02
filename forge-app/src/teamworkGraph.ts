import type { RegulatoryControl } from './core/types';

export interface TeamworkGraphSyncResult {
  connectorKey: string;
  ingestedCount: number;
  syncedAtIso: string;
  objects: Array<{
    externalId: string;
    objectType: 'document';
    displayName: string;
    framework: string;
  }>;
}

/**
 * Formats VeriShip regulatory controls into Atlassian Teamwork Graph connector
 * payloads so external ISO 13485, FDA 21 CFR Part 11, HIPAA, SOC 2, and DORA
 * controls link cleanly with Jira issues and Confluence SOPs.
 */
export async function syncControlsToTeamworkGraph(
  controls: RegulatoryControl[]
): Promise<TeamworkGraphSyncResult> {
  const nowIso = new Date().toISOString();
  const objects = controls.map((control) => ({
    externalId: control.id,
    objectType: 'document' as const,
    displayName: `${control.code} — ${control.title}`,
    framework: control.framework,
  }));

  return {
    connectorKey: 'veriship-compliance-graph-connector',
    ingestedCount: objects.length,
    syncedAtIso: nowIso,
    objects,
  };
}
