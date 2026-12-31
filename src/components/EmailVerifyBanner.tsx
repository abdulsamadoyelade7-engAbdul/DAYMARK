import { useState } from 'react';
import { MailCheck, RefreshCw } from 'lucide-react';
import { motion } from 'motion/react';

interface EmailVerifyBannerProps {
  email: string | null;
  onResend: () => Promise<{ ok: boolean; message?: string }>;
  onRefresh: () => Promise<boolean>;
}

export function EmailVerifyBanner({
  email,
  onResend,
  onRefresh,
}: EmailVerifyBannerProps) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleResend = async () => {
    setBusy(true);
    const res = await onResend();
    setStatus(res.message ?? null);
    setBusy(false);
  };

  const handleCheck = async () => {
    setBusy(true);
    const verified = await onRefresh();
    if (!verified) {
      setStatus('Not verified yet. Open the link in your inbox, then try again.');
    }
    setBusy(false);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      aria-label="Verify your email"
      className="mb-6 rounded-2xl border border-[#E5C3B5] bg-[#FBF5F2] p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <MailCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[#9C5336]"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-[#242522]">
              Verify your email to turn on cloud sync
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#5E5F57]">
              We sent a verification link to{' '}
              <span className="font-medium text-[#242522]">
                {email || 'your email'}
              </span>
              . Until then, your habits stay saved locally.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:pl-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleResend()}
            className="min-h-[38px] rounded-xl px-3 text-xs font-medium text-[#5E5F57] transition-colors hover:bg-[#F6E8E2] hover:text-[#242522] disabled:opacity-50 whitespace-nowrap"
          >
            Resend email
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCheck()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#426B55] px-3.5 text-xs font-medium text-[#FFFEFC] transition-colors hover:bg-[#355845] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>I’ve verified</span>
          </button>
        </div>
      </div>

      {status && (
        <p className="mt-2.5 pl-8 text-xs font-medium text-[#8C492E]">
          {status}
        </p>
      )}
    </motion.section>
  );
}
