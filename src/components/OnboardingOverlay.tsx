import { useState } from 'react';

const STEPS = [
  { title: '选择玩法与棋盘', lines: ['本地双人：面对面轮流落子。', 'AI 对战：本地模型，三档难度。', '默认 9 路，可在设置切 13 / 15 / 19 路。'], hint: '点高亮的「AI 对战」开始第一步。' },
  { title: '落子、气与提子', lines: ['点击空交叉点落子，黑先白后。', '无气的棋串会被提走；禁入点与劫不能落子。', '点击已有棋串，可以显示它的气。'], hint: '同色棋串会融合成块，只长一张脸。' },
  { title: 'Pass 与数目结算', lines: ['连续两次 Pass 进入数目结算。', '也可以认输；终局后查看得分与原因。', '棋谱可用 SGF 导入 / 导出。'], hint: '顶部还可打开死活小关卡练手。' },
];

export const OnboardingOverlay = ({ onDone }: { onDone: () => void }) => {
  const [step, setStep] = useState(0);
  const cur = STEPS[step];
  const finish = () => {
    try {
      localStorage.setItem('cute-go:onboarded', '1');
    } catch {
      // ignore
    }
    onDone();
  };
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#5c4033]/55 p-5 pb-8">
      <div className="fade-in w-full max-w-[360px] rounded-3xl border-2 border-[#e3c086] bg-[#fcf6ea] p-5 shadow-2xl">
        <span className="inline-flex rounded-full bg-[#e3c086] px-3 py-1 text-[10px] font-black text-[#5c4033]">新手引导 {step + 1} / 3</span>
        <h2 className="mt-3 text-xl font-black text-[#5c4033]">{cur.title}</h2>
        {cur.lines.map((line) => (
          <p key={line} className="mt-2 text-xs leading-5 text-[#8c6b38]">{line}</p>
        ))}
        <p className="mt-2 text-xs font-bold text-[#5c4033]">{cur.hint}</p>
        <div className="mt-4 flex gap-1.5">
          {STEPS.map((_, i) => (
            <span key={i} className={`rounded-full bg-[#8c6b38] ${i === step ? 'h-3 w-3' : 'h-2 w-2 opacity-50'}`} style={{ alignSelf: 'center' }} />
          ))}
        </div>
        <div className="mt-4 flex gap-3">
          <button type="button" onClick={finish} className="btn-retro h-11 w-24 rounded-xl border-[#cba367] bg-[#fcf6ea] text-xs font-black text-[#8c6b38]">跳过</button>
          <button type="button" onClick={() => (step < STEPS.length - 1 ? setStep(step + 1) : finish())} className="btn-retro h-11 flex-1 rounded-xl border-[#5c4033] bg-[#8c6b38] text-sm font-black text-[#fcf6ea]">
            {step < STEPS.length - 1 ? '下一步' : '开始对局'}
          </button>
        </div>
      </div>
    </div>
  );
};
