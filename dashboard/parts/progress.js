/* ------------------------------------------------------------------ School inspector progress (Dec 4 2026, Cameron)
   One page per school inspector: their ISD campuses this season, district by district, and the shared pool of privates, charters
   and licensed daycares that all five pull from (no claiming: who did what is read from ER). Inspectors sign in and land here, and
   see only this page (window.EDI_SCOPE, set by the Firebase shim from inspectorAccess/<email>). Leaders open any inspector's page.
   Assignments Cameron set on Nov 20 2026 (SCHOOL_PLAN); the owner applies them once from the Education Progress tab. */
const SCHOOL_PLAN={
  "deanna-burciaga":["Cy-Fair ISD","Alief ISD"],
  "donald-hewett":["Aldine ISD","Galena Park ISD","Channelview ISD","Sheldon ISD"],
  "mason-montagna":["Goose Creek ISD","Pasadena ISD","Crosby ISD","Huffman ISD","Clear Creek ISD"],
  "matthew-martinez":["Waller ISD","Tomball ISD","Katy ISD","Spring ISD"],
  "isela-regalado":["Humble ISD","Klein ISD"]};
const SCHOOL_PEOPLE=Object.keys(SCHOOL_PLAN);
const scope=()=>window.EDI_SCOPE||null;
const isPoolOrg=o=>!!o&&o.type!=="ISD";
/* district names vary ("Cy-Fair ISD", "Cypress-Fairbanks ISD", "Goose Creek CISD"): compare on a plain key */
const isdKey=n=>String(n||"").toLowerCase().replace(/cypress[\s-]*fairbanks/,"cyfair").replace(/[^a-z0-9]/g,"").replace(/c?isd$/,"");
function schoolPlanDiff(){ const want={}; Object.entries(SCHOOL_PLAN).forEach(([m,ls])=>ls.forEach(n=>want[isdKey(n)]={m,n}));
  const moves=[], found=new Set(), extra=[], pool=[];
  Object.entries(S.orgs).forEach(([oid,o])=>{ if(!o) return;
    if(o.type==="ISD"){ const w=want[isdKey(o.name)]; if(!w){ extra.push(oid); return; } found.add(isdKey(o.name)); if(o.assignedTo!==w.m) moves.push({oid,from:o.assignedTo||null,to:w.m}); }
    else if(o.assignedTo) pool.push({oid,from:o.assignedTo,to:null}); });
  const missing=Object.entries(want).filter(([k])=>!found.has(k)).map(([,w])=>w);
  return {moves,pool,extra,missing,n:moves.length+pool.length}; }
async function applySchoolPlan(){ const d=schoolPlanDiff(), ts=new Date().toISOString(); let ok=0, bad=0;
  for(const c of d.moves.concat(d.pool)){ try{ await patchOrg(c.oid,{assignedTo:c.to,assignLog:{[ts]:{from:c.from,to:c.to,by:S.me.id||null,why:"Dec 2026 school assignments"}}}); ok++; }catch(e){ bad++; } }
  flash(bad?`${ok} saved, ${bad} did not save. Try again.`:`${ok} assignments saved. Next: Redraft from today on the Inspection calendar.`); }

/* season pace: share of the season (Aug 1 to May 31) gone by today */
function seasonShare(Y){ const y0=+String(Y).slice(0,4), a=Date.UTC(y0,7,1), b=Date.UTC(y0+1,4,31), t=Date.parse(todayISO()+"T00:00:00Z"); return Math.max(0,Math.min(1,(t-a)/(b-a))); }
function progressData(M,id){ const isd=M.facs.filter(f=>f.type==="ISD"&&f.org&&f.org.assignedTo===id&&f.state!=="excluded");
  const byOrg={}; isd.forEach(f=>{ (byOrg[f.orgId]=byOrg[f.orgId]||{oid:f.orgId,org:f.org,facs:[]}).facs.push(f); });
  const lane=((S.windows[M.Y]||{}).lanes||{})[id]||[];
  const districts=Object.values(byOrg).map(d=>{ d.n=d.facs.length; d.done=d.facs.filter(f=>f.visited).length; d.block=lane.find(b=>b.orgs.includes(d.oid))||null;
    d.P=d.block?blockProgress(M,d.block):null; return d; }).sort((a,b)=>(a.block?a.block.start:"9")<(b.block?b.block.start:"9")?-1:1);
  const pool=M.facs.filter(f=>isPoolOrg(f.org)&&f.state!=="excluded");
  const poolBy={}; pool.forEach(f=>f.visitsY.forEach(v=>{ if(v.voided) return; poolBy[v.inspector||"?"]=(poolBy[v.inspector||"?"]||0)+1; }));
  return {isd,districts,n:isd.length,done:isd.filter(f=>f.visited).length,pool,poolDone:pool.filter(f=>f.visited).length,poolBy,mine:poolBy[id]||0}; }

function vProgress(M){ const sc=scope(); let id=sc?sc.member:(S.ui.param&&S.team[S.ui.param]?S.ui.param:null);
  if(!id){ const me=myTeamMember(); id=me&&SCHOOL_PLAN[me.id]?me.id:SCHOOL_PEOPLE[0]; }
  const t=S.team[id]; if(!t) return `<div class="skeleton"><h2>School progress</h2><p>This profile is not on the team list.</p></div>`;
  const D=progressData(M,id), share=seasonShare(M.Y), pctDone=D.n?D.done/D.n:0, gap=pctDone-share;
  const picker=sc?"":`<select id="pg-who" aria-label="Inspector">${SCHOOL_PEOPLE.filter(k=>S.team[k]).map(k=>`<option value="${k}" ${k===id?"selected":""}>${esc(memberName(k))}</option>`).join("")}</select>`;
  const verdict=!D.n?"":gap>=-.05?`<span class="pill s-done">On pace</span>`:gap>=-.15?`<span class="pill s-due">A little behind</span>`:`<span class="pill s-failed">Behind</span>`;
  const head=`<section class="pg-head"><div class="pg-who">${avatar(id,52)}<div><span class="eyebrow">${esc(M.Y)} season · Aug 1 to May 31</span><h2>${esc(memberName(id))}</h2>
      <span class="faint" style="font-size:12.5px">${D.districts.length} district${D.districts.length===1?"":"s"} · ${D.n} campuses · plus the shared pool of ${D.pool.length} privates, charters and daycares</span></div></div><span class="sp"></span>${picker}</section>
    <section class="panel"><div class="pb pg-big"><div class="pg-ring" style="--p:${(pctDone*100).toFixed(1)};--c:${buColor("education")}"><b class="num">${pct(pctDone)}</b><span>of your campuses</span></div>
      <div class="pg-bigtxt"><p><b class="num">${D.done}</b> of <b class="num">${D.n}</b> ISD campuses inspected this season. The season is <b>${pct(share)}</b> through. ${verdict}</p>
      <div class="pg-bar"><i style="width:${pctDone*100}%;background:${buColor("education")}"></i><span class="tick" style="left:${share*100}%" title="Where the season is today"></span></div>
      <p class="faint" style="margin:6px 0 0;font-size:12.5px">The line marks where the season is today. A campus counts once it has a 352-Annual School or School Follow-up in Emergency Reporting this season.</p>
      <p style="margin:10px 0 0"><b class="num">${D.mine}</b> pool facilit${D.mine===1?"y":"ies"} done by ${sc?"you":esc(memberName(id,"first"))} this season. The pool is ${D.poolDone} of ${D.pool.length} done.</p></div></div></section>`;
  const dcard=d=>{ const left=d.facs.filter(f=>!f.visited).sort((a,b)=>a.name.localeCompare(b.name)); const lead=leadContact(d.org); const open=S.ui.pgOpen===d.oid;
    return `<section class="panel pg-d"><div class="ph">${logoImg(d.org.logo,28,"",d.org.name)}<h3>${esc(d.org.name)}</h3><span class="sp"></span>${d.P?`<span class="pill ${CAL_ST[d.P.st][1]}">${CAL_ST[d.P.st][0]}</span>`:`<span class="pill s-off">No calendar window</span>`}</div><div class="pb">
      <div class="pg-dn"><b class="num">${d.done}</b><span>of ${d.n} done</span><div class="meter"><i style="width:${d.n?d.done/d.n*100:0}%;background:${buColor("education")}"></i></div></div>
      ${d.block?`<p class="faint" style="margin:6px 0 0;font-size:12.5px">Calendar window ${wkDate(d.block.start)} to ${wkDate(d.block.end)}</p>`:""}
      ${lead?`<div class="wklead" style="margin-top:8px"><span class="eyebrow">District contact</span>${contactHTML(lead,true)}</div>`:""}
      ${left.length?`<details class="pg-left" data-pgorg="${esc(d.oid)}" ${open?"open":""}><summary>${left.length} still due</summary><ul class="wklist">${left.map(f=>{ const lv=lastVisit(f); return `<li><button class="wkfac" type="button" data-fac="${esc(f.id)}"><b>${esc(f.name)}</b><small>${esc(f.address||"")}${lv?` · last inspected ${wkDateY(lv)}`:" · no inspection on record"}</small></button></li>`; }).join("")}</ul></details>`:`<p style="margin:8px 0 0">Every campus is done this season.</p>`}
    </div></section>`; };
  const dists=D.districts.length?`<div class="pg-grid">${D.districts.map(dcard).join("")}</div>`:`<section class="panel"><div class="pb"><p style="margin:0">No districts are assigned to ${esc(memberName(id,"first"))} yet.</p></div></section>`;
  /* the pool: who has done how many, and what is left by type */
  const ranks=SCHOOL_PEOPLE.filter(k=>S.team[k]).map(k=>[k,D.poolBy[k]||0]).sort((a,b)=>b[1]-a[1]);
  const maxR=Math.max(1,...ranks.map(r=>r[1]));
  const left=D.pool.filter(f=>!f.visited).sort((a,b)=>(a.type+a.name).localeCompare(b.type+b.name));
  const byT={}; left.forEach(f=>(byT[f.type]=byT[f.type]||[]).push(f));
  const recent=D.pool.filter(f=>f.visited).map(f=>({f,v:f.visitsY[f.visitsY.length-1]})).sort((a,b)=>b.v.date.localeCompare(a.v.date)).slice(0,8);
  const poolP=`<section class="panel"><div class="ph"><h3>Shared pool: privates, charters and daycares</h3><span class="faint">${D.poolDone} of ${D.pool.length} done · ${left.length} left</span></div><div class="pb">
    <div class="bu-two"><div><span class="eyebrow">Done this season, by inspector</span>${ranks.map(([k,n])=>`<div class="pg-rank ${k===id?"me":""}"><span>${esc(memberName(k))}</span><div class="meter thin"><i style="width:${n/maxR*100}%;background:${buColor("education")}"></i></div><b class="num">${n}</b></div>`).join("")}
      ${recent.length?`<span class="eyebrow" style="display:block;margin-top:12px">Latest done</span><ul class="wklist">${recent.map(x=>`<li><button class="wkfac" type="button" data-fac="${esc(x.f.id)}"><b>${esc(x.f.org.name)}</b><small>${esc(x.f.type)} · ${wkDateY(x.v.date)} · ${esc(memberName(x.v.inspector)||"")}</small></button></li>`).join("")}</ul>`:""}</div>
    <div><span class="eyebrow">Still due</span>${Object.entries(byT).map(([ty,fs])=>`<details class="pg-left" data-pgorg="pool-${esc(ty)}" ${S.ui.pgOpen==="pool-"+ty?"open":""}><summary>${fs.length} ${esc(ty==="Daycare"?"licensed daycares":ty==="Private"?"private schools":ty==="Charter"?"charter campuses":ty)}</summary><ul class="wklist">${fs.map(f=>{ const lv=lastVisit(f); return `<li><button class="wkfac" type="button" data-fac="${esc(f.id)}"><b>${esc(f.org.name===f.name?f.name:`${f.org.name}: ${f.name}`)}</b><small>${esc(f.address||"")}${lv?` · last inspected ${wkDateY(lv)}`:""}</small></button></li>`; }).join("")}</ul></details>`).join("")||'<p style="margin:0">The whole pool is done this season.</p>'}</div></div>
    <p class="method" style="margin:10px 0 0">Anyone on the school team can take any pool facility. There is no claiming: the pool shows what Emergency Reporting says is done and by whom.</p></div></section>`;
  const fu=followUps(id), fx=fixItems(id); if(sc) fx.flags=[]; /* the assist check needs everyone's records, which an inspector does not load */
  fx.n=fx.flags.length+fx.noTime.reduce((s,x)=>s+x.n,0)+fx.noDate.length+fx.notWritten.length;
  return `${head}${dists}${poolP}<div class="wkcols"><div class="wkmain">${wkFollow(id,fu)}${wkFix(id,fx)}</div><div class="wkside">${sc?"":todayPanel("schools",id)}${wkNumbers(M,id)}</div></div>`; }

/* Education > Progress: the five side by side, and the one-time switch to the Dec 2026 assignments */
function buProgress(M){ const sh=seasonShare(M.Y);
  const rows=SCHOOL_PEOPLE.filter(k=>S.team[k]).map(k=>{ const D=progressData(M,k); return {k,D,p:D.n?D.done/D.n:0}; });
  const d=appOwner()?schoolPlanDiff():null;
  const plan=d&&(d.n||d.missing.length)?`<section class="panel notice-panel"><div class="ph"><h3>New school assignments</h3><span class="faint">set Nov 20 2026</span></div><div class="pb">
    <p style="margin:0 0 8px">${d.moves.length} district${d.moves.length===1?"":"s"} change hands and ${d.pool.length} private, charter and daycare operators move into the shared pool. History is kept on each district.</p>
    ${d.moves.length?`<ul class="pg-moves">${d.moves.map(c=>`<li><b>${esc(S.orgs[c.oid].name)}</b>: ${c.from?esc(memberName(c.from)):"unassigned"} → ${esc(memberName(c.to))}</li>`).join("")}</ul>`:""}
    ${d.missing.length?`<p class="faint" style="margin:6px 0">Not found in the district list: ${d.missing.map(w=>esc(w.n)).join(", ")}. Check the spelling on the Districts page.</p>`:""}
    ${d.extra.length?`<p class="faint" style="margin:6px 0">ISDs not in the plan, left as they are: ${d.extra.map(o=>esc(S.orgs[o].name)).join(", ")}.</p>`:""}
    ${d.n?`<button class="btn primary" type="button" data-act="pg-apply">Apply the new assignments</button>`:""}</div></section>`:"";
  return `${plan}<section class="panel"><div class="ph"><h3>School inspectors this season</h3><span class="faint">season ${pct(sh)} through</span></div><div class="tablewrap"><table class="t"><thead><tr><th>Inspector</th><th>Districts</th><th class="r">ISD campuses</th><th>Progress</th><th class="r">Pool done</th><th class="r">Follow-ups owed</th></tr></thead><tbody>
    ${rows.map(r=>`<tr class="click" data-pgwho="${r.k}"><td style="white-space:nowrap">${avatar(r.k,24)} ${esc(memberName(r.k))}</td><td>${r.D.districts.map(x=>esc(x.org.name.replace(/\s+C?ISD$/,""))).join(", ")||'<span class="faint">none yet</span>'}</td><td class="r mono">${r.D.done} of ${r.D.n}</td>
      <td style="min-width:150px"><div class="pg-bar sm"><i style="width:${r.p*100}%;background:${buColor("education")}"></i><span class="tick" style="left:${sh*100}%"></span></div><small class="faint">${pct(r.p)}</small></td><td class="r mono">${r.D.mine}</td><td class="r mono">${followUps(r.k).length||""}</td></tr>`).join("")}
  </tbody></table></div><p class="method" style="padding:0 16px 14px">The line in each bar is where the season is today (Aug 1 to May 31). Select a row for that inspector's page, the same page they see when they sign in.</p></section>`; }

document.addEventListener("change",e=>{ if(e.target.id==="pg-who") location.hash="progress-"+e.target.value; });
document.addEventListener("toggle",e=>{ const d=e.target; if(d.matches&&d.matches("details[data-pgorg]")){ if(d.open) S.ui.pgOpen=d.dataset.pgorg; else if(S.ui.pgOpen===d.dataset.pgorg) S.ui.pgOpen=null; } },true);
document.addEventListener("click",e=>{ const t=e.target;
  const w=t.closest("[data-pgwho]"); if(w){ location.hash="progress-"+w.dataset.pgwho; return; }
  if(t.closest('[data-act="pg-apply"]')){ applySchoolPlan(); return; } });
