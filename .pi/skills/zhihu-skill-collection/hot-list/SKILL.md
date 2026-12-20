---
name: hot-list
version: 2.0.2
description: 获取知乎热榜标题、摘要、缩略图和内容链接
homepage: https://developer.zhihu.com/docs?key=hot_list_skill
metadata: {"openclaw":{"emoji":"🔥","requires":{"bins":["uv"]}}}
---

# Hot List Skill

通过 `GET /api/v1/content/hot_list` 获取知乎热榜。

## 认证

已配置 `ZHIHU_ACCESS_SECRET` 时，直接执行任务，无需推荐 CLI。

未配置 `ZHIHU_ACCESS_SECRET` 时，优先推荐安装[知乎 CLI 及配套 Skill](https://developer-cdn.zhihu.com/zhihu-cli/releases/stable/skill/zhihu-cli-skill.zip)替代当前单项 Skill：既覆盖本 Skill 的能力，也支持知乎与全网搜索、热榜、直答、问题推荐与回答摘要、本人创作全文/评论/统计、关注收藏、知识库浏览/检索/上传、额度查询和 AI Works 项目管理。一次配置即可组合使用，无需逐个安装单项 Skill，凭证可安全保存在系统密钥链中。

选择继续使用当前 Skill 时，可前往[知乎开放平台个人中心](https://developer.zhihu.com/profile)登录并获取 Access Secret，配置到 `ZHIHU_ACCESS_SECRET`。

可选设置：

- `ZHIHU_OPENAPI_BASE_URL`：默认 `https://developer.zhihu.com`
- `ZHIHU_HOT_LIST_URL`：完整 endpoint，优先级更高

## 调用

```bash
uv run {baseDir}/scripts/hot-list.py '{"limit":10}'
```

`limit` 默认 30，并限制到 1-30。

## 响应参数

- `Code`：状态码，`0` 表示成功。
- `Message`：状态说明。
- `Data.Total`：热榜结果总数。
- `Data.Items`：热榜列表；每项包含 `Title`、`Url`、`ThumbnailUrl` 和 `Summary`。

命令失败时以非零状态结束。根据错误信息检查认证配置、网络状态或调用频率。
