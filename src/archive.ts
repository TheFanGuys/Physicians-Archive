type Row={id:string;requested_title:string;requested_author:string;requested_year:string;status:string;verified_edition:string;discovery_url:string}
type Edition={id:string;row:string;title:string;author:string;year:number;publisher:string;contributor:string;notes:string;source:string;sha256:string;titlePage:number;pages:number;pdfOffset?:number;contents?:{page:number;label:string}[];ocrParts?:string[];scans:Record<string,string>}
type Data={rows:Row[];pages:string[];stats:{intake:number;acquired:number;pages:number;scansTotal?:number};pilot:Edition}
type Note={book?:string;page:number;text:string}
type Citation={book:string;page:number;label:string}
type Topic={id:string;category:string;title:string;summary:string;refs:Citation[];plate?:Citation;botanical?:{name:string;latin:string;art:string;identification:string;related:string[];alt:string}}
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
const pdfs=new Map<string,string>();
let pdfDoc:any,pdfKey='',scale=1, paint=0;
let screen='text';
const getNotes=()=>notes;
function saveNotes(){try{localStorage.setItem('phys-archive-notes-v1',JSON.stringify(notes));return true}catch{return false}}
const normalize=(v:string)=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const pilotID='king-1858';
let editions:Edition[]=[];
let topics:Topic[]=[];
const loaded=new Map<string,Promise<string[]>>();
const bookOf=(id:string)=>editions.find(b=>b.id===id);
const readLink=(id:string,p:number,q='',mode?:'scan')=>id===pilotID?'#read/'+p+(q?'/'+encodeURIComponent(q):''):'#book/'+id+'/'+p+(q||mode?'/'+encodeURIComponent(q):'')+(mode?'/'+mode:'');
const noteBook=(n:Note)=>n.book||pilotID;
const noteKey=(n:Note)=>noteBook(n)+':'+n.page;
async function readJSON(name:string){
 const r=await fetch(asset('data/'+name));if(!r.ok)throw Error('Archive file unavailable');
 if(!name.endsWith('.gz'))return r.json();
 const bytes=await r.arrayBuffer();const magic=new Uint8Array(bytes,0,2);
 if(magic[0]!==31||magic[1]!==139)return JSON.parse(new TextDecoder().decode(bytes));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 return new Response(stream).json();
}
function getPages(b:Edition){
 if(!loaded.has(b.id))loaded.set(b.id,Promise.all((b.ocrParts||[]).map(readJSON)).then(parts=>{
  const pages=parts.flat() as string[];if(pages.length!==b.pages)throw Error('Incomplete OCR pack');return pages;
 }).catch(e=>{loaded.delete(b.id);throw e}));
 return loaded.get(b.id)!;
}
const show=(title:string,description:string,inner:string)=>{
 $('#landing').hidden=true;$('#view').hidden=false;
 $('#view').innerHTML=`<article class="paper"><header><a class="crumb" href="#home">← Archive home</a><h1>${esc(title)}</h1>${description?'<p>'+esc(description)+'</p>':''}</header>${inner}</article>`;
};
const editionLink='<a href="#read/5">Read John King’s 1858 edition ↗</a>';
function row(r:Row){
 const matches=editions.filter(b=>b.row===r.id), ready=matches.length>0;
 return `<section class="result"><span class="badge ${ready?'':'pending'}">${ready?'READ IN THE ARCHIVE':'AWAITING SOURCE'}</span><h2>${ready&&matches.length===1?'<a href="'+readLink(matches[0].id,matches[0].titlePage)+'">'+esc(matches[0].title)+'</a>':esc(r.requested_title)}</h2><p>${esc(ready?matches[0].author:r.requested_author)} · ${esc(r.requested_year||'Date to verify')}</p>${ready?'<div class="tools">'+matches.map((m,i)=>`<a href="${readLink(m.id,m.titlePage)}">${matches.length>1?'Read Volume '+(i+1):'Open book'} · ${m.pages} scans</a>`).join('')+'</div>': '<p class="muted">A verified edition hasn’t been added yet.</p>'}${matches[0]?.notes?'<p class="muted">'+esc(matches[0].notes)+'</p>':''}</section>`;
}
async function search(q:string,scope='all'){
 const needle=normalize(q);if(!needle){location.hash='catalog';return;}
 const current=location.hash;
 const books=scope!=='text'?data.rows.filter(r=>normalize([r.requested_author,r.requested_title,r.requested_year,...editions.filter(b=>b.row===r.id).map(b=>b.title)].join(' ')).includes(needle)):[];
 const articles=scope!=='books'?topics.filter(t=>normalize(t.title+' '+t.summary).includes(needle)):[];
 show('Search the archive','Searching the books in the archive…','');
 const scans=scope==='books'?[]:await Promise.allSettled(editions.map(async b=>({b,pages:await getPages(b)})));
 if(location.hash!==current)return;
 const hits=scans.flatMap(s=>s.status==='fulfilled'?s.value.pages.flatMap((page,i)=>{const t=normalize(page),pos=t.indexOf(needle);return pos<0?[]:[{b:s.value.b,p:i+1,t,pos}];}):[]);
 show('Search the archive',`${articles.length} reading notes · ${books.length} book matches · ${hits.length} matching scan pages`,`
 <form class="tools" id="results-search" role="search"><input type="search" aria-label="Search terms" value="${esc(q)}"><select aria-label="Search in"><option value="all">Everything</option><option value="books">Catalog</option><option value="text">Book text</option></select><button>Search</button></form>
 ${articles.map(topicSummary).join('')}${books.map(row).join('')}${hits.slice(0,80).map(({b,p,pos,t})=>`<section class="result"><span class="badge">SOURCE OCR</span><h2><a href="${readLink(b.id,p,q)}">${esc(b.title)} · Scan ${p}</a></h2><p>…${esc(t.slice(Math.max(pos-68,0),pos))}<mark>${esc(t.slice(pos,pos+needle.length))}</mark>${esc(t.slice(pos+needle.length,pos+needle.length+112))}…</p></section>`).join('')}
 ${!articles.length&&!books.length&&!hits.length?'<p>No match. Try fewer words or a historical spelling.</p>':''}
 ${hits.length>80?'<p>Showing the first 80 matching scan pages. Narrow your search to see different pages.</p>':''}
 ${scans.some(x=>x.status==='rejected')?'<p>Some books could not load. Results cover only the books that loaded.</p>':''}`);
 const form=$<HTMLFormElement>('#results-search');form.querySelector('select')!.value=scope;
 form.addEventListener('submit',e=>{e.preventDefault();const v=form.querySelector('input')!.value.trim();location.hash='search/'+encodeURIComponent(v)+'/'+form.querySelector('select')!.value;});
 $('#view').focus({preventScroll:true});
}
function catalog(mode='catalog'){
 const rows=[...data.rows].sort((a,b)=>mode==='timeline'?(Number(a.requested_year)||9999)-(Number(b.requested_year)||9999):a.requested_title.localeCompare(b.requested_title));
 if(mode==='az'){
   const groups:Record<string,Row[]>={}; for(const r of rows)(groups[r.requested_title.trim()[0]?.toUpperCase()||'#']??=[]).push(r);
   show('A–Z Index','Browse the requested works by title. Titles not yet available to read are marked in the catalog.',Object.entries(groups).map(([l,t])=>`<h2>${esc(l)}</h2>${t!.map(row).join('')}`).join(''));return;
 }
 show(mode==='timeline'?'The publication timeline':'The Original Library: All '+data.stats.intake+' Titles',mode==='timeline'?'Requested publication dates. Only verified editions are presented as confirmed.':`${data.stats.intake} titles from the project list · ${data.stats.acquired} ready to read · ${data.stats.intake-data.stats.acquired} awaiting source verification`,editionLink+rows.map(row).join(''));
}
function topicSummary(t:Topic){return `<section class="result"><span class="badge">${t.botanical?'ILLUSTRATED PLANT':'READING NOTE'}</span><h2><a href="#entry/${esc(t.id)}">${esc(t.title)}</a></h2><p>${esc(t.summary)}</p></section>`;}
function category(key:string){
 const articles=key==='all'?topics:topics.filter(t=>t.category===key);
 show(key==='all'?'Encyclopedia':(catName[key]||'Collections'),'Reading notes with citations that open directly to the source pages.',`${articles.map(topicSummary).join('')}${articles.length?'':'<p>This shelf has no reviewed reading notes yet.</p>'}<div class="tools"><a href="#catalog">Browse all books</a></div>`);
}
function botanicalEntry(t:Topic){
 const b=t.botanical!;
 const accounts=t.refs.map(r=>{
  const book=bookOf(r.book);
  return `<li><div><strong>${esc(r.label)}</strong><small>${esc(book?.title)} · ${esc(book?.year)} · Scan ${r.page}</small></div><a href="${readLink(r.book,r.page)}" aria-label="Read ${esc(r.label)}">Open page</a></li>`;
 }).join('');
 const related=b.related.map(id=>topics.find(x=>x.id===id)).filter((x):x is Topic=>!!x);
 show(b.name,'',`<div class="botanical">
   <div class="botanical-name"><em>${esc(b.latin)}</em><a href="#category/botanicals">Botanical Library</a></div>
   <div class="botanical-spread">
     <figure class="botanical-plate"><img src="${esc(asset(b.art))}" width="1024" height="1536" alt="${esc(b.alt)}"><figcaption>Original Archive illustration</figcaption></figure>
     <div class="botanical-matter"><section><h2>Identification</h2><p>${esc(b.identification)}</p></section><section><h2>In the historical record</h2><p>${esc(t.summary)}</p></section>
     ${t.plate?`<section><h2>Historical illustration</h2><a href="${readLink(t.plate.book,t.plate.page,'','scan')}">View Bigelow’s original plate</a></section>`:''}</div>
   </div>
   <section class="botanical-accounts"><h2>Source accounts</h2><ul>${accounts}</ul></section>
   <section class="botanical-related"><h2>Related entries</h2><div class="tools">${related.map(x=>`<a href="#entry/${esc(x.id)}">${esc(x.botanical?.name||x.title)}</a>`).join('')}</div></section>
 </div>`);
 $('#view').querySelector('article')?.classList.add('paper-botanical');
}
function entry(id:string){
 const t=topics.find(t=>t.id===id);if(!t){category('all');return;}
 if(t.botanical){botanicalEntry(t);return;}
 const plate=t.plate, picture=plate&&bookOf(plate.book)?.scans[plate.page];
 show(t.title,t.summary,`${picture&&plate?`<figure class="source-plate"><a href="${readLink(plate.book,plate.page,'','scan')}"><img width="600" src="${esc(asset(picture))}" alt="${esc(plate.label)}"></a><figcaption>${esc(plate.label)} · <a href="${readLink(plate.book,plate.page,'','scan')}">Open the original plate</a></figcaption></figure>`:''}<h2>Read the sources</h2><div class="tools">${t.refs.map(ref=>`<a href="${readLink(ref.book,ref.page)}">${esc(ref.label)} · Scan ${ref.page}</a>`).join('')}</div><a href="#category/${esc(t.category)}">Back to ${esc(catName[t.category]||'the encyclopedia')}</a>`);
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
function scanControl(page:number,book:Edition){
 const area=$('#scan-area'), packaged=book.scans[String(page)];
 const fullPdf=pdfs.get(book.id);
 if(fullPdf){area.textContent='Loading original scan…';renderPDF(fullPdf,page+(book.pdfOffset||0));return;}
 if(!embedded&&book.id===pilotID){const url=asset('collection/king-1858/original.pdf');fetch(url,{method:'HEAD'}).then(r=>{if(r.ok&&r.headers.get('content-type')?.includes('pdf')&&area.isConnected){pdfs.set(book.id,url);renderPDF(url,page);}}).catch(()=>{});}
 if(packaged){area.innerHTML=`<img class="scan" src="${esc(packaged)}" alt="Original page image, scan ${page}">`;return;}
 area.innerHTML='<p>This scan image is in the full source PDF. Use “Load original PDF” to view it here, or switch to text.</p>';
}
async function reader(n:number,q='',id=pilotID){
 const current=location.hash,book=bookOf(id);if(!book){catalog();return;}
 let pages:string[];try{pages=await getPages(book);}catch{if(location.hash===current)show(book.title,'The text could not load. Return to the Library and try again.','');return;}if(location.hash!==current)return;
 const p=Math.max(1,Math.min(pages.length,Math.floor(n)||book.titlePage));
 const go=(v:number)=>readLink(id,v,q,(screen==='scan'?'scan':undefined));
 const bookmarked=getNotes().some(n=>noteBook(n)===id&&n.page===p);
 show(book.title,`${book.author} · ${book.publisher}, ${book.year} · Scan ${p} of ${pages.length}`,`
 <div class="tools"><label>Scan <input id="page-number" type="number" min="1" max="${pages.length}" aria-label="Scan page number" value="${p}"></label><button id="go-page">Go</button>
 ${p>1?`<a href="${go(p-1)}">‹ Previous</a>`:''}${p<pages.length?`<a href="${go(p+1)}">Next ›</a>`:''}
 <button id="text-mode" aria-pressed="${screen==='text'}">OCR text</button><button id="scan-mode" aria-pressed="${screen==='scan'}">Original scan</button>
 <button id="bookmark" aria-pressed="${bookmarked}">${bookmarked?'Bookmarked':'Bookmark page'}</button></div>
 <div class="tools"><a href="${readLink(id,book.titlePage)}">Title page</a><button id="choose-pdf">Load original PDF</button><input id="pdf-file" type="file" accept="application/pdf,.pdf" hidden></div>
 ${book.contents?.length?`<details class="chapter-jump"><summary>Jump to a section</summary><div class="tools">${book.contents.map(c=>`<a href="${readLink(id,c.page)}">${esc(c.label)}</a>`).join('')}</div></details>`: ''}
 <details><summary>Edition and provenance</summary><p>${esc(book.contributor)}. ${esc(book.notes||"")}</p><a href="${esc(book.source)}" target="_blank" rel="noopener noreferrer">Digitization record</a></details><p class="muted" id="reader-status" role="status"></p>
 <div id="reading">${screen==='text'?'<p class="muted">Raw OCR from the source scan. Page numbers here refer to scan order.</p><div class="ocr">'+(textMarkup(pages[p-1],q)||'[No OCR text on this scan page.]')+'</div>':'<div class="tools"><button id="scan-smaller">Zoom out</button><button id="scan-larger">Zoom in</button></div><div id="scan-area"></div>'}</div>`);
 $('#view').focus({preventScroll:true});
 const input=$<HTMLInputElement>('#page-number');
 const navigate=()=>location.hash=go(Math.max(1,Math.min(pages.length,Number(input.value)||p)));
 $('#go-page').onclick=navigate;input.onkeydown=e=>{if(e.key==='Enter')navigate();};
 $('#text-mode').onclick=async()=>{screen='text';await reader(p,q,id);$('#text-mode')?.focus();};
 $('#scan-mode').onclick=async()=>{screen='scan';await reader(p,q,id);$('#scan-mode')?.focus();};
 $('#bookmark').onclick=async()=>{
  const existing=notes.find(n=>noteBook(n)===id&&n.page===p);
  if(existing&&!existing.text){notes=notes.filter(n=>noteBook(n)!==id||n.page!==p);}else if(existing){location.hash='notebook';return;}else {notes.push({book:id,page:p,text:''});}
  const ok=saveNotes();await reader(p,q,id);$('#reader-status').textContent=ok?'Notebook updated.':'Storage is unavailable. Export the notebook before closing.';$('#bookmark').focus();
 };
 const file=$<HTMLInputElement>('#pdf-file');
 $('#choose-pdf').onclick=()=>file.click();
 file.onchange=async()=>{
  const f=file.files?.[0];if(!f)return;const signature=await f.slice(0,5).text();
  if(signature!=='%PDF-'){$('#reader-status').textContent='Choose a PDF file.';return;}
  if(f.size>250_000_000){$('#reader-status').textContent='This file is larger than the supported scan.';return;}
  if(book.sha256){const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');if(hash!==book.sha256){$('#reader-status').textContent='This PDF does not match the verified copy for this edition.';return;}}
  const old=pdfs.get(id);if(old?.startsWith('blob:'))URL.revokeObjectURL(old);
  pdfs.set(id,URL.createObjectURL(f));screen='scan';reader(p,q,id);
 };
 if(screen==='scan'){scanControl(p,book);$('#scan-larger').onclick=()=>{scale=Math.min(2.5,scale+.25);if(pdfs.has(id))scanControl(p,book);else {const i=document.querySelector<HTMLImageElement>('#scan-area img'); if(i){i.style.maxWidth='none';i.style.width=Math.round(100*scale)+'%';$('#scan-area').style.overflow='auto';}}};$('#scan-smaller').onclick=()=>{scale=Math.max(.65,scale-.25);if(pdfs.has(id))scanControl(p,book);else {const i=document.querySelector<HTMLImageElement>('#scan-area img');if(i)i.style.width=Math.round(100*scale)+'%';}};}
}
function notebook(){
 show('Research Notebook','Bookmarks and notes stay in this browser. Export a copy to keep them.',`<div class="tools"><button id="export-notes">Export notes</button><button id="import-notes">Import notes</button><input hidden id="note-file" type="file" accept=".json,application/json"></div><p id="note-status" role="status"></p>${notes.length?notes.sort((a,b)=>a.page-b.page).map(n=>`<section class="result"><h2><a href="${readLink(noteBook(n),n.page)}">${esc(bookOf(noteBook(n))?.title||"Historical book")} · Scan ${n.page}</a></h2><label>Notes<textarea data-note="${noteKey(n)}">${esc(n.text)}</textarea></label><div class="tools"><button data-remove="${noteKey(n)}">Remove bookmark</button></div></section>`).join(''):'<p>No bookmarks yet. Bookmark a page in the reader to start.</p>'}`);
 document.querySelectorAll<HTMLTextAreaElement>('[data-note]').forEach(a=>a.oninput=()=>{const n=notes.find(n=>noteKey(n)===a.dataset.note);if(n)n.text=a.value;$('#note-status').textContent=saveNotes()?'Saved on this device.':'Storage unavailable; export a backup.';});
 document.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(a=>a.onclick=()=>{notes=notes.filter(n=>noteKey(n)!==a.dataset.remove);saveNotes();notebook();});
 $('#export-notes').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,notes},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='physicians-archive-notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const f=$<HTMLInputElement>('#note-file');$('#import-notes').onclick=()=>f.click();
 f.onchange=async()=>{try{const x=JSON.parse(await f.files![0].text());if(x.version!==1||!Array.isArray(x.notes)||x.notes.some((n:any)=>!Number.isInteger(n.page)||n.page<1||n.page>(bookOf(noteBook(n))?.pages||0)||typeof n.text!=='string'))throw Error();for(const item of x.notes as Note[]){const n=notes.find(a=>noteKey(a)===noteKey(item));if(!n)notes.push(item);else if(item.text&&!n.text.includes(item.text))n.text=[n.text,item.text].filter(Boolean).join('\n\n');}saveNotes();notebook();$('#note-status').textContent='Notes imported.';}catch{$('#note-status').textContent='Could not read that notebook backup.';}};
}
function route(){
 const [section,arg,arg2,arg3,mode]=location.hash.slice(1).split('/');
 const decode=(value:string)=>{try{return decodeURIComponent(value||'')}catch{return ''}};
 if(!section||section==='home'){ $('#landing').hidden=false;$('#view').hidden=true;window.scrollTo(0,0);return; }
 if(section==='search')search(decode(arg),arg2);
 else if(section==='catalog'||section==='timeline'||section==='az')catalog(section);
 else if(section==='category')category(arg);
 else if(section==='read')reader(Number(arg),decode(arg2));
 else if(section==='book'){screen=mode==='scan'?'scan':'text';reader(Number(arg2),decode(arg3),arg);}
 else if(section==='entry')entry(arg);
 else if(section==='notebook')notebook();
 else {location.hash='home';return;}
 window.scrollTo(0,0);$('#view').focus({preventScroll:true});
}
(async()=>{
 try{
 let starter:Edition[]=[];
 if(embedded){data=JSON.parse(embedded.textContent||'');}else{
  const core=await readJSON('catalog.json');
  if(core.editionIndex)starter=await readJSON(core.editionIndex);
  if(core.topicIndex)topics=await readJSON(core.topicIndex);
  data={...core,pages:[]};
  data.pilot.ocrParts=core.ocrParts;
 }
 const pilot={...data.pilot,id:pilotID,row:'B009',publisher:'Longley Brothers',pages:data.stats.pages,notes:'',sha256:'783167ba03ed3acf92bb1765ea53c5adb07b2938150b33e52723309bd21a95a4'};
 editions=[pilot,...starter];
 if(embedded)loaded.set(pilotID,Promise.resolve(data.pages));
 window.addEventListener('hashchange',route);route();
 }catch{show('Could not open the catalog','Open the self-contained preview or serve this build with the supplied launcher.','');}
})();
