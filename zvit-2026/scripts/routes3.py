import openpyxl,collections,json,datetime
MON={'січня':1,'лютого':2,'березня':3,'квітня':4,'травня':5,'червня':6,'липня':7,'серпня':8,'вересня':9,'жовтня':10,'листопада':11,'грудня':12}
P='/home/user/7seven/zvit-2026/src/routes.json'; R=json.load(open(P))
for f,nm,merge in [('fr','Франківськ',True),('nv','Нововолинськ',False)]:
    ws=openpyxl.load_workbook(f'/tmp/claude-0/s/257031871083/scratchpad/routes/{f}.xlsx',data_only=True).active
    rows=list(ws.iter_rows(values_only=True)); hdr=rows[0]
    dates=[(i,datetime.date(2026,MON[h.split()[1]],int(h.split()[0]))) for i,h in enumerate(hdr) if i>=2 and h and h!='Разом']
    cl={}
    for r in rows[2:]:
        if r[0] and r[1] is None and r[0].strip()!='Разом': cl[r[0].strip()]=[r[i] or 0 for i,_ in dates]
    day=[sum(v[j] for v in cl.values()) for j in range(len(dates))]
    real=[j for j in range(len(dates)) if day[j]>=10000]
    tgt={j:j for j in real}
    small=[j for j in range(len(dates)) if j not in tgt]
    for j in small:
        tgt[j]=min(real,key=lambda k:abs((dates[k][1]-dates[j][1]).days)) if merge else None
    trips=collections.defaultdict(lambda: collections.Counter())
    for c,v in cl.items():
        for j,x in enumerate(v):
            if x and tgt[j] is not None: trips[tgt[j]][c]+=x
    tv={k:sum(t.values()) for k,t in trips.items()}
    tot=sum(sum(v) for v in cl.values())
    month=[0]*12; act=collections.defaultdict(set); per=collections.Counter()
    for k,t in trips.items():
        m=dates[k][1].month; month[m-1]+=sum(t.values())
        for c,x in t.items():
            if x>0: act[m].add(c); per[c]+=1
    if not merge:  # returns stay in their month for revenue
        month=[0]*12
        for c,v in cl.items():
            for j,x in enumerate(v): month[dates[j][1].month-1]+=x
    n=len(real)
    d=R[nm]; d.update(realTrips=n,avgReal=round(tot/n) if merge else round(sum(tv.values())/n),cptReal=round(sum(sum(1 for x in t.values() if x>0) for t in trips.values())/n,1),
        active=[len(act[m]) for m in range(1,13)],one=sum(1 for c in cl if 0<per[c]<=2),H1=round(sum(month[:6])),H2=round(sum(month[6:])),
        realPerMonth=[sum(1 for k in real if dates[k][1].month==m) for m in range(1,13)],month=[round(x) for x in month],merged=len(small) if merge else 0)
    print(nm,{k:d[k] for k in ['realTrips','avgReal','cptReal','active','one','H1','H2','merged']},round(sum(month)))
json.dump(R,open(P,'w'),ensure_ascii=False,indent=0)
