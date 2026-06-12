# Florida Real Estate Intelligence Platform

**Open-source real estate analytics for Florida county property data.**

A full-stack desktop + web application that turns publicly available county property records into actionable market intelligence — price cycles, investor trends, motivated seller identification, buyer matching, flip velocity tracking, and multi-county entity intelligence.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-Linux%20%7C%20Windows%20%7C%20macOS-lightgrey.svg)
![PHP](https://img.shields.io/badge/PHP-8.0%2B-purple.svg)
![Electron](https://img.shields.io/badge/Electron-28-blue.svg)

---

## What It Does

| Module | Description |
|--------|-------------|
| **Market Report** | 26-year price cycle analysis with support/resistance levels, investor vs owner trends, stress index |
| **Sales Registry** | Full property search, transfer history, parcel lookup |
| **Buyer-Seller Matchmaker** | Motivated sellers matched to active acquirers by price tier, geography, and recency |
| **Flip Velocity Tracker** | Every property sold 2+ times — gains, hold periods, serial flipper identification |
| **Entity Intelligence Network** | Builders, investors, and LLCs tracked across all counties with timeline history |

---

## Supported Counties

| County | State | Data Source |
|--------|-------|-------------|
| Brevard | Florida | [BCPAO](https://www.bcpao.us/PublicData.aspx) — free public download |
| Sarasota | Florida | [Sarasota PA](https://www.sc-pa.com/) |
| Martin | Florida | [Martin PA](https://www.pa.martin.fl.us/) |
| Pinellas | Florida | [Pinellas PA](https://www.pcpao.gov/) |
| Antelope Valley | California | [LA County Assessor](https://assessor.lacounty.gov/) |

All data sources are **free public records**. No login or subscription required.

---

## Quick Start

### Requirements

- **Node.js** v18+ (for Electron desktop app)
- **PHP** 8.0+ (for serving the web apps)
- **Python** 3.8+ (for data importers)
- **MySQL** 8.0+ OR **SQLite** (auto-detected)
- **mdbtools** (for converting Access .mdb files on Linux/macOS)

```bash
# Linux
sudo apt install nodejs npm php python3 python3-pip mdbtools mysql-server

# macOS
brew install node php python mdbtools mysql
```

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/florida-realestate-intelligence.git
cd florida-realestate-intelligence

# 2. Run the setup wizard (configures database, no credentials in code)
php setup/wizard.php

# 3. Import county data (example: Brevard)
python3 importers/brevard/import.py

# 4. Install and launch the desktop app
cd app
npm install
npm start
```

### Web-only mode (no Electron needed)

```bash
php -S localhost:8090 -t web/
# Then open http://localhost:8090/brevard_report/
```

---

## Database Configuration

This app uses a `.env` file for all database credentials. **Credentials are never stored in the code.**

```bash
# Copy the template
cp .env.example .env

# Edit with your credentials
nano .env
```

The `.env` file is listed in `.gitignore` and will never be committed.

### MySQL Setup

```sql
CREATE DATABASE florida_realestate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'realestate'@'localhost' IDENTIFIED BY 'your_secure_password';
GRANT ALL PRIVILEGES ON florida_realestate.* TO 'realestate'@'localhost';
FLUSH PRIVILEGES;
```

### SQLite Setup

Just run the wizard — it creates the file automatically.

---

## Importing Data

### Brevard County (Space Coast, FL)

```bash
# Download and import (~220MB, takes 10-20 minutes)
python3 importers/brevard/import.py

# Populate motivated seller/buyer scoring
python3 importers/brevard/populate_sellers.py
python3 importers/brevard/populate_buyers.py
```

Data source: https://www.bcpao.us/PublicData.aspx (free, no registration)

### Other Counties

```bash
python3 importers/sarasota/import.py
python3 importers/martin/import.py
python3 importers/pinellis/import.py
```

---

## Desktop App

The Electron desktop app wraps all web modules in a native window with:
- Tab navigation between all modules
- Minimize / Maximize / Close
- Keyboard shortcuts (Ctrl+1 through Ctrl+5)
- Auto-starts PHP server on launch
- Runs on Linux, Windows, and macOS

### Build Installers

```bash
cd app

# Linux (.AppImage + .deb)
npm run build:linux

# Windows (.exe installer)
npm run build:win

# macOS (.dmg)
npm run build:mac
```

---

## Architecture

```
florida-realestate-intelligence/
├── app/                    # Electron desktop application
│   ├── main.js             # Main process — window, PHP server, menu
│   ├── preload.js          # Secure IPC bridge
│   ├── app.html            # Tab interface shell
│   └── package.json        # Electron builder config
├── web/                    # PHP web applications
│   ├── includes/
│   │   └── db.php          # Universal DB connector (MySQL + SQLite)
│   ├── brevard_report/     # Market analysis report
│   ├── brevard/            # Sales registry
│   ├── brevard_matchmaker/ # Buyer-seller matching
│   ├── brevard_fliptracker/# Flip velocity tracker
│   └── entity_intel/       # Multi-county entity network
├── importers/              # Data import scripts
│   ├── brevard/
│   ├── sarasota/
│   ├── martin/
│   └── pinellis/
├── setup/
│   ├── wizard.php          # Interactive setup wizard
│   └── schema.sql          # Database schema
├── .env.example            # Credential template (safe to commit)
├── .env                    # Your credentials (NEVER committed)
├── .gitignore
├── LICENSE
└── README.md
```

---

## Key Metrics (Brevard County example)

With a full Brevard import you get:
- **393,000+** property parcels
- **1.9 million** deed transfer records (2000–2025)
- **29,220** motivated seller profiles
- **2,481** active buyer profiles  
- **138,568** flip pairs detected
- **26,391** entities tracked across counties

---

## Contributing

Contributions welcome. Areas that need work:

- [ ] Additional county importers (Orange, Hillsborough, Palm Beach)
- [ ] SQLite import completion (MySQL currently more complete)
- [ ] Windows mdbtools alternative (Access driver)
- [ ] Automated data refresh scheduling
- [ ] API documentation
- [ ] Docker compose setup

Please open an issue before starting major work.

---

## Data Sources & Legal

All data imported by this application comes from **publicly available government records**:

- Florida county property appraiser websites (public records under Florida Statute 119)
- Los Angeles County Assessor (public records)

No proprietary MLS data, no scraped websites, no terms of service violations.

**You are responsible for complying with your county's terms of use** for bulk data downloads.

---

## License

MIT License — see [LICENSE](LICENSE)

Free to use, modify, and distribute. Commercial use permitted.
No warranty. Use at your own risk for investment decisions.

---

## Acknowledgments

Built using:
- [Electron](https://electronjs.org/) — Cross-platform desktop
- [Chart.js](https://chartjs.org/) — Data visualization  
- [mdbtools](https://github.com/mdbtools/mdbtools) — Access database conversion
- Public records from Florida county property appraisers
