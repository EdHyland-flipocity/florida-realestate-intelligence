'use strict';

Chart.defaults.color = '#4A6080';
Chart.defaults.borderColor = '#1A2E4A';
Chart.defaults.font.family = "'Montserrat', system-ui, sans-serif";
Chart.defaults.font.size = 11;

const C = {
    teal:   '#2ABFB0', tealL:  '#5ED8CC', tealA:  'rgba(42,191,176,0.15)',
    amber:  '#E8823A', amberL: '#F5A96B', amberA: 'rgba(232,130,58,0.15)',
    green:  '#10B981', greenL: '#34D399', greenA: 'rgba(16,185,129,0.15)',
    red:    '#EF4444', redL:   '#FCA5A5', redA:   'rgba(239,68,68,0.15)',
    violet: '#8B5CF6', violetL:'#A78BFA',
    gold:   '#C9A84C', goldL:  '#E8C97E',
};
const PHASES = [
    {start:'2000',end:'2002',label:'Post Dot-Com\nRecovery', color:'rgba(42,191,176,0.08)'},
    {start:'2003',end:'2005',label:'The Great\nBubble',      color:'rgba(232,80,106,0.10)'},
    {start:'2006',end:'2011',label:'Crash &\nCrisis',        color:'rgba(239,68,68,0.10)'},
    {start:'2012',end:'2016',label:'Long\nRecovery',         color:'rgba(201,168,76,0.08)'},
    {start:'2017',end:'2019',label:'Steady\nExpansion',      color:'rgba(16,185,129,0.08)'},
    {start:'2020',end:'2022',label:'COVID\nBoom',            color:'rgba(139,92,246,0.10)'},
    {start:'2023',end:'2025',label:'Rate\nCorrection',       color:'rgba(232,130,58,0.10)'},
];

const tooltipDef = {
    backgroundColor:'#0F1D30', borderColor:'#1A2E4A', borderWidth:1,
    padding:10, titleFont:{size:12,weight:'600'}, bodyFont:{size:11},
};

function fmtK(n){const v=parseFloat(n)||0;if(Math.abs(v)>=1e6)return '$'+(v/1e6).toFixed(1)+'M';if(Math.abs(v)>=1000)return '$'+(v/1000).toFixed(0)+'K';return '$'+Math.round(v).toLocaleString();}
function fmtNum(n){return Math.round(parseFloat(n)||0).toLocaleString();}
function fmtPct(n){return (parseFloat(n)||0).toFixed(1)+'%';}
function fmtPrice(n){return '$'+Math.round(parseFloat(n)||0).toLocaleString();}

function animateCount(el,target,fmt){
    if(!el)return;const steps=60,dur=1000,delta=target/steps;let cur=0,cnt=0;
    const t=setInterval(()=>{cnt++;cur+=delta;const v=cnt>=steps?target:cur;
        el.textContent=fmt?fmt(v):Math.round(v).toLocaleString();if(cnt>=steps)clearInterval(t);},dur/steps);
}

let _srData = null;

// ── Zone Modal ───────────────────────────────────────────────
function openZoneModal(type){
    const modal = document.getElementById('zoneModal');
    if(!modal||!_srData) return;
    modal.style.display='flex';

    const isAcc = type === 'accumulation';
    const title = document.getElementById('zoneModalTitle');
    const body  = document.getElementById('zoneModalBody');
    const zone  = isAcc ? _srData.acc_zone : _srData.dist_zone;
    const data  = isAcc ? window._accumulators : window._distributors;

    title.textContent = isAcc
        ? '📈 Top Accumulators — Accumulation Zone (' + fmtPrice(zone?.lo) + ' – ' + fmtPrice(zone?.hi) + ')'
        : '⚠ Top Distributors — Distribution Zone (' + fmtPrice(zone?.lo) + ' – ' + fmtPrice(zone?.hi) + ')';

    if(!data || !data.length){
        body.innerHTML = '<p style="color:#4A6080;text-align:center;padding:32px">No data available for this zone.</p>';
        return;
    }

    const color = isAcc ? C.green : C.red;
    const colorA = isAcc ? C.greenA : C.redA;

    let html = '<canvas id="zoneChart" style="height:280px;margin-bottom:20px"></canvas>';
    html += '<table style="width:100%;border-collapse:collapse;font-size:12px">';
    html += '<thead><tr style="border-bottom:1px solid #1A2E4A">';
    html += ['#', isAcc?'Buyer':'Seller', isAcc?'Purchases':'Sales', 'Avg Price', 'Volume', 'City', 'Last'].map(h=>
        '<th style="padding:8px 10px;text-align:left;font-size:9px;letter-spacing:.15em;color:#4A6080;text-transform:uppercase">'+h+'</th>'
    ).join('');
    html += '</tr></thead><tbody>';
    data.forEach((r,i)=>{
        const count = parseInt(r.sales||r.purchases||0);
        const avg   = fmtK(r.avg_price);
        const vol   = '$'+(parseFloat(r.total_volume_m||0)).toFixed(1)+'M';
        const last  = String(r.last_sale||r.last_buy||'').substring(0,10);
        html += '<tr style="border-bottom:1px solid rgba(26,46,74,0.4)">';
        html += '<td style="padding:8px 10px;color:#4A6080;font-family:monospace">'+(i+1)+'</td>';
        html += '<td style="padding:8px 10px;color:#EDF2F7;font-weight:500;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+(r.name||'—')+'</td>';
        html += '<td style="padding:8px 10px;font-family:monospace;color:'+(isAcc?C.greenL:C.redL)+'">'+count+'</td>';
        html += '<td style="padding:8px 10px;font-family:monospace;color:'+C.amberL+'">'+avg+'</td>';
        html += '<td style="padding:8px 10px;font-family:monospace;color:#94A3B8">'+vol+'</td>';
        html += '<td style="padding:8px 10px;color:#94A3B8">'+(r.city||'—')+'</td>';
        html += '<td style="padding:8px 10px;font-family:monospace;color:#4A6080">'+last+'</td>';
        html += '</tr>';
    });
    html += '</tbody></table>';
    body.innerHTML = html;

    // Build horizontal bar chart
    setTimeout(()=>{
        const ctx = document.getElementById('zoneChart');
        if(!ctx) return;
        const labels = data.map(r=>(r.name||'').substring(0,30));
        const counts = data.map(r=>parseInt(r.sales||r.purchases||0));
        new Chart(ctx,{type:'bar',data:{labels,datasets:[{
            label:isAcc?'Purchases':'Sales',data:counts,
            backgroundColor:colorA,borderColor:color,borderWidth:1.5,borderRadius:4,
        }]},options:{
            indexAxis:'y',responsive:true,maintainAspectRatio:false,
            plugins:{legend:{display:false},tooltip:{...tooltipDef,callbacks:{label:c=>' '+fmtNum(c.raw)+(isAcc?' purchases':' sales')}}},
            scales:{
                x:{grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>fmtNum(v)}},
                y:{grid:{display:false},ticks:{color:'#94A3B8',font:{size:10}}},
            }
        }});
    }, 50);
}

function closeZoneModal(){
    const m=document.getElementById('zoneModal');
    if(m) m.style.display='none';
    const c=document.getElementById('zoneChart');
    if(c&&Chart.getChart(c)) Chart.getChart(c).destroy();
}

document.addEventListener('click',e=>{
    const m=document.getElementById('zoneModal');
    if(m&&e.target===m) closeZoneModal();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeZoneModal();});

// ── S/R Panel ────────────────────────────────────────────────
function buildSRPanel(sr){
    if(!sr) return;
    _srData = sr;

    const fmt = p => fmtPrice(p);

    // Support
    const supEl = document.getElementById('supportLevels');
    if(supEl && sr.support){
        supEl.innerHTML = sr.support.map(s=>{
            const isCurrent = s.strength==='current';
            return '<div class="sr-level'+(isCurrent?' current':s.strength==='major'?' s-major':'')+'">'+
                '<div class="sr-dot support'+(isCurrent?' pulse':'')+'"></div>'+
                '<div><div class="sr-level-price">'+fmt(s.price)+'</div>'+
                '<div class="sr-level-label">'+s.label+'</div>'+
                '<div class="sr-level-note">'+s.note+'</div></div></div>';
        }).join('');
    }

    // Resistance
    const resEl = document.getElementById('resistanceLevels');
    if(resEl && sr.resistance){
        resEl.innerHTML = sr.resistance.map(r=>{
            const isCurrent = r.strength==='current';
            return '<div class="sr-level'+(isCurrent?' current':r.strength==='major'?' s-major':'')+'">'+
                '<div class="sr-dot resist'+(isCurrent?' pulse':'')+(r.strength==='target'?' target':'')+'"></div>'+
                '<div><div class="sr-level-price">'+fmt(r.price)+'</div>'+
                '<div class="sr-level-label">'+r.label+'</div>'+
                '<div class="sr-level-note">'+r.note+'</div></div></div>';
        }).join('');
    }

    // Pivot box
    const pvEl = document.getElementById('pivotBox');
    if(pvEl && sr.pivot){
        const p = sr.pivot;
        const biasClass = (sr.bias||'ranging').toLowerCase();
        pvEl.innerHTML =
            '<div class="pivot-title">'+p.year+' Annual Pivot Point</div>'+
            '<div class="pivot-main">'+fmt(p.pp)+'</div>'+
            '<div class="pivot-levels">'+
                '<div class="pivot-row r"><span class="pivot-key">R2</span><span class="pivot-val">'+fmt(p.r2)+'</span><span class="pivot-desc">Breakout target</span></div>'+
                '<div class="pivot-row r"><span class="pivot-key">R1</span><span class="pivot-val">'+fmt(p.r1)+'</span><span class="pivot-desc">First resistance</span></div>'+
                '<div class="pivot-row p"><span class="pivot-key">PP</span><span class="pivot-val">'+fmt(p.pp)+'</span><span class="pivot-desc">Pivot — current ceiling</span></div>'+
                '<div class="pivot-row s"><span class="pivot-key">S1</span><span class="pivot-val">'+fmt(p.s1)+'</span><span class="pivot-desc">First support</span></div>'+
                '<div class="pivot-row s"><span class="pivot-key">S2</span><span class="pivot-val">'+fmt(p.s2)+'</span><span class="pivot-desc">Second support</span></div>'+
            '</div>'+
            '<div class="pivot-signal">'+
                '<span class="signal-dot '+biasClass+'"></span>'+
                'Current Bias: <strong>'+(sr.bias||'RANGING')+'</strong> — price between S1 and PP'+
            '</div>';
    }

    // Action rows
    if(sr.support && sr.resistance){
        const s1=sr.support[3]?.price||0, r1=sr.resistance[0]?.price||0, r2=sr.resistance[1]?.price||0;
        const el=id=>document.getElementById(id);
        if(el('actionBuy'))    el('actionBuy').textContent    = 'Below '+fmt(s1)+' — accumulation zone · click for top buyers';
        if(el('actionHold'))   el('actionHold').textContent   = fmt(s1)+' – '+fmt(r1);
        if(el('actionCaution'))el('actionCaution').textContent= fmt(r1)+' – '+fmt(r2);
        if(el('actionSell'))   el('actionSell').textContent   = 'Above '+fmt(r2)+' — distribution zone · click for top sellers';
    }
}

function phaseAnnotations(years){
    const ann={};
    PHASES.forEach((p,i)=>{
        const si=years.indexOf(p.start), ei=years.indexOf(p.end);
        if(si===-1||ei===-1) return;
        ann['box'+i]={type:'box',xMin:si-0.5,xMax:ei+0.5,backgroundColor:p.color,borderWidth:0};
        ann['lbl'+i]={type:'label',xValue:(si+ei)/2,yValue:'max',content:p.label.split('\n'),
            color:'rgba(255,255,255,0.22)',font:{size:9,weight:'600'},
            textAlign:'center',position:{x:'center',y:'start'},yAdjust:12};
    });
    return ann;
}

// ── Load Data ────────────────────────────────────────────────
async function loadData(){
    try{
        const res  = await fetch('api/data.php');
        const json = await res.json();
        if(!json.success){ console.error(json.error); return; }

        // Store for modal
        window._accumulators  = json.topAccumulators || [];
        window._distributors  = json.topDistributors || [];

        const k = json.kpi||{};
        animateCount(document.getElementById('kpiSale'),    parseFloat(k.avg_sale_2025)||0, v=>fmtK(v));
        animateCount(document.getElementById('kpiApprec'),  json.appreciation||0, v=>'+'+v.toFixed(1)+'%');
        animateCount(document.getElementById('kpiSFR'),     parseInt(k.sfr_total)||0);
        animateCount(document.getElementById('kpiSqft'),    parseInt(k.avg_sqft)||0, v=>fmtNum(v)+' sf');
        animateCount(document.getElementById('kpiOOS'),     parseInt(k.oos_owners)||0);
        animateCount(document.getElementById('kpiInv'),     json.investor_pct_2025||0, v=>v.toFixed(1)+'%');

        const tagS=document.getElementById('tagSFR');
        if(tagS) tagS.textContent=fmtNum(k.sfr_total)+' SFR Properties';
        const tagA=document.getElementById('tagApprec');
        if(tagA) tagA.textContent='+'+json.appreciation+'% Appreciation 2020–2025';
        const tagO=document.getElementById('tagOOS');
        if(tagO) tagO.textContent=fmtNum(k.oos_owners)+' Out-of-State Owners';

        buildSRPanel(json.srLevels);
        buildChart1(json.priceCycle, json.srLevels);
        buildChart2(json.investorTrend);
        buildChart3(json.tierShift);
        buildChart4(json.salesVolume);
        buildChart5(json.cityBreakdown);
        buildChart6(json.oosCity);
        buildChart7(json.vintage);
        buildChart8(json.useBreakdown||[]);
        buildChartStress(json.stressIndex, json.oosCity);

    }catch(e){ console.error('Load failed:',e); }
}

// ── Chart 1: Price Cycle + S/R Overlays ──────────────────────
function buildChart1(data, sr){
    const ctx=document.getElementById('chart1');
    if(!ctx||!data) return;
    const years  = data.map(d=>String(d.yr));
    const prices = data.map(d=>parseFloat(d.avg_price)||0);
    const sales  = data.map(d=>parseInt(d.sales)||0);
    const yoy    = data.map(d=>parseFloat(d.yoy_pct)||0);

    const srAnn = {};
    if(sr){
        const supColors=['rgba(16,185,129,0.5)','rgba(16,185,129,0.5)','rgba(16,185,129,0.6)','rgba(16,185,129,0.9)'];
        const supWidths=[1.5,1.5,1.5,2.5];
        (sr.support||[]).forEach((s,i)=>{
            srAnn['sup_'+i]={type:'line',yMin:s.price,yMax:s.price,
                borderColor:supColors[i],borderWidth:supWidths[i],borderDash:[6,4],
                label:{display:true,content:'S'+(4-i)+' · '+fmtK(s.price),position:'start',
                    color:'rgba(52,211,153,'+(0.6+i*0.1)+')',
                    font:{size:8.5,weight:'600',family:"'Space Mono'"},
                    backgroundColor:'rgba(6,13,26,0.85)',padding:{x:6,y:3},borderRadius:3,xAdjust:8}};
        });
        const resColors=['rgba(224,92,92,0.5)','rgba(224,92,92,0.9)','rgba(224,92,92,0.4)','rgba(224,92,92,0.5)'];
        const resWidths=[1.5,2.5,1.5,1.5];
        const resDash=[[6,4],[6,4],[3,6],[6,4]];
        (sr.resistance||[]).forEach((r,i)=>{
            srAnn['res_'+i]={type:'line',yMin:r.price,yMax:r.price,
                borderColor:resColors[i],borderWidth:resWidths[i],borderDash:resDash[i],
                label:{display:true,content:'R'+(i+1)+' · '+fmtK(r.price),position:'end',
                    color:'rgba(252,165,165,'+(0.6+i*0.1)+')',
                    font:{size:8.5,weight:'600',family:"'Space Mono'"},
                    backgroundColor:'rgba(6,13,26,0.85)',padding:{x:6,y:3},borderRadius:3,xAdjust:-8}};
        });
        if(sr.pivot){
            srAnn['pivot']={type:'line',yMin:sr.pivot.pp,yMax:sr.pivot.pp,
                borderColor:'rgba(232,130,58,0.7)',borderWidth:1.5,borderDash:[4,3],
                label:{display:true,content:'PIVOT · '+fmtK(sr.pivot.pp),position:'center',
                    color:'rgba(245,169,107,0.9)',font:{size:8,weight:'700',family:"'Space Mono'"},
                    backgroundColor:'rgba(6,13,26,0.9)',padding:{x:5,y:2},borderRadius:3}};
        }
        // Accumulation zone
        if(sr.support && sr.support.length>=4){
            srAnn['acc_zone']={type:'box',
                yMin:sr.support[2].price, yMax:sr.support[3].price,
                backgroundColor:'rgba(16,185,129,0.06)',
                borderColor:'rgba(16,185,129,0.15)',borderWidth:1,
                label:{display:true,content:'📈 ACCUMULATION ZONE',
                    color:'rgba(52,211,153,0.5)',font:{size:9,weight:'600'},
                    position:{x:'center',y:'center'}}};
        }
        // Distribution zone
        if(sr.resistance && sr.resistance.length>=2){
            srAnn['dist_zone']={type:'box',
                yMin:sr.resistance[0].price, yMax:sr.resistance[1].price,
                backgroundColor:'rgba(224,92,92,0.05)',
                borderColor:'rgba(224,92,92,0.12)',borderWidth:1,
                label:{display:true,content:'⚠ DISTRIBUTION ZONE',
                    color:'rgba(252,165,165,0.45)',font:{size:9,weight:'600'},
                    position:{x:'center',y:'center'}}};
        }
    }

    const allAnn = Object.assign({}, phaseAnnotations(years), srAnn);

    const chart = new Chart(ctx,{type:'bar',data:{labels:years,datasets:[
        {type:'line',label:'Avg Sale Price',data:prices,
            borderColor:C.teal,backgroundColor:C.tealA,borderWidth:3,
            pointBackgroundColor:C.teal,pointRadius:3,tension:0.35,fill:true,
            yAxisID:'yPrice',order:1,z:10},
        {type:'bar',label:'Qualified Sales',data:sales,
            backgroundColor:'rgba(16,185,129,0.18)',borderColor:'rgba(16,185,129,0.3)',
            borderWidth:0.5,yAxisID:'yCount',order:2},
        {type:'line',label:'YoY %',data:yoy,
            borderColor:C.amber,borderWidth:1.5,borderDash:[4,3],
            pointRadius:0,tension:0.3,fill:false,yAxisID:'yPct',order:0},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{labels:{color:'#94A3B8',boxWidth:12,padding:16}},
            tooltip:{...tooltipDef,callbacks:{label:c=>{
                if(c.dataset.label.includes('Price')) return ' Avg: '+fmtK(c.raw);
                if(c.dataset.label.includes('%')) return ' YoY: '+(c.raw>0?'+':'')+c.raw+'%';
                return ' Sales: '+fmtNum(c.raw);
            }}},
            annotation:{annotations:allAnn}
        },
        scales:{
            x:{grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',maxTicksLimit:14}},
            yPrice:{position:'left',grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>fmtK(v)},min:0},
            yCount:{position:'right',grid:{display:false},ticks:{color:'#4A6080',callback:v=>v.toLocaleString()}},
            yPct:{display:false},
        }
    }});

    // Click handler for zones
    ctx.addEventListener('click', e=>{
        if(!sr) return;
        const pt = chart.scales['yPrice'].getValueForPixel(e.offsetY);
        if(!pt) return;
        if(sr.acc_zone && pt >= sr.acc_zone.lo && pt <= sr.acc_zone.hi)
            openZoneModal('accumulation');
        else if(sr.dist_zone && pt >= sr.dist_zone.lo && pt <= sr.dist_zone.hi)
            openZoneModal('distribution');
    });
    ctx.addEventListener('mousemove', e=>{
        if(!sr) return;
        const pt = chart.scales['yPrice']?.getValueForPixel(e.offsetY);
        if(!pt){ctx.style.cursor='default';return;}
        if((sr.acc_zone&&pt>=sr.acc_zone.lo&&pt<=sr.acc_zone.hi)||(sr.dist_zone&&pt>=sr.dist_zone.lo&&pt<=sr.dist_zone.hi))
            ctx.style.cursor='pointer';
        else ctx.style.cursor='default';
    });
}

// ── Chart 2: Investor vs Owner ────────────────────────────────
function buildChart2(data){
    const ctx=document.getElementById('chart2');
    if(!ctx||!data) return;
    const years=data.map(d=>String(d.yr));
    const owner=data.map(d=>parseInt(d.owner_occ)||0);
    const inv  =data.map(d=>parseInt(d.investor)||0);
    const pct  =data.map(d=>parseFloat(d.investor_pct)||0);

    new Chart(ctx,{type:'bar',data:{labels:years,datasets:[
        {label:'Owner-Occupied',data:owner,backgroundColor:'rgba(16,185,129,0.6)',borderColor:C.green,borderWidth:0,stack:'s'},
        {label:'Investor',data:inv,backgroundColor:'rgba(239,68,68,0.6)',borderColor:C.red,borderWidth:0,stack:'s'},
        {type:'line',label:'Investor %',data:pct,
            borderColor:C.red,borderWidth:2.5,borderDash:[5,3],
            pointBackgroundColor:C.red,pointRadius:4,tension:0.3,fill:false,yAxisID:'yPct'},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{labels:{color:'#94A3B8',boxWidth:12,padding:16}},
            tooltip:{...tooltipDef,callbacks:{label:c=>{
                if(c.dataset.label.includes('%')) return ' Investor: '+fmtPct(c.raw);
                return ' '+c.dataset.label+': '+fmtNum(c.raw);
            }}}
        },
        scales:{
            x:{stacked:true,grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',maxTicksLimit:14}},
            y:{stacked:true,grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>v.toLocaleString()}},
            yPct:{position:'right',grid:{display:false},ticks:{color:'#4A6080',callback:v=>v+'%'},min:0,max:70},
        }
    }});
}

// ── Chart 3: Price Tier ───────────────────────────────────────
function buildChart3(data){
    const ctx=document.getElementById('chart3');
    if(!ctx||!data) return;
    const years=data.map(d=>String(d.yr));
    const pct=field=>data.map(d=>Math.round((parseInt(d[field]||0)/parseInt(d.total||1))*1000)/10);

    new Chart(ctx,{type:'bar',data:{labels:years,datasets:[
        {label:'Under $200K',data:pct('under_200k'),backgroundColor:'rgba(42,191,176,0.75)',borderWidth:0,stack:'t'},
        {label:'$200K–$350K',data:pct('t200_350k'), backgroundColor:'rgba(16,185,129,0.75)',borderWidth:0,stack:'t'},
        {label:'$350K–$500K',data:pct('t350_500k'), backgroundColor:'rgba(201,168,76,0.75)', borderWidth:0,stack:'t'},
        {label:'$500K–$750K',data:pct('t500_750k'), backgroundColor:'rgba(232,130,58,0.75)', borderWidth:0,stack:'t'},
        {label:'Over $750K',  data:pct('over_750k'), backgroundColor:'rgba(239,68,68,0.85)',  borderWidth:0,stack:'t'},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{position:'bottom',labels:{color:'#94A3B8',boxWidth:12,padding:12,font:{size:10}}},
            tooltip:{...tooltipDef,callbacks:{label:c=>' '+c.dataset.label+': '+fmtPct(c.raw)}}
        },
        scales:{
            x:{stacked:true,grid:{color:'rgba(26,46,74,0.5)'}},
            y:{stacked:true,max:100,ticks:{callback:v=>v+'%',color:'#94A3B8'},grid:{color:'rgba(26,46,74,0.5)'}}
        }
    }});
}

// ── Chart 4: Sales Volume ─────────────────────────────────────
function buildChart4(data){
    const ctx=document.getElementById('chart4');
    if(!ctx||!data) return;
    const years=data.map(d=>String(d.yr));
    const total=data.map(d=>parseInt(d.sales)||0);
    const qual =data.map(d=>parseInt(d.qualified)||0);

    new Chart(ctx,{type:'bar',data:{labels:years,datasets:[
        {label:'All Transfers',data:total,backgroundColor:'rgba(42,191,176,0.2)',borderColor:'rgba(42,191,176,0.4)',borderWidth:0.5,order:2},
        {type:'line',label:'Qualified Sales',data:qual,borderColor:C.teal,borderWidth:2.5,
            pointBackgroundColor:C.teal,pointRadius:3,tension:0.3,fill:false,order:1},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{labels:{color:'#94A3B8',boxWidth:12,padding:16}},
            tooltip:{...tooltipDef,callbacks:{label:c=>' '+fmtNum(c.raw)+' transfers'}}
        },
        scales:{
            x:{grid:{color:'rgba(26,46,74,0.3)'},ticks:{color:'#94A3B8',maxTicksLimit:14}},
            y:{grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>v.toLocaleString()}},
        }
    }});
}

// ── Chart 5: City ─────────────────────────────────────────────
function buildChart5(data){
    const ctx=document.getElementById('chart5');
    if(!ctx||!data) return;
    const labels=data.map(d=>d.city);
    const vals  =data.map(d=>parseFloat(d.avg_value)||0);
    const oos   =data.map(d=>parseFloat(d.oos_pct)||0);

    new Chart(ctx,{type:'bar',data:{labels,datasets:[
        {type:'bar',label:'Avg Market Value',data:vals,
            backgroundColor:labels.map((_,i)=>'rgba(42,191,176,'+(0.35+i*0.055)+')'),
            borderColor:C.teal,borderWidth:1,borderRadius:4,yAxisID:'yVal'},
        {type:'line',label:'Out-of-State %',data:oos,
            borderColor:C.amber,backgroundColor:C.amberA,borderWidth:2.5,
            pointBackgroundColor:C.amber,pointRadius:6,tension:0.3,fill:false,yAxisID:'yPct'},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{labels:{color:'#94A3B8',boxWidth:12,padding:16}},
            tooltip:{...tooltipDef,callbacks:{label:c=>{
                if(c.dataset.label.includes('%')) return ' OOS: '+fmtPct(c.raw);
                return ' Avg value: '+fmtK(c.raw);
            }}}
        },
        scales:{
            x:{grid:{display:false},ticks:{color:'#94A3B8',maxRotation:30}},
            yVal:{position:'left',grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>fmtK(v)}},
            yPct:{position:'right',grid:{display:false},ticks:{color:'#4A6080',callback:v=>v+'%'},min:0,max:15},
        }
    }});
}

// ── Chart 6: OOS ──────────────────────────────────────────────
function buildChart6(data){
    const ctx=document.getElementById('chart6');
    if(!ctx||!data) return;
    const labels=data.map(d=>d.city);
    const oos   =data.map(d=>parseFloat(d.oos_pct)||0);

    new Chart(ctx,{type:'bar',data:{labels,datasets:[
        {label:'Out-of-State %',data:oos,
            backgroundColor:oos.map(v=>v>8?'rgba(239,68,68,0.7)':v>5?'rgba(232,130,58,0.7)':'rgba(42,191,176,0.6)'),
            borderColor:oos.map(v=>v>8?C.red:v>5?C.amber:C.teal),
            borderWidth:1,borderRadius:4},
    ]},options:{
        indexAxis:'y',responsive:true,maintainAspectRatio:false,
        plugins:{legend:{display:false},tooltip:{...tooltipDef,callbacks:{label:c=>' OOS: '+fmtPct(c.raw)}}},
        scales:{
            x:{grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>v+'%'}},
            y:{grid:{display:false},ticks:{color:'#94A3B8'}},
        }
    }});
}

// ── Chart 7: Vintage ─────────────────────────────────────────
function buildChart7(data){
    const ctx=document.getElementById('chart7');
    if(!ctx||!data) return;
    const filtered=data.filter(d=>d.era);
    const labels=filtered.map(d=>d.era);
    const parcels=filtered.map(d=>parseInt(d.parcels)||0);
    const vals   =filtered.map(d=>parseFloat(d.avg_value)||0);
    const sqft   =filtered.map(d=>parseInt(d.avg_sqft)||0);

    new Chart(ctx,{type:'bar',data:{labels,datasets:[
        {type:'bar',label:'SFR Parcels',data:parcels,
            backgroundColor:labels.map((_,i)=>'rgba(42,191,176,'+(0.25+i*0.11)+')'),
            borderColor:C.teal,borderWidth:1,borderRadius:4,yAxisID:'yCount'},
        {type:'line',label:'Avg Value',data:vals,
            borderColor:C.amber,borderWidth:2.5,pointBackgroundColor:C.amber,
            pointRadius:5,tension:0.3,fill:false,yAxisID:'yVal'},
        {type:'line',label:'Avg Sq Ft',data:sqft,
            borderColor:C.green,borderWidth:2,borderDash:[4,3],
            pointRadius:4,tension:0.3,fill:false,yAxisID:'ySqft'},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{labels:{color:'#94A3B8',boxWidth:12,padding:16}},
            tooltip:{...tooltipDef,callbacks:{label:c=>{
                if(c.dataset.label.includes('Value')) return ' '+fmtK(c.raw);
                if(c.dataset.label.includes('Sq')) return ' '+fmtNum(c.raw)+' sf';
                return ' '+fmtNum(c.raw)+' parcels';
            }}}
        },
        scales:{
            x:{grid:{display:false},ticks:{color:'#94A3B8'}},
            yCount:{position:'left',grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>v.toLocaleString()}},
            yVal:{position:'right',grid:{display:false},ticks:{color:'#4A6080',callback:v=>fmtK(v)}},
            ySqft:{display:false},
        }
    }});
}

// ── Chart 8: Use Breakdown (doughnut) ────────────────────────
function buildChart8(data){
    const ctx=document.getElementById('chart8');
    if(!ctx||!data||!data.length) return;
    const top=data.filter(d=>parseInt(d.cnt)>500&&d.LandUseDesc&&d.LandUseDesc.trim()).slice(0,8);
    if(!top.length) return;
    const labels=top.map(d=>(d.LandUseDesc||'').trim()
        .replace('SINGLE FAMILY RESIDENCE','SFR')
        .replace('CONDOMINIUM UNIT','Condo')
        .replace('TOWNHOUSE','Townhouse')
        .replace('MANUFACTURED HOUSING - DOUBLE WIDE','Mfg Home')
        .replace('VACANT RESIDENTIAL LAND (SINGLE FAMILY, PLATTED)','Vac Res (Platted)')
        .substring(0,30));
    const counts=top.map(d=>parseInt(d.cnt)||0);
    const colors=['rgba(42,191,176,0.8)','rgba(16,185,129,0.7)','rgba(201,168,76,0.7)',
        'rgba(232,130,58,0.7)','rgba(139,92,246,0.7)','rgba(239,68,68,0.6)',
        'rgba(94,216,204,0.7)','rgba(245,169,107,0.7)'];
    new Chart(ctx,{type:'doughnut',data:{labels,datasets:[{
        data:counts,backgroundColor:colors,borderColor:'#0F1D30',borderWidth:2,
    }]},options:{
        responsive:true,maintainAspectRatio:false,
        plugins:{
            legend:{position:'right',labels:{color:'#94A3B8',boxWidth:12,padding:10,font:{size:10}}},
            tooltip:{...tooltipDef,callbacks:{label:c=>' '+fmtNum(c.raw)+' parcels ('+((c.raw/counts.reduce((a,b)=>a+b,0))*100).toFixed(1)+'%)'}}
        }
    }});
}

function updateTimestamp(){
    const el=document.getElementById('timestamp');
    if(el) el.textContent=new Date().toLocaleTimeString('en-US',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});
}

document.addEventListener('DOMContentLoaded',()=>{
    loadData();
    updateTimestamp();
    setInterval(updateTimestamp,1000);
});

// ── Chart 9: Stress + OOS Correlation ────────────────────────
function buildChartStress(stress, oosCity){
    const ctx=document.getElementById('chartStress');
    if(!ctx||!stress) return;

    const years     = stress.map(d=>String(d.yr));
    const qc        = stress.map(d=>parseFloat(d.qc_pct)||0);
    const fc        = stress.map(d=>parseFloat(d.foreclosure_pct)||0);
    const total     = stress.map(d=>parseFloat(d.total_stress)||0);

    // OOS proxy: use Cocoa Beach (highest OOS) as the coastal barometer
    // We don't have yearly OOS data so we annotate key known levels
    new Chart(ctx,{type:'bar',data:{labels:years,datasets:[
        {type:'bar',label:'QC Deeds %',data:qc,
            backgroundColor:'rgba(239,68,68,0.45)',borderColor:C.red,
            borderWidth:0,stack:'stress'},
        {type:'bar',label:'Foreclosure % (CT+XD+FJ)',data:fc,
            backgroundColor:'rgba(139,92,246,0.55)',borderColor:C.violet,
            borderWidth:0,stack:'stress'},
        {type:'line',label:'Total Stress %',data:total,
            borderColor:C.amber,borderWidth:3,
            pointBackgroundColor:total.map(v=>v>30?C.red:v>22?C.amber:C.green),
            pointRadius:4,tension:0.4,fill:false},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{labels:{color:'#94A3B8',boxWidth:12,padding:16}},
            tooltip:{...tooltipDef,callbacks:{label:c=>' '+c.dataset.label+': '+fmtPct(c.raw)}},
            annotation:{annotations:{
                warningLine:{type:'line',yMin:22,yMax:22,
                    borderColor:'rgba(239,68,68,0.5)',borderWidth:1.5,borderDash:[5,5],
                    label:{content:'22% Warning Threshold (2006 level)',display:true,
                        position:'start',color:'rgba(252,165,165,0.7)',
                        font:{size:9},backgroundColor:'transparent'}},
                crashPeak:{type:'line',yMin:40.3,yMax:40.3,
                    borderColor:'rgba(139,92,246,0.4)',borderWidth:1,borderDash:[3,6],
                    label:{content:'40.3% Crisis Peak 2010',display:true,
                        position:'end',color:'rgba(167,139,250,0.6)',
                        font:{size:9},backgroundColor:'transparent'}},
                phase2006:{type:'box',xMin:5.5,xMax:6.5,
                    backgroundColor:'rgba(239,68,68,0.06)',borderWidth:0,
                    label:{content:'⚠ QC spike\n1yr before crash',display:true,
                        color:'rgba(252,165,165,0.5)',font:{size:8},
                        position:{x:'center',y:'start'}}},
                phase2023:{type:'box',xMin:22.5,xMax:25.5,
                    backgroundColor:'rgba(232,130,58,0.06)',borderWidth:0,
                    label:{content:'QC rising\nmonitor closely',display:true,
                        color:'rgba(245,169,107,0.5)',font:{size:8},
                        position:{x:'center',y:'start'}}},
            }}
        },
        scales:{
            x:{stacked:true,grid:{color:'rgba(26,46,74,0.4)'},ticks:{color:'#94A3B8',maxTicksLimit:14}},
            y:{stacked:false,grid:{color:'rgba(26,46,74,0.5)'},
                ticks:{color:'#94A3B8',callback:v=>v+'%'},
                title:{display:true,text:'% of All Deed Transfers',color:'#4A6080',font:{size:10}}},
        }
    }});
}
