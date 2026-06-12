'use strict';

Chart.defaults.color = '#4A6080';
Chart.defaults.borderColor = '#1A2E4A';
Chart.defaults.font.family = "'Montserrat', system-ui, sans-serif";
Chart.defaults.font.size = 11;

const C = {
    teal:'#2ABFB0',tealL:'#5ED8CC',tealA:'rgba(42,191,176,0.15)',
    amber:'#E8823A',amberL:'#F5A96B',amberA:'rgba(232,130,58,0.15)',
    green:'#10B981',greenL:'#34D399',greenA:'rgba(16,185,129,0.15)',
    red:'#EF4444',redL:'#FCA5A5',redA:'rgba(239,68,68,0.15)',
    violet:'#8B5CF6',violetL:'#A78BFA',
};
const tooltipDef={backgroundColor:'#0F1D30',borderColor:'#1A2E4A',borderWidth:1,padding:10,
    titleFont:{size:12,weight:'600'},bodyFont:{size:11}};

function fmtK(n){const v=parseFloat(n)||0;if(Math.abs(v)>=1e6)return '$'+(v/1e6).toFixed(1)+'M';if(Math.abs(v)>=1000)return '$'+(v/1000).toFixed(0)+'K';return '$'+Math.round(v).toLocaleString();}
function fmtNum(n){return Math.round(parseFloat(n)||0).toLocaleString();}
function fmtPct(n){const v=parseFloat(n)||0;return (v>0?'+':'')+v.toFixed(1)+'%';}
function fmtDays(n){const d=parseInt(n)||0;if(d>=365)return (d/365).toFixed(1)+'y';if(d>=30)return Math.round(d/30)+'mo';return d+'d';}

function animateCount(el,target,fmt){
    if(!el)return;const steps=60,dur=900,delta=target/steps;let cur=0,cnt=0;
    const t=setInterval(()=>{cnt++;cur+=delta;const v=cnt>=steps?target:cur;
        el.textContent=fmt?fmt(v):Math.round(v).toLocaleString();if(cnt>=steps)clearInterval(t);},dur/steps);
}

// State
let currentSort='pct_gain', currentDir='desc', currentPage=1;
let selectedFlipper=null;
let charts={};

function getFilters(){
    return {
        year_from: document.getElementById('fYearFrom')?.value||2000,
        year_to:   document.getElementById('fYearTo')?.value||2025,
        min_gain:  document.getElementById('fMinGain')?.value||'',
        min_hold:  document.getElementById('fMinHold')?.value||0,
        max_hold:  document.getElementById('fMaxHold')?.value||1825,
        grantor:   document.getElementById('fGrantor')?.value||'',
        per_page:  document.getElementById('fPerPage')?.value||25,
    };
}

function buildUrl(mode, extra={}){
    const f=getFilters();
    const p=new URLSearchParams({mode,...f,...extra});
    return 'api/flips.php?'+p.toString();
}

// ── Load Summary ─────────────────────────────────────────────
async function loadSummary(){
    try{
        const res=await fetch('api/flips.php?mode=summary');
        const json=await res.json();
        if(!json.success){console.error(json.error);return;}

        const k=json.kpi||{};
        animateCount(document.getElementById('kpiFlips'),   parseInt(k.total_flips)||0);
        animateCount(document.getElementById('kpiParcels'), parseInt(k.unique_parcels)||0);
        animateCount(document.getElementById('kpiPctGain'), parseFloat(k.avg_pct_gain)||0, v=>(v>0?'+':'')+v.toFixed(1)+'%');
        animateCount(document.getElementById('kpiDollarGain'),parseFloat(k.avg_dollar_gain)||0, v=>fmtK(v));
        animateCount(document.getElementById('kpiHold'),    parseInt(k.avg_hold_days)||0, v=>fmtDays(v));
        animateCount(document.getElementById('kpiProfitable'),parseInt(k.profitable)||0);
        animateCount(document.getElementById('kpiValue'),   parseFloat(k.total_value_m)||0, v=>'$'+v.toFixed(0)+'M');
        animateCount(document.getElementById('kpiBest'),    parseFloat(k.best_flip_pct)||0, v=>'+'+v.toFixed(0)+'%');

        const tagF=document.getElementById('tagFlips');
        if(tagF) tagF.textContent=fmtNum(k.total_flips)+' Total Flips';
        const tagG=document.getElementById('tagGain');
        if(tagG) tagG.textContent=fmtPct(k.avg_pct_gain)+' Avg Gain';
        const tagV=document.getElementById('tagValue');
        if(tagV) tagV.textContent='$'+parseFloat(k.total_value_m||0).toFixed(0)+'M Value Created';

        buildChartGain(json.gainDist||[]);
        buildChartHold(json.holdDist||[]);
        buildChartAnnual(json.annual||[]);
        buildFlipperTable(json.serialFlippers||[]);

    }catch(e){console.error('Summary failed:',e);}
}

// ── Load Flip Records ─────────────────────────────────────────
async function loadFlips(page=1){
    currentPage=page;
    const f=getFilters();
    const url=buildUrl('flips',{page,sort:currentSort,dir:currentDir,per_page:f.per_page,
        ...(selectedFlipper?{grantor:selectedFlipper}:{})});

    document.getElementById('flipBody').innerHTML=
        '<tr><td colspan="10" class="loading-cell">Loading flip records…</td></tr>';

    try{
        const res=await fetch(url);
        const json=await res.json();
        if(!json.success){console.error(json.error);return;}

        document.getElementById('resultCount').textContent=
            fmtNum(json.total)+' flip pairs found';

        const tbody=document.getElementById('flipBody');
        if(!json.flips||!json.flips.length){
            tbody.innerHTML='<tr><td colspan="10" class="loading-cell">No flips match these filters.</td></tr>';
        }else{
            tbody.innerHTML=json.flips.map(r=>{
                const gain=parseFloat(r.pct_gain)||0;
                const cls=gain>20?'flip-gain-pos':gain<0?'flip-gain-neg':'flip-gain-neu';
                const hold=parseInt(r.hold_days)||0;
                const holdCls=hold<=180?'fast':hold<=730?'mid':'long';
                return '<tr>'+
                    '<td class="mono">'+String(r.buy_date||'').substring(0,10)+'</td>'+
                    '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;color:#94A3B8">'+escHtml(r.LocAddressFormatted||r.city||'—')+'</td>'+
                    '<td style="color:#94A3B8">'+escHtml(r.city||'—')+'</td>'+
                    '<td class="mono">'+fmtK(r.buy_price)+'</td>'+
                    '<td class="mono">'+String(r.sell_date||'').substring(0,10)+'</td>'+
                    '<td class="mono">'+fmtK(r.sell_price)+'</td>'+
                    '<td><span class="hold-badge '+holdCls+'">'+fmtDays(r.hold_days)+'</span></td>'+
                    '<td class="'+cls+'">'+fmtPct(r.pct_gain)+'</td>'+
                    '<td class="mono" style="color:'+(parseFloat(r.dollar_gain)>=0?'#34D399':'#FCA5A5')+'">'+fmtK(r.dollar_gain)+'</td>'+
                    '<td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;color:#94A3B8;font-size:10.5px">'+escHtml(r.seller||'—')+'</td>'+
                '</tr>';
            }).join('');
        }

        // Pagination
        buildPagination(json.page, json.pages, json.total);

    }catch(e){console.error('Flips failed:',e);}
}

function buildPagination(page, pages, total){
    const bar=document.getElementById('paginationBar');
    if(!bar) return;
    let html='<span>Page '+page+' of '+pages+' ('+fmtNum(total)+' records)</span>';
    html+='<div class="page-btns">';
    html+='<button class="page-btn" onclick="loadFlips(1)" '+(page<=1?'disabled':'')+'>«</button>';
    html+='<button class="page-btn" onclick="loadFlips('+(page-1)+')" '+(page<=1?'disabled':'')+'>‹</button>';
    const start=Math.max(1,page-2), end=Math.min(pages,page+2);
    for(let i=start;i<=end;i++)
        html+='<button class="page-btn'+(i===page?' active':'')+'" onclick="loadFlips('+i+')">'+i+'</button>';
    html+='<button class="page-btn" onclick="loadFlips('+(page+1)+')" '+(page>=pages?'disabled':'')+'>›</button>';
    html+='<button class="page-btn" onclick="loadFlips('+pages+')" '+(page>=pages?'disabled':'')+'>»</button>';
    html+='</div>';
    bar.innerHTML=html;
}

function escHtml(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

// ── Serial Flipper Table ──────────────────────────────────────
function buildFlipperTable(data){
    const tbody=document.getElementById('flipperBody');
    if(!tbody||!data.length){
        if(tbody) tbody.innerHTML='<tr><td colspan="8" class="loading-cell">No serial flippers found.</td></tr>';
        return;
    }
    tbody.innerHTML=data.map((r,i)=>{
        const gain=parseFloat(r.avg_pct_gain)||0;
        const cls=gain>20?'flip-gain-pos':gain<0?'flip-gain-neg':'flip-gain-neu';
        return '<tr onclick="filterByflipper(\''+escHtml(r.seller)+'\')">'+
            '<td style="color:#4A6080;font-family:monospace">'+(i+1)+'</td>'+
            '<td style="color:#EDF2F7;font-weight:500;max-width:220px;overflow:hidden;text-overflow:ellipsis">'+escHtml(r.seller)+'</td>'+
            '<td class="mono" style="color:#5ED8CC">'+fmtNum(r.flip_count)+'</td>'+
            '<td class="'+cls+'">'+fmtPct(r.avg_pct_gain)+'</td>'+
            '<td class="mono">'+fmtK(r.avg_dollar_gain)+'</td>'+
            '<td class="mono" style="color:#A78BFA">'+fmtDays(r.avg_hold_days)+'</td>'+
            '<td class="mono" style="color:#34D399">$'+parseFloat(r.total_profit_m).toFixed(2)+'M</td>'+
            '<td style="color:#4A6080;font-size:10px">'+r.first_yr+'–'+r.last_yr+'</td>'+
        '</tr>';
    }).join('');
}

function filterByflipper(name){
    selectedFlipper=name;
    const el=document.getElementById('fGrantor');
    if(el) el.value=name;
    loadFlips(1);
    document.getElementById('flipTable')?.scrollIntoView({behavior:'smooth'});
}

// ── Chart 1: Gain Distribution ────────────────────────────────
function buildChartGain(data){
    const ctx=document.getElementById('chartGain');
    if(!ctx||!data.length) return;
    if(charts.gain) charts.gain.destroy();
    const labels=data.map(d=>d.bucket);
    const counts=data.map(d=>parseInt(d.cnt)||0);
    const colors=labels.map(l=>l==='Loss'?'rgba(239,68,68,0.75)':
        l.includes('200')?'rgba(139,92,246,0.75)':
        l.includes('100')?'rgba(232,130,58,0.75)':
        l.includes('50')?'rgba(42,191,176,0.75)':
        'rgba(16,185,129,0.65)');
    charts.gain=new Chart(ctx,{type:'bar',data:{labels,datasets:[{
        label:'Flips',data:counts,backgroundColor:colors,borderColor:colors.map(c=>c.replace('0.75','1')),
        borderWidth:1,borderRadius:4,
    }]},options:{
        responsive:true,maintainAspectRatio:false,
        plugins:{legend:{display:false},tooltip:{...tooltipDef,callbacks:{
            label:c=>' '+fmtNum(c.raw)+' flips'
        }}},
        scales:{
            x:{grid:{display:false},ticks:{color:'#94A3B8'}},
            y:{grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>v.toLocaleString()}},
        }
    }});
}

// ── Chart 2: Hold Period ──────────────────────────────────────
function buildChartHold(data){
    const ctx=document.getElementById('chartHold');
    if(!ctx||!data.length) return;
    if(charts.hold) charts.hold.destroy();
    const labels=data.map(d=>d.bucket);
    const counts=data.map(d=>parseInt(d.cnt)||0);
    const gains =data.map(d=>parseFloat(d.avg_gain)||0);
    charts.hold=new Chart(ctx,{type:'bar',data:{labels,datasets:[
        {type:'bar',label:'Flips',data:counts,backgroundColor:'rgba(42,191,176,0.55)',
            borderColor:C.teal,borderWidth:1,borderRadius:4,yAxisID:'yCount'},
        {type:'line',label:'Avg % Gain',data:gains,borderColor:C.amber,borderWidth:2.5,
            pointBackgroundColor:C.amber,pointRadius:5,tension:0.3,fill:false,yAxisID:'yGain'},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{legend:{labels:{color:'#94A3B8',boxWidth:10,padding:12}},
            tooltip:{...tooltipDef,callbacks:{label:c=>c.dataset.label.includes('%')?' '+fmtPct(c.raw):' '+fmtNum(c.raw)+' flips'}}},
        scales:{
            x:{grid:{display:false},ticks:{color:'#94A3B8',maxRotation:20}},
            yCount:{position:'left',grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>v.toLocaleString()}},
            yGain:{position:'right',grid:{display:false},ticks:{color:'#4A6080',callback:v=>v+'%'}},
        }
    }});
}

// ── Chart 3: Annual Activity ──────────────────────────────────
function buildChartAnnual(data){
    const ctx=document.getElementById('chartAnnual');
    if(!ctx||!data.length) return;
    if(charts.annual) charts.annual.destroy();
    const years=data.map(d=>String(d.buy_yr));
    const flips=data.map(d=>parseInt(d.flips)||0);
    const gains=data.map(d=>parseFloat(d.avg_pct_gain)||0);
    const hold =data.map(d=>parseInt(d.avg_hold_days)||0);
    charts.annual=new Chart(ctx,{type:'bar',data:{labels:years,datasets:[
        {type:'bar',label:'Flip Count',data:flips,
            backgroundColor:flips.map((_,i)=>{const g=gains[i];return g<0?'rgba(239,68,68,0.5)':'rgba(42,191,176,0.45)';}),
            borderColor:gains.map(g=>g<0?C.red:C.teal),borderWidth:1,borderRadius:3,yAxisID:'yCount'},
        {type:'line',label:'Avg % Gain',data:gains,
            borderColor:C.amber,borderWidth:2.5,
            pointBackgroundColor:gains.map(g=>g<0?C.red:g>100?C.violet:C.amber),
            pointRadius:4,tension:0.3,fill:false,yAxisID:'yGain'},
        {type:'line',label:'Avg Hold (days)',data:hold,
            borderColor:C.violet,borderWidth:1.5,borderDash:[4,3],
            pointRadius:0,tension:0.3,fill:false,yAxisID:'yHold'},
    ]},options:{
        responsive:true,maintainAspectRatio:false,
        interaction:{mode:'index',intersect:false},
        plugins:{
            legend:{labels:{color:'#94A3B8',boxWidth:10,padding:12}},
            tooltip:{...tooltipDef,callbacks:{label:c=>{
                if(c.dataset.label.includes('%')) return ' Avg gain: '+fmtPct(c.raw);
                if(c.dataset.label.includes('Hold')) return ' Avg hold: '+fmtDays(c.raw);
                return ' Flips: '+fmtNum(c.raw);
            }}}
        },
        scales:{
            x:{grid:{color:'rgba(26,46,74,0.3)'},ticks:{color:'#94A3B8',maxTicksLimit:14}},
            yCount:{position:'left',grid:{color:'rgba(26,46,74,0.5)'},ticks:{color:'#94A3B8',callback:v=>v.toLocaleString()}},
            yGain:{position:'right',grid:{display:false},ticks:{color:'#4A6080',callback:v=>v+'%'}},
            yHold:{display:false},
        }
    }});
}

function updateTimestamp(){
    const el=document.getElementById('timestamp');
    if(el) el.textContent=new Date().toLocaleTimeString('en-US',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});
}

// ── Sort headers ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded',()=>{
    loadSummary();
    setTimeout(() => loadFlips(1), 100);
    updateTimestamp();
    setInterval(updateTimestamp,1000);

    document.getElementById('btnApply')?.addEventListener('click',()=>{
        selectedFlipper=null; currentPage=1; loadFlips(1);
    });
    document.getElementById('btnClear')?.addEventListener('click',()=>{
        document.getElementById('fYearFrom').value=2000;
        document.getElementById('fYearTo').value=2025;
        document.getElementById('fMinGain').value='';
        document.getElementById('fMinHold').value='';
        document.getElementById('fMaxHold').value='';
        document.getElementById('fGrantor').value='';
        selectedFlipper=null; currentPage=1; loadFlips(1);
    });

    document.querySelectorAll('.flip-table th.sortable').forEach(th=>{
        th.addEventListener('click',()=>{
            const col=th.dataset.col;
            if(currentSort===col) currentDir=currentDir==='desc'?'asc':'desc';
            else{currentSort=col;currentDir='desc';}
            loadFlips(1);
        });
    });
});
