import { randomBytes, scryptSync } from "node:crypto";
import { writeFile } from "node:fs/promises";
// Portable raw TTY input, no shell stty, no output of password or generated secrets.
if (!process.stdin.isTTY || !process.stdin.setRawMode)
  throw new Error(
    "Run this in a local interactive terminal (Windows/macOS/Linux).",
  );
function hidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    let chars = "";
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    const finish = (error) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write("\n");
      error ? reject(error) : resolve(chars);
    };
    function onData(data) {
      for (const c of data) {
        if (c === "\x03") {
          finish(new Error("Cancelled"));
          return;
        }
        if (c === "\r" || c === "\n") {
          finish();
          return;
        }
        if (c === "\x7f" || c === "\b") chars = chars.slice(0, -1);
        else if (c >= " " && chars.length < 256) chars += c;
      }
    }
    stdin.on("data", onData);
  });
}
const password = await hidden("Personal password (12+ characters): ");
if (password.length < 12)
  throw new Error("Password must be at least 12 characters.");
if ((await hidden("Repeat password: ")) !== password)
  throw new Error("Passwords do not match.");
const salt = randomBytes(16).toString("hex"),
  hash = scryptSync(password, salt, 64).toString("hex"),
  secret = randomBytes(32).toString("hex");
await writeFile(
  ".env.owner.local",
  `OWNER_PASSWORD_HASH=${salt}:${hash}\nSESSION_SECRET=${secret}\n`,
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Created .env.owner.local (gitignored). Copy both values privately to the intended Vercel environment; keep the password in your password manager.",
);
