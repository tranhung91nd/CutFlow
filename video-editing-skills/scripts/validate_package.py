#!/usr/bin/env python3
"""Dependency-free checks for installable, self-contained video skills."""
import json,re,sys
from pathlib import Path
r=Path(__file__).resolve().parent.parent;errors=[]
for d in sorted(x.parent for x in (r/'skills').glob('*/*/SKILL.md')):
    md=(d/'SKILL.md').read_text();m=re.search(r'^name: (.+)$',md,re.M)
    if not md.startswith('---\n') or not m or m[1]!=d.name:errors.append(f'{d.name}: invalid name/frontmatter')
    tpl='assets/hyperframes' if (d/'assets/hyperframes').is_dir() else 'assets/remotion' if (d/'assets/remotion').is_dir() else 'assets/template'
    if tpl=='assets/hyperframes':
        req=['agents/openai.yaml',tpl+'/package.json',tpl+'/hyperframes.json','scripts/setup.sh','scripts/doctor.sh','scripts/new_job.sh','scripts/render.sh']
        if not any((d/f).is_file() for f in [tpl+'/template.tpl',tpl+'/src/template.tpl']):errors.append(f'{d.name}: missing template.tpl')
        if not any((d/f).is_file() for f in ['scripts/build.py','scripts/build_html.py']):errors.append(f'{d.name}: missing build script')
        for t in sorted(x for x in (d/'themes').glob('*') if x.is_dir()):
            req+=[f'themes/{t.name}/theme.css',f'themes/{t.name}/theme.json',f'themes/{t.name}/fonts/OFL.txt']
    elif (d/tpl).is_dir():req=['agents/openai.yaml',tpl+'/package.json',tpl+'/package-lock.json',tpl+'/src/index.tsx']
    else:req=['agents/openai.yaml','scripts/setup.sh','scripts/doctor.sh','scripts/new_job.sh'];tpl=None
    if tpl=='assets/remotion':req+=['scripts/setup.sh','scripts/doctor.sh','scripts/new_job.sh']
    elif tpl=='assets/template':req+=['scripts/render.py','scripts/runtime.py','scripts/qa.py','scripts/doctor.py']
    for f in req:
        if not (d/f).is_file():errors.append(f'{d.name}: missing {f}')
    if tpl=='assets/template' and (not (d/'assets/fonts').is_dir() or not list((d/'assets/fonts').glob('*OFL.txt'))):errors.append(f'{d.name}: missing font licenses')
    if tpl and (d/tpl/'package-lock.json').exists():
        pkg=json.loads((d/tpl/'package.json').read_text());lock=json.loads((d/tpl/'package-lock.json').read_text())
        if pkg['dependencies']!=lock['packages']['']['dependencies']:errors.append(f'{d.name}: lockfile mismatch')
        if any(v.startswith(('^','~','*')) for v in pkg['dependencies'].values()):errors.append(f'{d.name}: runtime dependencies not pinned')
    if (d/'assets/fonts').is_dir() and not list((d/'assets/fonts').glob('*OFL.txt')):errors.append(f'{d.name}: missing font licenses')
    for f in d.rglob('*'):
        if not f.is_file() or 'node_modules' in f.parts or '__pycache__' in f.parts:continue
        if f.suffix in ['.py','.sh','.tsx','.md','.json','.yaml','.tpl']:
            s=f.read_text()
            if '/Users/' in s or 'OpenMontage' in s:errors.append(f'{f.relative_to(r)}: machine-specific path')
        if f.suffix=='.md':
            for href in re.findall(r'\]\(([^)]+)\)',f.read_text()):
                if '://' not in href and not href.startswith('#') and not (f.parent/href.split('#')[0]).exists():errors.append(f'{f.relative_to(r)}: broken link {href}')
names=[x.parent.name for x in (r/'skills').glob('*/*/SKILL.md')]
if len(names)!=len(set(names)):errors.append('duplicate skill names')
if list((r/'skills').glob('*/SKILL.md')):errors.append('skills must sit inside a group folder: skills/<nhóm>/<skill>')
print('\n'.join(errors) if errors else f'Package validation passed: {len(names)} skills, lockfiles, fonts, links and paths')
sys.exit(bool(errors))
