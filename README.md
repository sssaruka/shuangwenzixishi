# 爽文自习室 🍅📚

> 知乎黑客松 S3 · 湾区共创季 ｜ 赛道：AI × 陪伴与交互
>
> 一个「番茄钟 × AI 爽文人生模拟器」：你在现实里专注学习的每一分钟，都会变成游戏里逆袭人生的剧情燃料。

## 玩法循环

```
捏人(姓名/性别/背景/属性) → 🎴 开局天赋三选一 → 【专注番茄：锁剧情，攒灵感/结晶】 → 【休息 5 分钟：AI 三段式生成一幕爽文】 → 属性检定选项影响下一幕 → 10 幕 → 多结局 → 人生重开（天赋扩池）
```

- **灵感** = 剧情货币：专注番茄产出，解锁爽文里的关键选择；**结晶** = 强化货币：完美番茄产出（按时长档 25/45/90 分钟 +10/+18/+30），在小卖部买命运重骰/看山零食/灵感兑换/伏笔笔/双选项
- **属性检定显性化**：每个选项标注「智力检定 难度3 → 你的属性换算成功率」，专注学习直接决定剧情里解题的把握
- **开局天赋三选一**（人生重开式）：12 张带稀有度的天赋（过目不忘/时间管理大师/缪斯眷顾…），重开扩池+图鉴收集
- **伏笔链**：导演每章埋的伏笔会回灌给后续章节，剧情连贯性闭环；**章节评分**：责任编辑的 100 分制评分直接展示（90+ 收集为名场面）
- 固定角色班底（宿敌赵天宇/班主任王老师/同桌林小满/妈妈），剧情摘要链保证幕间连贯
- 热榜支线：调官方热榜接口，把当天真实知乎问题织进剧情
- 防作弊：切屏两次番茄作废（Forest 式）

## 快速开始

```bash
npm install

# 配置密钥（剧情生成用 DEEPSEEK_API_KEY；热榜支线用 ZHIHU_ACCESS_SECRET，可选）
cp .env.example .env   # 填入真实值

npm run dev            # http://localhost:8080
```

- 开发调试用 `http://localhost:8080/?dev=1`（需 `.env` 设 `ALLOW_DEV_UI=1`，服务端默认关闭防生产后门）：番茄缩为 1 分钟 + 出现「⚡跳过番茄（测试）」按钮（按满额 25 灵感结算）
- 无 Secret 也能跑：`.env` 里 `ZHIHU_MOCK=1` 走内置 mock 剧情（不耗直答额度）

## 常用命令

| 命令 | 用途 |
|---|---|
| `npm run dev` | 本地 Node 服务器（读 .env） |
| `npm test` | 单元测试（economy/timer/prompt 引擎，21 个） |
| `node tests/ui-drive.mjs` | Playwright 浏览器全流程自动化验证（先起 dev 服务器） |
| `npm run build:fn` | 构建 CloudBase HTTP 云函数包（functions/web/） |
| `npx tcb fn deploy web --force` | 部署云函数（需 tcb login） |
| `npx tcb hosting deploy public` | 同步静态托管镜像 |
| `npm run deploy:cf` | 部署 Cloudflare Worker 海外镜像（需 wrangler login） |

## 项目结构

```
public/            前端静态站（零构建、零 CDN 依赖的 ES Modules）
  js/main.js       屏幕路由 + 游戏流程编排
  js/screens.js    五屏 UI（捏人/专注/阅读器/结局/图鉴）
  js/timer.js      番茄钟状态机（纯函数，可测）
  js/economy.js    经济系统（结算/连击/消耗）
  js/story.js      SSE 剧情拉取 + 兜底切换
  js/data.js       节拍表/兜底剧情/敏感词/结局判定
server/            Node 侧（与云函数共用的路由层）
  prompt.js        ★ 剧情引擎 v3：三段式（剧情导演→网文作家→责任编辑）prompt 与 schema
  router.js        纯路由层（静态+API，双端共用）
functions-src/     CloudBase 云函数入口源码
worker/            Cloudflare Worker 实现（share.js 含 DeepSeek 三段式管线）
scripts/           构建/素材处理脚本
tests/             单测 + UI 驱动 + 录屏脚本
docs/              策划案/计划书/截图/授权记录
```

**改剧情手感**：`server/prompt.js` 的 `DIRECTOR_SYSTEM` / `NOVELIST_SYSTEM` / `EDITOR_SYSTEM`（三段式提示词）和 `BEATS`（参考弧线）是核心旋钮。

## 剧情生成架构（v3）

模型：DeepSeek `deepseek-flash`（即 DeepSeek-V4.1-Flash，OpenAI 兼容接口）。每章分三段生成：

1. **剧情导演**：按主角档案/真实学习记录/历史剧情/玩家选择输出本章规划 JSON（不上屏）
2. **网文作家**：按规划流式输出第一人称正文（1000~1300 字，默认 3~6 句成段，对白/转折才独立短段）+ 2~3 个选项，SSE 边生成边上屏
3. **责任编辑**：按 100 分制审稿（≥85 且各维 ≥70% 通过）；不过关带具体意见返工一次，返工前客户端清屏重写

自定义行动选项由客户端提供（阅读器内输入框），作家侧无需生成；玩家的自定义选择会进入下一章的导演输入。

## ⚠️ 安全红线

- **绝不提交 `.env` / `cloudbaserc.json` / `functions/`**（已在 .gitignore，含密钥）
- `DEEPSEEK_API_KEY`：剧情生成专用（DeepSeek 开放平台申请），部署时配到云函数/Worker 环境变量
- `ZHIHU_ACCESS_SECRET`：仅热榜支线使用，到 [developer.zhihu.com/profile](https://developer.zhihu.com/profile) 生成/重置
- 热榜 API 额度 100 次/天（已有 1 小时缓存）；剧情调试不想耗 DeepSeek 额度时走 `ZHIHU_MOCK=1`

## 素材与授权

详见 `docs/licenses/assets.md`：图标 game-icons.net（CC BY 3.0，已署名）、音效自制合成、立绘为团队手绘。

**⚠️ 首次克隆后需手动补齐官方 IP 素材**（授权限制不入库）：
1. 从[知乎黑客松 S3 开发者手册（飞书）](https://pcnsiq9mmnww.feishu.cn/wiki/W1DVwHiJSigXq1k6ys7cHTuOnBe)下载「看山三视图.zip」
2. 三张 jpg 重命名为 `kanshan-1.jpg` / `kanshan-2.jpg` / `kanshan-3.jpg` 放入 `public/assets/kanshan/`
3. 该目录下的官方素材仅比赛期间使用，赛后请移除

## 部署架构

主链接 = 腾讯云 CloudBase HTTP 云函数（`https://<envId>.1552242737.ap-shanghai.app.tcloudbase.com/`，密钥在云函数环境变量）；另有静态托管镜像 + Cloudflare Worker 海外镜像。
