"""Download the third-party assets used by render.py (see ../CREDITS.md)."""
import json, os, shutil, subprocess, tempfile, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'assets', 'ph')
MODELS = ['sofa_02', 'sofa_03', 'modern_arm_chair_01', 'mid_century_lounge_chair', 'dining_chair_02',
          'coffee_table_round_01', 'modern_coffee_table_01', 'side_table_tall_01', 'potted_plant_01',
          'potted_plant_02', 'potted_plant_04', 'pachira_aquatica_01', 'ceramic_vase_01', 'ceramic_vase_03',
          'brass_vase_02', 'wooden_bowl_01', 'modern_wooden_cabinet']
TEXTURES = ['marble_01', 'herringbone_parquet', 'plank_flooring_02', 'rough_linen', 'poly_wool_herringbone', 'brown_planks_07']


def get(url, dest=None):
    req = urllib.request.Request(url, headers={'User-Agent': 'property-demo-renderer/1.0'})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = r.read()
    if dest is None:
        return json.loads(data)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, 'wb') as f:
        f.write(data)


def fetch(url, dest):
    if not os.path.exists(dest):
        get(url, dest)


for name in MODELS:
    formats = get(f'https://api.polyhaven.com/files/{name}').get('gltf')
    if not formats:
        print('skip (no glTF)', name)
        continue
    entry = formats.get('2k', formats[sorted(formats)[0]])['gltf']
    base = os.path.join(ROOT, 'models', name)
    fetch(entry['url'], os.path.join(base, f'{name}.gltf'))
    for rel, info in entry['include'].items():
        fetch(info['url'], os.path.join(base, rel))
    print('model', name, flush=True)

for name in TEXTURES:
    files = get(f'https://api.polyhaven.com/files/{name}')
    for key, short in (('Diffuse', 'diff'), ('Rough', 'rough'), ('nor_gl', 'nor')):
        if key in files:
            fetch(files[key]['2k']['jpg']['url'], os.path.join(ROOT, 'textures', f'{name}_{short}.jpg'))
    print('texture', name, flush=True)

# Furniture from Khronos glTF-Sample-Assets and wood scans from three.js, fetched with git.
KHRONOS = ['GlamVelvetSofa', 'SheenChair', 'SheenWoodLeatherSofa', 'GlassVaseFlowers',
           'DiffuseTransmissionPlant', 'GlassHurricaneCandleHolder', 'AnisotropyBarnLamp']
ASSETS = os.path.dirname(ROOT)


def sparse(repo, paths, dest):
    subprocess.run(['git', 'clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', repo, dest], check=True)
    subprocess.run(['git', '-C', dest, 'sparse-checkout', 'set', *paths], check=True)


with tempfile.TemporaryDirectory() as tmp:
    if not all(os.path.exists(os.path.join(ASSETS, f'{n}.glb')) for n in KHRONOS):
        gltf = os.path.join(tmp, 'gltf')
        sparse('https://github.com/KhronosGroup/glTF-Sample-Assets', [f'Models/{n}' for n in KHRONOS], gltf)
        for n in KHRONOS:
            shutil.copy(os.path.join(gltf, 'Models', n, 'glTF-Binary', f'{n}.glb'), ASSETS)
    if not os.path.exists(os.path.join(ASSETS, 'hardwood2_diffuse.jpg')):
        three = os.path.join(tmp, 'three')
        sparse('https://github.com/mrdoob/three.js', ['examples/textures'], three)
        for kind in ('diffuse', 'bump', 'roughness'):
            shutil.copy(os.path.join(three, 'examples', 'textures', f'hardwood2_{kind}.jpg'), ASSETS)
print('assets ready')
