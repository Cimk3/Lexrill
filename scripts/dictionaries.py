"""Generate static word lists from the ordinary ECDICT CSV, see README.md."""
from pathlib import Path
import re, csv, json, hashlib

root=Path(__file__).resolve().parents[1]
out=root/'public/data'
src=root/'scripts'
raw=root/'.cache/ecdict.csv'
assert hashlib.sha256(raw.read_bytes()).hexdigest()=='d1ecbdf9ee2b920afb6f430ca6b6bb9f559588cf0dff86e04bd255f9390843cc'
version='39cfb96-1'
metadata=[]
terms=set()
def write(name, title, rows, count, source, kind='word'):
    assert len({r['id'] for r in rows})==len(rows)
    terms.update(r['text'] for r in rows if kind=='word')
    data=dict(id=name,name=title,kind=kind,source=source,version=version,count=len(rows))
    data['sources']='SOURCES.md'
    data['license']='MIT (ECDICT) + Lexrill project content' if kind=='word' else 'Lexrill project content'
    metadata.append(data)
    save(name,dict(**data,entries=rows))
    print(name,count,'selected',len(rows),'excluded',count-len(rows),flush=True)

def save(name,data):
    (out/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
def entry(w,ph,pos,meaning,prefix='w'):
    return dict(id=prefix+':'+w,text=w,phonetic=ph,pos=pos,meaning=meaning)
daily=(src/'daily.txt').read_text(encoding='utf8').split()
tech={}
for line in (src/'tech.txt').read_text(encoding='utf8').splitlines():
    pos,*tokens=line.split()
    for token in tokens:
        word,meaning=re.fullmatch(r'([a-z]+)(.+)',token).groups()
        tech.setdefault(word,(pos,meaning))
exam={name:{} for name in ('cet4','cet6','ky')}
counts={name:set() for name in exam}
vocabulary={}
phs={}
frequencies={}
priority='journey discover breeze memory explore bright travel quiet window listen spring garden beyond gentle future moment dream begin story keyboard'.split()
custom={
'journey':('ˈdʒɜːni','n.','旅行，旅程，行程'),
'discover':('dɪˈskʌvə','v.','发现，找到'),
'breeze':('briːz','n.','微风，和风'),
'memory':('ˈmeməri','n.','记忆，记忆力，回忆'),
'explore':('ɪkˈsplɔː','v.','探索，探究'),
'keyboard':('ˈkiːbɔːd','n.','键盘'),
'hello':('həˈləʊ','int.','你好，喂'),
'thanks':('θæŋks','int.','谢谢'),
'please':('pliːz','adv.','请，劳驾'),
'sorry':('ˈsɒri','adj.','抱歉的，遗憾的'),
'good':('ɡʊd','adj.','好的，令人满意的'),
'like':('laɪk','v.','喜欢，喜爱'),
'can':('kæn','modal.','能够，可以'),
'will':('wɪl','modal.','将要，愿意'),
'people':('ˈpiːpl','n.','人们，人民'),
'school':('skuːl','n.','学校，学院'),
'light':('laɪt','n.','光，光线，灯'),
'phone':('fəʊn','n.','电话，手机')}
wanted=set(daily)|set(tech)
edited={}
for line in (src/'meanings.txt').read_text(encoding='utf8').splitlines():
    pos,*tokens=line.split()
    for token in tokens:
        word,meaning=re.fullmatch(r'([a-z]+)(.+)',token).groups()
        edited[word]=(pos,meaning)
with raw.open(newline='',encoding='utf-8-sig') as f:
  for row in csv.reader(f):
    if len(row)<10: continue
    raw_word,ph,_,translation,_,_,_,tags,_,freq=row[:10]
    w=raw_word.lower()
    groups=exam.keys() & set(tags.split())
    for g in groups: counts[g].add(w)
    if not groups and w not in wanted: continue
    if not w.isascii() or not w.isalpha():continue
    if raw_word!=w and not groups: continue
    ph=ph.split('. ')[0].strip().replace('ә:','ɜː').replace('ә','ə').replace("'",'ˈ').replace(':','ː')
    ph=re.split(r'[,;] |,\S*-| \S*-',ph)[0]
    ph=re.sub(r'\\+ː','ɜː',ph)
    ph=ph.replace('ɒː','ɔː').replace('ɒi','ɔɪ').replace('є','e').replace('^','ɡ').replace(',','ˌ')
    ph=ph.replace('.','ˌ') if ph.count('ˈ')==1 else ph.split('.')[0] if ph.find('.')>0 else ph.lstrip('.')
    ph={'philanthropic':'ˌfɪlənˈθrɒpɪk','simultaneously':'ˌsɪməlˈteɪniəsli','cigaret':'ˌsɪɡəˈret',
        'encryption':'ɪnˈkrɪpʃən','lead':'liːd','getting':'ˈɡetɪŋ','exactly':'ɪɡˈzæktli'}.get(w,ph)
    if not ph or re.search(r'[\u4e00-\u9fff]',ph): continue
    if w in custom: ph=custom[w][0]
    phs[w]=ph
    for gloss in translation.split('\\n'):
        m=re.match(r'^(n|a|vi|vt|v|adv|pron|prep|num|conj|interj|int|adj|art|aux|pl|abbr)\.\s*(.*)',gloss)
        if not m:continue
        p,meaning=m.groups()
        pos={'a':'adj','pl':'n','interj':'int'}.get(p,p)+'.'
        meaning=re.sub(r'\[[^\]]*\]','',meaning)
        meaning='，'.join([s.strip() for s in re.split('[,，;；]',meaning) if s.strip()][:3])
        if not re.search(r'[\u4e00-\u9fff]',meaning):continue
        if w in edited: pos,meaning=edited[w]
        if w in custom: ph,pos,meaning=custom[w]
        item=entry(w,ph,pos,meaning)
        vocabulary[w]=item
        frequencies[w]=int(freq) if freq.isdigit() and int(freq)>0 else 100000
        for g in groups:exam[g][w]=item
        break
def rank(w):
    return (priority.index(w) if w in priority else 50, frequencies[w], w)
for name,title in zip(exam,['CET-4','CET-6','考研英语']):
    if name=='cet6': priority='ambitious elegant abstract distinguish accelerate acquire accurate illustrate'.split()
    if name=='ky': priority='research evidence approach discipline theory critical reflect academic'.split()
    write(name,title,[exam[name][w] for w in sorted(exam[name],key=rank)],len(counts[name]),'ECDICT')
write('daily','日常交流',[vocabulary[w] for w in daily if w in vocabulary],len(daily),'ECDICT')
write('tech','计算机专业英语',[entry(w,phs[w],p,m,'tech') for w,(p,m) in tech.items() if w in phs],len(tech),'ECDICT + Lexrill')
print('unique spellings',len(terms),'common CET',len(exam['cet4'].keys()&exam['cet6'].keys()))
for i,block in enumerate((src/'sentences.txt').read_text(encoding='utf8').split('\n#\n')):
    sentences=[]
    for line in block.strip().splitlines():
        en,cn=line.split('|')
        sentences.append(entry(en,'','',cn,'s'))
    write(['life','dev'][i],['日常短句','技术短句'][i],sentences,len(sentences),'Lexrill','sentence')
save('catalog',metadata)
