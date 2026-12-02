import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Compass, 
  Map, 
  Layers, 
  Ticket, 
  Menu, 
  X, 
  ShieldCheck,
  ChevronRight,
  User,
  LogOut,
  Settings,
  Sparkles,
  Radio
} from 'lucide-react';
import { RealtimeProvider } from '@neon/realtime-react';
import { logger } from '../utils/telemetryLogger';
import { neonRealtimeClient, signOutNeon } from '../lib/neonClient';
import CorridorLivePulseStrip from './CorridorLivePulseStrip';

export default function FloatingIslandNav({ 
  activeTab, 
  setActiveTab, 
  selectedPlacesCount = 0,
  onOpenSettings,
  onOpenAssistant,
  onOpenSafetyModal
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveDrawerOpen, setLiveDrawerOpen] = useState(false);
  const [livePulseMeta, setLivePulseMeta] = useState({ status: 'connecting', count: 0 });
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const stored = localStorage.getItem('globetrotter_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleAuthChange = () => {
      try {
        const stored = localStorage.getItem('globetrotter_user');
        setCurrentUser(stored ? JSON.parse(stored) : null);
      } catch {
        setCurrentUser(null);
      }
    };

    window.addEventListener('auth-change', handleAuthChange);
    return () => {
      window.removeEventListener('auth-change', handleAuthChange);
    };
  }, []);

  const handleSignOut = () => {
    localStorage.removeItem('globetrotter_user');
    localStorage.removeItem('globetrotter_token');
    signOutNeon();
    setCurrentUser(null);
    window.dispatchEvent(new Event('auth-change'));
  };

  const navItems = [
    { id: 'home', label: 'Overview', icon: Compass },
    { id: 'explore', label: '59 Districts', icon: Map },
    { id: 'planner', label: 'Planner', icon: Layers, badge: selectedPlacesCount > 0 ? selectedPlacesCount : null },
    { id: 'circuits', label: 'Road Trips', icon: Layers },
    { id: 'passes', label: 'Passes', icon: Ticket }
  ];

  return (
    <>
      {/* Desktop Floating Island Dock */}
      <nav className="fixed top-4 sm:top-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-5xl glass-island rounded-full px-3 sm:px-4 py-2 sm:py-2.5 flex items-center justify-between gap-2 transition-colors duration-200">
        
        {/* Brand Emblem */}
        <div 
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2 cursor-pointer group pl-0.5 sm:pl-1.5 min-w-0 shrink"
        >
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#E5C158]/15 border border-[#E5C158]/30 flex items-center justify-center transition-transform group-hover:scale-105 shrink-0">
            <span className="font-display font-bold text-xs sm:text-sm text-[#E5C158] tracking-wider">G</span>
          </div>
          <span className="font-display font-bold tracking-wider text-[11px] sm:text-sm text-white group-hover:text-[#E5C158] transition-colors truncate">
            GLOBETROTTER
          </span>
        </div>

        {/* Center Nav Links */}
        <div className="hidden lg:flex items-center gap-1 shrink-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors duration-200 flex items-center gap-1.5 cursor-pointer ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="island-active-pill"
                    className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/10"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  />
                )}
                <Icon className={`w-3.5 h-3.5 relative z-10 ${isActive ? 'text-[#E5C158]' : 'text-slate-400'}`} />
                <span className="relative z-10">{item.label}</span>
                {item.badge && (
                  <span className="relative z-10 px-1.5 py-0.2 rounded-full bg-[#E5C158] text-[#080A0F] font-semibold text-[10px] font-mono">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Action */}
        <div className="flex items-center gap-1.5 pr-0.5 sm:pr-1 shrink-0">
          {neonRealtimeClient && (
            <button
              type="button"
              onClick={() => setLiveDrawerOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0 text-xs"
              title="Live Updates"
              aria-label="Open Live Updates"
            >
              <Radio className="w-3 h-3 text-[#E5C158]" />
              <span className="font-mono text-[10px] tracking-wide">
                Live{livePulseMeta.count > 0 ? ` (${livePulseMeta.count})` : ''}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSafetyModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0 text-xs"
            title="Emergency Helplines (112, 108, 1363)"
            aria-label="Emergency Helplines"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            <span className="font-mono text-[10px] tracking-wide">SOS</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="hidden sm:flex w-8 h-8 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Settings"
            aria-label="Open Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>

          {currentUser ? (
            <div className="flex items-center gap-1.5 pl-0.5 shrink-0">
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-8 h-8 rounded-full bg-[#E5C158]/15 hover:bg-[#E5C158]/25 border border-[#E5C158]/30 flex items-center justify-center text-[#E5C158] text-xs font-semibold relative cursor-pointer transition-colors"
                title={`Signed in as ${currentUser.fullName || currentUser.phoneNumber || currentUser.email || 'Traveler'}`}
                aria-label="Account Settings"
              >
                <User className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleSignOut}
                className="hidden sm:flex w-8 h-8 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                logger.info('UI', 'Sign In button clicked from navbar dock');
                window.dispatchEvent(new CustomEvent('open-auth-modal', { detail: { reason: 'Sign in to access your booked passes and account.' } }));
              }}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer shrink-0"
              title="Sign In"
            >
              <span>Sign In</span>
            </button>
          )}

          {/* Split-Screen & Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Fullscreen Glass Overlay with Staggered Links */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-40 bg-[#080A0F]/95 backdrop-blur-3xl lg:hidden pt-24 px-6 pb-24 overflow-y-auto flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-3">
              
              {/* Mobile Auth Bar */}
              <div className="p-3.5 rounded-2xl bg-[#0E121A] border border-white/10 flex items-center justify-between mb-1">
                {currentUser ? (
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#E5C158]/15 border border-[#E5C158]/30 flex items-center justify-center text-[#E5C158] font-semibold text-xs">
                        {currentUser.fullName ? currentUser.fullName[0].toUpperCase() : 'U'}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-white">{currentUser.fullName || (currentUser.email ? currentUser.email.split('@')[0] : 'Traveler')}</span>
                        <span className="text-[10px] text-[#E5C158]/80">{currentUser.email || 'Guest access'}</span>
                      </div>
                    </div>
                    <button
                      onClick={handleSignOut}
                      className="px-3 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-medium cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between w-full">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-white">Traveler Account</span>
                      <span className="text-[10px] text-slate-400">Save passes & routes</span>
                    </div>
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        window.dispatchEvent(new CustomEvent('open-auth-modal', { detail: { reason: 'Sign in to access your booked passes and account.' } }));
                      }}
                      className="px-4 py-1.5 rounded-xl bg-[#E5C158] text-[#080A0F] font-semibold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-[#edd078] transition-colors"
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>Sign In</span>
                    </button>
                  </div>
                )}
              </div>

              {navItems.map((item, idx) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <motion.button
                    key={item.id}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#E5C158]/10 border-[#E5C158]/30 text-[#E5C158]'
                        : 'bg-[#0E121A] border-white/8 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <Icon className="w-5 h-5 text-[#E5C158]" />
                      <span className="font-medium text-base">{item.label}</span>
                    </div>
                    {item.badge ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#E5C158] text-[#080A0F] font-semibold text-xs">
                        {item.badge}
                      </span>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    )}
                  </motion.button>
                );
              })}
              {neonRealtimeClient && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLiveDrawerOpen(true);
                  }}
                  className="w-full p-4 rounded-2xl border border-white/8 bg-[#0E121A] hover:bg-white/[0.05] text-left flex items-center justify-between transition-colors text-slate-200 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <Radio className="w-5 h-5 text-[#E5C158]" />
                    <span className="font-medium text-base">Live Updates{livePulseMeta.count > 0 ? ` (${livePulseMeta.count})` : ''}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onOpenAssistant) onOpenAssistant();
                }}
                className="w-full p-4 rounded-2xl border border-white/8 bg-[#0E121A] hover:bg-white/[0.05] text-left flex items-center justify-between transition-colors text-slate-200 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <Sparkles className="w-5 h-5 text-[#E5C158]" />
                  <span className="font-medium text-base">Travel Assistant</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onOpenSafetyModal) onOpenSafetyModal();
                }}
                className="w-full p-4 rounded-2xl border border-white/8 bg-[#0E121A] hover:bg-white/[0.05] text-left flex items-center justify-between transition-colors text-slate-200 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <ShieldCheck className="w-5 h-5 text-rose-400" />
                  <span className="font-medium text-base">Emergency Helplines</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSettings();
                }}
                className="w-full p-4 rounded-2xl border border-white/8 bg-[#0E121A] hover:bg-white/[0.05] text-left flex items-center justify-between transition-colors text-slate-300 cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <Settings className="w-5 h-5 text-slate-400" />
                  <span className="font-medium text-base">Settings</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#0E121A] border border-white/8 flex items-center justify-between text-xs text-slate-400 font-sans-clean">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E5C158]" />
                <span>59 Districts · 646 Places</span>
              </div>
              <span>AP & TG</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {neonRealtimeClient && (
        <RealtimeProvider client={neonRealtimeClient}>
          <CorridorLivePulseStrip
            isOpen={liveDrawerOpen}
            onClose={() => setLiveDrawerOpen(false)}
            onUpdateLiveStatus={setLivePulseMeta}
          />
        </RealtimeProvider>
      )}
    </>
  );
}
