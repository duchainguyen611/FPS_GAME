import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import electron from 'electron';

const project = fileURLToPath(new URL('../', import.meta.url));
const env = { ...process.env };
// Terminal của một số ứng dụng Electron truyền biến này cho mọi lệnh con.
delete env.ELECTRON_RUN_AS_NODE;

const launcher = spawn(electron, [project, '--local-build'], { env, stdio: 'inherit' });
launcher.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
launcher.on('exit', (code) => { process.exitCode = code ?? 1; });
