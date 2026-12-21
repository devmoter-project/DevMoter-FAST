import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProjectRegistry } from "../server/project-registry.mjs";

async function setup(t, content) {
  const root = await mkdtemp(join(tmpdir(), "devmoter-registry-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, "config");
  const file = join(dir, "projects.json");
  if (content !== undefined) {
    await mkdir(dir);
    await writeFile(file, content);
  }
  let seeds = 0;
  const registry = createProjectRegistry({ file, seed: async () => [{ id: `seed-${++seeds}` }] });
  return { dir, file, registry, seeds: () => seeds };
}

test("the registry is seeded once, also when first read in parallel", async t => {
  const { dir, file, registry, seeds } = await setup(t);
  const lists = await Promise.all(Array.from({ length: 5 }, () => registry.read()));
  for (const list of lists) assert.deepEqual(list, [{ id: "seed-1" }]);
  assert.equal(seeds(), 1);
  assert.equal((await stat(file)).mode & 0o777, 0o600);
  assert.deepEqual(await readdir(dir), ["projects.json"]);
});

for (const [name, content] of [["truncated JSON", '{"projects":[{"id":"a"'], ["an empty file", ""], ["projects of another type", '{"projects":{}}'], ["null", "null"]]) {
  test(`a damaged registry (${name}) is reported and left unchanged`, async t => {
    const { file, registry, seeds } = await setup(t, content);
    await assert.rejects(registry.read(), /damaged/);
    await assert.rejects(registry.update(projects => ({ projects: [...projects, { id: "b" }] })), /damaged/);
    assert.equal(await readFile(file, "utf8"), content);
    assert.equal(seeds(), 0);
  });
}

test("a registry that cannot be read is reported, not replaced", async t => {
  const { file, registry, seeds } = await setup(t);
  await mkdir(file, { recursive: true });
  await assert.rejects(registry.read(), /cannot be read \(EISDIR\)/);
  assert.equal(seeds(), 0);
});

test("parallel updates are all kept, and a failed one does not block the next", async t => {
  const { registry } = await setup(t, '{"projects":[]}');
  const add = id => registry.update(projects => ({ projects: [...projects, { id }], result: id }));
  const results = await Promise.allSettled([
    add("a"), add("b"), registry.update(() => { throw new Error("refused"); }), add("c")
  ]);
  assert.deepEqual(results.map(item => item.value), ["a", "b", undefined, "c"]);
  assert.deepEqual((await registry.read()).map(item => item.id), ["a", "b", "c"]);
});
