'use client';

export interface SegmentedTab<K extends string> {
  key: K;
  label: string;
}

interface SegmentedTabsProps<K extends string> {
  tabs: readonly SegmentedTab<K>[];
  activeTab: K;
  onChange: (tab: K) => void;
}

/** Larghezza minima di una tab: oltre, la barra scorre in orizzontale (mobile). */
const MIN_TAB_REM = 8;

/**
 * Barra di tab a tutta larghezza con la tab attiva evidenziata da una pillola che scorre.
 * Tab di larghezza uguale (gap 4px, padding 4px): la pillola si posiziona con calc().
 */
export default function SegmentedTabs<K extends string>({
  tabs,
  activeTab,
  onChange,
}: SegmentedTabsProps<K>) {
  const count = tabs.length;
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.key === activeTab),
  );
  const tabWidth = `((100% - 8px - ${(count - 1) * 4}px) / ${count})`;

  return (
    <div className="w-full overflow-x-auto rounded-lg bg-secondary shadow-sm scrollbar-none [&::-webkit-scrollbar]:hidden">
      <div
        role="tablist"
        className="relative flex gap-1 w-full p-1"
        style={{ minWidth: `calc(${count} * ${MIN_TAB_REM}rem + ${(count - 1) * 4 + 8}px)` }}
      >
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 rounded-md bg-[#023047] shadow-sm transition-[left] duration-300 ease-out"
          style={{
            width: `calc${tabWidth}`,
            left: `calc(4px + ${activeIndex} * (${tabWidth} + 4px))`,
          }}
        />
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(tab.key)}
              className={`relative h-10 flex-1 basis-0 min-w-0 px-2 whitespace-nowrap rounded-md text-sm font-semibold transition-colors ${
                isActive ? 'text-white' : 'text-white/70 hover:text-white'
              }`}
            >
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
