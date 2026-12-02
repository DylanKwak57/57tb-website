/**
 * 케라틴 다운펌(Keratin Down Perm) 사용 가이드 — 파트너 가이드 입구에서 진입 · 태국어 전용 · unlisted
 * (2026-12-02 대표님 "브로셔 문구 그대로 + 단계별 그림으로 만들어서 넣어두자")
 *
 * 구성: 머리 → 제품 한 장 → 전·후 사진 → 4단계(그림 + 문구) → 제형(TEXTURE) → Notice 3개 + 읽어 주세요 → 공통 CTA
 * (전·후 사진 · 제형 = 12/2 19:59 대표님 "벨리스타에 있는 것들도 활용 같이 해도 좋아" — 브로셔 앞면 실사진·문구 그대로.
 *  사진 원본 = 브로셔 `_작업파일/img/dp/{before,after,texture}.jpg` → `/partner/guide/downperm_{before,after,texture}.webp`)
 * 틀·클래스는 프로틴 가이드(`../protein/page.tsx`)를 그대로 따른다.
 *
 * 🚨 가격·공급가·우리 시술가를 쓰지 않는다.
 * 🚨 태국어 문구 = 브로셔 6번 다운펌 앞·뒤(`57 Shopee 유통/dealer-targets/brochure/_작업파일/c-06-downperm-{front,back}.html`)
 *    글자 그대로다 — 바꾸거나 새 문장을 더하지 말 것. ` / ` = 브로셔의 줄바꿈(<br>) 자리.
 * ℹ️ 단계 그림 = 프로틴·두피 가이드와 같은 화풍(`/partner/guide/downperm_{1..4}.webp` 900×600 ·
 *    원본·프롬프트 = 57 Shopee 유통/dealer-targets/downperm-guide-art/).
 * ℹ️ 체험단 모집 페이지 `/partner/downperm`(3회차, 닫힘)과는 다른 페이지다.
 */
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Fragment } from 'react';
import GuideCta from '@/components/partner/GuideCta';

export const metadata: Metadata = {
  title: 'Keratin Down Perm · วิธีใช้ | Bellista',
};

const SLUG = 'bellista-keratin-down-perm';

/**
 * 의미 덩어리 줄바꿈 — 프로틴 페이지의 Phrase 와 같은 방식.
 * 문자열 안의 공백 자리에서만 줄이 바뀐다(화면 글자는 브로셔와 한 글자도 다르지 않다).
 */
const GLUE_PREV = /^(·|—|→|\+|ๆ|ซม\.)$/;

function Phrase({ text }: { text: string }) {
  const chunks: string[] = [];
  for (const w of text.split(' ')) {
    if (chunks.length > 0 && GLUE_PREV.test(w)) chunks[chunks.length - 1] += ` ${w}`;
    else chunks.push(w);
  }
  return (
    <>
      {chunks.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="inline-block">{c}</span>
        </Fragment>
      ))}
    </>
  );
}

/** ` / ` = 브로셔 줄바꿈 자리. 줄마다 block, 줄 안은 Phrase. */
function Lines({ text, className = '' }: { text: string; className?: string }) {
  return (
    <>
      {text.split(' / ').map((l) => (
        <span key={l} className={`block ${className}`}>
          <Phrase text={l} />
        </span>
      ))}
    </>
  );
}

/* ───────── 4단계 — 브로셔 뒷면 그대로 ───────── */

type StepData = { n: string; text: string; img: string };

const STEPS: StepData[] = [
  { n: '1', text: 'สระผมให้สะอาดก่อนใช้ แล้วเช็ดด้วยผ้าขนหนู / ให้แห้ง ไม่มีน้ำเหลืออยู่', img: 'downperm_1' },
  { n: '2', text: 'ขณะผมแห้ง ไม่มีน้ำ ทาในปริมาณพอเหมาะ / ให้ทั่วตามทิศทางของเส้นผม', img: 'downperm_2' },
  { n: '3', text: 'แปะกระดาษดัดผมบริเวณที่ทาน้ำยา / ทิ้งไว้ประมาณ 10–15 นาที ตามสภาพเส้นผม', img: 'downperm_3' },
  {
    n: '4',
    text: 'ล้างออกด้วยแชมพูให้สะอาด / ไม่ให้ตกค้างบนเส้นผมและหนังศีรษะ / แล้วเป่าผมตามทิศทางของเส้นผม / เสร็จสิ้นขั้นตอน',
    img: 'downperm_4',
  },
];

/* ───────── 전·후 사진 · 제형 — 브로셔 앞면 그대로 ───────── */

const BEFORE_AFTER = [
  { img: 'downperm_before', label: 'BEFORE', after: false },
  { img: 'downperm_after', label: 'AFTER', after: true },
];

/** strong = 브로셔 `.a`(굵게) · 아니면 `.b`(보통) */
const TEXTURE = [
  { text: 'เนื้อครีมเกาะติดเส้นผม', strong: true },
  { text: 'ทาง่าย เกลี่ยได้นุ่มลื่น', strong: false },
  { text: 'ไม่ไหลหยดให้ยุ่งยาก', strong: true },
  { text: 'เนื้อครีมเข้มข้น', strong: false },
];

/* ───────── Notice — 브로셔 뒷면 그대로 (em = 브로셔에서 붉게 강조한 줄) ───────── */

type NoticeItem = { mk: string; head: string; body?: string; em?: string };

const NOTICE: NoticeItem[] = [
  {
    mk: '01',
    head: 'Side Down Perm สูตรเข้มข้น',
    body: 'ใช้เฉพาะผมด้านข้างและด้านหลังค่ะ',
    em: 'ห้ามใช้กับผมด้านหน้า (หน้าม้า) / และบริเวณอื่น',
  },
  { mk: '02', head: 'ก่อนใช้ โปรดทำ / Patch Test', body: '(ทดสอบการแพ้) / ทุกครั้งนะคะ' },
  {
    mk: '03',
    head: 'โปรดปฏิบัติตามเวลาทิ้งไว้ที่กำหนด / 10–15 นาทีอย่างเคร่งครัดค่ะ',
    em: '* หากทิ้งไว้เกิน 15 นาที / ผมอาจอ่อนตัวมากเกินไป จนเกิดความเสี่ยง / เช่น ผมขาด เป็นต้นค่ะ',
  },
];

/** 단계 하나 — 그림(화면 폭) + 번호 + 브로셔 문구 */
function Step({ s }: { s: StepData }) {
  return (
    <div className="overflow-hidden rounded-xl bg-brand-card">
      <Image
        src={`/partner/guide/${s.img}.webp`}
        alt={`Keratin Down Perm ${s.n}`}
        width={900}
        height={600}
        sizes="(max-width: 640px) 100vw, 576px"
        className="h-auto w-full"
      />
      <div className="flex gap-4 p-5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brand-gold text-sm font-semibold text-brand-gold">
          {s.n}
        </span>
        <p className="min-w-0 flex-1 text-[13px] leading-relaxed sm:text-sm">
          <Lines text={s.text} />
        </p>
      </div>
    </div>
  );
}

export default function PartnerDownPermGuidePage() {
  return (
    <main className="min-h-screen bg-brand-black text-brand-white">
      {/* A. 머리 — 브로셔 뒷면 머리 문구 */}
      <section className="mx-auto max-w-3xl px-6 pb-10 pt-8">
        <Link href="/th/partner/guide" className="text-[13px] text-brand-gold">
          ← วิธีใช้ผลิตภัณฑ์
        </Link>
        <div className="mt-10 text-center">
          <p className="text-[11px] font-medium tracking-[0.2em] text-brand-gold sm:text-xs">
            BELLISTA · PROCEDURE · HOW TO USE
          </p>
          <h1 className="mt-5 text-3xl font-semibold leading-snug sm:text-4xl">Keratin Down Perm</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-brand-gold sm:text-base">
            <span className="inline-block">วิธีใช้ง่าย ๆ ·</span>{' '}
            <span className="inline-block">Bellista Procedure Keratin Down Perm</span>
          </p>
        </div>
      </section>

      {/* A-2. 제품 한 장 — 브로셔 앞면 문구 */}
      <section className="border-t border-brand-dark px-6 py-10">
        <div className="mx-auto flex max-w-xl overflow-hidden rounded-xl bg-brand-card">
          <Link href={`/th/products/${SLUG}`} className="relative block w-28 shrink-0 self-stretch transition hover:opacity-85">
            <div className="absolute inset-0">
              {/* 12/2: 사진이 카드 높이를 다 채우게(아래 흰 여백 없앰) */}
              <Image src={`/products/${SLUG}/thumb.webp`} alt="Keratin Down Perm 500ml" fill sizes="112px" className="object-cover" />
            </div>
          </Link>
          <div className="min-w-0 flex-1 p-4">
            <p className="text-[11px] font-semibold tracking-[0.15em] text-brand-gold">SALON ONLY</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
              <span className="text-base font-semibold">Keratin Down Perm</span>
              <span className="text-[12px] text-brand-gold">500ml</span>
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed">
              <Lines text="ดาวน์เพิร์มสำหรับผมด้านข้าง / และด้านหลังโดยเฉพาะ" />
            </p>
          </div>
        </div>
      </section>

      {/* A-3. 전·후 사진 — 브로셔 앞면 가운데 문단 그대로 */}
      <section className="border-t border-brand-dark px-6 py-10">
        <div className="mx-auto max-w-xl">
          <h2 className="text-center text-lg font-semibold leading-snug sm:text-xl">
            <Phrase text="ผมแบบไหนก็ DOWN ได้ง่าย ๆ!" />
          </h2>
          <p className="mt-2 text-center text-[13px] leading-relaxed text-brand-gold sm:text-sm">
            <Phrase text="กดผมแนบสนิทเป็นพิเศษ พร้อมถนอมเส้นผม" />
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            {BEFORE_AFTER.map((b) => (
              <div key={b.img} className="relative overflow-hidden rounded-xl bg-brand-card">
                <Image
                  src={`/partner/guide/${b.img}.webp`}
                  alt={b.label}
                  width={600}
                  height={851}
                  sizes="(max-width: 640px) 50vw, 282px"
                  className="h-auto w-full"
                />
                <span
                  className={`absolute bottom-2.5 left-2.5 rounded-full px-3 py-0.5 text-[11px] font-semibold tracking-[0.2em] ${
                    b.after ? 'bg-[#c9a46c] text-[#3a2f25]' : 'bg-[rgba(74,53,36,0.88)] text-[#fbf3e6]'
                  }`}
                >
                  {b.label}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-brand-gold">* ภาพจำลองเพื่อประกอบความเข้าใจ</p>
        </div>
      </section>

      {/* B. 4단계 */}
      <section className="border-t border-brand-dark px-6 py-12">
        <div className="mx-auto max-w-xl">
          {STEPS.map((s, i) => (
            <Fragment key={s.n}>
              {i > 0 && (
                <p aria-hidden className="py-3 text-center text-lg text-brand-gold">
                  ↓
                </p>
              )}
              <Step s={s} />
            </Fragment>
          ))}
        </div>
      </section>

      {/* B-2. 제형 — 브로셔 앞면 #TEXTURE 칸 그대로(4줄 · 굵은 줄/보통 줄 순서도 브로셔대로) */}
      <section className="border-t border-brand-dark px-6 py-12">
        <div className="mx-auto max-w-xl overflow-hidden rounded-xl bg-brand-card">
          <Image
            src="/partner/guide/downperm_texture.webp"
            alt="เนื้อครีม"
            width={900}
            height={655}
            sizes="(max-width: 640px) 100vw, 576px"
            className="h-auto w-full"
          />
          <div className="p-5">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-brand-gold">#TEXTURE</p>
            <p className="mt-2 text-sm leading-relaxed">
              {TEXTURE.map((t) => (
                <span key={t.text} className={`block ${t.strong ? 'font-semibold' : 'text-brand-gold'}`}>
                  <Phrase text={t.text} />
                </span>
              ))}
            </p>
          </div>
        </div>
      </section>

      {/* C. Notice */}
      <section className="border-t border-brand-dark px-6 py-12">
        <div className="mx-auto max-w-xl">
          <p className="text-center text-xs tracking-[0.2em] text-brand-gold">NOTICE</p>
          <h2 className="mt-2 text-center text-lg font-semibold sm:text-xl">
            <Phrase text="ผลิตภัณฑ์นี้สำหรับช่างทำผมมืออาชีพ" />
          </h2>
          <div className="mt-8 space-y-4">
            {NOTICE.map((it) => (
              <div key={it.mk} className={`rounded-xl bg-brand-card p-5 ${it.em ? 'border border-brand-gold' : ''}`}>
                <p className="text-[11px] font-semibold tracking-[0.15em] text-brand-gold">{it.mk}</p>
                <p className="mt-2 text-sm font-semibold leading-relaxed">
                  <Lines text={it.head} />
                </p>
                {it.body && (
                  <p className="mt-2 text-[13px] leading-relaxed">
                    <Lines text={it.body} />
                  </p>
                )}
                {it.em && (
                  <p className="mt-2 text-[13px] font-semibold leading-relaxed text-brand-gold">
                    <Lines text={it.em} />
                  </p>
                )}
              </div>
            ))}
          </div>
          <p className="mt-6 rounded-xl border border-brand-gold px-5 py-4 text-center text-[13px] font-semibold leading-relaxed sm:text-sm">
            <span className="block">
              <span className="inline-block">ก่อนใช้ โปรดอ่าน</span>{' '}
              <span className="inline-block text-brand-gold">[ข้อควรระวังในการใช้]</span>
            </span>
            <span className="block">ให้ครบถ้วนทุกครั้งนะคะ!</span>
          </p>
        </div>
      </section>

      {/* D. 공통 CTA */}
      <GuideCta orderText="สนใจสั่งซื้อ Bellista Keratin Down Perm" />
    </main>
  );
}
