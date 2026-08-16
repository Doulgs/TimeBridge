import { app, BrowserWindow, ipcMain, Notification, shell } from "electron";
import { configureLifecycle } from "./lifecycle";
import { createMainWindow } from "./window";

const protocol = "timebridge";
const pendingDeepLinks: string[] = [];
let mainWindow: BrowserWindow | null = null;

function isTrustedDeepLink(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === `${protocol}:` &&
      (url.hostname === "oauth" || url.hostname === "auth") &&
      url.pathname === "/callback"
    );
  } catch {
    return false;
  }
}

function dispatchDeepLink(value: string) {
  if (!isTrustedDeepLink(value)) return;

  if (mainWindow?.webContents.isLoading()) {
    pendingDeepLinks.push(value);
    return;
  }

  mainWindow?.webContents.send("desktop:deep-link", value);
}

const singleInstance = app.requestSingleInstanceLock();
if (!singleInstance) {
  app.quit();
} else {
  app.setAsDefaultProtocolClient(protocol);

  app.on("second-instance", (_event, commandLine) => {
    const deepLink = commandLine.find((argument) => argument.startsWith(`${protocol}://`));
    if (deepLink) dispatchDeepLink(deepLink);
    mainWindow?.show();
    mainWindow?.focus();
  });

  app.on("open-url", (event, value) => {
    event.preventDefault();
    dispatchDeepLink(value);
  });

  app.whenReady().then(() => {
    ipcMain.handle("desktop:app-info", () => ({ name: "TimeBridge", version: app.getVersion() }));
    ipcMain.handle("desktop:notify", (_event, payload: { title: string; body: string }) => {
      new Notification({ title: payload.title, body: payload.body }).show();
    });
    ipcMain.handle("desktop:open-external", async (_event, value: string) => {
      const url = new URL(value);
      if (url.protocol !== "https:")
        throw new Error("Somente URLs HTTPS podem ser abertas externamente.");
      await shell.openExternal(url.toString());
    });

    mainWindow = createMainWindow();
    mainWindow.webContents.once("did-finish-load", () => {
      for (const value of pendingDeepLinks.splice(0)) {
        mainWindow?.webContents.send("desktop:deep-link", value);
      }
    });
    configureLifecycle(() => {
      mainWindow = createMainWindow();
      return mainWindow;
    });
  });
}
