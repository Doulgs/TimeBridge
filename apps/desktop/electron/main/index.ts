import { app, ipcMain, Notification } from "electron";
import { configureLifecycle } from "./lifecycle";
import { createMainWindow } from "./window";

app.whenReady().then(() => {
  ipcMain.handle("desktop:app-info", () => ({ name: "TimeBridge", version: app.getVersion() }));
  ipcMain.handle("desktop:notify", (_event, payload: { title: string; body: string }) => {
    new Notification({ title: payload.title, body: payload.body }).show();
  });

  createMainWindow();
  configureLifecycle(createMainWindow);
});
