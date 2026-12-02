import React, { useState } from 'react';
import { X, MapPin, Navigation, Phone, Clock } from 'lucide-react';
import { HOSPITAL_METADATA } from '../data/hospitalData';

interface LocationMapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LocationMapModal: React.FC<LocationMapModalProps> = ({ isOpen, onClose }) => {
  const [mapLoaded, setMapLoaded] = useState(false);

  if (!isOpen) return null;

  const address = `${HOSPITAL_METADATA.facilityName}, ${HOSPITAL_METADATA.address}`;
  const mapUrl = `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-fade-in"
    >
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-down max-h-[90vh] overflow-y-auto">
        <div className="px-6 pt-5 pb-4 border-b border-slate-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-[#E11D48]" aria-hidden="true" />
            </div>
            <div>
              <h2 id="location-modal-title" className="text-lg sm:text-xl font-extrabold text-[#0F172A]">
                Lokasi &amp; Kontak {HOSPITAL_METADATA.facilityName}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Akses IGD 24 jam, poliklinik spesialis, dan layanan rawat inap
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Tutup peta lokasi"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-0">
          <div className="lg:col-span-3 relative bg-slate-100 min-h-[320px] sm:min-h-[420px]">
            <iframe
              title="Peta Lokasi RS Umbrella"
              src={mapUrl}
              className={`w-full h-[320px] sm:h-[420px] border-0 transition-opacity duration-500 ${
                mapLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              onLoad={() => setMapLoaded(true)}
            />
            {!mapLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-100 text-slate-700 space-y-2">
                <MapPin className="w-7 h-7 text-[#E11D48]" aria-hidden="true" />
                <p className="text-sm font-bold text-[#0F172A]">{HOSPITAL_METADATA.address}</p>
                <p className="text-xs text-slate-600">
                  Memuat pratinjau peta Google Maps, atau gunakan tombol di samping untuk membuka navigasi langsung.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-2 p-6 space-y-4 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white text-left">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#E11D48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Alamat</p>
                <p className="text-xs text-slate-600 mt-0.5">{HOSPITAL_METADATA.address}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#E11D48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Hotline IGD &amp; Call Center</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  IGD 24 Jam: (021) 8065-9911 · Call Center: (021) 8065-0000
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-[#E11D48] mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Jam Operasional</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  IGD 24 Jam Non-Stop · Poliklinik: Senin - Sabtu 08:00 - 21:00 WIB
                </p>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Fasilitas Utama
              </p>
              <ul className="text-xs text-slate-700 space-y-1">
                <li>IGD &amp; Trauma Center 24 Jam</li>
                <li>Rawat Inap VVIP, VIP, Kelas 1-3 &amp; ICU/NICU</li>
                <li>Laboratorium &amp; Radiologi CT-Scan 128 Slices</li>
                <li>Farmasi Sentral 24 Jam &amp; Armada Ambulans 119</li>
              </ul>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 w-full min-h-[44px] py-2.5 rounded-2xl bg-[#E11D48] text-white text-sm font-bold hover:bg-[#BE123C] transition-colors"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              <span>Buka di Google Maps</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
