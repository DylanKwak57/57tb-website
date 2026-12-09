'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ORDER_API_BASE } from '@/data/order';
import { PARTNER_LIFF_ID, closePartnerWindowSoon, partnerIdTokenSilently, partnerLiffUrl, partnerIsFriend, startPartnerDesktopLogin } from '@/lib/liff-partner';
import { ThaiAddressField, formatThaiAddress } from '@/components/order/ThaiAddressField';
import { hasMooNumber, parsePastedThaiAddress, splitDetail } from '@/lib/thai-address-paste';

/**
 * 체험단 신청 폼 — 회차 페이지들이 공유한다. **회차마다 새로 만들지 않는다.**
 *
 * 🚨 마감 숫자(cap)를 여기서 넘기지 않는다. 서버 표(`_shared/trial.ts` ROUNDS)가 정한다 —
 *    클라이언트가 보낼 수 있으면 실링이 아니다. 여기는 회차 키만 보낸다.
 * 🚨 열림 여부를 화면에서 먼저 확인하지만 진짜 관문은 접수 시점의 서버 재확인이다.
 *    페이지를 열어둔 채 나중에 제출하면 화면 검사는 지나간다.
 *
 * 설계 정본 → `57 Shopee 유통/dealer-targets/05-체험단-캠페인-계획.md` §4-b·§9-a-1
 */

type Props = {
  /** 회차 키. 서버 ROUNDS 의 키와 같아야 한다(예: 'mist'). */
  round: string;
  /** 마감·오류 때 안내할 LINE 주소. */
  lineUrl: string;
  /**
   * 회차 전용 선택 문항(선별용 · 답하지 않아도 제출된다). 없으면 폼은 종전 그대로다.
   * 🚨 `key`·`value` 는 서버 `_shared/trial.ts` ROUNDS[회차].questions 와 같아야 한다 —
   *    서버는 그 표에 있는 보기만 받아 보드 `หมายเหตุ` 칸에 한 줄로 적는다(모르는 값은 버린다).
   */
  questions?: TrialQuestion[];
  /**
   * 🆕 직접 초대 모드(11/26 · 설계 `dealer-targets/25-체험단-직접초대-화면-전이표-2026-11-26.md` §3-c).
   * 초대 화면(`/th/partner/invite`)이 서버 확인을 마친 값만 넘긴다. 없으면 공개 화면 그대로다.
   *   - LINE 연결 전: 미리 채운 주소를 읽기만 · 연결 뒤: 매장 이름 고정 · 주소 고치기 · 받는 분 · 전화 · 직책
   *   - 제출 body 에 `invite: code` · 서버가 LINE 확인 실패면 401 `line_required`
   */
  invite?: TrialInvite;
  /** 초대 모드에서 완료 화면(접수 · 이미 접수 · 확인 필요)으로 바뀔 때 한 번 알린다 — 초대 화면이 표지를 숨긴다(11/26). */
  onFinished?: () => void;
  /**
   * 🆕 12/9 딜러 신청 화면(`/th/partner/dealer` · 설계 `dealer-targets/39-딜러-신청화면-전이표-2026-12-09.md` §9 · §10).
   * 없으면 폼은 종전 그대로다(미용실 회차 · 미스트 초대 화면).
   * 있으면: LINE 연결 필수(공개 주소에서도) · 딜러 문항(`fields`)을 전화 칸 아래에 끼움 · `ready` 가 아니면 보내기 잠금 ·
   *   body 에 `dealer: payload` · 초대 코드가 있어도 문구는 공개 신청 문구(받을 곳 확인 문구 아님) · 임시 저장 키를 회차 · 코드로 나눔.
   */
  dealer?: DealerSlot;
};

/** 딜러 화면이 폼에 끼우는 것 — 문항 상태는 딜러 화면(`DealerView`)이 들고 있다. */
export type DealerSlot = {
  /** 매장 이름 칸 라벨(`ชื่อร้าน / บริษัท`). */
  salonLabel: string;
  /** 딜러 문항 묶음(전화 칸 아래 · 동의 위). */
  fields: ReactNode;
  /** 필수 문항이 다 찼는가 — 아니면 보내기 단추가 잠긴다. */
  ready: boolean;
  /** 서버 약속(§10-1)의 `dealer` 묶음 그대로. */
  payload: Record<string, unknown>;
};

/** 초대 명단의 화면용 값(서버 `publicInvite`). 주소 조각이 고르기 목록과 안 맞으면 그 칸만 비운다. */
export type TrialInvite = {
  code: string;
  salon: string;
  addressLine: string;
  subdistrict: string;
  district: string;
  province: string;
  postcode: string;
  /** 🆕 11/26 초대 메일로 들어옴 → 접수 body `src: 'email'` · LINE 왕복 주소에 `src=email`(서버 스위치가 꺼져 있으면 기록 값은 그대로). */
  viaEmail?: boolean;
};

/**
 * 명단에 주소가 들어 있는 초대인가(11/26 · 28번 설계 §9 · §10-7 — 실제 매장 줄은 주소 없음).
 * 없으면: 연결 전 읽기 전용 주소 칸을 숨기고, 연결 뒤 주소 입력은 공개 화면과 같은 방식(붙여넣기 칸 포함).
 */
function inviteHasAddress(inv: TrialInvite): boolean {
  return [inv.addressLine, inv.subdistrict, inv.district, inv.province, inv.postcode].some((v) => v.trim() !== '');
}

/** 직책 선택 단추(초대 · 공개 공통 · 11/26). 값은 이 태국어 문자열 그대로 `position` 으로 간다. */
const POSITIONS = ['เจ้าของร้าน', 'ผู้จัดการ', 'พนักงาน'] as const;

/** LINE 왕복에 주소 끝 값을 실을 때 — 영숫자 · `_` · `-` 만, 짧게. 그 밖은 버린다. */
function safeParam(v: string | null | undefined): string {
  const s = (v ?? '').trim();
  return /^[A-Za-z0-9_-]{1,32}$/.test(s) ? s : '';
}

/**
 * 공개 화면 유입 표시(`?src=fb` 등) — 주소에 없으면 이 탭에 남겨 둔 값으로(LINE 왕복 대비).
 * 🚨 11/26 결함 2: 보관 값 = `{ round, src }`. 복구는 **같은 회차 + LINE 왕복(`apply=1`)** 일 때만 ·
 *    표시 없이 새로 들어온 진입과 제출 완료 때 지운다(앞 진입의 `fb` 가 다음 공개 신청에 붙지 않게).
 */
const SRC_KEY = 'trial:src';

function readStoredSrc(round: string): string {
  try {
    const v = JSON.parse(sessionStorage.getItem(SRC_KEY) ?? 'null') as { round?: unknown; src?: unknown } | null;
    return v && v.round === round && typeof v.src === 'string' ? safeParam(v.src) : '';
  } catch {
    return ''; // 옛 모양(글자만) · 깨진 값 = 복구하지 않는다
  }
}

export type TrialQuestion = {
  key: string;
  label: string;
  options: { value: string; label: string }[];
};

type Phase = 'checking' | 'open' | 'closed' | 'sent' | 'already' | 'review';

/**
 * 🚨 토큰 이름에 속지 말 것 — 이 사이트의 `brand-black` 은 **배경색**(#DFD9D1 라이트 / #0A0A0A 다크)이고
 *    글자색은 `brand-white`(#3A342E / #FFFFFF)다. `text-brand-black` 을 쓰면 두 테마 모두에서 글자가 사라진다.
 *    `bg-white` 도 쓰지 않는다 — 다크 테마에서 혼자 하얗게 뜬다. 카드 면은 `bg-brand-card`.
 */
const FIELD =
  'w-full rounded-lg border border-brand-dark bg-brand-card px-4 py-3 text-[15px] text-brand-white ' +
  'placeholder:text-brand-gold/55 focus:border-brand-gold focus:outline-none';
const LABEL = 'block text-[13px] font-medium text-brand-white';

/** LINE 로그인 왕복 중 입력값을 잠깐 보관한다(탭을 닫으면 지워진다). */
const DRAFT_KEY = 'trial:draft';

/**
 * 🚨 구글맵 링크 입력을 **폐기하고 주소 드롭다운으로 바꿨다** (2026-08-28 대표님).
 *    실측: 에이(CFO)조차 허둥댔다 — 폼 → 구글맵 앱 → 검색 → 공유 → 복사 → 폼 복귀 → 붙여넣기.
 *    원장이 그걸 6단계 해낼 이유가 없다.
 *    ⇒ `ThaiAddressField`(주문 폼에서 손님이 쓰는 것, 무료·API 키 불필요)를 그대로 재사용한다.
 *
 * 🔍 가짜 방어(§4-c 2층)는 유지된다 — 링크 대신 **우리가 상호+주소로 구글맵을 검색해 대조**한다.
 *    찾는 일이 원장에서 우리로 옮겨갈 뿐이고, 심사할 때 어차피 여는 창이다.
 *    결정타는 4층(구글맵 공개 번호로 전화)이고 그건 그대로다.
 * 🎁 덤: 주소를 조각으로 받으니 **Flash Smart Input 3줄이 바로 완성**된다 — 옮겨 적는 단계가 사라졌다.
 */
type AddressHit = { district: string; amphoe: string; province: string; zipcode: number };

/**
 * 🚨 LINE 을 연결해야 폼이 보인다 (2026-08-28 대표님 확정).
 *
 * 우리는 회차당 10~30곳만 받는다 — 지원자를 최대화할 이유가 없다.
 * 연결을 앞에 두면 ① userId 100% 확보(승인·배송·사용법·피드백이 전부 LINE 기반)
 * ② LINE 계정이 필요하니 장난·봇 신청이 사실상 사라진다 ③ 심사 부담이 준다.
 *
 * ⚠️ 대신 **PC 로 보는 원장**은 QR 로그인을 해야 해서 마찰이 크다 →
 *    아래에 `ติดต่อทาง LINE โดยตรง` 탈출구를 두고 그 사람은 수동 접수한다.
 *
 * 되돌리려면 이 값만 false 로 바꾼다(연결은 권장, 폼은 항상 노출).
 */
const REQUIRE_LINE = true;

export default function TrialForm({ round, lineUrl, questions, invite, onFinished, dealer }: Props) {
  /**
   * 🆕 12/9 딜러 화면 분기 — 미용실 화면(`dealer` 없음)에서는 아래 두 값이 종전 `invite` 판정과 같다.
   *   inviteWording = 미스트 초대 화면의 "받을 곳 확인" 문구 · 완료 화면 · 창 안 닫음(딜러는 초대 코드가 있어도 공개 신청 문구)
   *   lineRequired  = LINE 연결 전에는 입력칸을 열지 않고 보내기도 잠금(초대 · 딜러 = 서버가 LINE 확인을 요구)
   */
  const isDealer = Boolean(dealer);
  const inviteWording = Boolean(invite) && !isDealer;
  const lineRequired = Boolean(invite) || isDealer;
  // 초대 모드는 화면(page)이 이미 서버 확인을 마쳤다 — 다시 묻지 않는다.
  const [phase, setPhase] = useState<Phase>(invite ? 'open' : 'checking');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [salon, setSalon] = useState('');
  // 🚨 한 칸으로 두면 번지만 적고 끝낸다(2026-08-28 실측: 검수자가 번지 하나만 입력 → 배송 불가).
  //    태국 주소는 **소이 또는 도로**가 없으면 기사가 못 찾는다 → 칸을 쪼개 순차로 받는다.
  const [houseNo, setHouseNo] = useState('');   // บ้านเลขที่ — 필수
  const [building, setBuilding] = useState(''); // หมู่บ้าน / อาคาร / ชั้น — 선택
  const [soi, setSoi] = useState('');           // ซอย ─┐ 둘 중 하나는 필수 (마을 번호 หมู่ N 이 있으면 면제)
  const [road, setRoad] = useState('');         // ถนน ─┘
  const [region, setRegion] = useState<AddressHit | null>(null);
  /** 주소 통째로 붙여넣기 — 성공하면 위 칸들을 채운다. 실패는 조용히 넘기고 손입력으로 둔다. */
  const [pasted, setPasted] = useState('');
  const [pasteState, setPasteState] = useState<'idle' | 'working' | 'filled' | 'failed'>('idle');
  const [contact, setContact] = useState('');
  const [position, setPosition] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  /** 선택 문항 답 — 같은 보기를 다시 누르면 선택이 풀린다(잘못 누른 것을 되돌릴 수 있게). */
  const [answers, setAnswers] = useState<Record<string, string>>({});
  /** 마지막으로 분해한 붙여넣기 원문 — 같은 문장을 재분해해 손수정을 덮어쓰지 않게 한다. */
  const parsedRef = useRef('');
  const honeypot = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  /** LINE 연결 — 있으면 저장, 없어도 신청은 받는다(막으면 신청 자체를 잃는다). */
  const [idToken, setIdToken] = useState<string | null>(null);
  /** LIFF 가 고장났거나 LINE 앱 안인데 토큰이 없다 → 잠그지 않는다(막다른 길 방지). */
  const [liffBroken, setLiffBroken] = useState(false);
  /** 친구가 아니면 접수 카드가 도달하지 않는다 → 폼 안에서 해결하게 한다. */
  const [needFriend, setNeedFriend] = useState(false);
  /** LIFF 주소는 현재 경로를 붙여 만든다 — 회차 페이지가 늘어도 그대로 쓰인다. */
  const [liffHref, setLiffHref] = useState<string | null>(null);
  /** 모바일 = LINE 앱 전환 / PC = 웹 로그인. 판별 전(null)에는 기본 링크로 동작한다. */
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  /** 공개 화면 유입 표시(`src`) — 제출 body 에 싣는다. 초대 모드에서는 쓰지 않는다. */
  const [src, setSrc] = useState('');

  // 열림 여부를 매번 실시간으로 본다 — 캐시하면 마감인데 열려 보이는 구간이 생긴다.
  // 조회가 실패하면 열어 둔다(fail-open). 접수 시점에 서버가 다시 막는다.
  useEffect(() => {
    let alive = true;
    if (invite) return; // 초대 모드 = 화면이 이미 확인함
    if (!ORDER_API_BASE) { setPhase('open'); return; }
    fetch(`${ORDER_API_BASE}/trading-partner-status?round=${encodeURIComponent(round)}`)
      .then((r) => r.json())
      .then((b) => { if (alive) setPhase(b?.ok && b.open === false ? 'closed' : 'open'); })
      .catch(() => { if (alive) setPhase('open'); });
    return () => { alive = false; };
  }, [round, invite]);

  /**
   * 🚨 LINE 로그인은 **페이지를 통째로 떠난다**(페이스북 인앱 브라우저에서 특히).
   *    연결 버튼을 맨 위에 둬서 보통은 잃을 게 없지만, 중간에 누르는 사람도 있다 → 입력값을 보존한다.
   */
  //  🆕 11/26 지역(동 · 구 · 도 · 우편번호)도 복구한다(검수 보완 5) · 초대 모드는 같은 코드의 임시 보관만 복구하고,
  //     복구했으면 명단 주소로 미리 채우지 않는다(원장이 고친 값을 덮지 않게).
  //  🚨 공개 화면은 초대 임시 보관을, 초대 화면은 공개 임시 보관을 읽지 않는다(`inviteCode` 로 가른다).
  const inviteCode = invite?.code ?? '';
  //  🆕 12/9 딜러 화면은 임시 저장 키를 회차 · 초대 코드로 나눈다(미용실 폼과 섞이지 않게). 미용실 쪽 키(`trial:draft`)는 그대로.
  const draftKey = isDealer ? `${DRAFT_KEY}:${round}${inviteCode ? `:${inviteCode}` : ''}` : DRAFT_KEY;
  useEffect(() => {
    let restored = false;
    let restoredRegion = false;
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw) as Record<string, string> & { answers?: Record<string, string>; region?: AddressHit | null };
        if ((d.inviteCode ?? '') === inviteCode) {
          if (!inviteCode) setSalon(d.salon ?? '');
          setContact(d.contact ?? '');
          if (d.answers && typeof d.answers === 'object') setAnswers(d.answers);
          setHouseNo(d.houseNo ?? ''); setBuilding(d.building ?? ''); setSoi(d.soi ?? ''); setRoad(d.road ?? '');
          // 옛 글자 입력값(단추 3개 밖)은 버린다 — 단추로 다시 고른다.
          setPosition((POSITIONS as readonly string[]).includes(d.position ?? '') ? d.position! : '');
          setPhone(d.phone ?? '');
          const r = d.region;
          if (r && typeof r.district === 'string' && typeof r.amphoe === 'string' && typeof r.province === 'string' && Number.isFinite(Number(r.zipcode))) {
            setRegion({ district: r.district, amphoe: r.amphoe, province: r.province, zipcode: Number(r.zipcode) });
            restoredRegion = true;
          }
          restored = true;
        }
      }
    } catch { /* 없으면 그냥 빈 폼 */ }
    if (!invite) return;

    // 초대 미리 채움 — 명단 주소 조각. 지역은 고르기 목록에 **글자까지 같은 줄**이 있을 때만 채운다(§3-b).
    //   임시 보관을 복구했으면 번지 · 골목 · 길은 그 값을 둔다. 지역은 복구 값이 없을 때만 채운다
    //   (주소 검색이 끝나기 전에 연결을 눌러 지역 없이 보관된 경우).
    if (!restored) {
      const parts = splitDetail(invite.addressLine);
      setHouseNo(parts.houseNo); setBuilding(parts.building); setSoi(parts.soi); setRoad(parts.road);
    }
    if (restoredRegion) return;
    let alive = true;
    if (invite.postcode && invite.subdistrict && invite.district && invite.province) {
      import('thai-address-database')
        .then((db) => {
          if (!alive) return;
          const hit = (db.searchAddressByZipcode(invite.postcode) as AddressHit[]).find((h) =>
            h.district === invite.subdistrict && h.amphoe === invite.district &&
            h.province === invite.province && String(h.zipcode) === invite.postcode);
          if (hit) setRegion((cur) => cur ?? hit);
        })
        .catch(() => { /* 못 채우면 원장이 고른다 */ });
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inviteCode]);

  // 초대 모드: 완료 화면으로 바뀌면 초대 화면에 알린다(표지 숨김). 🆕 12/9 딜러 화면도 알린다(문항 임시 저장 지우기).
  useEffect(() => {
    if ((invite || isDealer) && (phase === 'sent' || phase === 'already' || phase === 'review')) onFinished?.();
  }, [invite, isDealer, phase, onFinished]);

  // 초대 모드: 매장 이름은 명단 값으로 고정(서버도 명단 값만 쓴다).
  useEffect(() => { if (invite) setSalon(invite.salon); }, [invite]);

  // 로그인하고 돌아왔으면 토큰이 이미 있다 — 버튼을 다시 누르게 하지 않는다.
  useEffect(() => {
    let alive = true;
    partnerIdTokenSilently().then(({ token, broken }) => {
      if (!alive) return;
      if (token) {
        setIdToken(token);
        partnerIsFriend().then((ok: boolean | null) => { if (alive && ok === false) setNeedFriend(true); });
      }
      if (broken) setLiffBroken(true);
    });
    return () => { alive = false; };
  }, []);

  /**
   * LINE 왕복 주소 — `?apply=1` + 초대 코드(`i`) 또는 공개 유입 표시(`src`).
   * 🚨 코드도 **URL 에 싣는다** — LINE 앱이 다른 브라우저로 돌아와도 따라온다(검수 차단 1).
   */
  const returnPath = useRef('');
  useEffect(() => {
    let extra = '';
    if (invite) {
      extra = `&i=${encodeURIComponent(invite.code)}`;
      // 🆕 11/26 메일 유입 표시도 왕복에 싣는다(다른 브라우저로 돌아와도 남게).
      if (invite.viaEmail) extra += '&src=email';
    } else {
      let s = '';
      try {
        const q = new URLSearchParams(window.location.search);
        s = safeParam(q.get('src'));
        if (s) sessionStorage.setItem(SRC_KEY, JSON.stringify({ round, src: s }));
        else if (q.get('apply') === '1') s = readStoredSrc(round); // LINE 왕복에서 표시만 빠진 경우
        else sessionStorage.removeItem(SRC_KEY); // 표시 없이 새로 들어옴 = 앞 진입의 표시를 버린다
      } catch { /* 못 읽으면 표시 없이 */ }
      setSrc(s);
      if (s) extra = `&src=${encodeURIComponent(s)}`;
    }
    returnPath.current = `${window.location.pathname}?apply=1${extra}`;
    // 🚨 복귀 신호를 **URL 에 싣는다**(아래 자동 스크롤 참조). sessionStorage 로는 못 잡는다.
    setLiffHref(partnerLiffUrl(returnPath.current));
    // 🖥️ PC 는 앱 전환이 성립하지 않아 웹 로그인으로 갈아탄다(liff-partner.ts 주석 참조).
    setIsMobile(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent));
  }, [invite, round]);

  /**
   * LINE 연결에서 돌아오면 **폼까지 자동으로 내려준다.**
   *
   * 🚨 신호를 URL(`?apply=1`)에 싣는다 — sessionStorage 로는 구조적으로 못 잡는다(2026-08-28 재발).
   *    ① LINE 앱은 페이지를 **새 컨텍스트**로 연다 → 버튼 클릭 때 심은 값이 넘어오지 않는다.
   *    ② LINE 이 회차 페이지로 **바로** 열어 주면 `PartnerLiffReturn` 은 이동할 게 없어
   *       `back === pathname` 으로 일찍 빠져나가고, 표시를 심는 줄에 **도달조차 못 한다.**
   *       ⇒ 그래서 "고쳤다는데 여전히 맨 위" 였다.
   *    URL 은 컨텍스트가 바뀌어도, 리다이렉트가 없어도 따라온다.
   *
   * 🚨 폼이 그려진 뒤에 스크롤해야 한다 → `phase`·`idToken` 이 정해질 때마다 다시 시도한다.
   */
  const [wantScroll, setWantScroll] = useState(false);
  useEffect(() => {
    try {
      setWantScroll(new URLSearchParams(window.location.search).get('apply') === '1');
    } catch { /* 못 읽으면 그냥 안 내린다 */ }
  }, []);
  useEffect(() => {
    if (!wantScroll || phase !== 'open') return;
    const timer = setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 250);
    return () => clearTimeout(timer);
  }, [wantScroll, phase, idToken, liffBroken]);

  /** LINE 앱으로 넘어가기 직전에 입력값을 남긴다(같은 브라우저로 돌아오는 경우를 위해). */
  function keepDraft() {
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({
        salon, houseNo, building, soi, road, contact, position, phone, answers, region,
        ...(inviteCode ? { inviteCode } : {}),
      }));
    } catch { /* 보존이 안 돼도 연결은 진행한다 */ }
  }

  /**
   * 붙여넣은 주소를 분해해 아래 칸들을 채운다.
   * 🚨 **채워 넣기만 하고 제출하지 않는다** — 원장이 눈으로 확인·수정하는 것이 마지막 관문이다.
   * 🚨 실패해도 막지 않는다. 영어 주소는 애초에 분해되지 않는다(조용한 오답 방지, `thai-address-paste.ts` 참조).
   */
  useEffect(() => {
    const text = pasted.trim();
    if (text.length < 10) { setPasteState('idle'); return; }
    // 같은 문장을 다시 분해하지 않는다 — 원장이 아래 칸을 손으로 고친 걸 덮어쓰면 안 된다.
    if (parsedRef.current === text) return;

    let alive = true;
    setPasteState('working');
    // 타이핑 중에는 조각난 문장이라 계속 실패한다 → 손을 멈춘 뒤에만 시도한다.
    const timer = setTimeout(async () => {
      const hit = await parsePastedThaiAddress(text);
      if (!alive) return;
      parsedRef.current = text;
      if (!hit) { setPasteState('failed'); return; }
      setHouseNo(hit.houseNo);
      setBuilding(hit.building);
      setSoi(hit.soi);
      setRoad(hit.road);
      setRegion(hit.region);
      setPasteState('filled');
    }, 500);
    return () => { alive = false; clearTimeout(timer); };
  }, [pasted]);

  /** 태국 표기 순서로 조합한다: บ้านเลขที่ → หมู่บ้าน/อาคาร → ซอย → ถนน */
  const addrDetail = [
    houseNo.trim(),
    building.trim(),
    soi.trim() ? `ซอย${soi.trim().replace(/^ซอย\s*/, '')}` : '',
    road.trim() ? `ถนน${road.trim().replace(/^ถนน\s*/, '')}` : '',
  ].filter(Boolean).join(' ');

  const phoneDigits = phone.replace(/\D/g, '');
  const canSubmit =
    !submitting &&
    salon.trim().length > 0 &&
    houseNo.trim().length > 0 &&
    (soi.trim().length > 0 || road.trim().length > 0 || hasMooNumber(houseNo, building)) &&
    region !== null &&
    contact.trim().length > 0 &&
    (POSITIONS as readonly string[]).includes(position) &&
    // 초대 · 딜러 접수는 서버가 LINE 확인을 요구한다 — 연결 전에는 단추를 잠근다.
    (!lineRequired || idToken !== null) &&
    // 🆕 12/9 딜러 필수 문항(1 · 2 · 4 · 5 · 제품 1–3개)이 다 차야 보낸다.
    (!dealer || dealer.ready) &&
    phoneDigits.length >= 9 &&
    consent;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !ORDER_API_BASE) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${ORDER_API_BASE}/trading-partner-apply`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          round,
          salon: salon.trim(),
          // 조합본은 사람이 읽고 택배 라벨에 쓰고, 조각은 기계가 쓴다(주문 폼과 같은 규칙).
          address: region ? formatThaiAddress(addrDetail, region) : '',
          addressLine: addrDetail.trim(),
          subdistrict: region?.district ?? '',
          district: region?.amphoe ?? '',
          province: region?.province ?? '',
          postcode: region ? String(region.zipcode) : '',
          contact: contact.trim(),
          position: position.trim(),
          phone: phone.trim(),
          consent,
          // 있으면 서버가 LINE 에 검증시켜 userId 를 얻는다. 없어도 접수는 된다.
          idToken,
          // 문항이 있는 회차만 보낸다(undefined 는 JSON 에서 빠진다 → 다른 회차 요청은 종전과 같다).
          answers: questions?.length ? answers : undefined,
          // 🆕 초대 코드(서버가 명단으로 매장 · 회차를 정한다) / 공개 유입 표시. 없으면 JSON 에서 빠진다.
          invite: invite ? invite.code : undefined,
          // 🆕 11/26 초대 = 메일로 들어온 경우만 `email`(서버 스위치가 꺼져 있으면 `ช่องทาง` 은 지금 그대로) · 공개 = 종전 그대로.
          src: invite ? (invite.viaEmail ? 'email' : undefined) : src ? src : undefined,
          // 🆕 12/9 딜러 문항 묶음(§10-1). 미용실 회차는 JSON 에서 빠진다.
          dealer: dealer ? dealer.payload : undefined,
          website: honeypot.current?.value ?? '',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.ok) {
        // 제출 완료 = 이번 회차의 유입 표시도 끝(다음 신청에 붙지 않게 · 결함 2).
        try { sessionStorage.removeItem(draftKey); sessionStorage.removeItem(SRC_KEY); } catch { /* 무시 */ }
        setPhase(body.needsReview ? 'review' : body.alreadyApplied ? 'already' : 'sent');
        return;
      }
      if (body.error === 'full' || body.error === 'closed') { setPhase('closed'); return; }
      if (body.error === 'line_required') {
        // 서버가 LINE 확인을 못 했다 → 연결부터 다시(입력값은 임시 보관).
        keepDraft();
        setIdToken(null);
        setError('กรุณาเชื่อมต่อ LINE อีกครั้งค่ะ');
        return;
      }
      setError(
        body.error === 'invite_invalid' || body.error === 'invite_round_mismatch'
          ? 'ลิงก์ไม่ถูกต้องค่ะ'
          : body.error === 'bad_address'
          ? 'กรุณาเลือกตำบล/แขวง จากรายการค่ะ'
          : body.error === 'bad_phone'
            ? 'กรุณาตรวจสอบเบอร์โทรอีกครั้งค่ะ'
            : body.error === 'missing_fields'
              ? 'กรุณากรอกข้อมูลให้ครบค่ะ'
              : 'ส่งไม่สำเร็จ กรุณาลองอีกครั้ง หรือทักมาทาง LINE ค่ะ',
      );
    } catch {
      setError('ส่งไม่สำเร็จ กรุณาลองอีกครั้ง หรือทักมาทาง LINE ค่ะ');
    } finally {
      // 실패했으면 다시 누를 수 있어야 한다.
      setSubmitting(false);
    }
  }

  // ✅ 새로 제출한 경우(`sent`)만 2초 뒤 LINE 앱 창을 닫는다(LINE 밖 브라우저는 그대로).
  //    `already`(이미 신청함)는 닫지 않는다 — 무엇을 봤는지 읽을 수 있게 둔다.
  //    🚨 이 훅은 아래 조기 return 들보다 위에 있어야 한다(훅 순서 고정).
  //    🆕 초대 모드는 닫지 않는다 — 완료 화면의 "이 LINE 으로 문의 · 주문" 한 줄을 읽을 수 있게.
  //  🆕 12/9 딜러 화면은 초대 코드가 있어도 공개 신청과 같게 닫는다(완료 문구가 공개 신청 문구).
  useEffect(() => {
    if (phase !== 'sent' || inviteWording) return;
    return closePartnerWindowSoon(2000);
  }, [phase, inviteWording]);

  if (phase === 'checking') {
    return <p className="text-center text-sm text-brand-gold">กำลังตรวจสอบ…</p>;
  }

  if (phase === 'closed') {
    return (
      <div className="mx-auto max-w-md text-center">
        <p className="text-sm leading-relaxed text-brand-white">
          ขณะนี้การรับสมัครทดลองใช้รอบนี้ปิดรับแล้วค่ะ
          <br />
          ขอบคุณทุกร้านที่ให้ความสนใจค่ะ
        </p>
        <a href={lineUrl} className="mt-7 inline-block text-[13px] text-brand-gold underline underline-offset-4">
          สอบถามเพิ่มเติมทาง LINE
        </a>
      </div>
    );
  }

  if (inviteWording && (phase === 'sent' || phase === 'already' || phase === 'review')) {
    return (
      <div className="mx-auto max-w-md text-center">
        {phase === 'review' ? (
          <p className="text-base font-semibold leading-relaxed text-brand-white">
            ได้รับข้อมูลแล้วค่ะ ทีมงานจะตรวจสอบแล้วแจ้งทาง LINE ค่ะ
          </p>
        ) : (
          <>
            <p className="text-base font-semibold text-brand-white">ยืนยันที่อยู่เรียบร้อยแล้วค่ะ</p>
            <p className="mt-4 text-sm leading-relaxed text-brand-gold">จะแจ้งเลขพัสดุทาง LINE ค่ะ</p>
          </>
        )}
        <p className="mt-6 border-t border-brand-dark pt-5 text-[13px] leading-relaxed text-brand-white">
          หลังจากนี้ สอบถามหรือสั่งซื้อได้ที่ LINE 57TB Partner นี้เลยค่ะ
        </p>
      </div>
    );
  }

  if (phase === 'sent' || phase === 'already' || phase === 'review') {
    return (
      <div className="mx-auto max-w-md text-center">
        <p className="text-base font-semibold text-brand-white">
          {phase === 'already' ? 'ร้านของคุณสมัครไว้แล้วค่ะ' : 'ได้รับใบสมัครแล้วค่ะ'}
        </p>
        {/* 🚨 기간·전화를 약속하지 않는다 — 10곳 선발이라 못 받는 매장이 생기고,
            LINE 이 연결돼 있으면 결과는 LINE 으로 간다(2026-08-28 대표님 지적). */}
        <p className="mt-4 text-sm leading-relaxed text-brand-gold">
          ทีมงานจะตรวจสอบข้อมูลร้าน
          <br />
          ร้านที่ได้รับเลือก จะได้รับการติดต่อทาง LINE
          <br />
          พร้อมแจ้งเลขพัสดุเมื่อจัดส่งค่ะ
        </p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} className="mx-auto max-w-md space-y-5 text-left">
      {/* 봇 덫 — 사람에게는 보이지 않는다. 채워져 오면 서버가 조용히 버린다. */}
      <input
        ref={honeypot}
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute left-[-9999px] h-0 w-0 opacity-0"
      />

      {/* 🚨 LINE 연결은 **폼 맨 위**에 둔다. 로그인은 페이지를 통째로 떠나므로,
          아직 아무것도 입력하지 않은 이 자리에서 눌러야 잃을 게 없다.
          🚫 필수로 막지 않는다 — 막으면 LINE 에 문제가 있는 원장의 신청 자체를 잃는다. */}
      {/* 연결 전이면 여기서 끝난다 — 아래 입력칸은 렌더하지 않는다. */}
      {/* 🆕 초대 모드 · 연결 전 = 미리 채운 주소를 읽기만(§3-c-1 — 입력은 연결 뒤). */}
      {/* 🆕 11/26 주소 없는 초대 줄은 주소 칸을 숨기고 오류 문구만(연결 다시 안내 등)을 둔다(28번 설계 §10-7). */}
      {/* 🆕 12/9 딜러(공개 주소)도 연결 전에는 입력칸이 없다 → 오류(LINE 다시 연결 등)를 여기서 보인다. */}
      {lineRequired && !idToken && ((invite && inviteHasAddress(invite)) || error) && (
        <div>
          {invite && inviteHasAddress(invite) && (
            <>
              <p className={LABEL}>ที่อยู่ร้าน</p>
              <p className="mt-2 rounded-lg border border-brand-dark bg-brand-card px-4 py-3 text-[14px] leading-relaxed text-brand-white">
                {region ? formatThaiAddress(addrDetail, region) : addrDetail || '—'}
              </p>
            </>
          )}
          {error && <p className="mt-3 text-[13px] leading-relaxed text-red-700">{error}</p>}
        </div>
      )}

      {/* 초대 모드인데 LINE 연결 수단이 없다(환경값 없음) → 직접 연락 안내만. 폼은 열지 않는다(서버가 LINE 확인을 요구). */}
      {lineRequired && !liffHref && (
        <p className="text-center text-[12px] leading-relaxed text-brand-gold">
          เชื่อมต่อไม่ได้ใช่ไหมคะ{' '}
          <a href={lineUrl} className="text-brand-white underline underline-offset-4">ติดต่อทาง LINE โดยตรง</a>{' '}
          ได้เลยค่ะ
        </p>
      )}

      {liffHref && (
        <div className="rounded-xl bg-brand-card p-5">
          {idToken ? (
            <p className="text-[13px] font-medium text-brand-white">
              ✓ เชื่อมต่อ LINE เรียบร้อยแล้ว
            </p>
          ) : (
            <>
              {/* 초대 모드는 "신청 결과" 문구를 쓰지 않는다(신청이 아니라 받을 곳 확인 · §1). */}
              {!inviteWording && (
              <p className="text-[13px] leading-relaxed text-brand-white">
                เชื่อมต่อ LINE เพื่อรับแจ้งผลการสมัคร สถานะจัดส่ง
                <br />
                และวิธีใช้สำหรับช่าง
              </p>
              )}
              {/* 🚨 모바일은 버튼이 아니라 **링크**다 — LIFF 주소를 열어야 LINE 앱으로 전환된다.
                  🖥️ PC 는 그 주소가 로그인 없이 그냥 되돌아온다(2026-08-29 실측) → 웹 로그인을 연다. */}
              <a
                href={liffHref}
                onClick={(e) => {
                  keepDraft();
                  if (isMobile === false) {
                    e.preventDefault();
                    void startPartnerDesktopLogin(returnPath.current || `${window.location.pathname}?apply=1`)
                      .catch(() => { window.location.href = liffHref; }); // 실패 시 원래 링크로
                  }
                }}
                className={`${inviteWording ? '' : 'mt-4 '}block w-full rounded-full border border-brand-gold/45 px-6 py-3 text-center
                           text-[13px] font-semibold text-brand-white transition hover:opacity-80
                           active:scale-[0.98]`}
              >
                เชื่อมต่อ LINE
              </a>
              {!inviteWording && (
              <p className="mt-3 text-[12px] leading-relaxed text-brand-gold">
                {REQUIRE_LINE
                  ? 'เชื่อมต่อแล้วจะเห็นแบบฟอร์มสมัครค่ะ'
                  : 'ไม่เชื่อมต่อก็สมัครได้ แต่เราจะติดต่อกลับทางโทรศัพท์แทนค่ะ'}
              </p>
              )}

              {/* 연결이 안 되는 드문 경우(사내망 차단·구형 브라우저)의 탈출구.
                  🚫 "PC 는 불편하다"는 이유가 아니다 — PC 도 LINE 로그인은 정상이다. */}
              {REQUIRE_LINE && (
                <p className="mt-4 border-t border-brand-dark pt-4 text-[12px] leading-relaxed text-brand-gold">
                  เชื่อมต่อไม่ได้ใช่ไหมคะ{' '}
                  <a href={lineUrl} className="text-brand-white underline underline-offset-4">
                    ติดต่อทาง LINE โดยตรง
                  </a>{' '}
                  ได้เลยค่ะ
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* 초대 모드는 LINE 확인이 필수라 연결 전에는 입력칸을 열지 않는다(LIFF 고장이어도 · 서버가 401). */}
      {/* 🆕 12/9 딜러도 같다(공개 주소에서도 LINE 필수 · 서버가 401). */}
      {(lineRequired ? !idToken : REQUIRE_LINE && liffHref && !idToken && !liffBroken) ? null : (
      <>
      <div>
        <label className={LABEL} htmlFor="tf-salon">{dealer ? dealer.salonLabel : 'ชื่อร้าน'}</label>
        {invite ? (
          // 매장 이름은 명단 값 고정(수정 불가 · 서버도 명단 값만 쓴다).
          <p id="tf-salon" className="mt-2 rounded-lg border border-brand-dark bg-brand-card px-4 py-3 text-[15px] text-brand-white">
            {invite.salon}
          </p>
        ) : (
        <input
          id="tf-salon" className={`${FIELD} mt-2`} value={salon} maxLength={100}
          onChange={(e) => setSalon(e.target.value)}
          placeholder="ชื่อตามหน้าร้าน" required
        />
        )}
      </div>

      <div>
        <label className={LABEL}>ที่อยู่ร้าน</label>

        {/*
          붙여넣기 한 방 — 원장은 주소를 이미 폰에 갖고 있다. 칸마다 옮겨 적게 하지 않는다.
          🚨 채워 넣기만 하고 제출은 안 한다. 영어 주소는 분해되지 않는다(조용한 오답 방지).
        */}
        {/* 초대 모드는 주소가 이미 채워져 있어 붙여넣기 칸을 두지 않는다(휴대폰 한 장). */}
        {/* 🆕 11/26 주소 없는 초대(실제 매장 줄)는 공개 화면과 같은 입력 방식 — 붙여넣기 칸을 둔다. */}
        {(!invite || !inviteHasAddress(invite)) && (
        <div className="mt-2 rounded-lg border border-dashed border-brand-gold/45 bg-brand-black/25 p-3">
          <p className="text-[12px] leading-relaxed text-brand-gold">
            มีที่อยู่ร้านอยู่แล้วใช่ไหมคะ
            <br />
            วางทั้งก้อนตรงนี้ ระบบจะแยกช่องให้เองค่ะ
          </p>
          <textarea
            className={`${FIELD} mt-2 resize-none`}
            maxLength={400}
            onChange={(e) => setPasted(e.target.value)}
            placeholder="217/2-3 ถนนสุขุมวิท 21 แขวงคลองเตยเหนือ เขตวัฒนา กรุงเทพมหานคร 10110"
            rows={3}
            value={pasted}
          />
          {pasteState === 'working' && (
            <p className="mt-2 text-[12px] text-brand-gray-light">กำลังแยกที่อยู่…</p>
          )}
          {pasteState === 'filled' && (
            <p className="mt-2 text-[12px] leading-relaxed text-brand-gold">
              แยกให้แล้วค่ะ รบกวนตรวจด้านล่างอีกครั้งนะคะ
            </p>
          )}
          {pasteState === 'failed' && (
            <p className="mt-2 text-[12px] leading-relaxed text-brand-gray-light">
              อ่านไม่ออกค่ะ กรอกทีละช่องด้านล่างได้เลยนะคะ
              <br />
              (รองรับที่อยู่ภาษาไทยที่มีรหัสไปรษณีย์)
            </p>
          )}
        </div>
        )}

        {/* 🚨 칸을 쪼갠다 — 한 칸이면 번지만 적고 끝낸다. 소이·도로가 없으면 기사가 못 찾는다. */}
        <input
          className={`${FIELD} mt-2`} value={houseNo} maxLength={40}
          onChange={(e) => setHouseNo(e.target.value)}
          placeholder="บ้านเลขที่ (เช่น 217/2-3)" required
        />
        <input
          className={`${FIELD} mt-2`} value={building} maxLength={80}
          onChange={(e) => setBuilding(e.target.value)}
          placeholder="หมู่ / หมู่บ้าน / อาคาร / ชั้น (ถ้ามี)"
        />
        {/*
          🚨 ซอย·ถนน 을 가로 2칸으로 두지 않는다 (2026-08-28 실렌더에서 잡음).
             방콕 소이명은 길다 — `ซอย… ซอย…` 형태가 절반 폭에서 잘려 안 보인다.
             붙여넣기로 자동 채운 값을 **원장이 눈으로 확인**해야 하는데, 안 보이면 확인이 성립하지 않는다.
        */}
        {/*
          🚨 라벨을 placeholder 로만 두지 않는다 — 값이 채워지는 순간 사라져
             "이 칸이 ซอย 인지 ถนน 인지" 를 알 수 없다. 붙여넣기로 자동으로 채워지는 칸이라 더 그렇다.
             ⇒ 칸 왼쪽에 **항상 보이는 고정 라벨**을 붙인다(태국 폼 관례).
        */}
        <div className="relative mt-2">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[14px] text-brand-gold">ซอย</span>
          <input
            className={`${FIELD} pl-[58px]`} value={soi} maxLength={60}
            onChange={(e) => setSoi(e.target.value)}
            placeholder="สุขุมวิท 21"
          />
        </div>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[14px] text-brand-gold">ถนน</span>
          <input
            className={`${FIELD} pl-[58px]`} value={road} maxLength={60}
            onChange={(e) => setRoad(e.target.value)}
            placeholder="สุขุมวิท"
          />
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-brand-gold">
          กรอก ซอย หรือ ถนน อย่างน้อยหนึ่งช่อง เพื่อให้ขนส่งหาร้านเจอค่ะ ถ้าไม่มีซอยและถนน ใส่ หมู่ (เช่น หมู่ 4) ในช่องด้านบนได้ค่ะ
        </p>

        <div className="mt-3">
          <ThaiAddressField
            detail={addrDetail}
            onDetailChange={() => {}}
            selected={region}
            onSelect={setRegion}
            fieldClass={FIELD}
            hideDetail
          />
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-brand-gold">
          พิมพ์ชื่อตำบล/แขวง หรือรหัสไปรษณีย์ แล้วเลือกจากรายการค่ะ
        </p>
      </div>

      <div>
        <label className={LABEL} htmlFor="tf-contact">{inviteWording ? 'ชื่อผู้รับ' : 'ชื่อผู้ติดต่อ'}</label>
        <input
          id="tf-contact" className={`${FIELD} mt-2`} value={contact} maxLength={60}
          onChange={(e) => setContact(e.target.value)} required
        />
      </div>

      {/* 🆕 11/26 직책 = 단추 3개(초대 · 공개 공통 · 필수). 값은 태국어 문자열 그대로 `position` 으로 간다. */}
      <div>
        <p className={LABEL} id="tf-position">ตำแหน่ง</p>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-labelledby="tf-position">
          {POSITIONS.map((p) => {
            const on = position === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPosition(p)}
                className={`rounded-full border px-4 py-2 text-[13px] transition active:scale-[0.97] ${
                  on
                    ? 'border-brand-gold bg-brand-gold font-semibold text-brand-black'
                    : 'border-brand-dark bg-brand-card text-brand-white hover:border-brand-gold/60'
                }`}
              >
                {on ? '✓ ' : ''}{p}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className={LABEL} htmlFor="tf-phone">เบอร์โทรติดต่อ</label>
        <input
          id="tf-phone" className={`${FIELD} mt-2`} value={phone} type="tel" inputMode="tel" maxLength={30}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="08X-XXX-XXXX" required
        />
      </div>

      {/* 🆕 12/9 딜러 문항(1–6) — 딜러 화면만. */}
      {dealer?.fields}

      {questions && questions.length > 0 && (
        <fieldset className="space-y-5 rounded-xl border border-brand-dark p-4">
          <legend className="px-1 text-[13px] font-medium text-brand-white">
            ข้อมูลเพิ่มเติม <span className="text-brand-gold">(ไม่บังคับ)</span>
          </legend>
          {questions.map((q) => (
            <div key={q.key}>
              <p className={LABEL} id={`tf-q-${q.key}`}>{q.label}</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={`tf-q-${q.key}`}>
                {q.options.map((o) => {
                  const on = answers[q.key] === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setAnswers((a) => ({ ...a, [q.key]: on ? '' : o.value }))}
                      className={`rounded-full border px-4 py-2 text-[13px] transition active:scale-[0.97] ${
                        on
                          ? 'border-brand-gold bg-brand-gold font-semibold text-brand-black'
                          : 'border-brand-dark bg-brand-card text-brand-white hover:border-brand-gold/60'
                      }`}
                    >
                      {on ? '✓ ' : ''}{o.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </fieldset>
      )}

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-brand-gold"
        />
        <span className="text-[12px] leading-relaxed text-brand-gold">
          ยินยอมให้ 57 Total Beauty ใช้ข้อมูลนี้เพื่อติดต่อกลับและจัดส่งสินค้าตัวอย่างเท่านั้น
        </span>
      </label>

      {/* 🚨 로그인은 됐는데 친구가 아닌 예외 — 여기서 바로 해결한다. 따로 링크를 보내지 않는다. */}
      {needFriend && (
        <div className="rounded-xl bg-brand-card p-5">
          <p className="text-[13px] leading-relaxed text-brand-white">
            อีกขั้นเดียวค่ะ — เพิ่มเพื่อน 57TB Partner
            <br />
            <span className="text-brand-gold">เพื่อรับแจ้งผลการสมัครและสถานะจัดส่ง</span>
          </p>
          <a
            href="https://line.me/R/ti/p/@347jyzxd"
            className="mt-4 block w-full rounded-full border border-brand-gold/45 px-6 py-3 text-center
                       text-[13px] font-semibold text-brand-white transition hover:opacity-80 active:scale-[0.98]"
          >
            เพิ่มเพื่อน
          </a>
        </div>
      )}

      {error && <p className="text-[13px] leading-relaxed text-red-700">{error}</p>}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full rounded-full bg-brand-gold px-9 py-3.5 text-sm font-semibold text-brand-black transition
                   hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {submitting ? 'กำลังส่ง…' : inviteWording ? 'ยืนยันที่อยู่' : 'ส่งใบสมัคร'}
      </button>
      </>
      )}
    </form>
  );
}
