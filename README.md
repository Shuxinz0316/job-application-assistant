# Job Application Assistant Skill

一个面向 Codex 的求职申请辅助 skill：从“指定公司”或“当日公司推荐”开始，协助用户查找官方招聘入口、准备在线简历字段、复核表单、一次性提交，并维护去重的投递 timeline。

> 当前版本：`0.8.0-alpha`。这是人机协作工具，不是无人值守的批量投递机器人。登录、验证码、隐私政策、声明、生成文本和最终提交都保留用户控制。

## 它解决什么问题

- 指定公司时走快速路径，只刷新目标公司，不等待 400 家公司池全量检查。
- 每日发现时，结合当前简历、已有 timeline 和官方招聘证据，推荐最多 20–30 家尚未投递的公司。
- 公司池覆盖中国上市公司、外企/跨国公司、独角兽/高成长公司和国央企，共 400 家种子公司。
- 对官网字段先做差异分析，再以会话级许可收集缺失信息；不会把身份证号、家庭信息、密码或 cookie 写入公共工作簿和 timeline。
- 生成个人介绍等主观文本后先请求用户批准；勾选声明和提交前再次确认。
- 把提交动作限制为一次；遇到结果不明确时进入 `submission_uncertain`，先只读核验，避免重复投递。
- 每次申请后以稳定公司 ID、职位 ID 或规范化职位 URL 更新 timeline。

## 工作流

```text
上传本次简历 + 读取 timeline
             |
       用户是否指定公司？
        /              \
       是               否
目标公司快速检查     当日到期公司刷新
timeline 去重        证据/资格/简历匹配
官方入口或注册       生成 20–30 家候选
        \              /
          选择职位
             |
字段盘点 → 敏感信息许可 → 填写 → 自查 → 用户复核
             |
     明确确认后仅提交一次
             |
结果核验 → timeline 原子更新
```

## 安装

将 [`skill/job-application-assistant`](skill/job-application-assistant) 复制到你的 Codex skills 目录，然后重新加载 Codex：

```bash
mkdir -p "$CODEX_HOME/skills"
cp -R skill/job-application-assistant "$CODEX_HOME/skills/"
```

如果未设置 `CODEX_HOME`，通常可复制到 `~/.codex/skills/`。仓库中已包含可直接使用的 400 家公司池工作簿；重建工作簿或运行 URL 发现脚本需要 Codex bundled workspace runtime 中的 `@oai/artifact-tool`。

典型调用：

```text
我要投递卓胜微，这是我本次使用的简历和 application-timeline.csv。
```

或：

```text
请依据我的简历、timeline 和今天已开启的秋招，推荐今天优先投递的公司。
```

## 数据与证据边界

种子公司池是候选覆盖面，不等于当前招聘事实。推荐脚本只允许以下两类进入 `apply_now`：

- `open` 或 `upcoming_confirmed`；
- 当前官方证据有效、未过复核日期、通过硬性资格门槛。

截至本仓库附带缓存生成时，400 家公司中有 57 个公司域名已核验，47 个 ATS 页面仅验证为“可达且身份匹配”，281 个仍未找到可信入口。ATS 候选只有在记录公司官网反向链接后才会升级为 `official_ats_verified`。外企入口还单独记录是否明确覆盖中国招聘。

运行以下命令查看当前覆盖：

```bash
python3 skill/job-application-assistant/scripts/report_url_coverage.py \
  skill/job-application-assistant/assets/company-url-cache.json
```

公开目录只是发现线索，不是官方性证明。URL 缓存不会保存 `userId`、session、推荐码或候选人跟踪参数。

## 隐私与安全

- 不收集或代管账号密码；用户自行输入登录信息、短信验证码和验证码。
- 敏感信息默认只在当前调用窗口内复用，跨会话持久化必须另行明确同意并使用用户控制的私有存储。
- 不依据人口统计或其他受保护特征进行岗位推荐。
- 不绕过验证码、反自动化控制或网站访问限制。
- 不在 GitHub issue、日志、timeline 或公司池中粘贴真实简历、身份证号、家庭信息、联系方式、cookies 或会话数据。
- 提交结果不明时停止再次点击，先查看申请记录、确认页或邮件等只读证据。

## 仓库结构

```text
skill/job-application-assistant/
  SKILL.md                 核心工作流
  agents/openai.yaml       Agent 元数据
  assets/                  公司池、URL 缓存和模板
  references/              数据模型、发现与安全规则
  scripts/                 去重、推荐、URL 更新和工作簿工具
tests/                     回归测试
.github/workflows/ci.yml   语法与安全状态机测试
```

## 开发与验证

```bash
python3 -m unittest discover -s tests -v
python3 -m py_compile skill/job-application-assistant/scripts/*.py
for file in skill/job-application-assistant/scripts/*.mjs; do node --check "$file"; done
```

公司入口候选可以通过 `refresh_public_url_candidates.mjs` 从附带的策展种子和公开目录重建，再由 `discover_company_urls.mjs` 实时核验。入口修正必须附官方证据，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

当日推荐的数据管线是可复现的：`export_company_candidates.mjs` 从运行时工作簿导出公共公司字段，并合并一个只含 `company_id`、硬性资格、匹配分数和事实性匹配理由的非敏感 assessment CSV；`build_company_watchlist.py` 再执行证据、时效、资格和 timeline 去重门槛。未明确评估为 `hard_eligibility=pass` 的行不会进入推荐。

## 路线图

- 优先补齐中国上市公司、独角兽和国央企的官方招聘入口。
- 增加更多 ATS 的表单字段适配测试。
- 增加匿名、合成的端到端网页夹具，不使用真实候选人数据。
- 在不牺牲最终确认和防重复规则的前提下缩短批量填表耗时。

## 许可证

代码与原创文档采用 [MIT License](LICENSE)。第三方公共目录和事实性 URL 的来源说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
