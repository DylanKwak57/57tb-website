'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ORDER_API_BASE } from '@/data/order';
import TrialForm, { type TrialInvite } from '@/components/partner/TrialForm';
import DealerQuestions, {
  EMPTY_DEALER, dealerPayload, dealerReady, sanitizeDealer, type DealerAnswers,
} from '@/components/partner/DealerQuestions';
import { CODE_RE } from '@/components/partner/inviteCode';
import { EMAIL_MARK_KEY, cameFromEmail } from '@/components/partner/inviteTrackCore';

/**
 * 딜러 신청 화면 본문 — `/th/partner/dealer`(공개) · `/th/partner/dealer?i=<코드>`(업체별 전용 링크) · 12/9.
 * 설계 정본 = `57 Shopee 유통/dealer-targets/39-딜러-신청화면-전이표-2026-12-09.md` §9-1 · §10(우선) · 모양 = `39-시안/dealer-form.html`.
 *
 * 흐름: 코드 없음 = 공개 신청(폼이 `trading-partner-status?round=dealer` 로 열림 여부를 본다).
 *       코드 있음 = `trading-partner-status?round=dealer&i=<코드>` → 유효하면 업체 이름(있으면 주소)을 미리 채우고 신청에 코드를 같이 보냄
 *       (미스트 초대 화면 `InviteView` 와 같은 방식). 무효 코드 = 공개 신청으로(막다른 화면을 두지 않는다).
 * 🚨 딜러는 공개 주소에서도 LINE 연결 필수(서버가 LINE 확인을 요구).
 * 🚨 가격 · 공급가를 쓰지 않는다.
 */

/** 파트너 전용 OA `57TB Partner`(@347jyzxd). */
const PARTNER_LINE = 'https://line.me/R/ti/p/@347jyzxd';
/** LINE 왕복 뒤 주소에서 코드가 빠졌을 때 복구용(같은 탭 · 딜러 전용 — 미스트 초대 `trial:invite` 와 섞지 않는다). */
const INVITE_KEY = 'trial:dealer-invite';
/** 딜러 문항 임시 저장(같은 탭) — 코드별로 나눈다. LINE 다시 연결로 화면을 떠나도 고른 값이 남게. */
const ANSWERS_KEY = 'trial:dealer-answers';
/** 초대 상태 조회 시간 제한 — 넘으면 일시 오류 화면(InviteView 와 같음). */
const STATUS_TIMEOUT_MS = 10_000;

/** 제품 라인 안내 화면(파트너 가이드 — 같은 탭으로 연다 · 뒤로 가기로 돌아옴). */
const LINES = [
  { label: 'Protein Care', href: '/th/partner/guide/protein' },
  { label: 'Scalp Care', href: '/th/partner/guide/scalp' },
  { label: 'Keratin Down Perm', href: '/th/partner/guide/downperm' },
];

type View =
  | { kind: 'loading' }
  | { kind: 'public' }
  | { kind: 'used' }
  | { kind: 'closed' }
  | { kind: 'error' }
  | { kind: 'invite'; invite: TrialInvite };

/**
 * 주소의 `i` → 없으면 LINE 왕복(`apply=1`)일 때만 이 탭에 남겨 둔 코드.
 * 표시 없이 새로 들어온 공개 진입은 앞 진입의 코드를 버린다(다른 업체 이름이 미리 채워지지 않게).
 */
function readCode(): string {
  try {
    const q = new URLSearchParams(window.location.search);
    const code = (q.get('i') ?? '').trim();
    if (CODE_RE.test(code)) { sessionStorage.setItem(INVITE_KEY, code); return code; }
    if (!code && q.get('apply') === '1') {
      const kept = (sessionStorage.getItem(INVITE_KEY) ?? '').trim();
      return CODE_RE.test(kept) ? kept : '';
    }
    if (!code) sessionStorage.removeItem(INVITE_KEY);
  } catch { /* 못 읽으면 공개 신청 */ }
  return '';
}

const answersKey = (code: string) => `${ANSWERS_KEY}${code ? `:${code}` : ''}`;

export default function DealerView() {
  const [view, setView] = useState<View>({ kind: 'loading' });
  const [code, setCode] = useState('');
  const [attempt, setAttempt] = useState(0);

  const [answers, setAnswers] = useState<DealerAnswers>(EMPTY_DEALER);
  /** 임시 저장을 읽기 전에는 쓰지 않는다(빈 값으로 덮어쓰지 않게). */
  const [answersLoaded, setAnswersLoaded] = useState(false);

  // 코드 읽기 + 딜러 문항 임시 저장 복구(한 번).
  useEffect(() => {
    const c = readCode();
    setCode(c);
    try {
      const raw = sessionStorage.getItem(answersKey(c));
      if (raw) setAnswers(sanitizeDealer(JSON.parse(raw)));
    } catch { /* 깨진 값 = 빈 문항 */ }
    setAnswersLoaded(true);
  }, []);

  useEffect(() => {
    if (!answersLoaded) return;
    try { sessionStorage.setItem(answersKey(code), JSON.stringify(answers)); } catch { /* 보관 못 해도 신청은 된다 */ }
  }, [answers, answersLoaded, code]);

  // 🚨 "무효 코드"는 서버가 `ok:true` + `inviteInvalid:true` 로 답한 때만(InviteView 결함 4 · 5 와 같은 판정).
  //    HTTP 오류 · JSON 실패 · 모양 이상 · 네트워크 실패 · 10초 초과 = 일시 오류(코드 유지 · 다시 시도).
  useEffect(() => {
    if (!answersLoaded) return; // 코드를 아직 안 읽음
    if (!code) { setView({ kind: 'public' }); return; }
    if (!ORDER_API_BASE) { setView({ kind: 'error' }); return; }
    let alive = true;
    setView({ kind: 'loading' });
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), STATUS_TIMEOUT_MS);
    fetch(`${ORDER_API_BASE}/trading-partner-status?round=dealer&i=${encodeURIComponent(code)}`, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`status ${r.status}`);
        return r.json();
      })
      .then((b) => {
        if (!alive) return;
        if (b?.ok === true && b.inviteInvalid === true) { setView({ kind: 'public' }); return; }
        if (b?.ok !== true || !b.invite || typeof b.invite !== 'object') { setView({ kind: 'error' }); return; }
        if (b.inviteUsed) { setView({ kind: 'used' }); return; }
        if (b.open === false) { setView({ kind: 'closed' }); return; }
        const s = (v: unknown) => (typeof v === 'string' ? v : '');
        let viaEmail = false;
        try { viaEmail = cameFromEmail(window.location.search, code, sessionStorage.getItem(EMAIL_MARK_KEY)); } catch { /* 표시 없이 */ }
        setView({
          kind: 'invite',
          invite: {
            code,
            salon: s(b.invite.salon),
            addressLine: s(b.invite.addressLine),
            subdistrict: s(b.invite.subdistrict),
            district: s(b.invite.district),
            province: s(b.invite.province),
            postcode: s(b.invite.postcode),
            viaEmail,
          },
        });
      })
      .catch(() => { if (alive) setView({ kind: 'error' }); })
      .finally(() => clearTimeout(timer));
    return () => { alive = false; clearTimeout(timer); ctrl.abort(); };
  }, [answersLoaded, code, attempt]);

  // 접수 · 이미 접수 = 문항 임시 저장도 끝.
  const onFinished = useCallback(() => {
    try { sessionStorage.removeItem(answersKey(code)); sessionStorage.removeItem(INVITE_KEY); } catch { /* 무시 */ }
  }, [code]);

  const dealerSlot = useMemo(() => ({
    salonLabel: 'ชื่อร้าน / บริษัท',
    fields: <DealerQuestions value={answers} onChange={setAnswers} />,
    ready: dealerReady(answers),
    payload: dealerPayload(answers),
  }), [answers]);

  let body: React.ReactNode;
  if (view.kind === 'loading') {
    body = <p className="text-center text-sm text-brand-gold">กำลังตรวจสอบ…</p>;
  } else if (view.kind === 'used') {
    // 문구 = 미용실 폼 "이미 접수" 화면 그대로.
    body = (
      <div className="mx-auto max-w-md text-center">
        <p className="text-base font-semibold text-brand-white">ร้านของคุณสมัครไว้แล้วค่ะ</p>
        <p className="mt-4 text-sm leading-relaxed text-brand-gold">
          ทีมงานจะตรวจสอบข้อมูลร้าน
          <br />
          ร้านที่ได้รับเลือก จะได้รับการติดต่อทาง LINE
          <br />
          พร้อมแจ้งเลขพัสดุเมื่อจัดส่งค่ะ
        </p>
      </div>
    );
  } else if (view.kind === 'closed') {
    // 문구 = 미용실 폼 마감 화면 그대로.
    body = (
      <div className="mx-auto max-w-md text-center">
        <p className="text-sm leading-relaxed text-brand-white">
          ขณะนี้การรับสมัครทดลองใช้รอบนี้ปิดรับแล้วค่ะ
          <br />
          ขอบคุณทุกร้านที่ให้ความสนใจค่ะ
        </p>
        <a href={`${PARTNER_LINE}?openExternalBrowser=1`} className="mt-7 inline-block text-[13px] text-brand-gold underline underline-offset-4">
          สอบถามเพิ่มเติมทาง LINE
        </a>
      </div>
    );
  } else if (view.kind === 'error') {
    // 문구 = 미스트 초대 화면 일시 오류 그대로.
    body = (
      <div className="mx-auto max-w-md text-center">
        <p className="text-sm leading-relaxed text-brand-white">ขออภัยค่ะ ระบบขัดข้องชั่วคราว ลองใหม่อีกครั้งนะคะ</p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-7 inline-block rounded-full border border-brand-gold/45 px-8 py-3 text-[13px] font-semibold
                     text-brand-white transition hover:opacity-80 active:scale-[0.98]"
        >
          ลองอีกครั้ง
        </button>
        <div>
          <a href={PARTNER_LINE} className="mt-6 inline-block text-[13px] text-brand-gold underline underline-offset-4">
            สอบถามเพิ่มเติมทาง LINE
          </a>
        </div>
      </div>
    );
  } else {
    body = (
      <TrialForm
        // 코드가 바뀌면(공개 ↔ 초대) 폼을 새로 그린다 — 임시 저장 키 · 미리 채움이 코드에 묶여 있다.
        key={view.kind === 'invite' ? view.invite.code : 'public'}
        round="dealer"
        lineUrl={`${PARTNER_LINE}?openExternalBrowser=1`}
        invite={view.kind === 'invite' ? view.invite : undefined}
        onFinished={onFinished}
        dealer={dealerSlot}
      />
    );
  }

  return (
    <>
      {/* 0. 위 소개(시안 3판 그대로) */}
      <section className="mx-auto max-w-3xl px-6 pb-14 pt-20 text-center">
        <p className="text-[11px] font-medium tracking-[0.2em] text-brand-gold sm:text-xs">
          BELLISTA · สำหรับตัวแทนจำหน่าย
        </p>
        <h1 className="mt-5 text-3xl font-semibold leading-snug sm:text-4xl">สมัครทดลองผลิตภัณฑ์ Bellista</h1>
        <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-brand-gold">
          ทุกตัวจดแจ้ง อย. แล้ว และนำเข้าอย่างถูกต้อง
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {LINES.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="inline-block rounded-full border border-brand-gold/45 px-4 py-2 text-[13px] font-medium text-brand-white transition hover:opacity-80"
            >
              {l.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="border-t border-brand-dark px-6 py-16">
        <div className="mx-auto max-w-md text-center">
          <h2 className="text-xl font-semibold leading-snug">สมัครทดลองผลิตภัณฑ์</h2>
          <p className="mt-3 text-sm leading-relaxed text-brand-gold">กรอกข้อมูลร้าน ทีมงานจะตรวจสอบข้อมูลร้านค่ะ</p>
        </div>
        <div className="mt-5">{body}</div>
        <p className="mt-10 text-center text-[13px] text-brand-gold">
          บริษัท 57 Total Beauty · ผู้นำเข้าและผู้จดแจ้ง อย. ผลิตภัณฑ์ Bellista ในประเทศไทย
        </p>
      </section>
    </>
  );
}
