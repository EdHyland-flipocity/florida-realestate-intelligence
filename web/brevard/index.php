<?php $pageTitle = 'Brevard County · Business & LLC Intelligence'; ?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= htmlspecialchars($pageTitle) ?></title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Montserrat:wght@300;400;500;600&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="assets/css/style.css">
<style>.portfolio-nav{display:none!important}</style>
</head>
<body>
<div class="app-shell">
    <nav class="portfolio-nav">
        <span class="portfolio-nav-label">Portfolio</span>
        <a href="http://localhost:8080/realestate_tracker/" class="portfolio-nav-link gold-active"><span class="nav-dot"></span>Pinellas &middot; LLC</a>
        <div class="portfolio-nav-divider"></div>
        <a href="http://localhost:8080/stlucie/" class="portfolio-nav-link teal-active"><span class="nav-dot"></span>St. Lucie &middot; Single Family</a>
        <div class="portfolio-nav-divider"></div>
        <a href="http://localhost:8080/hillsborough/" class="portfolio-nav-link amber-active"><span class="nav-dot"></span>Hillsborough &middot; Property</a>
        <div class="portfolio-nav-divider"></div>
        <a href="http://localhost:8080/sarasota/" class="portfolio-nav-link coral-active"><span class="nav-dot"></span>Sarasota &middot; Parcel Sales</a>
        <div class="portfolio-nav-divider"></div>
        <a href="http://localhost:8080/crossref/" class="portfolio-nav-link violet-active"><span class="nav-dot"></span>Cross Reference</a>
        <div class="portfolio-nav-divider"></div>
        <a href="http://localhost:8080/intelligence/" class="portfolio-nav-link violet-active"><span class="nav-dot"></span>Market Intelligence</a>
        <div class="portfolio-nav-divider"></div>
        <a href="http://localhost:8080/fliptracker/" class="portfolio-nav-link emerald-active"><span class="nav-dot"></span>Flip Velocity</a>
        <div class="portfolio-nav-divider"></div>
        <a href="http://localhost:8080/brevard/" class="portfolio-nav-link active"><span class="nav-dot"></span>Brevard &middot; Business</a>
    </nav>
    <nav class="topnav">
        <div class="topnav-brand">
            <div class="brand-emblem"></div>
            <div class="brand-text">
                <span class="brand-title">Brevard County &mdash; Business &amp; LLC Intelligence</span>
                <span class="brand-sub">Space Coast &middot; Business Ownership &middot; Multi-County Cross Reference</span>
            </div>
        </div>
        <div class="topnav-meta">
            <div class="live-indicator"><div class="live-dot"></div><span>Live</span></div>
            <div class="topnav-timestamp" id="timestamp">00:00:00</div>
        </div>
    </nav>
    <header class="page-hero">
        <div class="hero-eyebrow">Brevard County &middot; Space Coast Florida</div>
        <h1 class="hero-title">Business &amp; LLC <span>Intelligence</span></h1>
        <p class="hero-desc">18,326 business and LLC ownership records &mdash; cross-referenced against Pinellas, St. Lucie &amp; Sarasota counties to surface multi-county operators</p>
    </header>

    <!-- KPI Strip -->
    <div class="kpi-strip">
        <div class="kpi-cell sky"><div class="kpi-label">Total Records</div><div class="kpi-value" id="kpiTotal">—</div><div class="kpi-sub">Business &amp; LLC entities</div></div>
        <div class="kpi-cell sky"><div class="kpi-label">Multi-County Matches</div><div class="kpi-value" id="kpiMatches">—</div><div class="kpi-sub">Found in other counties</div></div>
        <div class="kpi-cell gold"><div class="kpi-label">Sarasota+Brevard</div><div class="kpi-value" id="kpiSarasota">—</div><div class="kpi-sub">Entities in both counties</div></div>
        <div class="kpi-cell teal"><div class="kpi-label">St. Lucie+Brevard</div><div class="kpi-value" id="kpiStLucie">—</div><div class="kpi-sub">Entities in both counties</div></div>
        <div class="kpi-cell amber"><div class="kpi-label">Pinellas+Brevard</div><div class="kpi-value" id="kpiPinellas">—</div><div class="kpi-sub">Entities in both counties</div></div>
        <div class="kpi-cell sky"><div class="kpi-label">Cross-Ref Pairings</div><div class="kpi-value" id="kpiPairings">—</div><div class="kpi-sub">Total record matches</div></div>
    </div>

    <main class="main-content">

        <!-- Multi-County Entities -->
        <section class="panel wide-panel">
            <div class="panel-header">
                <div class="panel-title">Multi-County Operators</div>
                <div class="panel-sub">Entities confirmed active in Brevard + at least one other county in this database</div>
            </div>
            <div id="multiCountyList" class="mc-list"></div>
        </section>

        <!-- Top LLC Holders + Filter -->
        <div class="two-col">
            <section class="panel">
                <div class="panel-header">
                    <div class="panel-title">Top Entities by Record Count</div>
                    <div class="panel-sub">Most frequently appearing business names</div>
                </div>
                <div id="topOwnersList" class="owners-list"></div>
            </section>
            <section class="panel">
                <div class="panel-header">
                    <div class="panel-title">Cross-Reference Summary</div>
                    <div class="panel-sub">County match breakdown</div>
                </div>
                <div id="crossrefSummary" class="crossref-summary"></div>
            </section>
        </div>

        <!-- Search + Records Table -->
        <section class="panel">
            <div class="panel-header">
                <div class="panel-title">Search Business Records</div>
                <div class="filter-row">
                    <input type="text" id="searchInput" class="filter-input" placeholder="Search business name…">
                    <input type="text" id="cityInput"   class="filter-input" placeholder="Filter by city…">
                    <button class="btn btn-primary" id="searchBtn">Search</button>
                    <button class="btn btn-ghost"   id="clearBtn">Clear</button>
                    <select id="perPageSelect" class="select-input">
                        <option value="25" selected>25</option>
                        <option value="50">50</option>
                        <option value="100">100</option>
                    </select>
                </div>
            </div>
            <div class="results-count" id="resultsCount">Loading…</div>
            <div class="table-wrap">
                <table class="data-table">
                    <thead><tr>
                        <th>Business Name</th>
                        <th>Site Address</th>
                        <th>Mail / Owner</th>
                        <th>License</th>
                        <th>Account</th>
                    </tr></thead>
                    <tbody id="tableBody"></tbody>
                </table>
            </div>
            <div class="pagination-bar" id="paginationBar" style="display:none">
                <div class="pagination-info" id="paginationInfo"></div>
                <div class="pagination-controls" id="paginationCtrls"></div>
            </div>
        </section>

    </main>
    <footer class="app-footer">
        <span class="footer-text">Realtime Real Estate Tracker &mdash; Brevard County Business Intelligence</span>
        <span class="footer-db">rt_realestate &middot; brevard_llc &middot; 18,326 records</span>
    </footer>
</div>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
<script src="assets/js/app.js"></script>
</body>
</html>
