const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vbhc', {
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  notify: (title, body) => ipcRenderer.invoke('app:notify', title, body),
  chonModel: () => ipcRenderer.invoke('model:chon'),
  trangThaiModel: () => ipcRenderer.invoke('model:trang_thai'),

  // Xuất bản nháp ra tệp Word (.docx) thật, có hộp thoại Lưu dưới dạng
  xuatWord: (payload) => ipcRenderer.invoke('file:xuatWord', payload),

  // Tự tải mô hình (xem electron/tai_mo_hinh.mjs)
  nguonModel: () => ipcRenderer.invoke('model:nguon'),
  taiModel: (nguon) => ipcRenderer.invoke('model:tai', nguon),
  huyTaiModel: () => ipcRenderer.invoke('model:huy_tai'),
  onTienDoTaiModel: (fn) => { ipcRenderer.on('model:tien_do', (_ev, tt) => fn(tt)); },
  onDangKiemModel: (fn) => { ipcRenderer.on('model:dang_kiem', () => fn()); },

  // Tự cập nhật ứng dụng
  onCapNhatSanSang: (fn) => { ipcRenderer.on('app:cap_nhat_san_sang', (_ev, tt) => fn(tt)); },
  capNhatNgay: () => ipcRenderer.invoke('app:cap_nhat_ngay'),
});
