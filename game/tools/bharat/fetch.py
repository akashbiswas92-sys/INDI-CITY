"""Step 1 of the real Indian places (js/03u-bharat.js): download open map data.
Overture Maps (buildings, streets, water; ODbL) for each area, as GEO/<area>.json, and the
Copernicus GLO-30 elevation tiles. Then run build.py.
  pip install pyarrow shapely numpy tifffile imagecodecs scipy
  python fetch.py GEO_DIR [area ...]
Another place: add its centre (lat, lon) here and its style in build.py."""
import pyarrow.parquet as pq, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow as pa, os, json, sys, math
from concurrent.futures import ThreadPoolExecutor
import shapely, shapely.geometry as sg
GEO=sys.argv[1]; os.makedirs(GEO,exist_ok=True)
REL="overturemaps-us-west-2/release/2026-12-16.0"
AREAS={"mumbai":(18.9225,72.8325),"jaipur":(26.9239,75.8255),"varanasi":(25.3085,83.0095),"amritsar":(31.6200,74.8765)}
AREAS={a:c for a,c in AREAS.items() if len(sys.argv)<3 or a in sys.argv[2:]}
R=480
kw={}
p=os.environ.get("HTTPS_PROXY")
if p: kw["proxy_options"]=p
ca=os.environ.get("AWS_CA_BUNDLE") or os.environ.get("SSL_CERT_FILE")
if ca: kw["tls_ca_file_path"]=ca
S3=fs.S3FileSystem(anonymous=True,region="us-west-2",**kw)
def box(a):
    la,lo=AREAS[a]; dy=R/110900; dx=R/(111320*math.cos(math.radians(la))); return lo-dx,la-dy,lo+dx,la+dy
def conv(o):
    if isinstance(o,bytes): return None
    return str(o)
out={a:{} for a in AREAS}
def scan(args):
    theme,typ,path=args
    for t in range(4):
        try:
            f=pq.ParquetFile(S3.open_input_file(path)); md=f.metadata; break
        except Exception as e: err=e
    else: return [("ERR",typ,str(err)[:200])]
    names={md.schema.column(i).path:i for i in range(md.num_columns)}
    ix=[names["bbox."+k] for k in("xmin","xmax","ymin","ymax")]
    res=[]
    for g in range(md.num_row_groups):
        rg=md.row_group(g); s=[rg.column(i).statistics for i in ix]
        for a in AREAS:
            b=box(a)
            if s[0].min<=b[2] and s[1].max>=b[0] and s[2].min<=b[3] and s[3].max>=b[1]:
                t=f.read_row_group(g); bb=t["bbox"].combine_chunks()
                m=pc.and_(pc.and_(pc.less_equal(bb.field("xmin"),b[2]),pc.greater_equal(bb.field("xmax"),b[0])),pc.and_(pc.less_equal(bb.field("ymin"),b[3]),pc.greater_equal(bb.field("ymax"),b[1])))
                for r in t.filter(m).to_pylist():
                    r["geometry"]=sg.mapping(shapely.from_wkb(r["geometry"])); res.append((a,typ,r))
    return res
jobs=[]
for th,ty in [("buildings","building"),("buildings","building_part"),("transportation","segment"),("base","water"),("base","land_use"),("base","land"),("base","infrastructure"),("places","place")]:
    for i in S3.get_file_info(fs.FileSelector(f"{REL}/theme={th}/type={ty}")): jobs.append((th,ty,i.path))
print(len(jobs),"files",flush=True)
with ThreadPoolExecutor(24) as ex:
    for res in ex.map(scan,jobs):
        for a,ty,r in res:
            if a=="ERR": print(a,ty,r); continue
            out[a].setdefault(ty,[]).append(r)
for a in AREAS:
    json.dump(out[a],open(f"{GEO}/{a}.json","w"),default=conv)
    print(a,{k:len(v) for k,v in out[a].items()})

import urllib.request
for t in sorted({"N%02d_00_E%03d"%(int(la),int(lo)) for la,lo in AREAS.values()}):
    n=f"Copernicus_DSM_COG_10_{t}_00_DEM"; urllib.request.urlretrieve(f"https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif",f"{GEO}/{t}.tif"); print(t)
