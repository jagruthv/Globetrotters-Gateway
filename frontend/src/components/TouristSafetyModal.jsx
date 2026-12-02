import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  ShieldCheck, 
  PhoneCall, 
  AlertTriangle, 
  HeartPulse, 
  Shield, 
  Truck, 
  Trees, 
  Info
} from 'lucide-react';

const EMERGENCY_CONTACTS = [
  {
    number: '112',
    title: 'Police, Fire & Rescue',
    subtitle: 'National Emergency Line',
    badge: 'Emergency',
    badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    icon: Shield,
    iconColor: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    description: 'Works across all networks, even without active mobile balance.'
  },
  {
    number: '108',
    title: 'Ambulance Service',
    subtitle: 'AP & Telangana Medical Dispatch',
    badge: 'Medical',
    badgeColor: 'bg-white/[0.05] text-[#E5C158] border-[#E5C158]/25',
    icon: HeartPulse,
    iconColor: 'text-[#E5C158] bg-white/[0.04] border-white/10',
    description: '24/7 highway and rural emergency ambulance dispatch.'
  },
  {
    number: '1363',
    title: 'Tourist Helpline',
    subtitle: 'Multi-Lingual Support',
    badge: 'Travel Desk',
    badgeColor: 'bg-white/[0.05] text-[#E5C158] border-[#E5C158]/25',
    icon: PhoneCall,
    iconColor: 'text-[#E5C158] bg-white/[0.04] border-white/10',
    description: 'Support in English, Hindi, and Telugu for route help and complaints.'
  },
  {
    number: '1091',
    title: 'Women Safety Helpline',
    subtitle: 'Disha & SHE Teams',
    badge: 'Safety',
    badgeColor: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    icon: ShieldCheck,
    iconColor: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
    description: 'Direct police protection desk across AP and Telangana.'
  },
  {
    number: '1033',
    title: 'Highway Roadside Aid',
    subtitle: 'NHAI Patrol & Towing',
    badge: 'Highways',
    badgeColor: 'bg-white/[0.05] text-[#E5C158] border-[#E5C158]/25',
    icon: Truck,
    iconColor: 'text-[#E5C158] bg-white/[0.04] border-white/10',
    description: 'Breakdown towing and aid along NH-16, NH-65, NH-44, and NH-765.'
  },
  {
    number: '1930',
    title: 'Cyber & UPI Fraud',
    subtitle: 'Unauthorized Payment Freeze',
    badge: 'Payments',
    badgeColor: 'bg-white/[0.05] text-slate-300 border-white/10',
    icon: AlertTriangle,
    iconColor: 'text-[#E5C158] bg-white/[0.04] border-white/10',
    description: 'Report duplicate charges, fake QR codes, or booking scams.'
  }
];

const CORRIDOR_SAFETY_TIPS = [
  {
    title: 'Forest Checkpost Night Curfew (9:00 PM – 6:00 AM)',
    icon: Trees,
    text: 'Srisailam Amrabad Tiger Reserve and Nallamala ghat entry checkposts strictly close overnight. Plan to cross before 8:30 PM to avoid waiting until morning.'
  },
  {
    title: 'Underground Caves & Forest Dead Zones',
    icon: AlertTriangle,
    text: 'Borra Caves and Belum Caves have zero mobile reception inside the subterranean chambers. Set a clear meeting spot with family before going in.'
  },
  {
    title: 'Temple Attire & Mobile Deposit',
    icon: Info,
    text: 'Major spiritual shrines (Tirumala, Srisailam, Simhachalam) require modest clothing (Dhoti/Kurta or Saree/Salwar). Mobile phones must be deposited at verified token counters.'
  }
];

export default function TouristSafetyModal({ isOpen, onClose }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tourist-safety-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-[2rem] bg-[#0A0E17] border border-white/10 shadow-2xl flex flex-col text-slate-200"
          >
            {/* Modal Top Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/10 bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="tourist-safety-title" className="text-base font-semibold text-white font-sans-clean">
                    Emergency Helplines
                  </h3>
                  <p className="text-xs text-slate-400 font-sans-clean">
                    24/7 numbers for Andhra Pradesh & Telangana
                  </p>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                aria-label="Close safety modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto p-6 space-y-6 no-scrollbar">
              
              {/* Emergency Numbers Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 font-sans-clean">
                    One-Tap Emergency Dialers
                  </span>
                  <span className="text-[11px] text-amber-400 font-sans-clean">
                    Toll-Free 24×7
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EMERGENCY_CONTACTS.map((item) => {
                    const ItemIcon = item.icon;
                    return (
                      <div
                        key={item.number}
                        className="p-4 rounded-2xl bg-[#0E121A] border border-white/[0.08] hover:border-white/15 transition-colors flex flex-col justify-between gap-3 group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-3">
                            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${item.iconColor}`}>
                              <ItemIcon className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-base font-semibold text-white font-mono tracking-tight">
                                  {item.number}
                                </span>
                                <span className={`text-[10px] px-2 py-0.5 rounded border font-medium font-sans-clean ${item.badgeColor}`}>
                                  {item.badge}
                                </span>
                              </div>
                              <h4 className="text-xs font-semibold text-slate-200 mt-0.5 font-sans-clean">
                                {item.title}
                              </h4>
                            </div>
                          </div>
                        </div>

                        <p className="text-[11px] text-slate-400 leading-relaxed font-sans-clean">
                          {item.description}
                        </p>

                        <a
                          href={`tel:${item.number}`}
                          className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-[#E5C158] hover:text-[#080A0F] text-[#E5C158] text-xs font-semibold transition-colors flex items-center justify-center gap-2 border border-white/10 group-hover:border-[#E5C158]/40"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Dial {item.number}</span>
                        </a>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Corridor Safety Alerts */}
              <div className="space-y-3 pt-2">
                <span className="text-xs font-semibold text-slate-300 font-sans-clean">
                  Key Travel Advisories
                </span>

                <div className="space-y-2.5">
                  {CORRIDOR_SAFETY_TIPS.map((tip) => {
                    const TipIcon = tip.icon;
                    return (
                      <div
                        key={tip.title}
                        className="p-3.5 rounded-xl bg-[#0E121A] border border-white/[0.08] flex items-start gap-3"
                      >
                        <TipIcon className="w-4 h-4 text-[#E5C158] shrink-0 mt-0.5" />
                        <div>
                          <h5 className="text-xs font-semibold text-white font-sans-clean">
                            {tip.title}
                          </h5>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed font-sans-clean">
                            {tip.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Regional Major Hospital Helpdesks */}
              <div className="p-4 rounded-2xl bg-[#0E121A] border border-white/[0.08] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200 font-sans-clean">
                  <HeartPulse className="w-3.5 h-3.5 text-[#E5C158]" />
                  <span>Nearest Major Hospitals</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-400 font-sans-clean">
                  <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <strong className="text-slate-200">Araku & Vizag:</strong> KGH Visakhapatnam & Area Hospital Araku
                  </div>
                  <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <strong className="text-slate-200">Tirupati & Rayalaseema:</strong> SVIMS & Ruia Hospital Tirupati
                  </div>
                  <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <strong className="text-slate-200">Hyderabad Metro:</strong> Osmania Hospital & Gandhi Hospital
                  </div>
                  <div className="p-2 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <strong className="text-slate-200">Warangal & Ramappa:</strong> MGM Hospital Warangal
                  </div>
                </div>
              </div>

            </div>

            {/* Modal Bottom Footer */}
            <div className="p-4 border-t border-white/10 bg-white/[0.01] flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-sans-clean">
                Emergency Assistance Directory
              </span>
              <button
                onClick={onClose}
                className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-semibold font-sans-clean transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
