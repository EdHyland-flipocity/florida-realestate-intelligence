'use strict';

const State = {
    mode:'matches', city:'', tier:'', page:1, perPage:10,
    total:0, pages:0, buyerSearch:''
};
let searchTimer = null;

function fmtK(n){const v=parseFloat(n)||0;if(!v)return'—';if(v>=1e6)return'$'+(v/1e6).toFixed(1)+'M';return'$'+(v/1000).toFixed(0)+'K';}
function fmtNum(n){return Math.round(parseFloat(n)||0).toLocaleString();}
function escHtml(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function animateCount(el,target,fmt){
    if(!el)return;const steps=50,dur=700,delta=target/steps;let cur=0,cnt=0;
    const t=setInterval(()=>{cnt++;cur+=delta;const v=cnt>=steps?target:cur;
        el.textContent=fmt?fmt(v):Math.round(v).toLocaleString();if(cnt>=steps)clearInterval(t);},dur/steps);
}
function sellerScoreClass(s){return s>=80?'hot':s>=60?'warm':s>=40?'mod':'low';}
function buyerScoreClass(s){return s>=70?'bscore-70':s>=50?'bscore-50':'bscore-low';}

async function loadData(){
    document.getElementById('contentArea').innerHTML =
        '<div class="loading-state"><div class="spinner"></div><div>Loading...</div></div>';
    const params = new URLSearchParams({
        mode:State.mode, city:State.city, tier:State.tier,
        page:State.page, per_page:State.perPage, buyer:State.buyerSearch,
    });
    try {
        const res  = await fetch('api/matchmaker.php?'+params);
        const data = await res.json();
        if(!data.success) throw new Error(data.error||'Failed');
        State.total=data.total; State.pages=data.pages;

        if(data.summary){
            const s=data.summary;
            animateCount(document.getElementById('kpiSellers'),    parseInt(s.total_sellers)||0);
            animateCount(document.getElementById('kpiHotSellers'), parseInt(s.hot_sellers)||0);
            animateCount(document.getElementById('kpiBuyers'),     parseInt(s.total_buyers)||0);
            animateCount(document.getElementById('kpiHotBuyers'),  parseInt(s.hot_buyers)||0);
            animateCount(document.getElementById('kpiEntities'),   parseInt(s.entity_buyers)||0);
            animateCount(document.getElementById('kpiRecent'),   parseInt(s.recent_buyers)||0);
            document.getElementById('tagSellers').textContent  = fmtNum(s.total_sellers)+' Motivated Sellers';
            document.getElementById('tagBuyers').textContent   = fmtNum(s.total_buyers)+' Active Buyers';
            document.getElementById('tagHotBuyers').textContent= fmtNum(s.hot_buyers)+' HOT Buyers';
        }

        if(data.cities){
            const ct=document.getElementById('cityTabs');
            const allBtn=document.createElement('button');
            allBtn.className='city-tab'+(State.city===''?' active':'');
            allBtn.textContent='All Cities';
            allBtn.addEventListener('click',()=>{State.city='';State.page=1;
                ct.querySelectorAll('.city-tab').forEach(b=>b.classList.remove('active'));
                allBtn.classList.add('active');loadData();});
            ct.innerHTML=''; ct.appendChild(allBtn);
            data.cities.forEach(c=>{
                const b=document.createElement('button');
                b.className='city-tab'+(State.city===c.city?' active':'');
                b.textContent=c.city+' ('+c.sellers+')';
                b.addEventListener('click',()=>{State.city=c.city;State.page=1;
                    ct.querySelectorAll('.city-tab').forEach(x=>x.classList.remove('active'));
                    b.classList.add('active');loadData();});
                ct.appendChild(b);
            });
        }

        document.getElementById('resultCount').innerHTML =
            'Showing <strong>'+(State.mode==='matches'?data.sellers?.length||0:data.buyers?.length||0)+
            '</strong> of <strong>'+data.total.toLocaleString()+'</strong>';

        if(State.mode==='matches') renderMatches(data.sellers||[]);
        else renderBuyers(data.buyers||[]);
        renderPagination();

    } catch(e){
        console.error(e);
        document.getElementById('contentArea').innerHTML =
            '<div class="loading-state" style="color:#FCA5A5">Failed: '+escHtml(e.message)+'</div>';
    }
}

function renderMatches(sellers){
    if(!sellers.length){
        document.getElementById('contentArea').innerHTML =
            '<div class="loading-state" style="color:var(--text-muted)">No matches found.</div>';
        return;
    }
    let html = '<div class="match-list">';
    sellers.forEach(s=>{
        const sc    = sellerScoreClass(parseInt(s.score));
        const price = parseFloat(s.Price||0);
        const jv    = parseFloat(s.MarketValueCur||0);
        const prem  = parseFloat(s.PremiumPaid||0);
        const yrs   = ((parseInt(s.days_held)||0)/365).toFixed(1);
        const isInv = s.Homestead==='N';
        const isLlc = parseInt(s.is_llc_owner)===1;
        const addr  = escHtml(s.SiteAddress||'Unknown Address');
        const buyers= s.matched_buyers||[];

        html += '<div class="match-card">';
        html += '<div class="match-card-top '+sc+'"></div>';
        html += '<div class="match-card-body">';

        // Seller side
        html += '<div class="seller-side">';
        html += '<div class="side-label seller-lbl">Motivated Seller</div>';
        html += '<div class="seller-address" onclick="openSellerDetail('+parseInt(s.id)+')">'+escHtml(addr)+'</div>';
        html += '<div class="seller-city">'+escHtml(s.LocCity||'')+' &middot; '+escHtml(s.LocZip||'')+'</div>';
        html += '<div class="seller-metrics">';
        html += '<div class="s-metric"><div class="s-metric-label">Peak Price</div><div class="s-metric-val price">'+fmtK(price)+'</div></div>';
        html += '<div class="s-metric"><div class="s-metric-label">Just Value</div><div class="s-metric-val">'+fmtK(jv)+'</div></div>';
        html += '<div class="s-metric"><div class="s-metric-label">Premium</div><div class="s-metric-val '+(prem>50?'price':'')+'">'+( prem>0?'+'+prem.toFixed(0)+'%':'--')+'</div></div>';
        html += '<div class="s-metric"><div class="s-metric-label">Hold</div><div class="s-metric-val">'+yrs+'yr</div></div>';
        html += '</div>';
        html += '<span class="seller-score-badge '+sc+'">Score '+s.score+'</span>';
        html += '<div class="seller-tags">';
        html += '<span class="stag '+(isInv?'investor':'owner')+'">'+(isInv?'INVESTOR':'OWNER-OCC')+'</span>';
        if(isLlc) html += '<span class="stag llc">LLC</span>';
        html += '<span class="stag owner">'+escHtml(s.price_tier||'')+'</span>';
        html += '</div></div>';

        // Arrow
        html += '<div class="match-arrow"><div class="arrow-icon">&#8596;</div>';
        html += '<div class="match-count-badge"><strong>'+buyers.length+'</strong>Matches</div></div>';

        // Buyer side
        html += '<div class="buyer-side">';
        html += '<div class="side-label buyer-lbl">Likely Buyers</div>';
        html += '<div class="buyer-matches">';
        if(buyers.length){
            buyers.forEach(b=>{
                const ms    = parseInt(b.match_score)||0;
                const isEnt = parseInt(b.IsEntity)===1;
                const daysAgo = b.LastAcquisition ?
                    Math.round((Date.now()-new Date(b.LastAcquisition))/86400000) : 999;
                html += '<div class="buyer-match-row" onclick="openBuyerDetail(\''+escHtml(b.BuyerName.replace(/'/g,"\\'"))+'\')">'+
                    '<div class="buyer-match-score">'+ms+'</div>'+
                    '<div class="buyer-match-info">'+
                        '<div class="buyer-match-name">'+escHtml(b.BuyerName)+'</div>'+
                        '<div class="buyer-match-meta">'+
                            '<span>'+escHtml(b.PrimaryCity||'')+'</span>'+
                            '<span>'+fmtK(b.AvgPrice)+' avg</span>'+
                            '<span>'+parseInt(b.TotalPurchases||0)+' props</span>'+
                        '</div>'+
                    '</div>'+
                    '<div class="buyer-match-badges">'+
                        (isEnt?'<span class="b-badge entity">LLC</span>':'')+
                        (daysAgo<=180?'<span class="b-badge active">Active</span>':'')+
                        (b.MailState&&b.MailState!=='FL'?'<span class="b-badge outstate">'+escHtml(b.MailState)+'</span>':'')+
                    '</div>'+
                '</div>';
            });
        } else {
            html += '<div class="no-buyers">No buyers matched</div>';
        }
        html += '</div></div></div></div>';
    });
    html += '</div>';
    document.getElementById('contentArea').innerHTML = html;
}

function renderBuyers(buyers){
    if(!buyers.length){
        document.getElementById('contentArea').innerHTML =
            '<div class="loading-state" style="color:var(--text-muted)">No buyer profiles found.</div>';
        return;
    }
    let html = '<div class="buyer-grid">';
    buyers.forEach(b=>{
        const sc    = buyerScoreClass(parseInt(b.BuyScore));
        const isEnt = parseInt(b.IsEntity)===1;
        const daysAgo = b.LastAcquisition ?
            Math.round((Date.now()-new Date(b.LastAcquisition))/86400000) : 999;
        const srcLabel = b.SourceType==='active_seller'?'Builder/Developer':'Multi-Property Holder';

        html += '<div class="buyer-card '+sc+'">'+
            '<div class="buyer-card-heat"></div>'+
            '<div class="buyer-card-header">'+
                '<div class="buyer-name-wrap">'+
                    '<div class="buyer-name">'+escHtml(b.BuyerName)+'</div>'+
                    '<div class="buyer-sub">'+escHtml(b.PrimaryCity||'--')+' &middot; '+escHtml(b.PriceTier||'--')+' &middot; '+srcLabel+'</div>'+
                '</div>'+
                '<div class="buy-score-badge">'+
                    '<div class="buy-score-num">'+b.BuyScore+'</div>'+
                    '<div class="buy-score-lbl">Buy Score</div>'+
                '</div>'+
            '</div>'+
            '<div class="buyer-card-body">'+
                '<div class="buyer-badges">'+
                    (isEnt?'<span class="b-badge entity">LLC/Entity</span>':'')+
                    (daysAgo<=180?'<span class="b-badge active">Active &lt;6mo</span>':'')+
                    (b.MailState&&b.MailState!=='FL'?'<span class="b-badge outstate">Out-of-State ('+escHtml(b.MailState)+')</span>':'')+
                '</div>'+
                '<div class="buyer-metrics">'+
                    '<div class="b-metric"><div class="b-metric-label">Properties</div><div class="b-metric-val martin">'+parseInt(b.TotalPurchases||0)+'</div></div>'+
                    '<div class="b-metric"><div class="b-metric-label">Avg Price</div><div class="b-metric-val amber">'+fmtK(b.AvgPrice)+'</div></div>'+
                    '<div class="b-metric"><div class="b-metric-label">Last Buy</div><div class="b-metric-val">'+String(b.LastAcquisition||'').substring(0,7)+'</div></div>'+
                    '<div class="b-metric"><div class="b-metric-label">Min Price</div><div class="b-metric-val">'+fmtK(b.MinPrice)+'</div></div>'+
                    '<div class="b-metric"><div class="b-metric-label">Max Price</div><div class="b-metric-val">'+fmtK(b.MaxPrice)+'</div></div>'+
                    '<div class="b-metric"><div class="b-metric-label">Cities</div><div class="b-metric-val">'+parseInt(b.CitiesCount||0)+'</div></div>'+
                '</div>'+
                (b.Cities?'<div class="buyer-cities">'+escHtml(b.Cities)+'</div>':'')+
                (b.ScoreReasons?'<div class="buyer-reasons">'+escHtml(b.ScoreReasons)+'</div>':'')+
                (b.SampleProperties?'<div class="buyer-recent">Recent: '+escHtml(b.SampleProperties.substring(0,150))+'</div>':'')+
            '</div>'+
        '</div>';
    });
    html += '</div>';
    document.getElementById('contentArea').innerHTML = html;
}

async function openSellerDetail(sellerId){
    const overlay = document.getElementById('modalOverlay');
    document.getElementById('modalTitle').textContent = 'Property & Buyer Match Detail';
    document.getElementById('modalBody').innerHTML =
        '<div class="loading-state"><div class="spinner" style="margin:0 auto"></div></div>';
    overlay.classList.add('open');
    try {
        const res  = await fetch('api/matchmaker.php?mode=seller_detail&seller_id='+parseInt(sellerId));
        const data = await res.json();
        if(!data.success) throw new Error(data.error||'Not found');
        const s=data.seller, history=data.history||[], buyers=data.buyers||[];
        const addr=escHtml(s.SiteAddress||'Unknown Address');

        let body = '<div class="modal-parcel-card">';
        const fields=[['Account',s.Account,'mono'],['Address',addr,''],['City',s.LocCity||'--',''],
            ['Price Tier',s.price_tier||'--',''],['Peak Price',fmtK(s.Price),'green'],
            ['Just Value',fmtK(s.MarketValueCur),'martin'],
            ['Premium',s.PremiumPaid?'+'+parseFloat(s.PremiumPaid).toFixed(0)+'%':'--',''],
            ['Hold Period',((parseInt(s.days_held)||0)/365).toFixed(1)+'yr','mono'],
            ['Owner',(s.Owner1||'').substring(0,40),''],
            ['Score',s.score||s.score,'']];
        fields.forEach(function(f){
            body+='<div class="modal-field"><div class="modal-field-label">'+escHtml(f[0])+'</div>'+
                '<div class="modal-field-value '+f[2]+'">'+escHtml(String(f[1]||'--'))+'</div></div>';
        });
        body += '</div>';

        body += '<div class="modal-section-title" style="margin-bottom:8px">Sale History</div>';
        if(history.length){
            history.forEach(function(h){
                body += '<div class="modal-buyer-row" style="margin-bottom:5px">'+
                    '<div class="modal-buyer-detail">'+
                    '<span>'+String(h.SaleDate||'').substring(0,10)+'</span>'+
                    '<span style="color:var(--accent-green);font-weight:600">'+fmtK(h.SalePrice)+'</span>'+
                    '<span>'+escHtml(h.DeedType||'')+'</span>'+
                    '<span>'+escHtml((h.Grantor||'').substring(0,40))+'</span>'+
                    '</div></div>';
            });
        } else { body += '<p style="color:var(--text-muted);font-size:11px;margin-bottom:12px">No history found.</p>'; }

        body += '<div class="modal-section-title" style="margin:14px 0 8px">Top Buyer Matches</div>';
        if(buyers.length){
            buyers.forEach(function(b,i){
                const ms=parseInt(b.match_score)||0;
                body += '<div class="modal-buyer-row">'+
                    '<div class="modal-buyer-rank">'+(i+1)+'</div>'+
                    '<div class="modal-buyer-score">'+ms+'</div>'+
                    '<div class="modal-buyer-info">'+
                        '<div class="modal-buyer-name">'+escHtml(b.BuyerName)+'</div>'+
                        '<div class="modal-buyer-detail">'+
                            '<span>'+escHtml(b.PrimaryCity||'--')+'</span>'+
                            '<span>'+fmtK(b.AvgPrice)+' avg</span>'+
                            '<span>'+parseInt(b.TotalPurchases||0)+' props</span>'+
                            '<span>Last: '+String(b.LastAcquisition||'').substring(0,7)+'</span>'+
                            (b.IsEntity?'<span>LLC/Entity</span>':'')+
                        '</div>'+
                        '<div class="modal-match-bar"><div class="modal-match-bar-fill" style="width:'+Math.min(ms,100)+'%"></div></div>'+
                    '</div></div>';
            });
        } else { body += '<p style="color:var(--text-muted)">No buyer matches found.</p>'; }

        document.getElementById('modalBody').innerHTML = body;
    } catch(e){
        document.getElementById('modalBody').innerHTML =
            '<p style="color:#FCA5A5;padding:32px;text-align:center">Failed: '+escHtml(e.message)+'</p>';
    }
}

function openBuyerDetail(buyerName){
    State.mode='buyers'; State.buyerSearch=buyerName; State.page=1;
    document.querySelectorAll('.mode-btn').forEach(function(b){b.classList.toggle('active',b.dataset.mode==='buyers');});
    var bs=document.getElementById('buyerSearch');
    if(bs){bs.style.display='';bs.value=buyerName;}
    loadData();
}

function renderPagination(){
    var bar=document.getElementById('paginationBar');
    if(State.total===0){bar.style.display='none';return;}
    bar.style.display='flex';
    document.getElementById('pageInfo').textContent='Page '+State.page+' of '+State.pages;
    var ctrls=document.getElementById('pageControls');
    ctrls.innerHTML='';
    function addBtn(label,p,active,disabled){
        var btn=document.createElement('button');
        btn.className='page-btn'+(active?' active':'');
        btn.textContent=label;btn.disabled=!!disabled;
        btn.addEventListener('click',function(){State.page=p;loadData();window.scrollTo(0,0);});
        ctrls.appendChild(btn);
    }
    function ell(){var sp=document.createElement('span');sp.className='page-ellipsis';sp.textContent='...';ctrls.appendChild(sp);}
    addBtn('<',State.page-1,false,State.page===1);
    var shown=new Set([1,State.pages]);
    for(var p=Math.max(1,State.page-2);p<=Math.min(State.pages,State.page+2);p++)shown.add(p);
    var prev=null;
    Array.from(shown).sort(function(a,b){return a-b;}).forEach(function(p){
        if(prev!==null&&p-prev>1)ell();addBtn(p,p,p===State.page,false);prev=p;
    });
    addBtn('>',State.page+1,false,State.page===State.pages||State.pages===0);
}

document.addEventListener('DOMContentLoaded',function(){
    document.querySelectorAll('.mode-btn').forEach(function(btn){
        btn.addEventListener('click',function(){
            document.querySelectorAll('.mode-btn').forEach(function(b){b.classList.remove('active');});
            btn.classList.add('active');
            State.mode=btn.dataset.mode; State.page=1;
            var bs=document.getElementById('buyerSearch');
            if(bs)bs.style.display=State.mode==='buyers'?'':'none';
            loadData();
        });
    });

    document.querySelectorAll('.score-tab[data-tier]').forEach(function(tab){
        tab.addEventListener('click',function(){
            document.querySelectorAll('.score-tab[data-tier]').forEach(function(t){t.classList.remove('active');});
            tab.classList.add('active');State.tier=tab.dataset.tier;State.page=1;loadData();
        });
    });

    document.getElementById('buyerSearch').addEventListener('input',function(){
        clearTimeout(searchTimer);
        var val=this.value.trim();
        searchTimer=setTimeout(function(){State.buyerSearch=val;State.page=1;loadData();},350);
    });

    document.getElementById('exportBtn').addEventListener('click',function(e){
        e.preventDefault();
        window.location.href='api/export.php?mode='+State.mode+'&city='+encodeURIComponent(State.city)+'&tier='+encodeURIComponent(State.tier);
    });

    document.getElementById('modalClose').addEventListener('click',function(){document.getElementById('modalOverlay').classList.remove('open');});
    document.getElementById('modalOverlay').addEventListener('click',function(e){if(e.target===document.getElementById('modalOverlay'))document.getElementById('modalOverlay').classList.remove('open');});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')document.getElementById('modalOverlay').classList.remove('open');});

    var ts=document.getElementById('timestamp');
    function tick(){if(ts)ts.textContent=new Date().toLocaleTimeString('en-US',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});}
    tick();setInterval(tick,1000);

    loadData();
});
