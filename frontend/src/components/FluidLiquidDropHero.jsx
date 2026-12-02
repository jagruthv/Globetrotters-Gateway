import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Compass, 
  Calendar, 
  ChevronRight,
  ChevronLeft,
  X
} from 'lucide-react';

// Curated authentic showcase destinations with verified government status & real local photography
const HERO_DESTINATIONS = [
  {
    id: 'borra',
    name: 'Borra Caves & Araku Valley',
    district: 'Alluri Sitharama Raju',
    state: 'Andhra Pradesh',
    image: '/images/aptourism/borra_caves.jpg',
    secondaryImage: '/images/aptourism/araku.jpg',
    tag: 'NATURAL LIMESTONE CAVES',
    isTicketed: true,
    entryType: 'Official APTDC Ticketed Caverns',
    groundRate: 40,
    rateBadge: '₹40 Official APTDC Gate Ticket',
    authority: 'Andhra Pradesh Tourism (APTDC)',
    highlights: 'Million-Year Stalactite Formations, Gosthani River Gorge, Araku Coffee Stalls',
    bestHours: '10:00 AM – 04:30 PM (Cavern Floodlights)',
    rating: 'APTDC Geo-Heritage Caverns',
    advisory: 'CAVERN NOTICE: Interior pathway is damp limestone; wear non-slip shoes. Gate ticket is ₹40 per visitor.',
    foodTip: 'Araku bamboo chicken and freshly brewed valley coffee.',
    tagline: 'Deep limestone caves descending 80 meters into the scenic Eastern Ghats mountains.',
    policyNotice: 'State Tourism Site: Official APTDC entry ticket is ₹40 / Person, purchased at the entrance counter. Globetrotter provides verified route guidance, audio tours, and offline emergency support.'
  },
  {
    id: 'gandikota',
    name: 'Gandikota Grand Canyon',
    district: 'YSR Kadapa',
    state: 'Andhra Pradesh',
    image: '/images/aptourism/gandikota.jpg',
    secondaryImage: '/images/circuits/gandikota.jpg',
    tag: 'GEOLOGICAL RIVER CANYON',
    isTicketed: false,
    entryType: 'Free Public Access',
    groundRate: 0,
    rateBadge: 'Free Entry (No Ticket Required)',
    authority: 'AP Tourism & Historic Fort',
    highlights: '300ft Penna River Sandstone Gorge, Fort Ramparts, Raghunatha Temple',
    bestHours: '05:30 AM – 08:30 AM (Sunrise Viewpoint)',
    rating: 'Penna River Sandstone Gorge',
    earlyEntry: true,
    earlyEntryTime: '05:30 AM',
    advisory: 'CANYON CAUTION: Natural gorge viewpoints have sheer 300ft drops with no railings. Maintain safe distance from cliff edges.',
    foodTip: 'Rayalaseema karam dosa and hot ragi sangati.',
    tagline: 'The Grand Canyon of India carved over millions of years through rugged red quartz granite by the Penna River.',
    policyNotice: 'Free Public Access: Open natural canyon viewpoint and fort complex. No entry ticket or pass is required to visit.'
  },
  {
    id: 'ramappa',
    name: 'Ramappa UNESCO Temple',
    district: 'Mulugu',
    state: 'Telangana',
    image: '/images/telangana/ramappa_temple.jpg',
    secondaryImage: '/images/circuits/warangal.jpg',
    tag: 'UNESCO WORLD HERITAGE',
    isTicketed: false,
    entryType: 'Free Public Access',
    groundRate: 0,
    rateBadge: 'Free Entry (No Ticket Required)',
    authority: 'UNESCO & Archaeological Survey of India',
    highlights: 'Kakatiya Sandbox Foundations, Floating Brick Shikhara, Basalt Sculptures',
    bestHours: '06:00 AM – 11:30 AM (Morning Darshan & Architecture)',
    rating: 'UNESCO World Heritage • 1213 AD',
    earlyEntry: true,
    earlyEntryTime: '06:00 AM',
    advisory: 'TEMPLE COURTESY: Traditional attire recommended for the sanctum. Footwear deposit stall available at the outer gate.',
    foodTip: 'Crispy sarva pindi and jowar roti with spicy chutney.',
    tagline: '800-year-old Kakatiya engineering triumph built with floating bricks and earthquake-resistant sandbox foundations.',
    policyNotice: 'Free Public Access: Temple darshan and architectural viewing are 100% free. No ticket or pass is required.'
  },
  {
    id: 'charminar',
    name: 'Charminar & Laad Bazaar',
    district: 'Hyderabad',
    state: 'Telangana',
    image: '/images/circuits/charminar_hyderabad_sovereign.jpg?v=20261119_charminar_verified',
    secondaryImage: '/images/telangana/charminar_hyderabad_sovereign.jpg?v=20261119_charminar_verified',
    tag: 'DECCAN IMPERIAL HERITAGE',
    isTicketed: false,
    entryType: 'Public Piazza (Balcony: ASI Ticket)',
    groundRate: 0,
    rateBadge: 'Free Piazza (Balcony: ₹25 ASI Ticket)',
    authority: 'Telangana Tourism & ASI Heritage',
    highlights: '1591 AD Qutb Shahi Minarets, Laad Bazaar Lac Bangles, Nimrah Irani Chai',
    bestHours: '05:00 PM – 10:30 PM (Evening Illumination)',
    rating: 'ASI Protected Monument',
    advisory: 'STREET ADVISORY: Purchase pearls and bangles from certified jewelers inside the bazaar to ensure authentic hallmarks.',
    foodTip: 'Irani chai with Osmania biscuits at Nimrah Cafe.',
    tagline: '16th-century monument of four arches at the center of Old Hyderabad markets.',
    policyNotice: 'Piazza Viewing is Free. Ascending to the upper gallery requires an official ASI ticket (₹25 at gate counter or asi.payumoney.com).'
  },
  {
    id: 'golconda',
    name: 'Golconda Fort & Acoustic Gates',
    district: 'Hyderabad',
    state: 'Telangana',
    image: '/images/telangana/golconda_fort_sovereign.jpg?v=20261119b',
    secondaryImage: '/images/circuits/golconda_fort_sovereign.jpg?v=20261119b',
    tag: 'MEDIEVAL CITADEL & ACOUSTICS',
    isTicketed: true,
    entryType: 'Official ASI Ticketed Monument',
    groundRate: 25,
    rateBadge: '₹25 Official ASI Gate Ticket',
    authority: 'Archaeological Survey of India (ASI)',
    highlights: 'Fateh Darwaza Acoustic Clapping Arch, Royal Domes, Sound & Light Show',
    bestHours: '09:00 AM – 05:30 PM (Daily Gate Timings)',
    rating: 'ASI National Citadel',
    advisory: 'GATE NOTICE: Official ₹25 entry ticket required at the gate. Sound & light evening show requires a separate ₹60 counter ticket.',
    foodTip: 'Hyderabadi dum biryani near the outer fort gates.',
    tagline: 'Diamond-capital medieval citadel featuring world-famous acoustic engineering where a hand clap echoes at the hilltop summit.',
    policyNotice: 'Ticketed Monument: Exact ASI gate rate is ₹25 / Person. Book online to get your QR gate pass and skip ticket counter lines.'
  }
];

const getInitialBookingDates = () => {
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const tomorrow = new Date(now.getTime() + 86400000).toISOString().split('T')[0];
  return { today, tomorrow };
};

const { today: DEFAULT_TODAY_ISO, tomorrow: DEFAULT_TOMORROW_ISO } = getInitialBookingDates();

export default function FluidLiquidDropHero({ 
  onExploreDistricts, 
  onLaunchTripPlanner, 
  onDirectBookPass,
  onPlanCustomTrip
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  
  // Date Management aligned to Jakob's Law (industry standard calendar picker)
  const todayIso = DEFAULT_TODAY_ISO;
  const tomorrowIso = DEFAULT_TOMORROW_ISO;
  const [travelDate, setTravelDate] = useState(DEFAULT_TOMORROW_ISO);
  const [travelersCount, setTravelersCount] = useState(2);

  const getDateLabel = (isoDate) => {
    if (!isoDate) return '';
    if (isoDate === todayIso) return 'Today';
    if (isoDate === tomorrowIso) return 'Tomorrow';
    try {
      const d = new Date(isoDate + 'T00:00:00');
      const diffDays = Math.round((d - new Date(todayIso + 'T00:00:00')) / 86400000);
      if (diffDays === 7) return 'In 1 Week';
      if (diffDays > 0 && diffDays < 7) return `In ${diffDays} Days`;
      return d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };
  
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  const activeDest = HERO_DESTINATIONS[activeIdx];

  // Auto-advance showcase every 14 seconds if user is active & tab visible
  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setActiveIdx((prev) => (prev + 1) % HERO_DESTINATIONS.length);
    }, 14000);
    return () => clearInterval(timer);
  }, []);

  const handleSelectDestination = (idx) => {
    setActiveIdx(idx);
  };

  const baseTicketTotal = activeDest.isTicketed ? activeDest.groundRate * travelersCount : 0;
  const totalPayable = baseTicketTotal;

  const triggerCheckout = () => {
    if (onDirectBookPass) {
      onDirectBookPass({
        destination: activeDest.name,
        district: activeDest.district,
        state: activeDest.state,
        date: travelDate,
        travelers: travelersCount,
        price: totalPayable === 0 ? 'Free (₹0)' : `₹${totalPayable}`,
      });
    } else {
      onLaunchTripPlanner();
    }
  };

  const handlePrimaryAction = () => {
    if (activeDest.isTicketed) {
      triggerCheckout();
    } else {
      setGuideModalOpen(true);
    }
  };

  return (
    <div className="relative min-h-[100dvh] lg:h-[100dvh] lg:max-h-[820px] w-full overflow-hidden bg-[#080A0F] flex flex-col justify-center pt-16 sm:pt-16 lg:pt-16 pb-3 sm:pb-4 px-4 md:px-8 lg:px-10 select-none">
      
      {/* Cinematic Ambient Destination Photography Background - High Vibrance, Bright & Vivid */}
      <div className="absolute inset-0 z-0">
        <AnimatePresence mode="wait">
          <motion.img
            key={activeDest.id}
            src={activeDest.image}
            alt={activeDest.name}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="w-full h-full object-cover object-center"
          />
        </AnimatePresence>

        {/* Lightweight Feathered Scrim: Protects Left & Mobile Text Contrast Without Mudding Photography */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#080A0F]/85 via-[#080A0F]/65 to-[#080A0F]/95 md:bg-gradient-to-r md:from-[#080A0F]/90 md:via-[#080A0F]/35 md:via-50% md:to-transparent pointer-events-none" />

        {/* Delicate Bottom Blend */}
        <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-[#080A0F] to-transparent pointer-events-none" />

        {/* Soft Top Clearance Under Island Nav */}
        <div className="absolute top-0 inset-x-0 h-16 bg-gradient-to-b from-[#080A0F]/50 to-transparent pointer-events-none" />

        {/* Golden-Hour Warmth Light Accent (High-performance gradient, zero GPU blur thrashing) */}
        <div className="absolute top-1/4 right-1/4 w-[400px] h-[400px] bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.06)_0,transparent_70%)] pointer-events-none" />
      </div>

      {/* Main Content Grid */}
      <div className="relative z-10 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-end lg:items-center my-auto pt-8">
        
        {/* Left Column: Clean Editorial Stack */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-white leading-[1.08] font-sans-clean max-w-xl">
              Andhra & Telangana, One Pass.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md font-sans-clean">
              Entry timings and digital passes across 59 districts.
            </p>
          </div>

          {/* Slim Booking Bar */}
          <div className="w-full max-w-2xl rounded-2xl bg-[#0B0F17]/95 border border-white/10 p-3 sm:p-4 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pb-3 border-b border-white/8">
              <div className="sm:col-span-6 flex flex-col px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
                <label htmlFor="hero-dest-select" className="text-[10px] text-slate-400 font-medium font-sans-clean">
                  Destination
                </label>
                <select
                  id="hero-dest-select"
                  aria-label="Select destination"
                  value={activeDest.id}
                  onChange={(e) => {
                    const foundIdx = HERO_DESTINATIONS.findIndex(d => d.id === e.target.value);
                    if (foundIdx !== -1) handleSelectDestination(foundIdx);
                  }}
                  className="bg-transparent text-white text-xs font-medium focus:outline-none cursor-pointer mt-0.5"
                >
                  {HERO_DESTINATIONS.map((d) => (
                    <option key={d.id} value={d.id} className="bg-[#0B0F17] text-white">
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3 flex flex-col px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
                <label htmlFor="hero-date-select" className="text-[10px] text-slate-400 font-medium flex items-center justify-between font-sans-clean">
                  <span>Date</span>
                  {getDateLabel(travelDate) && (
                    <span className="text-[9px] text-[#E5C158] truncate">{getDateLabel(travelDate)}</span>
                  )}
                </label>
                <input
                  id="hero-date-select"
                  type="date"
                  min={todayIso}
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  aria-label="Select date of visit"
                  className="bg-transparent text-white text-xs font-medium focus:outline-none cursor-pointer mt-0.5 [color-scheme:dark] w-full"
                />
              </div>

              <div className="sm:col-span-3 flex flex-col px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5">
                <label htmlFor="hero-guests-select" className="text-[10px] text-slate-400 font-medium font-sans-clean">
                  Guests
                </label>
                <select
                  id="hero-guests-select"
                  aria-label="Select number of guests"
                  value={travelersCount}
                  onChange={(e) => setTravelersCount(Number(e.target.value))}
                  className="bg-transparent text-white text-xs font-medium focus:outline-none cursor-pointer mt-0.5"
                >
                  <option value={1} className="bg-[#0B0F17] text-white">1 Guest</option>
                  <option value={2} className="bg-[#0B0F17] text-white">2 Guests</option>
                  <option value={3} className="bg-[#0B0F17] text-white">3 Guests</option>
                  <option value={4} className="bg-[#0B0F17] text-white">4 Guests</option>
                  <option value={6} className="bg-[#0B0F17] text-white">6 Guests</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-300 font-sans-clean">
                {activeDest.isTicketed ? `Gate Rate: ₹${activeDest.groundRate} / guest` : 'Free public monument'}
              </span>

              {!activeDest.isTicketed ? (
                <button
                  onClick={() => setGuideModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-white font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Visitor Guide</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={handlePrimaryAction}
                  className="px-5 py-2 rounded-xl bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Get Pass · ₹{totalPayable}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Quiet Text Actions */}
          <div className="flex items-center gap-5 text-xs">
            <button
              onClick={onExploreDistricts}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#E5C158] transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#E5C158]" />
              <span>59 Districts</span>
            </button>
            <button
              onClick={() => {
                if (onPlanCustomTrip) {
                  onPlanCustomTrip('Plan a trip across Andhra Pradesh and Telangana');
                } else if (onLaunchTripPlanner) {
                  onLaunchTripPlanner();
                }
              }}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#E5C158] transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#E5C158]" />
              <span>Trip Planner</span>
            </button>
          </div>
        </div>

        {/* Right Column: Quiet Architectural Caption Card */}
        <div className="lg:col-span-5 flex flex-col items-center lg:items-end w-full">
          <div className="w-full max-w-sm rounded-2xl bg-[#0B0F17]/80 backdrop-blur-md border border-white/10 p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white font-sans-clean leading-snug">
                  {activeDest.name}
                </h3>
                <span className="text-xs text-slate-400 mt-0.5 block">
                  {activeDest.district}, {activeDest.state}
                </span>
              </div>
              <span className="text-xs font-mono font-medium text-[#E5C158] shrink-0">
                {activeDest.isTicketed ? `₹${activeDest.groundRate}` : 'Free'}
              </span>
            </div>

            <p className="text-xs text-slate-300 font-sans-clean">
              {activeDest.bestHours}
            </p>

            <div className="pt-3 border-t border-white/8 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {HERO_DESTINATIONS.map((dest, i) => (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => handleSelectDestination(i)}
                    aria-label={`View ${dest.name}`}
                    className={`h-1 rounded-full transition-all duration-300 cursor-pointer ${
                      i === activeIdx ? 'w-5 bg-[#E5C158]' : 'w-1.5 bg-white/20 hover:bg-white/40'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleSelectDestination((activeIdx - 1 + HERO_DESTINATIONS.length) % HERO_DESTINATIONS.length)}
                  aria-label="Previous destination"
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleSelectDestination((activeIdx + 1) % HERO_DESTINATIONS.length)}
                  aria-label="Next destination"
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Free Destination Guide Modal */}
      <AnimatePresence>
        {guideModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 10 }}
              className="relative w-full max-w-lg max-h-[85vh] bg-[#0B0F17] border border-white/10 rounded-2xl p-6 flex flex-col gap-4 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-white/8 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-white font-sans-clean">
                    {activeDest.name}
                  </h3>
                  <span className="text-xs text-slate-400">
                    {activeDest.district}, {activeDest.state}
                  </span>
                </div>
                <button
                  onClick={() => setGuideModalOpen(false)}
                  aria-label="Close destination guide"
                  className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative h-40 rounded-xl overflow-hidden bg-slate-900">
                <img src={activeDest.image} alt={activeDest.name} className="w-full h-full object-cover" />
              </div>

              <div className="flex flex-col gap-2 text-xs text-slate-300 leading-relaxed">
                <p>{activeDest.policyNotice}</p>
                <p><strong className="text-white">Hours:</strong> {activeDest.bestHours}</p>
                <p><strong className="text-white">Food nearby:</strong> {activeDest.foodTip}</p>
                <p className="text-[#E5C158]">{activeDest.advisory}</p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setGuideModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-white text-xs cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    setGuideModalOpen(false);
                    triggerCheckout();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] font-semibold text-xs cursor-pointer"
                >
                  Save Free Pass
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
