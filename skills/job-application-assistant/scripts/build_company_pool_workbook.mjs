#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const scriptDir = path.dirname(new URL(import.meta.url).pathname);
const skillDir = path.resolve(scriptDir, "..");
const outputPath = process.argv[2] || path.join(skillDir, "assets", "company-pool-seed.xlsx");
const previewDir = process.argv[3] || path.resolve(skillDir, "../../work/company-pool-previews");

function namedSector(sector, names) {
  return names.map((name) => ({ name, sector }));
}

const chineseListed = [
  ...namedSector("互联网与平台", ["腾讯控股", "阿里巴巴集团", "百度", "京东集团", "网易", "美团", "小米集团", "拼多多", "快手", "携程集团", "哔哩哔哩", "微博", "满帮集团", "贝壳", "BOSS直聘"]),
  ...namedSector("企业软件与数字化", ["金山软件", "金蝶国际", "用友网络", "科大讯飞", "三六零"]),
  ...namedSector("通信与硬件", ["中兴通讯", "中国移动", "中国电信", "中国联通", "海康威视", "大华股份", "京东方A", "TCL科技", "立讯精密", "歌尔股份", "舜宇光学科技"]),
  ...namedSector("半导体", ["韦尔股份", "兆易创新", "澜起科技", "中芯国际", "华虹半导体", "北方华创", "中微公司", "寒武纪", "龙芯中科", "瑞芯微", "卓胜微"]),
  ...namedSector("汽车与出行", ["比亚迪", "吉利汽车", "长城汽车", "上汽集团", "广汽集团", "长安汽车", "理想汽车", "蔚来", "小鹏汽车", "零跑汽车"]),
  ...namedSector("新能源", ["宁德时代", "亿纬锂能", "国轩高科", "中创新航", "隆基绿能", "阳光电源", "天合光能", "晶科能源", "晶澳科技", "金风科技"]),
  ...namedSector("工业与自动化", ["汇川技术", "三一重工", "中联重科", "埃斯顿"]),
  ...namedSector("消费电子与家电", ["美的集团", "海尔智家", "格力电器", "海信家电", "石头科技", "科沃斯", "公牛集团"]),
  ...namedSector("消费与零售", ["安踏体育", "李宁", "波司登", "农夫山泉", "伊利股份", "蒙牛乳业", "青岛啤酒"]),
  ...namedSector("医药与医疗", ["华润三九", "迈瑞医疗", "恒瑞医药", "药明康德", "药明生物", "百济神州", "信达生物", "复星医药"]),
  ...namedSector("金融服务", ["中国平安", "招商银行", "中信证券", "中金公司", "华泰证券", "东方财富"]),
  ...namedSector("物流、能源与资源", ["顺丰控股", "圆通速递", "中通快递", "中国海油", "中国神华", "紫金矿业"]),
  ...namedSector("新能源", ["禾迈股份"]),
  ...namedSector("汽车与出行", ["奇瑞汽车"]),
  ...namedSector("人工智能", ["虹软科技", "凌云光"]),
  ...namedSector("通信与硬件", ["新易盛", "AAC瑞声科技"]),
  ...namedSector("化工与新材料", ["宜宾天原集团"]),
  ...namedSector("半导体", ["芯原股份"]),
];

const multinationalForeign = [
  ...namedSector("软件与云", ["Microsoft", "Google", "Amazon Web Services", "Apple", "IBM", "Oracle", "SAP", "Salesforce", "Adobe", "Cisco"]),
  ...namedSector("半导体", ["Intel", "AMD", "NVIDIA", "Qualcomm", "Broadcom", "Texas Instruments", "Analog Devices", "NXP Semiconductors", "Infineon Technologies", "STMicroelectronics", "Micron Technology", "Samsung Electronics", "SK hynix"]),
  ...namedSector("电子与工业科技", ["Sony", "Panasonic", "Siemens", "Schneider Electric", "ABB", "Bosch", "Honeywell", "Emerson", "Rockwell Automation", "Eaton", "Johnson Controls", "Philips"]),
  ...namedSector("医药与医疗", ["Medtronic", "Roche", "Novartis", "Pfizer", "AstraZeneca", "Sanofi", "GSK", "Bayer", "MSD", "Eli Lilly", "Novo Nordisk", "Boehringer Ingelheim", "Danaher", "Thermo Fisher Scientific", "Agilent Technologies", "Stryker", "Boston Scientific", "Becton Dickinson", "Johnson & Johnson"]),
  ...namedSector("消费品", ["Procter & Gamble", "Unilever", "L'Oréal", "Nestlé", "Mondelez International", "Mars", "Coca-Cola", "PepsiCo", "Nike", "adidas"]),
  ...namedSector("零售与餐饮", ["IKEA", "Decathlon", "Walmart", "Costco", "Starbucks", "McDonald's"]),
  ...namedSector("汽车与出行", ["BMW Group", "Mercedes-Benz", "Volkswagen Group", "Audi", "Porsche", "Tesla", "Toyota", "Honda", "Nissan", "Hyundai Motor", "Volvo Cars", "Ford", "General Motors", "Continental", "ZF", "Valeo", "Aptiv", "Michelin"]),
  ...namedSector("物流", ["DHL", "FedEx", "Maersk", "UPS"]),
  ...namedSector("金融与专业服务", ["HSBC", "Standard Chartered", "Citi", "JPMorgan Chase", "Goldman Sachs", "Morgan Stanley", "UBS", "Accenture"]),
  ...namedSector("金融与专业服务", ["McKinsey & Company", "Kearney"]),
];

const unicornHighGrowth = [
  ...namedSector("互联网与平台", ["ByteDance", "Huawei", "Ant Group", "SHEIN", "Xiaohongshu", "DJI", "miHoYo", "Didi", "Cainiao", "Lalamove"]),
  ...namedSector("金融科技", ["WeBank", "MYbank", "Airwallex", "XTransfer", "PingPong"]),
  ...namedSector("人工智能", ["DeepSeek", "Zhipu AI", "Moonshot AI", "MiniMax", "Baichuan AI", "StepFun", "01.AI", "SiliconFlow", "ModelBest", "Shengshu Technology", "HeyGen"]),
  ...namedSector("自动驾驶", ["Momenta", "DeepRoute.ai", "AutoX", "Nullmax", "QCraft", "Haomo.AI"]),
  ...namedSector("半导体", ["CXMT", "YMTC", "UNISOC", "Biren Technology", "Enflame", "Iluvatar CoreX", "MetaX", "Sophgo", "SiEngine Technology", "Chipone Technology"]),
  ...namedSector("机器人", ["Unitree Robotics", "AgiBot", "Fourier Intelligence", "Galbot", "LimX Dynamics", "RobotEra", "Booster Robotics", "Pudu Robotics", "Gaussian Robotics", "Geek+", "Hai Robotics", "Quicktron", "Youibot Robotics", "JAKA Robotics", "Flexiv", "Mech-Mind Robotics", "Rokae", "Standard Robots"]),
  ...namedSector("商业航天", ["LandSpace", "Galactic Energy", "iSpace", "Space Pioneer", "Orienspace", "CAS Space"]),
  ...namedSector("新能源与智能硬件", ["Envision Energy", "SVOLT Energy", "EcoFlow", "Dreame Technology", "Narwal Robotics", "Baseus", "XREAL", "Rokid", "RayNeo"]),
  ...namedSector("新消费", ["Heytea", "Manner Coffee", "Genki Forest", "Saturnbird Coffee", "URBAN REVIVO", "KK Group"]),
  ...namedSector("游戏", ["Lilith Games", "FunPlus", "4399", "Hypergryph", "Papergames", "Century Games"]),
  ...namedSector("企业软件与数据", ["PingCAP", "OceanBase", "StarRocks", "Vesoft", "Zilliz", "DolphinDB", "SelectDB", "Kyligence", "Sensors Data", "GrowingIO", "Shumei Technology", "eSignGlobal", "PatSnap"]),
];

const stateOwnedEnterprise = [
  ...namedSector("能源与电力", ["国家电网有限公司", "中国南方电网有限责任公司", "中国核工业集团有限公司", "中国广核集团有限公司", "中国华能集团有限公司", "中国大唐集团有限公司", "中国华电集团有限公司", "国家电力投资集团有限公司", "中国长江三峡集团有限公司", "国家能源投资集团有限责任公司", "中国能源建设集团有限公司", "中国电力建设集团有限公司", "中国石油天然气集团有限公司", "中国石油化工集团有限公司", "中国中化控股有限责任公司", "国家开发投资集团有限公司", "中国煤炭科工集团有限公司", "中国中煤能源集团有限公司", "中国节能环保集团有限公司", "中国安能建设集团有限公司"]),
  ...namedSector("国防科技与高端制造", ["中国机械工业集团有限公司", "中国航空工业集团有限公司", "中国航空发动机集团有限公司", "中国航天科技集团有限公司", "中国航天科工集团有限公司", "中国船舶集团有限公司", "中国兵器工业集团有限公司", "中国兵器装备集团有限公司", "中国电子科技集团有限公司", "中国电子信息产业集团有限公司", "中国信息通信科技集团有限公司", "中国卫星网络集团有限公司", "中国第一汽车集团有限公司", "东风汽车集团有限公司", "中国宝武钢铁集团有限公司", "鞍钢集团有限公司", "中国矿产资源集团有限公司", "中国五矿集团有限公司", "中国铝业集团有限公司", "中国稀土集团有限公司", "中国有色矿业集团有限公司", "中国黄金集团有限公司"]),
  ...namedSector("基础设施与交通物流", ["中国建筑集团有限公司", "中国铁路工程集团有限公司", "中国铁道建筑集团有限公司", "中国交通建设集团有限公司", "中国中车集团有限公司", "中国远洋海运集团有限公司", "中国物流集团有限公司", "中国邮政集团有限公司", "招商局集团有限公司", "中国航空集团有限公司", "中国东方航空集团有限公司", "中国南方航空集团有限公司", "中国民航信息集团有限公司", "中国航空油料集团有限公司", "中国保利集团有限公司", "中国旅游集团有限公司", "华侨城集团有限公司", "中国通用技术（集团）控股有限责任公司"]),
  ...namedSector("综合产业与民生服务", ["华润（集团）有限公司", "中粮集团有限公司", "中国储备粮管理集团有限公司", "中国盐业集团有限公司", "中国林业集团有限公司", "中国农业发展集团有限公司", "中国医药集团有限公司", "中国检验认证（集团）有限公司", "中国国际技术智力合作集团有限公司", "中国诚通控股集团有限公司"]),
  ...namedSector("金融与保险", ["中国投资有限责任公司", "中国工商银行", "中国农业银行", "中国银行", "中国建设银行", "交通银行", "中国邮政储蓄银行", "国家开发银行", "中国进出口银行", "中国农业发展银行", "中国人寿保险（集团）公司", "中国人民保险集团股份有限公司", "中国太平保险集团有限责任公司", "中国出口信用保险公司", "中国银河证券股份有限公司"]),
  ...namedSector("地方国资", ["首钢集团有限公司", "北京控股集团有限公司", "北京首都创业集团有限公司", "上海电气集团股份有限公司", "上海实业（集团）有限公司", "上海国际港务（集团）股份有限公司", "上海建工集团股份有限公司", "申能（集团）有限公司", "深圳市投资控股有限公司", "深圳市地铁集团有限公司", "广州地铁集团有限公司", "山东能源集团有限公司", "山东重工集团有限公司", "浙江省能源集团有限公司", "浙江省交通投资集团有限公司"]),
];

for (const [label, rows] of [["chinese_listed", chineseListed], ["multinational_foreign", multinationalForeign], ["unicorn_high_growth", unicornHighGrowth], ["state_owned_enterprise", stateOwnedEnterprise]]) {
  if (rows.length < 100) throw new Error(`${label} must contain at least 100 rows; found ${rows.length}`);
}

const aliasOverrides = {
  "腾讯控股": "腾讯|Tencent",
  "阿里巴巴集团": "阿里巴巴|Alibaba",
  "百度": "Baidu",
  "京东集团": "京东|JD.com",
  "网易": "NetEase",
  "美团": "Meituan",
  "小米集团": "小米|Xiaomi",
  "拼多多": "拼多多集团|PDD Holdings|Pinduoduo",
  "快手": "Kuaishou",
  "携程集团": "携程|Trip.com Group",
  "中芯国际": "SMIC",
  "华虹半导体": "Hua Hong Semiconductor",
  "TCL科技": "TCL科技集团|TCL Technology",
  "舜宇光学科技": "舜宇|舜宇光学|Sunny Optical",
  "比亚迪": "BYD",
  "蔚来": "蔚来汽车|NIO",
  "宁德时代": "CATL",
  "中国平安": "Ping An",
  "招商银行": "CMB",
  "中金公司": "CICC",
  "顺丰控股": "顺丰|SF Holding",
  "禾迈股份": "禾迈|杭州禾迈电力电子|Hoymiles",
  "奇瑞汽车": "奇瑞|奇瑞汽车股份有限公司|Chery Automobile|CHERY AUTO",
  "虹软科技": "虹软|ArcSoft",
  "凌云光": "凌云光技术|LUSTER LightTech",
  "新易盛": "成都新易盛通信技术|Eoptolink",
  "AAC瑞声科技": "瑞声科技|瑞声|AAC Technologies",
  "宜宾天原集团": "天原集团|宜宾天原",
  "芯原股份": "芯原|芯原微电子|VeriSilicon",
  "McKinsey & Company": "麦肯锡|麦肯锡中国区|McKinsey",
  "Kearney": "科尔尼|科尔尼咨询|A.T. Kearney|AT Kearney",
  "ByteDance": "字节跳动",
  "Huawei": "华为",
  "Ant Group": "蚂蚁集团",
  "Xiaohongshu": "小红书",
  "DJI": "大疆",
  "Didi": "滴滴",
  "Century Games": "点点互动|DianDian Interactive",
  "国家电网有限公司": "国家电网|State Grid",
  "中国南方电网有限责任公司": "南方电网|China Southern Power Grid",
  "中国核工业集团有限公司": "中核集团|CNNC",
  "中国广核集团有限公司": "中广核|CGN",
  "国家电力投资集团有限公司": "国家电投|SPIC",
  "国家能源投资集团有限责任公司": "国家能源集团|CHN Energy",
  "中国航天科技集团有限公司": "航天科技|CASC",
  "中国航天科工集团有限公司": "航天科工|CASIC",
  "中国航空工业集团有限公司": "航空工业|AVIC",
  "中国电子科技集团有限公司": "中国电科|CETC",
  "中国电子信息产业集团有限公司": "中国电子|CEC",
  "中国第一汽车集团有限公司": "中国一汽|FAW",
  "中国建筑集团有限公司": "中国建筑|CSCEC",
  "中国铁路工程集团有限公司": "中国中铁|CRECG",
  "中国铁道建筑集团有限公司": "中国铁建|CRCC",
  "中国交通建设集团有限公司": "中国交建|CCCC",
  "中国中车集团有限公司": "中国中车|CRRC",
  "中国远洋海运集团有限公司": "中远海运|COSCO Shipping",
  "招商局集团有限公司": "招商局|China Merchants Group",
  "中粮集团有限公司": "中粮|COFCO",
};

function roleFamilies(sector) {
  const shared = "财务|人力资源|战略|运营|市场|供应链";
  const map = {
    "互联网与平台": `产品|数据分析|商业分析|软件工程|${shared}`,
    "企业软件与数字化": `软件工程|解决方案|产品|咨询|${shared}`,
    "软件与云": `软件工程|产品|解决方案|销售运营|${shared}`,
    "通信与硬件": `研发|产品|供应链|质量|${shared}`,
    "半导体": `芯片研发|应用工程|产品工程|供应链|${shared}`,
    "汽车与出行": `工程研发|产品|制造|供应链|${shared}`,
    "新能源": `工程研发|制造|供应链|项目管理|${shared}`,
    "新能源与智能硬件": `研发|产品|供应链|海外业务|${shared}`,
    "工业与自动化": `自动化研发|应用工程|制造|${shared}`,
    "电子与工业科技": `工程研发|应用工程|数字化|${shared}`,
    "消费电子与家电": `产品|研发|供应链|零售运营|${shared}`,
    "消费与零售": `品牌|电商|零售运营|供应链|${shared}`,
    "消费品": `品牌|销售|供应链|管培生|${shared}`,
    "零售与餐饮": `门店运营|供应链|市场|管培生|${shared}`,
    "医药与医疗": `研发|临床|医学事务|市场准入|${shared}`,
    "金融服务": `金融分析|风险|投研|科技|${shared}`,
    "金融与专业服务": `金融分析|咨询|审计|风险|${shared}`,
    "金融科技": `产品|风控|数据|软件工程|${shared}`,
    "物流、能源与资源": `物流运营|工程|供应链|${shared}`,
    "化工与新材料": `研发|工艺|生产|供应链|环境健康安全|${shared}`,
    "物流": `物流运营|供应链|销售|${shared}`,
    "人工智能": `算法|软件工程|产品|研究|${shared}`,
    "自动驾驶": `算法|软件工程|测试|产品|${shared}`,
    "机器人": `机器人研发|算法|机械|产品|${shared}`,
    "商业航天": `工程研发|制造|项目管理|${shared}`,
    "新消费": `品牌|电商|零售运营|供应链|${shared}`,
    "游戏": `游戏策划|研发|美术|发行|${shared}`,
    "企业软件与数据": `软件工程|数据|产品|解决方案|${shared}`,
    "能源与电力": `能源工程|电气工程|项目管理|数字化|${shared}`,
    "国防科技与高端制造": `研发|工程技术|制造|质量|项目管理|${shared}`,
    "基础设施与交通物流": `工程管理|运输运营|物流|供应链|${shared}`,
    "综合产业与民生服务": `产业运营|贸易|供应链|公共服务|${shared}`,
    "金融与保险": `金融分析|风险|投研|精算|科技|${shared}`,
    "地方国资": `产业运营|工程管理|投资|数字化|${shared}`,
  };
  return map[sector] || shared;
}

function makeRows(items, category, prefix) {
  return items.map((item, index) => {
    const refreshTier = index < 20 ? "A_daily" : index < 60 ? "B_3day" : "C_weekly";
    const qualityBasis = category === "chinese_listed"
      ? "上市公司候选；上市地位与校招质量须按当前官方证据复核"
      : category === "multinational_foreign"
        ? "外资/跨国雇主候选；中国招聘存在性须按当前官网复核"
        : category === "state_owned_enterprise"
          ? "国央企候选；实际控制人、招聘主体及集团/子公司口径须按当前官方证据复核"
          : "独角兽/高成长候选；融资、独立性与招聘活跃度须按当前证据复核";
    return {
      companyId: `${prefix}-${String(index + 1).padStart(3, "0")}`,
      company: item.name,
      aliases: aliasOverrides[item.name] || "",
      category,
      sector: item.sector,
      qualityBasis,
      refreshTier,
      roleFamilies: roleFamilies(item.sector),
    };
  });
}

const companies = [
  ...makeRows(chineseListed, "chinese_listed", "CL"),
  ...makeRows(multinationalForeign, "multinational_foreign", "MF"),
  ...makeRows(unicornHighGrowth, "unicorn_high_growth", "UH"),
  ...makeRows(stateOwnedEnterprise, "state_owned_enterprise", "SO"),
];
const normalizedCompanyNames = companies.map((row) => row.company.normalize("NFKC").trim().toLocaleLowerCase("en"));
if (new Set(normalizedCompanyNames).size !== companies.length) throw new Error("company seed contains duplicate names");
const poolEndRow = companies.length + 3;
const urlCachePath = path.join(skillDir, "assets", "company-url-cache.json");
let urlCacheRows = [];
try { urlCacheRows = JSON.parse(await fs.readFile(urlCachePath, "utf8")); } catch { urlCacheRows = []; }
const urlCacheById = new Map(urlCacheRows.map((row) => [row.company_id, row]));
const urlCacheEndRow = companies.length + 3;

const workbook = Workbook.create();
const dashboard = workbook.worksheets.add("Dashboard");
const pool = workbook.worksheets.add("Company Pool");
const shortlist = workbook.worksheets.add("Daily Shortlist");
const taxonomy = workbook.worksheets.add("Taxonomy");
const urlCache = workbook.worksheets.add("URL Cache");
const runLog = workbook.worksheets.add("Run Log");

const navy = "#17324D";
const blue = "#2B6CB0";
const teal = "#0F766E";
const paleBlue = "#EAF2F8";
const paleTeal = "#E7F5F2";
const paleGold = "#FFF4D6";
const paleRed = "#FDECEC";
const gray = "#667085";
const lightGray = "#F5F7FA";

function titleBand(sheet, range, title, subtitle) {
  sheet.getRange(range).merge();
  sheet.getRange(range).values = [[title]];
  sheet.getRange(range).format = {
    fill: navy,
    font: { bold: true, color: "#FFFFFF", size: 18 },
    verticalAlignment: "center",
    horizontalAlignment: "left",
  };
  sheet.getRange(range).format.rowHeight = 34;
  const subtitleRange = sheet.getRangeByIndexes(1, 0, 1, Math.max(1, sheet.getRange(range).columnCount));
  subtitleRange.merge();
  subtitleRange.values = [[subtitle]];
  subtitleRange.format = { fill: paleBlue, font: { color: gray, italic: true }, wrapText: true };
  subtitleRange.format.rowHeight = 28;
}

dashboard.showGridLines = false;
titleBand(dashboard, "A1:H1", "求职公司池 · 运行概览", "种子池只提供候选覆盖面；招聘状态必须由当日官方证据刷新后才能用于推荐。工作副本应放在 skill 目录之外。");
dashboard.getRange("A4:B10").values = [
  ["指标", "数量"],
  ["公司总数", null],
  ["官方当前证据", null],
  ["开放周期标签数", null],
  ["待初始化", null],
  ["今日应复核", null],
  ["当日推荐", null],
];
dashboard.getRange("B5:B10").formulas = [
  [`=COUNTA('Company Pool'!$A$4:$A$${poolEndRow})`],
  [`=COUNTIF('Company Pool'!$U$4:$U$${poolEndRow},\"official_current\")`],
  [`=COUNTIF('Company Pool'!$J$4:$J$${poolEndRow},\"open\")+COUNTIF('Company Pool'!$M$4:$M$${poolEndRow},\"open\")`],
  [`=COUNTIF('Company Pool'!$Y$4:$Y$${poolEndRow},\"INIT\")`],
  [`=COUNTIF('Company Pool'!$Y$4:$Y$${poolEndRow},\"DUE\")`],
  ["=COUNTA('Daily Shortlist'!$B$4:$B$33)"],
];
dashboard.getRange("D4:E8").values = [
  ["公司类别", "数量"],
  ["中国上市公司", null],
  ["外企/跨国公司", null],
  ["独角兽/高成长", null],
  ["国央企", null],
];
dashboard.getRange("E5:E8").formulas = [
  [`=COUNTIF('Company Pool'!$D$4:$D$${poolEndRow},\"chinese_listed\")`],
  [`=COUNTIF('Company Pool'!$D$4:$D$${poolEndRow},\"multinational_foreign\")`],
  [`=COUNTIF('Company Pool'!$D$4:$D$${poolEndRow},\"unicorn_high_growth\")`],
  [`=COUNTIF('Company Pool'!$D$4:$D$${poolEndRow},\"state_owned_enterprise\")`],
];
dashboard.getRange("A20:B25").values = [
  ["URL 缓存", "数量"],
  ["已核验公司域名", null],
  ["官网反链 ATS", null],
  ["仅可达 ATS 候选", null],
  ["外企中国路径已核验", null],
  ["仍需人工发现", null],
];
dashboard.getRange("B21:B25").formulas = [
  [`=COUNTIF('URL Cache'!$I$4:$I$${urlCacheEndRow},"verified_company_domain")`],
  [`=COUNTIF('URL Cache'!$I$4:$I$${urlCacheEndRow},"official_ats_verified")`],
  [`=COUNTIF('URL Cache'!$I$4:$I$${urlCacheEndRow},"reachable_ats_candidate")`],
  [`=COUNTIF('URL Cache'!$O$4:$O$${urlCacheEndRow},TRUE)`],
  [`=COUNTIF('URL Cache'!$I$4:$I$${urlCacheEndRow},"not_found")`],
];
dashboard.getRange("A4:B4").format = { fill: blue, font: { bold: true, color: "#FFFFFF" } };
dashboard.getRange("D4:E4").format = { fill: teal, font: { bold: true, color: "#FFFFFF" } };
dashboard.getRange("A20:B20").format = { fill: blue, font: { bold: true, color: "#FFFFFF" } };
dashboard.getRange("A5:A10").format = { fill: lightGray, font: { bold: true, color: navy } };
dashboard.getRange("D5:D8").format = { fill: paleTeal, font: { bold: true, color: navy } };
dashboard.getRange("A21:A25").format = { fill: lightGray, font: { bold: true, color: navy } };
dashboard.getRange("B5:B10").format.numberFormat = "0";
dashboard.getRange("E5:E8").format.numberFormat = "0";
dashboard.getRange("B21:B25").format.numberFormat = "0";
dashboard.getRange("A12:H18").merge();
dashboard.getRange("A12:H18").values = [[
  "每日运行原则\n\n1. 新调用先指定简历并加载 timeline。\n2. 新的一天先初始化/读取工作副本，只刷新到期公司：A 每日，B 每 3 日，C 每周。开放中或 21 天内确认开放的公司自动提升为 A。\n3. 只有 official_current 或仍在有效期内的 official_historical 证据可形成确定性状态。\n4. 排除 timeline 中已投递或状态不明的公司后，再按硬性资格、简历匹配、时机、地点和偏好生成 20–30 家。\n5. 推荐表不是自动投递授权。"
]];
dashboard.getRange("A12:H18").format = { fill: paleGold, font: { color: navy }, wrapText: true, verticalAlignment: "top", borders: { preset: "outside", style: "thin", color: "#D8B24A" } };
dashboard.getRange("A12:H18").format.rowHeight = 24;
dashboard.getRange("A:H").format.columnWidth = 16;
dashboard.getRange("A:A").format.columnWidth = 23;
dashboard.getRange("D:D").format.columnWidth = 23;
const categoryChart = dashboard.charts.add("bar", dashboard.getRange("D4:E8"));
categoryChart.title = "种子池类别分布";
categoryChart.hasLegend = false;
categoryChart.setPosition("G4", "L11");

pool.showGridLines = false;
titleBand(pool, "A1:AB1", `公司池（${companies.length} 家种子）`, `中国上市 ${chineseListed.length} 家，外企/跨国 ${multinationalForeign.length} 家，独角兽/高成长 ${unicornHighGrowth.length} 家，国央企 ${stateOwnedEnterprise.length} 家。H/I 列从 URL Cache 预载；招聘状态仍初始为 unknown / unverified_seed，不得把缓存入口等同于当前开放。`);
const poolHeaders = [
  "company_id", "company", "company_aliases", "company_category", "sector", "quality_basis",
  "quality_verified_at", "official_careers_url", "official_campus_url", "autumn_status",
  "autumn_open_date", "autumn_deadline", "spring_status", "spring_open_date", "spring_deadline",
  "status_evidence_url", "status_evidence_checked_at", "last_checked_at", "next_check_date",
  "refresh_tier", "source_confidence", "likely_role_families", "base_locations", "active_flag",
  "refresh_due", "days_stale", "review_notes", "data_owner_note",
];
pool.getRange("A3:AB3").values = [poolHeaders];
const poolRows = companies.map((row) => [
  row.companyId, row.company, row.aliases, row.category, row.sector, row.qualityBasis,
  null, urlCacheById.get(row.companyId)?.official_careers_url || "", urlCacheById.get(row.companyId)?.official_campus_url || "", "unknown", null, null, "unknown", null, null, "", null, null, null,
  row.refreshTier, "unverified_seed", row.roleFamilies, "待官网核验", true, null, null,
  "首次运行时初始化刷新日期；当前状态不可直接用于推荐", "仅含公开公司元数据；禁止写入候选人敏感信息",
]);
pool.getRange(`A4:AB${companies.length + 3}`).values = poolRows;
pool.getRange("Y4").formulas = [["=IF(S4=\"\",\"INIT\",IF(S4<=TODAY(),\"DUE\",\"WAIT\"))"]];
pool.getRange(`Y4:Y${poolEndRow}`).fillDown();
pool.getRange("Z4").formulas = [["=IF(R4=\"\",\"\",TODAY()-R4)"]];
pool.getRange(`Z4:Z${poolEndRow}`).fillDown();
const poolTable = pool.tables.add(`A3:AB${poolEndRow}`, true, "CompanyPoolTable");
poolTable.style = "TableStyleMedium2";
pool.freezePanes.freezeRows(3);
pool.freezePanes.freezeColumns(2);
pool.getRange("A3:AB3").format = { fill: navy, font: { bold: true, color: "#FFFFFF" }, wrapText: true };
pool.getRange(`A4:AB${poolEndRow}`).format.font = { size: 9 };
pool.getRange(`F4:F${poolEndRow}`).format.wrapText = true;
pool.getRange(`V4:V${poolEndRow}`).format.wrapText = true;
pool.getRange(`AA4:AB${poolEndRow}`).format.wrapText = true;
pool.getRange(`G4:G${poolEndRow}`).setNumberFormat("yyyy-mm-dd");
pool.getRange(`K4:O${poolEndRow}`).setNumberFormat("yyyy-mm-dd");
pool.getRange(`Q4:S${poolEndRow}`).setNumberFormat("yyyy-mm-dd");
pool.getRange(`Z4:Z${poolEndRow}`).setNumberFormat("0");
pool.getRange(`J4:J${poolEndRow}`).dataValidation = { rule: { type: "list", values: ["open", "upcoming_confirmed", "expected_from_history", "closed", "unknown"] } };
pool.getRange(`M4:M${poolEndRow}`).dataValidation = { rule: { type: "list", values: ["open", "upcoming_confirmed", "expected_from_history", "closed", "unknown"] } };
pool.getRange(`T4:T${poolEndRow}`).dataValidation = { rule: { type: "list", values: ["A_daily", "B_3day", "C_weekly"] } };
pool.getRange(`U4:U${poolEndRow}`).dataValidation = { rule: { type: "list", values: ["official_current", "official_historical", "third_party_discovery", "unverified_seed"] } };
pool.getRange(`X4:X${poolEndRow}`).dataValidation = { rule: { type: "list", values: [true, false] } };
pool.getRange(`Y4:Y${poolEndRow}`).conditionalFormats.add("containsText", { text: "DUE", format: { fill: "#FFE7B3", font: { bold: true, color: "#8A4B08" } } });
pool.getRange(`Y4:Y${poolEndRow}`).conditionalFormats.add("containsText", { text: "INIT", format: { fill: paleRed, font: { bold: true, color: "#A61B1B" } } });
pool.getRange(`J4:J${poolEndRow}`).conditionalFormats.add("containsText", { text: "open", format: { fill: "#D9F2E6", font: { bold: true, color: "#08783E" } } });
pool.getRange(`M4:M${poolEndRow}`).conditionalFormats.add("containsText", { text: "open", format: { fill: "#D9F2E6", font: { bold: true, color: "#08783E" } } });
const widths = [12, 20, 24, 22, 18, 38, 14, 30, 30, 20, 14, 14, 20, 14, 14, 34, 18, 18, 16, 14, 20, 42, 20, 12, 12, 12, 38, 38];
widths.forEach((width, index) => { pool.getRangeByIndexes(0, index, poolEndRow, 1).format.columnWidth = width; });
pool.getRange("3:3").format.rowHeight = 34;

shortlist.showGridLines = false;
titleBand(shortlist, "A1:L1", "当日推荐（20–30 家）", "每次运行覆盖本页，不累加。只列 timeline 未投递、硬性资格通过且招聘证据未过期的公司；推荐不等于投递授权。");
const shortlistHeaders = ["rank", "company", "company_category", "recommended_role_families", "base_locations", "cycle", "opening_status", "fit_reason", "official_url", "timeline_state", "evidence_checked_at", "next_action"];
shortlist.getRange("A3:L3").values = [shortlistHeaders];
shortlist.getRange("A4:L33").values = Array.from({ length: 30 }, () => Array(12).fill(null));
const shortlistTable = shortlist.tables.add("A3:L33", true, "DailyShortlistTable");
shortlistTable.style = "TableStyleMedium4";
shortlist.freezePanes.freezeRows(3);
shortlist.getRange("A3:L3").format = { fill: teal, font: { bold: true, color: "#FFFFFF" }, wrapText: true };
shortlist.getRange("A4:A33").setNumberFormat("0");
shortlist.getRange("K4:K33").setNumberFormat("yyyy-mm-dd");
shortlist.getRange("H4:H33").format.wrapText = true;
shortlist.getRange("L4:L33").format.wrapText = true;
[8, 20, 22, 34, 22, 16, 20, 46, 36, 18, 18, 24].forEach((width, index) => { shortlist.getRangeByIndexes(0, index, 33, 1).format.columnWidth = width; });

taxonomy.showGridLines = false;
titleBand(taxonomy, "A1:E1", "口径与刷新规则", "这些定义是 skill 的数据契约。修改类别、状态或节奏时，应同步更新 SKILL.md 与 references。");
taxonomy.getRange("A3:E3").values = [["dimension", "value", "meaning", "refresh/default", "recommendation_gate"]];
taxonomy.getRange("A4:E20").values = [
  ["opening_status", "open", "当前官方周期正在接受申请", "A_daily", "可推荐"],
  ["opening_status", "upcoming_confirmed", "官方已确认未来开放日期", "A_daily when <=21 days", "可推荐并注明日期"],
  ["opening_status", "expected_from_history", "仅由往年官方周期推测", "B_3day", "低置信候选，不可表述为已开放"],
  ["opening_status", "closed", "相关当前周期已官方关闭", "C_weekly", "默认不推荐"],
  ["opening_status", "unknown", "无可靠当前证据", "按 tier", "不可作确定性推荐"],
  ["source_confidence", "official_current", "当前周期官方网页或官方 ATS", "按证据有效期", "允许"],
  ["source_confidence", "official_historical", "往年官方证据", "降低时机分", "仅允许历史估计"],
  ["source_confidence", "third_party_discovery", "第三方仅用于发现线索", "尽快回官网", "不可单独证明开放"],
  ["source_confidence", "unverified_seed", "尚未核验的种子条目", "首次运行初始化", "禁止"],
  ["refresh_tier", "A_daily", "高匹配、已开放或 21 天内确认开放", "每天", "优先候选"],
  ["refresh_tier", "B_3day", "中等匹配或历史窗口临近", "每 3 天", "证据有效时可推荐"],
  ["refresh_tier", "C_weekly", "长尾覆盖或当前低相关", "每 7 天", "证据有效时可推荐"],
  ["company_category", "chinese_listed", "中国总部上市公司候选", "上市状态需复核", "平衡抽样"],
  ["company_category", "multinational_foreign", "外资/跨国且有中国招聘路径的候选", "中国招聘存在性需复核", "平衡抽样"],
  ["company_category", "unicorn_high_growth", "私营独角兽或高成长公司候选", "分类与独立性需复核", "平衡抽样"],
  ["company_category", "state_owned_enterprise", "中央或地方国有招聘主体候选", "实际控制人与招聘主体需复核", "平衡抽样"],
  ["security", "public_metadata_only", "工作簿只保存公开公司元数据", "禁止候选人敏感数据", "必须"],
];
taxonomy.getRange("A21:E29").values = [
  ["url_status", "verified_company_domain", "公司自有域名招聘页可达且身份匹配", "60 天；使用前轻量复核", "可直接作为入口缓存"],
  ["url_status", "official_ats_verified", "ATS 入口可达、身份匹配且由公司官网反链", "30 天；使用前轻量复核", "可作为入口缓存"],
  ["url_status", "reachable_ats_candidate", "ATS 页面可达且身份匹配，但未确认公司官网反链", "7 天；首次使用必须确认反链", "不可直接使用"],
  ["url_status", "accessible_candidate", "页面可达但身份或招聘信号不足", "人工复核", "不可直接使用"],
  ["url_status", "official_domain_only", "只找到公司官网，未找到招聘入口", "7 天后重试", "不可直接使用"],
  ["url_status", "blocked_or_rate_limited", "疑似官方入口但自动检查受限", "3 天后重试或浏览器人工确认", "确认后可用"],
  ["url_status", "unreachable", "候选入口当前不可达", "3 天后重试", "不可直接使用"],
  ["url_status", "not_found", "尚无可信入口", "按 refresh tier 检索", "必须重新发现"],
  ["url_status", "candidate_unverified", "尚未完成可达性与身份核验", "立即核验", "不可直接使用"],
];
taxonomy.getRange("A3:E3").format = { fill: blue, font: { bold: true, color: "#FFFFFF" } };
taxonomy.getRange("A4:E29").format.wrapText = true;
taxonomy.getRange("A:A").format.columnWidth = 22;
taxonomy.getRange("B:B").format.columnWidth = 24;
taxonomy.getRange("C:C").format.columnWidth = 44;
taxonomy.getRange("D:D").format.columnWidth = 30;
taxonomy.getRange("E:E").format.columnWidth = 34;
taxonomy.freezePanes.freezeRows(3);

urlCache.showGridLines = false;
titleBand(urlCache, "A1:Q1", "招聘官网 URL 缓存", "仅保存公开入口，不保存登录态、userId、会话参数或候选人追踪链接。ATS 必须区分可达候选与公司官网反链验证，并记录地区范围。");
const urlCacheHeaders = [
  "company_id", "company", "official_domain", "official_careers_url", "official_campus_url",
  "current_cycle_url", "ats_vendor", "canonical_final_url", "url_status", "url_verified_at",
  "last_http_status", "redirect_target", "official_backlink_url", "region_scope", "china_path_verified",
  "discovery_query", "notes",
];
urlCache.getRange("A3:Q3").values = [urlCacheHeaders];
const urlSheetRows = companies.map((companyRow) => {
  const row = urlCacheById.get(companyRow.companyId) || {};
  return [
    companyRow.companyId, companyRow.company, row.official_domain || "", row.official_careers_url || "",
    row.official_campus_url || "", row.current_cycle_url || "", row.ats_vendor || "",
    row.canonical_final_url || "", row.url_status || "not_found", row.url_verified_at || "",
    row.last_http_status || "", row.redirect_target || "", row.official_backlink_url || "",
    row.region_scope || "unknown", row.china_path_verified === true ? true : row.china_path_verified === false ? false : "",
    row.discovery_query || "",
    row.notes || "未发现可信入口；运行时按 refresh tier 补录并核验。",
  ];
});
urlCache.getRange(`A4:Q${urlCacheEndRow}`).values = urlSheetRows;
const urlTable = urlCache.tables.add(`A3:Q${urlCacheEndRow}`, true, "UrlCacheTable");
urlTable.style = "TableStyleMedium2";
urlCache.freezePanes.freezeRows(3);
urlCache.freezePanes.freezeColumns(2);
urlCache.getRange("A3:Q3").format = { fill: navy, font: { bold: true, color: "#FFFFFF" }, wrapText: true };
urlCache.getRange(`A4:Q${urlCacheEndRow}`).format.font = { size: 9 };
urlCache.getRange(`D4:F${urlCacheEndRow}`).format.wrapText = true;
urlCache.getRange(`H4:H${urlCacheEndRow}`).format.wrapText = true;
urlCache.getRange(`M4:Q${urlCacheEndRow}`).format.wrapText = true;
urlCache.getRange(`I4:I${urlCacheEndRow}`).dataValidation = { rule: { type: "list", values: ["verified_company_domain", "official_ats_verified", "reachable_ats_candidate", "accessible_candidate", "official_domain_only", "blocked_or_rate_limited", "unreachable", "not_found", "candidate_unverified"] } };
urlCache.getRange(`N4:N${urlCacheEndRow}`).dataValidation = { rule: { type: "list", values: ["china", "global_or_unknown", "non_china", "not_applicable", "unknown"] } };
urlCache.getRange(`O4:O${urlCacheEndRow}`).dataValidation = { rule: { type: "list", values: [true, false] } };
urlCache.getRange(`I4:I${urlCacheEndRow}`).conditionalFormats.add("containsText", { text: "verified_", format: { fill: "#D9F2E6", font: { bold: true, color: "#08783E" } } });
urlCache.getRange(`I4:I${urlCacheEndRow}`).conditionalFormats.add("containsText", { text: "official_ats_verified", format: { fill: "#D9F2E6", font: { bold: true, color: "#08783E" } } });
urlCache.getRange(`I4:I${urlCacheEndRow}`).conditionalFormats.add("containsText", { text: "reachable_ats_candidate", format: { fill: paleGold, font: { bold: true, color: "#8A4B08" } } });
urlCache.getRange(`I4:I${urlCacheEndRow}`).conditionalFormats.add("containsText", { text: "not_found", format: { fill: paleRed, font: { bold: true, color: "#A61B1B" } } });
urlCache.getRange(`I4:I${urlCacheEndRow}`).conditionalFormats.add("containsText", { text: "blocked", format: { fill: paleGold, font: { bold: true, color: "#8A4B08" } } });
[12, 20, 28, 40, 40, 40, 24, 40, 26, 25, 16, 40, 40, 22, 22, 44, 60].forEach((width, index) => { urlCache.getRangeByIndexes(0, index, urlCacheEndRow, 1).format.columnWidth = width; });

runLog.showGridLines = false;
titleBand(runLog, "A1:H1", "每日运行日志", "只记录非敏感运行元数据。不得在本页写入简历内容、联系方式、证件号、家庭信息、账号或会话标识。");
runLog.getRange("A3:H3").values = [["run_date", "resume_filename", "timeline_filename", "companies_checked", "statuses_changed", "shortlist_count", "full_calibration", "notes"]];
runLog.getRange("A4:H34").values = Array.from({ length: 31 }, () => Array(8).fill(null));
const logTable = runLog.tables.add("A3:H34", true, "RunLogTable");
logTable.style = "TableStyleMedium2";
runLog.getRange("A3:H3").format = { fill: navy, font: { bold: true, color: "#FFFFFF" }, wrapText: true };
runLog.getRange("A4:A34").setNumberFormat("yyyy-mm-dd");
runLog.getRange("D4:F34").setNumberFormat("0");
runLog.getRange("G4:G34").dataValidation = { rule: { type: "list", values: [true, false] } };
runLog.getRange("H4:H34").format.wrapText = true;
[14, 28, 28, 18, 18, 18, 18, 48].forEach((width, index) => { runLog.getRangeByIndexes(0, index, 34, 1).format.columnWidth = width; });
runLog.freezePanes.freezeRows(3);

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.mkdir(previewDir, { recursive: true });

const inspection = await workbook.inspect({ kind: "workbook,sheet", maxChars: 3000 });
console.log(inspection.ndjson || inspection);
const formulaInspection = await workbook.inspect({ kind: "formula", sheetId: "Dashboard", range: "A1:L25", maxChars: 5000 });
console.log(formulaInspection.ndjson || formulaInspection);
const errorTokens = ["#REF!", "#DIV/0!", "#VALUE!", "#NAME?", "#N/A"];
for (const [sheetName, rangeAddress] of [["Dashboard", "A1:L25"], ["Company Pool", `Y4:Z${poolEndRow}`], ["URL Cache", `A3:Q${urlCacheEndRow}`]]) {
  const values = workbook.worksheets.getItem(sheetName).getRange(rangeAddress).values;
  const errors = [];
  values.forEach((row, rowIndex) => row.forEach((value, colIndex) => {
    if (typeof value === "string" && errorTokens.some((token) => value.includes(token))) {
      errors.push(`${sheetName}!${rangeAddress} r${rowIndex + 1}c${colIndex + 1}: ${value}`);
    }
  }));
  if (errors.length) throw new Error(`formula errors found:\n${errors.join("\n")}`);
}
for (const sheetName of ["Dashboard", "Company Pool", "Daily Shortlist", "Taxonomy", "URL Cache", "Run Log"]) {
  const preview = await workbook.render({ sheetName, autoCrop: "all", scale: sheetName === "Company Pool" ? 0.65 : 1, format: "png" });
  await fs.writeFile(path.join(previewDir, `${sheetName.replaceAll(" ", "-").toLowerCase()}.png`), new Uint8Array(await preview.arrayBuffer()));
}

const exported = await SpreadsheetFile.exportXlsx(workbook);
await exported.save(outputPath);
await fs.unlink(`${outputPath}.inspect.ndjson`).catch((error) => {
  if (error.code !== "ENOENT") throw error;
});
console.log(`created ${companies.length}-company seed workbook -> ${outputPath}`);
console.log(`rendered previews -> ${previewDir}`);
