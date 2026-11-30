/**
 * Normalisasi email Panambas.
 *
 * Hanya melakukan trim dan lowercase. Plus-tag (mis. `+admin`) dan titik Gmail
 * sengaja dipertahankan: `adamkadafi170+admin@gmail.com` dan
 * `adamkadafi170@gmail.com` adalah dua identitas akun yang berbeda walaupun
 * keduanya masuk ke inbox Gmail yang sama.
 */
export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}
