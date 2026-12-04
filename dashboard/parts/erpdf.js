/* ---- Emergency Reporting PDF exports (Dec 4 2026)
   The "Completed Inspections for Inspectors per Inspection Type" report saved as PDF instead of Excel. The PDF is a drawn
   table: every body cell is a filled rectangle, so the rectangles in the NOTES column mark each row's top and bottom
   exactly. A row that runs over a page break is drawn as a rectangle that hangs off the bottom of one page and a
   rectangle that starts above the top of the next; those pieces are joined. Text is assigned to a cell by its center.
   The result is the same grid the Excel reader produces, so parseERGrid, the footer check and every rule after it
   are shared. Extra checks only the PDF allows: each inspection type's count and the total on-site time. */
const ER_PDF_LIB="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const ER_PDF_WORKER="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
let ER_PDF_P=null;
/* page furniture printed on every page, never part of a row */
const ER_PDF_CHROME=/^(Includes LOCKED inspections\b.*|Doc Id:.*|emergencyreporting\.com|Page # \d+ of \d+|This report was generated on .*)$/i;
function loadPdfJS(){ if(ER_PDF_P) return ER_PDF_P;
  ER_PDF_P=new Promise((res,rej)=>{ if(window.pdfjsLib) return res(window.pdfjsLib); const s=document.createElement("script"); s.src=ER_PDF_LIB; s.onload=()=>res(window.pdfjsLib); s.onerror=()=>rej(new Error("lib")); document.head.appendChild(s); })
    .then(async L=>{ try{ const t=await (await fetch(ER_PDF_WORKER)).text(); L.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([t],{type:"text/javascript"})); }catch(e){ L.GlobalWorkerOptions.workerSrc=ER_PDF_WORKER; } return L; });
  ER_PDF_P.catch(()=>{ ER_PDF_P=null; }); return ER_PDF_P; }

/* filled rectangles on a page, in page coordinates */
function erPdfRects(ol,O){ const mul=(m,n)=>[m[0]*n[0]+m[2]*n[1],m[1]*n[0]+m[3]*n[1],m[0]*n[2]+m[2]*n[3],m[1]*n[2]+m[3]*n[3],m[0]*n[4]+m[2]*n[5]+m[4],m[1]*n[4]+m[3]*n[5]+m[5]];
  let ctm=[1,0,0,1,0,0]; const st=[]; let pend=[]; const out=[];
  for(let i=0;i<ol.fnArray.length;i++){ const f=ol.fnArray[i], a=ol.argsArray[i];
    if(f===O.save) st.push(ctm); else if(f===O.restore) ctm=st.pop()||ctm; else if(f===O.transform) ctm=mul(ctm,a);
    else if(f===O.constructPath){ const ops=a[0], c=a[1]; let k=0;
      for(const op of ops){ if(op===O.rectangle){ const [x,y,w,h]=c.slice(k,k+4); k+=4; const X=(u,v)=>[ctm[0]*u+ctm[2]*v+ctm[4],ctm[1]*u+ctm[3]*v+ctm[5]]; const p=X(x,y), q=X(x+w,y+h);
          pend.push({x0:Math.min(p[0],q[0]),y0:Math.min(p[1],q[1]),x1:Math.max(p[0],q[0]),y1:Math.max(p[1],q[1])}); }
        else if(op===O.moveTo||op===O.lineTo) k+=2; else if(op===O.curveTo) k+=6; else if(op===O.curveTo2||op===O.curveTo3) k+=4; } }
    else if(f===O.fill||f===O.eoFill||f===O.fillStroke||f===O.eoFillStroke||f===O.closeFillStroke||f===O.closeEOFillStroke){ out.push(...pend); pend=[]; }
    else if(f===O.stroke||f===O.closeStroke||f===O.endPath) pend=[]; }
  return out; }

/* text of a cell: items grouped into lines top to bottom; pieces of one line joined (no space when they touch) */
function erPdfLines(items){ const ls=[]; items.slice().sort((a,b)=>b.y-a.y||a.x-b.x).forEach(it=>{ const l=ls.find(l=>Math.abs(l.y-it.y)<2.5); if(l) l.items.push(it); else ls.push({y:it.y,items:[it]}); });
  return ls.map(l=>{ let s="", end=null; l.items.sort((a,b)=>a.x-b.x).forEach(it=>{ s+=(end!=null&&it.x-end>1.2?" ":"")+it.s; end=it.x+it.w; }); return s.replace(/\s+/g," ").trim(); }).filter(Boolean); }

async function erPdfGrid(pdf,O,onPage){
  const grid=[], events=[], typeDeclared={}; let cols=null, notesX=null, pages=pdf.numPages;
  for(let pn=1;pn<=pages;pn++){ if(onPage&&(pn===1||pn%10===0||pn===pages)) onPage(pn,pages); const pg=await pdf.getPage(pn); const tc=await pg.getTextContent(); const rects=erPdfRects(await pg.getOperatorList(),O);
    const items=tc.items.filter(it=>it.str&&it.str.trim()&&!ER_PDF_CHROME.test(it.str.trim())).map(it=>({x:it.transform[4],y:it.transform[5],w:it.width||0,s:it.str}));
    const head=items.find(it=>/^NOTES$/.test(it.s.trim()));
    const cells=rects.filter(r=>r.x1-r.x0<400&&r.x1-r.x0>8);
    if(!cols){ const xs=[...new Set(cells.map(r=>Math.round(r.x0)))].sort((a,b)=>a-b); if(xs.length>=8){ cols=xs.slice(-8); notesX=cols[7]; } }
    if(!cols) continue;
    const isHeadCell=r=>head&&head.y>=r.y0&&head.y<=r.y1;
    const rows=cells.filter(r=>Math.abs(r.x0-notesX)<2&&!isHeadCell(r)).sort((a,b)=>b.y1-a.y1);
    const inRow=it=>rows.find(r=>it.y>=r.y0-0.5&&it.y<=r.y1+0.5);
    const colOf=it=>{ const c=it.x+it.w/2; let k=0; cols.forEach((x,i)=>{ if(c>=x) k=i; }); return k; };
    rows.forEach(r=>{ const mine=items.filter(it=>it.x>=cols[0]-4&&inRow(it)===r); const cell=[0,1,2,3,4,5,6,7].map(i=>mine.filter(it=>colOf(it)===i));
      events.push({pn,y:r.y1,kind:"row",openTop:r.y1>pg.view[3]-5,openBottom:r.y0<15,cell}); });
    /* lines outside the table rows: inspector, inspection type headings, totals */
    const loose=items.filter(it=>!inRow(it));
    const byLine=[]; loose.forEach(it=>{ const l=byLine.find(l=>Math.abs(l.y-it.y)<2.5); if(l) l.items.push(it); else byLine.push({y:it.y,items:[it]}); });
    byLine.forEach(l=>{ const t=erPdfLines(l.items)[0]||""; if(/^(Inspector:|Inspection Type:|Total|TOTAL)/i.test(t)) events.push({pn,y:l.y,kind:"line",t}); }); }
  if(!cols) return {grid,typeDeclared,error:"layout"};
  events.sort((a,b)=>a.pn-b.pn||b.y-a.y);
  /* join row pieces split by a page break */
  const merged=[]; events.forEach(e=>{ const prev=merged[merged.length-1];
    if(e.kind==="row"&&prev&&prev.kind==="row"&&(prev.openBottom||e.openTop)){ e.cell.forEach((c,i)=>prev.cell[i]=prev.cell[i].concat(c.map(it=>Object.assign({},it,{y:it.y-10000*(e.pn-prev.pn)}))));
      prev.openBottom=e.openBottom; return; }
    merged.push(e); });
  merged.forEach(e=>{
    if(e.kind==="line"){ const t=e.t; let m;
      if((m=t.match(/^Total # of Inspections For (.*):\s*(\d+)$/i))) typeDeclared[m[1].trim()]=+m[2];
      else if((m=t.match(/^(TOTAL # INSPECTIONS|TOTAL TIME FOR ALL INSPECTIONS|TOTAL ADDITIONAL TIME FOR ALL INSPECTIONS):\s*(\S+)$/i))) grid.push([m[1],m[2]]);
      else if(/^(Inspector:|Inspection Type:)/i.test(t)) grid.push([t]);
      return; }
    const L=i=>erPdfLines(e.cell[i]);
    const id=L(0).join(""), occ=L(1).join(" "), al=L(2); const ci=al.findIndex(s=>/,\s*[A-Z]{2}\s+\d{5}/.test(s));
    const addr=ci>0?[al.slice(0,ci).join(" "),al[ci],...al.slice(ci+1)].join("\n"):al.join("\n");
    grid.push([id,occ,addr,L(3).join(" "),L(4).join(" "),L(5).join(" "),L(6).join(" "),L(7).join(" ")]); });
  return {grid,typeDeclared}; }

async function readERPdf(file,onPage){ const L=await loadPdfJS(); const pdf=await L.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  const {grid,typeDeclared,error}=await erPdfGrid(pdf,L.OPS,onPage);
  if(error||!grid.some(r=>/^Inspector:/i.test(r[0]||""))) throw new Error("notER");
  const P=parseERGrid(grid,file.name); erPdfChecks(P,typeDeclared); return P; }

/* checks the PDF makes possible: inspections per type and total on-site time against the report's own totals */
function erPdfChecks(P,typeDeclared){ const got={}; P.rows.forEach(x=>{ got[x.type]=(got[x.type]||0)+1; });
  const off=Object.entries(typeDeclared).filter(([t,n])=>(got[t]||0)!==n).map(([t,n])=>`${t}: report says ${n}, read ${got[t]||0}`);
  if(off.length) P.warnings.push("Inspection type counts do not match the report: "+off.join("; ")+".");
  const hm=s=>{ const m=String(s||"").match(/^(\d+):(\d\d)(?::(\d\d))?$/); return m?+m[1]*60+ +m[2]:null; };
  const dt=hm(P.declared.time), da=hm(P.declared.add);
  const st=P.rows.reduce((s,x)=>s+(x.mins||0),0), sa=P.rows.reduce((s,x)=>s+(x.add||0),0);
  if(dt!=null&&Math.abs(dt-st)>1) P.warnings.push(`On-site time read is ${Math.floor(st/60)}:${String(st%60).padStart(2,"0")} but the report total is ${P.declared.time}.`);
  if(da!=null&&Math.abs(da-sa)>1) P.warnings.push(`Additional time read is ${Math.floor(sa/60)}:${String(sa%60).padStart(2,"0")} but the report total is ${P.declared.add}.`);
  P.pdfChecked=!off.length&&(dt==null||Math.abs(dt-st)<=1)&&(da==null||Math.abs(da-sa)<=1);
  P.pdf=true; }
