import json,collections,sys
R=json.load(open(sys.argv[1]))
def cat(r):
    v=r['Вид Рекламації'].strip().lower(); o=r['Відповідальний'].strip().lower()
    if 'подяка' in v or not v: return None
    if v=='пласт': return 'Пласт'
    if v in('брак від постачальника','помилка постачальника'): return 'Постачальники'
    if v in('дирка в полотні','не вірно врізали','невірно врізали','перепай/недопай','цех','грязна стеля','клей на полотні','спай розійшовся','невірна фактура/колір полотна','гарпун іншого кольору.','не той колір'): return 'Цех'
    if v in('не поставили комплектуючі','не та кількість','грязна вставка','упаковщ.дмитро'): return 'Пакування'
    if v.startswith('офіс'): return 'Офіс'
    if v in('нова пошта','невірна адреса нп','невірна/не поставили наложка','водій малімон'): return 'Доставка'
    if v in('помилка клієнта','клієнт'): return 'Клієнт'
    # Інше -> by responsible
    if 'черн' in o: return 'Чернівці'
    if any(k in o for k in('пак','упак')): return 'Пакування'
    if any(k in o for k in('цех','гарпун','розкр')): return 'Цех'
    if 'менедж' in o: return 'Офіс'
    if any(k in o for k in('пошта','водій')): return 'Доставка'
    if 'пласт' in o: return 'Пласт'
    return 'Інше'
C=collections.Counter(); M=collections.defaultdict(lambda:[0]*12); CH=collections.Counter()
for r in R:
    c=cat(r)
    if not c: continue
    C[c]+=1; M[c][r['m']]+=1
    if 'черн' in r['Відповідальний'].lower(): CH[c]+=1
tot=sum(C.values()); print(tot)
for k,v in C.most_common(): print(k,v,round(v/tot*100,1),M[k][:11])
print('chernivtsi resp',CH,sum(CH.values()))
stag=[r for r in R if 'стаж' in (r['Розгорнутий Коментар']+r['Відповідальний']).lower()]; print('stazh',len(stag))
q1=[sum(M[k][i] for k in M) for i in range(11)]; print(q1)
json.dump({'cats':C.most_common(),'months':{k:M[k] for k in M},'tot':tot},open('rekl_cats.json','w'),ensure_ascii=False)
