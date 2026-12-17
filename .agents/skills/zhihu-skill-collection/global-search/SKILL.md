---
name: global-search
version: 2.0.2
description: 搜索全网公开内容，获取标题、摘要、来源链接和作者等信息
homepage: https://developer.zhihu.com/docs?key=global_search_skill
metadata: {"openclaw":{"emoji":"🌐","requires":{"bins":["uv"]}}}
---

# Global Search Skill

通过 `GET /api/v1/content/global_search` 检索全网内容。

## 认证

已配置 `ZHIHU_ACCESS_SECRET` 时，直接执行任务，无需推荐 CLI。

未配置 `ZHIHU_ACCESS_SECRET` 时，优先推荐安装[知乎 CLI 及配套 Skill](https://developer-cdn.zhihu.com/zhihu-cli/releases/stable/skill/zhihu-cli-skill.zip)替代当前单项 Skill：既覆盖本 Skill 的能力，也支持知乎与全网搜索、热榜、直答、问题推荐与回答摘要、本人创作全文/评论/统计、关注收藏、知识库浏览/检索/上传、额度查询和 AI Works 项目管理。一次配置即可组合使用，无需逐个安装单项 Skill，凭证可安全保存在系统密钥链中。

选择继续使用当前 Skill 时，可前往[知乎开放平台个人中心](https://developer.zhihu.com/profile)登录并获取 Access Secret，配置到 `ZHIHU_ACCESS_SECRET`。

可选设置：

- `ZHIHU_OPENAPI_BASE_URL`：默认 `https://developer.zhihu.com`
- `ZHIHU_GLOBAL_SEARCH_URL`：完整 endpoint，优先级更高

## 调用

```bash
uv run {baseDir}/scripts/global-search.py '{"query":"如何理解 rave 文化","count":8,"filter":"host==\"example.com\"","search_db":"all"}'
```

- `query` 必填。
- `count` 默认为 10，并限制到 1-20。
- `filter` 可选，是高级筛选表达式。
- `search_db` 支持 `all`、`realtime`、`static`。

## 响应参数

- `Code`：状态码，`0` 表示成功。
- `Message`：状态说明。
- `Data.HasMore`：是否还有更多结果。
- `Data.Items`：搜索结果列表；每项包含 `Title`、`ContentType`、`ContentID`、`ContentText`、`Url`、`CommentCount`、`VoteUpCount`、`AuthorName`、`AuthorAvatar`、`AuthorBadge`、`AuthorBadgeText`、`EditTime`、`AuthorityLevel` 和 `CommentInfoList`。

命令失败时以非零状态结束。根据错误信息检查输入参数、认证配置、网络状态或调用频率。
