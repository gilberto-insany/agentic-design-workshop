import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import * as iso from './vendor/iso-kit.mjs';

const kernel = readFileSync(new URL('./vendor/hairline/kernel.js', import.meta.url), 'utf8');
const { rings, prism } = runInNewContext(kernel + '\nHL', {}, { timeout: 1000 });

// A gantry plotter illustrates the three stops between a brief and a reviewed page.
// Bed and feet, work tray, pin clamps, image plates, gantry uprights, square rails,
// end stops, belt links, control console, keys, carriage, bearings and pen housing.
const width = 588;
const height = 364;
const bed = { x: -133, y: -59, w: 270, d: 125, r: 6 };
const sheet = { x: -103, y: -17, w: 193, d: 63, r: 3 };
const stops = [-70, -5, 59];
const projection = iso.fitProjection(
  [...iso.boxCorners(bed, -15, 1), [-114, -40, 76], [111, -16, 76]],
  width,
  height,
  { pad: 24, azimuth: 37, elevation: 33 },
);
const plan = (x, y, w, d, r = 1) => ({ x, y, w, d, r });
const line = (path, tone = 'lo', free) => iso.lineSvg(path, { tone, free });
const outline = (p, z, tone = 'lo') => line(iso.planOutline(p, z, projection, 4), tone);
const dots = (points, tone = 'mid', size = .72) => iso.dotsSvg(points.map(point => iso.iso(point, projection)), { tone, size });
// Draw rounded opaque solids with one silhouette and one inset crease.
const project = (x, y, z) => iso.iso([x, y, z], projection);
const [nearX, nearY] = iso.towardViewer(projection);
const facesViewer = ({ nu, nv }) => nu * nearX + nv * nearY > 0;
function solid(p, z, height, tone = 'mid') {
  const inset = Math.min(1.3, p.w * .2, p.d * .2);
  const [outer, inner] = rings(p.x, p.y, p.x + p.w, p.y + p.d, p.r, inset);
  const { sil, crease } = prism(project, facesViewer, outer, inner, z, z + height);
  return `<g><path class="plotter-shell" data-tone="${tone}" d="${sil}"/><path class="plotter-crease" d="${crease}"/></g>`;
}

function fasteners(p, z, inset, tone = 'mid') {
  return iso.corners(p, inset).map(([x, y]) =>
    outline(plan(x - 1.75, y - 1.75, 3.5, 3.5, .6), z, tone)
      + dots([[x, y, z]], tone, .55),
  ).join('');
}

const ground = [
  ...iso.corners(bed, 16)
    .sort((a, b) => iso.depthOf([...a, 0], projection) - iso.depthOf([...b, 0], projection))
    .flatMap(([x, y]) => [
      solid(plan(x - 10, y - 10, 20, 20, 3), -15, 2, 'lo'),
      solid(plan(x - 8, y - 8, 16, 16, 2), -13, 5, 'lo'),
    ]),
  solid(bed, -8, 8, 'lo'),
  solid(iso.insetPlan(bed, 2), 0, 1.4),
  outline(iso.insetPlan(bed, 7), 1.4),
  fasteners(bed, 1.4, 8),
];

const frontScale = plan(-112, 52, 206, 8);
const bedTicks = iso.topTicks(-108, 88, 5, 5, 52, 2.15, [2.6, 5.4], projection);
ground.push(solid(frontScale, 1.4, .75), line(bedTicks.minor), line(bedTicks.major, 'mid'));

const platen = plan(-108, -22, 203, 72, 4);
const paper = [
  solid(platen, 1.4, 3),
  outline(iso.insetPlan(platen, 2), 4.4),
  solid(sheet, 4.4, .75, 'hi'),
];
for (const [x, y] of iso.corners(platen, 3.5)) {
  const foot = plan(x - 3.4, y - 3.4, 6.8, 6.8);
  paper.push(solid(foot, 4.4, .75), solid(iso.insetPlan(foot, 1.2), 5.15, 1.1), dots([[x, y, 6.25]]));
}

function drawStation(x, index) {
  const panel = plan(x - 26, -11, 52, 51, 2);
  const miniature = [outline(panel, 5.15, 'mid'), outline(plan(x - 21, -6, 42, 6), 5.15)];
  const marks = index === 0
    ? [[-21, 5, 32, 3], [-21, 12, 39, 3], [-21, 19, 34, 3], [-21, 26, 40, 3], [-21, 33, 27, 3]]
    : index === 1
      ? [[-21, 5, 42, 14], [-21, 24, 12, 11], [-6, 24, 12, 11], [9, 24, 12, 11]]
      : [[-21, 5, 15, 19], [-2, 5, 23, 4], [-2, 13, 20, 3], [-2, 19, 16, 5], [-21, 29, 42, 6]];

  marks.forEach(([dx, y, w, d], mark) => miniature.push(outline(plan(x + dx, y, w, d), 5.15, mark === 0 ? 'hi' : 'lo')));
  miniature.push(outline(panel, 5.15, 'lit'));
  return iso.groupSvg(miniature, { class: 'plot-station', 'data-station': index });
}
paper.push(...stops.map(drawStation));

function upright(x) {
  const footing = plan(x - 9, -33, 18, 29, 2);
  return [
    solid(footing, 1.4, 3.6),
    fasteners(footing, 5, 3),
    solid(plan(x - 6, -29, 12, 20), 5, 10),
    solid(plan(x - 4, -27, 8, 15), 15, 48, 'mid'),
    solid(plan(x - 7, -29, 14, 19), 63, 6),
    solid(plan(x - 7, -29, 14, 19), 69, 4, 'hi'),
    fasteners(plan(x - 7, -29, 14, 19), 73, 3),
  ];
}

const beam = [-116, 107].sort((a, b) => iso.depthOf([a, 0, 0], projection) - iso.depthOf([b, 0, 0], projection)).flatMap(upright);
beam.push(
  solid(plan(-111, -29, 213, 15, 1.6), 60, 9),
  solid(plan(-110, -27, 211, 10), 69, 2.4),
  solid(plan(-108, -25, 207, 5), 71.4, 1.2, 'hi'),
  outline(plan(-104, -24.3, 200, 3.5), 72.6),
);
for (const x of [-103, 90]) {
  const end = plan(x, -27, 9, 11);
  beam.push(solid(end, 72.6, 3, 'hi'), dots([[x + 4.5, -21.5, 75.6]]));
}
beam.push(dots(Array.from({ length: 25 }, (_, index) => [-88 + index * 7, -23.3, 72.6]), 'mid', .57));

const controlPanel = plan(106, 20, 23, 32, 2);
const console = [
  solid(controlPanel, 1.4, 4),
  solid(iso.insetPlan(controlPanel, 1.5), 5.4, 1.8),
  outline(plan(111, 24, 13, 8), 7.2, 'hi'),
  dots([[115, 28, 7.2], [120, 28, 7.2]], 'hi', .9),
  ...[111, 117, 123].map(x => solid(plan(x, 36, 3.5, 3.5), 7.2, 1.2, 'hi')),
  ...[111, 117, 123].map(x => solid(plan(x, 43, 3.5, 3.5), 7.2, 1.2)),
];

const carriageTop = plan(-15, -26, 30, 24, 2.2);
const carriage = [
  solid(plan(-1.9, -8, 3.8, 3.8, .45), 10, 27, 'hi'),
  solid(plan(-3.8, -10, 7.6, 7.6), 35, 6),
  solid(plan(-8, -13, 16, 13, 1.4), 41, 12),
  solid(plan(-12, -16, 24, 16, 1.7), 53, 9),
  solid(plan(-17, -23, 34, 19, 1.8), 62, 5, 'hi'),
  solid(carriageTop, 67, 12, 'hi'),
  solid(iso.insetPlan(carriageTop, 2), 79, 2.4),
  outline(iso.insetPlan(carriageTop, 3), 81.4, 'hi'),
  fasteners(carriageTop, 81.4, 4, 'hi'),
  ...[-7, -2, 3].map(x => outline(plan(x, -18, 2.1, 8, .6), 81.4, 'mid')),
  dots([[8, -12, 81.4]], 'hi', 1.15),
];
const [dx, dy] = iso.axisVector(projection, [1, 0, 0]);
const light = !process.argv.includes('--dark');
const poseFlag = process.argv.indexOf('--pose');
const pose = poseFlag > -1 ? Math.max(0, Math.min(stops.length - 1, Number(process.argv[poseFlag + 1]) || 0)) : 0;
const body = [
  ...ground,
  ...paper,
  ...beam,
  ...console,
  iso.groupSvg(carriage, { 'data-carriage': '', transform: iso.translateAlong(projection, [stops[pose], 0, 0]) }),
];
const svg = iso.figureSvg({ width, height, body, standalone: light ? 'light' : 'dark', label: 'Bancada de plotagem isométrica. O cabeçote percorre três estações sobre uma prancha de design.' }).replace('</style>', `
.iso[data-theme="dark"]{--anatomy-paper:#171719;--anatomy-hi:#8d8589;--anatomy-mid:#716a6e;--anatomy-lo:#514b50;--anatomy-faint:#343136;--anatomy-lit:#e9a38e;--anatomy-weight:.6px}
.iso[data-theme="light"]{--anatomy-paper:#f7f6f2;--anatomy-hi:#706558;--anatomy-mid:#84796e;--anatomy-lo:#a59b8f;--anatomy-faint:#c7bcad;--anatomy-lit:#b73d29;--anatomy-dot:#776c60;--anatomy-weight:.66px}
.plotter-shell,.plotter-crease{stroke-linejoin:round;stroke-linecap:round;stroke-width:.7px}
.plotter-shell{fill:var(--anatomy-paper);stroke:var(--anatomy-mid)}
.plotter-shell[data-tone="hi"]{stroke:var(--anatomy-hi)}
.plotter-shell[data-tone="lo"]{stroke:var(--anatomy-lo)}
.plotter-crease{fill:none;stroke:var(--anatomy-faint);stroke-width:.54px}
</style>`);
const proof = process.argv[process.argv.indexOf('--proof') + 1];
if (process.argv.includes('--proof') && proof) {
  mkdirSync(proof, { recursive: true });
  writeFileSync(join(proof, `plotter-${light ? 'light' : 'dark'}-${pose + 1}.html`), iso.pageHtml({
    title: 'Bancada Agentic Design', theme: light ? 'light' : 'dark',
    body: iso.plateHtml({ fig: '01', title: 'Bancada de plotagem', hint: 'Cabeçote sobre a prancha', readout: `Estação ${pose + 1}/3`, body: svg }),
  }));
} else {
  const poster = svg.replace('</style>', `
.plot-station .iso-line[data-tone="lit"]{opacity:0}
[data-station="0"] .iso-line[data-tone="lit"]{opacity:1}
</style>`);
  writeFileSync(new URL('../dist/assets/plotter.svg', import.meta.url), poster);
  writeFileSync(new URL('../dist/plotter-art.js', import.meta.url),
    `export const plotter = ${JSON.stringify({ svg, stops, axis: [dx, dy] })};\n`);
}
