const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, Menu, Tray, clipboard, desktopCapturer, globalShortcut, ipcMain, nativeImage, net, screen, shell } = require('electron');
const { parseItem, possibleMods, readReveal } = require('./mods');
const { Trade, Cancelled } = require('./trade');
const ocr = require('./ocr');

const ROOT = path.join(__dirname, '..');
const DIR = app.isPackaged ? app.getPath('userData') : ROOT; // instalado, uma atualização apagaria o que ficasse na pasta do programa
const CONFIG = path.join(DIR, 'config.json');
const CACHE = path.join(DIR, 'cache', 'precos.json');
const WIDTH = 440; const HEIGHT = 680;
if (!fs.existsSync(CONFIG)) { fs.mkdirSync(DIR, { recursive: true }); fs.copyFileSync(path.join(ROOT, 'config.json'), CONFIG); }
const config = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));

let win; let tray; let trade; let lastItem = null;
let job = 0; // cada tecla cancela a consulta anterior

const readCache = () => { try { return JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch { return {}; } };
const saveCache = (c) => { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify(c)); };
const send = (type, data) => win.webContents.send('estado', { type, ...data });
const describe = (e) => ({ id: e.id, side: e.type, god: e.god, use: e.use, text: e.parts.map((p) => p.src) });
const itemView = (i) => ({ name: i.name, base: i.base, ilvl: i.ilvl });

function show(side) {
  const { workArea: a } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const cursor = screen.getCursorScreenPoint();
  // Na revelação o painel fica à direita da janela do Well; no item, do lado oposto ao mouse.
  const right = side === 'right' || cursor.x < a.x + a.width / 2;
  win.setBounds({ x: right ? a.x + a.width - WIDTH - 24 : a.x + 24, y: a.y + Math.round((a.height - HEIGHT) / 2), width: WIDTH, height: HEIGHT });
  win.showInactive(); // não tira o foco do jogo
  win.setAlwaysOnTop(true, 'screen-saver');
  if (!globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', hide);
}

function hide() { job += 1; win.hide(); globalShortcut.unregister('Escape'); }

async function run(side, work) {
  const id = ++job;
  const cancelled = () => id !== job;
  try { await work(cancelled); } catch (e) {
    if (e instanceof Cancelled || cancelled()) return;
    show(side);
    send('erro', { message: e.message });
  }
}

const showMods = () => run('auto', async (cancelled) => {
  const item = parseItem(clipboard.readText());
  const mods = possibleMods(item);
  lastItem = item;
  if (!mods.length) throw new Error(item.unique ? 'Esta joia já está com todos os mods revelados.' : 'Nenhum mod exclusivo de Desecrated cabe neste item. Eles pedem item level 65.');
  show('auto');
  if (item.unique) return send('uso', { item: itemView(item), mods: mods.map(describe) }); // 68 mods: buscar preço de todos levaria meia hora
  const { divine } = await trade.rates();
  send('mods', { item: itemView(item), divine, mods: mods.map(describe) });
  for (const entry of mods) {
    const price = await trade.modPrice(item, entry, cancelled);
    if (cancelled()) return;
    send('preco', { id: entry.id, price });
  }
  send('fim', {});
});

const showReveal = () => run('right', async (cancelled) => {
  try { lastItem = parseItem(clipboard.readText()); } catch { /* fica valendo o último item lido */ }
  if (!lastItem) throw new Error('Copie o item com Ctrl+C antes de abrir a revelação, para eu saber com o que comparar.');
  const item = lastItem;
  if (win.isVisible()) { win.hide(); await new Promise((r) => setTimeout(r, 100)); } // o painel não pode sair no print
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const size = { width: Math.round(display.size.width * display.scaleFactor), height: Math.round(display.size.height * display.scaleFactor) };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
  const shot = sources.find((s) => s.display_id === String(display.id)) || sources[0];
  const options = readReveal(await ocr.readLines(shot.thumbnail.toPNG()), item.profile);
  if (cancelled()) return;
  show('right');
  const { divine } = await trade.rates();
  send('revelacao', { item: itemView(item), divine, options: options.map((o) => ({ ...describe(o.match.entry), text: o.match.label, exclusive: o.match.entry.ex })) });
  await trade.compare(item, options, (index, price) => { if (!cancelled()) send('comparacao', { index, price }); }, cancelled);
  if (!cancelled()) send('fim', {});
});

function trayIcon() {
  const n = 16; const px = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.abs(x - 7.5) + Math.abs(y - 7.5) < 7.5) px.set([0xc8, 0xe0, 0xea, 0xff], (y * n + x) * 4);
  return nativeImage.createFromBitmap(px, { width: n, height: n });
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  trade = new Trade({ fetch: (u, o) => net.fetch(u, o), league: config.liga, cache: readCache(), save: saveCache, onWait: (seconds) => send('espera', { seconds }) });
  win = new BrowserWindow({
    width: WIDTH, height: HEIGHT, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  await win.loadFile(path.join(ROOT, 'ui', 'index.html'));
  ipcMain.on('fechar', hide);
  const failed = [[config.teclaMods, showMods], [config.teclaRevelacao, showReveal]].filter(([key, action]) => !globalShortcut.register(key, action)).map(([key]) => key);
  tray = new Tray(trayIcon());
  tray.setToolTip('Overlay de Desecrated');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `Mods do item copiado: ${config.teclaMods}`, enabled: false },
    { label: `Comparar as três opções: ${config.teclaRevelacao}`, enabled: false },
    { type: 'separator' },
    { label: 'Trocar teclas ou liga', click: () => shell.openPath(CONFIG) },
    { label: 'Sair', click: () => app.quit() },
  ]));
  ocr.warmUp().catch(() => {}); // se falhar aqui, tenta de novo na revelação
  show('auto');
  if (failed.length) send('erro', { message: `Outro programa já usa ${failed.join(' e ')}. Clique com o botão direito no losango ao lado do relógio, escolha "Trocar teclas ou liga" e abra o overlay de novo.` });
  else send('inicio', { keys: [config.teclaMods, config.teclaRevelacao] });
});

app.on('window-all-closed', () => {});
app.on('will-quit', () => { globalShortcut.unregisterAll(); ocr.stop(); });
