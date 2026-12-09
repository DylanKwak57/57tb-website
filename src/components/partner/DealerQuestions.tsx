'use client';

/**
 * 딜러 신청 문항 1–6 — 딜러 화면(`DealerView`)이 `TrialForm` 의 `dealer.fields` 로 끼운다(12/9).
 * 설계 정본 = `57 Shopee 유통/dealer-targets/39-딜러-신청화면-전이표-2026-12-09.md` §2 표(태국어 그대로) · §9-1 · §10-1
 * 모양 정본 = 같은 폴더 `39-시안/dealer-form.html`(3판).
 *
 * 🚨 값(`value` · 제품 키)은 서버 약속(§10-1)과 같아야 한다 — 서버가 허용 값만 받는다.
 * 🚨 제품은 1개 이상 3개 이하. 3개를 고르면 나머지는 눌리지 않는다(서버도 다시 본다).
 * 🚨 가격 · 공급가를 쓰지 않는다.
 */

export const CHANNELS = [
  { value: 'salon-supply', label: 'ส่งให้ร้านเสริมสวย' },
  { value: 'storefront', label: 'หน้าร้าน' },
  { value: 'marketplace', label: 'มาร์เก็ตเพลส (Shopee · Lazada · TikTok)' },
  { value: 'own-web', label: 'เว็บไซต์ของตัวเอง' },
] as const;

export const SALONS = [
  { value: 'lt10', label: 'น้อยกว่า 10' },
  { value: '10-50', label: '10–50' },
  { value: '50-200', label: '50–200' },
  { value: 'gt200', label: 'มากกว่า 200' },
] as const;

export const REGISTERED = [
  { value: 'yes', label: 'จดทะเบียนแล้ว' },
  { value: 'no', label: 'ยังไม่ได้จด' },
] as const;

export const NO_MARKETPLACE = [
  { value: 'interested', label: 'สนใจ' },
  { value: 'thinking', label: 'ขอคิดดูก่อน' },
] as const;

/** 고를 수 있는 최대 제품 수(대표님 12/9 10:47). */
export const MAX_PRODUCTS = 3;
/** 취급 브랜드 글자 수 상한(서버 약속 §10-1). */
export const BRANDS_MAX = 120;

type Product = { key: string; name: string; img: string; soon?: boolean };
type Group = { title?: string; cols: 2 | 3; items: Product[] };

/** 제품 키 = 서버 · 웹 · 노션 공통(§9-1). 사진 = `public/partner/dealer/<키>.webp`(긴 변 480px · 세리 원본 투명 배경). */
export const PRODUCT_GROUPS: Group[] = [
  {
    title: 'Perfume Hair Mist 50 ml',
    cols: 3,
    items: [
      { key: 'mist-keratin', name: 'Keratin', img: 'mist-keratin' },
      { key: 'mist-silk', name: 'Silk', img: 'mist-silk' },
      { key: 'mist-collagen', name: 'Collagen', img: 'mist-collagen' },
    ],
  },
  {
    title: 'Hair Serum 100 ml',
    cols: 3,
    items: [
      { key: 'serum-silk', name: 'Silk Shine', img: 'serum-silk' },
      { key: 'serum-keratin', name: 'Keratin Nourish', img: 'serum-keratin' },
      { key: 'serum-collagen', name: 'Collagen Moist', img: 'serum-collagen' },
    ],
  },
  {
    title: 'Leave-in 180 ml',
    cols: 3,
    items: [
      { key: 'leavein-silk', name: 'Silk Curl Cream', img: 'leavein-silk' },
      { key: 'leavein-keratin', name: 'Keratin Water Pack', img: 'leavein-keratin' },
      { key: 'leavein-collagen', name: 'Collagen Aqua Essence', img: 'leavein-collagen' },
    ],
  },
  {
    cols: 2,
    items: [
      { key: 'downperm', name: 'Keratin Down Perm 500 ml', img: 'downperm' },
      // 상자 제작 전 — `เร็ว ๆ นี้` 표시 · 고를 수 없게 잠금(대표님 12/9 12:12 "잠가").
      { key: 'scalp-kit', name: 'Scalp Care ชุดทดลอง', img: 'scalp-kit', soon: true },
    ],
  },
];

export const PRODUCT_KEYS: string[] = PRODUCT_GROUPS.flatMap((g) => g.items.map((p) => p.key));
/** 고를 수 있는 제품 — 준비 중(`soon`)은 보이기만 하고 잠근다(대표님 12/9 12:12 "잠가"). 저장해 둔 임시 값 · 보내는 값에서도 뺀다. */
export const PICKABLE_KEYS: string[] = PRODUCT_GROUPS.flatMap((g) => g.items.filter((p) => !p.soon).map((p) => p.key));

export type DealerAnswers = {
  channels: string[];
  salons: string;
  brands: string;
  registered: string;
  noMarketplace: string;
  products: string[];
};

export const EMPTY_DEALER: DealerAnswers = {
  channels: [],
  salons: '',
  brands: '',
  registered: '',
  noMarketplace: '',
  products: [],
};

const has = (list: readonly { value: string }[], v: string) => list.some((o) => o.value === v);

/** 임시 저장에서 읽은 값을 허용 값만 남겨 되살린다(깨진 값 · 옛 모양 = 버림). */
export function sanitizeDealer(raw: unknown): DealerAnswers {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return {
    channels: CHANNELS.map((o) => o.value as string).filter((v) => arr(d.channels).includes(v)),
    salons: has(SALONS, str(d.salons)) ? str(d.salons) : '',
    brands: str(d.brands).slice(0, BRANDS_MAX),
    registered: has(REGISTERED, str(d.registered)) ? str(d.registered) : '',
    noMarketplace: has(NO_MARKETPLACE, str(d.noMarketplace)) ? str(d.noMarketplace) : '',
    products: PICKABLE_KEYS.filter((k) => arr(d.products).includes(k)).slice(0, MAX_PRODUCTS),
  };
}

/** 필수 문항(1 · 2 · 4 · 5 · 제품 1–3개)이 다 찼는가. 문항 3(취급 브랜드)은 선택. */
export function dealerReady(a: DealerAnswers): boolean {
  return (
    a.channels.length > 0 &&
    has(SALONS, a.salons) &&
    has(REGISTERED, a.registered) &&
    has(NO_MARKETPLACE, a.noMarketplace) &&
    a.products.length >= 1 &&
    a.products.length <= MAX_PRODUCTS
  );
}

/** 서버 약속(§10-1)의 `dealer` 묶음. 목록은 보기 순서로 · 중복 없이 · 취급 브랜드는 비면 뺀다. */
export function dealerPayload(a: DealerAnswers): Record<string, unknown> {
  const brands = a.brands.trim().slice(0, BRANDS_MAX);
  return {
    channels: CHANNELS.map((o) => o.value as string).filter((v) => a.channels.includes(v)),
    salons: a.salons,
    ...(brands ? { brands } : {}),
    registered: a.registered,
    noMarketplace: a.noMarketplace,
    products: PICKABLE_KEYS.filter((k) => a.products.includes(k)).slice(0, MAX_PRODUCTS),
  };
}

/* 색 토큰 주의(TrialForm 주석과 같음): brand-black = 배경 · brand-white = 글자 · 카드 면 = brand-card. */
const LABEL = 'block text-[13px] font-medium text-brand-white';
const FIELD =
  'w-full rounded-lg border border-brand-dark bg-brand-card px-4 py-3 text-[15px] text-brand-white ' +
  'placeholder:text-brand-gold/55 focus:border-brand-gold focus:outline-none';
const PILL_ON = 'border-brand-gold bg-brand-gold font-semibold text-brand-black';
const PILL_OFF = 'border-brand-dark bg-brand-card text-brand-white hover:border-brand-gold/60';

function Pills({
  id, label, options, value, onPick,
}: {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onPick: (v: string) => void;
}) {
  return (
    <div>
      <p className={LABEL} id={id}>{label}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(o.value)}
              className={`rounded-full border px-4 py-2 text-[13px] transition active:scale-[0.97] ${on ? PILL_ON : PILL_OFF}`}
            >
              {on ? '✓ ' : ''}{o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function DealerQuestions({
  value, onChange,
}: {
  value: DealerAnswers;
  onChange: (next: DealerAnswers) => void;
}) {
  const set = (patch: Partial<DealerAnswers>) => onChange({ ...value, ...patch });
  const full = value.products.length >= MAX_PRODUCTS;

  function toggleChannel(v: string) {
    set({ channels: value.channels.includes(v) ? value.channels.filter((x) => x !== v) : [...value.channels, v] });
  }
  function toggleProduct(k: string) {
    if (value.products.includes(k)) set({ products: value.products.filter((x) => x !== k) });
    else if (!full) set({ products: [...value.products, k] });
  }

  return (
    <div className="space-y-5 rounded-xl border border-brand-dark p-4">
      {/* 1. 주 판매 통로(여러 개 · 필수) */}
      <div>
        <p className={LABEL} id="dq-channels">ช่องทางการขายหลัก (เลือกได้หลายข้อ)</p>
        <div className="mt-2 flex flex-col gap-2" role="group" aria-labelledby="dq-channels">
          {CHANNELS.map((o) => {
            const on = value.channels.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggleChannel(o.value)}
                className={`flex items-center gap-3 rounded-lg border bg-brand-card px-3.5 py-[11px] text-left text-[14px] leading-snug text-brand-white transition active:scale-[0.99] ${
                  on ? 'border-brand-gold font-semibold' : 'border-brand-dark hover:border-brand-gold/60'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-[18px] w-[18px] flex-none items-center justify-center rounded border-[1.5px] text-[12px] font-normal ${
                    on ? 'border-brand-gold bg-brand-gold text-brand-black' : 'border-brand-gold/55'
                  }`}
                >
                  {on ? '✓' : ''}
                </span>
                <span>{o.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. 거래 미용실 수(필수) */}
      <Pills id="dq-salons" label="จำนวนร้านเสริมสวยที่ดูแลอยู่" options={SALONS} value={value.salons} onPick={(v) => set({ salons: v })} />

      {/* 3. 취급 브랜드(선택 · 참고용) — 괄호 문구는 미용실 폼 선택 문항 표시와 같은 글자 */}
      <div>
        <label className={LABEL} htmlFor="dq-brands">
          แบรนด์หลักที่จำหน่ายอยู่ <span className="font-normal text-brand-gold">(ไม่บังคับ)</span>
        </label>
        <input
          id="dq-brands" className={`${FIELD} mt-2`} value={value.brands} maxLength={BRANDS_MAX}
          onChange={(e) => set({ brands: e.target.value })}
        />
      </div>

      {/* 4. 사업자 등록(필수) */}
      <Pills id="dq-registered" label="จดทะเบียนธุรกิจ" options={REGISTERED} value={value.registered} onPick={(v) => set({ registered: v })} />

      {/* 5. 오픈마켓 없이도 희망하는지(필수) */}
      <Pills
        id="dq-nomarket"
        label="Bellista ไม่จำหน่ายบนมาร์เก็ตเพลส (Shopee · Lazada · TikTok) ยังสนใจเป็นตัวแทนจำหน่ายไหมคะ"
        options={NO_MARKETPLACE}
        value={value.noMarketplace}
        onPick={(v) => set({ noMarketplace: v })}
      />

      {/* 6. 써 보고 싶은 제품(사진 카드 · 1–3개 · 필수) */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <p className={LABEL} id="dq-products">เลือกผลิตภัณฑ์ที่อยากทดลอง (สูงสุด 3 รายการ)</p>
          <span className="flex-none rounded-full border border-brand-gold px-2 text-[11px] font-semibold leading-normal text-brand-gold" aria-live="polite">
            {value.products.length}/{MAX_PRODUCTS}
          </span>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-brand-gold">
          ทีมงานจะเลือกจัดส่ง 1–3 รายการที่เหมาะกับร้านของคุณค่ะ
        </p>
        <div role="group" aria-labelledby="dq-products">
          {PRODUCT_GROUPS.map((g, gi) => (
            <div key={g.title ?? `g${gi}`} className="mt-3">
              {g.title && <p className="text-[11.5px] tracking-[0.02em] text-brand-gold/75">{g.title}</p>}
              <div className={`mt-1.5 grid gap-1.5 ${g.cols === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {g.items.map((p) => {
                  const on = value.products.includes(p.key);
                  const off = !!p.soon || (!on && full);
                  return (
                    <button
                      key={p.key}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      disabled={off}
                      onClick={() => toggleProduct(p.key)}
                      className={`relative flex flex-col rounded-lg border bg-brand-card px-[5px] pb-2 pt-[5px] text-brand-white transition ${
                        on ? 'border-brand-gold ring-[0.5px] ring-brand-gold' : 'border-brand-dark'
                      } ${p.soon ? 'cursor-not-allowed opacity-[0.78]' : off ? 'cursor-not-allowed opacity-[0.42]' : 'active:scale-[0.98]'}`}
                    >
                      {/* 준비 중 제품은 체크 칸 자체를 그리지 않는다 — 보이기만 하고 고를 수 없음(대표님 12/9) */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-2.5 top-2.5 z-[1] ${p.soon ? 'hidden' : 'inline-flex'} h-4 w-4 items-center justify-center rounded border-[1.5px] text-[10px] ${
                          on ? 'border-brand-gold bg-brand-gold text-brand-black' : 'border-brand-gold/55 bg-brand-card'
                        }`}
                      >
                        {on ? '✓' : ''}
                      </span>
                      {p.soon && (
                        <span className="absolute right-2.5 top-2.5 z-[1] rounded-full bg-brand-dark px-[9px] text-[11px] font-semibold leading-normal text-brand-gold">
                          เร็ว ๆ นี้
                        </span>
                      )}
                      <span className={`flex h-[92px] justify-center rounded-md bg-brand-black/40 ${p.soon ? 'items-end pb-1.5' : 'items-center'}`}>
                        {/* 높이 고정 · 폭은 사진 비율대로(제품마다 비율이 달라 next/image 의 고정 비율을 쓰지 않는다). */}
                        <img
                          src={`/partner/dealer/${p.img}.webp`}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className={`block w-auto max-w-full object-contain ${p.soon ? 'h-[58px]' : 'h-20'}`}
                        />
                      </span>
                      <span className={`mt-[7px] block text-center text-[13px] leading-[1.3] [word-break:keep-all] ${on ? 'font-semibold' : ''}`}>
                        {p.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
