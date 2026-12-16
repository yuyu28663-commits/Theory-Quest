// Shared device/manifest inventory: external stylesheets are runtime assets too.
import fs from 'node:fs';
import path from 'node:path';
export function runtimeFiles(root) {
  const html=fs.readFileSync(path.join(root,'stage/stage.html'),'utf8');
  const refs=[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/g)].map(m=>m[1]);
  for(const m of html.matchAll(/<link\b[^>]*>/g)) {
    if(!/\brel=["']stylesheet["']/.test(m[0])) continue;
    const href=m[0].match(/\bhref=["']([^"']+)["']/);
    if(!href) throw new Error('Stylesheet has no href: '+m[0]);
    refs.push(href[1]);
  }
  const files=['TheoryQuest_Stage.amxd','TheoryQuest_Stage.maxpat','tq_core.js','tq_device.js','stage/stage.html','stage/assets/bg_senzoku_night_01.png'];
  for(const ref of refs) {
    if(/^(?:\w+:|\/\/)/.test(ref)) throw new Error('External runtime dependency is not packaged: '+ref);
    const file=path.normalize(path.join('stage',ref.split(/[?#]/)[0]));
    if(file==='..'||file.startsWith('../')||path.isAbsolute(file)) throw new Error('Runtime dependency escapes package: '+ref);
    files.push(file);
  }
  // Fonts referenced from a packaged stylesheet must remain local and present.
  for(const css of files.filter(f=>f.endsWith('.css'))) {
    for(const m of fs.readFileSync(path.join(root,css),'utf8').matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) {
      const ref=m[1];
      if(/^(?:\w+:|\/\/)/.test(ref)) throw new Error('External stylesheet asset is not packaged: '+ref);
      const file=path.normalize(path.join(path.dirname(css),ref.split(/[?#]/)[0]));
      if(file==='..'||file.startsWith('../')||path.isAbsolute(file)) throw new Error('Stylesheet asset escapes package: '+ref);
      files.push(file);
    }
  }
  files.push('stage/fonts/MochiyPopOne-OFL.txt','stage/fonts/RoundedMplus1c-OFL.txt','stage/fonts/sources.json');
  files.push('stage/tempo07/LICENSE-PurismCore.txt');
  // The sprite fallback loads these dynamically from the rig manifest.
  const rig = fs.readFileSync(path.join(root, 'stage/assets/rig/rig.js'), 'utf8');
  const parts = JSON.parse(rig.replace(/^window\.TQ_RIG\s*=\s*/, '').replace(/;?\s*$/, '')).parts;
  for (const part of Object.values(parts)) {
    if (!/^[\w-]+\.png$/.test(part.file)) throw new Error('Invalid rig image: '+part.file);
    files.push('stage/assets/rig/' + part.file);
  }
  return [...new Set(files)];
}
