# GAMGAM Play — Microsoft Hub Product Foundation

## Purpose

Create a dedicated Microsoft Hub inside GAMGAM Play. It is a curated collection within the independent GAMGAM Play app, not an eighth GAMGAM application and not a separate Microsoft product.

The Hub should help Egyptian and international users discover official Microsoft tools for everyday work, study, development, cloud services, collaboration, automation, and device management.

## Information architecture

The Microsoft Hub is organized into seven functional shelves:

1. **Microsoft 365 and office work** — Word, Excel, PowerPoint, Outlook, OneNote, and related official Microsoft 365 experiences.
2. **Cloud and identity** — Azure services, Microsoft Entra, storage, hosting, and cloud administration.
3. **Software development** — Visual Studio, Visual Studio Code, .NET, Windows developer tools, and Azure DevOps where official product ownership and destination are clear.
4. **Collaboration and work management** — Teams, SharePoint, OneDrive, Planner, and related Microsoft 365 collaboration tools.
5. **Data, business apps, and automation** — Power BI, Power Apps, Power Automate, Power Pages, and Dataverse.
6. **AI tools** — Microsoft Copilot, Copilot Studio, and Azure AI offerings, with clear distinction between consumer, business, and developer products.
7. **Windows and security** — Windows, Microsoft Defender, PowerToys, Windows Terminal, and official device/security utilities.

## Minimum coverage rule

- Target at least **three distinct, useful tools or services in every shelf** before marking that shelf as complete.
- Do not count the same product repeatedly to reach the minimum.
- A suite landing page may be used as the official destination when Microsoft itself groups related apps there, but the catalog must explain that the destination is a suite page rather than an individual installer.
- If a shelf has fewer than three verified entries, show it as “being completed”; never invent products, links, capabilities, prices, ratings, downloads, or release data.

## Catalog and trust requirements

Every entry must include:
- Stable unique ID, display name, concise Arabic summary, functional category, and publisher.
- Official HTTPS Microsoft destination and matching source hostname.
- Explicit destination type: web service, official product page, documentation, or publisher download center.
- Supported platforms only when confirmed by the official page.
- Pricing/access label only when confirmed; otherwise “راجع صفحة Microsoft”.
- Availability and verification status that distinguish a working official web service from a download page.
- A short note where a Microsoft account, organization/school account, subscription, or administrator permission may be required.

## Safety and user experience

- Never collect Microsoft passwords, recovery codes, MFA codes, or session tokens in GAMGAM.
- Never proxy sign-in or embed a Microsoft login form.
- Open official Microsoft destinations in a new tab with safe link attributes.
- Do not describe a web service as a downloadable app, or a documentation page as a product.
- Clearly disclose that some Microsoft products are paid, trial-based, organization-licensed, or feature-limited by plan when the official source confirms this.
- Make the Hub mobile-first, RTL, keyboard accessible, and usable on desktop.
- Keep the main GAMGAM Play catalog filters functional; Microsoft Hub should be discoverable without hiding non-Microsoft tools.

## Delivery sequence

1. Add and test the Microsoft Hub information architecture and catalog metadata.
2. Populate each of the seven shelves with at least three distinct entries whose official Microsoft destinations have been checked.
3. Add the Hub navigation and responsive shelf UI.
4. Add automated tests for unique IDs, official HTTPS destinations, category coverage, and truthful destination/pricing labels.
5. Manually check links and the experience on mobile and desktop before calling the Hub complete.

## Initial official source references

- Microsoft 365 apps and services: https://www.microsoft.com/en-us/microsoft-365/products-apps-services
- Microsoft Visual Studio and VS Code downloads: https://visualstudio.microsoft.com/downloads/
- Microsoft Developer portal: https://developer.microsoft.com/en-us/
- Microsoft Power Platform overview: https://www.microsoft.com/en-us/licensing/product-licensing/power-platform
- Windows developer tools: https://learn.microsoft.com/en-us/windows/dev-environment/

These are starting points for verification, not a claim that every individual product in every shelf has already been audited.
