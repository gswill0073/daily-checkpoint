import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { GET as getBriefing } from '../api/briefing.mjs';
import { GET as getSection } from '../api/section.mjs';

const api = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:8787');
  if (request.method !== 'GET' || !['/api/briefing', '/api/section'].includes(url.pathname)) {
    response.writeHead(404).end();
    return;
  }
  const result = url.pathname === '/api/section' ? await getSection(new Request(url)) : await getBriefing();
  response.writeHead(result.status, Object.fromEntries(result.headers));
  response.end(await result.text());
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
