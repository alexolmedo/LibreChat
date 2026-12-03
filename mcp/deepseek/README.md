# DeepSeek search MCP server

Stdio MCP server for DeepSeek's [search and fetch APIs](https://api-docs.deepseek.com/guides/search).
`deploy-compose.yml` mounts this directory at `/app/mcp` and `librechat.yaml` starts
`/app/mcp/deepseek/server.mjs` with `node`.

## Tools

- `search` — `POST /v1/tools/search`. Returns ranked titles, URLs, site/date and a summary.
  Supports `site:`, `-site:`, `-term`, `"exact phrase"`, `lang:`, `after:` and `before:` in the
  query; `count` 1-50; `need_content` adds a short page extract per result.
- `fetch` — `POST /v1/tools/fetch`. Returns one http(s) page as Markdown.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | required | Bearer key for `api.deepseek.com`. |
| `DEEPSEEK_API_BASE` | `https://api.deepseek.com` | API origin. |
| `DEEPSEEK_TIMEOUT_MS` | `30000` | Per-request timeout. |
| `DEEPSEEK_MAX_CHARS` | `40000` | Cap for a single tool response. |
| `DEEPSEEK_RESULT_CHARS` | `2000` | Per-result content cap when `need_content` is set. |
| `DEEPSEEK_SUMMARY_CHARS` | `1500` | Per-result summary cap. |

Upstream failures return `isError` with the HTTP status plus the provider's error type, code and
message (sanitized and capped); the same details are logged to stderr.
