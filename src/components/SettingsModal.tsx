import type { BoardSize, Difficulty, GameSettings, Player } from '../types';
import { BOARD_THEMES, STONE_THEMES } from '../utils/themes';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

const Segment = ({ options, value, onChange }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) => (
  <div className="inset-track relative flex h-8 items-center rounded-xl p-1">
    {options.map((opt) => (
      <button
        key={opt.value}
        type="button"
        onClick={() => onChange(opt.value)}
        aria-pressed={value === opt.value}
        className={`relative z-10 flex-1 rounded-lg py-1 text-[11px] font-bold transition-colors ${value === opt.value ? 'slider-block' : 'text-[#8c6b38]'}`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

const Switch = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2 py-1 text-left" aria-pressed={checked}>
    <span className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${checked ? 'border-[#5c4033] bg-[#8c6b38]' : 'border-[#cba367] bg-[#d4b483]'}`}>
      <span className={`absolute h-5 w-5 rounded-full border border-[#cba367] bg-[#fcf6ea] transition-all ${checked ? 'left-[22px]' : 'left-[2px]'}`} />
    </span>
    <span className="text-xs font-bold text-[#5c4033]">{label}</span>
  </button>
);

export const SettingsModal = ({ open, settings, onChange, onClose }: SettingsModalProps) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-sm">
      <div className="fade-in flex max-h-[92vh] w-full max-w-[420px] flex-col overflow-hidden rounded-3xl border-4 border-[#cba367] bg-[#f7e7ce] shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3">
          <button type="button" onClick={onClose} aria-label="关闭设置" className="btn-retro flex h-9 w-9 items-center justify-center rounded-xl border-[#cba367] bg-[#fcf6ea] text-lg font-bold text-[#5c4033]">×</button>
          <h2 className="text-base font-black text-[#5c4033]">设置</h2>
          <span className="w-9" />
        </div>

        <div className="custom-scrollbar flex-1 overflow-y-auto px-4 pb-4">
          <section className="mb-3 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-black text-[#5c4033]">棋盘与对局</h3>
              <span className="text-[10px] text-[#8c6b38]">切换路数将重开一局</span>
            </div>
            <div className="mb-3 flex items-center gap-3">
              <span className="w-14 text-xs text-[#8c6b38]">棋盘路数</span>
              <div className="flex-1">
                <Segment
                  options={[{ value: '9', label: '9 路' }, { value: '13', label: '13 路' }, { value: '15', label: '15 路' }, { value: '19', label: '19 路' }]}
                  value={String(settings.boardSize)}
                  onChange={(v) => onChange({ boardSize: Number(v) as BoardSize })}
                />
              </div>
            </div>
            <div className="mb-3 flex items-center gap-3">
              <span className="w-14 text-xs text-[#8c6b38]">AI 难度</span>
              <div className="flex-1">
                <Segment
                  options={[{ value: 'Easy', label: '轻松' }, { value: 'Medium', label: '认真' }, { value: 'Hard', label: '困难' }]}
                  value={settings.difficulty}
                  onChange={(v) => onChange({ difficulty: v as Difficulty })}
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-14 text-xs text-[#8c6b38]">玩家执子</span>
              <div className="flex-1">
                <Segment
                  options={[{ value: 'black', label: '执黑先手' }, { value: 'white', label: '执白后手' }]}
                  value={settings.userColor}
                  onChange={(v) => onChange({ userColor: v as Player })}
                />
              </div>
            </div>
          </section>

          <section className="mb-3 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] p-4">
            <h3 className="mb-3 text-sm font-black text-[#5c4033]">外观主题</h3>
            <div className="mb-3 grid grid-cols-2 gap-3">
              {Object.values(BOARD_THEMES).map((theme) => {
                const active = settings.boardSkin === theme.id;
                return (
                  <button key={theme.id} type="button" onClick={() => onChange({ boardSkin: theme.id })} className="text-left" aria-pressed={active}>
                    <span className={`relative flex h-12 items-center justify-center rounded-2xl border-2 ${active ? 'border-[#5c4033]' : 'border-[#cba367]'}`} style={{ background: theme.background }}>
                      <span className="w-16 border-t border-b" style={{ borderColor: theme.lineColor }}>
                        <span className="mx-auto my-1.5 block h-px w-full" style={{ background: theme.lineColor }} />
                      </span>
                      {active && <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#5c4033] text-[9px] font-bold text-[#fcf6ea]">✓</span>}
                    </span>
                    <span className={`mt-1.5 block text-center text-[11px] font-bold ${active ? 'text-[#5c4033]' : 'text-[#8c6b38]'}`}>{theme.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3">
              <span className="w-14 text-xs text-[#8c6b38]">棋子皮肤</span>
              <div className="grid flex-1 grid-cols-2 gap-2">
                {Object.values(STONE_THEMES).map((theme) => {
                  const active = settings.stoneSkin === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => onChange({ stoneSkin: theme.id })}
                      className={`relative flex h-11 items-center gap-1.5 rounded-xl border-2 px-2 text-[10px] font-bold ${active ? 'border-[#5c4033] bg-[#f7e7ce] text-[#5c4033]' : 'border-[#cba367] bg-[#fcf6ea] text-[#8c6b38]'}`}
                      aria-pressed={active}
                    >
                      <span className="h-4 w-4 rounded-full border" style={{ background: theme.blackColor, borderColor: theme.blackBorder }} />
                      <span className="h-4 w-4 rounded-full border" style={{ background: theme.whiteColor, borderColor: theme.whiteBorder }} />
                      <span>{theme.name}</span>
                      {active && <span className="absolute right-1.5 top-0.5 text-[9px]">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="mb-3 rounded-2xl border-2 border-[#e3c086] bg-[#fcf6ea] p-4">
            <h3 className="mb-3 text-sm font-black text-[#5c4033]">显示与体验</h3>
            <div className="mb-3 flex items-center gap-3">
              <span className="w-12 text-xs text-[#8c6b38]">音量</span>
              <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => onChange({ volume: Number(e.target.value) })} aria-label="音量" className="cute-range flex-1" />
              <span className="w-9 text-right text-xs font-bold text-[#5c4033]">{Math.round(settings.volume * 100)}%</span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <Switch checked={settings.showCoordinates} onChange={(v) => onChange({ showCoordinates: v })} label="显示坐标" />
              <Switch checked={settings.showQi} onChange={(v) => onChange({ showQi: v })} label="点击显示气" />
              <Switch checked={settings.showTerritory} onChange={(v) => onChange({ showTerritory: v })} label="显示领土" />
              <Switch checked={settings.showWinRate} onChange={(v) => onChange({ showWinRate: v })} label="显示胜率条" />
              <Switch checked={settings.bgmEnabled} onChange={(v) => onChange({ bgmEnabled: v })} label="背景音乐" />
              <Switch checked={settings.haptics} onChange={(v) => onChange({ haptics: v })} label="落子振动" />
              <Switch checked={settings.muted} onChange={(v) => onChange({ muted: v })} label="静音" />
            </div>
          </section>

          <button type="button" onClick={onClose} className="btn-retro h-12 w-full rounded-xl border-[#5c4033] bg-[#8c6b38] text-sm font-black text-[#fcf6ea]">完成</button>
          <p className="mt-2 text-center text-[10px] text-[#8c6b38]">修改即时生效并保存在本机</p>
        </div>
      </div>
    </div>
  );
};
