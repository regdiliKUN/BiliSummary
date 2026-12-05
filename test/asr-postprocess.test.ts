import { describe, expect, it } from 'vitest';
import {
  cleanAsrSegments,
  isRepetitionLoop,
  isStockHallucination,
  normalizeForCompare,
} from '../src/core/asr/postprocess.js';

const seg = (start: number, text: string) => ({ start, end: start + 1, text });

describe('ASR 幻觉模板句', () => {
  it('识别常见的字幕/点赞模板', () => {
    expect(isStockHallucination('请不吝点赞订阅转发打赏支持明镜与点点栏目')).toBe(true);
    expect(isStockHallucination('字幕由Amara.org社区提供')).toBe(true);
    expect(isStockHallucination('本字幕由某某字幕组制作')).toBe(true);
    expect(isStockHallucination('(字幕:J Chong)')).toBe(true);
    expect(isStockHallucination('字幕：贝尔')).toBe(true);
  });

  it('不误伤正常内容', () => {
    expect(isStockHallucination('感谢大家观看这期视频')).toBe(false);
    expect(isStockHallucination('请点赞订阅转发支持一下')).toBe(false);
    expect(isStockHallucination('字幕组辛苦了')).toBe(false);
    expect(isStockHallucination('今天我们讲字幕的制作流程')).toBe(false);
  });
});

describe('ASR 循环输出', () => {
  it('识别短语循环', () => {
    expect(isRepetitionLoop('YW-EX-1~YW-EX-1~YW-EX-1~YW-EX-1~')).toBe(true);
    expect(isRepetitionLoop('哈哈哈哈哈哈哈哈哈哈哈哈')).toBe(true);
    expect(isRepetitionLoop('谢谢谢谢谢谢谢谢谢谢谢谢')).toBe(true);
  });

  it('不误判正常重复', () => {
    expect(isRepetitionLoop('好的好的好的')).toBe(false);
    expect(isRepetitionLoop('这一关我们一定要尽早下雷霆无敌，不然会漏怪')).toBe(false);
    expect(isRepetitionLoop('大家加油，大家加油')).toBe(false);
  });
});

describe('转写结果清洗', () => {
  it('删除模板句和循环，保留正常段', () => {
    const input = [
      seg(0, '好 各位亲爱的观众朋友们大家好'),
      seg(5, '今天我们讲这一关的打法'),
      seg(10, '(字幕:J Chong)'),
      seg(15, 'YW-EX-1~YW-EX-1~YW-EX-1~YW-EX-1~'),
      seg(20, '先放两个高台小车'),
    ];
    const { segments, removed } = cleanAsrSegments(input);
    expect(removed).toBe(2);
    expect(segments.map((s) => s.text)).toEqual([
      '好 各位亲爱的观众朋友们大家好',
      '今天我们讲这一关的打法',
      '先放两个高台小车',
    ]);
    // 时间戳保持原值
    expect(segments[2]!.start).toBe(20);
  });

  it('删除跨窗口的连续重复段', () => {
    const input = [seg(0, '先放一个小车'), seg(30, '先放一个小车。'), seg(60, '然后放狙击')];
    const { segments, removed } = cleanAsrSegments(input);
    expect(removed).toBe(1);
    expect(segments.map((s) => s.text)).toEqual(['先放一个小车', '然后放狙击']);
  });

  it('只删连续的重复，不删隔开的相同句子', () => {
    const input = [seg(0, '好的'), seg(10, '中间有别的内容'), seg(20, '好的')];
    const { segments } = cleanAsrSegments(input);
    expect(segments).toHaveLength(3);
  });

  it('全部被过滤时返回空数组', () => {
    const { segments, removed } = cleanAsrSegments([seg(0, '(字幕:测试)'), seg(1, '♪♪♪♪')]);
    expect(segments).toEqual([]);
    expect(removed).toBe(2);
  });
});

describe('比较用归一化', () => {
  it('忽略标点、空白与大小写', () => {
    expect(normalizeForCompare(' Hello，世界！ ')).toBe('hello世界');
    expect(normalizeForCompare('先放一个小车。')).toBe(normalizeForCompare('先放一个小车'));
  });
});
