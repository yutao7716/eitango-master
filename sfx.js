// 正解の効果音（ピンポン）。音声ファイルを使わず Web Audio で鳴らすのでオフラインでも使える
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  function ready() {
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }
  // iPad は画面にさわった時にしか音を使い始められないので、先に準備しておく
  ['pointerdown', 'touchend', 'keydown'].forEach(t => document.addEventListener(t, ready, true));
  window.playCorrect = function () {
    try {
      const c = ready();
      if (!c) return;
      [[1318.5, 0, 0.18], [1046.5, 0.13, 0.35]].forEach(([freq, at, len]) => {
        const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(c.destination);
        o.start(t);
        o.stop(t + len + 0.02);
      });
    } catch (e) {}   // 音が出せなくても学習は止めない
  };
})();
