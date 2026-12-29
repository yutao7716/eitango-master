// かんたん訳 ON: ひらがなのまま / OFF: 漢字（ふりがなは ruby-dict.js で付く）
// 画面の案内文だけが対象。単語の意味・例文・問題文は変えない。
(function(){
  // 文の一部を置きかえる
  var PART = [
    ['べんきょうする','勉強する'],['をえらんでね','を選んでね'],['キャラクターをえらんでね','キャラクターを選んでね'],['いっしょに','一緒に'],
    ['よみこみちゅう','読み込み中'],['よみこみ中','読み込み中'],['がんばりやさん','頑張り屋さん'],['がんばりや','頑張り屋'],['すごいひと','すごい人'],
    ['タップしてとじる','タップして閉じる'],['をかえる','を変える'],['きょう','今日'],['４つからこたえをえらぼう','４つから答えを選ぼう'],
    ['をうちこんでみよう','を打ち込んでみよう'],['まちがえた','間違えた'],['まちがえる','間違える'],['まちがえず','間違えず'],['まちがえ','間違え'],['まちがっている','間違っている'],
    ['もんだいドリル','問題ドリル'],['あなうめ','穴うめ'],['をみる','を見る'],['よむ','読む'],['わかった','分かった'],['カードおわり','カード終わり'],['つぎ','次'],
    ['もんチャレンジ','問チャレンジ'],['はじめて覚えた','初めて覚えた'],['はじめだけ','初めだけ'],['へっていくよ','減っていくよ'],['60びょうで','60秒で'],['こたえられる','答えられる'],['ことば','言葉'],
    ['４つからえらぼう','４つから選ぼう'],['をえらぶ','を選ぶ'],['をえらぶと','を選ぶと'],['おぼえたい','覚えたい'],['おぼえよう','覚えよう'],['おぼえています','覚えています'],['おぼえた','覚えた'],
    ['をえらんで','を選んで'],['えらんでください','選んでください'],['ガチャけん','ガチャ券'],['まいもらえる','枚もらえる'],['ガチャをひく','ガチャを引く'],
    ['せいちょう','成長'],['たっせい','達成'],['のこり','残り'],['せいかい','正解'],['ざんねん','残念'],['こたえ:','答え:'],
    ['きろくをぜんぶ','記録を全部'],['とってもじょうず','とっても上手'],['さいこう','最高'],['もうすこし','もう少し'],['がんばれ','頑張れ'],['くりかえして','繰り返して'],
    ['キャラクターだけかわる','キャラクターだけ変わる'],['ひらいてね','開いてね'],['けっかを見る','結果を見る'],['けっか','結果'],['じゅくごのもんだい','熟語の問題'],['たんごのもんだい','単語の問題'],
    ['えいごタイピング','英語タイピング'],['メニューにもどる','メニューに戻る'],['もう一度きく','もう一度聞く'],['ぜんぶ','全部'],['いまの','今の'],['いまより','今より'],
    // 合言葉の画面
    ['あいことば','合言葉'],['おうちのひと','家の人'],['おうちの','家の'],['もじを','文字を'],['しらべています','調べています'],['ちがうみたい','違うみたい'],['つうしんできません','通信できません'],['たしかめてね','確かめてね']
  ];
  // その文字だけのときに置きかえる
  var ALL = {
    'もどる':'戻る','ひらく':'開く','← もどる':'← 戻る','もん':'問','はじめて':'初めて','すべて':'全て','きく':'聞く','🔊 きく':'🔊 聞く','ひと':'人',
    '★☆☆ ふつう':'★☆☆ 普通','ぼうし':'帽子','おはな':'お花','おんぷ':'音符','にじ':'虹','おうかん':'王冠','ふうせん':'風船','おひさま':'お日様','つき':'月',
    'すいせい':'彗星','うちゅうじん':'宇宙人','まほうのつえ':'魔法の杖','たて':'盾','ゆきのけっしょう':'雪の結晶','いなずま':'稲妻','まほうのたま':'魔法の玉'
  };
  var SKIP = '.kn,ruby,script,style,textarea,input,option,title,[data-noruby],#printSheet,#fc-word,#fc-meaning,#fc-en-ex,#fc-ex,.fc-kana,#q-question,#q-choices,#ta-question,#ta-choices,#dr-q,#dr-choices,#dr-ja,#dr-why,#dr-word,.wl-mean,.ww-mean,#t-meaning,#q-fb-detail,#ja,#en';
  var map = {}; PART.forEach(function(p){ map[p[0]] = p[1]; });
  var re = new RegExp(Object.keys(map).sort(function(a,b){return b.length-a.length;}).join('|'), 'g');
  function toKanji(t){
    var k = t.trim();
    if (Object.prototype.hasOwnProperty.call(ALL,k)) return t.replace(k, ALL[k]);
    return t.replace(re, function(m){ return map[m]; }).replace(/([0-9])もん(?!だい)/g, '$1問');
  }
  function isEasy(){ try { return localStorage.getItem('easyMode') === '1'; } catch(e){ return false; } }
  function span(cls, text){ var s=document.createElement('span'); s.className=cls; s.textContent=text; return s; }
  function swap(node){
    var el = node.parentElement, t = node.nodeValue;
    if (!el || el.closest(SKIP) || !/[ぁ-ん]/.test(t)) return;
    var k = toKanji(t); if (k === t) return;
    var w = span('kn',''); w.appendChild(span('kn-h', t)); w.appendChild(span('kn-k', k));
    node.parentNode.replaceChild(w, node);
  }
  function walk(root){
    if (root.nodeType === 3) { swap(root); return; }
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(swap);
  }
  function sync(){ document.documentElement.classList.toggle('easy', isEasy()); }
  var st = document.createElement('style');
  st.textContent = '.kn-h{display:none}html.easy .kn-h{display:inline}html.easy .kn-k{display:none}';
  document.head.appendChild(st);
  sync();
  window.addEventListener('storage', sync); // タイピング画面（iframe）にも切りかえを伝える
  window.kanaSync = sync;
  // 確認ダイアログの文
  ['alert','confirm'].forEach(function(f){ var o = window[f].bind(window); window[f] = function(m){ return o(isEasy() ? m : toKanji(String(m))); }; });
  new MutationObserver(function(ms){
    ms.forEach(function(m){
      if (m.type === 'characterData') swap(m.target);
      else m.addedNodes.forEach(function(x){ if (x.parentNode) walk(x); });
    });
  }).observe(document.documentElement, {childList:true, subtree:true, characterData:true});
  walk(document.body || document.documentElement);
})();
