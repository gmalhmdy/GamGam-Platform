# GAMGAM Main — news-first portal release scope

## Home experience
The portal opens directly on the news feed before search and discovery. It is Arabic-first, RTL, responsive, and mobile-first.

## Publisher feed integration
A scheduled GitHub Actions build fetches RSS from Youm7 (general and accidents), Ahram Online (Egypt and World), and Al Jazeera Arabic. It creates a compact static JSON feed deployed with the Pages site. The browser reads that feed when the home page opens. Cards link to the original publisher and display the publisher name and publication time when available. Only headlines and links are reproduced; full stories remain on publisher sites.

Feed refresh is scheduled every 30 minutes and can also be triggered manually. A failed publisher feed is recorded; the page does not fabricate replacement stories.

## Remaining source gates
Gold and USD rates remain unconnected until the source, semantics, attribution, freshness, and terms are validated. Accident feeds are publisher reports, not official emergency alerts; label them as publisher reports and do not present them as verified official notices. Relationship content remains unconnected until a responsible source/editorial process is selected. No paid API or subscription is authorized.

## Acceptance
- News feed is the first content section on opening.
- News is fetched by scheduled build and displayed automatically.
- Each story links to its original publisher and identifies the source.
- Publication time is displayed only when supplied by the publisher.
- Search remains after the news feed.
- No fabricated headlines, prices, rates, or timestamps.
- Existing Digital Help route remains separate and unchanged.
