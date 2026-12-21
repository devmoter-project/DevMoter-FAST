import { readFileSync } from "node:fs";

// True when `pid` no longer runs. A killed child stays a zombie (state Z) until
// its parent reaps it; `kill(pid, 0)` still succeeds for a zombie, so zombies
// count as gone. Under a PID 1 that does not reap, this is the only signal left.
export function isProcessGone(pid) {
  try {
    process.kill(pid, 0);
  } catch (error) {
    return error?.code === "ESRCH";
  }
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    const state = stat.slice(stat.lastIndexOf(")") + 2, stat.lastIndexOf(")") + 3);
    return state === "Z" || state === "X";
  } catch {
    return true;
  }
}
