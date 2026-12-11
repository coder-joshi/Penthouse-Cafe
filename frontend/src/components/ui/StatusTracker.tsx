import React from 'react';

interface StatusTrackerProps {
  status: 'received' | 'preparing' | 'ready' | 'served';
}

const steps: Array<{ id: StatusTrackerProps['status']; label: string }> = [
  { id: 'received', label: 'Received' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'served', label: 'Served' },
];

export const StatusTracker: React.FC<StatusTrackerProps> = ({ status }) => {
  const currentIndex = Math.max(0, steps.findIndex((s) => s.id === status));
  const progressPercent = (currentIndex / (steps.length - 1)) * 100;

  return (
    <div className="w-full relative pt-1">
      {/* Continuous track line centered vertically on the 32px (h-8) node row */}
      <div
        className="absolute top-[19px] h-[2px] bg-charcoal-text/15 rounded-full overflow-hidden"
        style={{ left: '12.5%', right: '12.5%' }}
      >
        <div
          className="h-full bg-brass transition-[width] duration-700 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="grid grid-cols-4 relative z-10">
        {steps.map((step, index) => {
          const isServedFinal = status === 'served' && index === steps.length - 1;
          const isCompleted = index < currentIndex || isServedFinal;
          const isActive = index === currentIndex && !isServedFinal;

          return (
            <div key={step.id} className="flex flex-col items-center">
              {/* Fixed 32px slot so all dots align cleanly with the progress line */}
              <div className="h-8 w-8 flex items-center justify-center relative mb-2">
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full bg-brass/30 motion-safe:animate-ping"
                  />
                )}
                <div
                  key={`${step.id}-${isActive ? 'active' : isCompleted ? 'done' : 'idle'}`}
                  className={`relative flex items-center justify-center rounded-full transition-all duration-500 ${
                    isCompleted
                      ? 'bg-brass text-paper w-7 h-7 shadow-sm animate-pop'
                      : isActive
                        ? 'bg-brass text-paper w-8 h-8 ring-4 ring-brass/20 animate-pop animate-pulse-gold'
                        : 'bg-linen border-2 border-charcoal-text/15 w-6 h-6'
                  }`}
                >
                  {isCompleted ? (
                    <span className="text-xs font-bold leading-none">✓</span>
                  ) : isActive ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-paper" />
                  ) : null}
                </div>
              </div>

              <span
                className={`font-mono text-[11px] uppercase tracking-wider text-center transition-colors duration-300 ${
                  isActive || isServedFinal
                    ? 'text-brass font-semibold'
                    : isCompleted
                      ? 'text-charcoal-text font-medium'
                      : 'text-charcoal-text/40'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
