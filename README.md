# 夜笺 · dsh-yebian

给 DSH 的一个**对话小说工作室**：写暧昧向的成年人对话与场景，数据完全留在插件自己的目录里。

> **English**: Night Letter (夜笺) is a local-first dialogue-fiction studio for DeepSeek Harness (DSH). Two rooms — 1:1 chat and a scene with 2 or more characters (no upper limit) — with per-session × per-character memory, stickers, wallpapers and music. Data stays under `DSH_HOME/dsh-yebian` (default `~/.dsh/dsh-yebian`).
>
> **搜索关键词 / Search terms**: DSH 插件、DeepSeek Harness 插件、对话小说、角色扮演、互动小说、chat novel、interactive fiction、AI roleplay、character chat、local-first、dsh-plugin、deepseek-harness.

- **房间一 · 对谈**：你和一个角色逐句聊。她说的话在旁边，头像跟着；可以互发表情图。
- **房间二 · 剧场**：选 2 个以上角色（**不设上限**），给一句场景，她们自行互动，旁白把镜头接起来；可手动「继续」，也可自动连播。人数越多，提示词越长，实际能塞多少取决于你所接模型的上下文。
- **沉浸暗色**：进入夜笺时临时把 DSH 面板切成暗色，切走/关闭自动还原；不改宿主主题设置，也不写 `localStorage`。

> 只写**虚构成年人**。人设的年龄必填，低于 18 岁会被服务端直接拒绝保存。不写真实人物、不写未成年人。

## 和 DSH 原本的记忆完全隔离（重点）

夜笺**不接** DSH 的会话/记忆服务，也**不读写** `~/.dsh/sessions` 或 cortex 的 SQLite。

- 数据只落在 `DSH_HOME/dsh-yebian/<profile>/`（没设 `DSH_HOME` 时是 `~/.dsh/dsh-yebian/<profile>/`）；里面的 `sessions/`、`memory/` 是插件自己的同名子目录，和 DSH 的会话/记忆不是同一份东西。
- 启动时有物理隔离闸：数据目录只要碰到 `cortex-memory`、`cortex.sqlite`、`affection-memory`，直接拒绝启动（有负向测试）。
- 插件只从 host 拿 `webServer` 注册路由，不 `get`/`inject` 任何 DSH 记忆或会话服务；剧情文本不会写进 DSH 的上下文/记忆。
- 发布包不含 `config.json`、`sessions/`、`memory/`、API Key；卸载插件也不会碰 DSH 的数据。
- 记忆是「会话 × 角色」的独立文件，只喂给夜笺自己的提示词，不进入 DSH 的记忆库。

## 安装

**一键包（Windows，推荐给普通用户）**

下载 Release 里的 `dsh-yebian-0.2.9-oneclick.zip`，解压后双击 `install.cmd`。
它会自动找到 DSH 的 CLI、把插件装进当前 profile 并启用 bundle；装完**完全退出 DSH 再打开**。

**npm**

```bash
dsh plugin add dsh-yebian
```

**图形界面**

`Plugins → Add plugin` → 选这个目录（开发用）或 `dsh-yebian-0.2.9.tgz`。

装完**重启 DSH**（host 是主进程加载的），左侧栏会出现「夜笺」。

仓库：https://github.com/Lh1314-China/dsh-yebian

## 首次启动会自带什么

第一次启动会把包内默认内容铺进你的数据目录：

- **2 个默认人设**（含头像、可用房间设置）
- **默认表情图库**（按角色分目录，带标签）
- **2 张背景图 + 3 段循环视频 + 5 首背景音乐**

这些**全部是普通文件**，和人设页/表情页/背景页/音乐页里自己建的一样：可以编辑、替换、删除。
删掉的默认人设或表情不会在下次启动时复活（`.defaults-seeded.json` 记录已铺过的清单）。
第一次启动之后，插件不会再覆盖你改过或删过的东西。

> 素材包更新只对**首次安装**生效；已经铺过默认内容的数据目录不会被覆盖，避免盖掉你的编辑。

默认内容里**不含**会话、记忆、API Key 或你的任何本机配置。

## 页面

| 页面 | 做什么 |
|---|---|
| 房间 | 房间一 / 房间二；换人设、换会话、发表情、给提示 |
| 会话 | 按房间筛选、改名、导出 Markdown、删除 |
| 人设 | 名字 / 年龄 / 性别 / 性格 / 外形 / 说话方式 / 行为 / 经历 / 关系 / 头像 / 可用房间 |
| 记忆 | 按「会话 × 角色」分档，可增删改；「从本会话提炼」让模型抽事实，**先给你看，再决定留不留** |
| 表情 | 按角色分图库；每张图一个标签，模型在对话里写 `[[表情:标签]]` 就会显示 |
| 背景 | 图片 / 循环视频；设为房间一或房间二的背景；支持拖入上传 |
| 音乐 | 上传、播放、设给某个房间、音量 |
| 模板 | 对谈 / 剧场 / 提炼 / 文风四段提示词，随时改，立刻生效 |
| 接入 | OpenAI 兼容接口：地址、模型、Key 环境变量名、温度、token、历史条数 |

## 数据在哪

```
<DSH_HOME>/dsh-yebian/<profile>/
  config.json            接口、模板、房间设置
  personas/              人设，一人一个 json
  sessions/              会话 .jsonl + .meta.json
  memory/<会话>/<角色>.json   记忆按会话×角色分文件
  stickers/<角色>/       表情图 + index.json
  avatars/               头像
  assets/                背景、视频、音乐
```

- **数据根跟随 `DSH_HOME`**：第二个 DSH（不同 `DSH_HOME`）会用自己的 `dsh-yebian` 目录，不共用主房间的数据。
  没设 `DSH_HOME` 时默认 `~/.dsh/dsh-yebian`。

- 按 profile 自动隔离；换 profile 就是另一套数据。**以 `link/` 本地目录方式安装时**，
  路径里没有 `profiles/<name>/`，数据会落在 `<DSH_HOME>/dsh-yebian/` 根目录；npm 安装则按 profile 分开。
- **不读也不写** DSH 的会话、cortex 记忆、~/.dsh/sessions。
- 想换位置：环境变量 `DSH_YEBIAN_DIR`，**只在 `DSH_YEBIAN_TEST=1` 时生效**（测试用）。
  ⚠️ `DSH_YEBIAN_TEST=1` 会同时放开 CSRF 旁路和目录限制，**绝不要在正式环境设这个变量**。
- 卸载插件不会删数据；删掉上面这个目录就是彻底清空。
- **发布包里没有 `sessions/`、`memory/`、`config.json`**：会话、记忆只在本机生成；API Key 不落盘，不会随包或随升级带走。

## 题目外的话：怎么让它更像「她」

1. 人设里「说话方式」比「性格」更管用。写具体：句子长短、爱不爱用问句、会不会说脏话、叫对方什么。
2. 记忆别一次塞太多，5–10 条最灵；太多了会盖过人设。
3. 剧场模式一次生成 4–6 个节拍，不满意就点「收场」重开一场，别在坏的开头上一路继续。
4. 表情图的标签要短：`害羞` / `生气` / `凑近` / `别过脸`。标签越长，模型点名越不准。

## 接口与费用

- 只调你在「接入」页填的地址，不经过 DSH 的模型通道，也不读 DSH 的凭据。
- API 的用量与费用由你和你的服务商结算。
- Key 不再写进 `config.json`：接入页只填**环境变量名**，插件从进程环境读；页面拿不到明文。
  ⚠️ 设置环境变量后要**完全退出 DSH 再打开**，宿主进程才会拿到新值；主/寒各用各的变量名，别共用一把 key。
- 所有请求从本机直接发出：**接口方能看到你发送的剧情文本和提示词**。

## 安全

- 服务只监听本机；所有页面请求都过 Host 校验、同源校验和 CSRF token。
- 上传走扩展名白名单、大小上限、重名不覆盖（`wx` 原子创建）、文件名规范化（拒绝路径分隔与 Windows 保留设备名）。
- 素材出口支持 Range，`<video>` 能拖进度；`nosniff`，SVG 强制下载，不在页面里执行。
- 数据目录启动时做物理隔离检查：指向 cortex / 记忆目录会拒绝启动。

## 兼容性

- `dsh`：`>=0.2.1-rc.2 <0.5.0`；Node `>=22.13`。
- 运行时只用 Node 内置模块；`Config` 投影额外依赖 `@deepseek-ai/schemastery` + `@deepseek-ai/cosmokit`（仅用于设置页 schema，拿不到时降级为无 Config，不影响插件本体）。没有 `webServer` 的 profile 会明确警告，不会静默消失。

## 发布注意（重要）

代码和素材是**两套许可**，别混着宣称：

- **代码：MIT**（见 `LICENSE`），可自由使用、修改、再分发，包括商用。
- **`assets/` 里的示例素材：不适用 MIT。**
  - 2 张背景图：由项目维护者用 AI 生成。
  - 5 首音乐：取自允许「非商业免费使用」的素材区块（Pixabay 等，作者见 `docs/CREDITS.md`），**仅限非商业用途**。
  - 3 段循环视频：AI 生成，保留了 `AIGC` 元数据标识；再分发时标识必须跟着文件走。

所以严格说：**这个项目是「代码开源 + 素材非商用」**，不是所有文件都 OSI 开源。
如果你要把素材也做成可商用开源，请换成 CC0 / CC-BY 的音乐与图片；换掉后 LICENSE 才能覆盖全包。

下游拿这个包做商业产品时，必须替换掉 `assets/` 里的非商用音乐；代码本身不受影响。


## 更新记录

### 0.2.9（2026-12-09）

- **换插件图标**：方形头像同时用于插件列表 `icon.svg` 和侧栏 `Icon`；图片内嵌，不依赖外部文件。
- 保留 0.2.8 的 API Key 直填修复和 0.2.7 的沉浸暗色生命周期修复。

### 0.2.8（2026-12-09）

- **修复 API Key 保存**：0.2.7 的 store 残留 env-only 逻辑（`saveLlm` 直接 `delete apiKey`），但客户端已恢复直填输入框，导致「保存成功、key 被丢弃、接入报没 key」。现在 store 重新支持直填，环境变量名作备用。
- 真实 `/__yebian/config` 复测：保存后 `hasKey=true` 且磁盘有 key；清空后归零。

### 0.2.7（2026-12-05）

沉浸暗色的生命周期收口（砚审 0.2.6 的两条 P2 + 三条残余风险）：

- **巡检改双向对账**：可见 → 补上暗色；连续 2 拍不可见才撤；还没见过 `#yebian-root` 时最多等 8 秒（bootstrap 慢的时候不要按固定 1.5 秒就撤，否则会闪一下白）。修掉「单向闸只会删不会补」。
- **定时器持句柄**：存到 `window.__yebianDarkTimer`（prewarm 的 2 秒 timer 也挂 `window.__yebianPrewarmTimer`），插件热重载时先清上一份，不再叠加空转。
- **可见性判断优先 `checkVisibility()`**：会算祖先 `overflow` 裁剪、opacity、content-visibility；老浏览器再退回 `getComputedStyle` + rect。
- **不再猜 DSH 嵌套层数**：挂载时给 `<html>` 加 `yebian-immersive` 类，只压 `:root,body` token + `#root` 透明（原来的 `#root>div>div>div` 四层选择器删掉）。
- **样式不重复重写**：`<style>` 内容没变就不赋值，避免每秒一次 CSSOM 重解析。
- **「新建会话」按钮**：中文 + 英文（`New chat` / `New session`）`aria-label` 都兜一下。
- **prewarm 的 2 秒 timer 存句柄**，挂载后清掉。

## 许可

代码 MIT。示例素材各有其主，见 `docs/CREDITS.md`，**不在 MIT 范围内**。
