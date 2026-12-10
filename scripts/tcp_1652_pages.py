"""Align EEBO–TCP A35365's Huntington transcription to Wellcome's 1652 facsimile."""
from pathlib import Path
from collections import Counter
import hashlib,re,xml.etree.ElementTree as ET

TCP_URL='https://github.com/textcreationpartnership/A35365/blob/master/A35365.xml'
TCP_SHA='bff4bd8569c5417e1fead6cc4c06b6e0be5b27eaf93295481feccaf524ee9acb'
NS='{http://www.tei-c.org/ns/1.0}'
def aligned_text(path: Path, raw: list[str]):
    payload=path.read_bytes()
    assert hashlib.sha256(payload).hexdigest()==TCP_SHA
    assert b'creativecommons.org/publicdomain/zero/1.0/' in payload and b'Reproduction of original in the Huntington Library' in payload
    root=ET.fromstring(payload)
    leaves=[];parts=[]
    def walk(el):
        if el.tag==NS+'pb':
            leaves.append(''.join(parts));parts.clear()
        if el.tag in {NS+k for k in ('p','head','row','item')}:parts.append('\n\n')
        if el.tag==NS+'cell':parts.append(' ')
        if el.tag==NS+'g':parts.append({'char:EOLhyphen':'','char:tridot':' … '}.get(el.get('ref'),'[illegible]'))
        elif el.tag==NS+'gap':parts.append('[illegible]')
        elif el.text:parts.append(el.text)
        for c in el:
            walk(c)
            if c.tail:parts.append(c.tail)
    walk(root.find(NS+'text'));leaves.append(''.join(parts))
    assert not leaves[0].strip() and len(leaves)==181 and len(raw)==206
    leaves=leaves[1:]
    def normal(s):return '\n\n'.join(z for v in re.split(r'\n\s*\n',s) if (z:=' '.join(v.split())))
    leaves=[normal(x) for x in leaves]
    def words(s):return set(re.findall('[a-z]{3,}',s.lower().replace('ſ','s').replace('f','s')))
    raw_words=list(map(words,raw))
    # A single fixed offset works even across duplicated and misprinted page numbers.
    # Check each substantive leaf against its local neighbors, not the printed numeral.
    aligned=['']*len(raw)
    for i,page in enumerate(leaves[:178]):
        target=i+17
        if len(page)>60:
            ref=words(page)
            score=lambda j:len(ref&raw_words[j])/(1+len(ref|raw_words[j]))
            assert max(range(target-4,target+4),key=score)==target,(i,target)
        aligned[target]=page
    assert 'Adders Tongue' in aligned[32] and 'ALPHABETICAL CATALOGUE' in aligned[191]
    return aligned
