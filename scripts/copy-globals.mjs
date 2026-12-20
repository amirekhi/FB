import fs from 'node:fs';

const src = 'C:/Users/Ekhteraeia/gradian-app/gradian-app/src/app/globals.css';
const dst = 'C:/Users/Ekhteraeia/GRADIAN_PROJECTS/gradian-form-builder/src/app/globals.css';
let css = fs.readFileSync(src, 'utf8');
css = css.replace(
  /@import\s+"\.\.\/gradian-ui\/layout\/intro\/pitch\/intro-gradian\.css";\r?\n/,
  '',
);
fs.writeFileSync(dst, css);
console.log('wrote', dst, 'len', css.length);
