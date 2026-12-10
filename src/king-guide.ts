type Entry={book:string;page:number;printed:number;latin:string;title:string;letter:string;entryId?:string;aliases?:string;note?:string;platePage?:number};
type Desk={show:(title:string,details:string,html:string)=>void;read:(id:string,p:number,q?:string,mode?:'scan')=>string;esc:(v:unknown)=>string;fetch:(p:string)=>Promise<any>;exists:(id:string)=>boolean};
let cache:Promise<Entry[]>|undefined;
const normal=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/æ/g,'ae').replace(/œ/g,'oe').replace(/[-–—]/g,' ').replace(/\s+/g,' ').trim();
export async function kingGuide(filter:string,query:string,a:Desk){
 const current=location.hash,title='King’s American Dispensatory';
 const desc='Search the 1905 edition by its original headword or common name. Each result opens the page where the entry begins.';
 const {show,esc,read}=a;
 show(title,desc,'<p role="status">Opening the dispensatory guide…</p>');
 let entries:Entry[];
 try{entries=await (cache??=a.fetch('king-guide.json').catch(e=>{cache=undefined;throw e}));}
 catch{if(location.hash===current)show(title,desc,'<p>The guide didn’t load. <a href="#volume-guides">Back to guides</a>.</p>');return;}
 if(location.hash!==current)return;
 const parts=(filter||'all-all-1').split('-'), vol=parts[0]==='i'||parts[0]==='ii'?parts[0]:'all';
 const letter=/^[A-Z]$/.test(parts[1]||'')?parts[1]:'all';
 const queryWords=normal(query).split(' ').filter(Boolean);
 const volumeRows=entries.filter(x=>vol==='all'||x.book.endsWith(vol==='i'?'v1':'v2'));
 const named=volumeRows.filter(x=>queryWords.every(y=>normal([x.latin,x.title,x.aliases,x.note].filter(Boolean).join(' ')).includes(y)));
 const rows=named.filter(x=>letter==='all'||x.letter===letter);
 const per=24, last=Math.max(1,Math.ceil(rows.length/per)),page=Math.max(1,Math.min(last,parseInt(parts[2],10)||1));
 const target=(v=vol,l=letter,p=1,q=query)=>`#volume-guides/king/${v}-${l}-${p}${q?'/'+encodeURIComponent(q):''}`;
 const tab=(v:string,l:string,active:boolean)=>`<a href="${target(v,'all')}"${active?' aria-current="page"':''}>${l}</a>`;
 const activeLetters=new Set(named.map(x=>x.letter));
 const range=[...new Set([1,page-1,page,page+1,last])].filter(p=>p>0&&p<=last).sort((a,b)=>a-b);
 const rowHTML=rows.slice((page-1)*per,page*per).map(x=>`<li><div><small>${x.book.endsWith('v1')?'Volume I':'Volume II'} · Archive page ${x.page}</small><h2><a href="${read(x.book,x.page)}">${esc(x.title)}</a></h2><p><em>${esc(x.latin)}</em>${x.note?' · '+esc(x.note):''}</p>${x.entryId&&a.exists(x.entryId)?`<a href="#entry/${esc(x.entryId)}">Encyclopedia card</a>`:''}${x.platePage?`<a class="king-figure-link" href="${read(x.book,x.platePage,'','scan')}">Original illustration</a>`:''}</div><a href="${read(x.book,x.page)}">Read entry →</a></li>`).join('');
 show(title,desc,`<a class="stack-back" href="#volume-guides">‹ All whole-book guides</a>
 <form id="king-search" class="archive-query" role="search"><input type="search" value="${esc(query)}" aria-label="Search Dispensatory headwords" placeholder="Try ginger, peppermint, or flax"><button>Find</button></form>
 <nav class="reference-tabs" aria-label="Filter by volume">${tab('all','Both volumes',vol==='all')}${tab('i','Volume I',vol==='i')}${tab('ii','Volume II',vol==='ii')}</nav>
 <nav class="index-alphabet" aria-label="Latin headword initial"><a href="${target(vol,'all')}"${letter==='all'?' aria-current="page"':''}>All</a>${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l=>activeLetters.has(l)?`<a href="${target(vol,l)}"${l===letter?' aria-current="page"':''}>${l}</a>`:`<span>${l}</span>`).join('')}</nav>
 ${!query&&letter==='all'&&page===1&&vol==='all'?`<div class="king-seeds"><b>Try a lookup</b> ${['Ginger','Peppermint','Flax','Witch hazel','Dandelion'].map(t=>`<a href="${target('all','all',1,t.toLowerCase())}">${t}</a>`).join('')}</div>`:''}
 <p class="shelf-count">${rows.length?(page-1)*per+1+'–'+Math.min(page*per,rows.length)+' of ':''}${rows.length} matched headwords · Alphabetical by the original heading</p>
 ${rows.length?`<div class="guide-contents king-contents"><ul>${rowHTML}</ul></div>`:`<p>No entries match. Try the Latin name, a different spelling, or <a href="#search/${encodeURIComponent(query)}/text">search within the books</a>.</p>`}
 ${last>1?`<nav class="index-pagination" aria-label="Result pages">${page>1?`<a href="${target(vol,letter,page-1)}">‹ Previous</a>`:''}${range.map((p,i)=>`${i&&p-range[i-1]>1?'<span>…</span>':''}<a href="${target(vol,letter,p)}"${page===p?' aria-current="page"':''}>${p}</a>`).join('')}${page<last?`<a href="${target(vol,letter,page+1)}">Next ›</a>`:''}</nav>`:''}
 <details class="volume-audit"><summary>Sources and coverage</summary><p>${entries.length} guide headwords matched to their entry pages in the two 1905 copies. The printed general index is broader; use the original indexes or full-book search for terms not listed here.</p><div class="tools"><a href="${read('king-1905-v1',7,'','scan')}">Volume I title page</a><a href="${read('king-1905-v2',7,'','scan')}">Volume II title page</a><a href="${read('king-1905-v1',921)}">Original general index I</a><a href="${read('king-1905-v2',1283)}">Original general index II</a></div></details>`);
 const f=document.querySelector<HTMLFormElement>('#king-search')!;f.onsubmit=e=>{e.preventDefault();location.hash=target(vol,'all',1,f.querySelector('input')!.value.trim());};
}
