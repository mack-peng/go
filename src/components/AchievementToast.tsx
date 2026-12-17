import { useEffect } from 'react';
import type { AchievementDef } from '../types';

export const AchievementToast = ({ achievement, onClose }: { achievement: AchievementDef; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [achievement.id, onClose]);

  return (
    <button type="button" onClick={onClose} className="fixed left-1/2 top-5 z-[60] w-[350px] max-w-[calc(100vw-32px)] -translate-x-1/2 text-left" aria-label="关闭成就提示">
      <div className="fade-in relative rounded-3xl border-[3px] border-[#d9a441] bg-[#fcf6ea] p-4 shadow-[0_0_24px_rgba(217,164,65,0.55)]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#d9a441] bg-[#5c4033] text-lg font-black text-[#d9a441]">{achievement.glyph}</div>
          <div className="min-w-0">
            <div className="inline-flex rounded-full bg-[#d9a441] px-2 py-0.5 text-[9px] font-black text-[#5c4033]">成就解锁</div>
            <div className="mt-0.5 text-lg font-black text-[#5c4033]">{achievement.name}</div>
            <div className="text-[11px] text-[#8c6b38]">{achievement.description}</div>
          </div>
        </div>
        <div className="mt-1.5 text-[10px] text-[#8c6b38]">点按或 5 秒后自动关闭</div>
      </div>
    </button>
  );
};
