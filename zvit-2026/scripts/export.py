import sys,json,re
exec(open('clients.py').read().split("print('\\nTOP30 2026')")[0].replace("for y,d in (('25',d25),('26',d26)):","for y,d in ():"))
tot=lambda d,n: sum(d.get(n,[0]*12))
base=[n for n in set(d25)|set(d26) if not tag(n)]
r25=sorted([n for n in base if tot(d25,n)>0],key=lambda n:-tot(d25,n))
rank25={n:i+1 for i,n in enumerate(r25)}
top=sorted(base,key=lambda n:-tot(d26,n))[:30]
out={
 'rev25':[round(sum(v[i] for v in d25.values())) for i in range(12)],
 'rev26':[round(sum(v[i] for v in d26.values())) for i in range(12)],
 'top30':[[n,round(tot(d26,n)),round(tot(d25,n)),rank25.get(n)] for n in top],
 'new':[[n,round(tot(d26,n)),next(i for i,x in enumerate(d26[n]) if x>0)] for n in sorted([n for n in base if tot(d26,n)>=100000 and tot(d25,n)<20000],key=lambda n:-tot(d26,n))],
 'lost':[[n,round(tot(d25,n)),round(tot(d26,n))] for n in sorted([n for n in base if tot(d25,n)>=80000 and tot(d26,n)<0.25*tot(d25,n)],key=lambda n:-tot(d25,n))],
 'grow':[[n,round(tot(d25,n)),round(tot(d26,n))] for n in sorted([n for n in base if tot(d25,n)>=100000],key=lambda n:-(tot(d26,n)-tot(d25,n)))[:8]],
 'drop':[[n,round(tot(d25,n)),round(tot(d26,n))] for n in sorted([n for n in base if tot(d26,n)>0.25*tot(d25,n) and tot(d25,n)>0],key=lambda n:(tot(d26,n)-tot(d25,n)))[:8]],
 'tiers':{str(th):[sum(1 for n in base if tot(d25,n)>=th),sum(1 for n in base if tot(d26,n)>=th)] for th in (100000,300000,500000,1000000)},
}
json.dump(out,open(sys.argv[3],'w'),ensure_ascii=False,indent=1)
print(len(out['new']),len(out['lost']),out['tiers'])
for k in ('grow','drop'): print(k,out[k])
