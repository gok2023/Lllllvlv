import { app, dialog } from "electron";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { SingleInstance } from "./core/single-instance";
import { UserDataLocation } from "./core/user-data-location";
import { Hotfix } from "./core/hotfix";
export { autoUpdater } from "electron-updater";

app.setName("Lllllvlv");
export const isolatedUserData = !app.isPackaged && !!process.env.FREEBO_USER_DATA_DIR;
export const userDataLocation = new UserDataLocation(
  app.getPath("appData"),
  join(app.getPath("appData"), "Freebo"),
);
export let userDataPath: string;
try {
  userDataPath = isolatedUserData
    ? process.env.FREEBO_USER_DATA_DIR!
    : process.platform === "win32"
      ? userDataLocation.resolve()
      : join(app.getPath("appData"), "Freebo");
} catch (error) {
  dialog.showErrorBox("Lllllvlv 数据目录不可访问", String(error));
  process.exit(1);
}
mkdirSync(userDataPath, { recursive: true });
app.setPath("userData", userDataPath);
let restoreWindow: () => void;
export const instance = new SingleInstance(app, () => restoreWindow());
export const hotfix =
  app.isPackaged && process.platform === "win32" && !process.env.PORTABLE_EXECUTABLE_FILE
    ? new Hotfix(userDataPath, app.getVersion())
    : undefined;

export function windowReady(restore: () => void) {
  restoreWindow = restore;
  instance.windowReady();
}
