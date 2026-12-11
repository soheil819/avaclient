"""Generate offline assets from DB-IP Country Lite CSV.gz and Natural Earth GeoJSON."""
import csv, gzip, ipaddress, json, pathlib, re, sys
ip_csv, world = map(pathlib.Path,sys.argv[1:3])
root=pathlib.Path(__file__).resolve().parents[1]
folder=root/'android/app/src/main/assets/geoip'
folder.mkdir(exist_ok=True,parents=True)
tables={4:[],6:[]}
with gzip.open(ip_csv,'rt',encoding='utf-8',newline='') as stream:
    for first,last,country in csv.reader(stream):
        if not re.fullmatch('[A-Z]{2}',country) or country in ('ZZ','EU','AP'):continue
        a,b=ipaddress.ip_address(first),ipaddress.ip_address(last)
        assert a.version==b.version and a<=b
        tables[a.version].append((a.packed,b.packed,country.encode()))
for family,rows in tables.items():
    rows.sort()
    assert all(a[1]<b[0] for a,b in zip(rows,rows[1:]))
    destination=folder/f'dbip-{family}.binpack'
    with destination.open('wb') as raw, gzip.GzipFile(fileobj=raw,mode='wb',mtime=0,filename='') as packed:
        for record in rows: packed.write(b''.join(record))
    print(f'IPv{family}: {len(rows)} ranges; {destination.stat().st_size} compressed bytes')
def point(lon,lat):return (round((lon+180)*2,1),round((90-lat)*2,1))
paths=[]
places={}
for f in json.loads(world.read_text())['features']:
    p=f['properties']
    geo=f['geometry']
    if not geo or p.get('ADMIN')=='Antarctica':continue
    polys=[geo['coordinates']] if geo['type']=='Polygon' else geo['coordinates']
    rings=[]
    for poly in polys:
        for ring in poly:
            projected=[point(*v[:2]) for v in ring[:-1]]
            if len(projected)>2:rings.append('M'+'L'.join('%g,%g'%xy for xy in projected)+'Z')
    if rings:paths.append(''.join(rings))
    code=p.get('ISO_A2_EH','')
    if re.fullmatch('[A-Z]{2}',code) and p.get('LABEL_X') is not None and p.get('LABEL_Y') is not None:
        places[code]=[*point(p['LABEL_X'],p['LABEL_Y']),p.get('NAME_EN') or p.get('ADMIN'),p.get('NAME_FA') or p.get('NAME_EN')]
(root/'assets/ava-world-110m.json').write_text(json.dumps({'paths':paths,'places':places},ensure_ascii=False,separators=(',',':'))+'\n')
