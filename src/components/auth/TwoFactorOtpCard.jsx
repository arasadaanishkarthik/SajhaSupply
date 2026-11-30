import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, Zap, ArrowLeft, Lock, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';

export function generateOtpCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function maskContact(user, fallbackEmail = '') {
  const phone = String(user?.phone || user?.mobile || '').replace(/\s+/g, ' ').trim();
  if (phone && phone.length >= 6) {
    const tail = phone.slice(-2);
    const head = phone.slice(0, Math.min(7, phone.length - 4));
    return `${head} *****${tail}`;
  }
  const mail = String(user?.email || fallbackEmail || 'user@sajhasupply.in');
  const [local, domain] = mail.split('@');
  if (!domain) return mail;
  return `${local.slice(0, 2)}***@${domain}`;
}

export default function TwoFactorOtpCard({
  contactLabel,
  activeCode,
  onResend,
  onVerified,
  onChangeAccount,
}) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [verified, setVerified] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [error, setError] = useState('');
  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const verifyCode = (codeStr) => {
    if (codeStr.length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }
    if (codeStr !== activeCode) {
      setError('Invalid verification code. Please check or click Auto-Fill.');
      toast.error('Invalid OTP code');
      return;
    }
    setError('');
    setVerified(true);
    toast.success('OTP Verified Successfully');
    setTimeout(() => {
      onVerified();
    }, 650);
  };

  const handleDigitChange = (idx, value) => {
    const clean = value.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    setError('');

    if (clean && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
    const joined = next.join('');
    if (joined.length === 6 && joined === activeCode) {
      verifyCode(joined);
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    setError('');
    if (pasted.length === 6) {
      verifyCode(pasted);
    } else {
      inputRefs.current[pasted.length]?.focus();
    }
  };

  const handleAutoFill = () => {
    const chars = activeCode.split('').slice(0, 6);
    setDigits(chars);
    setError('');
    verifyCode(activeCode);
  };

  const handleResend = () => {
    if (secondsLeft > 0) return;
    setDigits(['', '', '', '', '', '']);
    setError('');
    setVerified(false);
    setSecondsLeft(45);
    onResend();
    toast.info('New 6-digit verification code generated');
  };

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#4F7730]">
          SajhaSupply Rural Marketplace
        </div>
        <h2 className="text-xl font-extrabold text-[#17251F]">Connect. Trade. Grow.</h2>
        <div className="inline-flex items-center gap-2 pt-1">
          <span className="w-7 h-7 rounded-full bg-[#ECF39E] text-[#31572C] flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <span className="text-base font-bold text-[#17251F]">Two-Factor Authentication</span>
        </div>
        <p className="text-xs text-[#64746B]">
          Enter 6-digit verification code sent to:{' '}
          <strong className="text-[#31572C]">{contactLabel}</strong>
        </p>
      </div>

      {/* Active Test Code / WhatsApp Security Code Banner */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleAutoFill}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') handleAutoFill();
        }}
        className="cursor-pointer rounded-2xl border border-dashed border-[#4F7730]/50 bg-[#ECF39E]/35 p-3 flex flex-wrap items-center justify-between gap-2.5 hover:bg-[#ECF39E]/55 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#22C55E]/15 text-[#15803D] flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#17251F]">
                Security Code
              </span>
              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#22C55E] text-white">
                Active Test Code
              </span>
            </div>
            <div className="text-[10px] text-[#64746B] truncate">
              Click anywhere or button to instantly fill code
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 font-mono text-sm font-extrabold tracking-[0.22em] text-[#17251F]">
            {activeCode}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleAutoFill();
            }}
            className="inline-flex items-center gap-1 bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs"
          >
            <Zap className="w-3.5 h-3.5" /> Auto-Fill
          </button>
        </div>
      </div>

      {verified && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-5 text-center space-y-1.5">
          <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
          <div className="text-sm font-bold text-emerald-900">OTP Verified Successfully</div>
          <div className="text-xs text-emerald-700">Launching your authorized Dashboard...</div>
        </div>
      )}

      {/* 6-digit OTP Boxes */}
      <div className="flex items-center justify-center gap-2 sm:gap-2.5" onPaste={handlePaste}>
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            disabled={verified}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            aria-label={`OTP digit ${idx + 1}`}
            className={`w-11 h-12 sm:w-12 sm:h-13 text-center text-lg font-extrabold rounded-xl border-2 outline-none transition-all ${
              digit
                ? 'border-[#31572C] bg-[#ECF39E]/25 text-[#17251F]'
                : 'border-gray-200 bg-white text-[#17251F] focus:border-[#4F7730]'
            }`}
          />
        ))}
      </div>

      {error && (
        <p className="text-center text-xs font-semibold text-red-600">{error}</p>
      )}

      <button
        type="button"
        disabled={verified}
        onClick={() => verifyCode(digits.join(''))}
        className="w-full py-3 rounded-xl bg-[#31572C] hover:bg-[#4F7730] text-white text-sm font-bold shadow-md transition-colors disabled:opacity-70"
      >
        {verified ? 'Verified — Redirecting...' : 'Verify & Launch Dashboard'}
      </button>

      <div className="flex items-center justify-between text-xs text-[#64746B] pt-1">
        <button
          type="button"
          disabled={secondsLeft > 0 || verified}
          onClick={handleResend}
          className={`font-semibold ${secondsLeft > 0 ? 'text-[#64746B]' : 'text-[#31572C] hover:underline'}`}
        >
          {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}
        </button>

        <button
          type="button"
          onClick={onChangeAccount}
          className="inline-flex items-center gap-1 font-semibold text-[#17251F] hover:text-[#31572C]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Change Account
        </button>
      </div>

      <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-[#64746B]">
        <Link to="/" className="inline-flex items-center gap-1 hover:text-[#31572C] font-medium">
          <ArrowLeft className="w-3 h-3" /> Return to SajhaSupply Website
        </Link>
        <span className="inline-flex items-center gap-1 font-semibold text-[#31572C]">
          <Lock className="w-3 h-3" /> 256-Bit SSL Encrypted
        </span>
      </div>
    </div>
  );
}

