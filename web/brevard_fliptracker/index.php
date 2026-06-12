<?php $pageTitle = 'Flip Velocity Tracker · Brevard County'; ?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title><?= htmlspecialchars($pageTitle) ?></title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Montserrat:wght@300;400;500;600&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/style.css">
</head>
<body>
<div class="app-shell">

<nav class="topnav">
  <div class="topnav-brand">
    <div class="brand-emblem">B·I</div>
    <div class="brand-text">
      <span class="brand-title">Flip Velocity Tracker · Brevard County</span>
      <span class="brand-sub">Space Coast · Buy-Hold-Sell Intelligence · 2000–2025 · Proprietary Algorithm</span>
    </div>
  </div>
  <div class="topnav-meta">
    <div class="live-indicator"><div class="live-dot"></div><span>Live</span></div>
    <div class="topnav-timestamp" id="timestamp">00:00:00</div>
  </div>
</nav>

<header class="page-hero">
  <div class="hero-eyebrow">Brevard County · Space Coast Florida · Parcel Sales 2000–2025</div>
  <h1 class="hero-title">Flip <span>Velocity Tracker</span></h1>
  <p class="hero-desc">Every property sold more than once — holding periods, price gains, annualized returns, and serial flipper intelligence — data no MLS publishes. 138,568 flip pairs detected across 26 years of BCPAO deed transfer records.</p>
  <div class="hero-tags">
    <span class="hero-tag" id="tagFlips">— Total Flips</span>
    <span class="hero-tag" id="tagGain">— Avg Gain</span>
    <span class="hero-tag" id="tagValue">— Value Created</span>
    <span class="hero-tag">138,568 Flip Pairs</span>
    <span class="hero-tag">BCPAO 2000–2025</span>
  </div>
</header>

<div class="kpi-strip">
  <div class="kpi-cell teal"><div class="kpi-label">Total Flips Detected</div><div class="kpi-value" id="kpiFlips">—</div><div class="kpi-sub">Consecutive WD sales pairs</div></div>
  <div class="kpi-cell green"><div class="kpi-label">Unique Parcels</div><div class="kpi-value" id="kpiParcels">—</div><div class="kpi-sub">Properties flipped 1+ times</div></div>
  <div class="kpi-cell amber"><div class="kpi-label">Avg Price Gain</div><div class="kpi-value" id="kpiPctGain">—</div><div class="kpi-sub">Across all flip pairs</div></div>
  <div class="kpi-cell teal"><div class="kpi-label">Avg Dollar Gain</div><div class="kpi-value" id="kpiDollarGain">—</div><div class="kpi-sub">Per transaction</div></div>
  <div class="kpi-cell violet"><div class="kpi-label">Avg Hold Period</div><div class="kpi-value" id="kpiHold">—</div><div class="kpi-sub">Between buy and sell</div></div>
  <div class="kpi-cell green"><div class="kpi-label">Profitable Flips</div><div class="kpi-value" id="kpiProfitable">—</div><div class="kpi-sub">Sold above purchase price</div></div>
  <div class="kpi-cell amber"><div class="kpi-label">Total Value Created</div><div class="kpi-value" id="kpiValue">—</div><div class="kpi-sub">Sum of all gains</div></div>
  <div class="kpi-cell red"><div class="kpi-label">Best Single Flip</div><div class="kpi-value" id="kpiBest">—</div><div class="kpi-sub">Highest % gain recorded</div></div>
</div>

<main class="report-main">

  <!-- Filters -->
  <section class="filter-panel">
    <div class="filter-title">⚙ Filter Flip Data</div>
    <div class="filter-row">
      <div class="filter-group">
        <label class="filter-label">BUY YEAR FROM</label>
        <input type="number" id="fYearFrom" class="filter-input" value="2000" min="2000" max="2025">
      </div>
      <div class="filter-group">
        <label class="filter-label">BUY YEAR TO</label>
        <input type="number" id="fYearTo" class="filter-input" value="2025" min="2000" max="2025">
      </div>
      <div class="filter-group">
        <label class="filter-label">MIN % GAIN</label>
        <input type="number" id="fMinGain" class="filter-input" placeholder="e.g. 20">
      </div>
      <div class="filter-group">
        <label class="filter-label">MIN HOLD (DAYS)</label>
        <input type="number" id="fMinHold" class="filter-input" placeholder="e.g. 30">
      </div>
      <div class="filter-group">
        <label class="filter-label">MAX HOLD (DAYS)</label>
        <input type="number" id="fMaxHold" class="filter-input" placeholder="e.g. 730">
      </div>
      <div class="filter-group wide">
        <label class="filter-label">GRANTOR / SELLER NAME</label>
        <input type="text" id="fGrantor" class="filter-input" placeholder="Search seller name…">
      </div>
      <div class="filter-group">
        <label class="filter-label">ROWS / PAGE</label>
        <select id="fPerPage" class="filter-input">
          <option value="25">25</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </select>
      </div>
      <div class="filter-actions">
        <button class="btn-apply" id="btnApply">↗ APPLY</button>
        <button class="btn-clear" id="btnClear">✕ CLEAR</button>
      </div>
    </div>
  </section>

  <!-- Charts row -->
  <div class="charts-row">
    <section class="chart-section">
      <div class="section-header">
        <div class="section-num">01</div>
        <div>
          <div class="section-title">Gain Distribution</div>
          <div class="section-sub">Number of flips per return bracket</div>
        </div>
        <div class="county-badge">BREVARD</div>
      </div>
      <div class="chart-wrap"><canvas id="chartGain"></canvas></div>
    </section>
    <section class="chart-section">
      <div class="section-header">
        <div class="section-num">02</div>
        <div>
          <div class="section-title">Hold Period Distribution</div>
          <div class="section-sub">How long owners hold before flipping</div>
        </div>
        <div class="county-badge">BREVARD</div>
      </div>
      <div class="chart-wrap"><canvas id="chartHold"></canvas></div>
    </section>
  </div>

  <!-- Annual chart -->
  <section class="chart-section wide">
    <div class="section-header">
      <div class="section-num">03</div>
      <div>
        <div class="section-title">Flip Activity by Year — Volume &amp; Average Gain</div>
        <div class="section-sub">Buy year · bars = flip count · line = avg % gain · 2006–2008 negative returns visible · 2024–2025 extraordinary gains on short holds</div>
      </div>
      <div class="county-badge">2000–2025</div>
    </div>
    <div class="chart-wrap tall"><canvas id="chartAnnual"></canvas></div>
  </section>

  <!-- Serial Flippers -->
  <section class="chart-section wide">
    <div class="section-header">
      <div class="section-num">04</div>
      <div>
        <div class="section-title">Serial Flippers — Top 15 by Volume</div>
        <div class="section-sub">Entities with 3+ recorded flips · click any row to filter the table below</div>
      </div>
      <div class="county-badge">BREVARD</div>
    </div>
    <div class="flipper-table-wrap">
      <table class="flipper-table" id="flipperTable">
        <thead>
          <tr>
            <th>#</th><th>Seller / Entity</th><th>Flips</th>
            <th>Avg % Gain</th><th>Avg $ Gain</th><th>Avg Hold</th>
            <th>Total Profit</th><th>Active Years</th>
          </tr>
        </thead>
        <tbody id="flipperBody">
          <tr><td colspan="8" class="loading-cell">Loading serial flippers…</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- Flip pairs table -->
  <section class="chart-section wide">
    <div class="section-header">
      <div class="section-num">05</div>
      <div>
        <div class="section-title">Flip Transaction Records</div>
        <div class="section-sub">Click column headers to sort · filtered by controls above</div>
      </div>
      <div class="result-count" id="resultCount">Loading…</div>
    </div>
    <div class="flip-table-wrap">
      <table class="flip-table" id="flipTable">
        <thead>
          <tr>
            <th class="sortable" data-col="buy_date">Buy Date ↕</th>
            <th>Address</th>
            <th>City</th>
            <th class="sortable" data-col="buy_price">Buy Price ↕</th>
            <th class="sortable" data-col="sell_date">Sell Date ↕</th>
            <th class="sortable" data-col="sell_price">Sell Price ↕</th>
            <th class="sortable" data-col="hold_days">Hold Days ↕</th>
            <th class="sortable" data-col="pct_gain">% Gain ↕</th>
            <th class="sortable" data-col="dollar_gain">$ Gain ↕</th>
            <th>Seller</th>
          </tr>
        </thead>
        <tbody id="flipBody">
          <tr><td colspan="10" class="loading-cell">Loading flips…</td></tr>
        </tbody>
      </table>
    </div>
    <div class="pagination-bar" id="paginationBar"></div>
  </section>

</main>

<footer class="app-footer">
  <span>Flip Velocity Tracker · Brevard County Space Coast · 2000–2025</span>
  <span class="footer-db">brevard_transfers (1.9M) · BCPAO WebData · rt_realestate</span>
</footer>
</div>

<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
<script src="assets/js/app.js"></script>
</body>
</html>
