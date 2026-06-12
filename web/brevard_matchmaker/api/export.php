<?php
require_once __DIR__ . '/../includes/db.php';

$city = trim($_GET['city'] ?? '');
$tier = trim($_GET['tier'] ?? '');
$mode = trim($_GET['mode'] ?? 'matches');

header('Content-Type: text/csv');
header('Content-Disposition: attachment; filename="brevard_'.$mode.'_'.date('Y-m-d').'.csv"');

try {
    $pdo = getDBConnection();
    $out = fopen('php://output','w');

    if ($mode === 'buyers') {
        fputcsv($out,['Buyer Name','Entity','Purchases','Avg Price','Min Price','Max Price',
            'Price Tier','Primary City','Cities','Buy Score','Last Buy','Mail State','Score Reasons']);
        $cond=['BuyScore>=40']; $params=[];
        if($city!=''){$cond[]='(PrimaryCity=:c OR Cities LIKE :cl)';$params[':c']=$city;$params[':cl']='%'.$city.'%';}
        if($tier!=''){$cond[]='PriceTier=:t';$params[':t']=$tier;}
        $st=$pdo->prepare('SELECT * FROM brevard_motivated_buyers WHERE '.implode(' AND ',$cond).' ORDER BY BuyScore DESC LIMIT 2000');
        $st->execute($params);
        while($r=$st->fetch()){
            fputcsv($out,[$r['BuyerName'],$r['IsEntity']?'Yes':'No',$r['TotalPurchases'],
                $r['AvgPrice'],$r['MinPrice'],$r['MaxPrice'],$r['PriceTier'],
                $r['PrimaryCity'],$r['Cities'],$r['BuyScore'],$r['LastBuy'],
                $r['MailState'],$r['ScoreReasons']]);
        }
    } else {
        fputcsv($out,['PropertyID','Site Address','City','Zip','Owner',
            'Peak Sale Date','Peak Price','Homestead','Score','Price Tier',
            'Days Held','Year Built','Sq Ft','Market Value',
            'Buyer 1','B1 Score','B1 City','B1 Avg Price',
            'Buyer 2','B2 Score','B2 City','B2 Avg Price',
            'Buyer 3','B3 Score','B3 City','B3 Avg Price']);

        $cond=['ms.score>=60']; $params=[];
        if($city!=''){$cond[]='ms.LocCity=:c';$params[':c']=$city;}
        if($tier!=''){$cond[]='ms.price_tier=:t';$params[':t']=$tier;}

        $sellers=$pdo->prepare('SELECT * FROM brevard_motivated_sellers ms WHERE '.implode(' AND ',$cond).' ORDER BY ms.score DESC LIMIT 2000');
        $sellers->execute($params);
        $allBuyers=$pdo->query('SELECT * FROM brevard_motivated_buyers WHERE BuyScore>=40 ORDER BY BuyScore DESC')->fetchAll();

        while($s=$sellers->fetch()){
            $sCity=$s['LocCity']; $sTier=$s['price_tier']; $sPrice=floatval($s['SalePrice']);
            $scored=[];
            foreach($allBuyers as $b){
                if(strcasecmp(trim($b['BuyerName']),trim($s['Owner1']))===0) continue;
                $ms=0;
                if($b['PrimaryCity']===$sCity||strpos($b['Cities']??'',$sCity)!==false) $ms+=40;
                if($b['PriceTier']===$sTier) $ms+=30;
                elseif(floatval($b['MinPrice'])<=$sPrice&&floatval($b['MaxPrice'])>=$sPrice) $ms+=20;
                $ms+=strtotime($b['LastBuy']??'2000-01-01')>strtotime('-12 months')?10:5;
                if($b['BuyScore']>=70) $ms+=10;
                if($ms>=30) $scored[]=array_merge($b,['match_score'=>$ms]);
            }
            usort($scored,fn($a,$b)=>$b['match_score']-$a['match_score']);
            $row=[$s['PropertyID'],$s['SiteAddress'],$s['LocCity'],$s['LocZip'],
                $s['Owner1'],$s['SaleDate'],$s['SalePrice'],
                $s['has_homestead']?'Owner-Occ':'Investor',
                $s['score'],$s['price_tier'],$s['days_held'],
                $s['YearBuilt'],$s['HeatedArea'],$s['MarketValueCur']];
            for($i=0;$i<3;$i++){$b=$scored[$i]??null;
                $row[]=$b?$b['BuyerName']:''; $row[]=$b?$b['match_score']:'';
                $row[]=$b?$b['PrimaryCity']:''; $row[]=$b?$b['AvgPrice']:'';}
            fputcsv($out,$row);
        }
    }
    fclose($out);
} catch(Exception $e){ echo "Error: ".$e->getMessage(); }
