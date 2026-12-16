# GAMGAM Play trusted app catalog and downloads

## Purpose
GAMGAM Play is an independent application and game discovery storefront within the GAMGAM ecosystem. The storefront may list GAMGAM-owned products and carefully reviewed third-party software.

## Download model
- GAMGAM Play links users to the publisher's official HTTPS download or product page.
- The first release does not mirror, proxy, repackage, sign, or host third-party APK, EXE, MSI, DMG, ZIP, or other installer files.
- A button labelled "صفحة التنزيل الرسمية" means the user is opening the publisher page. It does not claim that a binary download has started inside GAMGAM.
- The publisher page is responsible for device-specific package selection, licensing, update delivery, and installation instructions.
- No third-party app is listed as verified unless its page hostname matches the reviewed publisher hostname and its URL uses HTTPS.

## Initial reviewed publisher pages
| Product | Publisher | Official page | Platforms shown by publisher |
|---|---|---|---|
| Telegram | Telegram | https://telegram.org/apps/download | Android, iOS, Windows, macOS, Linux, Web |
| Signal | Signal Messenger, LLC | https://signal.org/ar/download/ | Android, iOS, Windows, macOS, Linux |
| VLC | VideoLAN | https://www.videolan.org/vlc/ | Android, iOS, Windows, macOS, Linux |
| Mozilla Firefox | Mozilla | https://www.firefox.com/en-US/download/windows/ | Android, iOS, Windows, macOS, Linux |

The platform list is descriptive metadata based on publisher download pages, not a promise that every version is compatible with every device or available in every country.

## Review and maintenance
Before adding or refreshing an entry:
1. Open the publisher's own site, not a third-party download directory or search-ad result.
2. Confirm publisher identity, HTTPS, hostname, supported platforms, and the current official download destination.
3. Store the exact reviewed page and its hostname in `store-catalog.json`.
4. Keep the visible action pointed to that publisher page. Do not invent direct binary URLs, version numbers, file sizes, ratings, download counts, or update dates.
5. Remove or disable an entry if its publisher page changes, becomes unavailable, or cannot be independently confirmed.

## GAMGAM-owned products
The internal GAMGAM catalog remains separate from third-party software entries. Preview and coming-soon applications must not receive an actionable open/download button until their own public destination is deployed and verified.

## Games
GAMGAM-created browser games may be played directly from GAMGAM Play. Downloadable game packages and third-party game listings require their own publisher/source review and are not implied by browser-play availability.
