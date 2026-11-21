/**
 * Unit test untuk storage adapter dua store (public catalog / private avatar).
 * Tidak memakai jaringan, database, atau kredensial nyata.
 */
import {
  avatarPublicPath,
  blobAccess,
  blobCall,
  blobCredentials,
  getPrivateImage,
  isBlobReference,
  isPrivateBlobReference,
  isPublicBlobReference,
  storageDriver,
} from '../src/utils/imageStorage.js';
import { publicUser } from '../src/utils/publicUser.js';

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

const KEYS = [
  'STORAGE_DRIVER', 'BLOB_READ_WRITE_TOKEN', 'BLOB_STORE_ID', 'BLOB_ACCESS',
  'BLOB_CATALOG_ACCESS', 'BLOB_AVATAR_ACCESS', 'VERCEL_OIDC_TOKEN',
  'CATALOG_BLOB_STORE_ID', 'CATALOG_BLOB_READ_WRITE_TOKEN',
  'CATALOG_BLOB_VERCEL_OIDC_TOKEN', 'AVATAR_BLOB_STORE_ID',
  'AVATAR_BLOB_READ_WRITE_TOKEN', 'AVATAR_BLOB_VERCEL_OIDC_TOKEN',
];
const saved = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));
function reset() {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

const PRIVATE = 'https://store-abc.private.blob.vercel-storage.com/avatars/avatar-2-x.jpg';
const PUBLIC = 'https://store-xyz.public.blob.vercel-storage.com/catalog/img-x.jpg';

function configureOidc() {
  process.env.CATALOG_BLOB_STORE_ID = 'store_cat';
  process.env.AVATAR_BLOB_STORE_ID = 'store_ava';
  process.env.VERCEL_OIDC_TOKEN = 'oidc-placeholder';
  process.env.CATALOG_BLOB_READ_WRITE_TOKEN = 'token-catalog';
  process.env.AVATAR_BLOB_READ_WRITE_TOKEN = 'token-avatar';
}

function noStaticToken(options) {
  return !Object.hasOwn(options, 'token') && !Object.hasOwn(options, 'oidcToken');
}

try {
  reset();
  check('drive lokal saat tanpa kredensial Blob', storageDriver() === 'local');
  check('katalog memakai akses public', blobAccess('catalog') === 'public');
  check('avatar memakai akses private sebagai default', blobAccess('avatar') === 'private');
  check('katalog menolak akses private', (() => {
    process.env.BLOB_CATALOG_ACCESS = 'private';
    try { blobAccess('catalog'); return false; } catch { return true; }
  })());
  reset();

  configureOidc();
  check('deteksi driver dari prefix store', storageDriver() === 'vercel-blob');
  check('kredensial katalog memakai OIDC store id', JSON.stringify(blobCredentials('catalog')) === '{"storeId":"store_cat"}');
  check('kredensial avatar memakai OIDC store id', JSON.stringify(blobCredentials('avatar')) === '{"storeId":"store_ava"}');

  // Isolasi operasi: argumen yang sama persis dengan yang dikirim ke SDK.
  const catalogPut = blobCall('catalog', 'put', { filename: 'img-1.jpg', buffer: Buffer.from('x'), mime: 'image/jpeg' });
  check('put katalog menuju prefix catalog/', catalogPut.args[0].startsWith('catalog/'), catalogPut.args[0]);
  check('put katalog memakai store katalog', catalogPut.args[2].storeId === 'store_cat');
  check('put katalog bertipe public', catalogPut.args[2].access === 'public');
  check('put katalog tidak mengirim token statis/OIDC eksplisit', noStaticToken(catalogPut.args[2]));

  const avatarPut = blobCall('avatar', 'put', { filename: 'avatar-1.jpg', buffer: Buffer.from('x'), mime: 'image/jpeg' });
  check('put avatar menuju prefix avatars/', avatarPut.args[0].startsWith('avatars/'), avatarPut.args[0]);
  check('put avatar memakai store avatar', avatarPut.args[2].storeId === 'store_ava');
  check('put avatar bertipe private', avatarPut.args[2].access === 'private');
  check('put avatar tidak mengirim token statis/OIDC eksplisit', noStaticToken(avatarPut.args[2]));

  const avatarGet = blobCall('avatar', 'get', { reference: PRIVATE, ifNoneMatch: 'etag-1' });
  check('get avatar memakai store avatar', avatarGet.args[1].storeId === 'store_ava');
  check('get avatar memakai akses private', avatarGet.args[1].access === 'private');
  check('get avatar meneruskan if-none-match', avatarGet.args[1].ifNoneMatch === 'etag-1');
  check('get avatar tidak mengirim token statis/OIDC eksplisit', noStaticToken(avatarGet.args[1]));

  const catalogDel = blobCall('catalog', 'del', { reference: PUBLIC });
  check('hapus URL publik memakai store katalog', catalogDel.args[1].storeId === 'store_cat');
  check('hapus URL publik tidak mengirim token', noStaticToken(catalogDel.args[1]));
  const avatarDel = blobCall('avatar', 'del', { reference: PRIVATE });
  check('hapus URL privat memakai store avatar', avatarDel.args[1].storeId === 'store_ava');
  check('hapus URL privat tidak mengirim token', noStaticToken(avatarDel.args[1]));

  // OIDC tanpa store id tidak boleh jatuh ke token statis/store lain.
  delete process.env.AVATAR_BLOB_STORE_ID;
  check('avatar dengan OIDC menolak bila store id avatar tidak ada', (() => {
    try { blobCredentials('avatar'); return false; } catch { return true; }
  })());
  delete process.env.CATALOG_BLOB_STORE_ID;
  check('katalog dengan OIDC menolak bila store id katalog tidak ada', (() => {
    try { blobCredentials('catalog'); return false; } catch (error) {
      return error.status === 503 && !String(error.message).includes('token-catalog');
    }
  })());
  reset();

  configureOidc();
  delete process.env.CATALOG_BLOB_STORE_ID;
  check('katalog tidak memakai store avatar', (() => {
    try { return blobCredentials('catalog').storeId !== 'store_ava'; } catch { return true; }
  })());
  reset();

  process.env.VERCEL_OIDC_TOKEN = 'oidc-placeholder';
  process.env.BLOB_STORE_ID = 'store_ava';
  process.env.AVATAR_BLOB_STORE_ID = 'store_ava';
  check('legacy BLOB_STORE_ID tidak dipakai katalog saat store avatar terhubung', (() => {
    try { blobCredentials('catalog'); return false; } catch (error) { return error.status === 503; }
  })());
  reset();

  process.env.VERCEL_OIDC_TOKEN = 'oidc-placeholder';
  process.env.CATALOG_BLOB_READ_WRITE_TOKEN = 'token-catalog';
  process.env.AVATAR_BLOB_READ_WRITE_TOKEN = 'token-avatar';
  check('OIDC tanpa store id menolak katalog (tidak pakai token statis)', (() => {
    try { blobCredentials('catalog'); return false; } catch (error) { return error.status === 503; }
  })());
  reset();

  process.env.CATALOG_BLOB_READ_WRITE_TOKEN = 'token-catalog';
  process.env.AVATAR_BLOB_READ_WRITE_TOKEN = 'token-avatar';
  check('fallback token statis katalog', JSON.stringify(blobCredentials('catalog')) === '{"token":"token-catalog"}');
  check('fallback token statis avatar', JSON.stringify(blobCredentials('avatar')) === '{"token":"token-avatar"}');
  const staticPut = blobCall('catalog', 'put', { filename: 'img-2.jpg', buffer: Buffer.from('x'), mime: 'image/jpeg' });
  check('fallback token statis tidak mengirim storeId', !Object.hasOwn(staticPut.args[2], 'storeId'));
  reset();

  check('deteksi URL privat', isPrivateBlobReference(PRIVATE) === true);
  check('deteksi URL publik', isPublicBlobReference(PUBLIC) === true);
  check('URL privat bukan publik', isPublicBlobReference(PRIVATE) === false);
  check('kenali dua-duanya sebagai Blob', isBlobReference(PRIVATE) && isBlobReference(PUBLIC));
  check('path lokal bukan Blob', isBlobReference('/uploads/avatar-2.jpg') === false);
  check('jalur proxy avatar stabil', avatarPublicPath(7) === '/api/uploads/avatar/7');

  const masked = publicUser({ id: 7, name: 'Uji', avatar: PRIVATE });
  check('publicUser menyembunyikan URL privat', masked.avatar === '/api/uploads/avatar/7', masked.avatar);
  const unchanged = publicUser({ id: 7, name: 'Uji', avatar: '/uploads/avatar-2.jpg' });
  check('publicUser mempertahankan referensi lokal', unchanged.avatar === '/uploads/avatar-2.jpg');
  const publicAvatar = publicUser({ id: 7, name: 'Uji', avatar: PUBLIC });
  check('publicUser mempertahankan URL publik', publicAvatar.avatar === PUBLIC);

  check('getPrivateImage menolak referensi non-privat', await getPrivateImage(PUBLIC) === null);
} finally {
  reset();
}

console.log(`\n=== STORAGE UNIT RESULT: ${passed} passed, ${failed} failed ===`);
if (failed) process.exitCode = 1;
