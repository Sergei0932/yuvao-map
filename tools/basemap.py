"""Extract the OSM background and a separate training set from the user's previous offline map."""
import sys,json,re,gzip,base64,pathlib
out=pathlib.Path(__file__).resolve().parents[1]/'data'
def pack(name,value):
 b=json.dumps(value,separators=(',',':'),ensure_ascii=False).encode()
 (out/(name+'.js')).write_text("window."+name+"='"+base64.b64encode(gzip.compress(b,mtime=0)).decode()+"';\n")
s=pathlib.Path(sys.argv[1]).read_text()
a,r,b,_=json.loads(gzip.decompress(base64.b64decode(re.search("const packed='([^']+)",s)[1])))
ds=[(u[4],u[9],u[10],u[12]) for u in a if u[0]=='dist']
pack('districts',ds)
for t,di,z,y,n,k,i,extra,tie,x,v,box,p in r:
 if t in ['road','house','path','drive','sidewalk','grass','water','park','green','tram','parking','rail'] and p and not i.startswith('d'):
  b.append([t,k,x,v,box,p,n if t!='house' else (extra[0] if len(extra)>1 else '')])
pack('streets',b)
