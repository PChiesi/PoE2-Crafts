// Leitura de texto em imagem com Tesseract, tudo local.
const path = require('path');
const { createWorker } = require('tesseract.js');

let ready;
const worker = () => (ready ??= createWorker('eng', 1, {
  langPath: path.join(path.dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int'),
  cacheMethod: 'none',
}).then(async (w) => { await w.setParameters({ tessedit_pageseg_mode: '11' }); return w; })
  .catch((e) => { ready = null; throw e; }));

async function readLines(png) {
  const { data } = await (await worker()).recognize(png, {}, { blocks: true });
  return (data.blocks || []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines)
    .map(({ text, bbox }) => ({ text: text.trim(), x: bbox.x0, y: bbox.y0, w: bbox.x1 - bbox.x0, h: bbox.y1 - bbox.y0 }));
}

module.exports = { warmUp: worker, readLines, stop: async () => ready && (await ready).terminate() };
