<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../includes/db.php';
try {
    $pdo = getDBConnection();
    $pdo->exec("SET SESSION sql_mode=''");

    // Simple count - no heavy joins
    $total = (int)$pdo->query("SELECT COUNT(*) FROM brevard_llc")->fetchColumn();

    // Top owners - simple group by
    $topOwners = $pdo->query("
        SELECT BusinessName AS name, COUNT(*) AS cnt,
               MIN(BusinessSiteAddress) AS address
        FROM brevard_llc
        WHERE BusinessName != ''
        GROUP BY BusinessName
        ORDER BY cnt DESC
        LIMIT 15
    ")->fetchAll();

    // Crossref summary - already indexed, fast
    $crossref = $pdo->query("
        SELECT counties_matched,
               COUNT(DISTINCT entity_name) AS entities,
               COUNT(*) AS pairings
        FROM llc_county_crossref
        WHERE counties_matched LIKE '%Brevard%'
        GROUP BY counties_matched
        ORDER BY entities DESC
    ")->fetchAll();

    // Multi-county entities - limit tightly
    $multiCounty = $pdo->query("
        SELECT entity_name, counties_matched,
               brevard_site_address, brevard_business_name
        FROM llc_county_crossref
        WHERE counties_matched LIKE '%Brevard%'
        GROUP BY entity_name, counties_matched
        ORDER BY counties_matched, entity_name
        LIMIT 100
    ")->fetchAll();

    echo json_encode(['success'=>true,'data'=>[
        'total'       => $total,
        'topOwners'   => $topOwners,
        'crossref'    => $crossref,
        'multiCounty' => $multiCounty,
    ]]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'error'=>$e->getMessage()]);
}
