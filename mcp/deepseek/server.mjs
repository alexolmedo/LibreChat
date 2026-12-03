#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API_BASE = (process.env.DEEPSEEK_API_BASE || 'https://api.deepseek.com').replace(/\/+$/, '');
const API_KEY = process.env.DEEPSEEK_API_KEY;
const TIMEOUT_MS = positiveInt(process.env.DEEPSEEK_TIMEOUT_MS, 30_000);
const MAX_CHARS = positiveInt(process.env.DEEPSEEK_MAX_CHARS, 40_000);
const RESULT_CHARS = positiveInt(process.env.DEEPSEEK_RESULT_CHARS, 2_000);
const SUMMARY_CHARS = positiveInt(process.env.DEEPSEEK_SUMMARY_CHARS, 1_500);

/** A failure whose message is safe to show in the tool result. */
class ToolError extends Error {}

class UpstreamError extends Error {
  constructor(status, { type, code, detail }) {
    super(`HTTP ${status}`);
    this.status = status;
    this.type = type;
    this.code = code;
    this.detail = detail;
  }
}

function positiveInt(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function log(...args) {
  console.error('[deepseek]', ...args);
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function clip(value, max) {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, max).trimEnd()}\n[truncated: ${max} of ${value.length} characters shown]`;
}

/** Short machine-readable token (`invalid_request_error`, `rate_limit_exceeded`, …). */
function safeToken(value) {
  return typeof value === 'string' && /^[\w.-]{1,64}$/.test(value) ? value : undefined;
}

/** One-line, length-capped upstream message safe to show in a tool result. */
function safeDetail(value) {
  if (typeof value !== 'string') {
    return undefined;
  }
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? clip(cleaned, 300) : undefined;
}

async function call(path, body) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new ToolError(`DeepSeek did not answer within ${Math.round(TIMEOUT_MS / 1000)}s.`);
    }
    log('network error:', error?.cause?.code || error?.message || error);
    throw new ToolError(`Could not reach DeepSeek at ${API_BASE}.`);
  }

  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const upstream = data?.error;
    const type = safeToken(upstream?.type);
    const code = safeToken(upstream?.code);
    const detail = safeDetail(upstream?.message);
    const label = [type, code].filter(Boolean).join(', ');
    log(`HTTP ${response.status}${label ? ` (${label})` : ''}${detail ? `: ${detail}` : ''}`);
    throw new UpstreamError(response.status, { type, code, detail });
  }

  if (data === null) {
    log('non-JSON response');
    throw new ToolError('DeepSeek returned an unreadable response.');
  }

  return data;
}

function upstreamMessage({ status, type, code, detail }) {
  const label = [`HTTP ${status}`, type, code].filter(Boolean).join(', ');
  const upstream = detail ? `: ${detail}` : '';

  if (status === 401 || status === 403) {
    return `DeepSeek rejected the API key (${label})${upstream}. Check that DEEPSEEK_API_KEY is valid.`;
  }
  if (status === 402) {
    return `The DeepSeek account has insufficient balance for this request (${label})${upstream}.`;
  }
  if (status === 429) {
    return `DeepSeek rate limit reached (${label})${upstream}. Retry in a moment.`;
  }
  if (status >= 500) {
    return `DeepSeek is unavailable (${label})${upstream}. Retry shortly.`;
  }
  if (status === 404 || type === 'not_found_error') {
    return `DeepSeek could not fetch the page (${label})${upstream}. The URL may not exist or the site may block DeepSeek.`;
  }
  return `DeepSeek rejected the request (${label})${upstream}.`;
}

function failure(error) {
  if (error instanceof UpstreamError) {
    return { isError: true, content: [{ type: 'text', text: upstreamMessage(error) }] };
  }
  if (error instanceof ToolError) {
    return { isError: true, content: [{ type: 'text', text: error.message }] };
  }
  log('unexpected error:', error);
  return {
    isError: true,
    content: [{ type: 'text', text: 'Unexpected error while calling DeepSeek.' }],
  };
}

function formatResults(query, results, includeContent) {
  if (results.length === 0) {
    return `No results for "${query}".`;
  }

  const count = `${results.length} result${results.length === 1 ? '' : 's'}`;
  const lines = [`Found ${count} for "${query}".`];

  results.forEach((result, index) => {
    const title = text(result.title) || `Result ${index + 1}`;
    const url = text(result.url);
    const meta = [text(result.site_name), text(result.date)].filter(Boolean).join(' · ');
    const summary = text(result.summary) || text(result.snippet);

    lines.push('', `${index + 1}. ${title}`);
    if (url) {
      lines.push(`   ${url}`);
    }
    if (meta) {
      lines.push(`   ${meta}`);
    }
    if (summary) {
      const capped =
        summary.length > SUMMARY_CHARS
          ? `${summary.slice(0, SUMMARY_CHARS).trimEnd()}…`
          : summary;
      lines.push(`   ${capped}`);
    }
    if (includeContent) {
      const content = text(result.content);
      if (content) {
        const clipped = clip(content, RESULT_CHARS);
        lines.push('   Content:');
        lines.push(
          ...clipped.split('\n').map((line) => `   ${line}`),
        );
      }
    }
  });

  return clip(lines.join('\n'), MAX_CHARS);
}

function validateUrl(input) {
  if (input.length > 8192) {
    throw new ToolError('url exceeds the 8192-character limit.');
  }
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new ToolError('url must be an absolute http(s) URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ToolError('url must use http or https.');
  }
  if (!url.hostname) {
    throw new ToolError('url must include a host.');
  }
  if (url.username || url.password) {
    throw new ToolError('url must not contain credentials.');
  }
  return input;
}

const server = new McpServer({ name: 'deepseek', version: '1.0.0' });

server.registerTool(
  'search',
  {
    title: 'DeepSeek web search',
    description:
      "Search the web with DeepSeek's search index and return ranked pages with title, URL and summary. " +
      'The query supports inline operators: site:example.com, -site:example.com, -term, "exact phrase", ' +
      'lang:en, after:2024-01-01 and before:2024-12-31. ' +
      'Prefer need_content=false and call fetch for pages that need to be read in full.',
    inputSchema: {
      query: z
        .string()
        .trim()
        .min(1)
        .max(128)
        .describe('Search query, at most 128 characters, with optional inline operators.'),
      count: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10)
        .describe('Number of results to return, 1-50.'),
      need_content: z
        .boolean()
        .default(false)
        .describe('Include a truncated extract of each page content in the results.'),
      ori_question: z
        .string()
        .optional()
        .describe('The original user question, used to rerank results for relevance.'),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async ({ query, count, need_content, ori_question }) => {
    try {
      const data = await call('/v1/tools/search', {
        query,
        count,
        need_content,
        ...(ori_question ? { ori_question } : {}),
      });
      if (!Array.isArray(data.results)) {
        log('unexpected search response shape');
        throw new ToolError('DeepSeek returned an unexpected search response.');
      }
      return { content: [{ type: 'text', text: formatResults(query, data.results, need_content) }] };
    } catch (error) {
      return failure(error);
    }
  },
);

server.registerTool(
  'fetch',
  {
    title: 'DeepSeek page fetch',
    description:
      'Fetch an http(s) URL and return its main content as Markdown, with a title when available. ' +
      'Use after search, or for any known page. Content is truncated to a configured limit.',
    inputSchema: {
      url: z.string().describe('Absolute http(s) URL to fetch.'),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async ({ url }) => {
    try {
      const body = validateUrl(url);
      const data = await call('/v1/tools/fetch', { url: body });
      const title = text(data.title);
      const content = text(data.content);
      if (!content) {
        return { content: [{ type: 'text', text: `No readable content returned for ${url}.` }] };
      }
      const header = title ? `# ${title}\n\n` : '';
      return { content: [{ type: 'text', text: clip(`${header}${content}`, MAX_CHARS) }] };
    } catch (error) {
      return failure(error);
    }
  },
);

if (!API_KEY) {
  log('DEEPSEEK_API_KEY is not set');
  process.exit(1);
}

await server.connect(new StdioServerTransport());
log(`ready (${API_BASE})`);
