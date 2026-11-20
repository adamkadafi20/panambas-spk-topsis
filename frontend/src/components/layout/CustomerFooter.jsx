import { Globe2, Mail, Phone } from 'lucide-react';

const WHATSAPP_URL = 'https://wa.me/6285952469007';
const PHONE_DISPLAY = '(+62) 85952469007';
const PHONE_TEL = 'tel:+6285952469007';
const WEBSITE_URL = 'https://panambas.com/contact/';
const EMAIL_ADDRESS = 'marketing@panambas.com';

function WhatsAppIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true" focusable="false">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  );
}

function ContactRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-leaf-500/15 text-leaf-300">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-white/40">{label}</p>
        {children}
      </div>
    </div>
  );
}

function LocationRow({ label, children }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-leaf-400" />
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-leaf-300">{label}</dt>
        <dd className="mt-1 break-words text-sm leading-relaxed text-white/60">{children}</dd>
      </div>
    </div>
  );
}

export default function CustomerFooter() {
  const year = new Date().getFullYear();

  return (
    <footer
      aria-label="Footer informasi kontak Panambas"
      className="rounded-2xl border border-ink-800 bg-ink-950 text-white shadow-soft"
    >
      <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-3 md:gap-10">
        <section className="min-w-0">
          <div className="flex items-center gap-3">
            <img
              src="/favicon.svg"
              alt="Logo Panambas"
              className="h-11 w-11 shrink-0 rounded-2xl border border-white/10 bg-ink-900 object-contain"
            />
            <div className="min-w-0">
              <p className="font-display text-lg font-bold leading-none tracking-tight text-white">Panambas</p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-leaf-300/80">
                Plant Decision Lab
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/60">
            Plant Decision Lab — Sistem Pendukung Keputusan Pemilihan Tanaman Hias Indoor.
          </p>
        </section>

        <section className="min-w-0">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-leaf-300">Hubungi Kami</h2>
          <div className="mt-4 space-y-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <ContactRow icon={Phone} label="WhatsApp">
                  <a
                    href={PHONE_TEL}
                    className="break-words text-sm font-medium text-white transition hover:text-leaf-300 focus:outline-none focus:ring-4 focus:ring-leaf-500/25"
                  >
                    {PHONE_DISPLAY}
                  </a>
                </ContactRow>
              </div>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Hubungi Panambas melalui WhatsApp"
                title="Hubungi Panambas melalui WhatsApp"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-leaf-500 text-white shadow-sm transition hover:scale-105 hover:bg-leaf-600 hover:shadow-glow focus:outline-none focus:ring-4 focus:ring-leaf-500/30"
              >
                <WhatsAppIcon className="h-5 w-5" />
              </a>
            </div>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary w-full sm:w-auto"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Hubungi Kami melalui WhatsApp
            </a>

            <ContactRow icon={Globe2} label="Website">
              <a
                href={WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-sm font-medium text-white transition hover:text-leaf-300 focus:outline-none focus:ring-4 focus:ring-leaf-500/25"
              >
                {WEBSITE_URL}
              </a>
            </ContactRow>

            <ContactRow icon={Mail} label="Email">
              <a
                href={`mailto:${EMAIL_ADDRESS}`}
                className="break-all text-sm font-medium text-white transition hover:text-leaf-300 focus:outline-none focus:ring-4 focus:ring-leaf-500/25"
              >
                {EMAIL_ADDRESS}
              </a>
            </ContactRow>
          </div>
        </section>

        <section className="min-w-0">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-leaf-300">Lokasi Kami</h2>
          <dl className="mt-4 space-y-4">
            <LocationRow label="Office">
              Reni Jaya, Blok J-2, No. 2, RT.008, RW.006, Pondok Benda, Pamulang, Kota Tangerang Selatan, Banten, 15416.
            </LocationRow>
            <LocationRow label="Factory">Pangandaran District, West Java.</LocationRow>
            <LocationRow label="Plantation">Bogor, West Java.</LocationRow>
          </dl>
        </section>
      </div>

      <div className="border-t border-white/10 px-6 py-5 sm:px-8">
        <p className="text-center text-xs text-white/45">© {year} Panambas. All Rights Reserved.</p>
      </div>
    </footer>
  );
}
