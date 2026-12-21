import openpyxl,json,sys,re
U=sys.argv[1]
def load(f):
    ws=openpyxl.load_workbook(U+'/'+f,data_only=True).active
    d={}
    for r in list(ws.iter_rows(values_only=True))[2:]:
        if r[0] and r[0]!='Разом': d[re.sub(r'\s+',' ',r[0].strip())]=[x or 0 for x in r[1:14]]
    return d
c25=load('c55146ed-_________________25____.xlsx'); c26=load('0eaa71c8-_________________26____.xlsx')
MON={'січня':1,'лютого':2,'березня':3,'квітня':4,'травня':5,'червня':6,'липня':7,'серпня':8,'вересня':9,'жовтня':10,'листопада':11,'грудня':12}
out={}
for f,nm in [('f61fbf6d-__________________.xlsx','Франківськ'),('222f272f-_____________________.xlsx','Нововолинськ'),('c87a1d2b-_______________.xlsx','Вінниця')]:
    ws=openpyxl.load_workbook(U+'/'+f,data_only=True).active; rows=list(ws.iter_rows(values_only=True))
    ti=rows[0].index('Разом')
    cl={re.sub(r'\s+',' ',r[0].strip()):(r[ti] or 0) for r in rows[2:] if r[0] and (len(r)<2 or r[1] is None or nm=='Вінниця') and r[0].strip()!='Разом' and not isinstance(r[1],str)}
    s26=sum(c26.get(k,[0]*13)[12] for k in cl); s25=sum(c25.get(k,[0]*13)[12] for k in cl); r26=sum(cl.values())
    miss25=[k for k in cl if k not in c25]; miss26=[k for k in cl if k not in c26]
    # Jan-Nov
    s25_11=sum(sum(c25.get(k,[0]*13)[:11]) for k in cl); s26_11=sum(sum(c26.get(k,[0]*13)[:11]) for k in cl)
    print(nm,'clients',len(cl),'route26',round(r26),'clients26 total',round(s26),'clients25 total',round(s25),'growth',round((s26/s25-1)*100,1),'JanNov',round((s26_11/s25_11-1)*100,1))
    print('  not in 2025 file',len(miss25),round(sum(cl[k] for k in miss25)), 'not in 26 file',len(miss26))
    top=sorted(cl,key=lambda k:-cl[k])[:8]
    for k in top: print('   ',k,round(cl[k]),round(c26.get(k,[0]*13)[12]),round(c25.get(k,[0]*13)[12]))
    lost=[(k,round(c25[k][12])) for k in c25 if k in cl and c25[k][12]>0 and cl[k]<=0]
    out[nm]=dict(c26=s26,c25=s25,c26_11=s26_11,c25_11=s25_11,new=len(miss25),newrev=sum(cl[k] for k in miss25),m25=[sum(c25.get(k,[0]*13)[i] for k in cl) for i in range(12)],m26=[sum(c26.get(k,[0]*13)[i] for k in cl) for i in range(12)])
json.dump(out,open('/tmp/claude-0/s/257031871083/scratchpad/an/r25.json','w'),ensure_ascii=False)
# movers
mv=[]
for f,nm in [('f61fbf6d-__________________.xlsx','Франківськ'),('222f272f-_____________________.xlsx','Нововолинськ'),('c87a1d2b-_______________.xlsx','Вінниця')]:
    ws=openpyxl.load_workbook(U+'/'+f,data_only=True).active; rows=list(ws.iter_rows(values_only=True))
    for r in rows[2:]:
        if r[0] and r[0].strip()!='Разом' and not isinstance(r[1],str):
            k=re.sub(r'\s+',' ',r[0].strip()); a=c25.get(k,[0]*13)[12]; b=c26.get(k,[0]*13)[12]
            mv.append([k,nm,round(a),round(b),round(b-a)])
mv=[m for i,m in enumerate(mv) if m[0] not in [x[0] for x in mv[:i]]]
mv.sort(key=lambda m:-m[4])
print('UP',mv[:7]); print('DOWN',mv[-7:])
o=json.load(open('/tmp/claude-0/s/257031871083/scratchpad/an/r25.json')); o['up']=mv[:6]; o['down']=mv[-6:][::-1]
json.dump(o,open('/tmp/claude-0/s/257031871083/scratchpad/an/r25.json','w'),ensure_ascii=False)
