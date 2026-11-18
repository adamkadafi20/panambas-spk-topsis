/** Bentuk user yang aman dikirim ke klien (tanpa password/hash/token_version). */
export function publicUser(row = {}) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone ?? null,
    address: row.address ?? null,
    avatar: row.avatar ?? null,
    createdAt: row.createdAt ?? row.created_at ?? null,
  };
}

export default publicUser;
