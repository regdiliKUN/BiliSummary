/**
 * ASR 结果清洗。
 *
 * Whisper 系模型在长静音、片头片尾和重复 BGM 上有两类典型错误：
 * 1. 固定的「幻觉」句子：请不吝点赞订阅转发打赏、字幕由 XX 提供、(字幕:XXX)；
 * 2. 把同一个短语反复输出很多遍（给了初始提示词或在静音段尤其明显）。
 *
 * 这些内容会原样进入摘要提示词，直接污染模型输出，所以在转写后统一过滤。
 * 过滤规则刻意保守：只处理「整段就是模板句」和「明显是循环」的情况，
 * 正常重复的口播（如口号、歌词）不会被误删。
 */
import type { TranscriptSegment } from '../types.js';

/** 整段内容就是这些模板句时删除（不是包含，而是整段匹配）。 */
const STOCK_PATTERNS: RegExp[] = [
  // B 站/YouTube 搬运视频里最常见的幻觉句
  /^请?不吝?点赞[、,，]?订阅[、,，]?转发[、,，]?打赏支持明镜与点点栏目[。.!！]?$/,
  /^明镜与点点栏目[。.!！]?$/,
  // 字幕来源
  /^字幕(由|制作[:：]?).{0,40}(提供|制作|翻译)[。.!！]?$/,
  /^本字幕由.{0,40}(提供|制作|翻译)[。.!！]?$/,
  /^[（(\[【]?字幕[:：].{0,30}[)）\]】]?$/,
  /^subtitles?\s+by\s+.{0,60}$/i,
  // 纯符号 / 音乐记号
  /^[♪♫\s.。,，!！?？~～-]+$/,
];

/** 去掉标点、空白和大小写差异，用于比较「是不是同一句」。 */
export function normalizeForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\u3000]/g, '')
    .replace(/[.,!?;:'"，。！？；：、…—\-~～()（）\[\]【】]/g, '');
}

/** 是否为固定的幻觉模板句。 */
export function isStockHallucination(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  return STOCK_PATTERNS.some((re) => re.test(t));
}

/**
 * 是否为「同一小段反复重复」的循环输出。
 *
 * 例：`YW-EX-1~YW-EX-1~YW-EX-1~YW-EX-1~`、`哈哈哈哈哈哈哈哈`。
 * 要求整段至少 12 个字符、同一循环节至少出现 4 次，避免误伤正常短句。
 */
export function isRepetitionLoop(text: string): boolean {
  const t = normalizeForCompare(text);
  if (t.length < 12) return false;

  const maxUnit = Math.min(20, Math.floor(t.length / 4));
  for (let len = 1; len <= maxUnit; len++) {
    const unit = t.slice(0, len);
    // 循环节本身不能是同一个字符的重复，否则 "aaaa" 会把 "abababab" 误判
    let i = 0;
    while (i + len <= t.length && t.slice(i, i + len) === unit) i += len;
    const repeats = i / len;
    if (repeats >= 4 && i >= t.length * 0.9) return true;
  }
  return false;
}

/**
 * 清洗转写分段：删除幻觉模板句、连续重复和循环输出。
 *
 * @returns 清洗后的分段与被删除的段数（调用方可用于提示「已过滤 N 段噪声」）
 */
export function cleanAsrSegments(segments: TranscriptSegment[]): {
  segments: TranscriptSegment[];
  removed: number;
} {
  const kept: TranscriptSegment[] = [];
  let previous = '';
  let removed = 0;

  for (const seg of segments) {
    const text = seg.text.trim();
    if (!text) {
      removed++;
      continue;
    }
    if (isStockHallucination(text) || isRepetitionLoop(text)) {
      removed++;
      continue;
    }

    const key = normalizeForCompare(text);
    // 连续两段完全一样：跨窗口重复，保留第一段
    if (key && key === previous) {
      removed++;
      continue;
    }

    kept.push({ ...seg, text });
    previous = key;
  }

  return { segments: kept, removed };
}
