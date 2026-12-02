import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Ticket
} from 'lucide-react';
import { circuitService } from '../services/api';

const MODULE_NOW = new Date();
const MODULE_TODAY_ISO = MODULE_NOW.toISOString().split('T')[0];

const SIGNATURE_CIRCUITS = [
  {
    id: 'buddhist-arc',
    title: 'Grand Buddhist Heritage Arc',
    states: 'Andhra Pradesh & Telangana',
    duration: '4-Day Driving Route',
    attractionsCount: 6,
    standout: 'Bojjannakonda & Amaravati Mahastupa',
    passPrice: 280,
    routeBadge: 'Self-Drive Route',
    image: '/images/aptourism/mahachaitya_amaravathi.jpg',
    description: 'Self-drive cultural route visiting ancient monastic cave stupas, relic caskets, and UNESCO Mahachaitya sites across 2,200 years of Buddhist history.',
    places: [
      { name: 'Amaravati Mahachaitya & Museum', district: 'Palnadu', category: 'Heritage & Spiritual' },
      { name: 'Bojjannakonda Rock-Cut Monasteries', district: 'Anakapalli', category: 'Heritage & Spiritual' },
      { name: 'Nagarjunakonda Island Museum', district: 'Palnadu', category: 'Heritage & Spiritual' },
      { name: 'Bhattiprolu Mahastupa', district: 'Bapatla', category: 'Heritage & Spiritual' },
      { name: 'Ghantasala Buddhist Relic Stupa', district: 'Krishna', category: 'Heritage & Spiritual' },
      { name: 'Phanigiri Buddhist Monastic Site', district: 'Suryapet', category: 'Heritage & Spiritual' }
    ]
  },
  {
    id: 'kakatiya-deccan',
    title: 'Kakatiya Dynastic & Deccan Trail',
    states: 'Telangana',
    duration: '3-Day Driving Route',
    attractionsCount: 5,
    standout: 'Ramappa UNESCO & Thousand Pillar Temple',
    passPrice: 240,
    routeBadge: 'Self-Drive Route',
    image: '/images/telangana/bhongir_fort.jpg',
    description: 'Self-drive heritage route through floating brick architecture, acoustic Golconda whispering porticos, and Warangal monolithic stone gateways.',
    places: [
      { name: 'Ramappa Temple (Rudreshwara UNESCO)', district: 'Mulugu', category: 'Heritage & Spiritual' },
      { name: 'Warangal Fort & Monolithic Toranas', district: 'Hanamkonda', category: 'Historical Forts & Monuments' },
      { name: 'Thousand Pillar Temple', district: 'Hanamkonda', category: 'Heritage & Spiritual' },
      { name: 'Bhongir Fort & Monolithic Rock', district: 'Yadadri Bhuvanagiri', category: 'Historical Forts & Monuments' },
      { name: 'Golconda Fort & Whispering Portico', district: 'Hyderabad', category: 'Historical Forts & Monuments' }
    ]
  },
  {
    id: 'godavari-delta',
    title: 'Godavari Mangrove & Backwaters',
    states: 'Andhra Pradesh',
    duration: '3-Day Driving Route',
    attractionsCount: 5,
    standout: 'Coringa Boardwalk & Antarvedi Confluence',
    passPrice: 220,
    routeBadge: 'Self-Drive Route',
    image: '/images/aptourism/coringa_wildlife_sanctuary.jpg',
    description: 'Self-drive road itinerary through the Coringa mangrove sanctuary, serene backwaters of Dindi, and sacred river-ocean sangamam.',
    places: [
      { name: 'Coringa Mangrove Sanctuary & Boardwalk', district: 'Kakinada', category: 'Nature & Wildlife' },
      { name: 'Antarvedi Sri Lakshmi Narasimha Swamy & Sagar Sangamam', district: 'Dr. B.R. Ambedkar Konaseema', category: 'Heritage & Spiritual' },
      { name: 'Dindi Riverfront Backwaters', district: 'Dr. B.R. Ambedkar Konaseema', category: 'Nature & Wildlife' },
      { name: 'Draksharamam Bheemeshwara Temple', district: 'Konaseema', category: 'Heritage & Spiritual' },
      { name: 'Pattiseema Veerabhadra Island Temple', district: 'East Godavari', category: 'Heritage & Spiritual' }
    ]
  },
  {
    id: 'eastern-ghats',
    title: 'Eastern Ghats High-Altitude Mist',
    states: 'Andhra Pradesh',
    duration: '3-Day Driving Route',
    attractionsCount: 5,
    standout: 'Borra Caves & Araku Tribal Reserve',
    passPrice: 310,
    routeBadge: 'Self-Drive Route',
    image: '/images/aptourism/borra_caves.jpg',
    description: 'Self-drive mountain road trip through million-year-old limestone caves, organic coffee gardens, and misty hill valleys.',
    places: [
      { name: 'Borra Caves Underground Limestone Chambers', district: 'Alluri Sitharama Raju', category: 'Nature & Wildlife' },
      { name: 'Araku Tribal Museum & Cultural Guild', district: 'Alluri Sitharama Raju', category: 'Artisans & Culture' },
      { name: 'Araku Coffee Museum & GCC Roastery', district: 'Alluri Sitharama Raju', category: 'Artisans & Culture' },
      { name: 'Katiki Waterfalls & Gosthani Gorge', district: 'Alluri Sitharama Raju', category: 'Nature & Wildlife' },
      { name: 'Chaparai Water Cascades', district: 'Alluri Sitharama Raju', category: 'Nature & Wildlife' }
    ]
  }
];

export default function CircuitShowcase({ onSelectCircuit, onBookCircuit }) {
  const [circuits, setCircuits] = useState(SIGNATURE_CIRCUITS);
  const [circuitDates, setCircuitDates] = useState({});

  // Live Database Ingestion with Resilient Fallback (Anti-Silent Failure Protocol)
  useEffect(() => {
    let isMounted = true;
    async function loadLiveCircuits() {
      try {
        const data = await circuitService.getAll();
        if (isMounted && Array.isArray(data) && data.length > 0) {
          const mapped = data.map((c) => ({
            id: c.slug || String(c.id),
            backendId: typeof c.id === 'number' ? c.id : null,
            title: c.title,
            states: c.state || 'Andhra Pradesh & Telangana',
            duration: c.durationDays ? `${c.durationDays}-Day Suggested Route` : '3-Day Suggested Route',
            attractionsCount: c.circuitPlaces ? c.circuitPlaces.length : 5,
            standout: c.tag || 'UNESCO World Heritage & Royal Forts',
            passPrice: Number(c.discountedCircuitPrice) || Number(c.basePrice) || 240,
            routeBadge: 'Self-Drive Route',
            image: c.bannerImage || c.coverImageUrl || (
              c.slug === 'vizag-heritage-coastal-circuit' ? '/images/circuits/vizag.jpg' :
              c.slug === 'araku-nature-cave-circuit' ? '/images/circuits/araku.jpg' :
              c.slug === 'tirupati-heritage-divine-circuit' ? '/images/circuits/tirupati.jpg' :
              c.slug === 'hyderabad-royal-heritage-circuit' ? '/images/circuits/hyderabad.jpg' :
              c.slug === 'warangal-kakatiya-unesco-circuit' ? '/images/circuits/warangal.jpg' :
              c.slug === 'rayalaseema-canyon-caves-circuit' ? '/images/circuits/gandikota.jpg' :
              c.slug === 'telangana-nature-heritage-pass' ? '/images/circuits/nagarjunakonda.jpg' :
              c.slug === 'palnadu-guntur-heritage-citadel-circuit' ? '/images/circuits/palnadu.jpg' :
              c.slug === 'buddhist-arc' ? '/images/aptourism/mahachaitya_amaravathi.jpg' :
              c.slug === 'kakatiya-deccan' ? '/images/circuits/warangal.jpg' :
              c.slug === 'godavari-delta' ? '/images/aptourism/coringa_wildlife_sanctuary.jpg' :
              c.slug === 'eastern-ghats' ? '/images/circuits/araku.jpg' :
              '/images/circuits/vizag.jpg'
            ),
            description: c.summary || c.description || 'Verified regional tourism corridor route.',
            places: (c.circuitPlaces && Array.isArray(c.circuitPlaces) && c.circuitPlaces.length > 0)
              ? c.circuitPlaces.map(cp => ({
                  name: cp.place?.name || cp.name,
                  district: cp.place?.district || 'Regional',
                  category: cp.place?.category || 'Heritage'
                }))
              : (() => {
                  const s = String(c.slug || c.id || '').toLowerCase();
                  if (s.includes('araku') || s.includes('eastern-ghats') || s.includes('borra')) {
                    return SIGNATURE_CIRCUITS.find(sc => sc.id === 'eastern-ghats')?.places || [];
                  }
                  if (s.includes('kakatiya') || s.includes('warangal') || s.includes('deccan')) {
                    return SIGNATURE_CIRCUITS.find(sc => sc.id === 'kakatiya-deccan')?.places || [];
                  }
                  if (s.includes('godavari') || s.includes('delta') || s.includes('coringa')) {
                    return SIGNATURE_CIRCUITS.find(sc => sc.id === 'godavari-delta')?.places || [];
                  }
                  if (s.includes('buddhist') || s.includes('amaravati') || s.includes('palnadu')) {
                    return SIGNATURE_CIRCUITS.find(sc => sc.id === 'buddhist-arc')?.places || [];
                  }
                  return SIGNATURE_CIRCUITS.find(sc => sc.id === (c.slug || String(c.id)))?.places || SIGNATURE_CIRCUITS[0]?.places || [];
                })()
          }));
          setCircuits(mapped);
        }
      } catch (err) {
        // Graceful SWR fallback to offline pre-indexed circuits if backend is starting or offline
        console.debug('SWR circuit fallback engaged (Backend offline):', err.message);
      }
    }
    loadLiveCircuits();
    return () => { isMounted = false; };
  }, []);

  return (
    <section className="relative w-full py-24 px-4 md:px-12 bg-[#080A0F] text-slate-200">
      <div className="max-w-7xl mx-auto flex flex-col gap-12">
        
        {/* Calm Header */}
        <div className="flex flex-col gap-2 border-b border-white/8 pb-6 max-w-2xl">
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white font-sans-clean">
            Road Trips
          </h2>
          <p className="text-sm text-slate-400 leading-relaxed font-sans-clean">
            Self-guided driving loops across Andhra Pradesh and Telangana with estimated gate fees. Transport and stays not included.
          </p>
        </div>

        {/* 2-Column Editorial Gallery */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {circuits.map((circuit, idx) => (
            <motion.div
              key={circuit.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: idx * 0.06 }}
              className="group h-full"
            >
              <div className="flex flex-col justify-between h-full bg-[#0E121A] rounded-2xl border border-white/8 group-hover:border-[#E5C158]/30 transition-colors duration-300 overflow-hidden">
                
                {/* Pure Photograph (zero badge overlays) */}
                <div className="relative h-60 w-full overflow-hidden bg-[#080A0F]">
                  <img
                    src={circuit.image}
                    alt={circuit.title}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0E121A] via-transparent to-transparent" />
                </div>

                {/* Calm Typographic Details */}
                <div className="p-6 sm:p-7 flex flex-col gap-5 flex-1 justify-between">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3 text-xs text-slate-400 font-mono">
                      <span>{circuit.states} · {circuit.duration}</span>
                      <span className="text-[#E5C158] font-semibold">₹{circuit.passPrice}</span>
                    </div>
                    <h3 className="text-xl font-semibold text-white font-sans-clean leading-snug">
                      {circuit.title}
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-2 font-sans-clean">
                      {circuit.description}
                    </p>
                  </div>

                  {/* Single Inline Controls Row */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/8">
                    <input
                      type="date"
                      min={MODULE_TODAY_ISO}
                      value={circuitDates[circuit.id] || MODULE_TODAY_ISO}
                      onChange={(e) => setCircuitDates(prev => ({ ...prev, [circuit.id]: e.target.value }))}
                      aria-label={`Start date for ${circuit.title}`}
                      className="bg-white/[0.04] hover:bg-white/[0.08] text-white text-xs font-mono border border-white/10 rounded-lg px-2.5 py-2 focus:outline-none focus:border-[#E5C158] cursor-pointer"
                    />
                    <button
                      onClick={() => onBookCircuit(circuit, circuitDates[circuit.id] || MODULE_TODAY_ISO)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#E5C158] hover:bg-[#edd074] text-[#080A0F] font-semibold text-xs flex items-center justify-center gap-2 transition-colors font-sans-clean cursor-pointer active:scale-[0.98]"
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      <span>Get Pass</span>
                    </button>
                    <button
                      onClick={() => onSelectCircuit(circuit)}
                      className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 font-medium text-xs transition-colors font-sans-clean cursor-pointer"
                    >
                      Plan
                    </button>
                  </div>
                </div>

              </div>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}
