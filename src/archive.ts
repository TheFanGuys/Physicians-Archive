import './archive-clarity.css';
import {guideForBook,volumeGuide} from './volume-guides';
import {shelves as libraryShelves} from './archive-shelves';
import {offlineBook} from './offline-book';
import './archive-shelves.css';
import { anatomyAtlas, anatomyReferencePlate } from './anatomy-atlas';
import {readingBlocks} from './reading-text';
type Row={id:string;requested_title:string;requested_author:string;requested_year:string;status:string;verified_edition:string;discovery_url:string;notes?:string}
type Edition={id:string;row:string;title:string;author:string;year:number;publisher:string;contributor:string;notes:string;source:string;titleLabel?:string;catalogRecord?:string;transcriptionSource?:string;partialReason?:string;yearLabel?:string;renditionLabel?:string;pageBasis?:string;sha256:string;titlePage:number;pages:number;pdfOffset?:number;contents?:{page:number;label:string}[];ocrParts?:string[];scans:Record<string,string>}
type Data={rows:Row[];pages:string[];stats:{intake:number;acquired:number;pages:number;scansTotal?:number};pilot:Edition}
type Note={book?:string;page:number;text:string}
type Citation={book:string;page:number;label:string;view?:'plate'}
type HistoricalAccount={book:string;descriptionPage:number;treatmentPage:number;observed:string;approach:string;causePage?:number;causeLabel?:string;cause?:string};
type HistoricalUse={book:string;page:number;subject:string;text:string};
type Topic={historicalAccounts?:HistoricalAccount[];conditionGroup?:string;historicalUses?:HistoricalUse[];id:string;category:string;title:string;summary:string;refs:Citation[];plate?:Citation;reference?:{kind:string;meaning:string;aliases?:string[];related?:string[]};botanical?:{name:string;latin:string;art:string;identification:string;related:string[];alt:string}}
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
$('#search').addEventListener('submit',e=>{e.preventDefault();const q=$<HTMLInputElement>('#q').value.trim();location.hash=q?'search/'+encodeURIComponent(q):'catalog';});
document.querySelector('#cover-search')?.addEventListener('click',()=>$<HTMLInputElement>('#q').focus());
const coverMenu=document.querySelector<HTMLDetailsElement>('.cover-menu');
coverMenu?.addEventListener('keydown',e=>{if(e.key==='Escape'&&coverMenu.open){coverMenu.open=false;coverMenu.querySelector('summary')?.focus();}});
document.addEventListener('click',e=>{if(coverMenu?.open&&!coverMenu.contains(e.target as Node))coverMenu.open=false;});
const embedded=document.querySelector('#archive-data');
function installAsset(name:string,fallback:string){if(!getComputedStyle(document.documentElement).getPropertyValue(name).trim())document.documentElement.style.setProperty(name,'url("'+asset(fallback)+'")');}
installAsset('--plates','assets/approved-art-reference.jpeg');installAsset('--hero','assets/hero.webp');
installAsset('--library-art','assets/shelves/library.webp');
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
type ReviewPass={id:string;book:string;title:string;first:number;last:number;method:string;threads:{page:number;label:string;text:string;topic:string}[];pages:{page:number;text:string}[]};
let reviews:ReviewPass[]=[];
let textCoverage:Record<string,{pagePositions:number;nonemptyPages:number;ocrTokens:number;noText:number[]}>={};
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
function fetchPages(b:Edition){
 return Promise.all((b.ocrParts||[]).map(readJSON)).then(parts=>{
  const pages=parts.flat() as string[];if(pages.length!==b.pages)throw Error('Incomplete OCR pack');return pages;
 });
}
function getPages(b:Edition){
 if(!loaded.has(b.id)){
  if(loaded.size>=6){const oldest=[...loaded.keys()].find(id=>!embedded||id!==pilotID);if(oldest)loaded.delete(oldest);}
  loaded.set(b.id,fetchPages(b).catch(e=>{loaded.delete(b.id);throw e}));
 }
 return loaded.get(b.id)!;
}
const show=(title:string,description:string,inner:string)=>{
 $('#landing').hidden=true;$('#view').hidden=false;
 $('#view').innerHTML=`<article class="paper"><header><a class="crumb" href="#home">← Archive home</a><h1>${esc(title)}</h1>${description?'<p>'+esc(description)+'</p>':''}</header>${inner}</article>`;
};
const primaryBook=(b:Edition)=>readLink(b.id,readingIndex[b.id]?.start??b.contents?.[0]?.page??b.titlePage);
const bookArt=(b?:Edition)=>b&&(b.scans[b.titlePage]||b.scans['1']||Object.values(b.scans)[0]);
const downloadButtons=(b:Edition)=>`<div class="book-downloads"><button type="button" data-book-download="${esc(b.id)}" data-format="epub">Download EPUB</button><button type="button" data-book-download="${esc(b.id)}" data-format="txt" title="Download plain text">Text</button></div>`;
document.addEventListener('click',async e=>{
 const button=(e.target as Element)?.closest<HTMLButtonElement>('[data-book-download]');if(!button)return;
 const b=bookOf(button.dataset.bookDownload||'');if(!b)return;
 const format=button.dataset.format==='txt'?'txt':'epub',label=button.textContent||'Download';
 button.disabled=true; button.textContent='Preparing…';
 const live=$('#download-status');
 if(live)live.textContent='Preparing '+b.title+'…';
 try{
  const pages=(await getPages(b)).map((p,i)=>readable(b,i+1,p));
  const blob=offlineBook(b,pages,readingIndex[b.id]?.contents||b.contents||[],format);
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download=b.id+'.'+format;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  if(live)live.textContent=b.title+' is ready to save.';
 }catch{if(live)live.textContent='Could not prepare this download. Try again on a connection.';button.textContent='Try again';}
 finally{button.disabled=false;if(button.textContent==='Preparing…')button.textContent=label;}
});
function row(r:Row){
 const matches=editions.filter(b=>b.row===r.id),ready=matches.length>0;
 const title=ready&&matches.length===1?matches[0].title:r.requested_title;
 const author=ready?matches[0].author:r.requested_author;
 const years=ready?[...new Set(matches.map(b=>b.yearLabel||String(b.year)))].join('–'):r.requested_year;
 const art=bookArt(matches[0]);
 return `<section class="book-shelf-row ${art?'book-with-art':''}">${art?`<img class="book-jacket" src="${esc(asset(art))}" alt="" width="62" height="88" loading="lazy">`:'<div class="book-spine" aria-hidden="true"></div>'}<div><h2>${ready&&matches.length===1?`<a href="${primaryBook(matches[0])}">${esc(title)}</a>`:esc(title)}</h2><p>${esc([author,years].filter(Boolean).join(' · '))}</p>
 ${ready?matches.map((b,i)=>`<div class="shelf-edition"><nav class="edition-actions" aria-label="Available edition"><a href="${primaryBook(b)}">${b.renditionLabel?esc(b.renditionLabel):matches.length>1?'Read volume '+(i+1):'Read book'} <span aria-hidden="true">→</span></a>${b.partialReason?'<small class="variant-tag">Alternate or incomplete copy</small>':''}</nav>${guideForBook(b.id)?`<a class="source-related-link" href="#volume-guides/${guideForBook(b.id)}">Whole-book guide →</a>`:String()}${downloadButtons(b)}<a class="source-related-link" href="#book-cards/${esc(b.id)}">Cards from this book</a>${b.partialReason?`<details><summary>Edition note</summary><small>${esc(b.partialReason)}</small></details>`:''}</div>`).join(''):`<small>${esc(r.notes||'Edition not yet available')}</small>`}</div></section>`;
}
const seek=(q:string,scope='all')=>'#search/'+encodeURIComponent(q)+(scope==='all'?'':'/'+scope);
const comparable=(v:string)=>normalize(v.replace(/[’‘]/g,"'").replace(/[–—]/g,'-').replace(/[\u00ad\u200b]/g,'').replace(/ﬁ/g,'fi').replace(/ﬂ/g,'fl'));
const readable=(b:Edition,p:number,raw:string)=>corrections[b.id]?.[p]||raw;
const searchText=(raw:string)=>raw.replace(/([a-z]{2})-\s*\n\s*([a-z])/g,'$1$2').replace(/\s+/g,' ').trim();
const scoped=[['all','Quick answers'],['reference','Topics'],['books','Book titles'],['text','Full book text']];
const plainQuery=(s:string)=>s.trim().replace(/^(?:how did (?:they|doctors|king|gunn) treat|what (?:did (?:they|doctors) use for|was used (?:for|to treat))|(?:treatments?|remedies|cures?) for|what (?:was|were|is|are)|what does|what did (?:the old books|they) say about|tell me about|look up|find)\s+/i,'').replace(/\s+(?:used for|mean|mean in these books|in the old books|treatments?|cures?|remedies)\??$/i,'').replace(/[?]+$/,'').trim();
const searchStops=new Set('a an the is are was were do does did why how what which who can could would should about of to by for in on at with from and or between you i my they these this that doctors doctor historical old books book mean means difference cause causes caused causing use used treat treatment treatments remedy remedies cure cures'.split(' '));
const wordSet=(s:string)=>comparable(s).match(/[a-z0-9]+/g)||[];
const singular=(s:string)=>s.length>4&&s.endsWith('ies')?s.slice(0,-3)+'y':s.length>3&&s.endsWith('s')&&!s.endsWith('ss')?s.slice(0,-1):s;
const termGroups:Record<string,string[]>={'shortness of breath':['dyspnoea','dyspnea','breathlessness'],'whooping cough':['pertussis'],'consumption':['tuberculosis','phthisis'],'heartburn':['pyrosis'],'gallstones':['gallstone','biliary colic']};
function nearWord(a:string,b:string){
 if(a.length<5||Math.abs(a.length-b.length)>1)return false;
 if(a.length===b.length){let diff=[...a].flatMap((v,i)=>v===b[i]?[]:[i]);return diff.length===1||(diff.length===2&&diff[1]===diff[0]+1&&a[diff[0]]===b[diff[1]]&&a[diff[1]]===b[diff[0]]);}
 const [x,y]=a.length>b.length?[a,b]:[b,a];let i=0;while(i<y.length&&x[i]===y[i])i++;return x.slice(i+1)===y.slice(i);
}
function rankedTopics(q:string){
 const needle=wordSet(plainQuery(q)).join(' ');
 const terms=[...new Set(wordSet(needle).filter(w=>!searchStops.has(w)).map(singular))];
 const keys=terms.length?terms:wordSet(needle).map(singular);
 if(!keys.length)return [];
 const expansions=Object.entries(termGroups).flatMap(([term,aliases])=>[term,...aliases].some(v=>needle===v||(' '+needle+' ').includes(' '+v+' '))?[term,...aliases]:[]);
 const matches=(s:string)=>new Set(wordSet(s).map(singular));
 const historic=/\b(?:treat\w*|remed\w*|cure\w*|used for|use for)\b/i.test(q);
 return topics.flatMap(t=>{
   const names=[t.botanical?.name||t.title,t.title,t.botanical?.latin||'',...(t.reference?.aliases||[])];
   const nameStrings=names.map(n=>wordSet(n).join(' '));
   const titleTerms=matches(names.join(' '));
   const coverage=keys.filter(k=>titleTerms.has(k)).length;
   const exact=nameStrings.includes(needle);
   const synonym=expansions.some(e=>nameStrings.some(n=>n===e||(' '+n+' ').includes(' '+e+' ')));
   const uses=t.historicalUses||[];
   const matchingUse=uses.find(u=>keys.every(w=>matches(u.subject).has(w)));
   const body=matches([t.summary,t.reference?.meaning,...(t.historicalAccounts||[]).map(a=>a.observed+' '+a.approach+' '+(a.cause||''))].join(' '));
   const all=keys.every(k=>titleTerms.has(k)||body.has(k));
   const fuzzy=keys.length===1&&nameStrings.some(n=>!n.includes(' ')&&nearWord(keys[0],singular(n)));
   const score=wordSet(t.botanical?.name||t.title).join(' ')===needle?132:exact?120:synonym?104:coverage===keys.length?85+Math.min(10,keys.length):matchingUse?68:all&&coverage?52+coverage*4:all?32:fuzzy?43:0;
   return score?[{t,score,matchingUse,named:score>=85,historic}]:[];
 }).sort((a,b)=>b.score-a.score||Number(!!b.t.historicalAccounts?.length&&b.historic)-Number(!!a.t.historicalAccounts?.length&&a.historic)||a.t.title.localeCompare(b.t.title));
}
function quickResult(hit:ReturnType<typeof rankedTopics>[number]){
 const {t,matchingUse,named,historic}=hit;
 const use=(historic?matchingUse:undefined)||(historic&&named?t.historicalUses?.[0]:undefined);
 const account=!use&&historic&&named?t.historicalAccounts?.[0]:undefined;
 const ref=use||t.refs[0],b=bookOf(account?.book||ref?.book||'');
 const title=t.botanical?.name||t.title;
 const heading=use?use.subject:account?'Treatment described in the book':'';
 const intro=use?.text||account?.approach||t.reference?.meaning||t.summary;
 return `<article class="quick-result"><small>${esc(catName[t.category]||'Archive topic')}</small><h2><a href="#entry/${esc(t.id)}">${esc(title)}</a></h2>${heading?`<strong>${esc(heading)}</strong>`:''}<p>${esc(intro)}</p><nav aria-label="Read more about ${esc(title)}"><a href="#entry/${esc(t.id)}">Open topic →</a>${account&&b?`<a href="${readLink(account.book,account.treatmentPage)}">Read original treatment · ${esc(b.year)} · p. ${account.treatmentPage}</a>`:ref&&b?`<a href="${readLink(ref.book,ref.page)}">Read source · ${esc(b.author)} · p. ${ref.page}</a>`:''}</nav></article>`;
}
async function search(q:string,requestedScope='all'){
 const needle=comparable(requestedScope==='text'?q:plainQuery(q));if(!needle){location.hash='catalog';return;}
 const scope=scoped.some(c=>c[0]===requestedScope)?requestedScope:'all';
 const current=location.hash;
 const books=scope==='all'||scope==='books'?data.rows.filter(r=>comparable([r.requested_author,r.requested_title,r.requested_year,...editions.filter(b=>b.row===r.id).map(b=>b.title)].join(' ')).includes(needle)):[];
 const matches=scope==='all'||scope==='reference'?rankedTopics(q):[];
 const articles=scope==='all'?matches.slice(0,5):matches;
 if(scope==='text')show('Search the Archive','',`<p role="status">Searching the book text for ${esc(q)}…</p>`);
 function searchVolume(b:Edition,pages:string[]){
  return pages.flatMap((raw,i)=>{
   const edited=corrections[b.id]?.[i+1];
   let flat=searchText(edited||raw), text=comparable(flat),pos=text.indexOf(needle);
   if(pos<0&&edited){flat=searchText(raw);text=comparable(flat);pos=text.indexOf(needle);}
   if(pos<0)return [];
   const line=text.length!==flat.length?text:flat;
   return [{page:i+1,snippet:(pos>68?'…':'')+line.slice(Math.max(pos-68,0),pos+needle.length+112)+(line.length>pos+needle.length+112?'…':'')}];
  });
 }
 const groups:{b:Edition;hits:ReturnType<typeof searchVolume>}[]=[];
 let failed=0;
 if(scope==='text'){
  for(let i=0;i<editions.length;i+=4){
   const batch=await Promise.all(editions.slice(i,i+4).map(async b=>{
    try {return {b,hits:searchVolume(b,await (loaded.get(b.id)||fetchPages(b)))};}catch{return null;}
   }));
   if(location.hash!==current)return;
   for(const result of batch){if(!result)failed++;else if(result.hits.length)groups.push(result);}
   const el=$('#view [role="status"]');if(el)el.textContent='Searched '+Math.min(i+4,editions.length)+' of '+editions.length+' volumes…';
  }
 }
 const total=groups.reduce((sum,g)=>sum+g.hits.length,0);
 const listHTML=(g:typeof groups[number],from:number,to:number)=>g.hits.slice(from,to).map(h=>`<li><a href="${readLink(g.b.id,h.page,q)}">Page ${h.page}</a><p>${textMarkup(h.snippet,q)}</p></li>`).join('');
 const tabs=`<nav class="reference-tabs" aria-label="Search filters">${scoped.map(([v,label])=>`<a href="${seek(q,v)}"${scope===v?' aria-current="page"':''}>${label}</a>`).join('')}</nav>`;
 show('Search the Archive','',`
 <p id="download-status" class="sr" role="status"></p><form class="archive-query" id="results-search" role="search"><input type="search" aria-label="Search terms" value="${esc(q)}"><button>Search</button></form>${tabs}
 ${scope==='text'?'<p class="shelf-count">Searches the available transcription of every volume, not just indexed headings. Exact text in historical scans can differ.</p>':''}
 ${articles.length?`<section class="search-part"><h2>${scope==='all'?'Best topic matches':'Topic results'} <small>${matches.length}</small></h2><div class="quick-results">${articles.map(quickResult).join('')}</div>${scope==='all'&&matches.length>articles.length?`<p><a href="${seek(q,'reference')}">See all ${matches.length} topic matches →</a></p>`:''}</section>`:''}
 ${books.length?`<section class="search-part"><h2>Books <small>${books.length}</small></h2><div class="book-shelf">${(scope==='all'?books.slice(0,4):books).map(row).join('')}</div>${scope==='all'&&books.length>4?`<p><a href="${seek(q,'books')}">See all ${books.length} books →</a></p>`:''}</section>`:''}
 ${!articles.length&&!books.length&&!total?`<p class="empty">${scope==='all'?'No topic or title matches yet. Try the full-book search below or a shorter phrase.':'No matches in this view. Try another spelling or a shorter phrase.'}</p>`:''}
 ${scope==='all'||scope==='reference'?`<aside class="quick-fulltext"><div><b>Need the exact wording?</b><p>Search the full text of the books, not just topics and titles.</p></div><a href="${seek(q,'text')}">Search full book text →</a></aside>`:''}
 ${total?`<section class="search-part"><h2>In the books <small>${total} matching pages</small></h2>${groups.map(g=>`<section class="passage-group"><h3>${esc(g.b.title)} <small>${g.hits.length}</small></h3><ul class="passage-hits">${listHTML(g,0,scope==='text'?8:3)}</ul>${g.hits.length>(scope==='text'?8:3)?`<details data-more="${esc(g.b.id)}"><summary>More from this book</summary><ul class="passage-hits"></ul><button class="more-matches" type="button">More results</button></details>`:''}</section>`).join('')}</section>`:''}

 ${failed?'<p>Some books could not load. Only the books that loaded are shown.</p>':''}`);
 const form=$<HTMLFormElement>('#results-search');form.onsubmit=e=>{e.preventDefault();location.hash=seek(form.querySelector('input')!.value.trim(),scope);};
 document.querySelectorAll<HTMLDetailsElement>('[data-more]').forEach(el=>{
  const g=groups.find(x=>x.b.id===el.dataset.more)!;let from=scope==='text'?8:3;const target=el.querySelector('ul')!,more=el.querySelector('button')!;
  const append=()=>{target.insertAdjacentHTML('beforeend',listHTML(g,from,from+16));from+=16;more.hidden=from>=g.hits.length;};
  el.ontoggle=()=>{if(el.open&&!target.children.length)append();};more.onclick=append;
 });
 $('#view').focus({preventScroll:true});
}
function catalog(mode='catalog',shelfID=''){
 if(mode==='az'){category('all',true,shelfID);return;}
 const sort=(a:Row,b:Row)=>mode==='timeline'?(Number(a.requested_year.slice(0,4))||9999)-(Number(b.requested_year.slice(0,4))||9999)||a.requested_title.localeCompare(b.requested_title):a.requested_title.localeCompare(b.requested_title);
 const rows=[...data.rows].sort(sort);
 const section=libraryShelves.find(s=>s.id===shelfID);
 const entries=section?rows.filter(r=>(section.rows as readonly string[]).includes(r.id.slice(2))):rows;
 const byDecade=Object.entries(entries.reduce<Record<string,Row[]>>((a,r)=>{const yy=parseInt(r.requested_year,10);(a[Number.isFinite(yy)?Math.floor(yy/10)*10+'s':'Other dates']??=[]).push(r);return a;},{}));
 const libraryIndex=`<div class="shelf-hero"><span>The stacks</span><strong>${rows.length} titles</strong><p>Choose a room, pull a book off the shelf.</p></div>
 <div class="archive-room-grid">${libraryShelves.map((s,i)=>{const books=rows.filter(r=>(s.rows as readonly string[]).includes(r.id.slice(2)));const image={household:'conditions',herbarium:'botanicals',dispensary:'preparations',clinical:'physicians',schools:'schools',domestic:'nutrition',anatomical:'anatomy'}[s.id];const art='assets/shelves/'+image+'.webp';return `<a class="archive-room" href="#catalog/${s.id}">${art?`<img src="${esc(asset(art))}" alt="" width="80" height="104" loading="lazy">`:''}<div><small>ROOM ${String(i+1).padStart(2,'0')} · ${books.length} titles</small><h2>${esc(s.name)}</h2><p>${esc(s.summary)}</p></div><span aria-hidden="true">→</span></a>`;}).join('')}</div>`;
 show(mode==='timeline'?'Publication timeline':section?section.name:'Library',mode==='timeline'?'Browse the requested editions by decade.':section?.summary||'Find a title or browse the shelves. Read online or download a copy.',`
 ${section?'<a class="stack-back" href="#catalog">‹ All library shelves</a>':''}
 <form class="archive-query" id="books-search" role="search"><input type="search" aria-label="Search book titles" placeholder="Find a book or author"><button>Search titles</button></form>
 ${!section&&mode==='catalog'?'<nav class="reference-tabs library-guides" aria-label="Library tools"><a href="#volume-guides">Whole-book guides</a><a href="#source-index">Book contents</a><a href="#book-cards">Topics by book</a><a href="#timeline">Publication timeline</a><a href="#reading-notes">Reading notes</a></nav>':''}
 <p id="download-status" class="sr" role="status"></p>
 ${mode==='timeline'?byDecade.map(([decade,list])=>`<h2 class="shelf-heading">${esc(decade)}</h2><div class="book-shelf">${list.map(row).join('')}</div>`).join(''):section?`<p class="shelf-count">${entries.length} titles · Author and year on every book</p><div class="book-shelf">${entries.map(row).join('')}</div>`:libraryIndex}`);
 const form=$<HTMLFormElement>('#books-search');form.onsubmit=e=>{e.preventDefault();const q=form.querySelector('input')!.value.trim();if(q)location.hash=seek(q,'books');};
}
const referenceSections=[['all','Departments'],['conditions','Symptoms & Conditions'],['botanicals','Botanical Library'],['anatomy','Human Anatomy'],['preparations','Preparations'],['physicians','Physicians & Books'],['nutrition','Food & Nutrition']];
const topicKind=(t:Topic)=>t.reference?.kind||(t.botanical?'Botanical plate':t.category==='botanicals'?'Botanical notes':'Reading notes');
function topicSummary(t:Topic){
 const art=t.botanical?.art||(t.plate?bookOf(t.plate.book)?.scans[t.plate.page]:null);
 return `<article class="reference-card ${art?'reference-illustrated':''}"><a href="#entry/${esc(t.id)}">${art?`<img loading="lazy" src="${esc(asset(art))}" alt="">`:''}<div><small>${esc(topicKind(t))}</small><h2>${esc(t.botanical?.name||t.title)}</h2><p>${esc(t.reference?.meaning||t.summary)}</p></div><span class="card-arrow" aria-hidden="true">→</span></a></article>`;
}
const referenceDescriptions:Record<string,string>={
 conditions:'The historical names for symptoms and illnesses, with the pages that describe them.',
 botanicals:'Illustrated plant identification, names used by different authors, and source accounts.',
 anatomy:'An illustrated atlas organized by body system.',
 preparations:'The vocabulary of old dispensatories, apothecaries, and their collections.',
 physicians:'The people, editions, and threads connecting the books.',
 nutrition:'Historical cookery, nourishment, and household habits.'
};
const referenceVisuals:Record<string,string>={conditions:'assets/shelves/conditions.webp',botanicals:'assets/shelves/botanicals.webp',anatomy:'assets/shelves/anatomy.webp',preparations:'assets/shelves/preparations.webp',physicians:'assets/shelves/physicians.webp',nutrition:'assets/shelves/nutrition.webp'};
function category(key:string,az=false,letter='',pageArg=''){
 if(!referenceSections.some(x=>x[0]===key))key='all';
 if(!az&&key==='conditions'&&!letter&&!pageArg){ailmentDesk();return;}
 letter=/^[A-Z]$/.test(letter)?letter:'';
 const initial=(t:Topic)=>normalize(t.botanical?.name||t.title).charAt(0).toUpperCase();
 const articles=(key==='all'?topics:topics.filter(t=>t.category===key)).slice().sort((a,b)=>(a.botanical?.name||a.title).localeCompare(b.botanical?.name||b.title));
 const bookView=key==='all'&&!az;
 const letters=new Set(articles.map(initial));
 const filtered=letter?articles.filter(t=>initial(t)===letter):articles;
 const pageSize=18,last=Math.max(1,Math.ceil(filtered.length/pageSize)),page=Math.min(last,Math.max(1,parseInt(pageArg,10)||1));
 const currentList=(l:string,p=1)=>az?`#az/${l||'all'}/${p}`:`#category/${key}/${l||'all'}/${p}`;
 const list=filtered.slice((page-1)*pageSize,page*pageSize);
 const title=az?'A–Z Reference Index':key==='all'?'Browse topics':referenceSections.find(x=>x[0]===key)?.[1]||'The Encyclopedia';
 const sectionTabs=`<nav class="reference-tabs" aria-label="Departments">${referenceSections.map(([id,label])=>`<a href="#category/${id}"${id===key&&!az?' aria-current="page"':''}>${label}</a>`).join('')}<a href="#az"${az?' aria-current="page"':''}>A–Z</a></nav>`;
 const dept=`<div class="archive-room-grid reference-rooms">${referenceSections.slice(1).map(([id,label])=>`<a class="archive-room" href="#category/${id}"><img src="${esc(asset(referenceVisuals[id]))}" alt="" width="80" height="104" loading="lazy"><div><small>${topics.filter(t=>t.category===id).length} entries</small><h2>${esc(label)}</h2><p>${esc(referenceDescriptions[id])}</p></div><span aria-hidden="true">→</span></a>`).join('')}</div><div class="index-drawer"><div><h2>Looking for a particular term or passage?</h2><p>Browse the alphabetical cards, jump to a chapter, or search the books themselves.</p></div><a href="#az">A–Z cards →</a><a href="#source-index">Book contents →</a><a href="#reading-trails">Follow a thread →</a></div>`;
 const alphabet=`<nav class="index-alphabet" aria-label="Filter by first letter"><a href="${currentList('')}"${!letter?' aria-current="page"':''}>All</a>${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l=>letters.has(l)?`<a href="${currentList(l)}"${l===letter?' aria-current="page"':''}>${l}</a>`:`<span>${l}</span>`).join('')}</nav>`;
 const numbers=[...new Set([1,page-2,page-1,page,page+1,page+2,last])].filter(n=>n>=1&&n<=last).sort((a,b)=>a-b);
 const pages=last>1?`<nav class="index-pagination" aria-label="Result pages">${page>1?`<a href="${currentList(letter,page-1)}">‹ Previous</a>`:''}${numbers.map((n,i)=>`${i&&n-numbers[i-1]>1?'<span>…</span>':''}<a href="${currentList(letter,n)}"${page===n?' aria-current="page"':''}>${n}</a>`).join('')}${page<last?`<a href="${currentList(letter,page+1)}">Next ›</a>`:''}</nav>`:'';
 show(title,bookView?'Browse by subject or go straight to an entry.':referenceDescriptions[key]||'Browse the Archive’s cards alphabetically.',`<form id="reference-search" class="archive-query" role="search"><input type="search" aria-label="Search reference cards and books" placeholder="Find a term, plant, or passage"><button name="scope" value="reference">Cards</button><button name="scope" value="text">Book text</button></form>${sectionTabs}${key==='botanicals'?'<a class="stack-back" href="#plant-uses">Browse by historical use →</a>':''}${bookView?dept:alphabet+`<p class="shelf-count">${filtered.length?((page-1)*pageSize+1)+'–'+Math.min(page*pageSize,filtered.length)+' of ':''}${filtered.length} entries</p><div class="reference-grid">${list.map(topicSummary).join('')}</div>${!list.length?'<p>No entries for this letter.</p>':''}`+pages}`);
 const form=$<HTMLFormElement>('#reference-search');form.onsubmit=e=>{e.preventDefault();const q=form.querySelector('input')!.value.trim();if(q)location.hash=seek(q,(e.submitter as HTMLButtonElement|null)?.value||'reference');};
}
const trails=[
 ['From field sketch to printed plate','See how illustrators identified a plant, what they chose to draw, and what the publishers kept.','botanicals',['bigelow-from-field-to-plate','buckbean-plate','bigelow-index','thornton-index-and-engravers']],
 ['Inside the nineteenth-century kitchen','Follow the science and equipment behind the old pantry, before household refrigeration.','nutrition',['trall-starch-microscope','trall-ice-house','trall-drying-equipment','trall-maple-cane']],
 ['When the names for illness changed','Read what old terms meant before trying to compare them with a modern diagnosis.','conditions',['edema','consumption','dyspepsia','gravel']],
 ['From anatomy lesson to home reference','Trace how household writers used anatomical images to teach people outside medical school.','anatomy',['gleason-woodcuts','household-physician-a-b','still-anatomy-and-art','medicine-for-the-general-reader']]
] as const;
function readingTrails(){
 const html=trails.map(([title,desc,photo,ids],i)=>`<section class="reading-trail"><div class="trail-illustration"><img src="${esc(asset(referenceVisuals[photo]))}" alt="" loading="lazy"><span>Trail ${String(i+1).padStart(2,'0')}</span></div><div><h2>${esc(title)}</h2><p>${esc(desc)}</p><ol>${ids.map(id=>topics.find(t=>t.id===id)).filter((t):t is Topic=>!!t).map(t=>`<li><a href="#entry/${esc(t.id)}">${esc(t.botanical?.name||t.title)} →</a></li>`).join('')}</ol></div></section>`).join('');
 show('Follow a thread','Start with a subject. Follow it through illustrations, reference cards, and original book pages.',`<a class="stack-back" href="#category/all">‹ Encyclopedia</a><div class="reading-trails">${html}</div>`);
}
function useIndex(filter=''){
 const q=comparable(filter);
 const matches=topics.filter(t=>t.historicalUses?.some(u=>!q||comparable(t.title+' '+u.subject+' '+u.text).includes(q)));
 const seeds=['Cough','Digestive','Fever','Urinary','Rheumatism','Sleep'];
 show('Historical Plant Uses','Find what named authors recorded, which plant they meant, and the exact page.',`
 <a class="stack-back" href="#category/botanicals">‹ Botanical Library</a>
 <form id="plant-use-filter" class="archive-query" role="search"><input type="search" aria-label="Find a plant or historical use" placeholder="Try a plant, condition, or historical term" value="${esc(filter)}"><button>Find</button></form>
 <nav class="reference-tabs" aria-label="Example searches">${seeds.map(label=>`<a href="#plant-uses/${encodeURIComponent(label.toLowerCase())}">${label}</a>`).join('')}${filter?'<a href="#plant-uses">Clear</a>':''}</nav>
 <p class="shelf-count">${matches.length} plants and entries</p>
 ${matches.length?`<div class="reference-grid">${matches.sort((a,b)=>a.title.localeCompare(b.title)).map(t=>{
  const matched=t.historicalUses!.filter(u=>!q||comparable(t.title+' '+u.subject+' '+u.text).includes(q));
  return `<article class="reference-card"><a href="#entry/${esc(t.id)}"><div><small>${matched.length} source accounts</small><h2>${esc(t.botanical?.name||t.title)}</h2><p>${matched.map(u=>esc(u.subject)).join(' · ')}</p></div><span class="card-arrow" aria-hidden="true">→</span></a></article>`;
 }).join('')}</div>`:'<p>No reviewed use matches that term. Try another spelling or search the book text.</p>'}`);
 const form=$<HTMLFormElement>('#plant-use-filter');form.onsubmit=e=>{e.preventDefault();location.hash='#plant-uses/'+encodeURIComponent(form.querySelector('input')!.value.trim());};
}
function sourceIndex(filter=''){
 const books=editions.slice().sort((a,b)=>a.title.localeCompare(b.title)||a.year-b.year);
 const items=books.flatMap(b=>{
  const contents=(readingIndex[b.id]?.contents||b.contents||[]).filter(c=>c.page>0&&c.page<=b.pages);
  const q=comparable(filter);
  const matches=!q||comparable(b.title+' '+b.author).includes(q)?contents:contents.filter(c=>comparable(c.label).includes(q));
  return matches.length?[{b,contents:matches}]:[];
 });
 const count=items.reduce((n,item)=>n+item.contents.length,0);
 show('Book Contents Index','Jump to an indexed chapter, illustration, or named section. To find words inside a page, use full-book search.',`
 <a class="stack-back" href="#category/all">‹ Encyclopedia departments</a>
 <form id="source-index-filter" class="archive-query" role="search"><input type="search" value="${esc(filter)}" placeholder="Find a book, author, or section heading" aria-label="Filter book contents"><button>Find heading</button></form>
 <p class="shelf-count">${count} headings in ${items.length} volumes</p>
 <div class="source-index">${items.map(({b,contents})=>`<details ${filter?'open':''}><summary><strong>${esc(b.renditionLabel?b.title+' · '+b.renditionLabel:b.title)}</strong><small>${esc(b.author)} · ${esc(b.yearLabel||String(b.year))} · ${contents.length} headings</small></summary><ul class="book-toc">${contents.map(c=>`<li><a href="${readLink(b.id,c.page)}"><span>${esc(c.label)}</span><span>Page ${c.page}</span></a></li>`).join('')}</ul></details>`).join('')}</div>`);
 const form=$<HTMLFormElement>('#source-index-filter');form.onsubmit=e=>{e.preventDefault();location.hash='#source-index/'+encodeURIComponent(form.querySelector('input')!.value.trim());};
}
function readingNotes(id=''){
 const r=reviews.find(x=>x.id===id);
 if(!r){show('Reading Notes','Sections read in order and organized into notes with exact page links.',`<a class="stack-back" href="#catalog">‹ Library</a><div class="quick-results">${reviews.map(s=>`<article class="quick-result"><small>${esc(bookOf(s.book)?.title)} · pages ${s.first}–${s.last}</small><h2><a href="#reading-notes/${esc(s.id)}">${esc(s.title)}</a></h2><p>${s.pages.length} page notes · ${s.threads.length} topics to follow</p></article>`).join('')}</div>`);return;}
 const b=bookOf(r.book);
 show(r.title,`${b?.author||''} · ${b?.year||''} · Archive pages ${r.first}–${r.last}`,`
 <nav class="reference-tabs" aria-label="Reading notes navigation"><a href="#reading-notes">‹ Reading notes</a><a href="${readLink(r.book,r.first)}">Read original section</a><a href="#book-cards/${esc(r.book)}">Book coverage</a></nav>
 <section class="search-part"><h2>What comes up in this section</h2><div class="quick-results">${r.threads.map(t=>`<article class="quick-result"><h2>${esc(t.label)}</h2><p>${esc(t.text)}</p><nav><a href="${readLink(r.book,t.page)}">Read page ${t.page} →</a>${topics.some(x=>x.id===t.topic)?`<a href="#entry/${esc(t.topic)}">Topic card →</a>`:''}</nav></article>`).join('')}</div></section>
 <details class="volume-audit"><summary>Page-by-page notes · ${r.pages.length} pages</summary><ol class="reading-page-notes">${r.pages.map(n=>`<li><a href="${readLink(r.book,n.page)}">Page ${n.page}</a><p>${esc(n.text)}</p></li>`).join('')}</ol></details>
 <p class="shelf-count">${esc(r.method)}</p>
 `);
}
function bookCards(id=''){
 const byBook=new Map<string,Topic[]>();
 const sourcePages=new Set<string>();
 for(const t of topics)for(const r of t.refs){
  sourcePages.add(r.book+':'+r.page);
  const found=byBook.get(r.book)||[];if(!found.includes(t))found.push(t);byBook.set(r.book,found);
 }
 const selected=bookOf(id), noCards=editions.filter(b=>!byBook.has(b.id)).length;
 const books=editions.slice().sort((a,b)=>a.author.localeCompare(b.author)||a.year-b.year||a.title.localeCompare(b.title));
 const cards=selected?byBook.get(id)||[]:[];
 const coverage=selected?textCoverage[selected.id]:undefined;
 const readSections=selected?reviews.filter(r=>r.book===selected.id):reviews;
 const passLinks=readSections.length?`<section class="volume-audit"><p><strong>Reading notes</strong> · ${readSections.length} reviewed ${readSections.length===1?'section':'sections'}</p><div class="tools">${readSections.map(r=>`<a href="#reading-notes/${esc(r.id)}">${esc(r.title)} · ${r.first}–${r.last}</a>`).join('')}</div></section>`:'';
 const tally=Object.values(textCoverage);
 const texts=tally.reduce((acc,b)=>({text:acc.text+b.nonemptyPages,total:acc.total+b.pagePositions,words:acc.words+b.ocrTokens}),{text:0,total:0,words:0});
 const stats=coverage&&selected?`<details class="text-coverage"><summary>Text coverage</summary><p>${coverage.nonemptyPages.toLocaleString()} of ${coverage.pagePositions.toLocaleString()} digital pages have text; ${coverage.ocrTokens.toLocaleString()} word and number occurrences in the original transcription. This counts transcribed text, not editorial review.</p>${coverage.noText.length?`<p>Open digital pages without transcribed text:</p><div class="tools">${coverage.noText.map(n=>`<a href="${readLink(selected.id,n)}">Page ${n}</a>`).join('')}</div>`:''}</details>`:'';

 const byTitle=books.map(b=>`<li><a href="#book-cards/${esc(b.id)}"><span><strong>${esc(b.title)}</strong><br><small>${esc(b.author)} · ${esc(b.renditionLabel||b.yearLabel||b.year)}</small></span><span>${byBook.get(b.id)?.length||0} cards</span></a></li>`).join('');
 show(selected?'Cards from this book':'Cards by book',selected?selected.title:'See what’s been turned into reference cards and follow those cards back to their books.',selected?
 `<nav class="reference-tabs" aria-label="Book links"><a href="#book-cards">‹ All volumes</a><a href="${primaryBook(selected)}">Read book</a></nav>
 <p class="shelf-count">${cards.length} source-linked ${cards.length===1?'card':'cards'} · ${selected.pages.toLocaleString()} digital pages</p>
 ${passLinks}${stats}${cards.length?`<div class="reference-grid">${cards.map(topicSummary).join('')}</div>`:'<p>The text is available, but no reference cards cite this volume yet.</p>'}`:
 `<nav class="reference-tabs" aria-label="Archive links"><a href="#category/all">‹ Encyclopedia</a><a href="#catalog">Library</a><a href="#source-index">Book contents</a></nav>
 <p class="shelf-count">${topics.length} cards cite ${sourcePages.size.toLocaleString()} distinct book pages across ${editions.length-noCards} of ${editions.length} volumes. Citation counts and editorial review are separate.</p>
 ${texts.total?`<p class="shelf-count">${texts.text.toLocaleString()} of ${texts.total.toLocaleString()} digital pages have searchable text. Open any volume below for its text coverage and the cards drawn from it.</p>`:''}
 ${passLinks}<ul class="book-toc source-volume-list">${byTitle}</ul>`);
}
const conditionGroups=[
 ['breathing','Breathing and throat'],['digestion','Digestion'],['rash','Fevers and rashes'],
 ['skin','Skin and injuries'],['pain','Pain, mobility and injury'],['eyes','Eyes, ears and mouth'],
 ['circulation','Heart and circulation'],['urinary','Kidneys and urinary tract'],['other','Other ailments']
] as const;
function ailmentDesk(group='',query=''){
 const label=conditionGroups.find(([k])=>k===group)?.[1];
 const all=topics.filter(t=>t.category==='conditions');
 const q=comparable(plainQuery(query));
 const rows=all.filter(t=>(!label||(t.conditionGroup||'Other ailments')===label)&&(!q||q.split(/\s+/).every(w=>comparable([t.title,t.summary,t.reference?.meaning,t.reference?.aliases?.join(' '),...(t.historicalAccounts||[]).map(x=>x.observed+' '+x.approach+' '+(x.cause||''))].filter(Boolean).join(' ')).includes(w))))
   .sort((a,b)=>Number(!!b.historicalAccounts)-Number(!!a.historicalAccounts)||a.title.localeCompare(b.title));
 const route=(id:string)=>'#ailments/'+id+(query?'/'+encodeURIComponent(query):'');
 const presented=rows.map(t=>quickResult({t,score:100,named:true,historic:false}));
 show('Symptoms, Ailments & Treatments','Read what doctors observed and what treatments they described in the books.',`
 <form id="ailment-lookup" class="archive-query" role="search"><input type="search" value="${esc(query)}" aria-label="Find an ailment or symptom" placeholder="Try croup, heartburn, or sprains"><button>Find</button></form>
 <nav class="reference-tabs" aria-label="Ailment categories"><a href="${route('all')}"${label?'':' aria-current="page"'}>All ailments</a>${conditionGroups.map(([id,name])=>`<a href="${route(id)}"${label===name?' aria-current="page"':''}>${name}</a>`).join('')}</nav>
 <p class="shelf-count">${rows.length} topics · ${rows.filter(t=>t.historicalAccounts?.length).length} with treatment accounts</p>
 ${presented.length?`<div class="quick-results">${presented.join('')}</div>`:'<p>No matching ailment in this view.</p>'}
 <p><a href="#category/all">All Archive topics</a>${query?` · <a href="${seek(plainQuery(query),'text')}">Search the full book text</a>`:''}</p>`);
 const form=$<HTMLFormElement>('#ailment-lookup');form.onsubmit=e=>{e.preventDefault();const val=form.querySelector('input')!.value.trim();location.hash='#ailments/'+(group||'all')+'/'+encodeURIComponent(val);};
}
function renderHistoricalAccounts(t:Topic){
 if(!t.historicalAccounts?.length)return '';
 return `<section class="botanical-accounts historic-accounts"><h2>Treatments in the books</h2>${t.historicalAccounts.map(v=>{
  const b=bookOf(v.book);
  return `<section class="historical-account"><h3>${esc(b?.author)} · ${esc(b?.yearLabel||b?.year)}</h3><p><em>${esc(b?.title)}</em></p>
  <div><span class="account-label">Symptoms described</span><p>${esc(v.observed)}</p><a href="${readLink(v.book,v.descriptionPage)}">Read symptoms · page ${v.descriptionPage} →</a></div>
  ${v.cause&&v.causePage?`<div><span class="account-label">Cause discussed</span><p><b>${esc(v.causeLabel)}</b> · ${esc(v.cause)}</p><a href="${readLink(v.book,v.causePage)}">Read cause · page ${v.causePage} →</a></div>`:''}
  <div><span class="account-label">Treatment described</span><p>${esc(v.approach)}</p><a href="${readLink(v.book,v.treatmentPage)}">Read treatment · page ${v.treatmentPage} →</a></div></section>`;
 }).join('')}</section>`;
}
function historicalUses(t:Topic){
 if(!t.historicalUses?.length)return '';
 return `<section class="botanical-accounts plant-uses"><h2>What the books say it was used for</h2><ul>${t.historicalUses.map(u=>{
  const b=bookOf(u.book);
  return `<li><div><strong>${esc(u.subject)}</strong><p>${esc(u.text)}</p><small>${esc(b?.author)} · <em>${esc(b?.title)}</em> · ${esc(b?.yearLabel||b?.year)} · Archive page ${u.page}</small></div><a href="${readLink(u.book,u.page)}">Read the passage →</a></li>`;
 }).join('')}</ul></section>`;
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
   ${historicalUses(t)}<div class="botanical-spread">
     <figure class="botanical-plate"><img src="${esc(asset(b.art))}" width="1024" height="1536" alt="${esc(b.alt)}"><figcaption>Original Archive illustration</figcaption></figure>
     <div class="botanical-matter"><section><h2>Identification</h2><p>${esc(b.identification)}</p></section><section><h2>In the historical record</h2><p>${esc(t.summary)}</p></section>
     ${t.plate?`<section><h2>Historical illustration</h2><a href="${readLink(t.plate.book,t.plate.page,'','scan')}">${esc(t.plate.label)}</a></section>`:''}</div>
   </div>
   <section class="botanical-accounts"><h2>Other source pages</h2><ul>${accounts}</ul></section>
   <section class="botanical-related"><h2>Related entries</h2><div class="tools">${related.map(x=>`<a href="#entry/${esc(x.id)}">${esc(x.botanical?.name||x.title)}</a>`).join('')}</div></section>
 </div>`);
 $('#view').querySelector('article')?.classList.add('paper-botanical');
}
const canonCardCopy=(v?:string)=>(v||"").normalize("NFKC").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g," ").trim().toLowerCase();
function referenceEntry(t:Topic){
 const r=t.reference!;
 const plate=t.plate,picture=plate&&bookOf(plate.book)?.scans[plate.page];
 const accounts=t.refs.map(c=>{const b=bookOf(c.book);return `<li><div><strong>${esc(c.label)}</strong><small>${esc(b?.title)} · ${esc(b?.year)} · Page ${c.page}</small></div><a href="${readLink(c.book,c.page)}">Read page</a></li>`;}).join('');
 const related=(r.related||[]).map(x=>topics.find(k=>k.id===x)).filter((x):x is Topic=>!!x);
 show(t.title,'',`<div class="botanical">
  <div class="botanical-name"><span>${esc(r.kind)}</span><a href="#category/${esc(t.category)}">${esc(referenceSections.find(c=>c[0]===t.category)?.[1]||'Encyclopedia')}</a></div>
  ${historicalUses(t)}${renderHistoricalAccounts(t)}
 ${t.category==='anatomy'?anatomyReferencePlate(t.id):''}
  <div class="${picture?'botanical-spread':'reference-spread'}">
  ${picture&&plate?`<figure class="botanical-plate historic"><a href="${readLink(plate.book,plate.page,'','scan')}"><img src="${esc(asset(picture))}" alt="${esc(plate.label)}"></a><figcaption>${esc(plate.label)} · Original book page</figcaption></figure>`:''}
  <div class="botanical-matter">${r.meaning?.trim()?`<section><h2>What it means</h2><p>${esc(r.meaning)}</p></section>`:""}${t.summary?.trim()&&canonCardCopy(t.summary)!==canonCardCopy(r.meaning)?`<section><h2>In the historical books</h2><p>${esc(t.summary)}</p></section>`:""}</div>
  </div><section class="botanical-accounts"><h2>Source pages</h2><ul>${accounts}</ul></section>
  ${related.length?`<section class="botanical-related"><h2>Read next</h2><div class="tools">${related.map(x=>`<a href="#entry/${esc(x.id)}">${esc(x.title)}</a>`).join('')}</div></section>`:''}
 </div>`);
 $('#view').querySelector('article')?.classList.add('paper-botanical');
}
function entry(id:string){
 const t=topics.find(t=>t.id===id);if(!t){category('all');return;}
 if(t.botanical){botanicalEntry(t);return;}
 if(t.reference){referenceEntry(t);return;}
 const plate=t.plate, picture=plate&&bookOf(plate.book)?.scans[plate.page];
 show(t.title,t.summary,`${renderHistoricalAccounts(t)}${t.category==='anatomy'?anatomyReferencePlate(t.id):''}${picture&&plate?`<figure class="source-plate"><a href="${readLink(plate.book,plate.page,'','scan')}"><img width="600" src="${esc(asset(picture))}" alt="${esc(plate.label)}"></a><figcaption>${esc(plate.label)} · <a href="${readLink(plate.book,plate.page,'','scan')}">Open the original plate</a></figcaption></figure>`:''}<h2>Read the sources</h2><div class="tools">${t.refs.map(ref=>`<a href="${readLink(ref.book,ref.page)}">${esc(ref.label)} · Page ${ref.page}</a>`).join('')}</div><a href="#category/${esc(t.category)}">Back to ${esc(catName[t.category]||'the encyclopedia')}</a>`);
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
 const currentReview=reviews.find(r=>r.book===id&&r.first<=p&&r.last>=p);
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
  <section><h2>Take this book with you</h2>${downloadButtons(book)}${guideForBook(id)?`<p><a href="#volume-guides/${guideForBook(id)}">Whole-book guide →</a></p>`:String()}</section>
  ${companionVolumes.length?`<section><h2>Other volumes</h2><ul class="book-toc">${companionVolumes.map(b=>`<li><a href="${readLink(b.id,readingIndex[b.id]?.start||b.titlePage)}">${esc(b.renditionLabel||b.title)}</a></li>`).join('')}</ul></section>`:''}
  <details class="reader-edition"><summary>Edition & text options</summary><p>${esc(book.publisher)} · ${esc(book.contributor)}. ${esc(book.notes)} ${book.pageBasis?esc(book.pageBasis):'Page numbers here follow the digital edition.'} ${book.transcriptionSource?'Read from the credited transcription.':'Some transcriptions still contain errors.'}</p><div class="reader-menu-row">
   <a href="${go(book.titlePage)}">${esc(book.titleLabel||"Title page")}</a><button id="raw-mode" aria-pressed="false">Original transcription</button>
   ${hasImage?`<a href="${screen==='scan'?go(p):readLink(id,p,q,'scan')}">${screen==='scan'?'Read text':'Page image'}</a>`:''}
   <button id="choose-pdf">Load a local copy</button><input id="pdf-file" type="file" accept="application/pdf,.pdf" hidden>
  </div><a href="${esc(book.source)}" target="_blank" rel="noopener noreferrer">Digitization record</a>${book.catalogRecord?` · <a href="${esc(book.catalogRecord)}" target="_blank" rel="noopener noreferrer">Catalog record</a>`:""}${book.transcriptionSource?` · <a href="${esc(book.transcriptionSource)}" target="_blank" rel="noopener noreferrer">Transcription source</a>`:""}</details>
 </div>
 <p class="sr" id="reader-status" role="status"></p><p class="sr" id="download-status" role="status"></p>
 <section class="book-page" id="reading" aria-label="Book page">
  ${screen==='scan'?`<div class="page-image-tools"><a href="${go(p)}">‹ Read text</a><button aria-label="Zoom out" id="scan-smaller">−</button><button aria-label="Zoom in" id="scan-larger">+</button></div><div id="scan-area"></div>`:`
   ${currentReview?`<p class="book-section-name"><a href="#reading-notes/${esc(currentReview.id)}">Notes on this section →</a></p>`:''}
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
 const isHome=!section||section==='home';
 document.body.classList.toggle('show-botanical-home',isHome);
 if(coverMenu)coverMenu.open=false;
 if(isHome){ $('#landing').hidden=false;$('#view').hidden=true;window.scrollTo(0,0);return; }
 if(section==='search')search(decode(arg),arg2);
 else if(section==='catalog'||section==='timeline')catalog(section,arg);
 else if(section==='az')category('all',true,arg,arg2);
 else if(section==='source-index')sourceIndex(decode(arg));
 else if(section==='plant-uses')useIndex(decode(arg));
 else if(section==='ailments')ailmentDesk(arg,decode(arg2));
 else if(section==='reading-trails')readingTrails();
 else if(section==='volume-guides')volumeGuide(arg,arg2,decode(arg3),{show,read:readLink,asset,esc,fetch:readJSON,label:id=>bookOf(id)?.renditionLabel||String(bookOf(id)?.year||id),scan:(id,page)=>bookOf(id)?.scans[page],exists:id=>topics.some(t=>t.id===id)});
 else if(section==='book-cards')bookCards(arg);
 else if(section==='reading-notes')readingNotes(arg);
 else if(section==='category'&&arg==='anatomy'){
 show('Human Anatomy','Explore the body by system, then read the original descriptions in the Archive.',anatomyAtlas(arg2,topics.filter(t=>t.category==='anatomy')));
 $('#view').querySelector('article')?.classList.add('paper-anatomy');
 }
 else if(section==='category')category(arg,false,arg2,arg3);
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
  if(core.topicIndex)topics=(await readJSON(core.topicIndex) as Topic[]).map(t=>({...t,category:({condition:'conditions',symptom:'conditions',symptoms:'conditions',ailment:'conditions',treatments:'preparations',botanical:'botanicals','medical history':'history'} as Record<string,string>)[t.category.toLowerCase()]||t.category.toLowerCase()}));
  [readingIndex,corrections,textCoverage,reviews]=await Promise.all([readJSON('reading-index.json').catch(()=>({})),readJSON('corrected-pages.json').catch(()=>({})),readJSON('text-coverage.json').catch(()=>({})),readJSON('reading-passes.json').catch(()=>[])]);
  data={...core,pages:[]};
  data.pilot.ocrParts=core.ocrParts;
 }
 const pilot={...data.pilot,id:pilotID,row:'B009',publisher:'Longley Brothers',pages:data.stats.pages,notes:'',sha256:'783167ba03ed3acf92bb1765ea53c5adb07b2938150b33e52723309bd21a95a4'};
 editions=[pilot,...starter];
 if(embedded)loaded.set(pilotID,Promise.resolve(data.pages));
 window.addEventListener('hashchange',route);route();
 }catch{show('Could not open the catalog','Open the self-contained preview or serve this build with the supplied launcher.','');}
})();
