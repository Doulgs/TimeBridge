import { app, BrowserWindow } from "electron";
import path from "node:path";

export function createMainWindow() {
  const window = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    resizable: true,
    movable: true,
    minimizable: true,
    maximizable: true,
    fullscreenable: true,
    backgroundColor: "#0A0810",
    titleBarStyle: "hiddenInset",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const rendererUrl = process.env.RENDERER_URL;
  if (rendererUrl) {
    void window.loadURL(rendererUrl);
  } else {
    const rendererPath = app.isPackaged
      ? path.join(process.resourcesPath, "frontend", "index.html")
      : path.join(__dirname, "../../../../frontend/out/index.html");
    void window.loadFile(rendererPath);
  }

  return window;
}
