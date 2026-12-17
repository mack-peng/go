import { useState } from 'react';
import type { AchievementDef, ProfileData } from '../types';

interface ProfileModalProps {
  open: boolean;
  profile: ProfileData;
  achievements: AchievementDef[];
  totalLevels: number;
  onClose: () => void;
  onShareReport: () => void;
}

export const ProfileModal = ({ open, profile, achievements, totalLevels, onClose, onShareReport }: ProfileModalProps) => {
  const [copied, setCopied] = useState(false);
  if (!open) return null;
  const winRate = profile.games > 0 ? Math.round((profile.wins / profile.games) * 100) : 0;
  const unlocked = new Set(profile.unlocked);
  const copyReport = async () => {
    if (!profile.lastReport) return;
    try {
      await navigator.clipboard.writeText(profile.lastReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
      <div className="fade-in flex max-h-[92vh] w-full max-w-[400px] flex-col overflow-hidden rounded-3xl border-4 border-[#cba367] bg-[#f7e7ce] shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3">
          <button type="button" onClick={onClose} aria-label="返回" className="btn-retro flex h-9 w-9 items-center justify-center rounded-xl border-[#cba367] bg-[#fcf6ea] text-lg font-bold text-[#5c4033]">‹</button>
          <h2 className="text-base font-black text-[#5c4033]">战绩与成就</h2>
          <span className="w-9" />
        </div>
        <div className="custom-scrollbar flex-1 overflow-y-auto px-4 pb-5">
          <div className="rounded-[22px] border-b-4 border-[#5c4033] bg-[#5d4037] p-4 text-[#fcf6ea]">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#fcf6ea]">
                <svg viewBox="0 0 48 48" className="h-10 w-10">
                  <circle cx="24" cy="24" r="22" fill="#2a2a2a" />
                  <circle cx="16" cy="22" r="1.6" fill="#fcf6ea" />
                  <circle cx="32" cy="22" r="1.6" fill="#fcf6ea" />
                  <path d="M17 29 Q24 35 31 29" fill="none" stroke="#fcf6ea" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </div>
              <div>
                <div className="text-lg font-black">本地棋手</div>
                <div className="text-[11px] opacity-75">战绩只保存在这台设备</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 text-center">
              <div>
                <div className="text-xl font-black">{profile.games}</div>
                <div className="text-[10px] opacity-75">对局</div>
              </div>
              <div>
                <div className="text-xl font-black">{winRate}%</div>
                <div className="text-[10px] opacity-75">胜率</div>
              </div>
              <div>
                <div className="text-xl font-black">{profile.bestStreak}</div>
                <div className="text-[10px] opacity-75">最高连胜</div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <h3 className="text-sm font-black text-[#5c4033]">成就徽章</h3>
            <span className="text-[11px] font-bold text-[#8c6b38]">{profile.unlocked.length} / {achievements.length} 已解锁</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {achievements.map((ach) => {
              const done = unlocked.has(ach.id);
              return (
                <div key={ach.id} className={`relative rounded-2xl border-2 p-2.5 ${done ? 'border-[#d9a441] bg-[#f7e7ce]' : 'border-[#cba367] bg-[#fcf6ea] opacity-70'}`}>
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full border ${done ? 'border-[#d9a441] bg-[#5c4033] text-[#d9a441]' : 'border-[#cba367] bg-[#e6d5b8] text-[#8c6b38]'}`}>
                    <span className="text-xs font-black">{done ? ach.glyph : '锁'}</span>
                  </div>
                  {done && <span className="absolute right-2 top-1.5 text-[10px] font-black text-[#7fa97a]">✓</span>}
                  <div className={`mt-1.5 text-xs font-black ${done ? 'text-[#5c4033]' : 'text-[#8c6b38]'}`}>{ach.name}</div>
                  <div className="text-[10px] text-[#8c6b38]">{ach.description}</div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl border-2 border-[#d9a441] bg-[#f7e7ce] px-3 py-2">
            <div className="text-xs font-black text-[#5c4033]">死活小关卡</div>
            <div className="text-[11px] font-bold text-[#8c6b38]">{profile.tsumegoCompleted.length} / {totalLevels} 已通关</div>
          </div>

          <h3 className="mt-4 text-sm font-black text-[#5c4033]">最近战报</h3>
          <div className="mt-2 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] p-3">
            <p className="text-xs font-bold leading-5 text-[#5c4033]">{profile.lastReport ?? '还没有战报，先来一局吧。'}</p>
            {profile.lastReport && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={copyReport} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">{copied ? '已复制' : '复制战报'}</button>
                <button type="button" onClick={onShareReport} className="btn-retro h-11 rounded-xl border-[#b89355] bg-[#e3c086] text-xs font-black text-[#5c4033]">分享战绩</button>
              </div>
            )}
          </div>
          <p className="mt-4 text-center text-[10px] text-[#8c6b38]">本地数据 · 不上传云端 · 无需登录</p>
        </div>
      </div>
    </div>
  );
};
