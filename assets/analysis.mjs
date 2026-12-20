// All unit-based calculations retain the entire July batch as their reference population.
export const destinations = [
  {id: 'guomao', name: '国贸', color: '#2367a2'},
  {id: 'zhongguancun', name: '中关村', color: '#805895'},
  {id: 'wangjing', name: '望京', color: '#ac6242'},
];

export const routeStatuses = {
  ok: '查询成功', unreachable: '确认不可达', failed: '查询失败', missing: '缺失',
};

export const sumUnits = projects => projects.reduce((total, p) => total + p.units, 0);

export function budgetQuantiles(projects) {
  const ranked = [...projects].sort((a, b) => a.monthlyRent - b.monthlyRent);
  const units = sumUnits(ranked);
  return [0.25, 0.5, 0.75].map(fraction => {
    let cumulative = 0;
    return ranked.find(p => (cumulative += p.units) >= units * fraction).monthlyRent;
  });
}

export function rankDistricts(projects) {
  const districts = new Map();
  for (const project of projects) {
    const row = districts.get(project.district) ?? {name: project.district, projects: 0, units: 0, rentSum: 0};
    row.projects++;
    row.units += project.units;
    row.rentSum += project.unitRent * project.units;
    districts.set(project.district, row);
  }
  return [...districts.values()]
    .map(row => ({...row, weightedRent: row.rentSum / row.units}))
    .sort((a, b) => b.weightedRent - a.weightedRent);
}

export function routeKey(projectId, destination) {
  return JSON.stringify([projectId, destination]);
}

export function validateRoutes(data, projects) {
  if (!Array.isArray(data?.records)) throw new Error('路线 records 必须是数组');
  const projectIds = new Set(projects.map(p => p.id));
  const destinationIds = new Set(destinations.map(dest => dest.id));
  const records = new Map();
  for (const row of data.records) {
    if (!row || !projectIds.has(row.projectId) || !destinationIds.has(row.destination) || !Object.hasOwn(routeStatuses, row.status)) {
      throw new Error('存在无效的项目编号、目的地或路线状态');
    }
    const key = routeKey(row.projectId, row.destination);
    if (records.has(key)) throw new Error('同一项目和目的地存在重复路线');
    if (row.status === 'ok' ? !Number.isFinite(row.minutes) || row.minutes <= 0 : row.minutes != null) {
      throw new Error('查询成功的耗时须为正数，其余状态的耗时须留空');
    }
    records.set(key, row);
  }
  return records;
}

export function buildCurves(projects, records, allUnits) {
  const output = destinations.map(destination => {
    const coverage = Object.fromEntries(Object.keys(routeStatuses).map(status => [status, {projects: 0, units: 0}]));
    const successful = [];
    for (const p of projects) {
      const route = records.get(routeKey(p.id, destination.id));
      const status = route?.status ?? 'missing';
      coverage[status].projects++;
      coverage[status].units += p.units;
      if (status === 'ok') successful.push({minutes: route.minutes, units: p.units});
    }
    return {destination, coverage, successful: successful.sort((a, b) => a.minutes - b.minutes)};
  });
  const thresholds = [...new Set([0, ...output.flatMap(entry => entry.successful.map(row => row.minutes))])].sort((a, b) => a - b);
  for (const entry of output) {
    let i = 0;
    let units = 0;
    entry.hasKnownOutcome = entry.coverage.ok.projects + entry.coverage.unreachable.projects > 0;
    entry.points = thresholds.map(minutes => {
      while (i < entry.successful.length && entry.successful[i].minutes <= minutes) units += entry.successful[i++].units;
      return {minutes, units, percent: 100 * units / allUnits};
    });
  }
  return {thresholds, entries: output};
}
