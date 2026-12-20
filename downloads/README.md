# 住进保障房，上班有多远？

北京3300套青年保障房的租金与就业可达性观察。作者为第二组王元佑、袁迪、张怡雯。

## 本地预览

解压后在项目根目录执行。网站的静态目录为 `dist/`。

```sh
python3 -m http.server 8000 --directory dist
```

用浏览器打开 `http://localhost:8000/`。通过 HTTP 启动后，浏览器才能正常读取 JSON 模块与数据。Datawrapper 在线地图需要联网，原版离线图、预算和对照模块均可由本地服务器提供。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `dist/index.html` | 六章专题正文、图表嵌入和资料入口 |
| `dist/assets/` | 样式、交互代码、计算模块、ECharts 及开源许可、汇报图源 |
| `dist/charts/{ranking,mono,district}.html` | 三份上传 HTML 的字节级副本，文件名改为简短的英文名 |
| `dist/data/original/` | 上传的两份 Excel 和一份全量 CSV，保留原名与原内容 |
| `dist/data/datawrapper-GePo5-v7.csv` | Datawrapper 地图 v7 发布的原始数据 |
| `dist/data/projects.json` | 核对后的7月派生数据，项目编号沿用全量 CSV |
| `dist/data/routes.json` | 公共交通路线输入，已录入207个组合，206条有效耗时，1条未取得合规方案 |
| `scripts/prepare_data.py` | 核对项目键、两批资料、原图样本、租金与距离，生成 `projects.json` |
| `资料核对.md` | 源文件清单、统计口径、核对结果与待确认事项 |
| `source/` | 源码包内的原始小组汇报 |

## 更新项目资料

保留旧版本，并将校对后的对应批次文件放进 `dist/data/` 和 `dist/data/original/`。运行数据脚本前安装 Python 3 的 `openpyxl`（只读 Excel）。开源图表库已随包提供。

```sh
python3 -m pip install openpyxl
python3 scripts/prepare_data.py
```

脚本锁定本专题的50条5月记录、69条7月记录和64条分析记录，并重算区级排名、相关系数和拟合。若后续更换研究批次，应同时更新核验基准、正文和原图。重新生成文件后刷新浏览器。核验没有对源文件写入任何内容。

## 补录路线

在 `dist/data/routes.json` 顶层填写 `provider`（平台）、`departure`（统一出发场景及当地时区）、`queriedAt`（查询时间）、`strategy`（方案选择规则）、`origins`（起点口径及版本），并在 `destinationPoints` 填写三个终点的明确入口、坐标或 POI 标识。

在 `records` 中，每行填写 `projectId`、`destination`、`status` 和 `minutes`。项目编号见全量 CSV 或 `projects.json`。目的地取 `guomao`、`zhongguancun` 或 `wangjing`。同一项目和目的地只接受一条路线。

| 状态 | 分钟值 | 用法 |
| --- | --- | --- |
| `ok` | 大于0的数字，可带小数 | 平台返回有效公共交通路线 |
| `unreachable` | `null` | 已核查且确认没有符合查询条件的路线 |
| `failed` | `null` | 超时、报错等查询失败 |
| `missing` | `null` | 尚未查询或结果缺失。也可省略该组合 |

本批有207个组合。保留各次查询原始响应、明确起终点、时间、查询规则和状态依据。路线数据有覆盖缺口时，折线仅显示已确认满足条件的下限。对未获得任何可判定结果的目的地省略整条线。覆盖表统计当前预算内的项目数与套数。分母始终为3300套。预算上限使用按套数排序的估算月租 P25、P50、P75；恰好等于预算和耗时门槛的项目纳入。累计曲线按已知耗时节点阶梯增长。

## 部署和提交

将 `dist/` 作为静态站点发布目录。使用现成静态托管时上传此目录的全部内容，确保 `index.html` 位于站点根目录，并保留各子目录。GitHub Pages 可把 `dist/` 内容复制到发布分支根目录并在 Pages 设置中选择该分支。无需后端、构建命令和地图 API 密钥。登录受限的预览链接仅用于核对，面向课程阅卷时可按课程权限要求上传静态目录或提交 ZIP。

源码 ZIP 内含 `dist/`、说明和原始 PPT。解压后若需重新发布同一源码下载入口，请先将交付的 ZIP 复制到 `dist/downloads/beijing-youth-housing.zip`；压缩包刻意不包含自身。

## 更新通勤背景与区级对照

- 通勤点阵的两组百分比、平均分钟数及出处位于 `dist/index.html`。更新百分点时，两组大字与对应的 `data-lit` 数值应同步修改。
- 就业占比独立存放在 `dist/data/beijing-employment-2023.json`，沿用经济普查表2的官方值。更换统计资料时同步更新图注、年份、参考链接和正文。
- 镜像图的房源输入为 `dist/data/july-housing-by-district.json`。执行 `python3 scripts/prepare_housing_distribution.py` 可由7月原始 CSV 重新生成。脚本按地区累加套数并校验69个项目及3300套。图中经开区单列，就业边界待确认。

## 就业可达性更新

data/original/commute.csv 是路线清洗表，按项目编号和目的地编号关联。D01、D02、D03 依次对应国贸、中关村、望京。SUCCESS 读取预计耗时，NO_VALID_ROUTE 在 routes.json 中保留原状态并按 missing 处理，分钟数为空。项目对照和精确筛选读取 routes.json。
两张 Flourish 图为内嵌数据的独立文件，更新路线时需同步导出 charts/reachable.html 和 charts/cumulative.html，并复算网页正文与表格。嵌入版仅读取自身地址，避免沙盒跨域访问父窗口。
整数预算为1700、2340、3140元及不限。按清洗表估算月租和预计耗时筛选，含边界，每个目的地分别累加套数。条形图取60和90分钟，折线图按30至210分钟、每5分钟一档除以3300转为百分比。4个项目的月租与地图表相差0.01元，不影响整数分组。

项目对照中的双项目比较器位于 charts/compare.html，内嵌数据对应 commute.csv。更新路线或估算租金时同步更新 widget-data，租金单位为分，路线依次记录预计单程分钟数和全年往返小时数，缺失保留 null。
