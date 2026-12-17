import { TSUMEGO_RAW } from '../data/tsumego';

interface TsumegoHubProps {
  completed: string[];
  onSelect: (index: number) => void;
  onClose: () => void;
}

export const TsumegoHub = ({ completed, onSelect, onClose }: TsumegoHubProps) => {
  const total = TSUMEGO_RAW.length;
  const doneSet = new Set(completed);
  const doneCount = completed.length;
  const firstNotDone = TSUMEGO_RAW.findIndex((l) => !doneSet.has(l.id));
  const progress = total > 0 ? (doneCount / total) * 230 : 0;
  const achProgress = Math.min(completionRatio(doneCount), 230);
  const currentIndex = firstNotDone === -1 ? -1 : firstNotDone;

  const isUnlocked = (i: number) => i === 0 || doneSet.has(TSUMEGO_RAW[i - 1].id);

  return (
    <div className="relative min-h-screen w-full bg-[#f7e7ce] text-[#5c4033]">
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col px-4 pb-8 pt-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onClose} aria-label="返回" className="btn-retro flex h-10 w-10 items-center justify-center rounded-xl border-[#cba367] bg-[#fcf6ea] text-xl font-black text-[#5c4033]">‹</button>
          <h1 className="text-[15px] font-black">死活小关卡</h1>
          <span className="w-10" />
        </div>

        <div className="mt-2 rounded-[22px] border-2 border-[#e3c086] bg-[#fcf6ea] p-4">
          <div className="text-base font-black">死活练习</div>
          <div className="mt-1 text-[10.5px] text-[#8c6b38]">9 路精选 · 8 道 · 执黑/执白交替</div>
          <div className="mt-3 flex items-center justify-between text-[11px] font-bold">
            <span>已通关 {doneCount} / {total}</span>
            <span className="text-[#8c6b38]">{doneCount} / {total}</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full border border-[#cba367] bg-[#e6d5b8]">
            <div className="h-full rounded-full bg-[#7fa97a] transition-all" style={{ width: `${progress}px` }} />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {TSUMEGO_RAW.map((level, i) => {
            const done = doneSet.has(level.id);
            const unlocked = isUnlocked(i);
            const current = i === currentIndex;
            const state = done ? 'done' : current ? 'current' : unlocked ? 'open' : 'locked';
            return (
              <button
                key={level.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelect(i)}
                className={`relative h-[68px] rounded-2xl border-2 px-3 text-left transition-transform active:scale-[0.98] disabled:cursor-not-allowed ${
                  state === 'done'
                    ? 'border-[#7fa97a] bg-[#f7e7ce]'
                    : state === 'current'
                      ? 'border-[#5c4033] bg-[#fcf6ea] shadow-md'
                      : state === 'open'
                        ? 'border-[#cba367] bg-[#fcf6ea]'
                        : 'border-[#cba367] bg-[#fcf6ea] opacity-60'
                }`}
              >
                <div className={`text-[13px] font-black ${state === 'locked' ? 'text-[#8c6b38]' : 'text-[#5c4033]'}`}>第 {i + 1} 关</div>
                <div className={`mt-1 text-[10px] ${state === 'done' ? 'text-[#7fa97a]' : 'text-[#8c6b38]'}`}>
                  {state === 'done' ? '已完成' : state === 'current' ? '当前关卡' : state === 'open' ? '可挑战' : '未解锁'}
                </div>
                <span
                  className={`absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-black ${
                    state === 'done'
                      ? 'border-[#fcf6ea] bg-[#7fa97a] text-white'
                      : state === 'current'
                        ? 'border-white bg-[#d9a441] text-white'
                        : 'border-[#cba367] bg-[#e6d5b8] text-[#8c6b38]'
                  }`}
                >
                  {state === 'done' ? '✓' : state === 'current' ? '▶' : state === 'open' ? '·' : '锁'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-[18px] border-2 border-[#e3c086] bg-[#fcf6ea] px-3 py-3">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#cba367] bg-[#fcf6ea]">
              <svg viewBox="0 0 32 32" className="h-6 w-6">
                <circle cx="16" cy="16" r="14" fill="#f5f0e6" stroke="#d8cbb6" />
                <circle cx="11" cy="15" r="1.4" fill="#3d2b1f" />
                <circle cx="21" cy="15" r="1.4" fill="#3d2b1f" />
                <path d="M11 21 Q16 24 21 21" fill="none" stroke="#3d2b1f" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="text-xs font-black">小提示</div>
              <div className="mt-0.5 text-[10.5px] leading-4 text-[#8c6b38]">每关通过后自动解锁下一关，进度保存在本机；返回列表可随时继续。</div>
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-[18px] border-2 border-[#d9a441] bg-[#f7e7ce] px-3 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#d9a441] bg-[#5c4033] text-sm font-black text-[#d9a441]">★</div>
            <div>
              <div className="text-xs font-black">成就联动 · 死活初通</div>
              <div className="text-[10.5px] text-[#8c6b38]">完成 3 道死活题（当前 {Math.min(doneCount, 3)} / 3）</div>
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e6d5b8]">
            <div className="h-full rounded-full bg-[#d9a441]" style={{ width: `${achProgress}px` }} />
          </div>
        </div>

        <p className="mt-5 text-center text-[10px] text-[#8c6b38]">全部为原项目 9 路精选 · 无需联网</p>
      </div>
    </div>
  );
};

function completionRatio(done: number) {
  return (Math.min(done, 3) / 3) * 230;
}
