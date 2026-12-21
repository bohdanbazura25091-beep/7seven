import openpyxl,sys,collections,json,re
wb=openpyxl.load_workbook(sys.argv[1],data_only=True)
MON=['Січень','Лютий','Березень','Квітень','Травень','Червень','Липень','серпень','Вересень','Жовтень','Листопад','Грудень']
recs=[]
for mi,sn in enumerate(MON):
    ws=wb[sn]; rows=list(ws.iter_rows(values_only=True))
    hi=next(i for i,r in enumerate(rows) if r and r[0]=='Дата')
    h=[str(x).strip() if x else '' for x in rows[hi]]
    for r in rows[hi+1:]:
        d=dict(zip(h,r))
        if not any(v not in (None,'') for v in r): continue
        if not (d.get('Вид Рекламації') or d.get('ПІБ Клієнта') or d.get('Розгорнутий Коментар (опис рекламації)') ): pass
        d={k:(str(v).strip() if v is not None else '') for k,v in d.items()}
        d['m']=mi; recs.append(d)
print(len(recs)); print(set(k for r in recs for k in r))
cnt=collections.Counter(r['m'] for r in recs); print([cnt[i] for i in range(12)])
for col in ['Вид Рекламації','Відповідальний','Відділ','Полотно']:
    c=collections.Counter(r.get(col,'') for r in recs); print('\n',col,c.most_common(30))
fines=[r for r in recs if r.get('Сума Штрафу')]
print('\nfines',len(fines),collections.Counter(r['Сума Штрафу'] for r in fines).most_common(15))
json.dump(recs,open(sys.argv[2],'w'),ensure_ascii=False)
