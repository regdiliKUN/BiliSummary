/**
 * 打包版端到端验证：真实启动已打包的 exe，通过界面暴露的 api 跑完整摘要流程。
 *
 * 验证内容：
 * - 打包后的主进程能正常启动、preload 正常注入；
 * - 音频下载（分片 Range）、whisper 转写、Ollama 摘要整条链路可用；
 * - 结果里没有 ASR 幻觉模板句/循环片段。
 *
 * 用法：npm run check:e2e:packaged [-- BV号 分P]
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const exe = join(root, 'release', 'win-unpacked', 'BiliSummary.exe');

if (!existsSync(exe)) {
  console.error('找不到已打包的程序，请先执行：npm run dist:win');
  process.exit(1);
}

const target = (() => {
  const raw = process.argv[2] || 'BV1nNJ96MEpA';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^BV[0-9A-Za-z]{10}$/i.test(raw)) return `https://www.bilibili.com/video/${raw}`;
  return raw;
})();
const part = Number(process.argv[3] || '13');
const PORT = 21000 + Math.floor(Math.random() * 2000);
const TIMEOUT_MS = 8 * 60 * 1000;

function log(ok, label, detail = '') {
  console.log(`${ok ? '  ✓' : '  ✗'} ${label}${detail ? `  ${detail}` : ''}`);
  if (!ok) process.exitCode = 1;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`启动已打包的应用（调试端口 ${PORT}）...`);
  const proc = spawn(exe, [`--remote-debugging-port=${PORT}`], { stdio: 'ignore' });

  let page = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      page = list.find((t) => t.type === 'page' && /BiliSummary/i.test(t.title ?? ''));
      if (page) break;
    } catch {
      /* 还没起来 */
    }
  }
  if (!page) {
    console.error('无法连接到应用窗口');
    proc.kill();
    process.exit(1);
  }
  console.log(`已连接: ${page.title}\n`);

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let msgId = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const data = JSON.parse(ev.data);
    if (data.id && pending.has(data.id)) {
      pending.get(data.id)(data);
      pending.delete(data.id);
    }
  });
  await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++msgId;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.result?.exceptionDetails) {
      throw new Error(res.result.exceptionDetails.text ?? '渲染进程执行失败');
    }
    return res.result?.result?.value;
  };

  // 注册事件监听并启动任务
  const jobId = await evaluate(`(async () => {
    window.__e2e = { progress: [], done: null, failed: null };
    window.api.onJobProgress((p) => window.__e2e.progress.push(p));
    window.api.onJobDone((r) => {
      window.__e2e.done = {
        markdown: r.markdown,
        transcriptSource: r.transcript.source,
        segmentCount: r.transcript.segments.length,
        warnings: r.summary.warnings ?? [],
        model: r.summary.model,
        provider: r.summary.provider,
      };
    });
    window.api.onJobFailed((i) => { window.__e2e.failed = i; });
    const res = await window.api.startJob({ url: ${JSON.stringify(target)}, part: ${part} });
    return res.jobId;
  })()`);

  if (!jobId) {
    log(false, '任务未能启动');
    proc.kill();
    process.exit(1);
  }
  console.log(`任务 ${jobId} 已启动\n`);

  const deadline = Date.now() + TIMEOUT_MS;
  let shown = 0;
  let state = null;

  while (Date.now() < deadline) {
    await sleep(1500);
    state = await evaluate(`(() => {
      const e = window.__e2e;
      return { progress: e.progress.slice(${shown}), done: e.done, failed: e.failed };
    })()`);

    for (const p of state.progress) {
      const pct = String(p.percent ?? '').padStart(3);
      console.log(`  [${pct}%] ${p.message}`);
    }
    shown += state.progress.length;
    if (state.done || state.failed) break;
  }

  console.log('');

  if (!state?.done) {
    log(false, '摘要未完成', state?.failed?.message ?? '超时');
    if (state?.failed?.hint) console.log(`    提示: ${state.failed.hint}`);
    proc.kill();
    process.exit(1);
  }

  const { done } = state;
  log(true, '任务完成', `${done.provider} / ${done.model}`);
  log(done.segmentCount > 0, '字幕链路产出了内容', `${done.transcriptSource} / ${done.segmentCount} 段`);
  log(done.markdown.length > 500, '摘要正文长度正常', `${done.markdown.length} 字符`);
  log(/##\s*(一句话总结|关键要点)/.test(done.markdown), '包含结构化章节');

  const hallucination = ['明镜与点点', '请不吝点赞', 'YW-EX-1~YW-EX-1~'];
  for (const bad of hallucination) {
    log(!done.markdown.includes(bad), `未混入幻觉片段：${bad}`);
  }
  if (done.warnings.length) {
    console.log(`  ⚠ 摘要告警：${done.warnings.join('; ')}`);
  }

  proc.kill();
  await sleep(500);
}

main().catch((err) => {
  console.error('\n验证脚本异常:', err);
  process.exit(1);
});
