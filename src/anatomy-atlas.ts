import './anatomy-plates.css';

type Plate={id:string;title:string;alt:string;source:string;credit:string;license?:string;position?:string};
const commons=(name:string)=>'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(name);
const cc='https://creativecommons.org/licenses/by/3.0/';
const plates={
 frontispiece:{id:'frontispiece',title:'Muscles of the front of the human body',alt:'Whole-body engraved frontal study of exposed muscles, with three smaller studies of muscle shape and structure.',source:'https://wellcomecollection.org/works/snjcq395',credit:'Thomas Jefferys, c. 1763 · Wellcome Collection · Public domain'},
 heart:{id:'heart',title:'The heart from the front',alt:'Anterior heart showing the aortic arch, pulmonary trunk, superior and inferior vena cava, coronary vessels and apex.',source:commons('Blausen_0451_Heart_Anterior.png'),credit:'Blausen Medical Communications · CC BY 3.0',license:cc,position:'50% 50%'},
 arteries:{id:'arteries',title:'The major systemic arteries',alt:'Front view of the body with labeled major arteries from the head and arms down to the feet.',source:commons('2120_Major_Systemic_Artery.jpg'),credit:'OpenStax College · CC BY 3.0',license:cc},
 thorax:{id:'thorax',title:'Heart and lungs in the chest',alt:'Detailed anterior drawing of the lungs on either side of the heart, with large blood vessels above the heart.',source:commons('Gray970.png'),credit:'Gray’s Anatomy, plate 970 · Public domain',position:'50% 42%'},
 airways:{id:'airways',title:'Airways, lungs and diaphragm',alt:'Labeled figure tracing the airway from the nasal cavity through the larynx and trachea to the lungs, with the diaphragm below.',source:commons('2301_Major_Respiratory_Organs.jpg'),credit:'OpenStax College · CC BY 3.0',license:cc},
 peritoneum:{id:'peritoneum',title:'Abdominal organs in place',alt:'Detailed frontal dissection of the abdomen showing the liver, stomach, and greater omentum draped over the intestine.',source:commons('Sobo_1909_564.png'),credit:'Johannes Sobotta, atlas plate 564 · Public domain',position:'50% 40%'},
 digestive:{id:'digestive',title:'The digestive tract and supporting organs',alt:'Labeled illustration of the digestive tract from mouth to anus, including the liver, pancreas and gallbladder.',source:commons('2401_Components_of_the_Digestive_System.jpg'),credit:'OpenStax College · CC BY 3.0',license:cc},
 urinary:{id:'urinary',title:'Kidneys, ureters and bladder',alt:'Front view of the female urinary tract showing both kidneys, a cutaway kidney, the ureters, bladder and urethra.',source:commons('Urinary_(female).jpg'),credit:'National Cancer Institute, image 1777 · Public domain',position:'50% 60%'},
 skeleton:{id:'skeleton',title:'The skeleton from front and back',alt:'Anterior and posterior views of the complete skeleton, with axial and appendicular bones identified.',source:commons('701_Axial_Skeleton-01.jpg'),credit:'OpenStax College · CC BY 3.0',license:cc,position:'50% 45%'},
 ribcage:{id:'ribcage',title:'The rib cage and spine from the side',alt:'Lateral anatomical drawing of the ribs, thoracic and lumbar spine, scapula, and pelvis.',source:commons('Sobo_1909_35.png'),credit:'Johannes Sobotta, atlas plate 35 · Public domain'}
} satisfies Record<string,Plate>;
type System={id:string;name:string;full:string;number:string;color:string;items:string[];text:string;main:Plate;second?:Plate};
const systems:System[]=[
 {id:'circulation',name:'Circulation',full:'Heart & Blood Vessels',number:'I',color:'#8c3e36',items:['heart-and-circulation','spleen'],text:'Start with the heart, then trace the arterial branches through the body.',main:plates.heart,second:plates.arteries},
 {id:'respiration',name:'Breathing',full:'Lungs & Airways',number:'II',color:'#285d5d',items:['lungs','trachea-and-bronchi','larynx','epiglottis','diaphragm','pleura'],text:'See how the lungs sit beside the heart, then follow the airway from nose to lungs.',main:plates.thorax,second:plates.airways},
 {id:'digestion',name:'Digestion',full:'The Digestive System',number:'III',color:'#87561d',items:['digestive-system','mouth-and-salivary-glands','esophagus','stomach','liver-and-bile','gallbladder','pancreas','small-intestine','large-intestine','lacteals','mesentery'],text:'See the liver and stomach in place, then trace the digestive tract and its supporting organs.',main:plates.peritoneum,second:plates.digestive},
 {id:'urinary',name:'Urinary',full:'Kidneys & Urinary Tract',number:'IV',color:'#644e76',items:['kidneys','ureters','bladder','urethra'],text:'Follow the ureters from the kidneys to the bladder and locate the urethra.',main:plates.urinary},
 {id:'skeleton',name:'Skeleton',full:'Bones & Joints',number:'V',color:'#6d583b',items:['clavicle','ribs','femur','ligaments','still-fascia-in-history'],text:'Explore front, back, and side views of the framework that supports the body.',main:plates.skeleton,second:plates.ribcage}
];
type AtlasTopic={id:string;title:string;summary:string;reference?:{meaning:string;kind:string}};
const esc=(x:string)=>x.replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]||s));
const route=(id:string)=>'#category/anatomy'+(id==='all'?'':'/'+id);
const entry=(id:string)=>'#entry/'+id;
const src=(p:Plate)=>'./assets/anatomy/'+p.id+'.webp';
function figure(p:Plate,label:string,prioritize=false){
 return `<figure class="atlas-plate atlas-source-plate">
 <div class="atlas-plate-head"><span>${esc(label)}</span><a href="${src(p)}" target="_blank" rel="noopener" aria-label="Enlarge ${esc(p.title)} (opens in new tab)">Enlarge ↗</a></div>
 <a class="atlas-image-link" href="${src(p)}" target="_blank" rel="noopener" aria-label="Enlarge ${esc(p.title)} (opens in new tab)"><img src="${src(p)}" alt="${esc(p.alt)}" ${prioritize?'fetchpriority="high"':'loading="lazy"'} decoding="async"></a>
 <figcaption><strong>${esc(p.title)}</strong><span><a href="${esc(p.source)}" target="_blank" rel="noopener noreferrer">Source</a> · ${esc(p.credit)}${p.license?` · <a href="${p.license}" target="_blank" rel="noopener noreferrer">License</a>`:''}</span></figcaption>
 </figure>`;
}
function renderGuide(s:System,map:Map<string,AtlasTopic>){
 const guides=s.items.map(id=>map.get(id)).filter((t):t is AtlasTopic=>!!t);
 return `<section class="atlas-guide atlas-source-guide" style="--system:${s.color}" aria-labelledby="anatomy-guide-title">
 <div class="atlas-guide-heading"><span class="atlas-chapter">${s.number}</span><div><h2 id="anatomy-guide-title">${s.full}</h2><p>${s.text}</p></div></div>
 <div class="atlas-guide-topics">${guides.map(t=>`<a href="${entry(t.id)}"><span>${esc(t.title)}</span><b aria-hidden="true">›</b></a>`).join('')}</div></section>`;
}
export function anatomyAtlas(selected:string,entries:AtlasTopic[]){
 const current=systems.find(s=>s.id===selected),active=current?.id||'all';
 const map=new Map(entries.map(x=>[x.id,x]));
 const tabs=`<nav class="atlas-systems" aria-label="Body systems"><a href="${route('all')}"${active==='all'?' aria-current="page"':''}>Overview</a>${systems.map(s=>`<a href="${route(s.id)}"${active===s.id?' aria-current="page"':''}><span style="--system:${s.color}"></span>${s.name}</a>`).join('')}</nav>`;
 const grouped=new Set(systems.flatMap(s=>s.items));
 const more=entries.filter(t=>!grouped.has(t.id));
 return current?`${tabs}<div class="atlas-selected">${figure(current.main,'PLATE '+current.number+' · ANATOMICAL STUDY',true)}${renderGuide(current,map)}${current.second?`<div class="atlas-comparison">${figure(current.second,'PLATE '+current.number+' · COMPARISON')}</div>`:''}</div>`:`${tabs}
 <div class="atlas-introduction">
 ${figure(plates.frontispiece,'FRONTISPIECE · PRINT ROOM',true)}
 <div class="atlas-chapters"><div class="atlas-section-heading"><span>THE ANATOMICAL ATLAS</span><h2>Browse by body system</h2><p>Open a system to enlarge its plates and look up the structures in the encyclopedia.</p></div>
 ${systems.map(s=>`<a class="atlas-system-tile" href="${route(s.id)}" style="--system:${s.color}"><img loading="lazy" decoding="async" src="${src(s.main)}" alt="" style="object-position:${s.main.position||'center'}"><div><span>PLATE ${s.number} · ${s.items.filter(id=>map.has(id)).length} REFERENCES</span><h3>${s.full}</h3></div><b aria-hidden="true">›</b></a>`).join('')}
 ${more.length?`<section class="atlas-other"><h2>More anatomy references</h2>${more.map(t=>`<a href="${entry(t.id)}">${esc(t.title)}</a>`).join('')}</section>`:''}
 </div></div>`;
}
const referencePlates:Record<string,Plate>={
 'heart-and-circulation':plates.heart,
 lungs:plates.thorax,'trachea-and-bronchi':plates.airways,larynx:plates.airways,diaphragm:plates.airways,
 'digestive-system':plates.digestive,'mouth-and-salivary-glands':plates.digestive,esophagus:plates.digestive,stomach:plates.peritoneum,'liver-and-bile':plates.peritoneum,gallbladder:plates.digestive,pancreas:plates.digestive,'small-intestine':plates.digestive,'large-intestine':plates.digestive,
 kidneys:plates.urinary,ureters:plates.urinary,bladder:plates.urinary,urethra:plates.urinary,
 clavicle:plates.skeleton,ribs:plates.ribcage,femur:plates.skeleton
};
export function anatomyReferencePlate(id:string){
 const plate=referencePlates[id];
 return plate?`<div class="atlas-inline-plate">${figure(plate,'ANATOMICAL PLATE')}</div>`:'';
}
