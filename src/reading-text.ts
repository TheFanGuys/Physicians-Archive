/** A reversible display pass. Raw source text remains available in the reader. */
type Block={type:'heading'|'text';text:string};
const squash=(s:string)=>s.replace(/[\t \u00a0]+/g,' ').trim();
const stripMarks=(s:string)=>s.replace(/[\u00ad\u200b]/g,'').replace(/\ufb01/g,'fi').replace(/\ufb02/g,'fl');
const roman='[IVXLCDM]{1,7}';
const numeral=new RegExp('^(?:[0-9]{1,4}|'+roman+')\\.?$','i');
const isHeading=(s:string)=>s.length<=85&&/[A-Z]{2}/.test(s)&&!/[a-z]/.test(s)&&!/[!?;,]/.test(s)&&s.split(/\s+/).length<=11;
const letters=(s:string)=>(s.match(/[\p{L}\p{N}]/gu)||[]).length;
function trimPageFurniture(line:string,edge:boolean){
 if(!edge)return line;
 if(numeral.test(line)||(/^\(.+\)$/.test(line)&&numeral.test(line.slice(1,-1))))return '';
 const m=line.match(/^(?:([\d]{1,4})\s+(.+)|(.+?)\s+([\d]{1,4}))$/);
 const value=m&&(m[2]||m[3]);
 if(value&&isHeading(value))return '';
 if(/^\s*(?:(?:[ivxlcdm]{1,7})\.?\s+)?PREFACE\.?(?:\s+(?:[ivxlcdm]{1,7}|\d{1,3})\.?)?$/i.test(line)&&line!=='PREFACE.')return '';
 return line;
}
const safeWordJoins=/\b(?:self|half|well|by|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|one|two|three|four|five|six|seven|eight|nine)-$/i;
export function readingBlocks(raw:string):Block[]{
 const lines=stripMarks(raw).replace(/\r\n?/g,'\n').split('\n');
 const nonEmpty=lines.map((s,i)=>s.trim()?i:-1).filter(i=>i!==-1);
 const first=nonEmpty[0],last=nonEmpty.at(-1);
 const blocks:Block[]=[]; let buffer='',prev='',previousEnd=-1;
 let indentation=lines.map(x=>x.match(/^ +/)?.[0].length||0).filter((n,i)=>lines[i].trim()&&n<28).sort((a,b)=>a-b);
 const defaultIndent=indentation[Math.floor(indentation.length*.23)]||0;
 function emit(){if(buffer.trim())blocks.push({type:'text',text:buffer.trim()});buffer='';prev='';previousEnd=-1;}
 for(let i=0;i<lines.length;i++){
  if(!lines[i].trim())continue;
  let line=trimPageFurniture(squash(lines[i]),i===first||i===last);
  if(!line)continue;
  if(line.length<=3&&letters(line)===0)continue;
  if(isHeading(line)){emit();blocks.push({type:'heading',text:line});continue;}
  const indent=lines[i].match(/^ +/)?.[0].length||0;
  if(buffer&&(i-previousEnd>=2||(indent>=defaultIndent+3&&indent<28&&/[.!?;:”’"]$/.test(prev))||(/[.!?][”’"]?$/.test(prev)&&prev.length<47&&buffer.length>130)))emit();
  if(!buffer)buffer=line;
  else if(/[\p{L}]{2,}[-‐]$/u.test(buffer)&&/^[a-z]/.test(line))buffer=(safeWordJoins.test(buffer)?buffer:buffer.slice(0,-1))+line;
  else buffer+=' '+line;
  prev=line;previousEnd=i;
 }
 emit();return blocks;
}
export function searchableText(raw:string){return readingBlocks(raw).map(b=>b.text).join(' ');}
