"use client";

import { useState, useEffect, useRef, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { MapPin, Users, TrendingDown, Package, RotateCw } from "lucide-react";
import {
  SHADERS_MAP,
  SHADER_PALETTES,
  getPaletteGradient,
} from "@/components/ui/cards-shader-effect-utils/shaders-map";
import { cn } from "@/lib/utils";

export interface ShaderStatItem {
  label: string;
  value: string;
  subtitle?: string;
  icon: ComponentType<{ className?: string }>;
  shaderIndex?: number;
}

interface ShaderFlipCardProps {
  item: ShaderStatItem;
  index: number;
  className?: string;
}

// Volumetric layers for subtle 3D thickness during rotation
const THICKNESS_LAYERS = [-1.4, -0.7, 0, 0.7, 1.4];

export function ShaderFlipCard({ item, index, className }: ShaderFlipCardProps) {
  const { t } = useTranslation();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const frameId = useRef<number>(0);

  const isHoveredRef = useRef<boolean>(false);
  const isPinnedRef = useRef<boolean>(false);
  const [isPinned, setIsPinned] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(false);

  const flipAngle = useRef<number>(0);
  const mouse = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  const shaderIdx = item.shaderIndex ?? index;
  const ShaderComponent = SHADERS_MAP[shaderIdx % SHADERS_MAP.length];
  const palette = SHADER_PALETTES[shaderIdx % SHADER_PALETTES.length];
  const backGradient = getPaletteGradient(shaderIdx);
  const Icon = item.icon;

  // On-demand animation loop: runs ONLY while card is hovered or actively animating, then rests cleanly at 0% CPU
  const startAnimationLoop = () => {
    if (frameId.current !== 0) return;

    const tick = () => {
      mouse.current.x += (mouse.current.targetX - mouse.current.x) * 0.14;
      mouse.current.y += (mouse.current.targetY - mouse.current.y) * 0.14;

      const shouldFlip = isHoveredRef.current || isPinnedRef.current;
      const targetFlip = shouldFlip ? 180 : 0;
      flipAngle.current += (targetFlip - flipAngle.current) * 0.14;

      const card = cardRef.current;
      if (card) {
        const maxTiltY = 10;
        const maxTiltX = 8;
        const flipFactor = Math.cos((flipAngle.current * Math.PI) / 180);
        const activeTiltX = -mouse.current.y * maxTiltX;
        const activeTiltY = mouse.current.x * maxTiltY * flipFactor;
        const totalRotY = flipAngle.current + activeTiltY;

        // Keep rotateZ at 0deg so all 4 cards remain aligned in a crisp straight row
        card.style.transform = `rotateX(${activeTiltX.toFixed(2)}deg) rotateY(${totalRotY.toFixed(2)}deg)`;
      }

      const flipSettled = Math.abs(targetFlip - flipAngle.current) < 0.15;
      const mouseSettled =
        Math.abs(mouse.current.targetX - mouse.current.x) < 0.005 &&
        Math.abs(mouse.current.targetY - mouse.current.y) < 0.005;

      if (!isHoveredRef.current && flipSettled && mouseSettled) {
        flipAngle.current = targetFlip;
        mouse.current.x = 0;
        mouse.current.y = 0;
        if (card) {
          card.style.transform = `rotateX(0deg) rotateY(${targetFlip}deg)`;
        }
        frameId.current = 0;
        return;
      }

      frameId.current = requestAnimationFrame(tick);
    };

    frameId.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (frameId.current) cancelAnimationFrame(frameId.current);
    };
  }, []);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") {
      isHoveredRef.current = true;
      setIsActive(true);
      startAnimationLoop();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ry = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.current.targetX = Math.max(-1, Math.min(1, rx));
    mouse.current.targetY = Math.max(-1, Math.min(1, ry));
    startAnimationLoop();
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") {
      isHoveredRef.current = false;
      mouse.current.targetX = 0;
      mouse.current.targetY = 0;
      setIsActive(isPinnedRef.current);
      startAnimationLoop();
    }
  };

  const toggleFlipPin = () => {
    const next = !isPinnedRef.current;
    isPinnedRef.current = next;
    setIsPinned(next);
    setIsActive(next || isHoveredRef.current);
    startAnimationLoop();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleFlipPin();
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full h-[186px] sm:h-[196px] select-none",
        className
      )}
      style={{ perspective: "1350px" }}
    >
      <div
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        aria-label={`${item.label}: ${item.value}. Touch or hover to flip`}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={toggleFlipPin}
        onKeyDown={handleKeyDown}
        className="relative w-full h-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 rounded-[20px]"
        style={{ transformStyle: "preserve-3d" }}
      >
        <div
          ref={cardRef}
          className="absolute inset-0 w-full h-full will-change-transform"
          style={{
            transformStyle: "preserve-3d",
            backfaceVisibility: "visible",
          }}
        >
          {THICKNESS_LAYERS.map((zOffset, layerIdx) => {
            const isFrontFace = layerIdx === THICKNESS_LAYERS.length - 1;
            const isBackFace = layerIdx === 0;

            if (!isFrontFace && !isBackFace) {
              return (
                <div
                  key={layerIdx}
                  className="absolute inset-0 rounded-[20px] pointer-events-none overflow-hidden"
                  style={{
                    backgroundColor: palette.edgeColor,
                    transform: `translateZ(${zOffset}px)`,
                  }}
                />
              );
            }

            // FRONT FACE: Pleasant nature-toned shader + Symbol Icon + Label
            if (isFrontFace) {
              return (
                <div
                  key={layerIdx}
                  className="absolute inset-0 rounded-[20px] border border-white/80 pointer-events-none overflow-hidden"
                  style={{
                    backgroundColor: palette.base,
                    transform: `translateZ(${zOffset}px)`,
                    backfaceVisibility: "hidden",
                    boxShadow:
                      "0 10px 28px rgba(23, 76, 56, 0.08), inset 0 1px 1px rgba(255,255,255,0.8)",
                  }}
                >
                  {ShaderComponent && <ShaderComponent />}

                  {/* Subtle botanical crop leaf watermark */}
                  <svg
                    viewBox="0 0 120 120"
                    fill="none"
                    aria-hidden="true"
                    className="absolute -right-3 -bottom-3 w-24 h-24 opacity-15 pointer-events-none"
                    style={{ color: palette.iconColor }}
                  >
                    <path
                      d="M25 108 C35 72, 62 42, 102 22 C94 64, 68 92, 25 108 Z"
                      fill="currentColor"
                    />
                    <path
                      d="M25 108 C52 80, 74 56, 98 28"
                      stroke="white"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* Soft sunlit glass sheen */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        "linear-gradient(155deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.08) 55%, rgba(255,255,255,0.18) 100%)",
                    }}
                  />

                  <div
                    className="relative z-10 h-full w-full p-5 flex flex-col items-center justify-between"
                    style={{ color: palette.textColor }}
                  >
                    <div className="w-full flex items-center justify-between">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-white/80 text-[10px] font-semibold tracking-wide shadow-sm"
                        style={{
                          backgroundColor: palette.badgeBg,
                          color: palette.textColor,
                        }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-forest-500" />
                        SajhaSupply
                      </span>
                      <RotateCw
                        className="w-3.5 h-3.5 opacity-60"
                        aria-hidden="true"
                      />
                    </div>

                    {/* Central Indicator Symbol */}
                    <div className="flex flex-col items-center justify-center my-auto">
                      <div
                        className="w-14 h-14 rounded-2xl border border-white/90 shadow-sm flex items-center justify-center mb-2.5"
                        style={{
                          backgroundColor: palette.iconBg,
                          color: palette.iconColor,
                        }}
                      >
                        <Icon className="w-7 h-7" />
                      </div>
                      <div className="text-sm sm:text-[15px] font-bold tracking-tight text-center leading-snug">
                        {item.label}
                      </div>
                    </div>

                    <div
                      className="text-[11px] font-medium tracking-wide"
                      style={{ color: palette.mutedTextColor }}
                    >
                      {t('home.touchOrHover', 'Touch or hover to see count')}
                    </div>
                  </div>
                </div>
              );
            }

            // BACK FACE: Rich nature gradient + Big bold revealed value (e.g., 5+)
            if (isBackFace) {
              return (
                <div
                  key={layerIdx}
                  className="absolute inset-0 rounded-[20px] border border-white/40 pointer-events-none overflow-hidden"
                  style={{
                    background: backGradient,
                    transform: `translateZ(${zOffset}px) rotateY(180deg)`,
                    backfaceVisibility: "hidden",
                    boxShadow:
                      "0 14px 32px rgba(23, 76, 56, 0.18), inset 0 1px 1px rgba(255,255,255,0.35)",
                  }}
                >
                  {/* Subtle light bloom */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.22), transparent 58%)",
                    }}
                  />

                  <div className="relative z-10 h-full w-full p-5 flex flex-col items-center justify-between text-white">
                    <div className="w-full flex items-center justify-between text-[11px] font-medium text-white/90">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5 text-white/90" />
                        <span>{item.label}</span>
                      </span>
                      {isPinned && (
                        <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] uppercase tracking-wider">
                          Pinned
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto text-center">
                      <div className="text-4xl sm:text-[42px] font-extrabold tracking-tight text-white leading-none drop-shadow-sm">
                        {item.value}
                      </div>
                      {item.subtitle && (
                        <div className="mt-2 text-[11px] sm:text-xs text-white/90 font-medium leading-snug">
                          {item.subtitle}
                        </div>
                      )}
                    </div>

                    <div className="w-full flex items-center justify-between text-[10px] text-white/75 font-medium">
                      <span>Collective Impact</span>
                      <span>{isPinned ? "Tap to flip back" : "Move away to flip"}</span>
                    </div>
                  </div>
                </div>
              );
            }

            return null;
          })}
        </div>
      </div>
    </div>
  );
}

const DEFAULT_ITEMS: ShaderStatItem[] = [
  {
    label: "Villages Connected",
    value: "5+",
    subtitle: "Rampur, Shivpur, Anandpur & more",
    icon: MapPin,
    shaderIndex: 0,
  },
  {
    label: "Registered Shopkeepers",
    value: "112",
    subtitle: "Active rural Kirana partners",
    icon: Users,
    shaderIndex: 1,
  },
  {
    label: "Average Bulk Savings",
    value: "14.2%",
    subtitle: "Saved through collective pooling",
    icon: TrendingDown,
    shaderIndex: 2,
  },
  {
    label: "Orders Fulfilled",
    value: "423",
    subtitle: "Consolidated cluster deliveries",
    icon: Package,
    shaderIndex: 3,
  },
];

interface CardsShaderProps {
  items?: ShaderStatItem[];
  className?: string;
}

export function CardsShader({ items = DEFAULT_ITEMS, className }: CardsShaderProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch",
        className
      )}
    >
      {items.map((item, idx) => (
        <ShaderFlipCard key={item.label} item={item} index={idx} />
      ))}
    </div>
  );
}

export default CardsShader;
