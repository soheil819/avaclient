"""Generate the orb's orthographic land dots from the bundled Natural Earth map."""
import json
import math
from pathlib import Path

root = Path(__file__).resolve().parents[1]
world = json.loads((root / 'assets/ava-world-110m.json').read_text())
rings = []
for path in world['paths']:
    for raw in path[1:].split('ZM'):
        points = [tuple(map(float, s.split(','))) for s in raw.rstrip('Z').split('L')]
        xs, ys = zip(*points)
        rings.append((min(xs), min(ys), max(xs), max(ys), points))

def is_land(x, y):
    parity = False
    for x0, y0, x1, y1, points in rings:
        if not (x0 <= x < x1 and y0 <= y < y1):
            continue
        a, b = points[-1]
        for c, d in points:
            if (b > y) != (d > y) and x < (c-a)*(y-b)/(d-b)+a:
                parity = not parity
            a, b = c, d
    return parity

lat0, lon0 = map(math.radians, (15, 17))
radius = 72
paths = [[], [], []]
for row, y in enumerate(range(49, 193, 3)):
    for i in range(49, 193, 3):
        x = i+(1.5 if row % 2 else 0)
        gx, gy = (x-120)/radius, (120-y)/radius
        sq = gx*gx+gy*gy
        if sq >= 0.965:
            continue
        z = math.sqrt(1-sq)
        lat = math.asin(z*math.sin(lat0)+gy*math.cos(lat0))
        lon = lon0+math.atan2(gx,z*math.cos(lat0)-gy*math.sin(lat0))
        if is_land((math.degrees(lon)+180)*2 % 720,(90-math.degrees(lat))*2):
            bucket = 0 if z < .48 else 1 if x+y > 251 else 2
            # A horizontal capsule via a 2-arc closed circle, batched by lighting.
            r = (.52,.75,.86)[bucket]
            paths[bucket].append(f'M{x-r:g},{y}a{r},{r} 0 1 0 {2*r:g},0a{r},{r} 0 1 0 {-2*r:g},0Z')
(root/'assets/ava-orb-land.json').write_text(json.dumps([''.join(p) for p in paths],separators=(',',':'))+'\n')

# Regular sphere sampling, offset per latitude to avoid aligned columns.
samples = bytearray()
for j in range(2, 88):
    for i in range(180):
        x = i*4+(2 if j%2 else 0)
        if is_land(x, j*4):
            samples.extend((i, j))
(root/'android/app/src/main/assets/ava-globe-samples.bin').write_bytes(samples)
print(f'{len(samples)//2} Natural Earth land samples for the rotating globe')
