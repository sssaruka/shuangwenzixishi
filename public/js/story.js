// 剧情拉取：消费应用层 SSE（{t:增量} → {stage:阶段} → {reset:清屏} → {scene:整幕}），失败/超时/敏感 → 兜底幕
import { parseScene, hitsSensitive, FALLBACK_SCENES } from './data.js';

const TIMEOUT_MS = 180_000; // 三段式（导演→作家→编辑，可能返工一次）最多 4 次模型调用

export async function fetchScene(ctx, { onDelta, onStage, onReset } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch('/api/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ctx),
      signal: ctrl.signal,
    });
    if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);

    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let scene = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const frame = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const line = frame.split('\n').find(l => l.startsWith('data: '));
        if (!line) continue;
        const payload = line.slice(6);
        if (payload === '[DONE]') continue;
        try {
          const j = JSON.parse(payload);
          if (j.t && onDelta) onDelta(j.t);
          if (j.stage && onStage) onStage(j.stage);
          if (j.reset) onReset?.();
          if (j.scene) scene = j.scene;
          if (j.error) throw new Error(j.error);
        } catch (e) {
          if (e.message && !e.message.includes('JSON')) throw e; // 业务错误向上抛；JSON 半帧忽略
        }
      }
    }
    clearTimeout(timer);
    if (!scene) throw new Error('NO_SCENE');
    if (hitsSensitive(scene.text)) throw new Error('SENSITIVE');
    return { scene: normalize(scene), fallback: false };
  } catch {
    clearTimeout(timer);
    // 无缝兜底（策划案 §4.3）：按节拍取蒙太奇幕
    const scene = FALLBACK_SCENES[(ctx.beat - 1) % FALLBACK_SCENES.length];
    return { scene, fallback: true };
  }
}

function normalize(scene) {
  scene.title = String(scene.title || '').slice(0, 50);
  scene.options = (scene.options || []).map(o => ({
    label: String(o.label || '继续'),
    cost: { inspiration: Number(o.cost?.inspiration) || 0, crystal: Number(o.cost?.crystal) || 0 },
    attr_delta: o.attr_delta || {},
    success_rate: Math.min(1, Math.max(0.1, Number(o.success_rate) || 0.8)),
  }));
  scene.upvote_arc = String(scene.upvote_arc || '3 → 128');
  scene.kanshan_comment = String(scene.kanshan_comment || '').slice(0, 30);
  return scene;
}
