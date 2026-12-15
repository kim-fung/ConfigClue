export const baseStyle = `
:root {
  color-scheme: dark;
  --page: #111318; --panel: #1B1F27; --edge: #313744;
  --ink: #F4F5F7; --muted: #A9B0BF; --accent: #60D5CD;
  --warn: #FFC373; --error: #FF999D; --control: #727E95;
  --mono: ui-monospace, "Cascadia Code", Consolas, monospace;
}
* { box-sizing: border-box }
body {
  background: var(--page); color: var(--ink); margin: 0;
  font: 1rem/1.5 system-ui, sans-serif; font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
h1,h2,h3,p,dl,dd,ul,ol { margin: 0 }
h1,h2,h3 { line-height: 1.25; font-weight: 650; text-wrap: balance }
h1 { font-size: clamp(1.75rem, 4vw, 2.25rem); letter-spacing: -.035em }
h2 { font-size: 1.375rem; letter-spacing: -.02em }
h3 { font-size: 1.0625rem }
code,.mono { font: .9375rem/1.5 var(--mono); color: var(--ink) }
small,.small,dt { font-size: .875rem; color: var(--muted) }
a { color: var(--accent); text-underline-offset: .25em }
a:hover { text-decoration-thickness: 2px }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 4px }
.skip { position: absolute; left: 16px; top: 16px; padding: 8px 16px; background: var(--page); z-index: 1 }
.skip:not(:focus) { transform: translateY(-200%) }
.wrap { width: min(1200px, 100% - 80px); margin: auto }
.row,.line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px }
.row { justify-content: space-between }
.mast { border-bottom: 1px solid var(--edge); background: var(--panel) }
.mast .row { padding-block: 16px }
.brand { font-size: 1.125rem; font-weight: 700; letter-spacing: -.025em; display: flex; align-items: center; gap: 8px }
.brand::before {
  content: ""; width: 16px; height: 16px; background: var(--accent);
  border-radius: 50%; border: 3px solid var(--accent); box-shadow: inset 0 0 0 4px var(--panel);
}
.label { font: 600 .8125rem/1.45 var(--mono); letter-spacing: .06em; text-transform: uppercase; color: var(--accent) }
main { padding-bottom: 48px }
section { padding-top: 40px; scroll-margin-top: 8px }
section > * + *, .stack > * + * { margin-top: 16px }
.intro { max-width: 72ch; color: var(--muted) }
.intro > * + * { margin-top: 8px }
h1,.strong { color: var(--ink) }
.panel { border-radius: 12px; background: var(--panel); border: 1px solid var(--edge) }
.facts { display: flex; flex-wrap: wrap; gap: 16px 24px }
.facts > div { display: grid; gap: 4px }
.facts dd { font-size: 1.25rem; font-weight: 650 }
.accent { color: var(--accent) }
.warn { color: var(--warn) }
.error { color: var(--error) }
.pad { padding: 24px }
table { border-collapse: collapse; width: 100%; text-align: left; table-layout: fixed }
th,td { padding: 16px; vertical-align: top; font-size: .9375rem }
thead th { color: var(--muted); font-weight: 550; font-size: .875rem }
tbody tr { border-top: 1px solid var(--edge) }
tbody th { font-weight: 600 }
.total { text-align: right }
.share { max-width: 760px }
.share .facts { justify-content: space-between; margin-top: 24px }
@media (max-width: 900px) {
  .wrap { width: calc(100% - 48px) }
  section { padding-top: 32px }
  .pad { padding: 16px }
  th,td { padding: 12px }
}
@media (max-width: 600px) {
  .wrap { width: calc(100% - 32px) }
  .facts { gap: 8px 16px }
  .facts dd { font-size: 1.0625rem }
  .mast .row { gap: 8px }
}
@media print {
  :root {
    color-scheme: light; --page: white; --panel: white; --edge: #999; --ink: black;
    --muted: #333; --accent: #005651; --warn: #704000; --error: #8C0000;
  }
  .wrap { width: 100%; max-width: none }
  .skip,nav { display: none }
  section { padding-top: 16px }
  h1,h2,h3,thead { break-after: avoid }
  tr,li,.pad { break-inside: avoid }
  .panel { border-radius: 0 }
}
`;

export const detailStyle = `
nav a { color: var(--ink); font-size: .875rem; padding-block: 8px; text-decoration: none }
nav a:hover { color: var(--accent); text-decoration: underline }
.lead { gap: 24px }
.lead .intro { flex: 1 1 480px }
.note { font-weight: 550 }
.spotlight { margin-top: 24px }
.pair,.columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px }
.decision:only-child { grid-column: 1 / -1 }
.decision { padding: 16px; border-radius: 8px; border: 1px solid var(--edge); background: var(--page) }
.value { display: block; font: 600 1.5rem/1.35 var(--mono); margin-block: 8px }
.badge { display: inline-block; font-size: .8125rem; font-weight: 650; line-height: 1.4;
  border: 1px solid currentColor; border-radius: 5px; padding: 2px 8px; text-transform: capitalize }
.filters { gap: 16px }
button,select {
  font: inherit; font-size: .9375rem; min-height: 40px; padding: 8px 12px;
  color: var(--ink); background: var(--panel); border: 1px solid var(--control); border-radius: 6px;
}
button:hover,select:hover { cursor: pointer; border-color: var(--accent) }
label { display: flex; align-items: center; gap: 8px }
[hidden] { display: none !important }
.records { padding: 0; list-style: none }
.records li { padding: 24px }
.records li + li { border-top: 1px solid var(--edge) }
.finding > * + * { margin-top: 12px }
.steps { display: grid; grid-template-columns: 112px 1fr; gap: 8px; font-size: .9375rem }
.steps dt { font-weight: 600 }
.where { display: block }
.where small { margin-left: 8px }
.cell-label { display: none }
td small,td code { display: block; margin-top: 4px }
meter { display: block; width: 100%; height: 12px; margin-top: 8px; accent-color: var(--accent) }
meter::-webkit-meter-bar { background: var(--edge); border: none }
meter::-webkit-meter-optimum-value { background: var(--accent) }
meter::-moz-meter-bar { background: var(--accent) }
.records .entry { display: grid; grid-template-columns: minmax(160px, 1fr) minmax(0, 1.5fr) minmax(0, 2fr); gap: 16px; padding: 16px }
.entry small { display: block; margin: 4px 0 0 }
.entry p { font-size: .9375rem; margin-top: 4px }
.columns { gap: 24px }
.columns ul { padding-left: 20px; margin-top: 8px }
.columns li + li { margin-top: 8px }
.columns li::marker { color: var(--accent) }
@media screen and (max-width: 900px) {
  .records li { padding: 16px }
  .records .entry { grid-template-columns: 1fr 1.5fr }
  .entry > :last-child { grid-column: 1 / -1 }
  .filters label { flex-direction: column; align-items: stretch; gap: 4px }
  .filters { align-items: end }
  nav.line { row-gap: 0 }
}
@media screen and (max-width: 600px) {
  .pair,.columns,.records .entry,.steps { grid-template-columns: 1fr }
  .steps { gap: 4px }
  .steps dt:not(:first-child) { margin-top: 8px }
  .filters > * { flex: 1 1 100% }
  .filters { gap: 8px }
  .matrix,.matrix tbody,.matrix tr,.matrix th,.matrix td { display: block }
  .matrix thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
  .matrix tr { padding: 16px }
  .matrix tr:first-child { border-top: none }
  .matrix th,.matrix td { padding: 0 }
  .matrix td { margin-top: 12px }
  .cell-label { display: block; font-size: .875rem; color: var(--muted) }
}
@media (prefers-reduced-motion: reduce) {
  * { scroll-behavior: auto; transition: none; animation: none }
}
@media print {
  .filters,#showing,#no-matches,.jump,noscript { display: none !important }
  .finding[hidden] { display: block !important }
  .records li { padding: 12px }
}
`;
