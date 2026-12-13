import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import inspection from "../../scripts/windows-install.ps1";

export async function upgradeIssue(directory: string, target: string) {
  const powershell = join(
    process.env.SystemRoot ?? "C:\\Windows",
    "System32/WindowsPowerShell/v1.0/powershell.exe",
  );
  const { stdout } = await promisify(execFile)(
    powershell,
    ["-NoProfile", "-NonInteractive", "-Command", inspection],
    {
      windowsHide: true,
      env: { ...process.env, LLLLVLV_INSTALL_DIR: directory, LLLLVLV_TARGET_VERSION: target },
    },
  );
  const result = stdout.trim();
  if (/^\d+\.\d+\.\d+$/.test(result)) return;
  if (result === "profile") return "upgradeProfile";
  if (result === "occupied") return "upgradeOccupied";
  return "upgradeRegistration";
}
