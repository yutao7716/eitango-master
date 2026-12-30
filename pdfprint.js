// iPad/iPhone の「ホーム画面に追加」したアプリでは window.print() が動かないので、
// プリントを PDF にして共有の画面を開き、そこから「プリント」をえらんでもらう。
// それ以外（Safari・パソコン）は何もしないで、もとの印刷ボタンのまま使う。
(function () {
  const BASE = document.currentScript.src.replace(/[^/]*$/, '');
  const loading = {};
  function load(path) {
    return loading[path] || (loading[path] = new Promise((ok, ng) => {
      const s = document.createElement('script');
      s.src = BASE + path; s.onload = ok;
      s.onerror = () => { delete loading[path]; s.remove(); ng(new Error(path)); };
      document.head.appendChild(s);
    }));
  }
  async function makePdf(sheet) {
    await Promise.all([load('vendor/html2canvas.min.js'), load('vendor/jspdf.umd.min.js')]);
    await document.fonts?.ready;
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const pages = sheet.querySelectorAll('.pg');
    for (let i = 0; i < pages.length; i++) {
      const canvas = await window.html2canvas(pages[i], {
        scale: 2.5, backgroundColor: '#ffffff', logging: false,
        // アプリ本体の画面は写さない（速くするため）
        ignoreElements: el => el.parentElement === document.body && el !== sheet,
        onclone: doc => doc.querySelectorAll('#printSheet .pg').forEach(p => { p.style.boxShadow = 'none'; p.style.margin = '0'; }),
      });
      if (i) pdf.addPage();
      // 画面の用紙(190×232mm)を、A4 のまん中に置く
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 10, 10, 190, 190 * canvas.height / canvas.width);
    }
    return pdf.output('blob');
  }
  // 共有の画面はタップの直後でないと開けないので、PDF は先に作っておく
  async function prepare(sheet, button, filename, onPrint) {
    if (window.navigator.standalone !== true || !window.navigator.share) return;
    const job = sheet.pdfJob = (sheet.pdfJob || 0) + 1;
    const hint = sheet.querySelector('.bar span');
    button.removeAttribute('onclick'); button.onclick = null;
    button.disabled = true; button.textContent = 'じゅんび中…';
    try {
      const blob = await makePdf(sheet);
      if (job !== sheet.pdfJob || !sheet.isConnected) return;   // 作りなおし中・とじた
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (hint) hint.textContent = '「印刷する」→ 出てきた画面で「プリント」をえらんでね';
      button.disabled = false; button.textContent = '印刷する';
      button.onclick = () => {
        onPrint?.();
        window.navigator.share({ files: [file] }).catch(e => {
          if (e.name !== 'AbortError' && hint) hint.textContent = '共有の画面を開けませんでした。Safari でアプリを開いて印刷してください。';
        });
      };
    } catch (e) {
      console.error(e);
      if (job !== sheet.pdfJob) return;
      button.textContent = '印刷できません';
      if (hint) hint.textContent = 'PDF を作れませんでした。Wi-Fi を確かめて、とじてからもう一度ためしてね。';
    }
  }
  window.SheetPDF = { prepare };
})();
