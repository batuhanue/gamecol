import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline/promises";
// Read from stdin, never command-line arguments or shell history.
process.stdout.write(
  "Parolayı gir (en az 12 karakter; giriş ekranda gizlenir): ",
);
const rl = createInterface({
  input: process.stdin,
  output: undefined,
  terminal: false,
});
let restore = () => {};
if (process.stdin.isTTY) {
  const { execFileSync } = await import("node:child_process");
  execFileSync("stty", ["-echo"], { stdio: ["inherit", "ignore", "ignore"] });
  restore = () =>
    execFileSync("stty", ["echo"], { stdio: ["inherit", "ignore", "ignore"] });
  process.on("exit", restore);
}
try {
  const password = await rl.question("");
  if (password.length < 12) throw new Error("En az 12 karakter gerekli.");
  const salt = randomBytes(16).toString("hex");
  console.log(
    "\nOWNER_PASSWORD_HASH=" +
      salt +
      ":" +
      scryptSync(password, salt, 64).toString("hex"),
  );
  console.log("SESSION_SECRET=" + randomBytes(32).toString("hex"));
} finally {
  restore();
  rl.close();
}
