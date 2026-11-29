import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';

const DEFAULT_VARIANT_BY_COLOR = {
  forest: 'sprout',
  blue: 'ripple',
  amber: 'harvest',
  purple: 'glide',
  red: 'bloom',
};

const STAT_THEMES = {
  forest: {
    iconWrap: 'bg-emerald-50 text-forest-700 border-emerald-200/80',
    hoverShadow: '0 14px 34px rgba(23, 76, 56, 0.13)',
    accentBar: 'from-forest-500 via-emerald-400 to-forest-600',
    glowBg: 'radial-gradient(circle at 85% 20%, rgba(120, 182, 131, 0.24), transparent 65%)',
    rippleColor: 'border-emerald-400/50',
    waveColor: 'rgba(47, 118, 85, 0.12)',
  },
  blue: {
    iconWrap: 'bg-sky-50 text-sky-700 border-sky-200/80',
    hoverShadow: '0 14px 34px rgba(14, 116, 144, 0.12)',
    accentBar: 'from-sky-400 via-teal-400 to-emerald-400',
    glowBg: 'radial-gradient(circle at 85% 20%, rgba(125, 211, 252, 0.26), transparent 65%)',
    rippleColor: 'border-sky-400/55',
    waveColor: 'rgba(56, 189, 248, 0.12)',
  },
  amber: {
    iconWrap: 'bg-amber-50 text-amber-700 border-amber-200/80',
    hoverShadow: '0 14px 34px rgba(180, 115, 20, 0.13)',
    accentBar: 'from-amber-400 via-yellow-400 to-amber-500',
    glowBg: 'radial-gradient(circle at 85% 20%, rgba(244, 184, 96, 0.30), transparent 65%)',
    rippleColor: 'border-amber-400/55',
    waveColor: 'rgba(244, 184, 96, 0.15)',
  },
  purple: {
    iconWrap: 'bg-violet-50 text-violet-700 border-violet-200/80',
    hoverShadow: '0 14px 34px rgba(109, 40, 217, 0.11)',
    accentBar: 'from-violet-400 via-indigo-400 to-teal-400',
    glowBg: 'radial-gradient(circle at 85% 20%, rgba(196, 181, 253, 0.28), transparent 65%)',
    rippleColor: 'border-violet-400/55',
    waveColor: 'rgba(139, 92, 246, 0.11)',
  },
  red: {
    iconWrap: 'bg-rose-50 text-rose-700 border-rose-200/80',
    hoverShadow: '0 14px 34px rgba(190, 18, 60, 0.11)',
    accentBar: 'from-rose-400 via-amber-400 to-rose-500',
    glowBg: 'radial-gradient(circle at 85% 20%, rgba(253, 164, 175, 0.26), transparent 65%)',
    rippleColor: 'border-rose-400/55',
    waveColor: 'rgba(244, 63, 94, 0.11)',
  },
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = 'forest',
  trend,
  variant,
  index = 0,
}) {
  const [hovered, setHovered] = useState(false);
  const animType = variant || DEFAULT_VARIANT_BY_COLOR[color] || 'sprout';
  const theme = STAT_THEMES[color] || STAT_THEMES.forest;

  const cardHoverProps = {
    sprout: { y: -4, scale: 1.01, boxShadow: theme.hoverShadow },
    ripple: { y: -3, scale: 1.01, boxShadow: theme.hoverShadow },
    harvest: { y: -4, scale: 1.015, boxShadow: theme.hoverShadow },
    glide: { y: -3, x: 2, boxShadow: theme.hoverShadow },
    bloom: { y: -5, scale: 1.015, boxShadow: theme.hoverShadow },
    wave: { y: -4, scale: 1.01, boxShadow: theme.hoverShadow },
  }[animType] || { y: -3, boxShadow: theme.hoverShadow };

  const iconHoverAnimate = {
    sprout: hovered ? { y: -3, rotate: -10, scale: 1.12 } : { y: 0, rotate: 0, scale: 1 },
    ripple: hovered ? { y: -3, scale: 1.1 } : { y: 0, scale: 1 },
    harvest: hovered ? { rotate: [0, 10, -6, 0], scale: 1.1 } : { rotate: 0, scale: 1 },
    glide: hovered ? { x: 5, scale: 1.08 } : { x: 0, scale: 1 },
    bloom: hovered ? { rotate: 12, scale: 1.14 } : { rotate: 0, scale: 1 },
    wave: hovered ? { y: -2, rotate: -6, scale: 1.08 } : { y: 0, rotate: 0, scale: 1 },
  }[animType];

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.07, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      whileHover={cardHoverProps}
      whileTap={{ scale: 0.985 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      className="relative overflow-hidden glass-card p-5 flex items-start gap-4 cursor-default transition-colors duration-200"
    >
      {/* Variant 1 (sprout): Soft green sheen sweep + growing meadow bar */}
      {animType === 'sprout' && (
        <>
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none bg-gradient-to-r from-transparent via-emerald-200/25 to-transparent"
            initial={{ x: '-100%' }}
            animate={{ x: hovered ? '100%' : '-100%' }}
            transition={{ duration: 0.65, ease: 'easeInOut' }}
          />
          <motion.div
            aria-hidden="true"
            className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${theme.accentBar} origin-left`}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: hovered ? 1 : 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
        </>
      )}

      {/* Variant 2 (ripple): Expanding concentric aura + soft corner tint */}
      {animType === 'ripple' && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ background: theme.glowBg }}
          animate={{ opacity: hovered ? 1 : 0.25 }}
          transition={{ duration: 0.35 }}
        />
      )}

      {/* Variant 3 (harvest): Warm sunlit radial bloom */}
      {animType === 'harvest' && (
        <motion.div
          aria-hidden="true"
          className="absolute -top-10 -right-10 w-36 h-36 rounded-full pointer-events-none"
          style={{ background: theme.glowBg }}
          animate={{
            scale: hovered ? 1.45 : 0.9,
            opacity: hovered ? 1 : 0.35,
          }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        />
      )}

      {/* Variant 4 (glide): Animated dashed horizon trail along bottom */}
      {animType === 'glide' && (
        <motion.div
          aria-hidden="true"
          className="absolute bottom-1.5 left-4 right-4 h-0.5 rounded-full pointer-events-none opacity-60"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(109,40,217,0.35) 0 8px, transparent 8px 16px)',
          }}
          animate={{ x: hovered ? [0, 16] : 0, opacity: hovered ? 0.9 : 0.25 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
      )}

      {/* Variant 5 (bloom): Expanding soft botanical corner aura */}
      {animType === 'bloom' && (
        <motion.div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ background: theme.glowBg }}
          animate={{ scale: hovered ? 1.15 : 0.95, opacity: hovered ? 0.95 : 0.2 }}
          transition={{ duration: 0.4 }}
        />
      )}

      {/* Variant 6 (wave): Gentle rising meadow wave at card bottom */}
      {animType === 'wave' && (
        <motion.svg
          viewBox="0 0 300 44"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 w-full h-9 pointer-events-none"
          animate={{ y: hovered ? 0 : 12, opacity: hovered ? 1 : 0.35 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        >
          <path
            d="M0 24 C60 8, 130 36, 200 18 C245 7, 275 20, 300 14 L300 44 L0 44 Z"
            fill={theme.waveColor}
          />
        </motion.svg>
      )}

      {Icon && (
        <div className="relative shrink-0">
          {animType === 'ripple' && (
            <motion.span
              aria-hidden="true"
              className={`absolute inset-0 rounded-2xl border-2 ${theme.rippleColor} pointer-events-none`}
              animate={hovered ? { scale: [1, 1.48], opacity: [0.7, 0] } : { scale: 1, opacity: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
            />
          )}
          {animType === 'bloom' && (
            <motion.span
              aria-hidden="true"
              className={`absolute -inset-1 rounded-2xl border border-dashed ${theme.rippleColor} pointer-events-none`}
              animate={hovered ? { rotate: 45, opacity: 0.85, scale: 1.08 } : { rotate: 0, opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            />
          )}
          <motion.div
            animate={iconHoverAnimate}
            transition={{ type: 'spring', stiffness: 340, damping: 18 }}
            className={`relative z-10 w-11 h-11 rounded-2xl flex items-center justify-center border shadow-xs ${theme.iconWrap}`}
          >
            <Icon className="w-5 h-5" />
          </motion.div>
        </div>
      )}

      <div className="relative z-10 flex-1 min-w-0">
        <div className="text-xs font-semibold text-[#64746B] uppercase tracking-wider">{title}</div>
        <motion.div
          animate={
            animType === 'harvest' && hovered
              ? { scale: 1.05 }
              : animType === 'wave' && hovered
              ? { y: -1 }
              : { scale: 1, y: 0 }
          }
          transition={{ duration: 0.25 }}
          className="text-2xl font-extrabold text-[#17251F] mt-0.5 tracking-tight origin-left"
        >
          {value}
        </motion.div>
        {subtitle && <div className="text-xs text-[#64746B] mt-0.5">{subtitle}</div>}
        {trend !== undefined && (
          <div className={`text-xs font-semibold mt-1 flex items-center gap-1 ${trend >= 0 ? 'text-forest-700' : 'text-red-500'}`}>
            <span>{trend >= 0 ? '↑' : '↓'}</span>
            <span>{Math.abs(trend)}% from last month</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function Badge({ status, label }) {
  const styles = {
    delivered: 'bg-green-100/80 text-green-800 border-green-200',
    active: 'bg-blue-100/80 text-blue-800 border-blue-200',
    pending: 'bg-amber-100/80 text-amber-800 border-amber-200',
    confirmed: 'bg-purple-100/80 text-purple-800 border-purple-200',
    processing: 'bg-orange-100/80 text-orange-800 border-orange-200',
    dispatched: 'bg-indigo-100/80 text-indigo-800 border-indigo-200',
    cancelled: 'bg-red-100/80 text-red-800 border-red-200',
    paid: 'bg-green-100/80 text-green-800 border-green-200',
    individual: 'bg-gray-100/80 text-gray-700 border-gray-200',
    collective: 'bg-forest-100/80 text-forest-800 border-forest-200 font-bold',
    high: 'bg-red-100/80 text-red-800 border-red-200',
    medium: 'bg-amber-100/80 text-amber-800 border-amber-200',
    low: 'bg-gray-100/80 text-gray-700 border-gray-200',
    verified: 'bg-green-100/80 text-green-800 border-green-200',
    'in-transit': 'bg-indigo-100/80 text-indigo-800 border-indigo-200',
    assigned: 'bg-blue-100/80 text-blue-800 border-blue-200',
    'pending-assignment': 'bg-gray-100/80 text-gray-600 border-gray-200',
  };

  return (
    <span className={`badge border ${styles[status] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
      {label || status}
    </span>
  );
}

export function ProgressBar({ value, max, color = 'forest' }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const colorMap = {
    forest: 'from-forest-500 via-emerald-500 to-forest-600',
    amber: 'from-amber-400 via-yellow-400 to-amber-brand',
    blue: 'from-sky-400 via-teal-400 to-blue-600',
    red: 'from-rose-400 to-red-600',
  };

  return (
    <div className="w-full bg-forest-900/5 rounded-full h-2.5 overflow-hidden p-0.5 border border-forest-100/70">
      <motion.div
        initial={{ width: 0 }}
        whileInView={{ width: `${pct}%` }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className={`relative h-full rounded-full bg-gradient-to-r ${colorMap[color]} shadow-xs overflow-hidden`}
      >
        <span
          aria-hidden="true"
          className="animate-progress-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
      </motion.div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center glass-card p-8">
      {Icon && (
        <div className="w-14 h-14 bg-forest-50/80 border border-forest-100 rounded-2xl flex items-center justify-center mb-4">
          <Icon className="w-7 h-7 text-forest-600" />
        </div>
      )}
      <h3 className="text-base font-bold text-[#17251F]">{title}</h3>
      {description && <p className="text-sm text-[#64746B] mt-1 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="animate-spin w-8 h-8 border-3 border-forest-600 border-t-transparent rounded-full" />
    </div>
  );
}

export function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  if (!isOpen) return null;
  const sizeMap = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  return createPortal(
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 sm:p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className={`relative z-10 bg-white/95 backdrop-blur-2xl border border-white/80 rounded-2xl shadow-2xl w-full ${sizeMap[size]} max-h-[88vh] overflow-y-auto`}
        onClick={e => e.stopPropagation()}
      >
        {title && (
          <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md flex items-center justify-between px-6 py-4 border-b border-gray-100/80">
            <h2 className="text-lg font-bold text-[#17251F]">{title}</h2>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-[#64746B]">✕</button>
          </div>
        )}
        <div className="p-6">{children}</div>
      </motion.div>
    </div>,
    document.body
  );
}

export function SearchBar({ value, onChange, placeholder = 'Search...' }) {
  return (
    <div className="relative">
      <input
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="input pl-10"
      />
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64746B]">🔍</span>
    </div>
  );
}
