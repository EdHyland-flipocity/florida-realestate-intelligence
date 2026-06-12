# Brevard Intelligence Platform

A cross-platform desktop application wrapping the Brevard County real estate intelligence suite — Market Report, Sales Registry, and Buyer-Seller Matchmaker.

Built with Electron. Runs identically on Linux, Windows, and macOS.

## What's Inside

| Tab | App | Description |
|-----|-----|-------------|
| Market Report | brevard_report | 26-year price cycle, S/R levels, investor trends, stress index |
| Sales Registry | brevard | Property search, transfer history, parcel lookup |
| Matchmaker | brevard_matchmaker | Motivated sellers matched to active buyers |

## Requirements

- **Node.js** v18+ (already installed on your machine)
- **PHP** v7.4+ (for serving the app locally)
  - Linux: `sudo apt install php`
  - macOS: `brew install php`
  - Windows: Download from https://windows.php.net/download/
- **MySQL** — the app connects to your existing `rt_realestate` database

## Quick Start

```bash
# 1. Run setup (copies PHP files, installs Electron)
chmod +x setup.sh && ./setup.sh

# 2. Start the app
npm start
```

## Build Installers

```bash
# Linux (.AppImage + .deb)
npm run build:linux

# Windows (.exe installer) — can cross-compile from Linux with Wine
npm run build:win

# macOS (.dmg) — requires running on macOS
npm run build:mac
```

Built files appear in `dist/`.

## How It Works

1. The app starts a PHP development server on port 8090 (internal, not visible externally)
2. Three webview panels load your existing PHP apps inside the Electron window
3. All database connections use your existing MySQL credentials in `db.php`
4. Pages render identically to the browser — same CSS, same charts, same data

## Database Configuration

The `db.php` file is copied from your Apache installation during setup. If your MySQL credentials change, update:

```
www/brevard_report/includes/db.php
www/brevard/includes/db.php  
www/brevard_matchmaker/includes/db.php
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl+1 | Market Report tab |
| Ctrl+2 | Sales Registry tab |
| Ctrl+3 | Matchmaker tab |
| Ctrl+R | Refresh current tab |
| Ctrl+P | Export PDF (Report tab) |
| F11 | Toggle fullscreen |

## Distributing to Other Machines

The built installer includes everything except:
- PHP (must be installed on target machine)
- MySQL connection (target machine needs network access to your MySQL server, or a local MySQL)

For a fully self-contained app that works on any machine without MySQL, a SQLite export option can be added later.
