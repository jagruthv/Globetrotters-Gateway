import React from 'react';
import { 
  Compass, 
  Map, 
  Layers, 
  Ticket, 
  Sparkles 
} from 'lucide-react';

export default function MobileAppBottomDock({ 
  activeTab, 
  setActiveTab, 
  selectedPlacesCount = 0 
}) {
  const tabs = [
    { id: 'home', label: 'Overview', icon: Compass },
    { id: 'explore', label: 'Districts', icon: Map },
    { id: 'passes', label: 'Passes', icon: Ticket, isCenter: true },
    { id: 'planner', label: 'Plan', icon: Layers, badge: selectedPlacesCount > 0 ? selectedPlacesCount : null },
    { id: 'circuits', label: 'Tours', icon: Sparkles },
  ];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 p-3 pointer-events-none">
      <div className="w-full max-w-md mx-auto glass-island rounded-full px-3 py-2 flex items-center justify-around pointer-events-auto border border-white/10 bg-[#0B0F17]/92">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          if (tab.isCenter) {
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab('passes')}
                className="relative -top-3 w-12 h-12 rounded-full bg-[#E5C158] text-[#080A0F] flex items-center justify-center active:scale-[0.97] transition-transform duration-100 cursor-pointer"
                aria-label="Passes"
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-col items-center gap-1 py-1 px-2 transition-colors duration-150 cursor-pointer ${
                isActive ? 'text-[#E5C158]' : 'text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'text-[#E5C158]' : 'text-slate-400'}`} />
                {tab.badge && (
                  <span className="absolute -top-1.5 -right-2 w-4 h-4 rounded-full bg-[#E5C158] text-[#080A0F] font-semibold text-[9px] flex items-center justify-center font-mono">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className={`text-[10px] font-medium ${isActive ? 'text-white' : 'text-slate-400'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
