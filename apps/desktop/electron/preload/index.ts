import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("desktop", {
  app: {
    getInfo: () => ipcRenderer.invoke("desktop:app-info"),
  },
  notifications: {
    show: (title: string, body: string) => ipcRenderer.invoke("desktop:notify", { title, body }),
  },
  browser: {
    openExternal: (url: string) => ipcRenderer.invoke("desktop:open-external", url),
  },
  auth: {
    onDeepLink: (listener: (url: string) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, url: string) => listener(url);
      ipcRenderer.on("desktop:deep-link", handler);
      return () => ipcRenderer.removeListener("desktop:deep-link", handler);
    },
  },
});
