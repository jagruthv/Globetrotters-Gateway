import React from 'react';
import { motion } from 'framer-motion';
import { Compass, MessageSquare } from 'lucide-react';

export default function AssistantFloatingTrigger({ isOpen, onToggle }) {
  return (
    <motion.button
      onClick={onToggle}
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      aria-label="Toggle Travel Concierge"
      className={`hidden md:flex fixed bottom-6 right-6 z-40 items-center gap-2.5 px-4 py-2.5 rounded-full shadow-[0_10px_35px_rgba(0,0,0,0.65)] backdrop-blur-xl border transition-colors cursor-pointer ${
        isOpen
          ? 'bg-[#E5C158] text-[#080A0F] border-[#E5C158] font-semibold'
          : 'bg-[#0B0F17]/95 text-white border-white/10 hover:border-[#E5C158]/40'
      }`}
    >
      <div className="relative flex items-center justify-center">
        {isOpen ? (
          <MessageSquare className="w-4 h-4 text-[#080A0F]" />
        ) : (
          <>
            <Compass className="w-4 h-4 text-[#E5C158]" />
            <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#E5C158]" />
          </>
        )}
      </div>

      <span className="text-xs font-medium font-sans-clean tracking-tight">
        {isOpen ? 'Close' : 'Concierge'}
      </span>

      <span
        className={`hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono border ${
          isOpen
            ? 'bg-[#080A0F]/15 text-[#080A0F] border-[#080A0F]/25'
            : 'bg-white/[0.06] text-slate-400 border-white/10'
        }`}
      >
        Ctrl+K
      </span>
    </motion.button>
  );
}
