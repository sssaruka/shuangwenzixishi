// 战报分享卡：canvas 生成 1080×1440 PNG（Task 7 素材位：ending-N.jpg 可替换纯色卡底）
export async function makeCard(game, ending) {
  const W = 1080, H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 背景：知乎蓝渐变
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0E5BD8');
  g.addColorStop(1, '#04264F');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';

  ctx.font = 'bold 52px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillText('爽文自习室', W / 2, 130);
  ctx.font = '28px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText('番茄钟 × AI 爽文人生模拟器', W / 2, 180);

  // 刘看山
  try {
    const img = new Image();
    img.src = 'assets/kanshan/kanshan-1.jpg';
    await img.decode();
    const s = 420;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 40;
    ctx.drawImage(img, (W - s) / 2, 260, s, s);
    ctx.restore();
  } catch { /* 图片缺失则跳过 */ }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(ending.emoji + ' ' + ending.name, W / 2, 810);

  ctx.font = '34px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.fillText(`${game.name} 的重生高三`, W / 2, 880);

  ctx.font = 'bold 44px sans-serif';
  ctx.fillStyle = '#FFB800';
  const up = game.upvotes >= 100000 ? '10w+' : game.upvotes;
  ctx.fillText(`本周专注 ${game.pomos} 个番茄 · 累计赞同 ${up}`, W / 2, 990);

  ctx.font = '30px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.fillText('你也来重生一次？', W / 2, 1120);
  ctx.fillText('知乎黑客松 S3 · AI × 陪伴与交互', W / 2, 1360);

  return canvas.toDataURL('image/png');
}

export function downloadCard(dataUrl) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = '爽文自习室-战报.png';
  a.click();
}
