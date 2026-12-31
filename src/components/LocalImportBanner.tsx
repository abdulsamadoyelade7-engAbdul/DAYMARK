import { CloudUpload } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface LocalImportBannerProps {
  count: number;
  isImporting: boolean;
  onImport: () => void;
  onDismiss: () => void;
}

export function LocalImportBanner({
  count,
  isImporting,
  onImport,
  onDismiss,
}: LocalImportBannerProps) {
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.section
          key="import-banner"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Import local habits"
          className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#C7DACB] bg-[#F4F9F5] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <CloudUpload
              className="mt-0.5 h-5 w-5 shrink-0 text-[#426B55]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#242522]">
                Save your {count} local {count === 1 ? 'habit' : 'habits'} to the
                cloud?
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#5E5F57]">
                We found habits saved on this browser that aren’t in your account
                yet.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
            <button
              type="button"
              disabled={isImporting}
              onClick={onDismiss}
              className="min-h-[40px] rounded-xl px-3 text-xs font-medium text-[#5E5F57] transition-colors hover:bg-[#E3EDE5] hover:text-[#242522] disabled:opacity-50 whitespace-nowrap"
            >
              Not now
            </button>
            <button
              type="button"
              disabled={isImporting}
              onClick={onImport}
              className="min-h-[40px] rounded-xl bg-[#426B55] px-4 text-xs font-medium text-[#FFFEFC] transition-colors hover:bg-[#355845] disabled:opacity-60 whitespace-nowrap"
            >
              {isImporting ? 'Importing…' : 'Import habits'}
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
