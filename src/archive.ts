import { anatomyAtlas } from './anatomy-atlas';
import {readingBlocks} from './reading-text';
type Row={id:string;requested_title:string;requested_author:string;requested_year:string;status:string;verified_edition:string;discovery_url:string;notes?:string}
type Edition={id:string;row:string;title:string;author:string;year:number;publisher:string;contributor:string;notes:string;source:string;titleLabel?:string;catalogRecord?:string;transcriptionSource?:string;partialReason?:string;yearLabel?:string;renditionLabel?:string;pageBasis?:string;sha256:string;titlePage:number;pages:number;pdfOffset?:number;contents?:{page:number;label:string}[];ocrParts?:string[];scans:Record<string,string>}
type Data={rows:Row[];pages:string[];stats:{intake:number;acquired:number;pages:number;scansTotal?:number};pilot:Edition}
type Note={book?:string;page:number;text:string}
type Citation={book:string;page:number;label:string;view?:'plate'}
type Topic={id:string;category:string;title:string;summary:string;refs:Citation[];plate?:Citation;reference?:{kind:string;meaning:string;aliases?:string[];related?:string[]};botanical?:{name:string;latin:string;art:string;identification:string;related:string[];alt:string}}
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]||m));
const root=new URL('.',location.href), asset=(s:string)=>new URL(s,root).href;
const categories=[
 ['conditions','Symptoms & Conditions','Look up a symptom or an old medical term.',41,484,169,146],
 ['botanicals','Medicinal Plants','Names, botanical illustrations, and historical uses.',463,483,167,145],
 ['preparations','Preparations','Tinctures, extracts, and dispensatory references.',880,484,175,146],
 ['physicians','Physicians','The people behind the books, in their own words.',42,650,172,163],
 ['nutrition','Food & Nutrition','Historic diets, domestic cookery, and nourishment.',464,651,167,160],
 ['catalog','The Original Library','Search and read the books in one place.',879,653,175,157]
] as const;
const catName:Record<string,string>=Object.fromEntries(categories.map(c=>[c[0],c[1]]));
catName.anatomy='Human Anatomy';
const catTerms:Record<string,string[]>={conditions:['disease','symptom','pathology'],botanicals:['herbal','botanic','plant','materia medica'],preparations:['dispensatory','pharmac','preparation','formul'],physicians:[],nutrition:['food','diet','nutrition','cook','hygiene'],anatomy:['anatom','physiology','surgery']};
const pills=[['Books','catalog'],['Symptoms','category/conditions'],['Botanicals','category/botanicals'],['Anatomy','category/anatomy'],['Preparations','category/preparations']];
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
let readingIndex:Record<string,{start:number;contents:{label:string;page:number}[]}>={};
let corrections:Record<string,Record<number,string>>={};
const loaded=new Map<string,Promise<string[]>>();
const bookOf=(id:string)=>editions.find(b=>b.id===id);
const readLink=(id:string,p:number,q='',mode?:'scan')=>id===pilotID?'#read/'+p+(q||mode?'/'+encodeURIComponent(q):'')+(mode?'/'+mode:''):'#book/'+id+'/'+p+(q||mode?'/'+encodeURIComponent(q):'')+(mode?'/'+mode:'');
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
const primaryBook=(b:Edition)=>readLink(b.id,readingIndex[b.id]?.start??b.contents?.[0]?.page??b.titlePage);
function row(r:Row){
 const matches=editions.filter(b=>b.row===r.id),ready=matches.length>0;
 const title=ready&&matches.length===1?matches[0].title:r.requested_title;
 const author=ready?matches[0].author:r.requested_author;
 const years=ready?[...new Set(matches.map(b=>b.yearLabel||String(b.year)))].join('–'):r.requested_year;
 return `<section class="book-shelf-row"><div class="book-spine" aria-hidden="true"></div><div><h2>${ready&&matches.length===1?`<a href="${primaryBook(matches[0])}">${esc(title)}</a>`:esc(title)}</h2><p>${esc([author,years].filter(Boolean).join(' · '))}</p>
 ${ready?`${matches.every(b=>b.partialReason)?`<small>${esc(r.notes)}</small>`:""}<nav class="edition-actions" aria-label="Available editions">${matches.map((b,i)=>`<a href="${primaryBook(b)}">${b.renditionLabel?esc(b.renditionLabel):matches.length>1?'Volume '+(i+1):b.partialReason?'Read available text':'Read book'} <span aria-hidden="true">→</span></a>`).join('')}</nav>`:`<small>${esc(r.notes||'Edition not yet available')}</small>`}</div></section>`;
}
const seek=(q:string,scope='all')=>'#search/'+encodeURIComponent(q)+(scope==='all'?'':'/'+scope);
const comparable=(v:string)=>normalize(v.replace(/[’‘]/g,"'").replace(/[–—]/g,'-'));
const readable=(b:Edition,p:number,raw:string)=>corrections[b.id]?.[p]||raw;
const searchText=(raw:string)=>raw.replace(/([a-z]{2})-\s*\n\s*([a-z])/g,'$1$2').replace(/\s+/g,' ').trim();
const searchCache=new Map<string,{text:string;flat:string}[]>();
function bookSearchPages(b:Edition,pages:string[]){
 if(!searchCache.has(b.id))searchCache.set(b.id,pages.map((raw,i)=>{
  const flat=searchText(readable(b,i+1,raw));return {text:comparable(flat),flat};
 }));
 return searchCache.get(b.id)!;
}
const scoped=[['all','Everything'],['reference','Reference cards'],['books','Book titles'],['text','In the books']];
async function search(q:string,requestedScope='all'){
 const needle=comparable(q);if(!needle){location.hash='catalog';return;}
 const scope=scoped.some(c=>c[0]===requestedScope)?requestedScope:'all';
 const current=location.hash;
 const books=scope==='all'||scope==='books'?data.rows.filter(r=>comparable([r.requested_author,r.requested_title,r.requested_year,...editions.filter(b=>b.row===r.id).map(b=>b.title)].join(' ')).includes(needle)):[];
 const articles=scope==='all'||scope==='reference'?topics.filter(t=>comparable([t.title,t.summary,t.reference?.aliases?.join(' '),t.reference?.meaning,t.botanical?.name,t.botanical?.latin].filter(Boolean).join(' ')).includes(needle)):[];
 show('Search the Archive','',`<p role="status">Looking up ${esc(q)}…</p>`);
 const results=scope==='all'||scope==='text'?await Promise.allSettled(editions.map(async b=>({b,pages:await getPages(b)}))):[];
 if(location.hash!==current)return;
 const groups=results.flatMap(s=>{
  if(s.status!=='fulfilled')return [];
  const {b,pages}=s.value;
  const hits=bookSearchPages(b,pages).flatMap(({text,flat},i)=>{
   const pos=text.indexOf(needle);
   if(pos<0)return [];
   let line=flat; if(text.length!==flat.length) line=text;
   return [{page:i+1,snippet:(pos>68?'…':'')+line.slice(Math.max(pos-68,0),pos+needle.length+112)+(line.length>pos+needle.length+112?'…':'')}];
  });
  return hits.length?[{b,hits}]:[];
 });
 const total=groups.reduce((sum,g)=>sum+g.hits.length,0);
 const listHTML=(g:typeof groups[number],from:number,to:number)=>g.hits.slice(from,to).map(h=>`<li><a href="${readLink(g.b.id,h.page,q)}">Page ${h.page}</a><p>${textMarkup(h.snippet,q)}</p></li>`).join('');
 const tabs=`<nav class="reference-tabs" aria-label="Search filters">${scoped.map(([v,label])=>`<a href="${seek(q,v)}"${scope===v?' aria-current="page"':''}>${label}</a>`).join('')}</nav>`;
 show('Search the Archive','',`
 <form class="archive-query" id="results-search" role="search"><input type="search" aria-label="Search terms" value="${esc(q)}"><button>Search</button></form>${tabs}
 ${articles.length?`<section class="search-part"><h2>Reference cards <small>${articles.length}</small></h2><div class="reference-grid">${articles.map(topicSummary).join('')}</div></section>`:''}
 ${books.length?`<section class="search-part"><h2>Books <small>${books.length}</small></h2><div class="book-shelf">${books.map(row).join('')}</div></section>`:''}
 ${total?`<section class="search-part"><h2>In the books <small>${total} matching pages</small></h2>${groups.map(g=>`<section class="passage-group"><h3>${esc(g.b.title)} <small>${g.hits.length}</small></h3><ul class="passage-hits">${listHTML(g,0,scope==='text'?8:3)}</ul>${g.hits.length>(scope==='text'?8:3)?`<details data-more="${esc(g.b.id)}"><summary>More from this book</summary><ul class="passage-hits"></ul><button class="more-matches" type="button">More results</button></details>`:''}</section>`).join('')}</section>`:''}
 ${!articles.length&&!books.length&&!total?'<p class="empty">No matches. Try another spelling or a shorter phrase.</p>':''}
 ${results.some(x=>x.status==='rejected')?'<p>Some books could not load. Only the books that loaded are shown.</p>':''}`);
 const form=$<HTMLFormElement>('#results-search');form.onsubmit=e=>{e.preventDefault();location.hash=seek(form.querySelector('input')!.value.trim(),scope);};
 document.querySelectorAll<HTMLDetailsElement>('[data-more]').forEach(el=>{
  const g=groups.find(x=>x.b.id===el.dataset.more)!;let from=scope==='text'?8:3;const target=el.querySelector('ul')!,more=el.querySelector('button')!;
  const append=()=>{target.insertAdjacentHTML('beforeend',listHTML(g,from,from+16));from+=16;more.hidden=from>=g.hits.length;};
  el.ontoggle=()=>{if(el.open&&!target.children.length)append();};more.onclick=append;
 });
 $('#view').focus({preventScroll:true});
}
function catalog(mode='catalog'){
 if(mode==='az'){category('all',true);return;}
 const sort=(a:Row,b:Row)=>mode==='timeline'?(Number(a.requested_year.slice(0,4))||9999)-(Number(b.requested_year.slice(0,4))||9999)||a.requested_title.localeCompare(b.requested_title):a.requested_title.localeCompare(b.requested_title);
 const rows=[...data.rows].sort(sort);
 const available=rows.filter(r=>editions.some(b=>b.row===r.id&&!b.partialReason));
 const incomplete=rows.filter(r=>editions.some(b=>b.row===r.id)&&!available.includes(r));
 const pending=rows.filter(r=>!editions.some(b=>b.row===r.id));
 show(mode==='timeline'?'Publication timeline':'The Original Library',mode==='timeline'?'The archive organized by publication date.':'Search and read original books here, without leaving the Archive.',`
 <form class="archive-query" id="books-search" role="search"><input type="search" aria-label="Search book titles" placeholder="Find a book or author"><button>Search titles</button></form>
 <h2 class="shelf-heading">Ready to read <small>${available.length} titles</small></h2>
 <div class="book-shelf">${available.map(row).join('')}</div>
 ${incomplete.length?`<h2 class="shelf-heading">Other editions and incomplete copies <small>${incomplete.length} titles</small></h2><div class="book-shelf">${incomplete.map(row).join('')}</div>`:""}
 ${pending.length?`<details class="books-pending"><summary>Full book list · ${pending.length} titles not yet available</summary><div class="book-shelf">${pending.map(row).join('')}</div></details>`:""}`);
 const form=$<HTMLFormElement>('#books-search');form.onsubmit=e=>{e.preventDefault();location.hash=seek(form.querySelector('input')!.value.trim(),'books');};
}
const referenceSections=[['all','All cards'],['conditions','Symptoms & conditions'],['botanicals','Botanical Library'],['anatomy','Human Anatomy'],['preparations','Preparations'],['physicians','Physicians'],['nutrition','Food & nutrition']];
const topicKind=(t:Topic)=>t.reference?.kind||(t.botanical?'Botanical plate':t.category==='botanicals'?'Botanical notes':'Reading notes');
function topicSummary(t:Topic){return `<article class="reference-card"><a href="#entry/${esc(t.id)}">${t.botanical?`<img loading="lazy" src="${esc(asset(t.botanical.art))}" alt="">`:''}<div><small>${esc(topicKind(t))}</small><h2>${esc(t.botanical?.name||t.title)}</h2><p>${esc(t.reference?.meaning||t.summary)}</p></div><span class="card-arrow" aria-hidden="true">→</span></a></article>`;}
function category(key:string,az=false){
 const tag=referenceSections.find(v=>v[0]===key); if(!tag){key='all';}
 const articles=(key==='all'?topics:topics.filter(t=>t.category===key)).slice().sort((a,b)=>az?a.title.localeCompare(b.title):Number(!!(b.reference||b.botanical))-Number(!!(a.reference||a.botanical)));
 const title=az?'A–Z Reference Index':key==='all'?'The Encyclopedia':tag?.[1]||'The Encyclopedia';
 const sectionTabs=`<nav class="reference-tabs" aria-label="Reference sections">${referenceSections.map(([id,label])=>`<a href="#category/${id}"${id===key&&!az?' aria-current="page"':''}>${label}</a>`).join('')}<a href="#az"${az?' aria-current="page"':''}>A–Z</a></nav>`;
 const intro:Record<string,string>={conditions:'Look up the terms used to describe symptoms and illnesses in the original books.',botanicals:'Identify the plants in the old books and follow their entries back to the original pages.',anatomy:'Browse by organ system, with historical illustrations and original descriptions.',preparations:'Learn what the old dispensatories meant by their preparation terms.'};
 const groups=az?Object.entries(articles.reduce<Record<string,Topic[]>>((obj,t)=>{(obj[t.title.charAt(0).toUpperCase()]??=[]).push(t);return obj;},{})).map(([letter,ts])=>`<h2 class="shelf-heading">${esc(letter)}</h2><div class="reference-grid">${ts.map(topicSummary).join('')}</div>`).join(''):`<div class="reference-grid">${articles.map(topicSummary).join('')}</div>`;
 show(title,intro[key]||'Symptoms, plants, anatomy, and preparations, all connected to the books.',`<form id="reference-search" class="archive-query" role="search"><input type="search" aria-label="Search reference cards" placeholder="Search symptoms, plant names, or anatomy"><button>Search cards</button></form>${sectionTabs}${groups}${articles.length?'':'<p class="empty">No entries have been added to this section yet.</p>'}`);
 const form=$<HTMLFormElement>('#reference-search');form.onsubmit=e=>{e.preventDefault();location.hash=seek(form.querySelector('input')!.value.trim(),'reference');};
}
function botanicalEntry(t:Topic){
 const b=t.botanical!;
 const accounts=t.refs.map(r=>{
  const book=bookOf(r.book);
  return `<li><div><strong>${esc(r.label)}</strong><small>${esc(book?.title)} · ${esc(book?.year)} · Page ${r.page}</small></div><a href="${readLink(r.book,r.page,'',r.view==='plate'?'scan':undefined)}" aria-label="Read ${esc(r.label)}">${r.view==='plate'?'View plate':'Open page'}</a></li>`;
 }).join('');
 const related=b.related.map(id=>topics.find(x=>x.id===id)).filter((x):x is Topic=>!!x);
 show(b.name,'',`<div class="botanical">
   <div class="botanical-name"><em>${esc(b.latin)}</em><a href="#category/botanicals">Botanical Library</a></div>
   <div class="botanical-spread">
     <figure class="botanical-plate"><img src="${esc(asset(b.art))}" width="1024" height="1536" alt="${esc(b.alt)}"><figcaption>Original Archive illustration</figcaption></figure>
     <div class="botanical-matter"><section><h2>Identification</h2><p>${esc(b.identification)}</p></section><section><h2>In the historical record</h2><p>${esc(t.summary)}</p></section>
     ${t.plate?`<section><h2>Historical illustration</h2><a href="${readLink(t.plate.book,t.plate.page,'','scan')}">${esc(t.plate.label)}</a></section>`:''}</div>
   </div>
   <section class="botanical-accounts"><h2>Source accounts</h2><ul>${accounts}</ul></section>
   <section class="botanical-related"><h2>Related entries</h2><div class="tools">${related.map(x=>`<a href="#entry/${esc(x.id)}">${esc(x.botanical?.name||x.title)}</a>`).join('')}</div></section>
 </div>`);
 $('#view').querySelector('article')?.classList.add('paper-botanical');
}
function referenceEntry(t:Topic){
 const r=t.reference!;
 const plate=t.plate,picture=plate&&bookOf(plate.book)?.scans[plate.page];
 const accounts=t.refs.map(c=>{const b=bookOf(c.book);return `<li><div><strong>${esc(c.label)}</strong><small>${esc(b?.title)} · ${esc(b?.year)} · Page ${c.page}</small></div><a href="${readLink(c.book,c.page)}">Read page</a></li>`;}).join('');
 const related=(r.related||[]).map(x=>topics.find(k=>k.id===x)).filter((x):x is Topic=>!!x);
 show(t.title,'',`<div class="botanical">
  <div class="botanical-name"><span>${esc(r.kind)}</span><a href="#category/${esc(t.category)}">${esc(referenceSections.find(c=>c[0]===t.category)?.[1]||'Encyclopedia')}</a></div>
  <div class="${picture?'botanical-spread':'reference-spread'}">
  ${picture&&plate?`<figure class="botanical-plate historic"><a href="${readLink(plate.book,plate.page,'','scan')}"><img src="${esc(asset(picture))}" alt="${esc(plate.label)}"></a><figcaption>${esc(plate.label)} · Original book illustration</figcaption></figure>`:''}
  <div class="botanical-matter"><section><h2>What it means</h2><p>${esc(r.meaning)}</p></section><section><h2>In the historical books</h2><p>${esc(t.summary)}</p></section></div>
  </div><section class="botanical-accounts"><h2>From the books</h2><ul>${accounts}</ul></section>
  ${related.length?`<section class="botanical-related"><h2>Read next</h2><div class="tools">${related.map(x=>`<a href="#entry/${esc(x.id)}">${esc(x.title)}</a>`).join('')}</div></section>`:''}
 </div>`);
 $('#view').querySelector('article')?.classList.add('paper-botanical');
}
function entry(id:string){
 const t=topics.find(t=>t.id===id);if(!t){category('all');return;}
 if(t.botanical){botanicalEntry(t);return;}
 if(t.reference){referenceEntry(t);return;}
 const plate=t.plate, picture=plate&&bookOf(plate.book)?.scans[plate.page];
 show(t.title,t.summary,`${picture&&plate?`<figure class="source-plate"><a href="${readLink(plate.book,plate.page,'','scan')}"><img width="600" src="${esc(asset(picture))}" alt="${esc(plate.label)}"></a><figcaption>${esc(plate.label)} · <a href="${readLink(plate.book,plate.page,'','scan')}">Open the original plate</a></figcaption></figure>`:''}<h2>Read the sources</h2><div class="tools">${t.refs.map(ref=>`<a href="${readLink(ref.book,ref.page)}">${esc(ref.label)} · Page ${ref.page}</a>`).join('')}</div><a href="#category/${esc(t.category)}">Back to ${esc(catName[t.category]||'the encyclopedia')}</a>`);
}
function textMarkup(t:string,q:string){
 if(!q)return esc(t);
 const pattern=q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');try{return t.split(new RegExp('('+pattern+')','ig')).map((v,i)=>i%2?'<mark>'+esc(v)+'</mark>':esc(v)).join('')}catch{return esc(t)}
}
async function renderPDF(url:string,page:number){
 const version=++paint;
 const canvas=document.createElement('canvas');canvas.className='scan';canvas.setAttribute('aria-label','Original page '+page);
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
 }catch{if(area.isConnected&&version===paint)area.innerHTML=`<p>Open the original PDF at this page in your PDF viewer.</p><a href="${esc(url)}#page=${page}" target="_blank" rel="noopener">Open page ${page}</a>`;}
}
function scanControl(page:number,book:Edition){
 const area=$('#scan-area'), packaged=book.scans[String(page)];
 const fullPdf=pdfs.get(book.id);
 if(fullPdf){area.textContent='Loading page image…';renderPDF(fullPdf,page+(book.pdfOffset||0));return;}
 if(!embedded&&book.id===pilotID){const url=asset('collection/king-1858/original.pdf');fetch(url,{method:'HEAD'}).then(r=>{if(r.ok&&r.headers.get('content-type')?.includes('pdf')&&area.isConnected){pdfs.set(book.id,url);renderPDF(url,page);}}).catch(()=>{});}
 if(packaged){area.innerHTML=`<img class="scan" src="${esc(packaged)}" alt="Original image for page ${page}">`;return;}
 area.innerHTML='<p>This image isn’t in the online edition. Return to the text, or open a local copy from the reading tools.</p>';
}
async function reader(n:number,q='',id=pilotID){
 const current=location.hash,book=bookOf(id);if(!book){catalog();return;}
 const companionVolumes=editions.filter(other=>other.row===book.row&&other.id!==book.id);
 let pages:string[];try{pages=await getPages(book);}catch{if(location.hash===current)show(book.title,'Could not open this book.','<a href="#catalog">Back to books</a>');return;}if(location.hash!==current)return;
 const p=Math.max(1,Math.min(pages.length,Math.floor(n)||book.titlePage));
 const go=(v:number)=>readLink(id,v,q);
 const bookmark=()=>getNotes().find(n=>noteBook(n)===id&&n.page===p);
 const info=readingIndex[id];
 const contents=info?.contents||book.contents||[];
 const chapter=[...contents].filter(x=>x.page<=p).at(-1)?.label;
 const edited=corrections?.[id]?.[p];const raw=(pages[p-1]||'').trim();const blocks=readingBlocks(edited||raw);
 const pageTitle=`Page ${p} of ${pages.length}`;
 const hasImage=!!book.scans[String(p)]||pdfs.has(id)||screen==='scan';
 function pager(bottom=false){return `<nav class="reader-pager ${bottom?'reader-pager-end':''}" aria-label="${bottom?'Continue reading':'Page navigation'}">
   ${p>1?`<a href="${go(p-1)}" aria-label="Previous page">‹ <span>Previous</span></a>`:'<span></span>'}
   ${bottom?`<span>${p} / ${pages.length}</span>`:`<button id="page-jump" aria-expanded="false" aria-controls="reader-menu" type="button">${pageTitle} <span aria-hidden="true">▾</span></button>`}
   ${p<pages.length?`<a href="${go(p+1)}" aria-label="Next page"><span>Next</span> ›</a>`:'<span></span>'}</nav>`;}
 $('#landing').hidden=true;$('#view').hidden=false;
 $('#view').innerHTML=`<article class="paper book-paper">
 <header class="book-heading"><a class="crumb" href="#catalog">‹ Books</a><h1>${esc(book.title)}</h1><p>${esc(book.author)} · ${esc(book.yearLabel||String(book.year))}</p></header>
 <div class="book-controls">${pager()}<button class="reader-more" id="reader-tools" aria-expanded="false" aria-controls="reader-menu" type="button" aria-label="Reading tools">•••</button></div>
 <div class="reader-menu" id="reader-menu" hidden>
  <div class="reader-menu-row"><form id="jump-form"><label for="page-number">Go to page</label><input id="page-number" type="number" min="1" max="${pages.length}" inputmode="numeric" value="${p}"><button type="submit">Go</button></form>
  <button id="bookmark" aria-pressed="${!!bookmark()}">${bookmark()?'Bookmarked':'Bookmark'}</button></div>
  ${contents.length?`<section><h2>In this book</h2><ul class="book-toc">${contents.map(c=>`<li><a href="${go(c.page)}"${c.label===chapter?' aria-current="location"':''}><span>${esc(c.label)}</span><span>${c.page}</span></a></li>`).join('')}</ul></section>`:''}
  ${companionVolumes.length?`<section><h2>Other volumes</h2><ul class="book-toc">${companionVolumes.map(b=>`<li><a href="${readLink(b.id,readingIndex[b.id]?.start||b.titlePage)}">${esc(b.renditionLabel||b.title)}</a></li>`).join('')}</ul></section>`:''}
  <details class="reader-edition"><summary>Edition & text options</summary><p>${esc(book.publisher)} · ${esc(book.contributor)}. ${esc(book.notes)} ${book.pageBasis?esc(book.pageBasis):'Page numbers here follow the digital edition.'} ${book.transcriptionSource?'Read from the credited transcription.':'Some transcriptions still contain errors.'}</p><div class="reader-menu-row">
   <a href="${go(book.titlePage)}">${esc(book.titleLabel||"Title page")}</a><button id="raw-mode" aria-pressed="false">Original transcription</button>
   ${hasImage?`<a href="${screen==='scan'?go(p):readLink(id,p,q,'scan')}">${screen==='scan'?'Read text':'Page image'}</a>`:''}
   <button id="choose-pdf">Load a local copy</button><input id="pdf-file" type="file" accept="application/pdf,.pdf" hidden>
  </div><a href="${esc(book.source)}" target="_blank" rel="noopener noreferrer">Digitization record</a>${book.catalogRecord?` · <a href="${esc(book.catalogRecord)}" target="_blank" rel="noopener noreferrer">Catalog record</a>`:""}${book.transcriptionSource?` · <a href="${esc(book.transcriptionSource)}" target="_blank" rel="noopener noreferrer">Transcription source</a>`:""}</details>
 </div>
 <p class="sr" id="reader-status" role="status"></p>
 <section class="book-page" id="reading" aria-label="Book page">
  ${screen==='scan'?`<div class="page-image-tools"><a href="${go(p)}">‹ Read text</a><button aria-label="Zoom out" id="scan-smaller">−</button><button aria-label="Zoom in" id="scan-larger">+</button></div><div id="scan-area"></div>`:`
   ${chapter?`<p class="book-section-name">${esc(chapter)}</p>`:''}
   ${blocks.length?blocks.map(x=>x.type==='heading'?'<h2>'+textMarkup(x.text,q)+'</h2>':'<p>'+textMarkup(x.text,q)+'</p>').join(''):`<p class="reader-empty">${hasImage?'This page has no transcribed text. <a href="'+readLink(id,p,q,'scan')+'">View page image</a>.':'There is no transcribed text on this page.'}</p>`}
  `}
 </section>${pager(true)}
 </article>`;
 const menu=$('#reader-menu'), triggers=[$('#reader-tools'),$('#page-jump')], status=$('#reader-status');
 const setMenu=(open:boolean)=>{menu.hidden=!open;triggers.forEach(b=>b.setAttribute('aria-expanded',String(open)));};
 triggers.forEach((b,i)=>b.onclick=()=>{setMenu(menu.hidden);if(!menu.hidden&&i===1)$<HTMLInputElement>('#page-number').focus();});
 menu.onkeydown=e=>{if(e.key==='Escape'){setMenu(false);triggers[0].focus();}};
 $<HTMLFormElement>('#jump-form').onsubmit=e=>{e.preventDefault();const v=Math.max(1,Math.min(pages.length,Number($<HTMLInputElement>('#page-number').value)||p));if(v===p){setMenu(false);triggers[1].focus();}else location.hash=go(v);};
 $('#bookmark').onclick=()=>{
  const saved=bookmark();if(saved&&saved.text){location.hash='notebook';return;}
  if(saved)notes=notes.filter(n=>noteKey(n)!==noteKey(saved));else notes.push({book:id,page:p,text:''});
  const ok=saveNotes();$('#bookmark').textContent=bookmark()?'Bookmarked':'Bookmark';$('#bookmark').setAttribute('aria-pressed',String(!!bookmark()));
  status.textContent=ok?(bookmark()?'Page bookmarked.':'Bookmark removed.'):'Storage is unavailable.';
 };
 $('#raw-mode').onclick=()=>{
   const a=$('#raw-mode');const existing=$<HTMLDetailsElement>('#raw-transcript');
   if(existing){existing.remove();a.setAttribute('aria-pressed','false');return;}
   const details=document.createElement('details');details.id='raw-transcript';details.open=true;details.className='raw-transcript';
   details.innerHTML='<summary>Original transcription</summary><pre>'+esc(raw||'No transcription')+'</pre>';
   $('#reading').append(details);a.setAttribute('aria-pressed','true');details.querySelector('summary')?.focus();details.scrollIntoView({block:'nearest'});
 };
 const file=$<HTMLInputElement>('#pdf-file');
 $('#choose-pdf').onclick=()=>file.click();
 file.onchange=async()=>{
  const f=file.files?.[0];if(!f)return;
  if(await f.slice(0,5).text()!=='%PDF-'||f.size>250_000_000){status.textContent='Choose the original PDF under 250 MB.';return;}
  if(!crypto.subtle){status.textContent='File verification requires a secure connection.';return;}
  if(book.sha256){const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('');if(hash!==book.sha256){status.textContent='This file does not match this edition.';return;}}
  const old=pdfs.get(id);if(old?.startsWith('blob:'))URL.revokeObjectURL(old);
  pdfs.set(id,URL.createObjectURL(f));if(location.hash===readLink(id,p,q,'scan'))reader(p,q,id);else location.hash=readLink(id,p,q,'scan');
 };
 if(screen==='scan'){
  scanControl(p,book);
  const adjust=(delta:number)=>{scale=Math.min(2.5,Math.max(.65,scale+delta));if(pdfs.has(id))scanControl(p,book);else {const i=document.querySelector<HTMLImageElement>('#scan-area img');if(i){i.style.maxWidth='none';i.style.width=Math.round(100*scale)+'%';}}};
  $('#scan-larger').onclick=()=>adjust(.25);$('#scan-smaller').onclick=()=>adjust(-.25);
 }
 $('#view').focus({preventScroll:true});
}
function notebook(){
 show('Research Notebook','Bookmarks and notes stay in this browser. Export a copy to keep them.',`<div class="tools"><button id="export-notes">Export notes</button><button id="import-notes">Import notes</button><input hidden id="note-file" type="file" accept=".json,application/json"></div><p id="note-status" role="status"></p>${notes.length?notes.sort((a,b)=>a.page-b.page).map(n=>`<section class="result"><h2><a href="${readLink(noteBook(n),n.page)}">${esc(bookOf(noteBook(n))?.title||"Historical book")} · Page ${n.page}</a></h2><label>Notes<textarea data-note="${noteKey(n)}">${esc(n.text)}</textarea></label><div class="tools"><button data-remove="${noteKey(n)}">Remove bookmark</button></div></section>`).join(''):'<p>No bookmarks yet. Bookmark a page in the reader to start.</p>'}`);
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
 else if(section==='category'&&arg==='anatomy'){
 show('Human Anatomy','Explore the body by system, then read the original descriptions in the Archive.',anatomyAtlas(arg2,topics.filter(t=>t.category==='anatomy')));
 $('#view').querySelector('article')?.classList.add('paper-anatomy');
 }
 else if(section==='category')category(arg);
 else if(section==='read'){screen=arg3==='scan'?'scan':'text';reader(Number(arg),decode(arg2));}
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
  [readingIndex,corrections]=await Promise.all([readJSON('reading-index.json').catch(()=>({})),readJSON('corrected-pages.json').catch(()=>({}))]);
  data={...core,pages:[]};
  data.pilot.ocrParts=core.ocrParts;
 }
 const pilot={...data.pilot,id:pilotID,row:'B009',publisher:'Longley Brothers',pages:data.stats.pages,notes:'',sha256:'783167ba03ed3acf92bb1765ea53c5adb07b2938150b33e52723309bd21a95a4'};
 editions=[pilot,...starter];
 if(embedded)loaded.set(pilotID,Promise.resolve(data.pages));
 window.addEventListener('hashchange',route);route();
 }catch{show('Could not open the catalog','Open the self-contained preview or serve this build with the supplied launcher.','');}
})();
