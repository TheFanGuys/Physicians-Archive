type Book = {id:string;title:string;author:string;year:number;yearLabel?:string;publisher:string;contributor:string;source:string;notes:string;partialReason?:string};
type Section = { page:number;label:string };
const xml=(s:string)=>s.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd]/gu,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0;});
function zip(files:[string,string][]){
 const enc=new TextEncoder(), local:Uint8Array<ArrayBuffer>[]=[], central:Uint8Array<ArrayBuffer>[]=[];
 let size=0, directory=0;
 const header=(length:number,signature:number)=>{const bytes=new Uint8Array(length),view=new DataView(bytes.buffer);view.setUint32(0,signature,true);return [bytes,view] as const;};
 for(const [name,value] of files){
  const path=enc.encode(name),body=enc.encode(value);let checksum=0xffffffff;
  for(const ch of body)checksum=crcTable[(checksum^ch)&255]^(checksum>>>8);
  checksum=(checksum^0xffffffff)>>>0;
  const [l,lv]=header(30,0x04034b50),[c,cv]=header(46,0x02014b50);
  lv.setUint16(4,20,true);lv.setUint16(12,33,true);lv.setUint32(14,checksum,true);lv.setUint32(18,body.length,true);lv.setUint32(22,body.length,true);lv.setUint16(26,path.length,true);
  cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(14,33,true);cv.setUint32(16,checksum,true);cv.setUint32(20,body.length,true);cv.setUint32(24,body.length,true);cv.setUint16(28,path.length,true);cv.setUint32(42,size,true);
  local.push(l,path,body);central.push(c,path);size+=l.length+path.length+body.length;directory+=c.length+path.length;
 }
 const [end,e]=header(22,0x06054b50);
 e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,directory,true);e.setUint32(16,size,true);
 return new Blob([...local,...central,end],{type:'application/epub+zip'});
}
export function offlineBook(book:Book,pages:string[],contents:Section[],format:string){
 const edition=[book.author,book.yearLabel||String(book.year),book.publisher,book.contributor].filter(Boolean).join(' · ');
 const notes=['This file contains the Archive’s transcription of the available copy. Original page images are not included.',book.partialReason,book.notes].filter(Boolean).join(' ');
 if(format==='txt')return new Blob([book.title+'\n'+edition+'\n'+notes+'\n'+book.source+'\n\n',...pages.map((s,i)=>'['+(i+1)+']\n'+s+'\n\n')],{type:'text/plain;charset=utf-8'});
 const wrap=(title:string,html:string)=>`<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>${xml(title)}</title><style>body{line-height:1.6} .leaf{white-space:pre-wrap;overflow-wrap:anywhere} section{margin-bottom:2em} h2{font-size:1em}</style></head><body>${html}</body></html>`;
 const chunk=32, file=(p:number)=>'part-'+Math.floor((p-1)/chunk)+'.xhtml';
 const groups=Array.from({length:Math.ceil(pages.length/chunk)},(_,i)=>pages.slice(i*chunk,(i+1)*chunk));
 const intro=wrap(book.title,`<h1>${xml(book.title)}</h1><p>${xml(edition)}</p><p>${xml(notes)}</p><p><a href="${xml(book.source)}">Digitization record</a></p>`);
 const bookmarks=[{page:1,label:'Start of book'},...contents.filter(p=>p.page>1&&p.page<=pages.length)];
 const nav=wrap('Contents',`<nav epub:type="toc"><h1>Contents</h1><ol><li><a href="edition.xhtml">Edition note</a></li>${bookmarks.map(({page,label})=>`<li><a href="${file(page)}#p${page}">${xml(label)}</a></li>`).join('')}</ol></nav>`);
 return zip([['mimetype','application/epub+zip'],['META-INF/container.xml','<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'],
 ['book.opf',`<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">urn:physicians-archive:${xml(book.id)}</dc:identifier><dc:title>${xml(book.title)}</dc:title><dc:creator>${xml(book.author)}</dc:creator><dc:language>en</dc:language><meta property="dcterms:modified">2026-12-10T00:00:00Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="edition" href="edition.xhtml" media-type="application/xhtml+xml"/>${groups.map((_,i)=>`<item id="g${i}" href="part-${i}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine><itemref idref="edition"/>${groups.map((_,i)=>`<itemref idref="g${i}"/>`).join('')}</spine></package>`],
 ['edition.xhtml',intro],['nav.xhtml',nav],...groups.map((group,i):[string,string]=>[file(i*chunk+1),wrap(book.title,group.map((s,j)=>{const p=i*chunk+j+1;return `<section id="p${p}"><h2>Page ${p}</h2><div class="leaf">${xml(s||'No transcribed text on this page.')}</div></section>`;}).join(''))])]);
}
