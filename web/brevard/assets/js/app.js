'use strict';

const $ = id => document.getElementById(id);

function escHtml(str) {
    return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function animateCount(el, target) {
    if (!el) return;
    const steps=60, dur=900, delta=target/steps;
    let cur=0, cnt=0;
    const t = setInterval(()=>{
        cnt++; cur+=delta;
        el.textContent = Math.round(cnt>=steps?target:cur).toLocaleString();
        if(cnt>=steps) clearInterval(t);
    }, dur/steps);
}

const State = { page:1, perPage:25, total:0, pages:0 };

// ── Load Stats ──
async function loadStats() {
    try {
        const res  = await fetch('api/stats.php');
        const json = await res.json();
        if (!json.success) return;
        const d = json.data;

        // KPIs
        animateCount($('kpiTotal'), d.total || 18326);
        animateCount($('kpiPairings'), 331);

        // Cross-ref counts
        let sarCount=0, slCount=0, pinCount=0, totalMatched=0;
        (d.crossref||[]).forEach(c => {
            const e = parseInt(c.entities);
            totalMatched += e;
            if (c.counties_matched.includes('Sarasota')) sarCount = e;
            if (c.counties_matched.includes('StLucie'))  slCount  = e;
            if (c.counties_matched.includes('Pinellas')) pinCount = e;
        });
        animateCount($('kpiMatches'),  totalMatched);
        animateCount($('kpiSarasota'), sarCount);
        animateCount($('kpiStLucie'),  slCount);
        animateCount($('kpiPinellas'), pinCount);

        renderMultiCounty(d.multiCounty || []);
        renderTopOwners(d.topOwners || []);
        renderCrossrefSummary(d.crossref || []);

    } catch(e) { console.error(e); }
}

// ── Multi County Entities ──
function renderMultiCounty(entities) {
    const el = $('multiCountyList');
    if (!el || !entities.length) {
        if (el) el.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:12px">No multi-county matches found</div>';
        return;
    }

    const countyTag = (match) => {
        const tags = [];
        if (match.includes('Sarasota'))  tags.push('<span class="mc-tag coral">Sarasota</span>');
        if (match.includes('StLucie'))   tags.push('<span class="mc-tag teal">St. Lucie</span>');
        if (match.includes('Pinellas'))  tags.push('<span class="mc-tag gold">Pinellas</span>');
        tags.push('<span class="mc-tag sky">Brevard</span>');
        return tags.join('');
    };

    // Deduplicate by entity name, merge county tags
    const entityMap = {};
    entities.forEach(e => {
        const key = e.entity_name;
        if (!entityMap[key]) {
            entityMap[key] = { ...e, matches: new Set([e.counties_matched]) };
        } else {
            entityMap[key].matches.add(e.counties_matched);
        }
    });

    el.innerHTML = Object.values(entityMap).map(e => {
        const allCounties = [...e.matches].join('+');
        const addr = e.brevard_site_address || e.brevard_business_name || '';
        return `<div class="mc-item">
            <div class="mc-name" title="${escHtml(e.entity_name)}">${escHtml(e.entity_name)}</div>
            <div class="mc-address">${escHtml(addr.slice(0,50))}</div>
            <div class="mc-tags">${countyTag(allCounties)}</div>
        </div>`;
    }).join('');
}

// ── Top Owners ──
function renderTopOwners(owners) {
    const el = $('topOwnersList');
    if (!el) return;
    el.innerHTML = owners.map((o, i) => `
        <div class="owner-item">
            <div class="owner-rank">#${i+1}</div>
            <div>
                <div class="owner-name" title="${escHtml(o.name)}">${escHtml(o.name)}</div>
                <div style="font-size:10px;color:var(--text-muted)">${escHtml((o.address||'').slice(0,50))}</div>
            </div>
            <div class="owner-cnt">${parseInt(o.cnt).toLocaleString()}</div>
        </div>`
    ).join('');
}

// ── Crossref Summary ──
function renderCrossrefSummary(crossref) {
    const el = $('crossrefSummary');
    if (!el) return;
    const colorMap = {
        'Sarasota': 'var(--coral-light)',
        'StLucie':  'var(--teal-light)',
        'Pinellas': 'var(--gold-light)',
    };
    el.innerHTML = crossref.map(c => {
        const otherCounty = c.counties_matched.replace('+Brevard','').replace('Brevard+','');
        const color = colorMap[otherCounty] || 'var(--sky-light)';
        return `<div class="cref-item">
            <div>
                <div class="cref-label">${escHtml(c.counties_matched.replace('StLucie','St. Lucie'))}</div>
            </div>
            <div class="cref-vals">
                <div class="cref-val">
                    <div class="cref-num" style="color:${color}">${parseInt(c.entities)}</div>
                    <div class="cref-sub">Entities</div>
                </div>
                <div class="cref-val">
                    <div class="cref-num" style="color:var(--sky-light)">${parseInt(c.pairings)}</div>
                    <div class="cref-sub">Pairings</div>
                </div>
            </div>
        </div>`;
    }).join('');
}

// ── Load Records ──
async function loadRecords() {
    const search   = ($('searchInput')||{value:''}).value.trim();
    const city     = ($('cityInput')||{value:''}).value.trim();
    const perPage  = parseInt(($('perPageSelect')||{value:'25'}).value);
    State.perPage  = perPage;

    try {
        const params = new URLSearchParams({
            search, city,
            page: State.page,
            per_page: perPage,
        });
        const res  = await fetch('api/records.php?' + params);
        const json = await res.json();
        if (!json.success) return;

        State.total = json.total;
        State.pages = json.pages;

        const from = json.total === 0 ? 0 : (json.page-1)*json.per_page+1;
        const to   = Math.min(json.page*json.per_page, json.total);
        $('resultsCount').innerHTML = `Showing <strong>${from}–${to}</strong> of <strong>${json.total.toLocaleString()}</strong> records`;

        $('tableBody').innerHTML = json.records.map(r => {
            const mail = [r.MailFormatted1, r.MailFormatted2].filter(Boolean).join(' · ');
            return `<tr>
                <td class="td-name">${escHtml(r.BusinessName||'—')}</td>
                <td class="td-addr">${escHtml(r.BusinessSiteAddress||'—')}</td>
                <td class="td-addr" style="font-size:10px;color:var(--text-muted)">${escHtml(mail||r.BusinessMailAddress||'—')}</td>
                <td class="td-mono">${escHtml(r.BusinessLicense||'—')}</td>
                <td class="td-mono">${escHtml(r.Account||'—')}</td>
            </tr>`;
        }).join('');

        renderPagination();

    } catch(e) { console.error(e); }
}

// ── Pagination ──
function renderPagination() {
    const bar = $('paginationBar');
    if (!bar) return;
    if (State.total === 0) { bar.style.display='none'; return; }
    bar.style.display = '';
    $('paginationInfo').textContent = `Page ${State.page} of ${State.pages}`;
    const ctrls = $('paginationCtrls');
    ctrls.innerHTML = '';

    const addBtn = (label, tp, isActive, disabled) => {
        const btn = document.createElement('button');
        btn.className = 'page-btn' + (isActive?' active':'');
        btn.textContent = label;
        btn.disabled = !!disabled;
        btn.addEventListener('click', ()=>{ State.page=tp; loadRecords(); });
        ctrls.appendChild(btn);
    };

    addBtn('‹', State.page-1, false, State.page===1);
    const shown = new Set([1, State.pages]);
    for (let p=Math.max(1,State.page-2); p<=Math.min(State.pages,State.page+2); p++) shown.add(p);
    let prev = null;
    [...shown].sort((a,b)=>a-b).forEach(p => {
        if (prev!==null && p-prev>1) {
            const sp = document.createElement('span');
            sp.textContent='…'; sp.style.cssText='color:var(--text-muted);padding:0 6px;font-size:12px';
            ctrls.appendChild(sp);
        }
        addBtn(p, p, p===State.page, false);
        prev = p;
    });
    addBtn('›', State.page+1, false, State.page===State.pages||State.pages===0);
}

// ── Timestamp ──
function updateTimestamp() {
    const el = $('timestamp');
    if (el) el.textContent = new Date().toLocaleTimeString('en-US',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'});
}

// ── Events ──
document.addEventListener('DOMContentLoaded', () => {
    loadStats();
    loadRecords();
    updateTimestamp();
    setInterval(updateTimestamp, 1000);

    $('searchBtn')?.addEventListener('click', ()=>{ State.page=1; loadRecords(); });
    $('clearBtn')?.addEventListener('click', ()=>{
        if($('searchInput')) $('searchInput').value='';
        if($('cityInput'))   $('cityInput').value='';
        State.page=1; loadRecords();
    });
    $('perPageSelect')?.addEventListener('change', ()=>{ State.page=1; loadRecords(); });
    $('searchInput')?.addEventListener('keydown', e=>{ if(e.key==='Enter'){ State.page=1; loadRecords(); }});
    $('cityInput')?.addEventListener('keydown', e=>{ if(e.key==='Enter'){ State.page=1; loadRecords(); }});
});
