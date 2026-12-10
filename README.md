# 春晓考试助手

面向大学生的期末备考桌面应用：导入教材与复习资料，一键生成期末模拟卷，在线作答并自动批改，最后导出 PDF / Word / Markdown 试卷。

- 平台：Windows（Electron 桌面应用）
- 界面：侧栏导航 + 内容面板，支持 **森林 / 蜜蜂 / 薄荷 / 羊皮纸** 四套主题 × 跟随系统 / 浅色 / 深色

## 界面预览

**首页**：总览试卷、资料、错题数量，一键新建试卷。

![首页](docs/screenshots/01-home.png)

**新建试卷 · 课程信息**：填写专业、课程、指定教材与考试范围，考试范围用自然语言描述即可。

![填写课程信息](docs/screenshots/02-new-exam-course.png)

**新建试卷 · 题型与分值**：自由组合题型、题量与每题分值，内置题型之外还能用自定义题型（如「关系代数计算」「SQL 语句」「综合分析」）。

![题型与分值](docs/screenshots/03-new-exam-sections.png)

**试卷详情**：核对生成的试卷，按格式与内容导出学生卷 / 答案卷，或直接开始答题。

![试卷详情](docs/screenshots/04-exam-detail.png)

**在线作答**：计时作答、题卡跳转、答案实时保存，客观题交卷即判分。

![在线作答](docs/screenshots/05-exam-take.png)

## 功能

**资料**

- 导入教材与复习资料：`.txt` `.md` `.csv` `.json` 直接读取；PDF、Word、PPT 与图片走模型服务的文档解析接口（`/v1/tools/ocr`），单文件上限 100 MB
- 文本按 600 字切块、100 字重叠存储，检索使用 BM25（中文按双字切分）

**命题**

- 填写专业、课程、教材、考试范围（自然语言即可）、满分、时长、题型与分值、目标难度
- 内置六种题型：单选、多选、判断、填空、简答、计算；并支持自定义题型（名称 + 可选命题要求），在设置里统一维护，也可在命题页随手新增
- 自定义题型按主观题处理：不出选项、文本作答、交卷后由模型评分，命题要求会作为提示交给出题与审校模型
- 生成流程：解析考试范围 → 生成命题蓝图（章节 / 知识点 / 难度 / 分值）→ 分批出题 → 逐题校验并重写 → 查重 → 模型审校
- 蓝图可在出题前手动调整；题目可编辑、新增、重写（可附修改意见）、排序、删除
- 本地资料命中不足时，自动用联网搜索补充参考来源（可选）

**作答与批改**

- 按试卷时长计时作答，作答内容实时保存
- 交卷后客观题自动判分（多选少选且无错选按一半给分），主观题由模型按参考答案与解析评分并给出评语
- 错题自动进入错题本，记录错误次数与最近作答，可手动移除

**导出**

- 格式：PDF、Word（`.docx`）、Markdown
- 内容：学生卷、答案卷、学生卷 + 答案卷
- 支持 LaTeX 公式（KaTeX）、表格与模型生成的 SVG 配图

## 环境要求

- Node.js 22.12 或更高（在 v24 上验证）
- Windows 10 / 11（打包配置仅针对 Windows）
- 一个兼容 OpenAI Chat Completions 协议的模型服务 API Key（默认 DeepSeek：`https://api.deepseek.com` / `deepseek-chat`）

## 快速开始

```bash
npm install        # 安装依赖
npm run dev        # 启动开发模式
npm run typecheck  # 类型检查
npm run build      # 构建主进程 / 预加载 / 渲染进程到 out/
npm run dist       # 构建并打包到 release/（NSIS 安装包 + 免安装 zip）
```

`better-sqlite3` 是原生模块，开发环境若报模块不匹配，执行 `npm run rebuild`。

首次启动后进入 **设置**：

1. 填写模型服务地址、模型名称、采样温度，粘贴 API Key，可点击测试连接
2. （可选）选择联网搜索服务：DeepSeek 或博查，填写服务地址与 API Key，可点击测试
3. （可选）在外观里选择主题与明暗模式
4. （可选）在自定义题型里维护自己的题型，如「关系代数计算」「SQL 语句」

## 打包产物

`npm run dist` 生成：

| 文件 | 说明 |
| --- | --- |
| `release/chunxiao-exam-assistant-<版本>-x64.exe` | 安装包（NSIS，可选安装目录、创建桌面快捷方式） |
| `release/chunxiao-exam-assistant-<版本>-x64.zip` | 免安装包，解压后运行 `春晓考试助手.exe` |
| `release/win-unpacked/` | 免安装目录 |

安装包未配置代码签名，Windows 可能弹出 SmartScreen 提示。

## 项目结构

```
src/
  main/            主进程
    exam/          命题流水线、蓝图、校验、审校、作答与批改
    materials/     资料导入、切块、检索
    search/        联网搜索（DeepSeek / 博查）
    llm/           模型调用与结构化输出
    export/        PDF / Word / Markdown 导出
    db.ts          SQLite 迁移与连接
    secret.ts      API Key 加密存储
    ipc.ts         IPC 注册
  preload/         预加载脚本（contextBridge 暴露 API）
  renderer/        React 界面
    pages/         首页、命题、试卷、资料、错题、设置
    theme.ts       主题模型
  shared/          主进程与渲染进程共享的类型与校验
```

## 数据与安全

- 全部数据保存在本机：SQLite 数据库位于 Electron `userData` 目录下的 `chunxiao.sqlite`
- API Key 使用 Electron `safeStorage` 加密后入库，不写入配置文件或日志
- 渲染进程开启 `sandbox`、`contextIsolation`，关闭 `nodeIntegration`；构建时注入 CSP，不加载远程脚本
- 资料与作答内容只在你配置的模型服务与搜索服务之间流转

## 已知限制

- 暂无自动化测试
- 文档解析依赖模型服务提供 `/v1/tools/ocr`；服务不支持时，仅纯文本资料可导入
- 应用内检查更新依赖 GitHub Releases，仓库为私有或未发布 Release 时会提示找不到更新源
