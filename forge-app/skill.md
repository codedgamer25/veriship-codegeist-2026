---
name: veriship-release-compliance
description: >-
  Verify whether a regulated Jira change request (ISO 13485, FDA 21 CFR Part 11,
  HIPAA, SOC 2, or DORA) passes separation of duties, Confluence SOP alignment,
  verification evidence, and SHA-256 audit dossier gates via VeriShip MCP tools.
---

# VeriShip Release Compliance Skill (Atlassian MCP)

Use this skill in MCP-compatible AI clients (Claude Desktop, Cursor, Windsurf,
or Rovo Studio) connected to the **VeriShip Atlassian MCP server** (`rovo:mcp`).

## Recommended Workflow

1. **Inspect Change Readiness**: Call `evaluate-change-compliance` with the
   target Jira `issueKey` (for example, `MED-418`).
2. **Check SOP Drift**: If `Confluence SOP Alignment` fails, call
   `detect-sop-drift` with the same `issueKey` to list expired (>180 days) or
   drifted Confluence SOPs.
3. **Trace Regulatory Controls**: Call `query-teamwork-graph` filtered by
   framework (`ISO 13485`, `SOC 2`, `HIPAA`, `DORA`, or `FDA 21 CFR Part 11`)
   to inspect mapped controls across Jira and Confluence.
4. **Enforce Independent Sign-Off**: Never bypass separation of duties. If an
   independent reviewer approves the change, invoke
   `record-independent-approval` with explicit rationale.
5. **Seal the Release**: Once all hard gates pass, call `generate-audit-dossier`
   to publish a SHA-256 hashed Confluence Audit Evidence Pack before merging or
   deploying.
