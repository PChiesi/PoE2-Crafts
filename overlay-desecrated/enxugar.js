// Tira do pacote o compilador de shaders do WebGPU, que o overlay não usa.
// Em "files", no package.json, ficam os núcleos completos do Tesseract: no Node, o tesseract.js nunca carrega os "-lstm".
const fs = require('fs');
const path = require('path');

module.exports = async ({ appOutDir }) => { for (const f of ['dxcompiler.dll', 'dxil.dll']) fs.rmSync(path.join(appOutDir, f)); };
