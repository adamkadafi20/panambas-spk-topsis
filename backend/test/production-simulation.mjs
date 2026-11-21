/**
 * Simulasi produksi untuk CORS/trust proxy tanpa database cloud dan tanpa
 * menulis data. Memakai app Express asli (bukan server listen lokal).
 */
process.env.NODE_ENV = 'production';
process.env.CLIENT_ORIGIN = 'https://panambas-web.example.test';
process.env.JWT_SECRET = 'simulated-jwt-secret-not-a-real-key';

const { default: app } = await import('../src/app.js');

let passed = 0;
let failed = 0;
function check(label, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${label}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

const server = await new Promise((resolve) => {
  const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
});
const base = `http://127.0.0.1:${server.address().port}`;
const allowed = process.env.CLIENT_ORIGIN;

try {
  check('x-powered-by dinonaktifkan', app.get('x-powered-by') === false);
  check('trust proxy aktif di production', app.get('trust proxy') === 1);

  const ok = await fetch(`${base}/api/__cors_probe`, { headers: { Origin: allowed } });
  check('origin terdaftar mendapat ACAO', ok.headers.get('access-control-allow-origin') === allowed,
    String(ok.headers.get('access-control-allow-origin')));
  check('rute API tak dikenal mengembalikan 404 JSON', ok.status === 404 && (await ok.json()).message,
    `status=${ok.status}`);

  const denied = await fetch(`${base}/api/__cors_probe`, {
    headers: { Origin: 'https://penyerang.example.test' },
  });
  check('origin tidak terdaftar ditolak CORS', denied.headers.get('access-control-allow-origin') === null);
  await denied.text();

  const preflight = await fetch(`${base}/api/__cors_probe`, {
    method: 'OPTIONS',
    headers: {
      Origin: allowed,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  });
  check('preflight diizinkan untuk origin terdaftar',
    preflight.status === 204 && preflight.headers.get('access-control-allow-origin') === allowed,
    `status=${preflight.status}`);
  await preflight.text();

  const raw = JSON.stringify(Object.fromEntries([...ok.headers]));
  const body = await (await fetch(`${base}/api/__cors_probe`)).text();
  check('tidak ada kredensial simulasi di header/body',
    !raw.includes('simulated-jwt-secret') && !body.includes('simulated-jwt-secret'));
  check('tidak ada header X-Powered-By pada respons', !ok.headers.has('x-powered-by'));
} finally {
  server.closeAllConnections?.();
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}

console.log(`\n=== PRODUCTION SIMULATION RESULT: ${passed} passed, ${failed} failed ===`);
if (failed) process.exitCode = 1;
