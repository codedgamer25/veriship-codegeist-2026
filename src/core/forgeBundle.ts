import manifestYaml from '../../forge-app/manifest.yml?raw';
import skillMd from '../../forge-app/skill.md?raw';
import forgeIndexTs from '../../forge-app/src/index.ts?raw';
import teamworkGraphTs from '../../forge-app/src/teamworkGraph.ts?raw';
import forgePackageJson from '../../forge-app/package.json?raw';
import forgeReadmeMd from '../../forge-app/README.md?raw';

export interface ForgeArtifactFile {
  id: string;
  path: string;
  label: string;
  purpose: string;
  bonusTrack: string;
  content: string;
}

export const FORGE_ARTIFACTS: ForgeArtifactFile[] = [
  {
    id: 'manifest',
    path: 'forge-app/manifest.yml',
    label: 'manifest.yml',
    purpose: 'Declares Jira panels, Rovo Agent, Atlassian MCP server, Teamwork Graph connector, and least-privilege scopes.',
    bonusTrack: 'Core Forge + All 4 Bonus Tracks',
    content: manifestYaml,
  },
  {
    id: 'skill',
    path: 'forge-app/skill.md',
    label: 'skill.md',
    purpose: 'Open-source MCP skill instructions for Claude Desktop, Cursor, and Rovo Studio clients.',
    bonusTrack: 'Atlassian MCP Bonus',
    content: skillMd,
  },
  {
    id: 'resolver',
    path: 'forge-app/src/index.ts',
    label: 'src/index.ts',
    purpose: 'Forge KVS storage, Confluence Audit Dossier publisher, and shared Rovo/MCP action handlers.',
    bonusTrack: 'Rovo Agent + MCP Bonus',
    content: forgeIndexTs,
  },
  {
    id: 'twg',
    path: 'forge-app/src/teamworkGraph.ts',
    label: 'src/teamworkGraph.ts',
    purpose: 'Ingests regulatory controls into Atlassian Teamwork Graph for cross-product search and context.',
    bonusTrack: 'Teamwork Graph Bonus',
    content: teamworkGraphTs,
  },
  {
    id: 'package',
    path: 'forge-app/package.json',
    label: 'package.json',
    purpose: 'Official @forge/api, @forge/kvs, @forge/resolver, and @forge/teamwork-graph dependencies.',
    bonusTrack: 'Marketplace Ready',
    content: forgePackageJson,
  },
  {
    id: 'readme',
    path: 'forge-app/README.md',
    label: 'README.md',
    purpose: '5-minute Forge CLI registration, deployment, and Devpost judge installation guide.',
    bonusTrack: 'Devpost Submission',
    content: forgeReadmeMd,
  },
];
