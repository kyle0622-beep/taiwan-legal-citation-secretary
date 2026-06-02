import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const ignored = new Set(["node_modules", ".next", ".git", "coverage"]);
const secretPatterns = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /sk-ant-api\d{2}-[A-Za-z0-9_-]{20,}/,
  /gh[pousr]_[A-Za-z0-9_]{36,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /vercel_[A-Za-z0-9]{20,}/i,
  /npm_[A-Za-z0-9]{20,}/,
  /xox[baprs]-[A-Za-z0-9-]{20,}/,
  /AIza[0-9A-Za-z_-]{35}/,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /-----BEGIN (?:RSA |DSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/,
  /(?:DATABASE_URL|AUTH_SECRET|NEXTAUTH_SECRET|SESSION_SECRET|CLIENT_SECRET|APP_ACCESS_CODE|CITATION_API_TOKEN)\s*=\s*["']?[^"'\s]{12,}/i,
  /OPENAI_API_KEY\s*=\s*[^,\s"']+/,
  /ANTHROPIC_API_KEY\s*=\s*[^,\s"']+/,
  /(?:OPENAI|ANTHROPIC|GITHUB|GH|VERCEL|NPM|FIREBASE|SUPABASE|JWT|PRIVATE|SECRET)[A-Z0-9_]*(?:KEY|TOKEN|SECRET|JWT)\s*=\s*["']?[A-Za-z0-9_\-./+=:]{16,}/i,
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
