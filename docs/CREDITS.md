# 随包素材：来源与授权

`assets/` 里的示例素材**不适用 MIT**（代码 MIT，素材单独授权）。它们的作用是装完就有东西可点，全部可以替换或删掉。

## 图片（4 张）

| 文件 | 尺寸 | 来源 |
|---|---|---|
| `art-01.jpg` | 2048×1152 | 项目维护者用 AI 生成 |
| `art-02.jpg` | 2048×1152 | 项目维护者用 AI 生成 |
| `art-03.jpg` | 2048×1152 | 项目维护者用 AI 生成 |
| `art-04.jpg` | 2048×1152 | 项目维护者用 AI 生成 |

维护者声明：这 4 张为自用 AI 生成，随本项目开源分发。

## 音乐（5 首）

| 文件 | 作者 | 来源 |
|---|---|---|
| `atlasaudio-film-score-636095.mp3` | atlasaudio | Pixabay |
| `atlasaudio-nature-636511.mp3` | atlasaudio | Pixabay |
| `atlasaudio-trailer-636760.mp3` | atlasaudio | Pixabay |
| `mickeyscat-moment-of-peace-background-music-no-copyright-554494.mp3` | mickeyscat | Pixabay |
| `purrplecat-long-day-518602.mp3` | purrplecat | Pixabay |

维护者声明：取自「非商业免费使用」的素材区块，用于本开源项目。

⚠️ **许可边界**：这些音乐**仅限非商业用途**。Pixabay 内容许可允许免费使用，但明确不允许
「把未修改的原始文件当作独立商品再分发」；且本项目的音乐来源区块按非商用授权取用。
因此：

- 本项目的**代码**可以商用（MIT）。
- 本项目的**音乐素材**不可以商用；下游若做商业产品，请先替换掉 `assets/` 里的音频。
- 素材再分发时保留本文件的署名与来源。

## 视频（3 个）

| 文件 | 说明 |
|---|---|
| `loop-01.mp4` | AI 生成，hevc 720p |
| `loop-02.mp4` | AI 生成，hevc 720p |
| `loop-03.mp4` | AI 生成，hevc 720p |

来源：维护者的 AI 生成循环动画。文件里保留了 `AIGC` 元数据（`ContentProducer` / `ProduceID` 等），
这是《人工智能生成合成内容标识办法》要求保留的生成合成内容标识，**再分发时标识必须跟着文件一起走**。

## 默认内容（2 个人设 + 头像 + 表情）

| 位置 | 内容 | 来源 |
|---|---|---|
| `defaults/personas/*.json` | 2 个默认人设 | 项目维护者提供，作为插件示例内容 |
| `defaults/avatars/*` | 默认头像 | 同上 |
| `defaults/stickers/<角色>/` | 默认表情图与标签 | 同上 |

这些内容随插件首发，但不含会话、记忆、API Key 或本机配置；第一次启动铺进数据目录后可以自由编辑/删除，删了不会复活。
仅作为本插件的示例内容分发，不要单独当作素材包再售卖。

## 一句话

代码 MIT，素材各有其主；音乐非商用。发布前把上面每一行再看一眼。
