import { readFile } from "node:fs/promises";
import { createSerialQueue, writeJsonAtomic } from "./json-file.mjs";

/**
 * The list of registered projects. `seed` supplies the first list and runs only
 * when the file does not exist: a file that is damaged or cannot be read is an
 * error, because replacing it would drop every project and the ids that
 * schedules and triggers refer to.
 */
export function createProjectRegistry({ file, seed }) {
  const enqueue = createSerialQueue();

  async function load() {
    let text;
    try {
      text = await readFile(file, "utf8");
    } catch (error) {
      if (error?.code === "ENOENT") return null;
      throw new Error(`The project registry cannot be read (${error?.code || "unknown error"}); it was left unchanged`);
    }
    let projects;
    try {
      projects = JSON.parse(text)?.projects;
    } catch {
      // Reported below.
    }
    if (!Array.isArray(projects)) throw new Error("The project registry is damaged; it was left unchanged. Repair or remove projects.json");
    return projects;
  }

  const save = projects => writeJsonAtomic(file, { version: 1, projects });

  async function loadOrSeed() {
    const existing = await load();
    if (existing) return existing;
    const projects = await seed();
    await save(projects);
    return projects;
  }

  return {
    async read() {
      return (await load()) ?? enqueue(loadOrSeed);
    },
    /**
     * Applies `change` to the current list with no other update in between.
     * It returns `{ projects, result }`; without `projects` nothing is written.
     */
    update(change) {
      return enqueue(async () => {
        const { projects, result } = await change(await loadOrSeed());
        if (projects) await save(projects);
        return result;
      });
    }
  };
}
