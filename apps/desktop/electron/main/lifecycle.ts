import { app, BrowserWindow } from "electron";

export function configureLifecycle(createWindow: () => BrowserWindow) {
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}
