<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../includes/db.php';

set_time_limit(120);
ini_set('memory_limit','256M');

$mode     = trim($_GET['mode']     ?? 'summary');
$yearFrom = (int)($_GET['year_from'] ?? 2000);
$yearTo   = (int)($_GET['year_to']   ?? 2025);
$minGain  = (float)($_GET['min_gain'] ?? -999);
$minHold  = (int)($_GET['min_hold']  ?? 0);
$maxHold  = (int)($_GET['max_hold']  ?? 1825);
$grantor  = trim($_GET['grantor']    ?? '');
$page     = max(1, (int)($_GET['page'] ?? 1));
$perPage  = min(100, max(10, (int)($_GET['per_page'] ?? 25)));
$offset   = ($page - 1) * $perPage;
$sort     = in_array($_GET['sort']??'', ['pct_gain','dollar_gain','hold_days','buy_price','sell_price','buy_date','sell_date']) ? $_GET['sort'] : 'pct_gain';
$dir      = ($_GET['dir']??'desc') === 'asc' ? 'ASC' : 'DESC';

// Base flip pair CTE conditions
$yearCond  = "YEAR(a.SaleDate) BETWEEN $yearFrom AND $yearTo";
$holdCond  = "DATEDIFF(b.SaleDate, a.SaleDate) BETWEEN $minHold AND $maxHold";
$gainCond  = $minGain > -999 ? "AND ROUND((b.SalePrice-a.SalePrice)/a.SalePrice*100,1) >= $minGain" : "";
$grantorCond = $grantor !== '' ? "AND a.PriorOwner LIKE :grantor" : "";

$baseWhere = "
    a.DeedCode='WD' AND a.QualifiedSaleFlag=1
    AND a.SalePrice BETWEEN 50000 AND 5000000
    AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
    AND b.SalePrice BETWEEN 50000 AND 5000000
    AND $yearCond AND $holdCond
    $gainCond $grantorCond
    AND NOT EXISTS (
        SELECT 1 FROM brevard_transfers c
        WHERE c.PropertyID=a.PropertyID
        AND c.SaleDate>a.SaleDate AND c.SaleDate<b.SaleDate
        AND c.DeedCode='WD' AND c.QualifiedSaleFlag=1
    )
";

try {
    $pdo = getDBConnection();
    $pdo->exec("SET SESSION sql_mode=''");

    if ($mode === 'summary') {

        // ── Annual stats ──────────────────────────────────────
        $annual = $pdo->query("
            SELECT
                YEAR(a.SaleDate) AS buy_yr,
                COUNT(*) AS flips,
                ROUND(AVG(DATEDIFF(b.SaleDate,a.SaleDate)),0) AS avg_hold_days,
                ROUND(AVG((b.SalePrice-a.SalePrice)/a.SalePrice*100),1) AS avg_pct_gain,
                ROUND(AVG(b.SalePrice-a.SalePrice),0) AS avg_dollar_gain,
                SUM(CASE WHEN b.SalePrice>a.SalePrice THEN 1 ELSE 0 END) AS profitable,
                ROUND(SUM(b.SalePrice-a.SalePrice)/1e6,1) AS total_value_m
            FROM brevard_transfers a
            JOIN brevard_transfers b ON b.PropertyID=a.PropertyID
                AND b.SaleDate>a.SaleDate
                AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
                AND b.SalePrice BETWEEN 50000 AND 5000000
            WHERE a.DeedCode='WD' AND a.QualifiedSaleFlag=1
                AND a.SalePrice BETWEEN 50000 AND 5000000
                AND DATEDIFF(b.SaleDate,a.SaleDate) BETWEEN 1 AND 1825
                AND NOT EXISTS (
                    SELECT 1 FROM brevard_transfers c
                    WHERE c.PropertyID=a.PropertyID
                    AND c.SaleDate>a.SaleDate AND c.SaleDate<b.SaleDate
                    AND c.DeedCode='WD' AND c.QualifiedSaleFlag=1
                )
                AND YEAR(a.SaleDate) BETWEEN 2000 AND 2025
            GROUP BY YEAR(a.SaleDate) ORDER BY buy_yr
        ")->fetchAll();

        // ── Gain distribution buckets ─────────────────────────
        $gainDist = $pdo->query("
            SELECT
                CASE
                    WHEN (b.SalePrice-a.SalePrice)/a.SalePrice*100 < 0    THEN 'Loss'
                    WHEN (b.SalePrice-a.SalePrice)/a.SalePrice*100 < 10   THEN '0–10%'
                    WHEN (b.SalePrice-a.SalePrice)/a.SalePrice*100 < 25   THEN '10–25%'
                    WHEN (b.SalePrice-a.SalePrice)/a.SalePrice*100 < 50   THEN '25–50%'
                    WHEN (b.SalePrice-a.SalePrice)/a.SalePrice*100 < 100  THEN '50–100%'
                    WHEN (b.SalePrice-a.SalePrice)/a.SalePrice*100 < 200  THEN '100–200%'
                    ELSE '200%+'
                END AS bucket,
                COUNT(*) AS cnt
            FROM brevard_transfers a
            JOIN brevard_transfers b ON b.PropertyID=a.PropertyID
                AND b.SaleDate>a.SaleDate
                AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
                AND b.SalePrice BETWEEN 50000 AND 5000000
            WHERE a.DeedCode='WD' AND a.QualifiedSaleFlag=1
                AND a.SalePrice BETWEEN 50000 AND 5000000
                AND DATEDIFF(b.SaleDate,a.SaleDate) BETWEEN 1 AND 1825
                AND NOT EXISTS (
                    SELECT 1 FROM brevard_transfers c
                    WHERE c.PropertyID=a.PropertyID
                    AND c.SaleDate>a.SaleDate AND c.SaleDate<b.SaleDate
                    AND c.DeedCode='WD' AND c.QualifiedSaleFlag=1
                )
                AND YEAR(a.SaleDate) BETWEEN 2000 AND 2025
            GROUP BY bucket ORDER BY MIN((b.SalePrice-a.SalePrice)/a.SalePrice*100)
        ")->fetchAll();

        // ── Hold period distribution ──────────────────────────
        $holdDist = $pdo->query("
            SELECT
                CASE
                    WHEN DATEDIFF(b.SaleDate,a.SaleDate) <= 90   THEN '0–90 days'
                    WHEN DATEDIFF(b.SaleDate,a.SaleDate) <= 180  THEN '91–180 days'
                    WHEN DATEDIFF(b.SaleDate,a.SaleDate) <= 365  THEN '181–365 days'
                    WHEN DATEDIFF(b.SaleDate,a.SaleDate) <= 730  THEN '1–2 years'
                    WHEN DATEDIFF(b.SaleDate,a.SaleDate) <= 1095 THEN '2–3 years'
                    ELSE '3–5 years'
                END AS bucket,
                COUNT(*) AS cnt,
                ROUND(AVG((b.SalePrice-a.SalePrice)/a.SalePrice*100),1) AS avg_gain
            FROM brevard_transfers a
            JOIN brevard_transfers b ON b.PropertyID=a.PropertyID
                AND b.SaleDate>a.SaleDate
                AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
                AND b.SalePrice BETWEEN 50000 AND 5000000
            WHERE a.DeedCode='WD' AND a.QualifiedSaleFlag=1
                AND a.SalePrice BETWEEN 50000 AND 5000000
                AND DATEDIFF(b.SaleDate,a.SaleDate) BETWEEN 1 AND 1825
                AND NOT EXISTS (
                    SELECT 1 FROM brevard_transfers c
                    WHERE c.PropertyID=a.PropertyID
                    AND c.SaleDate>a.SaleDate AND c.SaleDate<b.SaleDate
                    AND c.DeedCode='WD' AND c.QualifiedSaleFlag=1
                )
                AND YEAR(a.SaleDate) BETWEEN 2000 AND 2025
            GROUP BY bucket ORDER BY MIN(DATEDIFF(b.SaleDate,a.SaleDate))
        ")->fetchAll();

        // ── Serial flippers ───────────────────────────────────
        $serialFlippers = $pdo->query("
            SELECT
                a.PriorOwner AS seller,
                COUNT(*) AS flip_count,
                ROUND(AVG((b.SalePrice-a.SalePrice)/a.SalePrice*100),1) AS avg_pct_gain,
                ROUND(AVG(b.SalePrice-a.SalePrice),0) AS avg_dollar_gain,
                ROUND(AVG(DATEDIFF(b.SaleDate,a.SaleDate)),0) AS avg_hold_days,
                ROUND(SUM(b.SalePrice-a.SalePrice)/1e6,2) AS total_profit_m,
                MIN(YEAR(a.SaleDate)) AS first_yr,
                MAX(YEAR(a.SaleDate)) AS last_yr
            FROM brevard_transfers a
            JOIN brevard_transfers b ON b.PropertyID=a.PropertyID
                AND b.SaleDate>a.SaleDate
                AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
                AND b.SalePrice BETWEEN 50000 AND 5000000
            WHERE a.DeedCode='WD' AND a.QualifiedSaleFlag=1
                AND a.SalePrice BETWEEN 50000 AND 5000000
                AND DATEDIFF(b.SaleDate,a.SaleDate) BETWEEN 1 AND 1825
                AND NOT EXISTS (
                    SELECT 1 FROM brevard_transfers c
                    WHERE c.PropertyID=a.PropertyID
                    AND c.SaleDate>a.SaleDate AND c.SaleDate<b.SaleDate
                    AND c.DeedCode='WD' AND c.QualifiedSaleFlag=1
                )
                AND a.PriorOwner IS NOT NULL AND a.PriorOwner != ''
            GROUP BY a.PriorOwner HAVING flip_count >= 3
            ORDER BY flip_count DESC LIMIT 15
        ")->fetchAll();

        // ── KPIs ─────────────────────────────────────────────
        $kpi = $pdo->query("
            SELECT
                COUNT(*) AS total_flips,
                COUNT(DISTINCT a.PropertyID) AS unique_parcels,
                ROUND(AVG((b.SalePrice-a.SalePrice)/a.SalePrice*100),1) AS avg_pct_gain,
                ROUND(AVG(b.SalePrice-a.SalePrice),0) AS avg_dollar_gain,
                ROUND(AVG(DATEDIFF(b.SaleDate,a.SaleDate)),0) AS avg_hold_days,
                SUM(CASE WHEN b.SalePrice>a.SalePrice THEN 1 ELSE 0 END) AS profitable,
                ROUND(SUM(CASE WHEN b.SalePrice>a.SalePrice THEN b.SalePrice-a.SalePrice ELSE 0 END)/1e6,1) AS total_value_m,
                ROUND(MAX((b.SalePrice-a.SalePrice)/a.SalePrice*100),1) AS best_flip_pct
            FROM brevard_transfers a
            JOIN brevard_transfers b ON b.PropertyID=a.PropertyID
                AND b.SaleDate>a.SaleDate
                AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
                AND b.SalePrice BETWEEN 50000 AND 5000000
            WHERE a.DeedCode='WD' AND a.QualifiedSaleFlag=1
                AND a.SalePrice BETWEEN 50000 AND 5000000
                AND DATEDIFF(b.SaleDate,a.SaleDate) BETWEEN 1 AND 1825
                AND NOT EXISTS (
                    SELECT 1 FROM brevard_transfers c
                    WHERE c.PropertyID=a.PropertyID
                    AND c.SaleDate>a.SaleDate AND c.SaleDate<b.SaleDate
                    AND c.DeedCode='WD' AND c.QualifiedSaleFlag=1
                )
                AND YEAR(a.SaleDate) BETWEEN 2000 AND 2025
        ")->fetch();

        echo json_encode([
            'success'        => true,
            'mode'           => 'summary',
            'kpi'            => $kpi,
            'annual'         => $annual,
            'gainDist'       => $gainDist,
            'holdDist'       => $holdDist,
            'serialFlippers' => $serialFlippers,
        ]);

    } elseif ($mode === 'flips') {

        $params = [];
        if ($grantor !== '') $params[':grantor'] = '%' . $grantor . '%';

        $countSql = "
            SELECT COUNT(*) FROM brevard_transfers a
            JOIN brevard_transfers b ON b.PropertyID=a.PropertyID
                AND b.SaleDate>a.SaleDate
                AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
                AND b.SalePrice BETWEEN 50000 AND 5000000
            WHERE $baseWhere
        ";
        $cs = $pdo->prepare($countSql);
        $cs->execute($params);
        $total = (int)$cs->fetchColumn();

        $dataSql = "
            SELECT
                a.PropertyID,
                p.LocAddressFormatted,
                p.LocCity AS city,
                a.PriorOwner AS seller,
                a.SaleDate AS buy_date,
                a.SalePrice AS buy_price,
                b.SaleDate AS sell_date,
                b.SalePrice AS sell_price,
                DATEDIFF(b.SaleDate,a.SaleDate) AS hold_days,
                ROUND((b.SalePrice-a.SalePrice)/a.SalePrice*100,1) AS pct_gain,
                ROUND(b.SalePrice-a.SalePrice,0) AS dollar_gain,
                b.PriorOwner AS end_seller,
                a.DeedDescription AS deed_type
            FROM brevard_transfers a
            JOIN brevard_transfers b ON b.PropertyID=a.PropertyID
                AND b.SaleDate>a.SaleDate
                AND b.DeedCode='WD' AND b.QualifiedSaleFlag=1
                AND b.SalePrice BETWEEN 50000 AND 5000000
            LEFT JOIN brevard_properties p ON p.PropertyID=a.PropertyID
            WHERE $baseWhere
            ORDER BY $sort $dir
            LIMIT $perPage OFFSET $offset
        ";
        $ds = $pdo->prepare($dataSql);
        $ds->execute($params);

        echo json_encode([
            'success'  => true,
            'mode'     => 'flips',
            'total'    => $total,
            'page'     => $page,
            'pages'    => (int)ceil($total / $perPage),
            'per_page' => $perPage,
            'flips'    => $ds->fetchAll(),
        ]);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
