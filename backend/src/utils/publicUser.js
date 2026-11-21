import { avatarPublicPath, isPrivateBlobReference } from './imageStorage.js';

/**
 * Bentuk user yang aman dikirim ke klien (tanpa password/hash/token_version).
 * URL Blob privat tidak pernah dikembalikan; klien hanya menerima jalur proxy
 * aplikasi yang memerlukan autentikasi.
 */
export function publicUser(row = {}) {
  const avatar = row.avatar ?? null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone ?? null,
    address: row.address ?? null,
    avatar: isPrivateBlobReference(avatar) ? avatarPublicPath(row.id) : avatar,
    createdAt: row.createdAt ?? row.created_at ?? null,
  };
}

export default publicUser;
