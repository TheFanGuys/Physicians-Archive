#!/usr/bin/env python3
"""Merge the reviewed atlas notes and new botanical studies without replacing existing records."""
import json,sys
from pathlib import Path
from PIL import Image
src=Path(sys.argv[1])
store=Path('public/data/topics.json')
notes={x['id']:x for x in json.loads(store.read_text())}
new=json.loads(Path('data/anatomy-atlas-notes.json').read_text())
for x in new: notes[x['id']]=x
def ref(book,page,label):return dict(book=book,page=page,label=label)
def add(id,title,cat,summary,refs):
 notes[id]=dict(id=id,title=title,category=cat,summary=summary,refs=refs)
add('scudder-specific-medication','Scudder’s “specific medication”','conditions','Scudder treated a named illness as a collection of distinct changes rather than a single target. Compare his opening theory with the later discussion of what a symptom did and did not tell him. This records a historical system of reasoning, not an account of present-day practice.',[ref('scudder-1870',15,'Opening theory'),ref('scudder-1870',19,'When a symptom mattered to Scudder')])
add('scudder-office-pharmacy','The nineteenth-century office pharmacy','preparations','Scudder saw knowing how preparations were made as part of a physician’s education. He described the equipment for a small office pharmacy and treated neatness as a sign of skilled work.',[ref('scudder-1870',41,'Opening of Office Pharmacy'),ref('scudder-1870',42,'Equipment and arrangement')])
add('still-anatomy-and-art','Andrew Taylor Still: Anatomy as a working picture','physicians','Still compares studying anatomy to an artist carrying a picture in mind. His preface and opening chapter explain that he is setting out his own organizing principles, not compiling a conventional anatomy textbook.',[ref('still-1899',14,'Still’s preface'),ref('still-1899',15,'Purpose of the book'),ref('still-1899',24,'The comparison with an artist')])
add('still-fascia-in-history','Fascia in Still’s 1899 book','anatomy','Still gave the connective tissues that surround and divide structures their own chapter. The historical value of this chapter is in how prominently he placed fascia in his system. His broader claims about disease are not established anatomical findings.',[ref('still-1899',172,'Still’s chapter on fascia'),ref('still-1899',174,'Continuation of the chapter')])
names=[
 ('bigelow-bloodroot','bloodroot','Bloodroot','Sanguinaria canadensis','A spring woodland wildflower with a single white blossom on a leafless stalk, a broad rounded and lobed leaf, and an underground stem that contains red sap.',['bigelow-winter-green','buckbean-plate'],'White bloodroot flower, rounded lobed leaf, and reddish rhizome.'),
 ('bigelow-winter-green','pipsissewa','Pipsissewa','Chimaphila umbellata','A low woodland evergreen with rings of leathery, sharply toothed leaves and a cluster of five-petaled pink flowers. Bigelow called it winter green under the older name Pyrola umbellata.',['bigelow-bloodroot','hemlock-spruce'],'Pipsissewa with tiered rings of leathery leaves and small pink blossoms.'),
 ('hemlock-spruce','eastern-hemlock','Eastern hemlock','Tsuga canadensis','A conifer with short, flat needles arranged in sprays and small cones hanging from its branchlets. The older name Abies canadensis in King’s dispensatory refers to this tree, not poison hemlock.',['bigelow-winter-green','bigelow-bloodroot'],'Eastern hemlock branch with flat needles and small hanging cones.')
]
for id,stem,name,latin,text,related,alt in names:
 rel=f'assets/botanicals/{stem}.webp'
 im=Image.open(src/(stem+'.png')).convert('RGB')
 assert im.size==(1024,1536),im.size
 path=Path('public')/rel;path.parent.mkdir(parents=True,exist_ok=True)
 im.save(path,'WEBP',quality=80,method=6)
 notes[id]['botanical']=dict(name=name,latin=latin,art=rel,identification=text,related=related,alt=alt)
def upgrade(id,n,label,extra):
 t=notes[id]
 if not any(x['book']=='scudder-1870' for x in t['refs']):t['refs']+=[ref('scudder-1870',n,label)];t['summary']+=' '+extra
upgrade('hemlock-spruce',60,'Scudder’s Abies canadensis heading','Scudder’s 1870 entry shortens the common name to hemlock. The longer name in the other sources helps distinguish the tree from unrelated plants with the same name.')
upgrade('bigelow-winter-green',107,'Scudder’s pipsissewa heading','Scudder filed pipsissewa under Chimaphilla umbellata, with two l’s in the printed genus name. Bigelow used the older Pyrola heading. Both names matter when searching the books.')
def compare(id,n,label,extra):
 t=notes[id]
 if not any(x['book']=='rafinesque-1828' for x in t['refs']):
  t['refs']+=[ref('rafinesque-1828',n,label)]
  t['summary']+=' '+extra
compare('bigelow-winter-green',407,'Rafinesque’s subdivision of Pyrola','Rafinesque placed Chimaphila inside Pyrola, offering a third comparison for the plant’s names.')
compare('bigelow-bloodroot',414,'Rafinesque’s Bloodroot entry','Rafinesque gives the names and distinguishing botanical characters in Volume II and illustrates bloodroot in plate 83.')
compare('buckbean-plate',370,'Rafinesque’s buckbean entry','Compare Bigelow with the later entry headed Menyanthes verna in Rafinesque’s Medical Flora.')
for slug,pic,label in [('bigelow-bloodroot',643,'Rafinesque’s bloodroot plate (No. 83)'),('buckbean-plate',623,'Rafinesque’s buckbean plate (No. 63)')]:
 t=notes[slug]
 if not any(x['page']==pic and x['book']=='rafinesque-1828' for x in t['refs']):
  t['refs']+=[dict(ref('rafinesque-1828',pic,label),view='plate')]
 if slug=='bigelow-bloodroot': t['plate']=ref('rafinesque-1828',pic,label)
add('rafinesque-illustrated-handbook','Rafinesque: An illustrated handbook for readers','botanicals','Rafinesque compares medical botany books with and without figures. He praises different strengths in Bigelow and Barton, then argues that the cost of publishing illustrated books limits who can use them. In Volume II he explains why he shifted toward a lexicon of plants instead of repeating the first volume’s approach.',[ref('rafinesque-1828',11,'Rafinesque compares earlier botanical books'),ref('rafinesque-1828',12,'The cost of publishing botanical figures'),ref('rafinesque-1828',339,'What Rafinesque changed in Volume II'),ref('rafinesque-1828',340,'The plan for a lexicon of medical plants')])
s=json.dumps(list(notes.values()),ensure_ascii=False,separators=(',',':'))+'\n'
store.write_text(s)
Path('data/reading-notes.json').write_text(s)
print(len(notes),'notes;',sum('botanical' in t for t in notes.values()),'illustrated plants;',sum(t['category']=='anatomy' for t in notes.values()),'anatomy entries')
