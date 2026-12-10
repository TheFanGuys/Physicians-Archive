import {kingGuide} from './king-guide';
import './volume-guides.css';
type Item={book:string;page:number;title:string;plateNumber?:number;platePage?:number;latin?:string;note?:string;group?:string;entryId?:string;number?:number};
type GuideData={bigelow:Item[];trall:Item[];recipes?:Item[]};
type Bindings={show:(title:string,details:string,html:string)=>void;read:(id:string,p:number,q?:string,mode?:'scan')=>string;asset:(p:string)=>string;esc:(v:unknown)=>string;fetch:(p:string)=>Promise<any>;label:(id:string)=>string;scan:(id:string,p:number)=>string|undefined;exists:(id:string)=>boolean};
const info={
 king:{title:'King’s American Dispensatory',date:'1905 · Two volumes',desc:'A searchable register of historical plant, pharmacy, and trade names, linked to the original entry pages.',art:'assets/books/king-1905-v1/7.jpg',books:['king-1905-v1','king-1905-v2'],pages:2312},
 bigelow:{title:'Bigelow’s American Medical Botany',date:'1817–1820 · Three volumes',desc:'The complete illustrated plant series. Compare the engravings, read the original chapters, and follow the encyclopedia cards.',art:'assets/books/bigelow-1817-v1/74.webp',books:['bigelow-1817-v1','bigelow-1818-v2','bigelow-1820-v3'],pages:632},
 trall:{title:'Trall’s New Hydropathic Cook-Book',date:'1854 · One volume',desc:'From food theory and illustrated digestion to breads, puddings, market produce, and tools of the nineteenth-century kitchen.',art:'assets/books/trall-1854/42.webp',books:['trall-1854'],pages:248}
};
export const guideForBook=(id:string)=>info.bigelow.books.includes(id)?'bigelow':info.trall.books.includes(id)?'trall':info.king.books.includes(id)?'king':'';
let cache:Promise<GuideData>|undefined;
const simple=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
export async function volumeGuide(route:string,filter:string,query:string,a:Bindings){
 if(route==='king')return kingGuide(filter,query,a);
 const name=route==='bigelow'||route==='trall'?route:null,current=location.hash;
 const {show,read,esc,asset}=a;
 if(!name){
  show('Whole-Book Guides','Browse complete works by subject, plate, or recipe. Each entry leads to the original page.',
   Object.entries(info).map(([id,g])=>`<article class="volume-banner"><img loading="lazy" src="${esc(asset(g.art))}" alt=""><div><small>${esc(g.date)}</small><h2>${esc(g.title)}</h2><p>${esc(g.desc)}</p><a href="#volume-guides/${id}">Open guide →</a></div></article>`).join(''));return;
 }
 const g=info[name];
 show(g.title,g.desc,'<p role="status">Opening the guide…</p>');
 let data:GuideData;
 try {data=await (cache??=a.fetch('volume-guides.json').catch(e=>{cache=undefined;throw e}));}
 catch{if(current===location.hash)show(g.title,g.desc,'<p>The guide didn’t load. <a href="#volume-guides">Return to guides</a>.</p>');return;}
 if(current!==location.hash)return;
 const recipes=name==='trall'&&filter==='recipes';
 const volume=name==='bigelow'&&filter!=='all'?(parseInt(filter,10)||1):0;
 const available=recipes?data.recipes||[]:data[name];
 const q=simple(query);
 const results=available.filter(x=>(!volume||x.book===g.books[volume-1])&&(!q||simple([x.title,x.latin,x.note,x.group,x.number&&('no. '+x.number),x.plateNumber&&('plate '+x.plateNumber)].filter(Boolean).join(' ')).includes(q)));
 const tab=(v:string,label:string,active:boolean)=>`<a href="#volume-guides/${name}/${v}${query?'/'+encodeURIComponent(query):''}"${active?' aria-current="page"':''}>${label}</a>`;
 const inlineLink=(x:Item,label:string)=>x.entryId&&a.exists(x.entryId)?`<a href="#entry/${esc(x.entryId)}">${label}</a>`:'';
 const grid=name==='bigelow'?`<div class="guide-grid">${results.map(x=>{
  const plate=a.scan(x.book,x.platePage||0);
  return `<article class="guide-plate">${plate?`<a class="guide-image" href="${read(x.book,x.platePage!,'','scan')}" aria-label="Enlarge ${esc(x.title)}"><img loading="lazy" src="${esc(asset(plate))}" alt="${esc(x.title)}, Bigelow’s Plate ${x.plateNumber}"></a>`:''}<small>Plate ${x.plateNumber} · Volume ${g.books.indexOf(x.book)+1}</small><h2>${esc(x.title)}</h2><p><em>${esc(x.latin)}</em></p><nav><a href="${read(x.book,x.page)}">Read chapter →</a>${inlineLink(x,'Plant card')}</nav></article>`;
 }).join('')}</div>`:`<div class="guide-contents">${[...new Set(results.map(x=>x.group))].map(group=>{
  const same=results.filter(x=>x.group===group);
  return `<details ${group===results[0]?.group||query?'open':''}><summary>${esc(group)} · ${same.length} entries</summary><ul>${same.map(x=>`<li><div><h2><a href="${read(x.book,x.page)}">${x.number?'No. '+x.number+' · ':''}${esc(x.title)}</a></h2>${x.note?`<p>${esc(x.note)}</p>`:''}${inlineLink(x,'Encyclopedia card')}</div><a href="${read(x.book,x.page)}">Page ${x.page} →</a></li>`).join('')}</ul></details>`;
 }).join('')}</div>`;
 show(g.title,g.desc,`<a class="stack-back" href="#volume-guides">‹ All whole-book guides</a>
 <form id="guide-search" class="archive-query" role="search"><input type="search" value="${esc(query)}" aria-label="Find in this guide" placeholder="${name==='bigelow'?'Find a plant or plate number':'Find a chapter, topic, or recipe'}"><button>Find</button></form>
 <nav class="reference-tabs" aria-label="Guide sections">${name==='bigelow'?[tab('1','Volume I',volume===1),tab('2','Volume II',volume===2),tab('3','Volume III',volume===3),tab('all','All 3 volumes',!volume)].join(''):data.recipes?.length?tab('all','Topics & chapters',!recipes)+tab('recipes','Numbered entries',recipes):''}</nav>
 <p class="shelf-count">${results.length} ${name==='bigelow'?'plant chapters':recipes?'numbered entries':'source entries'} · ${g.pages} digital pages in the source</p>
 ${results.length?grid:'<p>No guide entries match that search.</p>'}
 <details class="volume-audit"><summary>Guide coverage</summary><p>${name==='bigelow'?'All 60 chapter openings and color plates are matched to the three facsimiles. Names follow the historical work.':'The guide follows all 16 chapters and the original book’s contents and index.'} This is an editorial guide to the source, not a line-by-line proofread edition.</p><div class="tools">${g.books.map(id=>`<a href="#book-cards/${id}">${esc(a.label(id))} · text coverage</a>`).join('')}</div></details>`);
 const f=document.querySelector<HTMLFormElement>('#guide-search')!;
 f.onsubmit=e=>{e.preventDefault();const value=f.querySelector('input')!.value.trim();location.hash=`#volume-guides/${name}/${recipes?'recipes':value?'all':filter||'all'}/${encodeURIComponent(value)}`;};
}
