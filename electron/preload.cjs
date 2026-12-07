const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('host', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: patch => ipcRenderer.invoke('settings:set', patch),
  pickFolder: () => ipcRenderer.invoke('dialog:pickFolder'),
  list: dir => ipcRenderer.invoke('fs:list', dir),
  walk: root => ipcRenderer.invoke('fs:walk', root),
  exists: p => ipcRenderer.invoke('fs:exists', p),
  reveal: p => ipcRenderer.invoke('shell:reveal', p),
  openExternal: url => ipcRenderer.invoke('shell:openExternal', url),
  readDoc: p => ipcRenderer.invoke('fs:readDoc', p),
  getThumb: p => ipcRenderer.invoke('thumb:get', p),
  putThumb: (p, dataUrl) => ipcRenderer.invoke('thumb:put', p, dataUrl),
  copy: text => ipcRenderer.invoke('clipboard:write', text),
  startDrag: p => ipcRenderer.send('drag:start', p),
  setMode: mode => ipcRenderer.invoke('theme:set', mode),
  version: () => ipcRenderer.invoke('app:version'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateReady: cb => {
    const listener = (_e, version) => cb(version);
    ipcRenderer.on('update:ready', listener);
    return () => ipcRenderer.removeListener('update:ready', listener);
  },
});
