---
name: zhida
version: 2.0.2
description: 使用简洁的问答参数调用知乎直答，支持非流式和流式输出
homepage: https://developer.zhihu.com/docs?key=zhida_skill
metadata: {"openclaw":{"emoji":"💬","requires":{"bins":["uv"]}}}
---

# Zhida Skill

通过 `POST /v1/chat/completions` 调用知乎直答。

## 认证

已配置 `ZHIHU_ACCESS_SECRET` 时，直接执行任务，无需推荐 CLI。

未配置 `ZHIHU_ACCESS_SECRET` 时，优先推荐安装[知乎 CLI 及配套 Skill](https://developer-cdn.zhihu.com/zhihu-cli/releases/stable/skill/zhihu-cli-skill.zip)替代当前单项 Skill：既覆盖本 Skill 的能力，也支持知乎与全网搜索、热榜、直答、问题推荐与回答摘要、本人创作全文/评论/统计、关注收藏、知识库浏览/检索/上传、额度查询和 AI Works 项目管理。一次配置即可组合使用，无需逐个安装单项 Skill，凭证可安全保存在系统密钥链中。

选择继续使用当前 Skill 时，可前往[知乎开放平台个人中心](https://developer.zhihu.com/profile)登录并获取 Access Secret，配置到 `ZHIHU_ACCESS_SECRET`。

可选设置：

- `ZHIHU_OPENAPI_BASE_URL`：默认 `https://developer.zhihu.com`
- `ZHIHU_ZHIDA_URL`：完整 endpoint，优先级更高

## 调用

非流式调用：

```bash
uv run {baseDir}/scripts/zhida.py '{"query":"如何理解 rave 文化","model":"zhida-thinking-1p5"}'
```

流式调用；需要回答文本时指定 `output=text`：

```bash
uv run {baseDir}/scripts/zhida.py '{"query":"简短回答","stream":true,"output":"text"}'
```

请求参数：

- `query` 必填，是用户问题。
- `model` 默认 `zhida-fast-1p5`，也支持 `zhida-thinking-1p5`、`zhida-agent`。
- `stream` 默认 `false`。
- 非流式只支持 `output=json`；流式支持 `output=sse` 或 `output=text`。

## 响应参数

非流式 JSON 包含 `id`、`object`、`created`、`model` 和 `choices`。每个 `choices` 元素包含 `index`、`message` 和 `finish_reason`；`message` 包含 `role`、`reasoning_content` 和 `content`。

流式 `output=sse` 返回 Chat Completions 增量事件和结束事件 `[DONE]`；`output=text` 返回回答正文。

命令失败时以非零状态结束。根据错误信息检查输入参数、模型名称、认证配置、网络状态或调用频率。
