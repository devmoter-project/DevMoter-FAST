import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

// The remote browser moved to DevMoter-Browser. Its routes answer 410, so nothing may still offer it.
test("neither the UI nor the CLI calls the removed browser routes", async () => {
  for (const file of ["src/app-shell.ts", "src/unified-workspace-nav.ts", "cli/devmoter.mjs"]) {
    assert.doesNotMatch(await read(file), /remote-browser|browser-mcp|openBrowser|\/api\/browser/, file);
  }
});

test("the documents do not present the remote browser as available", async () => {
  for (const file of ["README.md", "README.ja.md", "README.zh-CN.md", "THREAT_MODEL.md"]) {
    assert.doesNotMatch(await read(file), /browser-mcp|DEVMOTER_BROWSER_AUTOMATION/, file);
  }
});

test("links to this repository name its current owner", async () => {
  for (const file of ["README.md", "README.ja.md", "README.zh-CN.md", "scripts/install.sh", "scripts/android-signing-key.sh", "src/settings.ts"]) {
    assert.doesNotMatch(await read(file), /syr4wpywkk-collab\/DevMoter-FAST/i, file);
  }
});

test("surface router keeps a ?workspaceTab= deep link while filling in the initial surface", async () => {
  const dom = new JSDOM("<!doctype html>", { url: "https://devmoter.test/?unifiedUI=1&workspaceTab=review" });
  const { createSurfaceNavigation } = await import("../src/surface-navigation.mjs");
  createSurfaceNavigation({ window: dom.window });
  const params = new URL(dom.window.location.href).searchParams;
  assert.equal(params.get("workspaceTab"), "review");
  assert.ok(params.get("surface"));
  dom.window.close();
});
