import openpyxl,sys,collections,json
num=lambda v: float(str(v).replace('\xa0','').replace(' ','').replace(',','.')) if v not in (None,'') else 0.0
out={}
def mp(f,y):
    rows=list(openpyxl.load_workbook(f,data_only=True).active.iter_rows(values_only=True))
    groups={};cur=None;prod=collections.Counter()
    for r in rows[2:]:
        if r[0] is None: continue
        if r[0]=='Разом': tot=[num(r[3+2*i]) for i in range(12)]; continue
        if r[1] is None:
            cur=r[0].strip(); groups[cur]=[num(r[3+2*i]) for i in range(12)]
        else:
            prod[r[0].strip()]+=num(r[27])
    print(y,'MP total',round(sum(tot)),[round(x) for x in tot])
    for g,v in sorted(groups.items(),key=lambda x:-sum(x[1])): print('  ',g,round(sum(v)))
    print('  top products',[(k,round(v)) for k,v in prod.most_common(8)])
    out['mp'+y]={'months':[round(x) for x in tot],'groups':{g:round(sum(v)) for g,v in groups.items()},'top':[(k,round(v)) for k,v in prod.most_common(8)]}
def vl(f,y):
    rows=list(openpyxl.load_workbook(f,data_only=True).active.iter_rows(values_only=True))
    h=rows[0]; tot=[r for r in rows if r[0]=='Разом'][0]
    months=[0]*12; ch=collections.Counter(); chm=collections.defaultdict(lambda:[0]*12); m=-1
    for i,name in enumerate(h):
        if name is None or i<2 or name=='Разом': continue
        n=str(name).strip()
        if n[:3] in ['Січ','Лют','Бер','Кві','Тра','Чер','Лип','Сер','Вер','Жов','Лис','Гру'] and n[-4:].isdigit():
            m=['Січ','Лют','Бер','Кві','Тра','Чер','Лип','Сер','Вер','Жов','Лис','Гру'].index(n[:3]); months[m]=num(tot[i])
        else:
            ch[n]+=num(tot[i]); chm[n][m]+=num(tot[i])
    buyers=sum(1 for r in rows[2:] if r[1] is None and r[0] and r[0]!='Разом' and num(r[-1])>0)
    print(y,'VL total',round(num(tot[-1])),[round(x) for x in months],{k:round(v) for k,v in ch.items()},'buyers',buyers)
    out['vl'+y]={'months':[round(x) for x in months],'channels':{k:round(v) for k,v in ch.items()},'total':round(num(tot[-1])),'buyers':buyers}
mp(sys.argv[1],'25'); mp(sys.argv[2],'26'); vl(sys.argv[3],'25'); vl(sys.argv[4],'26')
json.dump(out,open(sys.argv[5],'w'),ensure_ascii=False,indent=1)
