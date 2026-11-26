import React, { useState } from 'react';
import { X, MapPin, Navigation, Phone, Clock } from 'lucide-react';


interface LocationMapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LocationMapModal: React.FC<LocationMapModalProps> = ({ isOpen, onClose }) => {
  const [mapLoaded, setMapLoaded] = useState(false);

  if (!isOpen) return null;

  const address = 'RS Umbrella Healthcare, Jakarta, Indonesia';
  const mapUrl = `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-fade-in">
      <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-down">
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-[#E11D48]" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#0F172A]">Peta Lokasi & Jaringan Pasien</h2>
              <p className="text-xs text-slate-500 mt-0.5">Navigasi ruangan rumah sakit dan sebaran testimoni global</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-all active:scale-95"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-0">
          {/* Map column */}
          <div className="lg:col-span-3 relative bg-slate-100">
            <div
              className={`relative w-full h-[420px] overflow-hidden transition-opacity duration-700 ${mapLoaded ? 'opacity-100' : 'opacity-0'}`}
            >
              <iframe
                title="Peta RS Umbrella"
                src={mapUrl}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                onLoad={() => setMapLoaded(true)}
              />
              {/* animated location pin overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="relative flex h-6 w-6">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E11D48] opacity-40" />
                  <span className="relative inline-flex rounded-full h-6 w-6 bg-[#E11D48] border-2 border-white shadow-lg" />
                </span>
              </div>
            </div>
            {!mapLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="flex items-center gap-2 text-slate-500 text-sm">
                  <span className="w-2 h-2 rounded-full bg-[#E11D48] animate-pulse" />
                  Memuat peta...
                </div>
              </div>
            )}
          </div>

          {/* Info column */}
          <div className="lg:col-span-2 p-6 space-y-4 border-t lg:border-t-0 lg:border-l border-slate-100 bg-white">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#E11D48] mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Alamat</p>
                <p className="text-xs text-slate-500 mt-0.5">Jl. Kesehatan No. 88, Jakarta Pusat</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#E11D48] mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Call Center</p>
                <p className="text-xs text-slate-500 mt-0.5">(021) 8065-0000</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#E11D48] mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Jam Operasional</p>
                <p className="text-xs text-slate-500 mt-0.5">IGD 24 Jam • Poliklinik 08.00-20.00</p>
              </div>
            </div>
            <div className="pt-2">
              <p className="text-xs font-bold text-slate-500 uppercase mb-2">Fasilitas Utama</p>
              <ul className="text-xs text-slate-600 space-y-1">
                <li>• IGD 24 Jam</li>
                <li>• Rawat Inap & ICU</li>
                <li>• Laboratorium & Radiologi</li>
                <li>• Farmasi 24 Jam</li>
                <li>• Parkir & Ambulans</li>
              </ul>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-2xl bg-[#E11D48] text-white text-sm font-bold hover:bg-[#BE123C] transition-all active:scale-95"
            >
              <Navigation className="w-4 h-4" />
              Buka di Google Maps
            </a>
          </div>
        </div>

      </div>
    </div>
  );
};
