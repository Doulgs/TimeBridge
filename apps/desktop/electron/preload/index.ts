import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("desktop", {
  app: {
    getInfo: () => ipcRenderer.invoke("desktop:app-info"),
  },
  notifications: {
    show: (title: string, body: string) => ipcRenderer.invoke("desktop:notify", { title, body }),
  },
});
