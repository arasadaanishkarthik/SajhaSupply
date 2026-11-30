import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

export interface SlideTabItem {
  id: string;
  label: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  href?: string;
}

interface CursorPosition {
  left: number;
  width: number;
  opacity: number;
}

interface SlideTabsProps {
  items?: SlideTabItem[];
  activeIndex?: number;
  onSelect?: (index: number, item: SlideTabItem) => void;
  renderLink?: (
    item: SlideTabItem,
    index: number,
    isHighlighted: boolean,
    children: React.ReactNode
  ) => React.ReactNode;
  className?: string;
  cursorClassName?: string;
}

const DEFAULT_TABS: SlideTabItem[] = [
  { id: "home", label: "Home" },
  { id: "pricing", label: "Pricing" },
  { id: "features", label: "Features" },
  { id: "docs", label: "Docs" },
  { id: "blog", label: "Blog" },
];

export const SlideTabs: React.FC<SlideTabsProps> = ({
  items = DEFAULT_TABS,
  activeIndex,
  onSelect,
  renderLink,
  className = "",
  cursorClassName = "",
}) => {
  const [position, setPosition] = useState<CursorPosition>({
    left: 0,
    width: 0,
    opacity: 0,
  });
  const [internalSelected, setInternalSelected] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const tabsRef = useRef<(HTMLLIElement | null)[]>([]);

  const selected = activeIndex !== undefined && activeIndex >= 0 ? activeIndex : internalSelected;

  const syncToSelected = () => {
    const selectedTab = tabsRef.current[selected];
    if (selectedTab) {
      const { width } = selectedTab.getBoundingClientRect();
      setPosition({
        left: selectedTab.offsetLeft,
        width,
        opacity: 1,
      });
    }
  };

  useEffect(() => {
    syncToSelected();
    window.addEventListener("resize", syncToSelected);
    return () => window.removeEventListener("resize", syncToSelected);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, items.length]);

  return (
    <ul
      onMouseLeave={() => {
        setHoveredIndex(null);
        syncToSelected();
      }}
      className={
        className ||
        "relative mx-auto flex w-fit rounded-full border-2 border-black bg-white p-1 dark:border-white dark:bg-neutral-800"
      }
    >
      {items.map((item, i) => {
        const isHighlighted = hoveredIndex !== null ? hoveredIndex === i : selected === i;
        const Icon = item.icon;
        const content = (
          <span className="relative z-10 flex items-center gap-1.5">
            {Icon && (
              <Icon
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isHighlighted ? "scale-105" : ""
                }`}
              />
            )}
            {item.label}
          </span>
        );

        return (
          <Tab
            key={item.id}
            ref={(el) => {
              tabsRef.current[i] = el;
            }}
            setPosition={setPosition}
            onHoverStart={() => setHoveredIndex(i)}
            onClick={() => {
              setInternalSelected(i);
              onSelect?.(i, item);
            }}
            isHighlighted={isHighlighted}
            useCustomStyle={Boolean(className)}
          >
            {renderLink ? renderLink(item, i, isHighlighted, content) : content}
          </Tab>
        );
      })}

      <Cursor position={position} className={cursorClassName} />
    </ul>
  );
};

interface TabProps {
  children: React.ReactNode;
  setPosition: React.Dispatch<React.SetStateAction<CursorPosition>>;
  onHoverStart: () => void;
  onClick: () => void;
  isHighlighted: boolean;
  useCustomStyle: boolean;
}

const Tab = React.forwardRef<HTMLLIElement, TabProps>(
  ({ children, setPosition, onHoverStart, onClick, isHighlighted, useCustomStyle }, ref) => {
    const localRef = useRef<HTMLLIElement | null>(null);

    const assignRef = (node: HTMLLIElement | null) => {
      localRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    };

    return (
      <li
        ref={assignRef}
        onClick={onClick}
        onMouseEnter={() => {
          onHoverStart();
          const el = localRef.current;
          if (!el) return;
          const { width } = el.getBoundingClientRect();
          setPosition({
            left: el.offsetLeft,
            width,
            opacity: 1,
          });
        }}
        className={
          useCustomStyle
            ? `relative z-10 shrink-0 snap-start cursor-pointer whitespace-nowrap transition-colors duration-200 ${
                isHighlighted ? "text-white font-bold" : "text-[#64746B] font-medium"
              }`
            : "relative z-10 block cursor-pointer px-3 py-1.5 text-xs uppercase text-white mix-blend-difference md:px-5 md:py-3 md:text-base"
        }
      >
        {children}
      </li>
    );
  }
);

Tab.displayName = "Tab";

interface CursorProps {
  position: CursorPosition;
  className?: string;
}

const Cursor: React.FC<CursorProps> = ({ position, className = "" }) => {
  return (
    <motion.li
      aria-hidden="true"
      animate={{
        left: position.left,
        width: position.width,
        opacity: position.opacity,
      }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className={
        className ||
        "absolute z-0 h-7 rounded-full bg-black dark:bg-white md:h-12"
      }
    />
  );
};
