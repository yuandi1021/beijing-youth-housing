const svgNamespace = 'http://www.w3.org/2000/svg';
const axisMaximum = 30;
const housingDenominator = 3300;
const number = new Intl.NumberFormat('zh-CN');
const percent = value => value.toFixed(1) + '%';

for (const grid of document.querySelectorAll('.dot-grid')) {
  const dots = document.createDocumentFragment();
  const highlighted = Number(grid.dataset.lit);
  for (let index = 0; index < 100; index++) {
    const dot = document.createElement('span');
    if (index < highlighted) dot.className = 'dot-lit';
    dots.append(dot);
  }
  grid.append(dots);
}

async function readJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

function span(className, text) {
  const element = document.createElement('span');
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function makeBar(share, side) {
  const track = span('mirror-track');
  track.setAttribute('aria-hidden', 'true');
  if (share === null) {
    track.append(span('mirror-unknown', '口径待核'));
    return track;
  }

  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.setAttribute('viewBox', `0 0 ${axisMaximum} 12`);
  svg.setAttribute('preserveAspectRatio', 'none');
  const bar = document.createElementNS(svgNamespace, 'rect');
  bar.setAttribute('x', side === 'jobs' ? axisMaximum - share : 0);
  bar.setAttribute('width', share);
  bar.setAttribute('height', 12);
  svg.append(bar);

  const label = span('mirror-value', percent(share));
  track.style.setProperty('--extent', `${share / axisMaximum * 100}%`);
  track.append(svg, label);
  return track;
}

function makeRow(district, jobShare, units) {
  const housingShare = units / housingDenominator * 100;
  const accessibleText = [
    district,
    `就业占比${jobShare === null ? '口径待核' : percent(jobShare)}`,
    `房源${number.format(units)}套`,
    `房源占比${percent(housingShare)}`,
  ].join('，');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'mirror-row mirror-columns';
  if (jobShare === null) button.classList.add('mirror-pending');
  button.setAttribute('aria-label', accessibleText);
  button.setAttribute('aria-pressed', 'false');

  const jobs = span('mirror-side mirror-jobs');
  jobs.append(makeBar(jobShare, 'jobs'));
  const housing = span('mirror-side mirror-housing');
  housing.append(makeBar(housingShare, 'housing'));
  const tooltip = span('mirror-tooltip', accessibleText);
  tooltip.setAttribute('aria-hidden', 'true');

  button.append(jobs, span('mirror-district', district), housing, tooltip);
  return button;
}

const rows = document.getElementById('mirror-rows');

async function renderMirror() {
  const [employment, housing] = await Promise.all([
    readJson('data/beijing-employment-2023.json'),
    readJson('data/july-housing-by-district.json'),
  ]);
  const jobs = Object.entries(employment.districtShares);
  const units = housing.unitsByDistrict;
  if (housing.batch !== '2026-07' || housing.totalUnits !== housingDenominator ||
      Object.values(units).reduce((total, count) => total + count, 0) !== housingDenominator ||
      jobs.length !== 16 || jobs.some(([, share]) => !Number.isFinite(share) || share < 0 || share > axisMaximum) ||
      !Object.hasOwn(units, '经开区') || Object.hasOwn(employment.districtShares, '经开区') ||
      Object.entries(units).some(([district, count]) =>
        (!Object.hasOwn(employment.districtShares, district) && district !== '经开区') ||
        !Number.isInteger(count) || count < 0 || count / housingDenominator * 100 > axisMaximum)) {
    throw new Error('District counts or percentages failed validation');
  }
  jobs.sort((a, b) => b[1] - a[1]);
  rows.replaceChildren(
    ...jobs.map(([district, share]) => makeRow(district, share, units[district] ?? 0)),
    makeRow('经开区', null, units['经开区']),
  );
}

let pinned = null;
function closePinned() {
  if (pinned) pinned.setAttribute('aria-pressed', 'false');
  pinned = null;
}

document.addEventListener('click', event => {
  const button = event.target.closest('.mirror-row');
  const wasPinned = button && button === pinned;
  closePinned();
  if (button && !wasPinned) {
    button.removeAttribute('data-dismissed');
    button.setAttribute('aria-pressed', 'true');
    pinned = button;
  } else if (wasPinned) {
    button.setAttribute('data-dismissed', '');
  }
});
rows.addEventListener('focusout', event => event.target.removeAttribute('data-dismissed'));
rows.addEventListener('pointerout', event => {
  const button = event.target.closest('.mirror-row');
  if (button && !button.contains(event.relatedTarget)) button.removeAttribute('data-dismissed');
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const button = event.target.closest('.mirror-row') ?? pinned;
  if (button) button.setAttribute('data-dismissed', '');
  closePinned();
});

renderMirror().catch(error => {
  rows.querySelector('[role="status"]').textContent = '暂时无法读取分区数据。可通过图下链接下载原始资料。';
  console.error(error);
});
