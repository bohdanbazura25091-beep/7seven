import openpyxl,collections,json,re
MON={'січня':1,'лютого':2,'березня':3,'квітня':4,'травня':5,'червня':6,'липня':7,'серпня':8,'вересня':9,'жовтня':10,'листопада':11,'грудня':12}
out={}
for f,nm in [('fr','Франківськ'),('nv','Нововолинськ')]:
  ws=openpyxl.load_workbook(f'/tmp/claude-0/s/257031871083/scratchpad/routes/{f}.xlsx',data_only=True).active
  rows=list(ws.iter_rows(values_only=True))
  hdr=rows[0]; dates=[(i,int(h.split()[0]),MON[h.split()[1]]) for i,h in enumerate(hdr) if i>=2 and h and h!='Разом']
  tot_i=hdr.index('Разом')
  clients={}; units=collections.Counter(); items=collections.Counter(); area=0; cur=None; tail=[]
  trip=collections.Counter(); tripcl=collections.defaultdict(set)
  for r in rows[2:]:
    if r[0] is None: continue
    if r[1] is None:
      cur=r[0].strip()
      if cur=='Разом': continue
      clients[cur]=[r[i] or 0 for i,_,_ in dates]+[r[tot_i] or 0]
    else:
      units[r[1]]+=1
      items[r[0].strip()]+=r[tot_i] or 0
  # last row might be total
  print(nm,'last rows',rows[-2][:3],rows[-1][:3], rows[-1][tot_i])
  names=list(clients)
  if 'Разом' in names[-1] or 'Итог' in names[-1]: print('total row',names[-1])
  tot=sum(v[-1] for k,v in clients.items())
  month=[0]*12; trips=len(dates)
  for k,v in clients.items():
    for j,(i,d,m) in enumerate(dates):
      month[m-1]+=v[j]
      if v[j]: tripcl[j].add(k)
  pertrip=[sum(v[j] for v in clients.values()) for j in range(trips)]
  print(nm,'clients',len(clients),'total',round(tot),'trips',trips,'avg/trip',round(tot/trips),'clients/trip',round(sum(len(s) for s in tripcl.values())/trips,1))
  print(' month',[round(x) for x in month])
  tripsm=collections.Counter(m for _,_,m in dates); print(' trips/month',[tripsm[i] for i in range(1,13)])
  top=sorted(clients.items(),key=lambda x:-x[1][-1])[:10]
  for k,v in top: print('  ',k,round(v[-1]), sum(1 for x in v[:-1] if x))
  print(' units',units)
  print(' items',[(k,round(v)) for k,v in items.most_common(12)])
  out[nm]=dict(clients=len(clients),total=tot,trips=trips,month=month,tripsm=[tripsm[i] for i in range(1,13)],top=[(k,v[-1],sum(1 for x in v[:-1] if x)) for k,v in top],items=items.most_common(15),cpt=sum(len(s) for s in tripcl.values())/trips,first=[(d,m) for _,d,m in dates][:1])
json.dump(out,open('/tmp/claude-0/s/257031871083/scratchpad/an/routes.json','w'),ensure_ascii=False,default=float)
