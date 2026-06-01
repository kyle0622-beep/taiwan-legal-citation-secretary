import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const ignored = new Set(["node_modules", ".next", ".git", "coverage"]);
const secretPatterns = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /OPENAI_API_KEY\s*=\s*[^,\s"']+/,
  /ANTHROPIC_API_KEY\s*=\s*[^,\s"']+/,
];
const allowedFiles = new Set([".env.example", "README.md", "SECURITY.md"]);

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (ignored.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(fullPath)));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

const offenders = [];
for (const file of await listFiles(root)) {
  const basename = path.basename(file);
  if (allowedFiles.has(basename)) continue;
  const content = await readFile(file, "utf8").catch(() => "");
  if (secretPatterns.some((pattern) => pattern.test(content))) {
    offenders.push(path.relative(root, file));
  }
}

if (offenders.length > 0) {
  console.error("Potential secrets found in client/repo files:");
  offenders.forEach((file) => console.error(`- ${file}`));
  process.exit(1);
}

console.log("No obvious API secrets found.");
