import { CURRENT_VERSION } from '../utils/constants';

interface StartScreenProps {
  onStartPvP: () => void;
  onStartAI: () => void;
  onOpenSGF: () => void;
  onOpenTsumego: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

const Mascot = ({ color }: { color: 'black' | 'white' }) => {
  const isBlack = color === 'black';
  return (
    <svg viewBox="0 0 88 88" className="mascot-float h-[86px] w-[86px] drop-shadow-md">
      <circle cx="44" cy="44" r="42" fill={isBlack ? '#2a2a2a' : '#f5f0e6'} stroke={isBlack ? '#111' : '#d8cbb6'} strokeWidth="2" />
      <ellipse cx="30" cy="30" rx="12" ry="7" fill="#fff" opacity={isBlack ? 0.16 : 0.85} />
      <circle cx="32" cy="42" r="4.5" fill={isBlack ? '#fcf6ea' : '#3d2b1f'} />
      <circle cx="56" cy="42" r="4.5" fill={isBlack ? '#fcf6ea' : '#3d2b1f'} />
      <path d="M32 54 Q44 64 56 54" fill="none" stroke={isBlack ? '#fcf6ea' : '#3d2b1f'} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
};

export const StartScreen = ({ onStartPvP, onStartAI, onOpenSGF, onOpenTsumego, onOpenProfile, onOpenSettings, onOpenAbout }: StartScreenProps) => (
  <div className="relative flex min-h-full w-full justify-center overflow-hidden bg-[#f7e7ce]">
    <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#e3c086] opacity-30" />
    <div className="relative flex w-full max-w-[430px] flex-col px-6 pb-6 pt-5">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onOpenSettings} aria-label="设置" className="btn-retro flex h-11 w-11 items-center justify-center rounded-2xl border-[#cba367] bg-[#fcf6ea] text-sm font-black text-[#5c4033]">设</button>
        <div className="text-right">
          <div className="text-xl font-black leading-tight text-[#5c4033]">CuteGo</div>
          <div className="text-[11px] text-[#8c6b38]">围棋</div>
        </div>
      </div>

      <div className="relative mt-12 flex items-end justify-center">
        <svg viewBox="0 0 390 80" className="pointer-events-none absolute -left-2 -top-4 h-24 w-full" aria-hidden="true">
          <path d="M54 70 L20 40 M120 62 L96 30" stroke="#4fc3f7" strokeWidth="2" opacity="0.6" fill="none" />
          <circle cx="18" cy="36" r="5" fill="#e1f5fe" stroke="#4fc3f7" strokeWidth="1.2" />
          <circle cx="94" cy="26" r="5" fill="#e1f5fe" stroke="#4fc3f7" strokeWidth="1.2" />
        </svg>
        <Mascot color="black" />
        <Mascot color="white" />
        <span className="ml-2 mb-8 text-lg font-black text-[#d9a441]">✦</span>
      </div>

      <h1 className="mt-5 text-center text-4xl font-black tracking-wide text-[#5c4033]">围棋</h1>
      <p className="mt-2 text-center text-sm text-[#8c6b38]">每一串棋子，都有自己的小表情</p>
      <div className="mx-auto mt-3 rounded-full border border-[#cba367] bg-[#fcf6ea] px-4 py-1 text-[11px] font-bold text-[#8c6b38]">默认 9 路 · 可切换 13 / 15 / 19 路 · 贴目 7.5</div>

      <button type="button" onClick={onStartPvP} className="btn-retro mt-7 flex h-[74px] w-full items-center gap-3 rounded-2xl border-[#5c4033] bg-[#8c6b38] px-4 text-left text-[#fcf6ea]">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-sm">●</span>
        <span>
          <span className="block text-lg font-black">本地双人</span>
          <span className="block text-[11px] opacity-90">面对面，轮流落子</span>
        </span>
      </button>
      <button type="button" onClick={onStartAI} className="btn-retro mt-4 flex h-[74px] w-full items-center gap-3 rounded-2xl border-[#b89355] bg-[#e3c086] px-4 text-left text-[#5c4033]">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#5c4033]/10 text-xs font-black">AI</span>
        <span>
          <span className="block text-lg font-black">AI 对战</span>
          <span className="block text-[11px] text-[#8c6b38]">本地模型 · 三档难度</span>
        </span>
      </button>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] px-3 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2a2a2a]">
          <svg viewBox="0 0 36 36" className="h-8 w-8">
            <circle cx="12" cy="16" r="2" fill="#fcf6ea" />
            <circle cx="24" cy="16" r="2" fill="#fcf6ea" />
            <path d="M12 22 L24 22" stroke="#fcf6ea" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <div className="text-xs font-black text-[#5c4033]">第一次用 AI？</div>
          <div className="mt-0.5 text-[10.5px] leading-4 text-[#8c6b38]">本地加载约 4MB 模型，只加载一次；失败可重试，双人不受影响。</div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <button type="button" onClick={onOpenSGF} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">导入导出</button>
        <button type="button" onClick={onOpenTsumego} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">死活练习</button>
        <button type="button" onClick={onOpenProfile} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">战绩</button>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-3">
        <button type="button" onClick={onOpenSettings} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">设置</button>
        <button type="button" onClick={onOpenAbout} className="btn-retro h-11 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#5c4033]">关于</button>
      </div>

      <p className="mt-6 text-center text-[11px] text-[#8c6b38]">v{CURRENT_VERSION} · Designed with ♥ for Go</p>
    </div>
  </div>
);
