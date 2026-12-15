// Genera src/styles/light-theme.generated.css: overrides (html.light) de las utilidades oscuras usadas en src/.
// Ejecutar después de agregar componentes con clases slate/blancas nuevas: pnpm theme:light
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src');
const outFile = join(srcDir, 'styles', 'light-theme.generated.css');

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : ['.tsx', '.jsx', '.ts'].includes(extname(p)) ? [p] : [];
  });
const text = walk(srcDir).map((p) => readFileSync(p, 'utf8')).join('\n');

const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const color = (h, a) => (a === undefined || a >= 1 ? h : `rgba(${hexRgb(h).join(', ')}, ${+a.toFixed(2)})`);
const veil = (a) => `rgba(15, 23, 42, ${+Math.min(a, 1).toFixed(2)})`;

const SLATE_BG = { 950: '#f1f5f9', 900: '#f8fafc', 800: '#e2e8f0', 700: '#cbd5e1', 600: '#94a3b8' };
const SLATE_TEXT = { white: '#0f172a', 50: '#0f172a', 100: '#0f172a', 200: '#1e293b', 300: '#334155', 400: '#475569', 500: '#64748b', 600: '#94a3b8' };
const SLATE_BORDER = { 800: '#e2e8f0', 700: '#cbd5e1', 600: '#94a3b8' };
const HEX_BG = { '0b0f19': '#f1f5f9', '0f172a': '#ffffff', '0a0d24': '#ffffff' };
// [tono 50, tono 600, tono 700]
const PAL = {
  emerald: ['#ecfdf5', '#059669', '#047857'], cyan: ['#ecfeff', '#0891b2', '#0e7490'],
  rose: ['#fff1f2', '#e11d48', '#be123c'], amber: ['#fffbeb', '#d97706', '#b45309'],
  purple: ['#faf5ff', '#9333ea', '#7e22ce'], pink: ['#fdf2f8', '#db2777', '#be185d'],
  blue: ['#eff6ff', '#2563eb', '#1d4ed8'], sky: ['#f0f9ff', '#0284c7', '#0369a1'],
  indigo: ['#eef2ff', '#4f46e5', '#4338ca'], violet: ['#f5f3ff', '#7c3aed', '#6d28d9'],
  teal: ['#f0fdfa', '#0d9488', '#0f766e'], green: ['#f0fdf4', '#16a34a', '#15803d'],
  red: ['#fef2f2', '#dc2626', '#b91c1c'], yellow: ['#fefce8', '#ca8a04', '#a16207'],
  orange: ['#fff7ed', '#ea580c', '#c2410c'], lime: ['#f7fee7', '#65a30d', '#4d7c0f'],
};

const esc = (cls) => cls.replace(/([:/[\]#.])/g, '\\$1');

// Elementos con fondo de color sólido: conservan el texto blanco
const SOLID = ['emerald', 'cyan', 'rose', 'amber', 'red', 'indigo', 'blue', 'green', 'purple']
  .flatMap((c) => ['400', '500', '600', '700'].map((s) => `[class~="bg-${c}-${s}"]`))
  .concat(['[class*="bg-gradient"]', '[class*="btn-emerald"]', '[class*="btn-cyan"]'])
  .join(', ');

const tokenRe = /(?<![\w-])((?:hover:|focus:|placeholder:|group-hover:)?(?:bg|text|border|divide|via)-[a-z0-9[\]#]+(?:-[0-9]+)?(?:\/[0-9]+)?)/g;
const tokens = [...new Set([...text.matchAll(tokenRe)].map((m) => m[1]))].sort();

const rules = [];
for (const tok of tokens) {
  const m = tok.match(/^(hover:|focus:|placeholder:|group-hover:)?(bg|text|border|divide|via)-(.+?)(?:\/(\d+))?$/);
  if (!m) continue;
  const [, variant, prop, name, alpha] = m;
  const a = alpha ? Number(alpha) / 100 : undefined;
  const slate = name.startsWith('slate-') ? name.slice(6) : null;
  let decl = null;

  if (prop === 'bg') {
    if (slate && SLATE_BG[slate]) decl = `background-color: ${color(SLATE_BG[slate], a)}`;
    else if (name.startsWith('[#') && HEX_BG[name.slice(2, -1).toLowerCase()]) {
      const h = name.slice(2, -1).toLowerCase();
      // #0b0f19 con transparencia = fondo de modal: velo oscuro suave
      decl = `background-color: ${h === '0b0f19' && a ? veil(a * 0.45) : color(HEX_BG[h], a)}`;
    } else if (name === 'white' && a !== undefined) decl = `background-color: ${veil(a * 1.5)}`;
    else {
      const cm = name.match(/^([a-z]+)-(900|950)$/);
      if (cm && PAL[cm[1]]) decl = `background-color: ${color(PAL[cm[1]][0], a === undefined || a >= 0.5 ? undefined : Math.min(a * 3, 1))}`;
    }
  } else if (prop === 'text') {
    if (name === 'white' || (slate && SLATE_TEXT[slate])) decl = `color: ${color(SLATE_TEXT[name === 'white' ? 'white' : slate], a)}`;
    else {
      const cm = name.match(/^([a-z]+)-(50|100|200|300|400)$/);
      if (cm && PAL[cm[1]]) decl = `color: ${color(cm[2] === '400' ? PAL[cm[1]][1] : PAL[cm[1]][2], a)}`;
    }
  } else if (prop === 'border' || prop === 'divide') {
    if (slate && SLATE_BORDER[slate]) decl = `border-color: ${color(SLATE_BORDER[slate], a)}`;
    else if (name === 'white' && a !== undefined) decl = `border-color: ${veil(a * 1.2)}`;
  } else if (prop === 'via' && slate) {
    decl = '--tw-gradient-stops: var(--tw-gradient-from), #f8fafc var(--tw-gradient-via-position), var(--tw-gradient-to)';
  }
  if (!decl) continue;

  let sel = `.${esc(tok)}`;
  if (prop === 'divide') sel += ' > :not([hidden]) ~ :not([hidden])';
  if (variant === 'hover:') sel += ':hover';
  else if (variant === 'focus:') sel += ':focus';
  else if (variant === 'placeholder:') sel += '::placeholder';
  else if (variant === 'group-hover:') sel = `.group:hover ${sel}`;
  if (prop === 'text' && !variant && ['white', 'slate-50', 'slate-100'].includes(name)) {
    sel += `:not(${SOLID}):not(:where(${SOLID}) *)`;
  }
  rules.push(`html.light ${sel} { ${decl}; }`);
}

writeFileSync(outFile, `/* Generado por scripts/gen-light-theme.mjs (pnpm theme:light). No editar a mano. */\n${rules.join('\n')}\n`);
console.log(`light-theme: ${rules.length} reglas -> ${outFile}`);
