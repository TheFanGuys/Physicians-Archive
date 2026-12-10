// Interactive original schematic. Coordinates denote orientation, not diagnostic landmarks.
const systems=[
 {id:'circulation',name:'Circulatory',full:'Circulatory system',number:'I',color:'#a14340',items:['heart-and-circulation','spleen'],text:'Follow blood from the heart to the lungs and through the body.'},
 {id:'respiration',name:'Respiratory',full:'Respiratory system',number:'II',color:'#2f6a69',items:['lungs','trachea-and-bronchi','larynx','epiglottis','diaphragm','pleura'],text:'Trace the airway into the lungs and see what moves when you breathe.'},
 {id:'digestion',name:'Digestive',full:'Digestive system',number:'III',color:'#87561d',items:['digestive-system','mouth-and-salivary-glands','esophagus','stomach','liver-and-bile','gallbladder','pancreas','small-intestine','large-intestine','lacteals','mesentery'],text:'Follow food through the digestive tract and explore the organs that support it.'},
 {id:'urinary',name:'Urinary',full:'Urinary system',number:'IV',color:'#644e76',items:['kidneys','ureters','bladder','urethra'],text:'Follow urine from the kidneys through the collecting tubes and the bladder.'},
 {id:'skeleton',name:'Bones & joints',full:'Bones and joints',number:'V',color:'#6d583b',items:['clavicle','ribs','femur','ligaments','still-fascia-in-history'],text:'Find the bones and supporting tissues described in the surgical and anatomy books.'}
] as const;
type AtlasTopic={id:string;title:string;summary:string;reference?:{meaning:string;kind:string}};
const esc=(x:string)=>x.replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]||s));
const route=(id:string)=>'#category/anatomy'+(id==='all'?'':'/'+id);
const entry=(id:string)=>'#entry/'+id;
const points=[
 ['trachea-and-bronchi','Airway','respiration',211,154,346,121,1],
 ['lungs','Lungs','respiration',153,197,64,166,0],
 ['heart-and-circulation','Heart','circulation',236,226,348,219,1],
 ['diaphragm','Diaphragm','respiration',294,254,371,276,1],
 ['liver-and-bile','Liver','digestion',158,279,65,258,0],
 ['stomach','Stomach','digestion',260,287,354,315,1],
 ['large-intestine','Large intestine','digestion',160,348,94,359,0],
 ['small-intestine','Small intestine','digestion',218,360,346,395,1]
] as const;
function diagram(active:string,topics:Map<string,AtlasTopic>){
 const dots=points.filter(p=>topics.has(p[0])).filter(p=>active==='all'||active===p[2]).map(([id,title,sys,x,y,u,v,r])=>{
  const dot=(r?u-7:u+7);
  return `<a class="atlas-landmark ${sys}" href="${entry(id)}" aria-label="${title}" tabindex="0">
   <path class="landmark-leader" d="M${x} ${y} L${r?u-21:u+21} ${v} H${dot}"/>
   <circle class="landmark-hit" cx="${x}" cy="${y}" r="14"/><circle class="landmark-point" cx="${x}" cy="${y}" r="3.5"/>
   <text x="${u}" y="${v+4}" text-anchor="${r?'start':'end'}">${title}</text>
  </a>`;
 }).join('');
 return `<figure class="atlas-plate" aria-labelledby="atlas-figure-description">
 <div class="atlas-plate-head"><span>HUMAN ANATOMY</span><span>PLATE I</span></div>
 <svg viewBox="0 0 450 468" xmlns="http://www.w3.org/2000/svg" role="group" aria-labelledby="atlas-figure-description">
  <defs>
   <pattern id="anatomy-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(39)"><line x1="0" y1="0" x2="0" y2="5" stroke="#51371c" stroke-opacity=".22" stroke-width=".85"/></pattern>
   <pattern id="anatomy-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#806946" stroke-opacity=".115" stroke-width=".65"/></pattern>
   <radialGradient id="anatomy-skin"><stop stop-color="#e9d8ad"/><stop offset="1" stop-color="#caaf7c"/></radialGradient>
   <linearGradient id="anatomy-lung"><stop stop-color="#5e9290"/><stop offset="1" stop-color="#7cad9c"/></linearGradient>
   <linearGradient id="anatomy-liver"><stop stop-color="#a27541"/><stop offset="1" stop-color="#ca9b60"/></linearGradient>
   <linearGradient id="anatomy-heart"><stop stop-color="#963938"/><stop offset="1" stop-color="#c16759"/></linearGradient>
   <path id="anatomy-body" d="M170 48C167 31 176 17 190 10C208 0 235 1 250 11C263 20 268 37 265 52L264 71C261 86 252 101 240 109L241 122C246 133 261 138 281 143L309 149C335 157 347 185 350 211L357 279L374 413L344 420L323 318L309 252L304 220C302 255 308 281 314 310C321 347 313 381 310 414L309 444L132 444L130 412C126 372 120 343 127 311C133 282 140 254 136 221L130 250L111 326L96 419L67 414L83 282L90 211C93 184 105 158 132 151L158 145C178 140 193 135 198 122L200 109C187 98 178 88 175 73Z"/>
  </defs>
  <rect x="15" y="11" width="420" height="441" fill="url(#anatomy-grid)"/>
  <path d="M225 7V451M19 233H432" stroke="#9d8561" opacity=".35" stroke-dasharray="3 6"/>
  <use href="#anatomy-body" fill="url(#anatomy-skin)" opacity=".57"/>
  <use href="#anatomy-body" fill="url(#anatomy-hatch)" opacity=".52" stroke="#7a6041" stroke-width="1.1"/>
  <g fill="none" stroke="#785e3c" opacity=".52" stroke-width="1.05">
   <path d="M184 53Q202 49 206 56M233 56Q244 47 256 52M221 52L215 75L223 76M204 89Q218 93 232 87M196 110Q220 119 243 109"/>
   <path d="M158 150Q183 160 205 154M236 154Q261 155 282 148M207 270C203 304 206 333 214 379M128 406Q174 418 199 444M311 406Q265 418 242 444"/>
   <path d="M128 180Q160 151 198 167M125 194Q162 165 199 179M124 211Q160 179 196 194M124 228Q157 197 195 209M124 245Q153 214 193 226M127 262Q154 230 194 242M238 167Q279 157 311 181M240 180Q284 169 314 197M243 194Q287 184 315 212M247 209Q287 201 315 228M249 223Q286 214 314 243M251 238Q284 230 309 259"/>
  </g>
  <g class="atlas-organ digestion ${active==='all'||active==='digestion'?'':'dimmed'}" stroke="#80591f" stroke-width="1.1" stroke-linejoin="round">
   <path fill="none" stroke="#906136" stroke-width="6" opacity=".72" d="M219 91C223 106 218 134 221 156C222 183 224 219 233 253L244 270"/>
   <path d="M128 269Q145 252 173 253C194 252 214 260 222 271Q209 286 187 292Q163 289 139 293Q126 287 128 269Z" fill="url(#anatomy-liver)"/>
   <path d="M132 272Q158 262 188 265Q203 264 214 272M183 257Q187 271 181 287" fill="none" opacity=".62"/>
   <path d="M238 262Q251 247 270 260C290 275 276 303 252 308C237 310 231 301 226 292Q207 294 211 287Q214 281 228 279Q239 276 238 262Z" fill="#cb9b67"/>
   <path d="M249 266Q270 264 272 277Q273 293 248 302M250 271Q263 273 263 284M164 315C157 309 145 316 146 333L144 376Q146 389 160 390L179 388Q193 408 216 407L219 421" fill="none" opacity=".5"/>
   <path d="M165 317Q182 309 211 315Q241 320 267 313Q283 312 284 329L279 377Q279 393 263 395Q239 395 226 414L222 430L210 429L210 411Q213 401 223 390Q233 382 250 381L263 378L268 332Q239 335 211 332Q180 326 163 333L163 369Q165 377 177 377L177 389Q149 391 147 373L146 333Q146 318 165 317Z" fill="#b48550"/>
   <path d="M178 341C180 334 212 335 224 339S253 336 256 348C259 360 231 356 212 354S177 355 177 365C177 374 198 368 213 372S257 369 255 380Q252 388 230 386Q219 385 207 391Q198 394 195 387Q193 379 174 378" fill="none" stroke-width="6.8" stroke="#c39a5f"/>
   <path d="M151 328L163 329M149 339L162 342M149 351L163 354M148 365L161 368M155 381L164 373M177 316L176 330M190 314L189 329M204 316L203 331M222 318L222 334M243 318L244 334M266 314L266 333M272 345L281 346M269 359L280 361M269 374L279 378M255 384L260 394" fill="none" opacity=".68"/>
  </g>
  <g class="atlas-organ respiration ${active==='all'||active==='respiration'?'':'dimmed'}" stroke="#406b65" stroke-width="1.2">
   <path d="M194 162C177 158 171 164 157 180C139 204 137 244 145 261C152 274 178 259 198 249C205 244 204 220 204 202Q203 165 194 162Z" fill="url(#anatomy-lung)"/>
   <path d="M242 164C258 158 272 166 287 190C301 211 305 243 299 264Q294 273 271 264Q259 260 247 253Q237 244 239 226C251 225 253 216 249 208C245 198 238 190 238 178Z" fill="url(#anatomy-lung)"/>
   <path d="M153 242Q171 221 198 213M151 249Q175 238 198 239M245 218Q269 220 294 239M148 253Q160 258 173 254M285 202L294 228" fill="none" opacity=".66"/>
   <path d="M209 115Q221 111 228 119L226 171Q225 176 231 180L254 194L249 201L218 184L190 201L183 192L208 177Z" fill="#a4b69a"/>
   <path d="M213 122L226 123M212 129L226 130M212 136L226 138M212 144L225 146M211 154L225 155M210 161L225 164M210 168L225 170M197 186L201 193M203 184L207 190M233 183L229 191M239 187L236 194M244 190L241 197" fill="none" opacity=".8"/>
   <path d="M145 265Q178 245 211 260Q245 240 299 263" fill="none" stroke="#30635b" stroke-width="2.3" stroke-dasharray="4 2"/>
  </g>
  <g class="atlas-organ circulation ${active==='all'||active==='circulation'?'':'dimmed'}" stroke="#743631" stroke-width="1.2" stroke-linecap="round">
   <path d="M215 201C205 184 209 172 230 168Q245 166 241 181L237 198" fill="none" stroke="#a65a4a" stroke-width="7"/>
   <path d="M232 177C239 163 239 152 237 144M228 172C229 160 227 151 220 143M222 172L215 155L202 147" fill="none" stroke="#a65a4a" stroke-width="2.7"/>
   <path d="M214 193C206 189 198 199 201 209L208 232C219 244 231 251 249 256C256 239 257 226 251 214Q243 201 230 197Q220 191 214 193Z" fill="url(#anatomy-heart)"/>
   <path d="M228 199Q221 215 231 227L246 250M221 214L211 214M229 225L239 220M234 232L245 228M243 245L250 242" fill="none" stroke="#773932"/>
  </g>
  ${dots}
  <path d="M15 436V450H29M421 450H435V436M15 25V11H29M421 11H435V25" fill="none" stroke="#ae8a4e" stroke-width="1.4"/>
 </svg>
 <figcaption id="atlas-figure-description">Front view · Select a label to open its reference card.</figcaption>
 </figure>`;
}
export function anatomyAtlas(selected:string,entries:AtlasTopic[]){
 const current=systems.find(s=>s.id===selected),active=current?.id||'all';
 const map=new Map(entries.map(x=>[x.id,x]));
 const groups=current?[current]:systems;
 const tabs=`<nav class="atlas-systems" aria-label="Body systems"><a href="${route('all')}"${active==='all'?' aria-current="page"':''}>Overview</a>${systems.map(s=>`<a href="${route(s.id)}"${active===s.id?' aria-current="page"':''}><span style="--system:${s.color}"></span>${s.name}</a>`).join('')}</nav>`;
 const guides=groups.map(s=>`<section class="atlas-guide" aria-labelledby="anatomy-group-${s.id}" style="--system:${s.color}">
  <div class="atlas-guide-heading"><span class="atlas-chapter">${s.number}</span><div><h2 id="anatomy-group-${s.id}"><a href="${route(s.id)}">${s.full}</a></h2><p>${s.text}</p></div></div>
  <div class="atlas-guide-topics">${s.items.filter(id=>map.has(id)).map(id=>{
   const t=map.get(id)!;
   return `<a href="${entry(id)}"><span>${esc(t.title)}</span><b aria-hidden="true">›</b></a>`;
  }).join('')}</div></section>`).join('');
 const textOnly=active==='urinary'||active==='skeleton';
 const grouped=new Set(systems.flatMap(x=>[...x.items]));
 const more=entries.filter(x=>!grouped.has(x.id as never));
 return `${tabs}<div class="${textOnly?'anatomy-list':'anatomy-spread'}">${textOnly?'':diagram(active,map)}<div class="atlas-guides">${guides}${active==='all'&&more.length?`<section class="atlas-other"><h2>Also in the Archive</h2>${more.map(t=>`<a href="${entry(t.id)}">${esc(t.title)}</a>`).join('')}</section>`:''}</div></div>${textOnly?'':'<p class="atlas-caption">Schematic for orientation. Historical illustrations and original passages are linked in the cards.</p>'}`;
}
