<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../includes/db.php';

$search  = trim($_GET['search']   ?? '');
$city    = trim($_GET['city']     ?? '');
$page    = max(1,(int)($_GET['page']     ?? 1));
$perPage = min(100,max(10,(int)($_GET['per_page'] ?? 25)));
$offset  = ($page-1)*$perPage;

$allowedSort = ['BusinessName','BusinessSiteAddress','cnt'];
$sort = 'BusinessName';
$dir  = 'ASC';

try {
    $pdo = getDBConnection();
    $pdo->exec("SET SESSION sql_mode=''");

    $conditions = []; $params = [];
    if ($search !== '') {
        $conditions[] = 'BusinessName LIKE :search';
        $params[':search'] = '%'.$search.'%';
    }
    if ($city !== '') {
        $conditions[] = 'BusinessSiteAddress LIKE :city';
        $params[':city'] = '%'.$city.'%';
    }
    $where = $conditions ? 'WHERE '.implode(' AND ',$conditions) : '';

    $total = (int)$pdo->prepare("SELECT COUNT(*) FROM brevard_llc $where")->execute($params) ? 0 : 0;
    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM brevard_llc $where");
    $countStmt->execute($params);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare("
        SELECT id, PropertyID, Account, BusinessName,
               BusinessSiteAddress, BusinessMailAddress, BusinessLicense,
               MailFormatted1, MailFormatted2, MailFormatted3, MailFormatted4
        FROM brevard_llc
        $where
        ORDER BY BusinessName ASC
        LIMIT $perPage OFFSET $offset
    ");
    $stmt->execute($params);
    $records = $stmt->fetchAll();

    echo json_encode([
        'success' => true,
        'total'   => $total,
        'page'    => $page,
        'per_page'=> $perPage,
        'pages'   => (int)ceil($total/$perPage),
        'records' => $records,
    ]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success'=>false,'error'=>$e->getMessage()]);
}
