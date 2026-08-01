import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../metadata/releases/", import.meta.url));
const output = new URL("../metadata/catalog.json", import.meta.url);

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(target));
    else if (entry.name === "release.json") files.push(target);
  }
  return files;
}

const releases = [];
for (const file of await walk(root)) {
  releases.push(JSON.parse(await fs.readFile(file, "utf8")));
}
releases.sort((a, b) => (a.coordinate + "@" + a.version).localeCompare(b.coordinate + "@" + b.version));

const catalog = {
  schema: "greenways.tap/catalog/v1",
  generated_from: "git",
  releases,
};
await fs.writeFile(output, JSON.stringify(catalog, null, 2) + "\n");
console.log("catalog: " + releases.length + " releases");
