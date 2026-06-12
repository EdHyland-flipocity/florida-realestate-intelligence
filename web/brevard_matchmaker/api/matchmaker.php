<?php
header('Content-Type: application/json');
require_once __DIR__ . '/../includes/db.php';

set_time_limit(30);
ini_set('memory_limit','128M');

$mode      = trim($_GET['mode']      ?? 'matches');
$city      = trim($_GET['city']      ?? '');
$tier      = trim($_GET['tier']      ?? '');
$seller_id = (int)($_GET['seller_id'] ?? 0);
$buyer_name= trim($_GET['buyer']     ?? '');
$page      = max(1,  (int)($_GET['page']     ?? 1));
$perPage   = min(10, max(5, (int)($_GET['per_page'] ?? 10)));
$offset    = ($page - 1) * $perPage;

try {
    $pdo = getDBConnection();
    $pdo->exec("SET SESSION sql_mode=''");

    if ($mode === 'matches') {

        $cond = ['ms.score >= 60'];
        $params = [];
        if ($city !== '') { $cond[] = 'ms.LocCity = :city';    $params[':city'] = $city; }
        if ($tier !== '') { $cond[] = 'ms.price_tier = :tier'; $params[':tier'] = $tier; }
        $w = 'WHERE ' . implode(' AND ', $cond);

        $cs = $pdo->prepare("SELECT COUNT(*) FROM brevard_motivated_sellers ms $w");
        $cs->execute($params);
        $total = (int)$cs->fetchColumn();

        $st = $pdo->prepare("
            SELECT ms.*
            FROM brevard_motivated_sellers ms
            $w ORDER BY ms.score DESC, ms.SalePrice DESC
            LIMIT $perPage OFFSET $offset
        ");
        $st->execute($params);
        $sellers = $st->fetchAll();

        // Load buyers into memory for PHP matching
        $allBuyers = $pdo->query("
            SELECT BuyerName, IsEntity, TotalPurchases,
                AvgPrice, MinPrice, MaxPrice, PriceTier,
                PrimaryCity, Cities, CitiesCount,
                BuyScore, MailState, LastBuy, RecentProperties
            FROM brevard_motivated_buyers
            WHERE BuyScore >= 40
            ORDER BY BuyScore DESC
        ")->fetchAll();

        foreach ($sellers as &$s) {
            $sCity  = $s['LocCity'];
            $sTier  = $s['price_tier'];
            $sPrice = floatval($s['SalePrice']);
            $scored = [];

            foreach ($allBuyers as $b) {
                if (strcasecmp(trim($b['BuyerName']), trim($s['Owner1'])) === 0) continue;
                $ms = 0;
                if ($b['PrimaryCity'] === $sCity ||
                    strpos($b['Cities'] ?? '', $sCity) !== false) $ms += 40;
                if ($b['PriceTier'] === $sTier) $ms += 30;
                elseif (floatval($b['MinPrice']) <= $sPrice &&
                        floatval($b['MaxPrice']) >= $sPrice) $ms += 20;
                $last = $b['LastBuy'] ? strtotime($b['LastBuy']) : 0;
                $ms += $last > strtotime('-12 months') ? 10 : 5;
                if ($b['BuyScore'] >= 70) $ms += 10;
                if ($ms >= 30) $scored[] = array_merge($b, ['match_score' => $ms]);
            }
            usort($scored, fn($a,$b) => $b['match_score'] - $a['match_score']);
            $s['matched_buyers'] = array_slice($scored, 0, 4);
        }

        $summary = $pdo->query("
            SELECT
                (SELECT COUNT(*) FROM brevard_motivated_sellers WHERE score>=40)   AS total_sellers,
                (SELECT COUNT(*) FROM brevard_motivated_sellers WHERE score>=80)   AS hot_sellers,
                (SELECT COUNT(*) FROM brevard_motivated_buyers)                    AS total_buyers,
                (SELECT COUNT(*) FROM brevard_motivated_buyers WHERE BuyScore>=70) AS hot_buyers,
                (SELECT COUNT(*) FROM brevard_motivated_buyers WHERE IsEntity=1)   AS entity_buyers,
                (SELECT COUNT(*) FROM brevard_motivated_buyers
                 WHERE LastBuy >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH))           AS recent_buyers
        ")->fetch();

        $cities = $pdo->query("
            SELECT LocCity AS city, COUNT(*) AS sellers,
                SUM(CASE WHEN score>=60 THEN 1 ELSE 0 END) AS hot_warm
            FROM brevard_motivated_sellers
            WHERE score>=60 AND LocCity IS NOT NULL AND LocCity!=''
            GROUP BY LocCity HAVING sellers>=5
            ORDER BY sellers DESC LIMIT 15
        ")->fetchAll();

        echo json_encode([
            'success'  => true, 'mode' => 'matches',
            'total'    => $total, 'page' => $page,
            'pages'    => (int)ceil($total/$perPage),
            'per_page' => $perPage,
            'sellers'  => $sellers,
            'summary'  => $summary,
            'cities'   => $cities,
        ]);

    } elseif ($mode === 'buyers') {

        $cond = ['BuyScore >= 40']; $params = [];
        if ($city !== '') {
            $cond[] = '(PrimaryCity=:city OR Cities LIKE :cl)';
            $params[':city']=$city; $params[':cl']='%'.$city.'%';
        }
        if ($tier !== '') { $cond[]='PriceTier=:tier'; $params[':tier']=$tier; }
        if ($buyer_name !== '') { $cond[]='BuyerName LIKE :b'; $params[':b']='%'.$buyer_name.'%'; }
        $w = 'WHERE '.implode(' AND ',$cond);

        $cs=$pdo->prepare("SELECT COUNT(*) FROM brevard_motivated_buyers $w");
        $cs->execute($params); $total=(int)$cs->fetchColumn();

        $st=$pdo->prepare("SELECT * FROM brevard_motivated_buyers $w
            ORDER BY BuyScore DESC, TotalPurchases DESC
            LIMIT $perPage OFFSET $offset");
        $st->execute($params);

        echo json_encode(['success'=>true,'mode'=>'buyers','total'=>$total,'page'=>$page,
            'pages'=>(int)ceil($total/$perPage),'per_page'=>$perPage,'buyers'=>$st->fetchAll()]);

    } elseif ($mode === 'seller_detail' && $seller_id) {

        $s=$pdo->prepare("SELECT * FROM brevard_motivated_sellers WHERE id=:id");
        $s->execute([':id'=>$seller_id]);
        $seller=$s->fetch();
        if (!$seller){ echo json_encode(['success'=>false,'error'=>'Not found']); exit; }

        // Transfer history
        $hist=$pdo->prepare("
            SELECT t.SaleDate, t.SalePrice, t.DeedCode, t.DeedDescription,
                t.QualifiedSaleFlag, t.PriorOwner, t.SalesValidityDesc
            FROM brevard_transfers t
            WHERE t.PropertyID=:pid ORDER BY t.SaleDate DESC LIMIT 10
        ");
        $hist->execute([':pid'=>$seller['PropertyID']]);
        $history=$hist->fetchAll();

        // Match buyers
        $allBuyers=$pdo->query("SELECT * FROM brevard_motivated_buyers WHERE BuyScore>=30 ORDER BY BuyScore DESC")->fetchAll();
        $sCity=$seller['LocCity']; $sTier=$seller['price_tier']; $sPrice=floatval($seller['SalePrice']);
        $scored=[];
        foreach($allBuyers as $b){
            if(strcasecmp(trim($b['BuyerName']),trim($seller['Owner1']))===0) continue;
            $ms=0;
            if($b['PrimaryCity']===$sCity||strpos($b['Cities']??'',$sCity)!==false) $ms+=40;
            if($b['PriceTier']===$sTier) $ms+=30;
            elseif(floatval($b['MinPrice'])<=$sPrice&&floatval($b['MaxPrice'])>=$sPrice) $ms+=20;
            $last=$b['LastBuy']?strtotime($b['LastBuy']):0;
            $ms+=$last>strtotime('-12 months')?10:5;
            if($b['BuyScore']>=70) $ms+=10;
            if($ms>=25) $scored[]=array_merge($b,['match_score'=>$ms]);
        }
        usort($scored,fn($a,$b)=>$b['match_score']-$a['match_score']);

        echo json_encode(['success'=>true,'mode'=>'seller_detail',
            'seller'=>$seller,'history'=>$history,
            'buyers'=>array_slice($scored,0,10)]);
    }

} catch(PDOException $e){
    http_response_code(500);
    echo json_encode(['success'=>false,'error'=>$e->getMessage()]);
}
