// 合言葉のロック。単語データは暗号化してあり、正しい合言葉から作った鍵でしか開けない。
// 合言葉も、照合用の文字列も、このファイルには書かれていない（tools/lock-data.mjs で暗号化する）。
(function () {
  const BASE = new URL('.', document.currentScript.src).href;
  const STORE = 'eitan_lock';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = { to: a => btoa(String.fromCharCode(...new Uint8Array(a))), from: s => Uint8Array.from(atob(s), c => c.charCodeAt(0)) };
  // 全角・大文字・空白・ハイフンのちがいは気にしない（tools/lock-data.mjs と同じ規則にすること）
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\s\-‐-―ー]+/g, '');
  let info = null, key = null, unlocking = null;

  async function getInfo() {
    if (info) return info;
    const r = await fetch(BASE + 'words/lock.json');
    if (!r.ok) throw new Error('net');
    return info = await r.json();
  }
  const importKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  async function derive(pass, i) {
    const m = await crypto.subtle.importKey('raw', enc.encode(normalize(pass)), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64.from(i.salt), iterations: i.iterations }, m, 256));
  }
  async function open(name, k) {
    const f = info.files[name];
    if (!f) throw new Error('nofile');
    const r = await fetch(BASE + 'words/' + name + '.enc?v=' + f);   // v が変わると新しいデータを取りに行く
    if (!r.ok) throw new Error('net');
    const d = new Uint8Array(await r.arrayBuffer());
    try {
      return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12), additionalData: enc.encode(name) }, k, d.slice(12)));
    } catch (e) { throw new Error('key'); }
  }
  const saved = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch (e) { return null; } };

  function ask(first) {
    return new Promise(done => {
      const box = document.createElement('div');
      box.id = 'eitan-lock';
      box.innerHTML = `<style>
#eitan-lock{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:linear-gradient(160deg,#eef0fa,#f6eef5);font-family:"Hiragino Sans","Noto Sans JP",system-ui,sans-serif;color:#2d3436}
#eitan-lock form{width:100%;max-width:420px;background:#fff;border-radius:24px;padding:28px 24px;text-align:center;box-shadow:0 8px 30px rgba(80,90,160,.18);line-height:1.8}
#eitan-lock .t{font-size:22px;font-weight:700;color:#5a66b8}
#eitan-lock p{margin:8px 0 14px;font-size:14px;color:#636e72}
#eitan-lock input{box-sizing:border-box;width:100%;font-size:18px;padding:14px;border:2px solid #c9cee9;border-radius:14px;text-align:center}
#eitan-lock input:focus{outline:none;border-color:#6470c4}
#eitan-lock label{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;font-size:14px}
#eitan-lock label input{width:20px;height:20px}
#eitan-lock button{width:100%;min-height:52px;border:0;border-radius:50px;background:#6470c4;color:#fff;font-size:17px;font-weight:700;font-family:inherit;cursor:pointer}
#eitan-lock button:disabled{opacity:.6}
#eitan-lock .m{min-height:26px;margin:10px 0 0;color:#c0504d;font-weight:700}
#eitan-lock rt{font-size:.5em}</style>
<form><div class="t">🔒 <ruby>合言葉<rt>あいことば</rt></ruby>を<ruby>入<rt>い</rt></ruby>れてね</div>
<p>おうちの<ruby>人<rt>ひと</rt></ruby>に<ruby>聞<rt>き</rt></ruby>いてね。<ruby>入<rt>い</rt></ruby>れるのは、はじめだけだよ。</p>
<input name="p" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="合言葉">
<label><input type="checkbox" name="s">もじを<ruby>見<rt>み</rt></ruby>せる</label>
<button>ひらく</button><div class="m" role="alert"></div></form>`;
      document.body.appendChild(box);
      const f = box.querySelector('form'), p = f.elements.p, btn = box.querySelector('button'), msg = box.querySelector('.m');
      f.elements.s.onchange = e => { p.type = e.target.checked ? 'text' : 'password'; };
      f.onsubmit = async e => {
        e.preventDefault();
        if (!normalize(p.value)) return;
        btn.disabled = true; msg.textContent = ''; btn.textContent = 'しらべています…';
        try {
          await getInfo();
          const raw = await derive(p.value, info), k = await importKey(raw);
          await open(first(), k);
          try { localStorage.setItem(STORE, JSON.stringify({ salt: info.salt, key: b64.to(raw) })); } catch (e) {}
          box.remove(); done(k);
        } catch (err) {
          msg.textContent = err.message === 'key' ? 'あいことばが ちがうみたい。もう一度 入れてね。' : 'つうしんできません。Wi-Fiを たしかめてね。';
          btn.disabled = false; btn.textContent = 'ひらく'; p.focus();
        }
      };
      p.focus();
    });
  }
  // いちばん小さいファイルが開けるかどうかで、合言葉が正しいかを確かめる
  const first = () => info.check;

  function unlock() {
    return unlocking || (unlocking = (async () => {
      try {
        await getInfo();
        const s = saved();
        if (s && s.salt === info.salt) return key = await importKey(b64.from(s.key));
      } catch (e) { /* 通信できないときも合言葉の画面を出し、そこで再試行できる */ }
      return key = await ask(first);
    })());
  }
  window.EitanLock = {
    unlock,
    text: async name => { await unlock(); return open(name, key); },
    json: async name => JSON.parse(await window.EitanLock.text(name)),
  };
})();
