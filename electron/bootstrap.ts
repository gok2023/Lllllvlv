import { app } from "electron";
import { join } from "node:path";

// Keep the loader and its dependencies inside the installed ASAR.
const { instance, hotfix } = require(join(__dirname, "runtime.cjs")) as typeof import("./runtime");
if (instance.primary) {
  const root = hotfix?.boot(app.getAppPath()) ?? app.getAppPath();
  require(join(root, "dist-electron", "application.cjs"));
} else {
  app.quit();
}
