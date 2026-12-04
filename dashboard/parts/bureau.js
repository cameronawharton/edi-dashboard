/* ------------------------------------------------------------------ Prevention Services: bureau view and division views (Nov 17 2026, Cameron)
   A supervisory tool. The bureau view is the 30,000 ft view of the divisions; each division page drills into inspections, findings,
   action codes and hours, and calendar. Raw data comes in (ER exports, action codes, report PDFs, calendars) and is compiled here.
   Every number reads the same records as Monthly stats: er docs (one inspector's month), actions docs, report details on er rows. */
const BU_DIVS=[
  {k:"general",label:"General Occupancies",short:"General Occ.",field:true},
  {k:"education",label:"Education",short:"Education",field:true},
  {k:"county",label:"County Facilities",short:"County",field:true},
  {k:"admin",label:"Administrative",short:"Admin",field:false},
  {k:"amr",label:"Alternative Methods and Design Requests",short:"Alt. Methods",field:false,later:true}];
const BU_FIELD=BU_DIVS.filter(d=>d.field).map(d=>d.k);
const buDiv=k=>BU_DIVS.find(d=>d.k===k);
const buColor=k=>`var(--dv-${k})`;
S.ui.bu=S.ui.bu||{month:null,tab:{},fPerson:null};

/* which division a person's month counts under: the division stamped on their ER or action-code upload for that month
   (so work done before a transfer stays with the old division), else their division on the team list */
function buPersonDiv(id,month){ const e=Object.values(S.er).find(d=>d.inspector===id&&d.month===month&&d.division); if(e) return e.division;
  const a=Object.values(S.actions).find(d=>d.member===id&&d.month===month&&d.division); if(a) return a.division; return memDiv(id); }
function buMonths(){ return [...new Set(Object.values(S.er).map(d=>d.month).concat(Object.values(S.actions).map(d=>d.month)))].filter(Boolean).sort(); }
/* default month: the latest finished month with uploads, so a partial month is never compared with full ones by accident */
function buMonth(){ const ms=buMonths(), cur=todayISO().slice(0,7); const w=S.ui.bu.month; if(w&&ms.includes(w)) return w;
  const done=ms.filter(m=>m<cur); return done.pop()||ms.pop()||cur; }
const buPrev=m=>{ const [y,mm]=m.split("-").map(Number); return mm===1?`${y-1}-12`:`${y}-${String(mm-1).padStart(2,"0")}`; };
const buMon=m=>`${MON3[+m.slice(5)-1]} ${m.slice(0,4)}`;
const buMonthSel=(m,id)=>{ const ms=buMonths().slice().reverse(), cur=todayISO().slice(0,7);
  return `<select id="${id}" aria-label="Month">${ms.map(x=>`<option value="${x}" ${x===m?"selected":""}>${MONTHS_FULL[+x.slice(5)-1]} ${x.slice(0,4)}${x===cur?" (to date)":""}</option>`).join("")}</select>`; };

/* everything for one division and month, built once per data change */
const BUC={rev:-1,m:{}};
function buStats(k,month){ if(BUC.rev!==S._rev){ BUC.rev=S._rev; BUC.m={}; } const key=k+"|"+month; if(BUC.m[key]) return BUC.m[key];
  const docs=Object.values(S.er).filter(d=>d.month===month&&(d.division||"education")===k);
  const rows=docs.flatMap(d=>d.rows.map(r=>Object.assign({member:d.inspector},erLive(r))));
  const acts=actRows(month,k);
  const team=Object.entries(S.team).filter(([,t])=>isField(t)&&divOf(t)===k).map(([id])=>id);
  const withData=[...new Set(docs.map(d=>d.inspector).concat(acts.map(a=>a.member)))].filter(id=>buPersonDiv(id,month)===k);
  const people=[...new Set(withData.concat(month>=todayISO().slice(0,7)||!withData.length?team:[]))].filter(Boolean);
  const P={}; people.forEach(id=>{ const h=S.team[id]?personHours(id,month):null; const mine=rows.filter(r=>r.member===id), ma=acts.filter(a=>a.member===id);
    const first=mine.filter(r=>!(BROW[r.row]||{}).follow&&r.res!=="unknown");
    P[id]={id,insp:mine.length,fail:mine.filter(r=>r.res==="fail").length,cond:mine.filter(r=>r.res==="conditional").length,first:first.length,pass1:first.filter(r=>r.res!=="fail").length,
      codes:ma.length,noTime:ma.filter(a=>a.h==null).length,h,exempt:hoursExempt(id),data:withData.includes(id)}; });
  const counted=Object.values(P).filter(p=>p.data&&!p.exempt&&p.h);
  const hTot=counted.reduce((s,p)=>s+p.h.total,0), dTot=counted.reduce((s,p)=>s+p.h.days,0);
  const first=rows.filter(r=>!(BROW[r.row]||{}).follow&&r.res!=="unknown");
  let flags=0; try{ flags=acts.length?assistCheck(month,k).filter(o=>FLAGGED.includes(o.check)&&["open", "sentback"].includes(flagState(o))).length:0; }catch(e){}
  const out={k,month,rows,acts,P,people:Object.keys(P),reporting:withData.length,insp:rows.length,fail:rows.filter(r=>r.res==="fail").length,cond:rows.filter(r=>r.res==="conditional").length,
    first:first.length,pass1:first.filter(r=>r.res!=="fail").length,codes:acts.length,noTime:acts.filter(a=>a.h==null).length,
    perDay:dTot?hTot/dTot:null,hCounted:counted.length,under:counted.filter(p=>p.h.perDay<HOURS_TARGET).length,flags,
    reports:rows.filter(r=>r.src).length,any:docs.length>0||acts.length>0};
  out.attention=out.noTime+out.flags+out.under; BUC.m[key]=out; return out; }

/* ---------- small pieces */
function buHrs(v,big){ if(v==null) return `<span class="faint">–</span>`; const c=v>=HOURS_TARGET?"var(--ok)":v>=HOURS_TARGET*.8?"var(--due)":"var(--bad)";
  return `<span class="bu-hrs ${big?"big":""}"><b class="num" style="color:${c}">${v.toFixed(1)}</b><span class="meter thin"><i style="width:${Math.min(100,v/8*100)}%;background:${c}"></i><span class="tick" style="left:calc(${HOURS_TARGET/8*100}% - 1px)"></span></span></span>`; }
function buLeads(k){ const sg=Object.entries(S.team).filter(([,t])=>t.role==="sergeant"&&divOf(t)===k);
  let lt=sg.map(([,t])=>t.reportsTo).find(r=>r&&S.team[r]&&S.team[r].role==="lieutenant");
  if(!lt){ const e=Object.entries(S.team).find(([,t])=>t.role==="lieutenant"&&divOf(t)===k); lt=e&&e[0]; }
  if(k==="admin"){ const m=Object.entries(S.team).find(([,t])=>t.role==="manager"&&divOf(t)==="admin"); return m?[m[0]]:[]; }
  return [lt,...sg.map(([id])=>id)].filter(Boolean); }
const buLeadLine=k=>buLeads(k).map(id=>`${esc(roleOf(S.team[id]).label.replace(/^Lieutenant$/,"Lt.").replace(/^Sergeant$/,"Sgt."))} ${esc(S.team[id].name.split(" ").pop())}`).join(" · ");

/* bar chart in plain HTML: columns of stacked segments, a 2px gap between segments, totals on top when there is room.
   Every segment has a hover tip; the same numbers are in the table under the chart. */
function buBars(cols,opt){ opt=opt||{}; const max=Math.max(1,...cols.map(c=>c.segs.reduce((s,x)=>s+x.v,0))); const lab=cols.length<=14;
  const body=cols.map(c=>{ const tot=c.segs.reduce((s,x)=>s+x.v,0);
    return `<div class="bc-col" ${c.tip?`data-tip="${esc(c.tip)}"`:""}><span class="bc-tot">${lab&&tot?tot:tot&&tot===max?tot:""}</span><div class="bc-stack" style="height:calc(var(--bch) * ${(tot/max).toFixed(4)})">${c.segs.filter(x=>x.v).map(x=>`<i style="flex:${x.v};background:${x.c}" data-tip="${esc(x.tip||"")}"></i>`).join("")}</div><span class="bc-lab ${c.dim?"dim":""}">${esc(c.label)}</span></div>`; }).join("");
  return `<div class="bc" style="--bch:${opt.h||150}px">${opt.legend?`<div class="bc-leg">${opt.legend.map(l=>`<span><i style="background:${l.c}"></i>${esc(l.label)}</span>`).join("")}</div>`:""}<div class="bc-cols">${body}</div></div>`; }
function buTable(head,rows){ return `<details class="bu-tbl"><summary>Show as a table</summary><div class="tablewrap"><table class="t"><thead><tr>${head.map((h,i)=>`<th ${i?'class="r"':""}>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map((v,i)=>`<td ${i?'class="r mono"':""}>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`; }
const buLast12=m=>{ const out=[]; let x=m; for(let i=0;i<12;i++){ out.unshift(x); x=buPrev(x); } return out; };

/* ---------- bureau view */
function vBureau(M){ const m=buMonth(), pm=buPrev(m); const cur=todayISO().slice(0,7);
  const st=Object.fromEntries(BU_FIELD.map(k=>[k,buStats(k,m)])), pv=Object.fromEntries(BU_FIELD.map(k=>[k,buStats(k,pm)]));
  const sum=(o,f)=>BU_FIELD.reduce((s,k)=>s+f(o[k]),0);
  const hT=BU_FIELD.reduce((s,k)=>s+Object.values(st[k].P).filter(p=>p.data&&!p.exempt&&p.h).reduce((a,p)=>a+p.h.total,0),0), dT=BU_FIELD.reduce((s,k)=>s+Object.values(st[k].P).filter(p=>p.data&&!p.exempt&&p.h).reduce((a,p)=>a+p.h.days,0),0);
  const tile=(v,l,sub)=>`<div><b class="num">${v}</b><span>${l}</span>${sub?`<small>${sub}</small>`:""}</div>`;
  const dl=(v,p)=>`${v-p>=0?"+":""}${v-p} vs ${MON3[+pm.slice(5)-1]}`;
  const head=`<section class="bu-head"><div><span class="eyebrow">Prevention Services · HCFMO Prevention Bureau</span><h2>${MONTHS_FULL[+m.slice(5)-1]} ${m.slice(0,4)}${m===cur?" to date":""}</h2>
    <span class="faint" style="font-size:12.5px">From Emergency Reporting inspection exports and action-code reports. Administrative numbers are entered by hand.</span></div><span class="sp"></span>${buMonthSel(m,"bu-month")}</section>`;
  const totals=`<section class="panel"><div class="pb"><div class="wktiles bu-tiles">
    ${tile(sum(st,s=>s.insp),"inspections",dl(sum(st,s=>s.insp),sum(pv,s=>s.insp)))}
    ${tile(sum(st,s=>s.fail),"found hazards",`${sum(st,s=>s.cond)} more conditional`)}
    ${tile(sum(st,s=>s.first)?pct(sum(st,s=>s.pass1)/sum(st,s=>s.first)):"–","passed first visit",`${sum(st,s=>s.pass1)} of ${sum(st,s=>s.first)} with a result`)}
    ${tile(sum(st,s=>s.codes),"action codes",dl(sum(st,s=>s.codes),sum(pv,s=>s.codes)))}
    <div>${buHrs(dT?hT/dT:null,true)}<span>hours per day</span><small>target ${HOURS_TARGET} · ${BU_FIELD.reduce((s,k)=>s+st[k].hCounted,0)} people</small></div>
  </div></div></section>`;
  const card=d=>{ if(!d.field) return `<a class="bu-card ${d.later?"later":""}" href="#div-${d.k}" style="--dc:var(--ink3)"><div class="bu-ch"><h3>${esc(d.label)}</h3>${d.later?`<span class="tag">Later</span>`:""}</div>
      <span class="faint bu-lead">${d.k==="admin"?esc(buLeadLine("admin")):"Plan review and design requests"}</span>
      <p class="bu-empty">${d.k==="admin"?"Monthly numbers entered by hand. The form is coming next.":"A placeholder. It gets set up once the field divisions are in place."}</p></a>`;
    const s=st[d.k], p=pv[d.k];
    return `<a class="bu-card" href="#div-${d.k}" style="--dc:${buColor(d.k)}"><div class="bu-ch"><h3>${esc(d.label)}</h3><span class="faint">${s.reporting} reporting</span></div>
      <span class="faint bu-lead">${esc(buLeadLine(d.k))}</span>
      ${s.any?`<dl class="bu-kv">
        <div><dt>Inspections</dt><dd><b class="num">${s.insp}</b><small>${dl(s.insp,p.insp)}</small></dd></div>
        <div><dt>Hours per day</dt><dd>${buHrs(s.perDay)}</dd></div>
        <div><dt>Found hazards</dt><dd><b class="num">${s.fail}</b><small>${s.first?pct(s.pass1/s.first)+" passed first visit":""}</small></dd></div>
        <div><dt>Action codes</dt><dd><b class="num">${s.codes}</b><small>${s.noTime?`${s.noTime} with no time written`:""}</small></dd></div>
      </dl><div class="bu-att ${s.attention?"on":""}">${s.attention?`${s.attention} to review: ${[s.under?`${s.under} under ${HOURS_TARGET} h/day`:"",s.flags?`${s.flags} assist flags`:"",s.noTime?`${s.noTime} untimed codes`:""].filter(Boolean).join(", ")}`:"Nothing to review"}</div>`
      :`<p class="bu-empty">No uploads for ${buMon(m)}.</p>`}</a>`; };
  const ms=buLast12(m);
  const cols=ms.map(x=>({label:MON3[+x.slice(5)-1],dim:x===cur,tip:`${buMon(x)}${x===cur?" to date":""}`,segs:BU_FIELD.map(k=>{ const n=buStats(k,x).insp; return {v:n,c:buColor(k),tip:`${buDiv(k).label}, ${buMon(x)}: ${n} inspections`}; })}));
  const trend=`<section class="panel"><div class="ph"><h3>Inspections, last 12 months</h3><span class="faint">by division</span></div><div class="pb">
    ${buBars(cols,{legend:BU_FIELD.map(k=>({label:buDiv(k).label,c:buColor(k)})),h:170})}
    ${buTable(["Month",...BU_FIELD.map(k=>buDiv(k).short),"Total"],ms.map(x=>{ const v=BU_FIELD.map(k=>buStats(k,x).insp); return [buMon(x),...v,v.reduce((a,b)=>a+b,0)]; }))}
    <p class="method" style="margin:8px 0 0">${ms.includes(cur)?`${MON3[+cur.slice(5)-1]} is the month so far. `:""}A month counts what was in the latest Emergency Reporting upload for each person.</p></div></section>`;
  return `${head}${totals}<div class="bu-cards">${BU_DIVS.map(card).join("")}</div>${trend}`; }

/* ---------- division view */
const BU_NOCODE="No code section cited (other checklist items)";
const BU_TABS={summary:"Summary",inspections:"Inspections",findings:"Findings",hours:"Action codes and hours",calendar:"Calendar"};
function vDiv(M){ const raw=String(S.ui.param||"general"); const [k,tabQ]=raw.split("."); const d=buDiv(k)||buDiv("general");
  if(!d.field) return buPlaceholder(d);
  const extra=k==="education"?{progress:"Inspector progress",schools:"Schools"}:k==="county"?{buildings:"Buildings"}:{};
  const tabs=Object.assign({},BU_TABS,extra); if(tabQ&&tabs[tabQ]) S.ui.bu.tab[k]=tabQ; const tab=tabs[S.ui.bu.tab[k]]?S.ui.bu.tab[k]:"summary";
  const m=buMonth(), cur=todayISO().slice(0,7);
  const head=`<section class="bu-head" style="--dc:${buColor(k)}"><div><span class="eyebrow"><a href="#bureau">Prevention Services</a> · ${esc(buLeadLine(k))}</span><h2 class="bu-dt">${esc(d.label)}</h2>
    <span class="faint" style="font-size:12.5px">${MONTHS_FULL[+m.slice(5)-1]} ${m.slice(0,4)}${m===cur?" to date":""}</span></div><span class="sp"></span>${["schools","buildings","calendar","progress"].includes(tab)?"":buMonthSel(m,"bu-month")}</section>
    <nav class="bu-tabs" aria-label="${esc(d.label)} sections">${Object.entries(tabs).map(([t,l])=>`<button type="button" data-butab="${k}|${t}" ${t===tab?'aria-current="page"':""}>${esc(l)}</button>`).join("")}</nav>`;
  const s=buStats(k,m);
  const body=tab==="progress"?buProgress(M):tab==="inspections"?buInspections(k,m,s):tab==="findings"?buFindings(k,m,s):tab==="hours"?buHours(k,m,s):tab==="calendar"?buCalendar(k):tab==="schools"?buSchools(M):tab==="buildings"?buBuildings(M):buSummary(k,m,s);
  return head+body; }

function buPlaceholder(d){ const ppl=Object.entries(S.team).filter(([,t])=>divOf(t)===d.k&&t.active!==false).sort((a,b)=>a[1].name.localeCompare(b[1].name));
  return `<section class="bu-head" style="--dc:var(--ink3)"><div><span class="eyebrow"><a href="#bureau">Prevention Services</a></span><h2 class="bu-dt">${esc(d.label)}</h2></div></section>
    <section class="panel"><div class="ph"><h3>${d.k==="admin"?"Monthly numbers":"Coming later"}</h3></div><div class="pb">
      <p style="margin:0 0 10px">${d.k==="admin"?"Administrative Services numbers do not come from Emergency Reporting. Capt. Wharton enters them by hand each month. The form for that is the next piece being built; it will show here and on the bureau view.":"This is a holding spot for the Alternative Methods and Design Requests team. What it tracks gets decided once the field divisions are set up."}</p>
      ${ppl.length?`<div class="bu-ppl">${ppl.map(([id,t])=>`<span>${avatar(id,26)} ${esc(memberName(id))} <small class="faint">${esc(roleOf(t).label)}</small></span>`).join("")}</div>`:""}</div></section>`; }

function buSummary(k,m,s){ const pm=buPrev(m), p=buStats(k,pm); const tile=(v,l,sub)=>`<div><b class="num">${v}</b><span>${l}</span>${sub?`<small>${sub}</small>`:""}</div>`;
  const dl=(v,q)=>`${v-q>=0?"+":""}${v-q} vs ${MON3[+pm.slice(5)-1]}`;
  if(!s.any) return `<section class="panel"><div class="pb"><p style="margin:0">No Emergency Reporting or action-code uploads for ${buMon(m)}. Upload each inspector's ER export on Monthly stats.</p></div></section>`;
  const tiles=`<section class="panel"><div class="pb"><div class="wktiles bu-tiles">${tile(s.insp,"inspections",dl(s.insp,p.insp))}${tile(s.fail,"found hazards",`${s.cond} more conditional`)}${tile(s.first?pct(s.pass1/s.first):"–","passed first visit",`${s.pass1} of ${s.first} with a result`)}${tile(s.codes,"action codes",dl(s.codes,p.codes))}
    <div>${buHrs(s.perDay,true)}<span>hours per day</span><small>target ${HOURS_TARGET} · ${s.hCounted} people</small></div></div></div></section>`;
  const ppl=s.people.map(id=>s.P[id]).sort((a,b)=>b.insp-a.insp||memberName(a.id).localeCompare(memberName(b.id)));
  const tbl=`<section class="panel"><div class="ph"><h3>By inspector</h3><span class="faint">select a row for their page</span></div><div class="tablewrap"><table class="t"><thead><tr><th>Inspector</th><th class="r">Inspections</th><th class="r">Found hazards</th><th class="r">Passed first visit</th><th class="r">Action codes</th><th class="r">No time written</th><th>Hours per day</th></tr></thead><tbody>
    ${ppl.map(x=>`<tr class="click" data-wkwho="${esc(x.id)}"><td style="white-space:nowrap">${avatar(x.id,24)} ${esc(memberName(x.id))}</td><td class="r mono">${x.insp}</td><td class="r mono">${x.fail}</td><td class="r mono">${x.first?pct(x.pass1/x.first):"–"}</td><td class="r mono">${x.codes}</td><td class="r mono">${x.noTime||""}</td><td>${x.exempt?`<span class="tag">exempt</span>`:x.data&&x.h?buHrs(x.h.perDay):`<span class="faint">no upload</span>`}</td></tr>`).join("")}
  </tbody></table></div></section>`;
  const ms=buLast12(m), cur=todayISO().slice(0,7);
  const trend=`<section class="panel"><div class="ph"><h3>Inspections, last 12 months</h3></div><div class="pb">${buBars(ms.map(x=>{ const n=buStats(k,x).insp; return {label:MON3[+x.slice(5)-1],dim:x===cur,segs:[{v:n,c:buColor(k),tip:`${buMon(x)}${x===cur?" to date":""}: ${n} inspections`}]}; }),{h:130})}
    ${buTable(["Month","Inspections","Found hazards","Action codes","Hours per day"],ms.map(x=>{ const q=buStats(k,x); return [buMon(x),q.insp,q.fail,q.codes,q.perDay==null?"–":q.perDay.toFixed(1)]; }))}</div></section>`;
  let att=""; try{ att=attentionPanel(m,k,true); }catch(e){}
  return tiles+att+tbl+trend; }

function buInspections(k,m,s){ if(!s.rows.length) return `<section class="panel"><div class="pb"><p style="margin:0">No inspections uploaded for ${buMon(m)}.</p></div></section>`;
  const byType={}; s.rows.forEach(r=>{ const t=byType[r.type]=byType[r.type]||{n:0,on:0,all:0}; t.n++; t.on+=r.mins||0; t.all+=(r.mins||0)+(r.add||0); });
  const types=Object.entries(byType).sort((a,b)=>b[1].n-a[1].n), maxT=types[0][1].n;
  const typeT=`<section class="panel"><div class="ph"><h3>By inspection type</h3><span class="faint">${types.length} types · ${s.insp} inspections</span></div><div class="tablewrap"><table class="t"><thead><tr><th>Type</th><th class="r">Inspections</th><th></th><th class="r">Avg minutes on site</th><th class="r">Avg minutes with added time</th><th class="r">Total hours</th></tr></thead><tbody>
    ${types.map(([t,v])=>`<tr><td>${esc(t)}</td><td class="r mono">${v.n}</td><td style="width:22%"><div class="meter thin"><i style="width:${v.n/maxT*100}%;background:${buColor(k)}"></i></div></td><td class="r mono">${Math.round(v.on/v.n)}</td><td class="r mono">${Math.round(v.all/v.n)}</td><td class="r mono">${(v.all/60).toFixed(1)}</td></tr>`).join("")}</tbody></table></div></section>`;
  const byP={}; s.rows.forEach(r=>{ const p=byP[r.member]=byP[r.member]||{n:0,on:0,all:0,days:new Set(),t:{}}; p.n++; p.on+=r.mins||0; p.all+=(r.mins||0)+(r.add||0); p.days.add(r.date); p.t[r.type]=(p.t[r.type]||0)+1; });
  const pT=`<section class="panel"><div class="ph"><h3>By inspector</h3></div><div class="tablewrap"><table class="t"><thead><tr><th>Inspector</th><th class="r">Inspections</th><th class="r">Days with inspections</th><th class="r">Per inspection day</th><th class="r">Avg minutes on site</th><th class="r">Inspection hours</th><th>Most common type</th></tr></thead><tbody>
    ${Object.entries(byP).sort((a,b)=>b[1].n-a[1].n).map(([id,p])=>{ const top=Object.entries(p.t).sort((a,b)=>b[1]-a[1])[0]; return `<tr class="click" data-wkwho="${esc(id)}"><td style="white-space:nowrap">${avatar(id,24)} ${esc(memberName(id))}</td><td class="r mono">${p.n}</td><td class="r mono">${p.days.size}</td><td class="r mono">${(p.n/p.days.size).toFixed(1)}</td><td class="r mono">${Math.round(p.on/p.n)}</td><td class="r mono">${(p.all/60).toFixed(1)}</td><td>${esc(top[0])} <span class="faint">(${top[1]})</span></td></tr>`; }).join("")}</tbody></table></div></section>`;
  /* dates: every weekday of the month */
  const [y,mo]=m.split("-").map(Number), last=new Date(Date.UTC(y,mo,0)).getUTCDate(); const byDay={}; s.rows.forEach(r=>byDay[r.date]=(byDay[r.date]||0)+1);
  const dcols=[]; for(let dd=1;dd<=last;dd++){ const iso=`${m}-${String(dd).padStart(2,"0")}`; const w=new Date(Date.UTC(y,mo-1,dd)).getUTCDay(); if((w===0||w===6)&&!byDay[iso]) continue; const n=byDay[iso]||0;
    dcols.push({label:String(dd),dim:w===1,segs:[{v:n,c:buColor(k),tip:`${wkDate(iso,true)}: ${n} inspections`}]}); }
  const dayC=`<section class="panel"><div class="ph"><h3>By date</h3><span class="faint">weekdays, plus any weekend day with an inspection</span></div><div class="pb">${buBars(dcols,{h:110})}
    ${buTable(["Date","Inspections"],Object.keys(byDay).sort().map(x=>[wkDate(x,true),byDay[x]]))}</div></section>`;
  /* times: when inspections start */
  const byH={}; s.rows.forEach(r=>{ const h=parseInt(String(r.tin||"").slice(0,2),10); if(isFinite(h)) byH[h]=(byH[h]||0)+1; });
  const hs=Object.keys(byH).map(Number); const h0=Math.min(7,...hs), h1=Math.max(17,...hs); const hl=h=>h===0?"12a":h<12?h+"a":h===12?"12p":(h-12)+"p";
  const hcols=[]; for(let h=h0;h<=h1;h++) hcols.push({label:hl(h),segs:[{v:byH[h]||0,c:buColor(k),tip:`Started ${hl(h)} to ${hl(h+1)}: ${byH[h]||0}`}]});
  const timeC=`<section class="panel"><div class="ph"><h3>Start times</h3><span class="faint">time in, from the ER export</span></div><div class="pb">${buBars(hcols,{h:110})}
    ${buTable(["Hour","Inspections started"],hcols.map(c=>[c.label,c.segs[0].v]))}</div></section>`;
  return `<div class="bu-two">${dayC}${timeC}</div>${typeT}${pT}`; }

function buFindings(k,m,s){ const people=s.people.filter(id=>s.P[id].insp);
  const fu={}; let fuN=0; people.forEach(id=>{ fu[id]=followUps(id).length; fuN+=fu[id]; });
  const tile=(v,l,sub)=>`<div><b class="num">${v}</b><span>${l}</span>${sub?`<small>${sub}</small>`:""}</div>`;
  const tiles=`<section class="panel"><div class="pb"><div class="wktiles bu-tiles">${tile(s.fail,"found hazards","failed inspections")}${tile(s.cond,"conditional","passed with conditions")}${tile(s.first?pct(s.pass1/s.first):"–","passed first visit",`${s.pass1} of ${s.first} first visits with a result`)}${tile(fuN,"follow-ups owed","today, all months")}${tile(`${s.reports} of ${s.insp}`,"report PDFs loaded",s.reports?"":"needed for violations")}</div></div></section>`;
  const fp=S.ui.bu.fPerson&&people.includes(S.ui.bu.fPerson)?S.ui.bu.fPerson:null;
  const cite={}; s.rows.filter(r=>(!fp||r.member===fp)&&r.fl&&r.fl.length).forEach(r=>r.fl.forEach(f=>{ let q=String(f.q||"").trim(); if(!q||/^inspection topics:?$/i.test(q)) return; if(!/\d/.test(q)) q=BU_NOCODE; /* checklist items with no section number are counted together */ const c=cite[q]=cite[q]||{n:0,who:new Set(),occ:new Set()}; c.n++; c.who.add(r.member); c.occ.add(r.occ); }));
  const top=Object.entries(cite).sort((a,b)=>b[1].n-a[1].n).slice(0,15), maxC=top.length?top[0][1].n:1;
  const chips=`<div class="bu-chips"><button type="button" class="gchip ${fp?"":"on"}" data-fperson="">Whole division</button>${people.filter(id=>s.rows.some(r=>r.member===id&&r.fl&&r.fl.length)).map(id=>`<button type="button" class="gchip ${fp===id?"on":""}" data-fperson="${esc(id)}">${esc(memberName(id))}</button>`).join("")}</div>`;
  const viol=`<section class="panel"><div class="ph"><h3>Most cited violations</h3><span class="faint">${fp?esc(memberName(fp)):"whole division"} · ${buMon(m)}</span></div><div class="pb">
    ${s.reports?chips+(top.length?`<div class="tablewrap"><table class="t"><thead><tr><th>Code section</th><th class="r">Times cited</th><th></th><th class="r">Occupancies</th>${fp?"":'<th class="r">Inspectors</th>'}</tr></thead><tbody>${top.map(([q,c])=>`<tr><td>${q===BU_NOCODE?`<span class="faint">${esc(q)}</span>`:esc(q)}</td><td class="r mono">${c.n}</td><td style="width:18%"><div class="meter thin"><i style="width:${c.n/maxC*100}%;background:${buColor(k)}"></i></div></td><td class="r mono">${c.occ.size}</td>${fp?"":`<td class="r mono">${c.who.size}</td>`}</tr>`).join("")}</tbody></table></div>`:`<p style="margin:0">No failed items in the reports loaded for this selection.</p>`)
      :`<p style="margin:0">Violations come from the inspection report PDFs (one per approved inspection). None are loaded for ${buMon(m)} yet, so this shows pass and fail from the ER export only. Once the reports are uploaded, the most cited code sections show here for the division and for each inspector.</p>`}</div></section>`;
  const tbl=`<section class="panel"><div class="ph"><h3>By inspector</h3></div><div class="tablewrap"><table class="t"><thead><tr><th>Inspector</th><th class="r">With a result</th><th class="r">Failed</th><th class="r">Conditional</th><th class="r">Passed first visit</th><th class="r">Violations cited</th><th class="r">Follow-ups owed</th></tr></thead><tbody>
    ${people.map(id=>s.P[id]).sort((a,b)=>b.fail-a.fail).map(x=>{ const v=s.rows.filter(r=>r.member===x.id&&r.fl).reduce((n,r)=>n+r.fl.filter(f=>f.q&&!/^inspection topics:?$/i.test(String(f.q).trim())).length,0); const wr=s.rows.filter(r=>r.member===x.id&&r.res!=="unknown").length;
      return `<tr class="click" data-wkwho="${esc(x.id)}"><td style="white-space:nowrap">${avatar(x.id,24)} ${esc(memberName(x.id))}</td><td class="r mono">${wr} of ${x.insp}</td><td class="r mono">${x.fail}</td><td class="r mono">${x.cond}</td><td class="r mono">${x.first?pct(x.pass1/x.first):"–"}</td><td class="r mono">${s.rows.some(r=>r.member===x.id&&r.src)?v:"–"}</td><td class="r mono">${fu[x.id]||""}</td></tr>`; }).join("")}</tbody></table></div>
    <p class="method" style="padding:0 16px 14px">Pass and fail are read from the inspection notes in the ER export, or from the report PDF when it is loaded. "With a result" counts inspections where one was written. First visit leaves out follow-up inspection types. Follow-ups owed is today's list for each person, across all months: the latest inspection with a result at that occupancy failed and nothing came after it.</p></section>`;
  return tiles+viol+tbl; }

function buHours(k,m,s){ S.ui.st=S.ui.st||{}; S.ui.st.month=m; S.ui.st.div=k; /* the days-worked inputs save against this month */
  const byC={}; s.acts.forEach(a=>{ const c=byC[a.c]=byC[a.c]||{cn:a.cn,n:0,h:0,noT:0,who:new Set(),line:actLine(a)}; c.n++; if(a.h==null) c.noT++; else c.h+=(+a.h||0); c.who.add(a.member); });
  const codes=Object.entries(byC).sort((a,b)=>b[1].n-a[1].n);
  const codeT=`<section class="panel"><div class="ph"><h3>Action codes by type</h3><span class="faint">${s.codes} entries · ${buMon(m)}</span></div>${codes.length?`<div class="tablewrap"><table class="t"><thead><tr><th>Code</th><th>Description</th><th class="r">Entries</th><th class="r">People</th><th class="r">Hours written</th><th class="r">No time written</th><th>Monthly board line</th></tr></thead><tbody>
    ${codes.map(([c,v])=>`<tr><td class="mono">${esc(c)}</td><td>${esc(v.cn||"")}</td><td class="r mono">${v.n}</td><td class="r mono">${v.who.size}</td><td class="r mono">${v.h?v.h.toFixed(1):""}</td><td class="r mono">${v.noT||""}</td><td>${v.line&&BROW[v.line]?esc(BROW[v.line].label):'<span class="faint">Shown, not summed</span>'}</td></tr>`).join("")}</tbody></table></div>`:`<div class="pb"><p style="margin:0">No action-code report loaded for ${buMon(m)}.</p></div>`}
    <p class="method" style="padding:0 16px 14px">Hours written are read from each entry's description ("- 2 hours", "30 min", "8:00 AM to 10:00 AM"). An entry with no time written counts as 15 minutes toward hours worked.</p></section>`;
  const topC=codes.slice(0,6).map(([c])=>c);
  const byP={}; s.acts.forEach(a=>{ const p=byP[a.member]=byP[a.member]||{n:0,c:{}}; p.n++; p.c[a.c]=(p.c[a.c]||0)+1; });
  const pT=codes.length?`<section class="panel"><div class="ph"><h3>Action codes by person</h3><span class="faint">top ${topC.length} codes</span></div><div class="tablewrap"><table class="t"><thead><tr><th>Person</th><th class="r">All codes</th>${topC.map(c=>`<th class="r mono">${esc(c)}</th>`).join("")}</tr></thead><tbody>
    ${Object.entries(byP).sort((a,b)=>b[1].n-a[1].n).map(([id,p])=>`<tr class="click" data-wkwho="${esc(id)}"><td style="white-space:nowrap">${avatar(id,24)} ${esc(memberName(id))}</td><td class="r mono">${p.n}</td>${topC.map(c=>`<td class="r mono">${p.c[c]||""}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`:"";
  let hp=""; try{ hp=hoursPanel(m,k); }catch(e){}
  return hp+codeT+pT; }

function buCalendar(k){ const g=groupOfDiv(k);
  return `<div class="bu-two"><div>${todayPanel(g,null)}</div><section class="panel"><div class="ph"><h3>How the calendar is used</h3></div><div class="pb">
    <p style="margin:0 0 8px">Today, a supervisor uploads the team's Outlook calendar (.ics) on the panel beside this. It shows what is on the schedule for the next 60 days.</p>
    <p style="margin:0 0 8px"><b>Coming next:</b> leave, training and days off read from the calendar will set each person's days worked. Hours per day is then measured against the days they actually worked.</p>
    <p class="method" style="margin:0">Until then, days worked are 20 a month unless a supervisor sets them under Action codes and hours. In Outlook: File, Save Calendar, then pick a date range.</p></div></section></div>`; }

function buSchools(M){ const links=[["calendar", "Inspection calendar"],["districts", "Districts"],["map", "Map"],["facilities", "Explorer"],["projects", "Active projects"],["closed", "Closed facilities"],["insights", "Insights"]];
  return `<div class="bu-chips" style="margin-bottom:12px">${links.map(([h,l])=>`<a class="gchip" href="#${h}">${esc(l)}</a>`).join("")}</div>${ovSchools(M)}`; }
function buBuildings(M){ return `<div class="bu-chips" style="margin-bottom:12px"><a class="gchip" href="#county">County facilities map and list</a></div>${ovCounty(M)}`; }

/* ---------- menu: the bureau, the divisions (a division's own pages open under it), then tools */
const SCHOOL_VIEWS=["calendar","districts","org","map","facilities","projects","closed","insights","overview"];
function navHTML(counts){ const v=S.ui.view, p=String(S.ui.param||"").split(".")[0];
  if(scope()) return `<a href="#progress" aria-current="page"><span>My school progress</span><span class="ct"></span></a>`;
  const a=(href,label,cur,cls,ct)=>`<a href="#${href}" class="${cls||""}" ${cur?'aria-current="page"':""}><span>${label}</span><span class="ct">${ct??""}</span></a>`;
  const eduOpen=(v==="div"&&p==="education")||SCHOOL_VIEWS.includes(v)||v==="progress", cOpen=(v==="div"&&p==="county")||v==="county";
  let h=a("bureau","Prevention Services",v==="bureau","navtop")+`<span class="navh">Divisions</span>`;
  BU_DIVS.forEach(d=>{ h+=a("div-"+d.k,d.later?`${d.short} <small class="faint">later</small>`:d.label,v==="div"&&p===d.k,"navdiv",d.field?`<i class="navdot" style="background:${buColor(d.k)}"></i>`:"");
    if(d.k==="education"&&eduOpen) h+=a("div-education.progress","Inspector progress",v==="progress"||(v==="div"&&S.ui.param==="education.progress"),"navsub");
    if(d.k==="education"&&eduOpen) [["calendar", "Inspection calendar"],["districts", "Districts"],["map", "Map"],["facilities", "Explorer"],["projects", "Active projects"],["closed", "Closed facilities"],["insights", "Insights"]].forEach(([k,l])=>h+=a(k,l,v===k||(k==="districts"&&v==="org"),"navsub",counts[k]));
    if(d.k==="county"&&cOpen) h+=a("county","County buildings",v==="county","navsub"); });
  const me=myTeamMember(); if(me&&SCHOOL_PLAN[me.id]) h+=`<span class="navh">Mine</span>`+a("progress-"+me.id,"My districts",v==="progress"&&S.ui.param===me.id);
  h+=`<span class="navh">Tools</span>`+[["work", "Inspectors"],["stats", "Monthly stats and uploads"],["brief", "Command summary"],["team", "Team"],["feedback", "Feedback"],["data", "Data"]].map(([k,l])=>a(k,l,v===k||(k==="team"&&v==="person"))).join("");
  return h; }

/* ---------- events */
document.addEventListener("change",e=>{ const t=e.target; if(t.id==="bu-month"){ S.ui.bu.month=t.value; render(); } });
document.addEventListener("click",e=>{ const t=e.target;
  const b=t.closest("[data-butab]"); if(b){ const [k,tab]=b.dataset.butab.split("|"); S.ui.bu.tab[k]=tab; if(location.hash!=="#div-"+k) history.replaceState(null,"","#div-"+k); render(); return; }
  const f=t.closest("[data-fperson]"); if(f){ S.ui.bu.fPerson=f.dataset.fperson||null; render(); return; }
});
/* hover tips for chart marks */
(()=>{ let tip=null; const show=(el,x,y)=>{ if(!tip){ tip=document.createElement("div"); tip.className="bu-tip"; document.body.appendChild(tip); } tip.textContent=el.dataset.tip; tip.hidden=false;
    const w=tip.offsetWidth; tip.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+"px"; tip.style.top=(y-38)+"px"; };
  document.addEventListener("pointermove",e=>{ const el=e.target.closest&&e.target.closest(".bc [data-tip]"); if(el&&el.dataset.tip){ show(el,e.clientX,e.clientY); } else if(tip) tip.hidden=true; });
  document.addEventListener("pointerleave",()=>{ if(tip) tip.hidden=true; }); })();

/* ---------- who can open the app (access/leaders, read by firestore.rules). The owner keeps the list here. */
S.access=S.access||{};
const accessDefault=()=>Object.values(S.team).filter(t=>["chief","captain","lieutenant"].includes(t.role)||(t.role==="sergeant"&&BU_FIELD.includes(divOf(t)))).map(t=>t.emailLc).filter(Boolean).sort();
function accessView(){ const doc=S.access.leaders, list=(doc&&doc.emails)||[], own=appOwner(); const who=e=>{ const t=Object.values(S.team).find(x=>x.emailLc===e); return t?`${esc(t.name)} <small class="faint">${esc(roleOf(t).label)}</small>`:'<small class="faint">not on the team list</small>'; };
  return `<section class="panel"><div class="ph"><h3>Who can open this app</h3><span class="faint">${list.length} people</span></div><div class="pb">
    <p style="margin:0 0 10px">Only the addresses here (and Capt. Wharton) can open the app. Each person signs in once with a link sent to their county email. If someone cannot get in, check that the address matches their real email exactly.</p>
    ${doc?`<div class="tablewrap"><table class="t"><tbody>${list.map(e=>`<tr><td class="mono">${esc(e)}</td><td>${who(e)}</td><td class="r">${own?`<button class="btn sm ghost" type="button" data-accdel="${esc(e)}">Remove</button>`:""}</td></tr>`).join("")}</tbody></table></div>
      ${own?`<form id="accadd" style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><input type="email" name="e" placeholder="First.Last@fmo.hctx.net" required style="flex:1;min-width:220px"><button class="btn" type="submit">Add</button></form>`:""}`
    :own?`<p style="margin:0 0 10px">No access list yet. The starting list is the chief, captain, lieutenants and the field sergeants: ${accessDefault().length} addresses from the team list.</p><button class="btn primary" type="button" data-act="acc-init">Set up the access list</button>`:`<p style="margin:0">No access list yet.</p>`}
  </div></section>${inspAccessView()}`; }
/* school inspectors (Dec 4 2026): sign in to their own progress page only. One doc per address in inspectorAccess/<email>: {member} */
S.inspAccess=S.inspAccess||{};
function inspAccessView(){ const own=appOwner(), have=Object.entries(S.inspAccess||{}); const want=SCHOOL_PEOPLE.filter(k=>S.team[k]&&!isLeaderRole(S.team[k])&&S.team[k].emailLc);
  const missing=want.filter(k=>!have.some(([,d])=>d&&d.member===k));
  return `<section class="panel"><div class="ph"><h3>School inspectors</h3><span class="faint">${have.length} with sign-in</span></div><div class="pb">
    <p style="margin:0 0 10px">These inspectors sign in to their own School progress page and see nothing else: not the bureau, other people's hours or other divisions. The database enforces it.</p>
    ${have.length?`<div class="tablewrap"><table class="t"><tbody>${have.sort().map(([e,d])=>`<tr><td class="mono">${esc(e)}</td><td>${esc(memberName(d.member))}</td><td class="r">${own?`<button class="btn sm ghost" type="button" data-inspdel="${esc(e)}">Remove</button>`:""}</td></tr>`).join("")}</tbody></table></div>`:""}
    ${own&&missing.length?`<button class="btn ${have.length?"":"primary"}" type="button" data-act="insp-init" style="margin-top:10px">Give sign-in to ${missing.map(k=>esc(memberName(k,"first"))).join(", ")}</button>`:""}
  </div></section>`; }
async function accessSave(emails){ const v=[...new Set(emails.map(e=>String(e).trim().toLowerCase()).filter(Boolean))].sort();
  try{ await S.db.doc("access/leaders").set({emails:v,updatedAt:new Date().toISOString(),updatedBy:S.me.id||null}); flash("Access list saved."); }catch(e){ flash(`That change did not save (${e.code||"error"}).`); } }
document.addEventListener("click",e=>{ const t=e.target;
  if(t.closest('[data-act="acc-init"]')){ accessSave(accessDefault()); return; }
  const d=t.closest("[data-accdel]"); if(d){ accessSave(((S.access.leaders||{}).emails||[]).filter(x=>x!==d.dataset.accdel)); return; } });
document.addEventListener("click",async e=>{ const t=e.target;
  if(t.closest('[data-act="insp-init"]')){ const have=Object.values(S.inspAccess||{}).map(d=>d&&d.member); let ok=0;
    for(const k of SCHOOL_PEOPLE.filter(k=>S.team[k]&&!isLeaderRole(S.team[k])&&S.team[k].emailLc&&!have.includes(k))){ try{ await S.db.doc("inspectorAccess/"+S.team[k].emailLc.toLowerCase()).set({member:k,addedAt:new Date().toISOString(),addedBy:S.me.id||null}); ok++; }catch(err){ flash(`That change did not save (${err.code||"error"}).`); return; } }
    flash(`${ok} inspector${ok===1?"":"s"} can now sign in.`); return; }
  const d=t.closest("[data-inspdel]"); if(d){ try{ await S.db.doc("inspectorAccess/"+d.dataset.inspdel).delete(); flash("Removed."); }catch(err){ flash(`That change did not save (${err.code||"error"}).`); } } });
document.addEventListener("submit",e=>{ if(e.target.id!=="accadd") return; e.preventDefault(); const v=e.target.e.value.trim(); if(!/@fmo\.hctx\.net$/i.test(v)){ flash("Use a county address ending in @fmo.hctx.net."); return; }
  accessSave(((S.access.leaders||{}).emails||[]).concat(v)); });

/* ---- app version (Dec 4 2026): the build stamps <meta name="edi-version"> (UTC yyyymmddhhmm). The sidebar shows it in local time,
   and the page checks every few minutes for a newer deploy and offers a reload. */
function appVersion(){ const m=document.querySelector('meta[name="edi-version"]'); return m?m.content:""; }
function appVersionDate(v){ if(!/^\d{12}$/.test(v||"")) return null; return new Date(Date.UTC(+v.slice(0,4),+v.slice(4,6)-1,+v.slice(6,8),+v.slice(8,10),+v.slice(10,12))); }
function appVersionLabel(v){ const d=appVersionDate(v); return d?d.toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""; }
function appVersionHTML(){ const v=appVersion(); return v?`<span class="appver" title="Build ${esc(v)}">Version ${esc(appVersionLabel(v))}${window.__newVer?` · <a href="#" data-act="app-reload">update ready</a>`:""}</span>`:""; }
async function appCheckUpdate(){ const v=appVersion(); if(!v||!navigator.onLine) return;
  try{ const t=await (await fetch(location.pathname+"?vcheck="+Date.now(),{cache:"no-store"})).text(); const live=(t.match(/name="edi-version" content="(\d{12})"/)||[])[1];
    if(live&&live>v&&window.__newVer!==live){ window.__newVer=live; appShowUpdate(live); } }catch(e){} }
function appShowUpdate(live){ let b=document.getElementById("appupd"); if(!b){ b=document.createElement("button"); b.id="appupd"; b.type="button"; b.className="appupd"; document.body.appendChild(b);
    b.addEventListener("click",appReload); }
  b.textContent=`New version ready (${appVersionLabel(live)}). Tap to load it.`; }
async function appReload(){ try{ if(navigator.serviceWorker){ const rs=await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r=>r.update().catch(()=>{}))); }
    if(window.caches){ const ks=await caches.keys(); await Promise.all(ks.map(k=>caches.delete(k))); } }catch(e){}
  location.replace(location.pathname+"?v="+Date.now()+location.hash); }
document.addEventListener("click",e=>{ const a=e.target.closest&&e.target.closest('[data-act="app-reload"]'); if(a){ e.preventDefault(); appReload(); } });
if(appVersion()){ setTimeout(appCheckUpdate,4000); setInterval(appCheckUpdate,5*60*1000); document.addEventListener("visibilitychange",()=>{ if(!document.hidden) appCheckUpdate(); }); }
