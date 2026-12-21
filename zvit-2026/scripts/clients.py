import openpyxl,sys,re,collections,json
def load(p):
    ws=openpyxl.load_workbook(p,data_only=True).active
    d={}
    for r in ws.iter_rows(min_row=3,values_only=True):
        if not r[0] or r[0]=='Разом': continue
        k=re.sub(r'\s+',' ',str(r[0])).strip()
        m=[float(x or 0) for x in r[1:13]]
        if k in d: d[k]=[a+b for a,b in zip(d[k],m)]
        else: d[k]=m
    return d
d26=load(sys.argv[1]); d25=load(sys.argv[2])
tag=lambda n: 'ВЛАСНОРУЧ' if 'ВЛАСНОРУЧ' in n.upper() else ('ПРОМ' if re.search(r'\bпром\b|prom',n,re.I) else ('РОЗЕТКА' if re.search(r'розетк|rozetk',n,re.I) else ('ЕПІЦЕНТР' if re.search(r'епіцентр',n,re.I) else '')))
for y,d in (('25',d25),('26',d26)):
    T=sum(sum(v) for v in d.values()); act=sum(1 for v in d.values() if sum(v)>0)
    g=collections.Counter(); gc=collections.Counter()
    for n,v in d.items():
        t=tag(n); g[t]+=sum(v); gc[t]+= sum(v)>0
    print(y,'total',round(T),'active',act, {k:(round(v),gc[k]) for k,v in g.items()})
    print(y,'monthly',[round(sum(v[i] for v in d.values())) for i in range(12)])
    big=sorted(((sum(v),n) for n,v in d.items() if not tag(n)),reverse=True)
    for th in (100000,300000,500000,1000000): print(y,'clients >=',th,sum(1 for s,n in big if s>=th))
    print(y,'top30 share',round(sum(s for s,n in big[:30])/T*100,1),'top30 sum',round(sum(s for s,n in big[:30])))
tot=lambda d,n: sum(d.get(n,[0]*12))
base=[n for n in set(d25)|set(d26) if not tag(n)]
print('\nTOP30 2026')
top26=sorted(base,key=lambda n:-tot(d26,n))[:30]
for i,n in enumerate(top26,1):
    r25=sorted(base,key=lambda n:-tot(d25,n)).index(n)+1 if tot(d25,n)>0 else None
    print(i,n,round(tot(d26,n)),round(tot(d25,n)), r25)
print('\nNEW (2026>=100k, 2025<20k)')
new=sorted([n for n in base if tot(d26,n)>=100000 and tot(d25,n)<20000],key=lambda n:-tot(d26,n))
for n in new: print(n,round(tot(d26,n)),round(tot(d25,n)), 'first month', next(i for i,x in enumerate(d26[n]) if x>0)+1)
print('count',len(new),'sum',round(sum(tot(d26,n) for n in new)))
print('\nLOST (2025>=50k, 2026 < 20% of 2025 OR no purchases Sep-Dec 2026)')
lost=[]
for n in base:
    a,b=tot(d25,n),tot(d26,n)
    if a>=50000:
        last=max([i+1 for i,x in enumerate(d26.get(n,[0]*12)) if x>0] or [0])
        if b<0.2*a or last<=8: lost.append((a,b,last,n))
for a,b,last,n in sorted(lost,reverse=True): print(n,round(a),round(b),'last month 2026:',last)
print('count',len(lost),'sum25',round(sum(x[0] for x in lost)),'sum26',round(sum(x[1] for x in lost)))
print('\nBIGGEST GROWERS')
gr=sorted(base,key=lambda n:-(tot(d26,n)-tot(d25,n)))[:10]
for n in gr: print(n,round(tot(d25,n)),round(tot(d26,n)),round(tot(d26,n)-tot(d25,n)))
print('\nBIGGEST DECLINERS (still active)')
dc=sorted([n for n in base if tot(d26,n)>0],key=lambda n:(tot(d26,n)-tot(d25,n)))[:10]
for n in dc: print(n,round(tot(d25,n)),round(tot(d26,n)),round(tot(d26,n)-tot(d25,n)))
# names that may be same person with typo
import difflib
only26=[n for n in base if tot(d25,n)==0 and tot(d26,n)>=100000]
for n in only26:
    m=difflib.get_close_matches(n,[x for x in d25 if tot(d25,x)>0],n=2,cutoff=0.75)
    if m: print('POSSIBLE SAME',n,'~',m)
print('\nTUNYK', tot(d25,'Туник Олександр'), tot(d26,'Туник Олександр'), tot(d26,'Тунек Олександр'))
print('\nLOST2 (2025>=80k, 2026<25%)')
L=sorted([(tot(d25,n),tot(d26,n),n) for n in base if tot(d25,n)>=80000 and tot(d26,n)<0.25*tot(d25,n)],reverse=True)
for a,b,n in L: print(n,round(a),round(b),max([i+1 for i,x in enumerate(d26.get(n,[0]*12)) if x>0] or [0]))
print(len(L),round(sum(x[0] for x in L)),round(sum(x[1] for x in L)))
reg25=sum(1 for n in base if tot(d25,n)>0); reg26=sum(1 for n in base if tot(d26,n)>0)
both=sum(1 for n in base if tot(d25,n)>0 and tot(d26,n)>0)
print('regular active',reg25,reg26,'both',both)
for th in (10000,50000):
  print(th, sum(1 for n in base if tot(d25,n)>=th), sum(1 for n in base if tot(d26,n)>=th))
