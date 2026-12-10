type Row={id:string;requested_title:string;requested_author:string;requested_year:string;status:string;verified_edition:string;discovery_url:string}
type Data={rows:Row[];pages:string[];stats:{intake:number;acquired:number;pages:number};pilot:{title:string;author:string;year:number;source:string;download:string;scans:Record<string,string>;titlePage:number;contributor:string}}
type Note={page:number;text:string}
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]||m));
const root=new URL('.',location.href), asset=(s:string)=>new URL(s,root).href;
const categories=[
 ['conditions','Diseases & Conditions','Descriptions, symptoms, and accounts from period texts.',41,484,169,146],
 ['botanicals','Medicinal Plants','Names, botanical illustrations, and historical uses.',463,483,167,145],
 ['preparations','Preparations','Tinctures, extracts, and dispensatory references.',880,484,175,146],
 ['physicians','Physicians','The people behind the books, in their own words.',42,650,172,163],
 ['nutrition','Food & Nutrition','Historic diets, domestic cookery, and nourishment.',464,651,167,160],
 ['catalog','The Original Library','Searchable books and original scanned pages.',879,653,175,157]
] as const;
const catName:Record<string,string>=Object.fromEntries(categories.map(c=>[c[0],c[1]]));
catName.anatomy='Human Anatomy';
const catTerms:Record<string,string[]>={conditions:['disease','symptom','pathology'],botanicals:['herbal','botanic','plant','materia medica'],preparations:['dispensatory','pharmac','preparation','formul'],physicians:[],nutrition:['food','diet','nutrition','cook','hygiene'],anatomy:['anatom','physiology','surgery']};
const pills=[['All collections','home'],['Conditions','category/conditions'],['Botanicals','category/botanicals'],['Preparations','category/preparations'],['Physicians','category/physicians'],['Books','catalog']];
$('#filters').innerHTML=pills.map(([label,url])=>`<a href="#${url}">${label}</a>`).join('');
$('#shelves').innerHTML=categories.map(([key,label,desc,x,y,w,h])=>`<a class="shelf" href="#${key==='catalog'?'catalog':'category/'+key}"><span aria-hidden="true" class="plate" style="aspect-ratio:${w}/${h};--sheet-size:${132000/w}% ${90300/h}%;--plate-x:${100*x/(1320-w)}%;--plate-y:${100*y/(903-h)}%"></span><div><h2>${label}</h2><span class="divider" aria-hidden="true"><i>◇</i></span><p>${desc}</p></div></a>`).join('');
$('#search').addEventListener('submit',e=>{e.preventDefault();const q=$<HTMLInputElement>('#q').value.trim();location.hash=q?'search/'+encodeURIComponent(q):'catalog';});
const embedded=document.querySelector('#archive-data');
function installAsset(name:string,fallback:string){if(!getComputedStyle(document.documentElement).getPropertyValue(name).trim())document.documentElement.style.setProperty(name,'url("'+asset(fallback)+'")');}
installAsset('--plates','assets/approved-art-reference.jpeg');installAsset('--hero','assets/hero.webp');
let data:Data;
let notes:Note[]=[];
try{const value=JSON.parse(localStorage.getItem('phys-archive-notes-v1')||'[]');if(Array.isArray(value))notes=value;}catch{}
let fullPdf='',pdfDoc:any,pdfKey='',scale=1, paint=0;
let screen='text';
const getNotes=()=>notes;
function saveNotes(){try{localStorage.setItem('phys-archive-notes-v1',JSON.stringify(notes));return true}catch{return false}}
const normalize=(v:string)=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
let corpus:string[]=[];
const show=(title:string,description:string,inner:string)=>{
 $('#landing').hidden=true;$('#view').hidden=false;
 $('#view').innerHTML=`<article class="paper"><header><a class="crumb" href="#home">← Archive home</a><h1>${esc(title)}</h1>${description?'<p>'+esc(description)+'</p>':''}</header>${inner}</article>`;
};
const editionLink='<a href="#read/5">Read John King’s 1858 edition ↗</a>';
function row(r:Row){
 const ready=r.id==='B009';
 return `<section class="result"><span class="badge ${ready?'':'pending'}">${ready?'SCAN VERIFIED':'RECONCILIATION PENDING'}</span><h2>${ready?'<a href="#read/5">'+esc(data.pilot.title)+'</a>':esc(r.requested_title)}</h2><p>${esc(r.requested_author)} · ${esc(r.requested_year||'Date to verify')}</p>${ready?'<p>808 scan pages · Raw OCR available</p>':`<p><a href="${esc(r.discovery_url)}" target="_blank" rel="noopener noreferrer">Search for a source edition</a></p>`}</section>`;
}
function search(q:string,scope='all'){
 const needle=normalize(q);if(!needle){location.hash='catalog';return;}
 const books=scope!=='text'?data.rows.filter(r=>normalize((r.id==='B009'?data.pilot.title+' ':'')+[r.requested_author,r.requested_title,r.requested_year].join(' ')).includes(needle)):[];
 const hits=scope!=='books'?corpus.map((t,i)=>({i,pos:t.indexOf(needle),t})).filter(h=>h.pos>=0):[];
 show('Search the archive',`${books.length} catalog matches · ${hits.length} pilot scan pages`,`
 <form class="tools" id="results-search" role="search"><input type="search" aria-label="Search terms" value="${esc(q)}"><select aria-label="Search in"><option value="all">Everything</option><option value="books">Catalog</option><option value="text">Pilot OCR</option></select><button>Search</button></form>
 ${books.map(row).join('')}${hits.slice(0,80).map(({i,pos,t})=>`<section class="result"><span class="badge">SOURCE OCR</span><h2><a href="#read/${i+1}/${esc(encodeURIComponent(q))}">King (1858) · Scan ${i+1}</a></h2><p><span>…${esc(t.slice(Math.max(pos-68,0),pos))}</span><mark>${esc(t.slice(pos,pos+needle.length))}</mark>${esc(t.slice(pos+needle.length,pos+needle.length+112))}…</p></section>`).join('')}
 ${!books.length&&!hits.length?'<p>No match. Try fewer words or a different historical spelling.</p>':''}
 ${hits.length>80?'<p>Showing the first 80 matching scan pages. Narrow the search to see a different set.</p>':''}`);
 const form=$<HTMLFormElement>('#results-search');form.querySelector('select')!.value=scope;
 form.addEventListener('submit',e=>{e.preventDefault();const v=form.querySelector('input')!.value.trim();location.hash='search/'+encodeURIComponent(v)+'/'+form.querySelector('select')!.value;});
}
function catalog(mode='catalog'){
 const rows=[...data.rows].sort((a,b)=>mode==='timeline'?(Number(a.requested_year)||9999)-(Number(b.requested_year)||9999):a.requested_title.localeCompare(b.requested_title));
 if(mode==='az'){
   const groups:Record<string,Row[]>={}; for(const r of rows)(groups[r.requested_title.trim()[0]?.toUpperCase()||'#']??=[]).push(r);
   show('A–Z Index','Browse the requested works by title. Only the King pilot has an installed edition.',Object.entries(groups).map(([l,t])=>`<h2>${esc(l)}</h2>${t!.map(row).join('')}`).join(''));return;
 }
 show(mode==='timeline'?'The publication timeline':'The Original Library: All '+data.stats.intake+' Titles',mode==='timeline'?'Requested publication dates. Only verified editions are presented as confirmed.':`${data.stats.intake} titles from the project list · ${data.stats.acquired} ready to read · ${data.stats.intake-data.stats.acquired} awaiting source verification`,editionLink+rows.map(row).join(''));
}
function category(key:string){
 const set=catTerms[key]||[];const rows=data.rows.filter(r=>set.some(t=>normalize(r.requested_title).includes(t)));
 const shortcuts:Record<string,string[]>={conditions:['symptoms','fever','disease'],botanicals:['botany','roots','plants'],preparations:['preparation','extract','tincture'],physicians:['John King'],nutrition:['diet','nutrition','food'],anatomy:['anatomy','bones','muscles']};
 show(catName[key]||'Collections','Research this subject in the 1858 pilot. Catalog entries below are leads, not reviewed encyclopedia articles.',`<div class="tools">${(shortcuts[key]||[]).map(s=>`<a href="#search/${encodeURIComponent(s)}/text">${esc(s)} in the source</a>`).join('')}</div>${editionLink}${rows.map(row).join('')}`);
}
function textMarkup(t:string,q:string){
 if(!q)return esc(t);
 const pattern=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');try{return t.split(new RegExp('('+pattern+')','ig')).map((v,i)=>i%2?'<mark>'+esc(v)+'</mark>':esc(v)).join('')}catch{return esc(t)}
}
async function renderPDF(url:string,page:number){
 const version=++paint;
 const canvas=document.createElement('canvas');canvas.className='scan';canvas.setAttribute('aria-label','Original scan '+page);
 const area=$('#scan-area');
 try{
  if(!pdfDoc||pdfKey!==url){
    const pdfjs=await import(/* @vite-ignore */asset('vendor/pdf.min.mjs'));
    pdfjs.GlobalWorkerOptions.workerSrc=asset('vendor/pdf.worker.min.mjs');
    pdfDoc=await pdfjs.getDocument({url}).promise;pdfKey=url;
  }
  const p=await pdfDoc.getPage(page),v0=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(2.5,Math.max(0.55,area.clientWidth/v0.width))*scale});
  canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);
  await p.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise;
  if(area.isConnected&&version===paint)area.replaceChildren(canvas);
 }catch{if(area.isConnected&&version===paint)area.innerHTML=`<p>Open the original PDF at this page in your PDF viewer.</p><a href="${esc(url)}#page=${page}" target="_blank" rel="noopener">Open scan ${page}</a>`;}
}
function scanControl(page:number){
 const area=$('#scan-area'), packaged=data.pilot.scans[String(page)];
 if(fullPdf){area.textContent='Loading original scan…';renderPDF(fullPdf,page);return;}
 if(!embedded){const url=asset('collection/king-1858/original.pdf');fetch(url,{method:'HEAD'}).then(r=>{if(r.ok&&r.headers.get('content-type')?.includes('pdf')&&area.isConnected){fullPdf=url;renderPDF(url,page);}}).catch(()=>{});}
 if(packaged){area.innerHTML=`<img class="scan" src="${esc(packaged)}" alt="Original page image, scan ${page}">`;return;}
 area.innerHTML='<p>This scan image is in the full source PDF. Use “Load original PDF” to view it here, or switch to text.</p>';
}
function reader(n:number,q=''){
 const p=Math.max(1,Math.min(data.pages.length,Math.floor(n)||5));
 const go=(v:number)=>'#read/'+v+(q?'/'+encodeURIComponent(q):'');
 const bookmarked=getNotes().some(n=>n.page===p);
 show(data.pilot.title,`John King · Cincinnati: Longley Brothers, 1858 · Scan ${p} of ${data.pages.length}`,`
 <div class="tools"><label>Scan <input id="page-number" type="number" min="1" max="${data.pages.length}" aria-label="Scan page number" value="${p}"></label><button id="go-page">Go</button>
 ${p>1?`<a href="${go(p-1)}">‹ Previous</a>`:''}${p<data.pages.length?`<a href="${go(p+1)}">Next ›</a>`:''}
 <button id="text-mode" aria-pressed="${screen==='text'}">OCR text</button><button id="scan-mode" aria-pressed="${screen==='scan'}">Original scan</button>
 <button id="bookmark" aria-pressed="${bookmarked}">${bookmarked?'Bookmarked':'Bookmark page'}</button></div>
 <div class="tools"><a href="#read/5">Title page</a><a href="${esc(data.pilot.source)}" target="_blank" rel="noopener">Source record</a><a href="${esc(data.pilot.download)}" target="_blank" rel="noopener">Download original PDF</a><button id="choose-pdf">Load original PDF</button><input id="pdf-file" type="file" accept="application/pdf,.pdf" hidden></div>
 <p class="muted" id="reader-status" role="status"></p>
 <div id="reading">${screen==='text'?'<p class="muted">Raw OCR from the source scan. Page numbers here refer to scan order.</p><div class="ocr">'+(textMarkup(data.pages[p-1],q)||'[No OCR text on this scan page.]')+'</div>':'<div class="tools"><button id="scan-smaller">Zoom out</button><button id="scan-larger">Zoom in</button></div><div id="scan-area"></div>'}</div>`);
 const input=$<HTMLInputElement>('#page-number');
 const navigate=()=>location.hash=go(Math.max(1,Math.min(data.pages.length,Number(input.value)||p)));
 $('#go-page').onclick=navigate;input.onkeydown=e=>{if(e.key==='Enter')navigate();};
 $('#text-mode').onclick=()=>{screen='text';reader(p,q);$('#text-mode').focus();};
 $('#scan-mode').onclick=()=>{screen='scan';reader(p,q);$('#scan-mode').focus();};
 $('#bookmark').onclick=()=>{
  const existing=notes.find(n=>n.page===p);
  if(existing&&!existing.text){notes=notes.filter(n=>n.page!==p);}else if(existing){location.hash='notebook';return;}else {notes.push({page:p,text:''});}
  const ok=saveNotes();reader(p,q);$('#reader-status').textContent=ok?'Notebook updated.':'Storage is unavailable. Export the notebook before closing.';$('#bookmark').focus();
 };
 const file=$<HTMLInputElement>('#pdf-file');
 $('#choose-pdf').onclick=()=>file.click();
 file.onchange=async()=>{
  const f=file.files?.[0];if(!f)return;const signature=await f.slice(0,5).text();
  if(signature!=='%PDF-'){$('#reader-status').textContent='Choose a PDF file.';return;}
  if(fullPdf.startsWith('blob:'))URL.revokeObjectURL(fullPdf);
  fullPdf=URL.createObjectURL(f);screen='scan';reader(p,q);
 };
 if(screen==='scan'){scanControl(p);$('#scan-larger').onclick=()=>{scale=Math.min(2.5,scale+.25);if(fullPdf)scanControl(p);else {const i=document.querySelector<HTMLImageElement>('#scan-area img'); if(i){i.style.maxWidth='none';i.style.width=Math.round(100*scale)+'%';$('#scan-area').style.overflow='auto';}}};$('#scan-smaller').onclick=()=>{scale=Math.max(.65,scale-.25);if(fullPdf)scanControl(p);else {const i=document.querySelector<HTMLImageElement>('#scan-area img');if(i)i.style.width=Math.round(100*scale)+'%';}};}
}
function notebook(){
 show('Research Notebook','Bookmarks and notes stay in this browser. Export a copy to keep them.',`<div class="tools"><button id="export-notes">Export notes</button><button id="import-notes">Import notes</button><input hidden id="note-file" type="file" accept=".json,application/json"></div><p id="note-status" role="status"></p>${notes.length?notes.sort((a,b)=>a.page-b.page).map(n=>`<section class="result"><h2><a href="#read/${n.page}">King (1858) · Scan ${n.page}</a></h2><label>Notes<textarea data-note="${n.page}">${esc(n.text)}</textarea></label><div class="tools"><button data-remove="${n.page}">Remove bookmark</button></div></section>`).join(''):'<p>No bookmarks yet. Bookmark a page in the reader to start.</p>'}`);
 document.querySelectorAll<HTMLTextAreaElement>('[data-note]').forEach(a=>a.oninput=()=>{const n=notes.find(n=>n.page===Number(a.dataset.note));if(n)n.text=a.value;$('#note-status').textContent=saveNotes()?'Saved on this device.':'Storage unavailable; export a backup.';});
 document.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(a=>a.onclick=()=>{notes=notes.filter(n=>n.page!==Number(a.dataset.remove));saveNotes();notebook();});
 $('#export-notes').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,notes},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='physicians-archive-notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const f=$<HTMLInputElement>('#note-file');$('#import-notes').onclick=()=>f.click();
 f.onchange=async()=>{try{const x=JSON.parse(await f.files![0].text());if(x.version!==1||!Array.isArray(x.notes)||x.notes.some((n:any)=>!Number.isInteger(n.page)||n.page<1||n.page>data.pages.length||typeof n.text!=='string'))throw Error();for(const item of x.notes as Note[]){const n=notes.find(a=>a.page===item.page);if(!n)notes.push(item);else if(item.text&&!n.text.includes(item.text))n.text=[n.text,item.text].filter(Boolean).join('\n\n');}saveNotes();notebook();$('#note-status').textContent='Notes imported.';}catch{$('#note-status').textContent='Could not read that notebook backup.';}};
}
function route(){
 const [section,arg,arg2]=location.hash.slice(1).split('/');
 const decode=(value:string)=>{try{return decodeURIComponent(value||'')}catch{return ''}};
 if(!section||section==='home'){ $('#landing').hidden=false;$('#view').hidden=true;window.scrollTo(0,0);return; }
 if(section==='search')search(decode(arg),arg2);
 else if(section==='catalog'||section==='timeline'||section==='az')catalog(section);
 else if(section==='category')category(arg);
 else if(section==='read')reader(Number(arg),decode(arg2));
 else if(section==='notebook')notebook();
 else {location.hash='home';return;}
 window.scrollTo(0,0);$('#view').focus({preventScroll:true});
}
(async()=>{
 try{
 if(embedded){data=JSON.parse(embedded.textContent||'');}else{
  const read=async (name:string)=>{const r=await fetch(asset('data/'+name));if(!r.ok)throw Error('Catalog unavailable');return r.json();};
  const core=await read('catalog.json');
  const pages=(await Promise.all(core.ocrParts.map((name:string)=>read(name)))).flat();
  if(pages.length!==core.stats.pages)throw Error('Incomplete OCR pack');
  data={...core,pages};
 }
 corpus=data.pages.map(normalize);window.addEventListener('hashchange',route);route();
 }catch{show('Could not open the catalog','Open the self-contained preview or serve this build with the supplied launcher.','');}
})();
