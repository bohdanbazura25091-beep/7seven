import openpyxl,collections,json,statistics
MON={'січня':1,'лютого':2,'березня':3,'квітня':4,'травня':5,'червня':6,'липня':7,'серпня':8,'вересня':9,'жовтня':10,'листопада':11,'грудня':12}
def grp(n):
    l=n.lower()
    if 'стел' in l or 'полотно' in l: return 'Полотно'
    if 'вставка' in l: return 'Вставка'
    if 'гардин' in l or 'карниз' in l: return 'Гардини'
    if 'профіль' in l or 'брус' in l: return 'Профіль'
    if any(k in l for k in ['led','блок','світил','трек','лампа','платформа зі','магнітн','шинопров','стрічк','gx','лінза']): return 'Світло'
    if any(k in l for k in ['кут','виріз','обвід','обхід','пайка','доставка','монтаж']): return 'Роботи і кути'
    return 'Комплектуючі'
out={}
for f,nm in [('fr','Франківськ'),('nv','Нововолинськ')]:
    ws=openpyxl.load_workbook(f'/tmp/claude-0/s/257031871083/scratchpad/routes/{f}.xlsx',data_only=True).active
    rows=list(ws.iter_rows(values_only=True)); hdr=rows[0]
    dates=[(i,int(h.split()[0]),MON[h.split()[1]]) for i,h in enumerate(hdr) if i>=2 and h and h!='Разом']
    cur=None; G=collections.Counter(); trip=collections.Counter(); tripcl=collections.defaultdict(set); clm=collections.defaultdict(set)
    clfirst={}; items=collections.Counter(); small=[]
    for r in rows[2:]:
        if r[0] is None: continue
        if r[1] is None:
            cur=r[0].strip()
            if cur=='Разом': cur=None
            continue
        if cur is None: continue
        g=grp(r[0])
        for j,(i,d,m) in enumerate(dates):
            v=r[i] or 0
            if v:
                G[g]+=v; trip[j]+=v; tripcl[j].add(cur); clm[m].add(cur)
                clfirst[cur]=min(clfirst.get(cur,99),m)
        items[r[0].strip()]+=r[-1] if isinstance(r[-1],(int,float)) else 0
    tv=[trip[j] for j in range(len(dates))]
    tot=sum(G.values())
    print('==',nm,round(tot),'trips',len(dates))
    print(' groups',[(k,round(v),round(v/tot*100,1)) for k,v in G.most_common()])
    srt=sorted(range(len(dates)),key=lambda j:tv[j])
    print(' min trips',[(dates[j][1],dates[j][2],round(tv[j]),len(tripcl[j])) for j in srt[:6]])
    print(' max trips',[(dates[j][1],dates[j][2],round(tv[j]),len(tripcl[j])) for j in srt[-5:]])
    print(' median',round(statistics.median(tv)),'q75',round(sorted(tv)[int(len(tv)*.75)]))
    print(' <20k trips',sum(1 for v in tv if v<20000),' <10k',sum(1 for v in tv if v<10000))
    print(' active clients by month',[len(clm[m]) for m in range(1,13)])
    newq=collections.Counter((m-1)//3+1 for m in clfirst.values()); print(' first order by quarter',sorted(newq.items()))
    H1=sum(tv[j] for j in range(len(dates)) if dates[j][2]<=6); H2=tot-H1; print(' H1',round(H1),'H2',round(H2))
    one=[c for c in clfirst if sum(1 for j in tripcl if c in tripcl[j])<=2]; print(' clients<=2 trips',len(one))
    out[nm]=dict(groups=[(k,round(v)) for k,v in G.most_common()],trips=[[dates[j][1],dates[j][2],round(tv[j]),len(tripcl[j])] for j in range(len(dates))],active=[len(clm[m]) for m in range(1,13)],newq=sorted(newq.items()),H1=H1,H2=H2,one=len(one))
json.dump(out,open('/tmp/claude-0/s/257031871083/scratchpad/an/routes2.json','w'),ensure_ascii=False,default=float)
