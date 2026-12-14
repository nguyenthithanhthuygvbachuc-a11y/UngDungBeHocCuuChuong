import { useState } from 'react';
import { Award } from 'lucide-react';
import { ASSET_PATHS } from '../utils/mathEngine';

interface RolePortalViewProps {
  classDisplayName: string;
  activeSchoolYear: string;
}

export function RolePortalView({
  classDisplayName,
  activeSchoolYear,
}: RolePortalViewProps) {
  const [heroErr, setHeroErr] = useState(false);

  return (
    <section className="max-w-4xl mx-auto py-6 sm:py-10 text-center space-y-8">
      <div className="space-y-3 max-w-2xl mx-auto">
        <p className="text-sm font-semibold text-sky-700">
          {classDisplayName} · Năm học {activeSchoolYear}
        </p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
          Mỗi ngày 5 phút vui học Toán — Thuộc nhanh bảng nhân, chia 2–9
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          Học vui như chơi game · Gia đình đồng hành · Tích sao rinh huy chương mỗi ngày.
        </p>
      </div>

      <div className="rounded-3xl overflow-hidden border border-slate-200 bg-sky-50 max-w-3xl mx-auto aspect-[16/9]">
        {!heroErr ? (
          <img
            src={ASSET_PATHS.hero}
            alt="Hình minh họa học sinh lớp 3 vui học bảng nhân chia và nhận sao thưởng"
            referrerPolicy="no-referrer"
            onError={() => setHeroErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-sky-50 to-amber-50">
            <Award className="w-14 h-14 text-amber-500 mb-3" />
            <div className="text-lg font-bold text-slate-900">
              Toán Vui Lớp 3 — Bảng nhân & chia 2–9
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
