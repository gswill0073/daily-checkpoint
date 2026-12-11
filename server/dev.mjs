import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { GET } from '../api/briefing.mjs';

const api = createServer(async (request, response) => {
  if (request.url !== '/api/briefing' || request.method !== 'GET') {
    response.writeHead(404).end();
    return;
  }
  const briefing = await GET();
  response.writeHead(briefing.status, Object.fromEntries(briefing.headers));
  response.end(await briefing.text());
});
api.listen(8787, '127.0.0.1', () => {
  const angular = spawn(process.execPath, [
    'node_modules/@angular/cli/bin/ng.js', 'serve',
    '--proxy-config', 'server/proxy.json', ...process.argv.slice(2)
  ], { stdio: 'inherit' });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => angular.kill(signal));
  }
  angular.on('exit', code => {
    api.closeAllConnections();
    api.close(() => { process.exitCode = code ?? 0; });
  });
  angular.on('error', error => {
    console.error(error);
    api.close(() => { process.exitCode = 1; });
  });
});
