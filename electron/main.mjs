// electron/main.mjs — VBHC VI Studio Desktop Shell
// Kiến trúc giống congvan-vi-studio / medslide-vi-studio: main process spawn 1 server Node
// local (ELECTRON_RUN_AS_NODE=1), rồi load UI qua http://127.0.0.1:PORT. Server tự chọn
// chế độ "thử" (không mô hình) hay "thật" (node-llama-cpp + tệp .gguf người dùng cung cấp)
// tuỳ theo đường dẫn mô hình đã lưu trong userData/config.json.
import { app, BrowserWindow, shell, dialog, Menu, ipcMain, Notification } from 'electron';
import electronUpdaterPkg from 'electron-updater';
const { autoUpdater } = electronUpdaterPkg;
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { docNguonMoHinh, taiVe, sha256CuaTep } from './tai_mo_hinh.mjs';
import { taoDocxBuffer, tenTepGoiY } from './xuat_word.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow = null;
let serverProc = null;
let huyTaiHienTai = null;

function resolvePaths() {
  if (app.isPackaged) {
    return {
      serverEntry: path.join(process.resourcesPath, 'app', 'server', 'index.mjs'),
      uiDir: path.join(process.resourcesPath, 'ui'),
      dataDir: path.join(process.resourcesPath, 'data'),
      iconPath: path.join(process.resourcesPath, 'ui', 'icon.png'),
      userDataDir: path.join(app.getPath('userData'), 'data'),
      nguonMoHinhDuPhong: path.join(process.resourcesPath, 'model-source.json'),
      modelsDir: path.join(app.getPath('userData'), 'models'),
    };
  }
  const root = path.resolve(__dirname, '..');
  return {
    serverEntry: path.join(root, 'server', 'index.mjs'),
    uiDir: path.join(root, 'app'),
    dataDir: path.join(root, 'data'),
    iconPath: path.join(root, 'build', 'icon.png'),
    userDataDir: path.join(root, '.local-data'),
    nguonMoHinhDuPhong: path.join(root, 'model-source.json'),
    modelsDir: path.join(root, '.local-data', 'models'),
  };
}

function configPath() {
  return path.join(app.getPath('userData'), 'config.json');
}
function docConfig() {
  try { return JSON.parse(fs.readFileSync(configPath(), 'utf8')); } catch { return {}; }
}
function ghiConfig(c) {
  fs.mkdirSync(path.dirname(configPath()), { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify(c, null, 1));
}

function startEmbeddedServer() {
  return new Promise((resolve, reject) => {
    const { serverEntry, uiDir, dataDir, userDataDir } = resolvePaths();
    const cfg = docConfig();
    const env = {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      PORT: process.env.PORT || '47521',
      HOST: '127.0.0.1',
      VBHC_UI_DIR: uiDir,
      VBHC_DATA_DIR: dataDir,
      VBHC_USER_DATA_DIR: userDataDir,
      VBHC_MODEL_PATH: cfg.modelPath || '',
    };

    const child = spawn(process.execPath, [serverEntry], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    serverProc = child;

    let buf = '';
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error('Máy chủ trong máy không khởi động kịp.')); }
    }, 20000);

    child.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const m = /VBHC_VI_LISTENING=(http:\/\/[^\s]+)/.exec(buf);
      if (m && !settled) { settled = true; clearTimeout(timeout); resolve(m[1]); }
    });
    child.stderr.on('data', (chunk) => {
      const msg = chunk.toString('utf8');
      process.stderr.write(msg);
      if (/EADDRINUSE/i.test(msg) && !settled) {
        settled = true; clearTimeout(timeout);
        const fallback = spawn(process.execPath, [serverEntry], { env: { ...env, PORT: '0' }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        serverProc = fallback;
        let fbuf = '';
        fallback.stdout.on('data', (c) => {
          fbuf += c.toString('utf8');
          const fm = /VBHC_VI_LISTENING=(http:\/\/[^\s]+)/.exec(fbuf);
          if (fm) resolve(fm[1]);
        });
        fallback.on('error', reject);
      }
    });
    child.on('error', (err) => { if (!settled) { settled = true; clearTimeout(timeout); reject(err); } });
  });
}

function registerIpc() {
  ipcMain.handle('shell:openExternal', async (_ev, url) => {
    if (url && /^https?:\/\//i.test(String(url))) await shell.openExternal(String(url));
    return true;
  });
  ipcMain.handle('app:notify', (_ev, title, body) => {
    try {
      if (Notification && Notification.isSupported()) {
        new Notification({ title: String(title || 'VBHC VI Studio'), body: String(body || ''), silent: false }).show();
        return true;
      }
    } catch { /* bỏ qua */ }
    return false;
  });
  ipcMain.handle('model:trang_thai', () => {
    const cfg = docConfig();
    return { modelPath: cfg.modelPath || '', ton_tai: cfg.modelPath ? fs.existsSync(cfg.modelPath) : false };
  });
  ipcMain.handle('model:chon', async () => {
    const r = await dialog.showOpenDialog(mainWindow, {
      title: 'Chọn tệp mô hình VBHC v1 8B (.gguf)',
      filters: [{ name: 'Mô hình GGUF', extensions: ['gguf'] }],
      properties: ['openFile'],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const p = r.filePaths[0];
    ghiConfig({ ...docConfig(), modelPath: p });
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Đã lưu đường dẫn mô hình',
      message: 'Khởi động lại VBHC VI Studio để dùng mô hình thật.',
    });
    return p;
  });

  // Tự tải mô hình: để dân văn phòng không phải tự đi tìm/tự chuyển đổi tệp .gguf.
  // Nguồn (URL, sha256, phiên bản) đọc từ model-source.json — ưu tiên bản mới nhất trên
  // mạng, không thì dùng bản đóng gói sẵn trong bộ cài. Khi url rỗng (model chưa sẵn sàng),
  // renderer tự biết để chỉ hiện chế độ thử, không hiện nút tải.
  ipcMain.handle('model:nguon', async () => {
    const { nguonMoHinhDuPhong } = resolvePaths();
    return docNguonMoHinh(nguonMoHinhDuPhong);
  });

  ipcMain.handle('model:tai', async (_ev, nguon) => {
    const { modelsDir } = resolvePaths();
    if (!nguon || !nguon.url) throw new Error('Chưa có nguồn mô hình để tải.');
    const tepDich = path.join(modelsDir, nguon.ten_tep || 'vbhc-mo-hinh.gguf');
    const tinHieuHuy = {};
    huyTaiHienTai = tinHieuHuy;
    try {
      const { tepTam } = await taiVe(nguon.url, tepDich, (tt) => {
        if (mainWindow) mainWindow.webContents.send('model:tien_do', tt);
      }, tinHieuHuy);
      if (nguon.sha256) {
        if (mainWindow) mainWindow.webContents.send('model:dang_kiem');
        const bam = await sha256CuaTep(tepTam);
        if (bam.toLowerCase() !== String(nguon.sha256).toLowerCase()) {
          fs.rmSync(tepTam, { force: true });
          throw new Error('Tệp tải về không khớp mã kiểm (sha256) — có thể mạng lỗi giữa chừng. Hãy thử tải lại.');
        }
      }
      fs.renameSync(tepTam, tepDich);
      ghiConfig({ ...docConfig(), modelPath: tepDich, modelPhienBan: nguon.phien_ban || '' });
      return { modelPath: tepDich };
    } finally {
      huyTaiHienTai = null;
    }
  });

  ipcMain.handle('model:huy_tai', () => {
    if (huyTaiHienTai && huyTaiHienTai.onHuy) { huyTaiHienTai.onHuy(); return true; }
    return false;
  });

  ipcMain.handle('app:cap_nhat_ngay', () => { autoUpdater.quitAndInstall(); });

  // Xuất bản nháp ra tệp Word (.docx) thật: hỏi nơi lưu rồi ghi tệp, thay vì chỉ sao
  // chép HTML và trông chờ Word tự diễn giải đúng khi dán.
  ipcMain.handle('file:xuatWord', async (_ev, { dau, than } = {}) => {
    const goiY = tenTepGoiY(dau);
    const r = await dialog.showSaveDialog(mainWindow, {
      title: 'Xuất file Word',
      defaultPath: goiY,
      filters: [{ name: 'Tài liệu Word', extensions: ['docx'] }],
    });
    if (r.canceled || !r.filePath) return { huy: true };
    try {
      const bo = await taoDocxBuffer({ dau, than });
      fs.writeFileSync(r.filePath, bo);
      return { ok: true, duong_dan: r.filePath };
    } catch (err) {
      return { loi: err?.message || String(err) };
    }
  });
}

// Tự kiểm bản mới: giống Chrome/Zalo — mở app thấy bản mới thì tự tải nền, báo khi tải
// xong để người dùng bấm khởi động lại. Không làm gì nếu chưa đóng gói (môi trường dev)
// hoặc không có mạng — autoUpdater tự bỏ qua lỗi mạng, chỉ log, không làm phiền người dùng.
function thietLapTuCapNhat() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    if (mainWindow) mainWindow.webContents.send('app:cap_nhat_san_sang', { phien_ban: info?.version || '' });
  });
  autoUpdater.on('error', () => { /* im lặng: không có mạng hoặc chưa publish release nào, không phải lỗi người dùng cần biết */ });
  autoUpdater.checkForUpdates().catch(() => {});
}

function createWindow(baseUrl) {
  const { iconPath } = resolvePaths();
  const isWin = process.platform === 'win32';
  const winOpts = {
    width: 1320, height: 860, minWidth: 1020, minHeight: 680,
    title: 'VBHC VI Studio', autoHideMenuBar: true, backgroundColor: '#fafafa',
    ...(isWin ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#111111', symbolColor: '#ffffff', height: 40 } } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: false },
  };
  if (fs.existsSync(iconPath)) winOpts.icon = iconPath;

  mainWindow = new BrowserWindow(winOpts);
  Menu.setApplicationMenu(null);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(baseUrl)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  mainWindow.loadURL(`${baseUrl}/`);
  mainWindow.on('closed', () => { mainWindow = null; });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });
  app.whenReady().then(async () => {
    try {
      registerIpc();
      const url = await startEmbeddedServer();
      createWindow(url);
      thietLapTuCapNhat();
    } catch (err) {
      dialog.showErrorBox('VBHC VI Studio — Lỗi', err?.message || String(err));
      app.quit();
    }
  });
  app.on('before-quit', () => {
    if (serverProc && !serverProc.killed) { try { serverProc.kill(); } catch { /* bỏ qua */ } }
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0 && mainWindow === null) app.whenReady(); });
}
