#!/usr/bin/env node
/**
 * Completes a native web search the provider rejected (for example DeepSeek's
 * `max_uses_exceeded`). Without this, the agent loop leaves the rejected
 * `tool_use` unpaired and the next request fails the provider's pairing check:
 * "`tool_use` ids were found without `tool_result` blocks immediately after".
 *
 * The fix belongs in `@librechat/agents`; this applies the compiled equivalent
 * until a release carries it. The regression test in
 * `packages/api/src/agents/__tests__/webSearchError.test.ts` guards it.
 *
 * Idempotent: running it against an already patched package is a no-op.
 * Usage: node config/patch-agents.js [path/to/node_modules/@librechat/agents]
 */
const fs = require('fs');
const path = require('path');

const packageDir =
  process.argv[2] || path.join(__dirname, '..', 'node_modules', '@librechat', 'agents');
const packageJson = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8'));

if (packageJson.name !== '@librechat/agents') {
  throw new Error(`Expected @librechat/agents at ${packageDir}, found ${packageJson.name}`);
}

const marker = 'getAnthropicWebSearchError';

function jsHelper(toolMessage) {
  return [
    'function getAnthropicWebSearchError(content) {',
    '\tconst candidate = Array.isArray(content) ? content[0] : content;',
    '\tif (candidate == null || typeof candidate !== "object" || candidate.type !== "web_search_tool_result_error") return void 0;',
    '\treturn candidate;',
    '}',
    'async function handleAnthropicSearchError({ error, toolCall, metadata, graph }) {',
    '\tconst input = toolCall.args ?? {};',
    '\tconst toolEndData = {',
    '\t\tinput,',
    '\t\toutput: new ' + toolMessage + '({',
    '\t\t\tname: toolCall.name,',
    '\t\t\tcontent: `Web search failed: ${error.error_code ?? "unknown error"}`,',
    '\t\t\ttool_call_id: toolCall.id,',
    '\t\t})',
    '\t};',
    '\tawait graph.handlerRegistry?.getHandler("on_tool_end")?.handle("on_tool_end", toolEndData, metadata, graph);',
    '\tif (graph.invokedToolIds == null) graph.invokedToolIds = /* @__PURE__ */ new Set();',
    '\tgraph.invokedToolIds.add(toolCall.id);',
    '}',
  ].join('\n');
}

const signature =
  'async function handleAnthropicSearchResults({ contentPart, toolCall, metadata, graph }) {';
const anchor = signature + '\n\tif (!Array.isArray(contentPart.content)) {';
const check = [
  '\tconst searchError = getAnthropicWebSearchError(contentPart.content);',
  '\tif (searchError != null) {',
  '\t\tawait handleAnthropicSearchError({ error: searchError, toolCall, metadata, graph });',
  '\t\treturn;',
  '\t}',
  '\tif (!Array.isArray(contentPart.content)) {',
].join('\n');

const targets = [
  {
    file: path.join(packageDir, 'dist', 'cjs', 'tools', 'handlers.cjs'),
    helper: jsHelper('_langchain_core_messages.ToolMessage'),
  },
  {
    file: path.join(packageDir, 'dist', 'esm', 'tools', 'handlers.mjs'),
    helper: jsHelper('ToolMessage'),
  },
];

for (const { file, helper } of targets) {
  let source = fs.readFileSync(file, 'utf8');
  if (source.includes(marker)) {
    console.log(`[patch-agents] ${path.relative(packageDir, file)} already patched`);
    continue;
  }
  if (source.includes('web_search_tool_result_error')) {
    console.log(
      `[patch-agents] ${path.relative(packageDir, file)} already handles web search errors`,
    );
    continue;
  }
  const index = source.indexOf(anchor);
  if (index < 0) {
    throw new Error(
      `[patch-agents] Could not find the web search handler in ${file}. ` +
        'The package changed; update or remove this patch.',
    );
  }
  const replacement = helper + '\n' + signature + '\n' + check;
  source = source.slice(0, index) + replacement + source.slice(index + anchor.length);
  fs.writeFileSync(file, source);
  console.log(`[patch-agents] patched ${path.relative(packageDir, file)}`);
}
