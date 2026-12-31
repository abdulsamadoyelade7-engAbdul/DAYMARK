import { Plus } from 'lucide-react';
import { motion } from 'motion/react';
import type { HabitColorId } from '../types/habit';
import { getHabitColor } from '../utils/colors';

interface EmptyStateProps {
  onAddSuggestion: (name: string, color: HabitColorId) => void;
}

const STARTER_HABITS: Array<{ name: string; color: HabitColorId }> = [
  { name: 'Drink a glass of water', color: 'slate' },
  { name: 'Read 15 minutes', color: 'sage' },
  { name: 'Take a 10-minute walk', color: 'terracotta' },
];

export function EmptyState({ onAddSuggestion }: EmptyStateProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      aria-label="No habits yet"
      className="rounded-xl border border-[#E6E2D8] bg-[#FFFEFC] px-5 py-8 text-center sm:px-8 sm:py-10"
    >
      <h2 className="text-lg font-medium text-[#242522]">
        Nothing on today’s list yet
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#5E5F57]">
        Add one small daily habit above to start building your seven-day rhythm,
        or pick one below to begin.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {STARTER_HABITS.map((suggestion, index) => {
          const theme = getHabitColor(suggestion.color);
          return (
            <motion.button
              key={suggestion.name}
              type="button"
              onClick={() => onAddSuggestion(suggestion.name, suggestion.color)}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: 0.06 + index * 0.04 }}
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DDD8CD] bg-[#F7F5F0] px-4 py-2 text-sm font-medium text-[#242522] transition-colors hover:border-[#C6C1B5] hover:bg-[#EFECE3]"
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: theme.accent }}
                className="h-2.5 w-2.5 rounded-full"
              />
              <span>{suggestion.name}</span>
              <Plus className="h-3.5 w-3.5 text-[#5E5F57]" aria-hidden="true" />
            </motion.button>
          );
        })}
      </div>
    </motion.section>
  );
}
