<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../includes/db.php';

set_time_limit(120);
ini_set('memory_limit','256M');

try {
    $pdo = getDBConnection();
    $pdo->exec("SET SESSION sql_mode=''");

    // ── 1. Annual price cycle ─────────────────────────────────
    $priceCycleRaw = $pdo->query("
        SELECT YEAR(SaleDate) AS yr,
            COUNT(*) AS sales,
            ROUND(AVG(CASE WHEN SalePrice BETWEEN 50000 AND 5000000 THEN SalePrice END),0) AS avg_price
        FROM brevard_transfers
        WHERE QualifiedSaleFlag=1 AND YEAR(SaleDate) BETWEEN 2000 AND 2025
        GROUP BY YEAR(SaleDate) ORDER BY yr
    ")->fetchAll();

    // Compute YoY in PHP
    $priceCycle = [];
    $prevPrice = null;
    foreach ($priceCycleRaw as $r) {
        $yoy = null;
        if ($prevPrice && $prevPrice > 0 && $r['avg_price'])
            $yoy = round(($r['avg_price'] - $prevPrice) / $prevPrice * 100, 1);
        $r['yoy_pct'] = $yoy;
        $priceCycle[] = $r;
        $prevPrice = $r['avg_price'];
    }

    // Build price-by-year lookup for S/R
    $priceByYear = [];
    foreach ($priceCycle as $r) {
        if ($r['avg_price']) $priceByYear[(int)$r['yr']] = (float)$r['avg_price'];
    }

    // ── 2. Investor vs Owner trend ────────────────────────────
    $investorTrend = $pdo->query("
        SELECT YEAR(t.SaleDate) AS yr,
            COUNT(*) AS sales,
            SUM(CASE WHEN e.PropertyID IS NOT NULL THEN 1 ELSE 0 END) AS owner_occ,
            SUM(CASE WHEN e.PropertyID IS NULL THEN 1 ELSE 0 END) AS investor,
            ROUND(SUM(CASE WHEN e.PropertyID IS NULL THEN 1 ELSE 0 END)*100.0/COUNT(*),1) AS investor_pct
        FROM brevard_transfers t
        JOIN brevard_properties p ON p.PropertyID=t.PropertyID
        LEFT JOIN (SELECT DISTINCT PropertyID FROM brevard_exemptions
                   WHERE ExemptCode IN ('HEX1','HEX2')) e ON e.PropertyID=t.PropertyID
        WHERE t.QualifiedSaleFlag=1 AND t.SalePrice BETWEEN 50000 AND 5000000
          AND p.LandUseCode='0110' AND YEAR(t.SaleDate) BETWEEN 2000 AND 2025
        GROUP BY YEAR(t.SaleDate) ORDER BY yr
    ")->fetchAll();

    // ── 3. Price tier shift ───────────────────────────────────
    $tierShift = $pdo->query("
        SELECT YEAR(t.SaleDate) AS yr,
            SUM(CASE WHEN t.SalePrice < 200000 THEN 1 ELSE 0 END) AS under_200k,
            SUM(CASE WHEN t.SalePrice BETWEEN 200000 AND 350000 THEN 1 ELSE 0 END) AS t200_350k,
            SUM(CASE WHEN t.SalePrice BETWEEN 350001 AND 500000 THEN 1 ELSE 0 END) AS t350_500k,
            SUM(CASE WHEN t.SalePrice BETWEEN 500001 AND 750000 THEN 1 ELSE 0 END) AS t500_750k,
            SUM(CASE WHEN t.SalePrice > 750000 THEN 1 ELSE 0 END) AS over_750k,
            COUNT(*) AS total
        FROM brevard_transfers t
        WHERE t.QualifiedSaleFlag=1 AND t.SalePrice BETWEEN 50000 AND 5000000
          AND YEAR(t.SaleDate) BETWEEN 2019 AND 2025
        GROUP BY YEAR(t.SaleDate) ORDER BY yr
    ")->fetchAll();

    // ── 4. City value comparison ──────────────────────────────
    $cityBreakdown = $pdo->query("
        SELECT p.LocCity AS city,
            COUNT(DISTINCT p.PropertyID) AS props,
            ROUND(AVG(p.MarketValueCur),0) AS avg_value,
            ROUND(SUM(CASE WHEN p.MailState!='FL' AND p.MailState IS NOT NULL
                AND p.MailState!='' THEN 1 ELSE 0 END)*100.0/COUNT(*),1) AS oos_pct
        FROM brevard_properties p
        WHERE p.LandUseCode='0110' AND p.LocCity IS NOT NULL
          AND p.LocCity!='' AND p.MarketValueCur > 50000
        GROUP BY p.LocCity HAVING props >= 500
        ORDER BY avg_value DESC LIMIT 12
    ")->fetchAll();

    // ── 5. Building vintage ───────────────────────────────────
    $vintage = $pdo->query("
        SELECT
            CASE
                WHEN b.YearBuilt < 1970 THEN 'Pre-1970'
                WHEN b.YearBuilt BETWEEN 1970 AND 1979 THEN '1970s'
                WHEN b.YearBuilt BETWEEN 1980 AND 1989 THEN '1980s'
                WHEN b.YearBuilt BETWEEN 1990 AND 1999 THEN '1990s'
                WHEN b.YearBuilt BETWEEN 2000 AND 2009 THEN '2000s'
                WHEN b.YearBuilt BETWEEN 2010 AND 2019 THEN '2010s'
                WHEN b.YearBuilt >= 2020 THEN '2020s'
            END AS era,
            COUNT(*) AS parcels,
            ROUND(AVG(b.HeatedArea),0) AS avg_sqft,
            ROUND(AVG(p.MarketValueCur),0) AS avg_value
        FROM brevard_buildings b
        JOIN brevard_properties p ON p.PropertyID=b.PropertyID
        WHERE p.LandUseCode='0110' AND b.YearBuilt BETWEEN 1900 AND 2025
          AND p.MarketValueCur > 10000
        GROUP BY era ORDER BY MIN(b.YearBuilt)
    ")->fetchAll();

    // ── 6. OOS by city ────────────────────────────────────────
    $oosCity = $pdo->query("
        SELECT p.LocCity AS city,
            COUNT(*) AS total,
            SUM(CASE WHEN p.MailState!='FL' AND p.MailState IS NOT NULL
                AND p.MailState!='' THEN 1 ELSE 0 END) AS out_of_state,
            ROUND(SUM(CASE WHEN p.MailState!='FL' AND p.MailState IS NOT NULL
                AND p.MailState!='' THEN 1 ELSE 0 END)*100.0/COUNT(*),1) AS oos_pct
        FROM brevard_properties p
        WHERE p.LandUseCode='0110' AND p.LocCity IS NOT NULL AND p.LocCity!=''
        GROUP BY p.LocCity HAVING total >= 500
        ORDER BY oos_pct DESC LIMIT 12
    ")->fetchAll();

    // ── 7. Sales volume ───────────────────────────────────────
    $salesVolume = $pdo->query("
        SELECT YEAR(SaleDate) AS yr, COUNT(*) AS sales,
            SUM(CASE WHEN QualifiedSaleFlag=1 THEN 1 ELSE 0 END) AS qualified
        FROM brevard_transfers
        WHERE YEAR(SaleDate) BETWEEN 2000 AND 2025 AND SalePrice > 0
        GROUP BY YEAR(SaleDate) ORDER BY yr
    ")->fetchAll();

    // ── 8. Top distributors (sellers above R1) ────────────────
    $p2024 = $priceByYear[2024] ?? 408000;
    $hi = $p2024 * 1.12; $lo = $p2024 * 0.88;
    $pp = ($hi + $lo + $p2024) / 3;
    $r1 = round(2*$pp - $lo, -3);

    $topDistributors = $pdo->query("
        SELECT p.Owner1 AS name,
            COUNT(*) AS sales,
            ROUND(AVG(t.SalePrice),0) AS avg_price,
            ROUND(SUM(t.SalePrice)/1e6,1) AS total_volume_m,
            MAX(t.SaleDate) AS last_sale,
            p.LocCity AS city
        FROM brevard_transfers t
        JOIN brevard_properties p ON p.PropertyID=t.PropertyID
        WHERE t.QualifiedSaleFlag=1
          AND t.SalePrice >= {$r1}
          AND YEAR(t.SaleDate) BETWEEN 2021 AND 2025
          AND p.Owner1 IS NOT NULL AND p.Owner1 NOT LIKE 'CONFIDENTIAL%'
        GROUP BY p.Owner1, p.LocCity
        HAVING sales >= 2
        ORDER BY total_volume_m DESC LIMIT 10
    ")->fetchAll();

    // ── 9. Top accumulators (buyers in accumulation zone) ─────
    $trough = min(array_filter(array_map(fn($y) => $priceByYear[$y] ?? null,
        [2008,2009,2010,2011,2012,2013])));
    $accLo = round($trough * 1.3, -3);
    $s1 = round(2*$pp - $hi, -3);

    $topAccumulators = $pdo->query("
        SELECT p.Owner1 AS name,
            COUNT(*) AS purchases,
            ROUND(AVG(t.SalePrice),0) AS avg_price,
            ROUND(SUM(t.SalePrice)/1e6,1) AS total_volume_m,
            MAX(t.SaleDate) AS last_buy,
            p.LocCity AS city
        FROM brevard_transfers t
        JOIN brevard_properties p ON p.PropertyID=t.PropertyID
        WHERE t.QualifiedSaleFlag=1
          AND t.SalePrice BETWEEN {$accLo} AND {$s1}
          AND YEAR(t.SaleDate) BETWEEN 2021 AND 2025
          AND p.Owner1 IS NOT NULL AND p.Owner1 NOT LIKE 'CONFIDENTIAL%'
        GROUP BY p.Owner1, p.LocCity
        HAVING purchases >= 2
        ORDER BY purchases DESC LIMIT 10
    ")->fetchAll();

    // ── 10. S/R Levels ───────────────────────────────────────
    $peak_price = 0; $peak_yr = 2005;
    foreach ([2003,2004,2005,2006,2007] as $y) {
        if (isset($priceByYear[$y]) && $priceByYear[$y] > $peak_price) {
            $peak_price = $priceByYear[$y]; $peak_yr = $y;
        }
    }
    $trough_price = PHP_INT_MAX; $trough_yr = 2009;
    foreach ([2008,2009,2010,2011,2012] as $y) {
        if (isset($priceByYear[$y]) && $priceByYear[$y] < $trough_price) {
            $trough_price = $priceByYear[$y]; $trough_yr = $y;
        }
    }
    if ($trough_price === PHP_INT_MAX) $trough_price = 190000;
    $covid_low  = $priceByYear[2019] ?? $priceByYear[2020] ?? 280000;
    $p2022      = $priceByYear[2022] ?? 382000;
    $r2 = round($pp + ($hi - $lo), -3);
    $s2 = round($pp - ($hi - $lo), -3);
    $ppR = round($pp, -3);

    $last_avg = end($priceCycle)['avg_price'] ?? $p2024;
    if ($last_avg < $s1) $bias = 'BEARISH';
    elseif ($last_avg > $ppR) $bias = 'BULLISH';
    else $bias = 'RANGING';

    $srLevels = [
        'support' => [
            ['price'=>round($trough_price,-3), 'label'=>"S4 · {$trough_yr} Absolute Trough", 'note'=>'Lowest avg price in 25 years — historic structural floor', 'strength'=>'major'],
            ['price'=>round($trough_price*1.3,-3), 'label'=>'S3 · Post-Crash Base 2010–2013', 'note'=>'Multi-year consolidation floor — major structural support', 'strength'=>'major'],
            ['price'=>round($covid_low,-3), 'label'=>'S2 · Pre-COVID Base / 2019 Entry', 'note'=>'Mid-cycle support — tested and held during COVID shock', 'strength'=>'mid'],
            ['price'=>$s1, 'label'=>'S1 · Current Primary Support', 'note'=>'2024 pivot-derived floor — actively defending this level', 'strength'=>'current'],
        ],
        'resistance' => [
            ['price'=>round($p2022*0.88,-3), 'label'=>'R1 · 2022 High — Pivot Zone', 'note'=>'Former resistance now acting as support/pivot flip level', 'strength'=>'mid'],
            ['price'=>round($p2024,-3), 'label'=>'R2 · 2024 Annual Peak ← TESTING NOW', 'note'=>'Current primary resistance — 2025 price clustering here', 'strength'=>'current'],
            ['price'=>round($ppR*1.12,-3), 'label'=>'R3 · Projected Breakout Target', 'note'=>'Next resistance if current level breaks — R2 2025 pivot', 'strength'=>'target'],
            ['price'=>$r2, 'label'=>'R4 · 2024 Pivot R2', 'note'=>'Major long-term resistance — bull case target', 'strength'=>'major'],
        ],
        'pivot' => ['pp'=>$ppR,'r1'=>$r1,'r2'=>$r2,'s1'=>$s1,'s2'=>$s2,'year'=>2024,'base_price'=>round($p2024,-3)],
        'bias'   => $bias,
        'acc_zone' => ['lo' => round($trough_price*1.3,-3), 'hi' => $s1],
        'dist_zone'=> ['lo' => round($p2022*0.88,-3),        'hi' => $r2],
    ];

    // ── 11. Market Stress Index ────────────────────────────────
    $stressIndex = $pdo->query("
        SELECT YEAR(SaleDate) AS yr,
            COUNT(*) AS total,
            ROUND(SUM(CASE WHEN DeedCode='QC' THEN 1 ELSE 0 END)*100.0/COUNT(*),2) AS qc_pct,
            ROUND(SUM(CASE WHEN DeedCode IN('CT','XD','FJ') THEN 1 ELSE 0 END)*100.0/COUNT(*),2) AS foreclosure_pct,
            ROUND(SUM(CASE WHEN DeedCode IN('QC','CT','TD','XD','FJ') THEN 1 ELSE 0 END)*100.0/COUNT(*),2) AS total_stress
        FROM brevard_transfers
        WHERE YEAR(SaleDate) BETWEEN 2000 AND 2025
        GROUP BY YEAR(SaleDate) ORDER BY yr
    ")->fetchAll();

    // ── KPIs ─────────────────────────────────────────────────
    $kpi = $pdo->query("
        SELECT
            (SELECT COUNT(*) FROM brevard_properties WHERE LandUseCode='0110') AS sfr_total,
            (SELECT ROUND(AVG(SalePrice),0) FROM brevard_transfers
             WHERE QualifiedSaleFlag=1 AND YEAR(SaleDate)=2025
               AND SalePrice BETWEEN 50000 AND 5000000) AS avg_sale_2025,
            (SELECT ROUND(AVG(SalePrice),0) FROM brevard_transfers
             WHERE QualifiedSaleFlag=1 AND YEAR(SaleDate)=2020
               AND SalePrice BETWEEN 50000 AND 5000000) AS avg_sale_2020,
            (SELECT COUNT(*) FROM brevard_properties
             WHERE MailState!='FL' AND MailState IS NOT NULL AND MailState!=''
               AND LandUseCode='0110') AS oos_owners,
            (SELECT ROUND(AVG(b.HeatedArea),0) FROM brevard_buildings b
             JOIN brevard_properties p ON p.PropertyID=b.PropertyID
             WHERE p.LandUseCode='0110' AND b.HeatedArea BETWEEN 500 AND 10000) AS avg_sqft
    ")->fetch();

    $apprec = 0;
    if ($kpi['avg_sale_2020'] > 0)
        $apprec = round(($kpi['avg_sale_2025'] - $kpi['avg_sale_2020']) / $kpi['avg_sale_2020'] * 100, 1);

    // Investor % 2025
    $inv2025 = 0;
    foreach ($investorTrend as $r) {
        if ($r['yr'] == 2025) { $inv2025 = $r['investor_pct']; break; }
    }

    echo json_encode([
        'success'          => true,
        'priceCycle'       => $priceCycle,
        'investorTrend'    => $investorTrend,
        'tierShift'        => $tierShift,
        'cityBreakdown'    => $cityBreakdown,
        'vintage'          => $vintage,
        'oosCity'          => $oosCity,
        'salesVolume'      => $salesVolume,
        'topDistributors'  => $topDistributors,
        'topAccumulators'  => $topAccumulators,
        'srLevels'         => $srLevels,
        'kpi'              => $kpi,
        'appreciation'     => $apprec,
        'investor_pct_2025'=> (float)$inv2025,
        'useBreakdown' => $pdo->query("SELECT LandUseCode, LandUseDesc, COUNT(*) AS cnt, ROUND(AVG(CASE WHEN MarketValueCur>0 THEN MarketValueCur END),0) AS avg_value FROM brevard_properties WHERE LandUseCode IS NOT NULL AND LandUseCode!='' GROUP BY LandUseCode, LandUseDesc ORDER BY cnt DESC LIMIT 12")->fetchAll(),
        'stressIndex'      => $stressIndex,
        'findings' => [
            'peak_price'  => round($peak_price, -3),
            'peak_yr'     => $peak_yr,
            'trough_price'=> round($trough_price, -3),
            'trough_yr'   => $trough_yr,
            'p2024'       => round($p2024, -3),
            'p2025'       => round($priceByYear[2025] ?? $p2024, -3),
            'drop_pct'    => $peak_price > 0 ? round(($trough_price-$peak_price)/$peak_price*100,1) : 0,
            'recovery_pct'=> $trough_price > 0 ? round(($p2024-$trough_price)/$trough_price*100,1) : 0,
        ],
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
