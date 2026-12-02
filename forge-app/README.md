# VeriShip — Atlassian Forge Deployment Guide (Codegeist 2026)

**Primary Category:** Apps for Specialized Industries (MedTech, Healthcare, FinTech)  
**Forge CLI:** Tested for Forge CLI v16 (`forge site provision` & `forge install --demo-site`)

## Deploy to Your Provisioned Codegeist Demo Site (Windows / macOS / Linux)

1. **Install root dependencies & build the Custom UI:**
   ```bash
   npm install
   ```
2. **Enter `forge-app/`, install Forge backend dependencies, and copy the built UI:**
   ```bash
   cd forge-app
   npm install
   npm run build:ui
   ```
3. **Register your app ID and validate the manifest:**
   ```bash
   forge register
   forge lint
   ```
4. **Deploy to Atlassian Forge and install onto your Codegeist Demo Site:**
   ```bash
   forge deploy
   forge install --demo-site
   ```
   *(When prompted, select Jira and Confluence on your provisioned demo site.)*
5. **Verify Live in Jira, Confluence & Rovo:**
   - Open any Jira project → click **VeriShip Change Control** in the left sidebar (or open any Jira issue to see **VeriShip Compliance Gate**).
   - Remediate **MED-418** and click **Generate Audit Dossier** — VeriShip creates a real SHA-256 **Audit Evidence Pack** page inside your Confluence space!
   - Open **Rovo Chat** → select **VeriShip Compliance Auditor** and ask: *"Is MED-418 cleared to ship under ISO 13485?"*
   - For Devpost submission, deploy to production (`forge deploy -e production`) and copy your shareable installation link from the Atlassian Developer Console → **Distribution**.
