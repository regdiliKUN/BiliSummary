/** 媒体分片续传（Range）回归测试。 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BilibiliClient, parseContentRange } from '../src/core/bilibili/client.js';

describe('Content-Range 解析', () => {
  it('解析闭合区间与总长度', () => {
    expect(parseContentRange('bytes 0-1023/2250107')).toEqual({ start: 0, end: 1023, total: 2250107 });
  });

  it('总长度未知时 total 为 undefined', () => {
    expect(parseContentRange('bytes 0-1023/*')).toEqual({ start: 0, end: 1023, total: undefined });
  });

  it('非法输入返回 null', () => {
    expect(parseContentRange(null)).toBeNull();
    expect(parseContentRange('')).toBeNull();
    expect(parseContentRange('bytes x-y/z')).toBeNull();
  });
});

describe('媒体分片续传', () => {
  let dir: string | null = null;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = null;
  });

  it('超过单片大小时按 Content-Range 续传并拼成完整文件', async () => {
    // 9 MB，按 4 MB 分片需要 3 次请求
    const payload = Buffer.alloc(9_000_000);
    for (let i = 0; i < payload.length; i++) payload[i] = i % 251;

    const ranges: string[] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const range = String((init?.headers as Record<string, string>)?.Range ?? '');
      ranges.push(range);
      const m = /bytes=(\d+)-(\d+)/.exec(range)!;
      const start = Number(m[1]);
      const end = Math.min(Number(m[2]), payload.length - 1);
      const body = payload.subarray(start, end + 1);
      return new Response(body, {
        status: 206,
        headers: {
          'content-range': `bytes ${start}-${end}/${payload.length}`,
          'content-length': String(body.length),
        },
      });
    });

    dir = mkdtempSync(join(tmpdir(), 'bs-range-'));
    const dest = join(dir, 'audio.m4s');
    const client = new BilibiliClient({ fetchImpl: fetchImpl as unknown as typeof fetch });
    const progress: number[] = [];

    const size = await client.downloadToFile('https://cdn/x', 'https://r/', dest, {
      onProgress: (received) => progress.push(received),
    });

    expect(size).toBe(payload.length);
    expect(readFileSync(dest).equals(payload)).toBe(true);
    expect(ranges).toHaveLength(3);
    expect(ranges[0]).toBe('bytes=0-4194303');
    expect(ranges[1]).toBe('bytes=4194304-8388607');
    expect(ranges[2]).toBe('bytes=8388608-12582911');
    expect(progress.at(-1)).toBe(payload.length);
  });

  it('服务器忽略 Range 时按整包写入', async () => {
    const payload = Buffer.alloc(5000, 9);
    const fetchImpl = vi.fn(async () => new Response(payload));
    dir = mkdtempSync(join(tmpdir(), 'bs-range-'));
    const dest = join(dir, 'audio.m4s');
    const client = new BilibiliClient({ fetchImpl: fetchImpl as unknown as typeof fetch });

    const size = await client.downloadToFile('https://cdn/x', 'https://r/', dest);
    expect(size).toBe(payload.length);
    expect(readFileSync(dest).equals(payload)).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
