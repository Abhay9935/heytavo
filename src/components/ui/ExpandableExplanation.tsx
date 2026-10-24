import React, { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp, Lightbulb, Target, ArrowRight } from 'lucide-react';

interface ExpandableExplanationProps {
  title?: string;
  whatIsThis: string;
  whyDoINeedIt: string;
  whatShouldIDoNext: string;
  defaultOpen?: boolean;
}

export const ExpandableExplanation: React.FC<ExpandableExplanationProps> = ({
  title = 'Beginner Guide & Concept Breakdown',
  whatIsThis,
  whyDoINeedIt,
  whatShouldIDoNext,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="bg-slate-900/90 border border-indigo-500/30 rounded-xl overflow-hidden transition-all shadow-sm">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-3 bg-indigo-950/20 hover:bg-indigo-950/40 flex items-center justify-between text-left transition-colors cursor-pointer"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2.5">
          <HelpCircle className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="text-xs font-semibold text-indigo-200">{title}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-indigo-400 font-medium">
          <span>{isOpen ? 'Hide Mentor Notes' : 'What is this? / Why do I need it?'}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="p-4 bg-slate-950/70 border-t border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed animate-in fade-in duration-200">
          {/* 1. What is this */}
          <div className="p-3.5 bg-slate-900/90 border border-slate-800 rounded-lg space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-200">
              <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>What is this?</span>
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              {whatIsThis}
            </p>
          </div>

          {/* 2. Why do I need it */}
          <div className="p-3.5 bg-slate-900/90 border border-slate-800 rounded-lg space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-200">
              <Target className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>Why do I need it?</span>
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              {whyDoINeedIt}
            </p>
          </div>

          {/* 3. What should I do next */}
          <div className="p-3.5 bg-slate-900/90 border border-slate-800 rounded-lg space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-emerald-300">
              <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>What should I do next?</span>
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              {whatShouldIDoNext}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
