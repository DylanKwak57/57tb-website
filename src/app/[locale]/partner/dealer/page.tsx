/**
 * 딜러 전용 신청 화면 — `/th/partner/dealer` · `?i=<코드>` = 업체별 전용 링크 · 태국어 전용 · unlisted (2026-12-09 대표님 "이대로 만들기")
 *
 * 설계 정본: ~/Projects/57TB/57 CEO/57 Shopee 유통/dealer-targets/39-딜러-신청화면-전이표-2026-12-09.md
 *   §2 문항 표 · §9-1 화면 · §10(검수 반영 — 우선) · §10-1 화면 ↔ 서버 약속
 * 모양 정본: 같은 폴더 `39-시안/dealer-form.html`(3판) · `compare.png` · `q6-crop.png`
 *
 * 🚨 미용실 신청 폼(`TrialForm`)을 그대로 쓰고 딜러 문항(`DealerQuestions`)만 끼운다 — 미용실 화면의 동작은 바뀌지 않는다.
 * 🚨 반영 순서(§10): 노션 칸 → 서버 · 루미 · 택배번호 작업 · 설문 규칙 → 이 화면 공개. 서버가 먼저 끝나 있어야 한다.
 * 🚨 가격 · 공급가를 쓰지 않는다. 검색 노출 막음(파트너 layout 도 건다 — 미용실 · 초대 화면과 같게 여기서도 명시).
 * ℹ️ 주소 끝 값(`?i=`)은 정적 내보내기라 브라우저에서 읽는다 → 본문은 클라이언트 부품(`DealerView`).
 */
import type { Metadata } from 'next';
import DealerView from '@/components/partner/DealerView';

export const metadata: Metadata = {
  title: 'สมัครทดลองผลิตภัณฑ์ Bellista | 57 Total Beauty',
  robots: { index: false, follow: false },
};

export default function PartnerDealerPage() {
  return (
    <main className="min-h-screen bg-brand-black text-brand-white">
      <DealerView />
    </main>
  );
}
