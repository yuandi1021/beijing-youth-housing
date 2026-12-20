import {budgetQuantiles, buildCurves, destinations, rankDistricts, routeKey, routeStatuses, sumUnits, validateRoutes} from './analysis.js';

const get = id => document.getElementById(id);
const integer = new Intl.NumberFormat('zh-CN');
const money = new Intl.NumberFormat('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const percent = value => new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2}).format(value) + '%';
const fetchJson = async path => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`无法读取 ${path}`);
  return response.json();
};

const nav = get('chapters');
const navButton = get('nav-toggle');
function toggleNav(open) {
  nav.classList.toggle('open', open);
  navButton.setAttribute('aria-expanded', String(open));
}
navButton.addEventListener('click', () => toggleNav(!nav.classList.contains('open')));
nav.addEventListener('click', event => {
  if (event.target.closest('a')) toggleNav(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleNav(false);
    navButton.focus();
  }
});

const navLinks = [...nav.querySelectorAll('a')];
function highlightChapter() {
  const current = [...navLinks].reverse().find(link => document.querySelector(link.hash).getBoundingClientRect().top <= 110);
  for (const link of navLinks) {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
let scrollFrame = 0;
addEventListener('scroll', () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    highlightChapter();
    scrollFrame = 0;
  });
}, {passive: true});
highlightChapter();

const tabs = [...document.querySelectorAll('[role=tab]')];
function showTab(active) {
  for (const tab of tabs) {
    const selected = active === tab;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    const panel = get(tab.getAttribute('aria-controls'));
    panel.hidden = !selected;
    const lazyFrame = panel.querySelector('iframe[data-src]');
    if (selected && lazyFrame) {
      lazyFrame.src = lazyFrame.dataset.src;
      lazyFrame.removeAttribute('data-src');
    }
  }
}
for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => showTab(tab));
  tab.addEventListener('keydown', event => {
    const next = {ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length,
      Home: 0, End: tabs.length - 1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showTab(tabs[next]);
    tabs[next].focus();
  });
}

const housingMap = get('housing-map');
addEventListener('message', event => {
  if (event.origin !== 'https://datawrapper.dwcdn.net' || event.source !== housingMap.contentWindow) return;
  const height = event.data?.['datawrapper-height']?.GePo5;
  if (Number.isFinite(height) && height >= 250 && height <= 1400) housingMap.height = Math.ceil(height);
});

function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = String(text);
  if (className) el.className = className;
  return el;
}

function makeTable(title, headers, rows) {
  const table = node('table');
  table.createCaption().textContent = title;
  const head = table.createTHead().insertRow();
  for (const label of headers) {
    const th = node('th', label);
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    const name = node('th', row[0]);
    name.scope = 'row';
    tr.append(name);
    for (const value of row.slice(1)) tr.insertCell().textContent = value;
  }
  return table;
}

function drawRanking(projects) {
  const rows = rankDistricts(projects).map(row => [
    row.name, row.projects, integer.format(row.units), money.format(row.weightedRent),
  ]);
  get('rent-table').replaceChildren(makeTable('7月各地区配租项目与套数', ['地区', '项目数', '套数', '加权公告单价（元／平方米·月）'], rows));
}

function showComparison(projects, records) {
  const ordered = [...projects].sort((a, b) => a.monthlyRent - b.monthlyRent);
  const mostSuppliedInChaoyang = projects.filter(project => project.district === '朝阳区')
    .reduce((previous, candidate) => candidate.units > previous.units ? candidate : previous);
  const cases = [
    [ordered[0], '本批估算月租最低'],
    [mostSuppliedInChaoyang, '朝阳区供应套数最多'],
    [ordered.at(-1), '本批估算月租最高'],
  ];
  const grid = get('comparison');
  grid.replaceChildren();
  for (const [project, reason] of cases) {
    const card = node('article', null, 'project');
    const price = node('strong', money.format(project.monthlyRent), 'price');
    price.append(node('small', ' 元／月'));
    const intro = node('div', null, 'project-intro');
    intro.append(node('p', `${project.district} · ${project.type}`, 'district-label'), node('h4', project.name), node('p', reason, 'reason'), price);
    card.append(intro);
    const description = node('dl');
    const subwayDistance = project.bikeKm != null ? `${project.bikeKm} 公里` : '区内未通地铁站';
    const descriptions = [
      ['房源套数', `${integer.format(project.units)} 套`],
      ['公告租金单价', `${project.unitRent} 元／平方米·月`],
      ['面积区间中点', `${project.areaMidpoint} 平方米`],
      ['运营站骑行距离', subwayDistance],
    ];
    if (project.bikeKm != null) descriptions.push(['最近运营站', project.subway]);
    for (const destination of destinations) {
      const route = records.get(routeKey(project.id, destination.id));
      const label = route?.status === 'ok' ? `${route.minutes} 分钟` : route ? routeStatuses[route.status] : '待查询';
      descriptions.push([`到${destination.name}（公共交通）`, label]);
    }
    for (const [label, value] of descriptions) {
      const row = node('div');
      row.append(node('dt', label), node('dd', value));
      description.append(row);
    }
    card.append(description);
    grid.append(card);
  }
}

function describeCoverage(result, routeData, routeError, expected, recorded) {
  const summary = get('route-summary');
  if (routeError) {
    summary.textContent = '路线数据读取或校验失败。当前预算筛选仍可使用。';
    return;
  }
  if (!recorded) {
    summary.textContent = `计划查询 ${expected} 条路线。预算筛选可查看房源套数，路线到齐后将按目的地绘制折线。`;
    return;
  }
  const available = result.entries.filter(entry => entry.hasKnownOutcome).length;
  const unknown = result.entries.some(entry => entry.coverage.missing.projects + entry.coverage.failed.projects > 0);
  const source = [routeData.provider, routeData.departure, routeData.queriedAt, routeData.strategy].filter(value => typeof value === 'string' && value.trim()).join(' · ');
  summary.textContent = [
    `本批已记录 ${recorded}／${expected} 条。`,
    available && unknown ? '当前曲线为已确认下限。' : '',
    available < destinations.length ? '部分目的地在当前预算下暂无可确认结果。' : '',
    source || '查询平台、出发时点和规划规则待核实。',
  ].join('');
}

function renderRouteTables({thresholds, entries}, recorded) {
  get('route-details').hidden = !recorded;
  if (!recorded) return;
  const coverage = entries.map(({destination, coverage}) => [
    destination.name, ...Object.keys(routeStatuses).map(status => `${coverage[status].projects} 项／${integer.format(coverage[status].units)} 套`),
  ]);
  get('route-table').replaceChildren(makeTable('路线状态与对应房源', ['目的地', ...Object.values(routeStatuses)], coverage));
  const rows = thresholds.map((minutes, i) => [
    minutes, ...entries.map(entry => entry.hasKnownOutcome ? `${integer.format(entry.points[i].units)} 套（${percent(entry.points[i].percent)}）` : '待确认'),
  ]);
  const visible = entries.some(entry => entry.hasKnownOutcome);
  get('curve-table').replaceChildren(...(visible ? [makeTable('累计套数与占全部3300套的比例', ['耗时上限（分钟）', ...destinations.map(dest => dest.name)], rows)] : []));
}

function renderChart(chart, result, routeError, recorded) {
  const overlay = get('route-empty');
  const willPlot = result.entries.some(entry => entry.hasKnownOutcome);
  overlay.hidden = willPlot && !!chart;
  overlay.textContent = routeError ? '路线数据读取或校验失败' :
    !chart ? '图表组件加载失败' : recorded ? '当前预算下暂无可确认路线' : '公共交通路线数据待补充';
  if (!chart) return;

  const max = Math.max(30, Math.ceil(result.thresholds.at(-1) / 30) * 30, willPlot ? 0 : 120);
  const series = result.entries.filter(entry => entry.hasKnownOutcome).map(({destination, points}) => {
    const data = points.map(p => [p.minutes, p.percent, p.units]);
    if (data.at(-1)[0] < max) data.push([max, data.at(-1)[1], data.at(-1)[2]]);
    return {
      name: destination.name, type: 'line', step: 'end', symbol: 'circle', showSymbol: data.length <= 20,
      data, itemStyle: {color: destination.color}, lineStyle: {width: 2.5},
    };
  });
  chart.setOption({
    animation: false,
    grid: {top: 24, right: 22, bottom: 49, left: 48},
    aria: {enabled: true},
    xAxis: {type: 'value', min: 0, max, name: '预计耗时上限（分钟）', nameLocation: 'middle', nameGap: 28, axisLine: {show: true}},
    yAxis: {type: 'value', min: 0, max: 100, interval: 25, axisLabel: {formatter: '{value}%'}, splitLine: {lineStyle: {color: '#e9e9e0'}}},
    tooltip: {
      show: willPlot, trigger: 'axis', confine: true, renderMode: 'richText',
      formatter: params => {
        if (!params.length) return '';
        return [`${params[0].value[0]} 分钟以内`, ...params.map(p =>
          `${p.seriesName}  ${integer.format(p.value[2])} 套 · ${percent(p.value[1])}`)].join('\n');
      },
    },
    series,
  }, {notMerge: true});
}

async function main() {
  const projects = await fetchJson('data/projects.json');
  if (!Array.isArray(projects) || sumUnits(projects) !== 3300 || projects.length !== 69) throw new Error('房源数据批次核验失败');
  drawRanking(projects);
  const budget = get('budget');
  const cuts = new Map();
  budgetQuantiles(projects).forEach((value, index) => {
    const title = ['P25', 'P50', 'P75'][index];
    cuts.set(value, [...(cuts.get(value) ?? []), title]);
  });
  for (const [value, labels] of cuts) {
    budget.add(new Option(`≤ ${money.format(value)} 元（${labels.join('／')}）`, String(value)));
  }
  budget.disabled = false;
  let routeData;
  let routeError = false;
  let records = new Map();
  const chartElement = get('commute-chart');
  const chart = globalThis.echarts?.init(chartElement, null, {renderer: 'canvas'});
  if (chart) new ResizeObserver(() => chart.resize()).observe(chartElement);

  const update = () => {
    const eligible = budget.value ? projects.filter(p => p.monthlyRent <= Number(budget.value)) : projects;
    get('budget-result').textContent = `预算内 ${eligible.length} 个项目，${integer.format(sumUnits(eligible))} 套房源`;
    const result = buildCurves(eligible, records, sumUnits(projects));
    describeCoverage(result, routeData, routeError, destinations.length * projects.length, records.size);
    renderChart(chart, result, routeError, records.size);
    renderRouteTables(result, records.size);
  };
  budget.addEventListener('change', update);
  update();
  try {
    routeData = await fetchJson('data/routes.json');
    records = validateRoutes(routeData, projects);
  } catch (error) {
    routeError = true;
    console.error(error);
  }
  showComparison(projects, records);
  update();
}

main().catch(error => {
  get('budget-result').textContent = '房源数据读取失败';
  get('comparison').textContent = '暂时无法读取项目数据。';
  get('route-empty').textContent = '房源数据读取失败';
  console.error(error);
});

const homePicker = document.getElementById('home-picker');
if (homePicker) {
  window.addEventListener('message', event => {
    if (event.source !== homePicker.contentWindow ||
        event.data?.type !== 'beijing-youth-housing:compare-resize') return;
    const height = event.data.height;
    if (Number.isInteger(height) && height >= 350 && height <= 2400) homePicker.height = height;
  });
  homePicker.contentWindow.postMessage({type:'beijing-youth-housing:compare-measure'}, '*');
}
