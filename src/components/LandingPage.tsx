import React, { useState, useRef, useEffect } from 'react';
import {
  Bed,
  BedDouble,
  PhoneCall,
  ShieldCheck,
  ArrowRight,
  AlertTriangle,
  Clock,
  Phone,
  MapPin,
  CheckCircle2,
  Calculator,
  Stethoscope,
  Building2,
  Search,
  CreditCard,
  AlertCircle,
  Calendar,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { UmbrellaLogo } from './UmbrellaLogo';
import { ColdEmailCrowdHero } from './ui/cold-email-crowd-hero';
import { AuthModal } from './AuthModal';
import { RoomBookingModal } from './RoomBookingModal';
import { MedicalRecordsModal } from './MedicalRecordsModal';
import { LocationMapModal } from './LocationMapModal';
import { useAuth } from '../contexts/AuthContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { initUmbrellaMotionKit } from '../utils/motionKit';
import '../styles/umbrella-8b.css';
import duoDoctorsImg from '../assets/doctors-duo.png';
import sqDoctorsImg from '../assets/SQ.png';
import {
  INITIAL_DOCTORS,
  INITIAL_BEDS,
  INSURANCE_PARTNERS,
  LAB_RADIOLOGY_CATALOG,
  FAQ_BANK,
  HOSPITAL_METADATA,
} from '../data/hospitalData';

interface LandingPageProps {
  onLaunchAssistant: (initialPrompt?: string, forceAI?: boolean) => void;
}

const FLOOR_DATA = [
  {
    floor: 1,
    title: 'Lantai 1',
    subtitle: 'IGD, Farmasi & Admisi',
    items: [
      {
        key: 'igd',
        name: 'Instalasi Gawat Darurat (IGD) & Trauma Center',
        ext: 'Ext. 111 / (021) 8065-9911',
        hours: '24 Jam Non-Stop',
        desc: 'Penanganan darurat resusitasi dengan triase merah, kuning, dan hijau. Siaga dokter emergensi dan armada ambulans 119.',
      },
      {
        key: 'farmasi-1',
        name: 'Farmasi Sentral & Resep 24 Jam',
        ext: 'Ext. 112',
        hours: '24 Jam Non-Stop',
        desc: 'Penyediaan obat rawat jalan, rawat inap, dan racikan steril dengan verifikasi farmasis klinis.',
      },
      {
        key: 'radiologi',
        name: 'Radiologi Digital & CT-Scan 128 Slices',
        ext: 'Ext. 115',
        hours: '24 Jam Siaga Emergency',
        desc: 'Rontgen thorax digital, USG 4D fetomaternal, dan Multi-Slice CT Scan.',
      },
      {
        key: 'admisi-bpjs',
        name: 'Admisi Pasien, Loket BPJS & Priority Desk Asuransi',
        ext: 'Ext. 101 / 102',
        hours: '07:00 - 21:00 WIB',
        desc: 'Pendaftaran rawat jalan, verifikasi SEP rujukan online BPJS Kesehatan, dan konter asuransi cashless.',
      },
    ],
  },
  {
    floor: 2,
    title: 'Lantai 2',
    subtitle: '17 Poli & Lab Klinik',
    items: [
      {
        key: 'poli-spesialis',
        name: '17 Poliklinik Dokter Spesialis Terpadu',
        ext: 'Ext. 201 - 217',
        hours: 'Senin - Sabtu: 08:00 - 21:00 WIB',
        desc: 'Poli Penyakit Dalam, Anak, Jantung, Bedah Digestif, Obgyn, Saraf, Mata, THT-KL, Paru, Kulit & Kelamin, dan Gigi.',
      },
      {
        key: 'lab-patologi',
        name: 'Laboratorium Patologi Klinik Terakreditasi',
        ext: 'Ext. 205',
        hours: '24 Jam Non-Stop',
        desc: 'Darah lengkap otomatis, profil lipid kolesterol, gula darah puasa HbA1c, fungsi hepar & ginjal.',
      },
      {
        key: 'fisioterapi',
        name: 'Pusat Rehabilitasi Medik & Fisioterapi',
        ext: 'Ext. 208',
        hours: 'Senin - Sabtu: 08:00 - 17:00 WIB',
        desc: 'Terapi pemulihan pasca-stroke, cedera sendi & otot, serta fisioterapi pernapasan.',
      },
      {
        key: 'kasir-2',
        name: 'Kasir Poliklinik & Konfirmasi Antrean SIMRS',
        ext: 'Ext. 202',
        hours: '07:30 - 21:30 WIB',
        desc: 'Pembayaran tunai, QRIS, kartu debit/kredit, dan cetak rincian biaya resmi untuk klaim asuransi.',
      },
    ],
  },
  {
    floor: 3,
    title: 'Lantai 3',
    subtitle: 'Bedah, ICU & NICU',
    items: [
      {
        key: 'bedah-sentral',
        name: 'Ruang Bedah Sentral (Integrated Operating Theatre)',
        ext: 'Ext. 301',
        hours: '24 Jam Siaga (Elektif & Cito)',
        desc: '5 kamar operasi steril bertekanan positif dengan filter HEPA laminar air flow.',
      },
      {
        key: 'icu-ccu',
        name: 'ICU & ICCU Terpadu (12 Bed Central Telemetry)',
        ext: 'Ext. 305',
        hours: '24 Jam Non-Stop',
        desc: 'Dilengkapi ventilator Drager/Hamilton, central monitor 12-lead, dan dokter KIC siaga 24/7.',
      },
      {
        key: 'nicu-picu',
        name: 'Pusat Perawatan Kritis Bayi & Anak (NICU & PICU)',
        ext: 'Ext. 308',
        hours: '24 Jam Non-Stop',
        desc: 'Inkubator Giraffe Omnibed, ventilator neonatal HFOV, dan fototerapi LED.',
      },
      {
        key: 'bdrs',
        name: 'Bank Darah Rumah Sakit (BDRS)',
        ext: 'Ext. 309',
        hours: '24 Jam Siaga',
        desc: 'Penyimpanan dan uji crossmatch kantong darah PRC, TC, dan FFP berkoordinasi dengan PMI.',
      },
    ],
  },
  {
    floor: 4,
    title: 'Lantai 4 & 5',
    subtitle: 'Paviliun VIP & VVIP',
    items: [
      {
        key: 'vip-aster-floor',
        name: 'Paviliun VIP Aster (4 Bed Siap Huni)',
        ext: 'Ext. 401',
        hours: '24 Jam Rawat Inap',
        desc: 'Kamar privat VIP dengan ranjang elektrik Hill-Rom, sofa bed penunggu, dan air purifier HEPA H13.',
      },
      {
        key: 'vip-melati-floor',
        name: 'Paviliun VIP Melati (2 Bed Siap Huni)',
        ext: 'Ext. 402',
        hours: '24 Jam Rawat Inap',
        desc: 'Kamar privat tenang dengan pemandangan taman timur dan jatah makan penunggu 1x sehari.',
      },
      {
        key: 'vvip-suite-floor',
        name: 'Paviliun Aster Suite VVIP (Lantai 5)',
        ext: 'Ext. 501',
        hours: '24 Jam Butler Medis',
        desc: 'Suite terpisah dengan ruang tamu keluarga, Smart TV 55 inch, microwave, dan layanan butler 24 jam.',
      },
      {
        key: 'family-lounge',
        name: 'Executive Family Lounge & Ruang Tenang',
        ext: 'Ext. 405',
        hours: '06:00 - 22:00 WIB',
        desc: 'Area istirahat khusus keluarga pasien dengan WiFi, musholla, dan stasiun pengisian daya.',
      },
    ],
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onLaunchAssistant }) => {
  const { user, profile, signOut } = useAuth();
  const pageRef = useRef<HTMLDivElement>(null);
  const navToggleRef = useRef<HTMLButtonElement>(null);
  const navCloseRef = useRef<HTMLButtonElement>(null);

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authPromptNotice, setAuthPromptNotice] = useState(false);
  const [medicalOpen, setMedicalOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [isRoomBookingOpen, setIsRoomBookingOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [navHidden, setNavHidden] = useState(false);

  // Interactive simulator state
  const [hubTab, setHubTab] = useState<'calculator' | 'schedule' | 'bpjs' | 'directory'>('calculator');
  const [calcRoomType, setCalcRoomType] = useState<'aster' | 'melati' | 'vvip'>('aster');
  const [calcNights, setCalcNights] = useState<number>(2);
  const [calcExtraSofa, setCalcExtraSofa] = useState<boolean>(true);
  const [calcGourmet, setCalcGourmet] = useState<boolean>(false);
  const [calcButler, setCalcButler] = useState<boolean>(false);
  const [selectedBedId, setSelectedBedId] = useState<string>('AST-401');

  const [scheduleDay, setScheduleDay] = useState<string>('Senin');
  const [scheduleSpecialty, setScheduleSpecialty] = useState<string>('Semua');

  const [bpjsEmergency, setBpjsEmergency] = useState<boolean>(false);
  const [bpjsChecklist, setBpjsChecklist] = useState({
    rujukan: true,
    ktp: true,
    antrean: false,
  });
  const [insuranceSearch, setInsuranceSearch] = useState<string>('');
  const [selectedInsuranceName, setSelectedInsuranceName] = useState<string>(
    'Prudential Indonesia (PRUmedical Network)'
  );

  const [selectedFloor, setSelectedFloor] = useState<number>(1);
  const [selectedFacilityKey, setSelectedFacilityKey] = useState<string>('igd');

  // Visit request form state (#contact)
  const [visitForm, setVisitForm] = useState({
    name: '',
    phone: '',
    service: 'Konsultasi Poliklinik Spesialis',
    unit: '',
    reason: '',
  });
  const [visitSubmitted, setVisitSubmitted] = useState<{
    name: string;
    service: string;
    reason: string;
  } | null>(null);
  const [visitSubmitting, setVisitSubmitting] = useState<boolean>(false);
  const [visitError, setVisitError] = useState<string | null>(null);

  // Track broken external doctor portraits so an initials badge renders cleanly
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  const handleLaunchAssistant = (initialPrompt?: string, forceAI: boolean = true) => {
    if (!user) {
      setAuthPromptNotice(true);
      setAuthMode('login');
      setAuthOpen(true);
      return;
    }
    onLaunchAssistant(initialPrompt, forceAI);
  };

  // Initialize 8B scroll-driven measurements & observers
  useEffect(() => {
    if (!pageRef.current) return;
    return initUmbrellaMotionKit(pageRef.current);
  }, [hubTab]);

  // Auto-hide navbar on downward scroll, reveal on upward scroll
  useEffect(() => {
    let last = window.scrollY;
    let travel = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - last;
      last = y;
      if (!delta) return;
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (y < 120 || travel < -24) {
        setNavHidden(false);
      } else if (travel > 24 && !isMobileMenuOpen) {
        setNavHidden(true);
      }
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [isMobileMenuOpen]);

  // Body scroll lock + Escape key handling for mobile sheet & modals
  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';
    if (isMobileMenuOpen) {
      navCloseRef.current?.focus();
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
        navToggleRef.current?.focus();
      } else if (authOpen) {
        setAuthOpen(false);
      } else if (isRoomBookingOpen) {
        setIsRoomBookingOpen(false);
      } else if (medicalOpen) {
        setMedicalOpen(false);
      } else if (locationOpen) {
        setLocationOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMobileMenuOpen, authOpen, isRoomBookingOpen, medicalOpen, locationOpen]);

  const handleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVisitError(null);
    setVisitSubmitted(null);
    if (!visitForm.name.trim() || !visitForm.phone.trim()) return;

    if (!isSupabaseConfigured) {
      setVisitError('Database Supabase belum dikonfigurasi. Hubungi langsung Call Center (021) 8065-0000.');
      return;
    }

    setVisitSubmitting(true);
    try {
      const payload = {
        user_id: user?.id ?? null,
        patient_name: visitForm.name.trim(),
        phone: visitForm.phone.trim(),
        service: visitForm.service,
        unit: visitForm.unit.trim() || null,
        reason: visitForm.reason.trim() || null,
        status: 'pending',
      };
      const { error: dbError } = await supabase.from('visit_requests').insert(payload);
      if (dbError) throw dbError;

      setVisitSubmitted({
        name: payload.patient_name,
        service: payload.service,
        reason: payload.reason || '',
      });
      setVisitForm({
        name: '',
        phone: '',
        service: 'Konsultasi Poliklinik Spesialis',
        unit: '',
        reason: '',
      });
    } catch (err: any) {
      const msg = err?.message || 'Gagal menyimpan permintaan kunjungan.';
      if (msg.includes('Could not find the table')) {
        setVisitError('Tabel visit_requests belum dibuat di Supabase. Jalankan supabase/schema.sql di SQL Editor Supabase terlebih dahulu.');
      } else {
        setVisitError(msg);
      }
    } finally {
      setVisitSubmitting(false);
    }
  };

  const formatRupiah = (amount: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);

  const featuredDoctors = [
    INITIAL_DOCTORS[0],
    INITIAL_DOCTORS[1],
    INITIAL_DOCTORS[4],
    INITIAL_DOCTORS[5],
  ];

  const featuredBeds = INITIAL_BEDS.slice(0, 6);

  const filteredDoctors = INITIAL_DOCTORS.filter((doc) => {
    const matchDay = doc.days.includes(scheduleDay);
    if (!matchDay) return false;
    if (scheduleSpecialty === 'Semua') return true;
    return doc.specialty.toLowerCase().includes(scheduleSpecialty.toLowerCase());
  });

  const filteredInsurance = INSURANCE_PARTNERS.filter((ins) =>
    ins.name.toLowerCase().includes(insuranceSearch.toLowerCase())
  );

  const currentFloor = FLOOR_DATA.find((f) => f.floor === selectedFloor) || FLOOR_DATA[0];

  const nightRoomRate = calcRoomType === 'vvip' ? 2850000 : 1650000;
  const extraPerNight =
    (calcExtraSofa ? 150000 : 0) + (calcGourmet ? 200000 : 0) + (calcButler ? 300000 : 0);
  const totalEstimate = (nightRoomRate + extraPerNight) * calcNights;

  const jumpToSchedule = () => {
    setHubTab('schedule');
    document.getElementById('simulator')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div ref={pageRef} className="u-page min-h-screen flex flex-col selection:bg-rose-100 selection:text-rose-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#0F172A] focus:text-white focus:font-semibold"
      >
        Lewati ke konten utama
      </a>

      {authPromptNotice && !user && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-sm rounded-2xl bg-[#0F172A] text-white px-4 py-3 shadow-xl border border-slate-700 flex items-center justify-between gap-3 text-xs"
        >
          <span>Silakan masuk terlebih dahulu untuk mengakses Asisten AI RS Umbrella.</span>
          <button
            type="button"
            onClick={() => setAuthPromptNotice(false)}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-semibold shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Navigation: Fixed floating pill bar with mobile drawer */}
      <header
        id="navigation"
        data-8b-section="navigation"
        data-hidden={navHidden ? 'true' : 'false'}
        onFocus={() => setNavHidden(false)}
      >
        <a className="nav__logo" href="#opening" aria-label="Umbrella Healthcare, kembali ke atas">
          <UmbrellaLogo size={30} />
          <span className="nav__word" aria-hidden="true">
            Umbrella
            <span>Healthcare</span>
          </span>
        </a>

        <nav className="nav__menu" aria-label="Navigasi utama">
          <a className="u-link-2" href="#doors">
            Layanan
          </a>
          <a className="u-link-2" href="#team">
            Dokter
          </a>
          <a className="u-link-2" href="#simulator">
            Simulator
          </a>
          <a className="u-link-2" href="#prices">
            Tarif
          </a>
          <a className="u-link-2" href="#faq">
            FAQ
          </a>
          <button
            type="button"
            className="u-link-2"
            onClick={() => setLocationOpen(true)}
          >
            Lokasi
          </button>
        </nav>

        <div className="nav__actions">
          {user ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#0F172A]">
                <UserIcon className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                <span>{profile?.username || user.email?.split('@')[0]}</span>
              </span>
              <button
                type="button"
                onClick={() => signOut()}
                className="nav__auth-btn inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthOpen(true);
                }}
                className="nav__auth-btn"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthOpen(true);
                }}
                className="nav__auth-btn"
              >
                Daftar
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => handleLaunchAssistant()}
            className="u-btn"
          >
            <span className="u-btn__label">Tanya Asisten AI</span>
          </button>
        </div>

        <button
          ref={navToggleRef}
          className="nav__toggle"
          type="button"
          aria-expanded={isMobileMenuOpen}
          aria-controls="nav-sheet"
          onClick={() => setIsMobileMenuOpen(true)}
        >
          <span className="nav__bars" aria-hidden="true">
            <i />
            <i />
          </span>
          <span>Menu</span>
        </button>

        <div className="nav__sheet" id="nav-sheet" hidden={!isMobileMenuOpen}>
          <button
            ref={navCloseRef}
            className="nav__close"
            type="button"
            aria-label="Tutup menu"
            onClick={() => {
              setIsMobileMenuOpen(false);
              navToggleRef.current?.focus();
            }}
          >
            Tutup
          </button>

          <nav className="nav__sheet-links" aria-label="Navigasi seluler">
            <a href="#doors" onClick={() => setIsMobileMenuOpen(false)}>
              Layanan &amp; IGD
            </a>
            <a href="#team" onClick={() => setIsMobileMenuOpen(false)}>
              Tim Dokter
            </a>
            <a href="#simulator" onClick={() => setIsMobileMenuOpen(false)}>
              Simulator Pasien
            </a>
            <a href="#prices" onClick={() => setIsMobileMenuOpen(false)}>
              Tarif Resmi
            </a>
            <a href="#faq" onClick={() => setIsMobileMenuOpen(false)}>
              Pertanyaan Umum
            </a>
            <a href="#contact" onClick={() => setIsMobileMenuOpen(false)}>
              Kontak &amp; Kunjungan
            </a>
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                setLocationOpen(true);
              }}
            >
              Peta Lokasi RS
            </button>
          </nav>

          <div className="grid gap-3">
            <button
              type="button"
              className="u-btn-3 w-full"
              onClick={() => {
                setIsMobileMenuOpen(false);
                handleLaunchAssistant();
              }}
            >
              <span className="u-btn__label">Mulai Konsultasi AI</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  signOut();
                }}
                className="w-full min-h-[46px] rounded-2xl bg-white/15 border border-white/30 text-white font-semibold text-sm"
              >
                Keluar ({profile?.username || user.email?.split('@')[0]})
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setAuthMode('login');
                    setAuthOpen(true);
                  }}
                  className="min-h-[46px] rounded-2xl bg-white text-[#0F172A] font-bold text-sm"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setAuthMode('register');
                    setAuthOpen(true);
                  }}
                  className="min-h-[46px] rounded-2xl bg-white/15 border border-white/40 text-white font-bold text-sm"
                >
                  Daftar
                </button>
              </div>
            )}

            <a
              href="tel:+622180659911"
              className="text-center text-sm font-semibold text-rose-100 underline underline-offset-4 py-1"
            >
              Hotline IGD 24 Jam: (021) 8065-9911
            </a>
          </div>
        </div>
      </header>

      <main id="main">
        {/* 1. Opening: Preserved Walking Crowd Hero + 8B Sweeping Crimson Arch Visit Flow */}
        <section id="opening" data-8b-section="opening">
          <ColdEmailCrowdHero
            brand="Umbrella Healthcare"
            onLaunchAssistant={() => handleLaunchAssistant()}
          />

          <div className="op-shape op-shape--arch" aria-hidden="true">
            <i />
          </div>

          <div id="op-visit" className="op-second">
            <div className="op-door" aria-hidden="true" />
            <div className="op-visit">
              <h2 className="u-display op-visit__title">
                Masuk. Begini alur kunjungan di RS Umbrella.
              </h2>
              <ol className="op-steps" data-8b-items=":scope > li" data-8b-fixed="4">
                <li className="op-step">
                  <div className="op-step__top">
                    <span className="u-badge">Langkah 1</span>
                    <span className="m-shape-2 op-step__mark" aria-hidden="true" />
                  </div>
                  <h3 className="u-subhead">Cek jadwal &amp; keluhan awal</h3>
                  <p className="u-text">
                    Gunakan Asisten AI 24 jam atau simulator untuk memilih poliklinik spesialis. Untuk kondisi darurat, langsung menuju IGD tanpa antre.
                  </p>
                </li>
                <li className="op-step">
                  <div className="op-step__top">
                    <span className="u-badge">Langkah 2</span>
                    <span className="m-shape-6 op-step__mark" aria-hidden="true" />
                  </div>
                  <h3 className="u-subhead">Siapkan penjaminan biaya</h3>
                  <p className="u-text">
                    Bawa e-KTP/KIS serta surat rujukan PCare untuk peserta BPJS rawat jalan, atau kartu e-card dari 25+ asuransi rekanan cashless.
                  </p>
                </li>
                <li className="op-step">
                  <div className="op-step__top">
                    <span className="u-badge">Langkah 3</span>
                    <span className="m-shape-5 op-step__mark" aria-hidden="true" />
                  </div>
                  <h3 className="u-subhead">Transparansi tarif sejak awal</h3>
                  <p className="u-text">
                    Estimasi biaya rawat inap VIP, kelas BPJS, maupun pemeriksaan laboratorium &amp; CT-Scan tercantum jelas sebelum tindakan dimulai.
                  </p>
                </li>
                <li className="op-step">
                  <div className="op-step__top">
                    <span className="u-badge">Langkah 4</span>
                    <span className="m-shape-3 op-step__mark" aria-hidden="true" />
                  </div>
                  <h3 className="u-subhead">Admisi cepat Lantai 1</h3>
                  <p className="u-text">
                    Konfirmasi antrean SIMRS di Loket Admisi atau gunakan bukti kode booking kamar langsung bersama petugas jaga kami.
                  </p>
                </li>
              </ol>
            </div>
          </div>
        </section>

        {/* 2. Doors: Two clinical entryways parting open */}
        <section id="doors" data-8b-section="clinic-sides">
          <div className="wrap dr-grid">
            <figure className="dr-door dr-door--igd">
              <div className="dr-door__frame">
                <div className="space-y-4 text-left">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E11D48] text-white text-xs font-bold">
                    24 Jam Non-Stop
                  </span>
                  <p className="u-display text-3xl text-white leading-tight">
                    IGD &amp; Trauma Center
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    Triase merah ditangani langsung oleh dokter spesialis emergensi tanpa antre dan bebas surat rujukan BPJS.
                  </p>
                  <div className="pt-3 border-t border-slate-700 text-xs text-slate-300 space-y-1">
                    <p>Hotline IGD: (021) 8065-9911</p>
                    <p>Ambulans Darurat: 119 / (021) 8065-9999</p>
                  </div>
                </div>
              </div>
              <figcaption className="u-badge border border-slate-200">
                Pintu Gawat Darurat, Lantai 1
              </figcaption>
            </figure>

            <div className="dr-copy">
              <span className="m-shape dr-mark" aria-hidden="true" />
              <h2 className="u-display">
                Dua jalur. Darurat dan rawat jalan terpisah.
              </h2>
              <p className="u-text">
                Akses pasien gawat darurat dipisahkan dari poliklinik spesialis agar kasus kritis ditangani seketika sementara pasien rawat jalan tetap tenang dan teratur.
              </p>
              <dl className="dr-sides">
                <div className="dr-side">
                  <span className="m-shape-2" aria-hidden="true" />
                  <dt className="u-subhead">Triase IGD 24 Jam</dt>
                  <dd className="u-caption">
                    Resusitasi cepat, ruang observasi, dan CT-Scan 128 Slices siaga cito.
                  </dd>
                </div>
                <div className="dr-side">
                  <span className="m-shape-3" aria-hidden="true" />
                  <dt className="u-subhead">17 Poliklinik Spesialis</dt>
                  <dd className="u-caption">
                    Praktik Senin hingga Sabtu pukul 08:00 sampai 21:00 WIB dengan kuota SIMRS.
                  </dd>
                </div>
                <div className="dr-side">
                  <span className="m-shape-4" aria-hidden="true" />
                  <dt className="u-subhead">Paviliun Rawat Inap</dt>
                  <dd className="u-caption">
                    Pilihan VVIP, VIP Aster &amp; Melati, Kelas 1-3 BPJS, hingga ICU &amp; NICU.
                  </dd>
                </div>
              </dl>
            </div>

            <figure className="dr-door dr-door--poli">
              <div className="dr-door__frame">
                <img
                  src={sqDoctorsImg}
                  width={1200}
                  height={1600}
                  alt="Dua dokter RS Umbrella Healthcare mengenakan jas putih dan stetoskop"
                  loading="lazy"
                />
              </div>
              <figcaption className="u-badge border border-slate-200">
                Gedung Poliklinik, 17 Spesialisasi
              </figcaption>
            </figure>
          </div>
        </section>

        {/* 3. Pillars: Four overlapping geometric service cards */}
        <section id="pillars" data-8b-section="species">
          <div className="wrap section-head">
            <h2 className="u-display" data-8b-motion="rise">
              <span className="u-line" style={{ ['--i' as any]: 0 }}>
                <span className="u-line__in">IGD, rawat inap, BPJS,</span>
              </span>
              <span className="u-line" style={{ ['--i' as any]: 1 }}>
                <span className="u-line__in">dan diagnostik terpadu.</span>
              </span>
            </h2>
            <p className="u-text">
              Seluruh unit layanan RS Umbrella terhubung dengan SIMRS sehingga informasi kamar, jadwal praktik dokter, dan penjaminan asuransi selalu sinkron.
            </p>
          </div>

          <div className="sp-stage">
            <ul className="sp-row" data-8b-items=":scope > li" data-8b-fixed="4">
              <li className="sp-panel sp-panel--igd" style={{ ['--species-turn' as any]: '-8deg' }}>
                <div className="sp-icon-badge bg-[#E11D48] text-white">
                  <PhoneCall className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="u-subhead text-white">IGD &amp; Ambulans</h3>
                <p className="u-text text-slate-200">
                  Siaga 24 jam dengan standar triase merah, kuning, hijau dan hotline (021) 8065-9911.
                </p>
              </li>

              <li className="sp-panel sp-panel--inap" style={{ ['--species-turn' as any]: '6deg' }}>
                <div className="sp-icon-badge bg-white text-[#BE123C]">
                  <Bed className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="u-subhead text-white">Rawat Inap &amp; ICU</h3>
                <p className="u-text text-rose-50">
                  Paviliun VVIP, VIP Aster &amp; Melati, Kelas 1 hingga 3 KRIS, serta unit ICU/NICU.
                </p>
              </li>

              <li className="sp-panel sp-panel--bpjs" style={{ ['--species-turn' as any]: '-4deg' }}>
                <div className="sp-icon-badge bg-[#0F172A] text-white">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="u-subhead">BPJS &amp; Asuransi</h3>
                <p className="u-text text-slate-700">
                  Menerima BPJS Kesehatan serta 25+ mitra asuransi swasta secara cashless.
                </p>
              </li>

              <li className="sp-panel sp-panel--lab" style={{ ['--species-turn' as any]: '10deg' }}>
                <div className="sp-icon-badge bg-[#BE123C] text-white">
                  <Stethoscope className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="u-subhead">Lab &amp; Radiologi</h3>
                <p className="u-text text-slate-800">
                  Darah lengkap, profil lipid, HbA1c, USG 4D, dan CT-Scan 128 Slices buka 24 jam.
                </p>
              </li>
            </ul>

            <span
              className="m-shape-2 sp-accent sp-accent--a"
              data-8b-motion="drift"
              aria-hidden="true"
              style={{
                ['--drift-translate-y-from' as any]: '60px',
                ['--drift-translate-y-to' as any]: '-60px',
                ['--drift-rotate-from' as any]: '-35deg',
                ['--drift-rotate-to' as any]: '35deg',
              }}
            />
            <span
              className="m-shape-6 sp-accent sp-accent--b"
              data-8b-motion="drift"
              aria-hidden="true"
              style={{
                ['--drift-translate-y-from' as any]: '-60px',
                ['--drift-translate-y-to' as any]: '60px',
                ['--drift-rotate-from' as any]: '35deg',
                ['--drift-rotate-to' as any]: '-35deg',
              }}
            />
            <span
              className="m-shape-5 sp-accent sp-accent--c"
              data-8b-motion="drift"
              aria-hidden="true"
              style={{
                ['--drift-translate-y-from' as any]: '50px',
                ['--drift-translate-y-to' as any]: '-50px',
                ['--drift-rotate-from' as any]: '-30deg',
                ['--drift-rotate-to' as any]: '30deg',
              }}
            />
            <span
              className="m-shape sp-accent sp-accent--d"
              data-8b-motion="drift"
              aria-hidden="true"
              style={{
                ['--drift-translate-y-from' as any]: '-50px',
                ['--drift-translate-y-to' as any]: '50px',
                ['--drift-rotate-from' as any]: '30deg',
                ['--drift-rotate-to' as any]: '-30deg',
              }}
            />
          </div>
        </section>

        {/* 4. Care: Six diagnostic & clinical catalog rows with scroll-driven clip & rules */}
        <section id="care" data-8b-section="services">
          <div className="wrap">
            <div className="section-head">
              <h2 className="u-display" data-8b-motion="rise">
                <span className="u-line" style={{ ['--i' as any]: 0 }}>
                  <span className="u-line__in">Diagnostik dan pemeriksaan</span>
                </span>
                <span className="u-line" style={{ ['--i' as any]: 1 }}>
                  <span className="u-line__in">dengan hasil terukur.</span>
                </span>
              </h2>
              <p className="u-text">
                Enam layanan pemeriksaan laboratorium dan radiologi yang tersedia di Gedung Diagnostik RS Umbrella lengkap dengan estimasi waktu hasil.
              </p>
            </div>

            <ol className="ca-list" data-8b-items=":scope > li">
              {LAB_RADIOLOGY_CATALOG.map((test, idx) => {
                const shapeClasses = [
                  'm-shape-2',
                  'm-shape',
                  'm-shape-4',
                  'm-shape-3',
                  'm-shape-6',
                  'm-shape-5',
                ];
                const shapeClass = shapeClasses[idx % shapeClasses.length];
                return (
                  <li key={test.id} className="ca-row">
                    <span className="ca-rule" aria-hidden="true" />
                    <div className="ca-frame">
                      <span className="text-[11px] font-mono font-semibold opacity-80">
                        {test.code}
                      </span>
                      <div>
                        <p className="text-xs font-semibold opacity-85">{test.category}</p>
                        <p className="text-lg font-extrabold mt-0.5">{test.priceFormatted}</p>
                      </div>
                    </div>
                    <div className="ca-text">
                      <h3 className="u-subhead">{test.name}</h3>
                      <p className="u-text">{test.preparationNotes}</p>
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            handleLaunchAssistant(
                              `Saya ingin informasi persiapan dan jadwal untuk pemeriksaan ${test.name} (${test.code}).`
                            )
                          }
                          className="text-xs font-bold text-[#BE123C] hover:underline inline-flex items-center gap-1 py-1"
                        >
                          <span>Tanyakan persiapan ke Asisten AI</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div className="ca-note u-caption">
                      <span className={shapeClass} aria-hidden="true" />
                      <span className="font-semibold text-[#0F172A]">{test.slaHours}</span>
                      <span>{test.bpjsCovered ? 'Ditanggung BPJS (sesuai indikasi)' : 'Pemeriksaan mandiri'}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* 5. Team: Four featured specialists with staggered rhythm & reshape reveals */}
        <section id="team" data-8b-section="team">
          <div className="wrap">
            <div className="section-head">
              <h2 className="u-display" data-8b-motion="rise">
                <span className="u-line" style={{ ['--i' as any]: 0 }}>
                  <span className="u-line__in">Dokter spesialis yang</span>
                </span>
                <span className="u-line" style={{ ['--i' as any]: 1 }}>
                  <span className="u-line__in">menangani Anda langsung.</span>
                </span>
              </h2>
              <p className="u-text">
                Empat dari delapan dokter spesialis yang terdaftar di jadwal praktik harian kami, melayani pasien umum, BPJS Kesehatan, dan asuransi swasta.
              </p>
              <button
                type="button"
                onClick={jumpToSchedule}
                className="u-btn-2"
              >
                <span className="u-btn__label">Lihat Seluruh 8 Jadwal Dokter</span>
              </button>
            </div>

            <ul className="tm-grid" data-8b-items=":scope > li">
              {featuredDoctors.map((doc, idx) => {
                const fromShapes = ['circle', 'arch', 'square', 'diamond'];
                const markShapes = ['m-shape', 'm-shape-4', 'm-shape-2', 'm-shape-3'];
                const initials = doc.name
                  .replace(/^dr\.\s*/i, '')
                  .split(' ')
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join('');

                return (
                  <li key={doc.id} className="tm-person">
                    <div
                      className="tm-frame"
                      data-8b-motion="reshape"
                      data-from={fromShapes[idx % fromShapes.length]}
                    >
                      {brokenAvatars[doc.id] ? (
                        <div className="w-full h-full flex items-center justify-center bg-[#FFE4E6] text-[#BE123C] text-3xl font-extrabold">
                          {initials}
                        </div>
                      ) : (
                        <img
                          src={doc.avatarUrl}
                          width={600}
                          height={750}
                          alt={`Foto profil ${doc.name}`}
                          loading="lazy"
                          onError={() =>
                            setBrokenAvatars((prev) => ({ ...prev, [doc.id]: true }))
                          }
                        />
                      )}
                    </div>
                    <h3 className="u-subhead tm-name">
                      <span className={markShapes[idx % markShapes.length]} aria-hidden="true" />
                      <span>{doc.name}</span>
                    </h3>
                    <p className="u-caption font-semibold text-[#BE123C]">{doc.specialty}</p>
                    <p className="u-text">
                      {doc.days.join(', ')} ({doc.hours}). {doc.room}.
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 6. Facilities Pinned Horizontal Track: 6 Real Hospital Room & ICU Classes */}
        <section id="facilities" data-8b-section="patients">
          <div className="pt-pin">
            <div className="wrap pt-head">
              <h2 className="u-display">Paviliun &amp; unit perawatan.</h2>
              <p className="u-text">
                Enam kelas kamar rawat inap dan unit perawatan kritis yang tersedia di RS Umbrella, lengkap dengan kapasitas dan status terkini.
              </p>
            </div>
            <div className="pt-viewport">
              <ul className="pt-track" data-8b-items=":scope > li">
                {featuredBeds.map((bed) => (
                  <li key={bed.id} className="pt-card">
                    <div className="pt-frame">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider opacity-85">
                          {bed.roomClass}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                            bed.liveStatus === 'Tersedia'
                              ? 'bg-[#E11D48] text-white'
                              : 'bg-slate-200 text-[#0F172A]'
                          }`}
                        >
                          {bed.liveStatus} ({bed.availableBeds} bed)
                        </span>
                      </div>
                      <div className="space-y-2">
                        <p className="text-xl font-extrabold leading-snug">{bed.pavilion}</p>
                        <p className="text-xs opacity-85 leading-relaxed">
                          {bed.facilities.slice(0, 2).join('. ')}.
                        </p>
                      </div>
                      <div className="pt-3 border-t border-current/20 flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold">
                          {formatRupiah(bed.pricePerNight)}/mlm
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsRoomBookingOpen(true)}
                          className="text-xs font-bold underline underline-offset-4"
                        >
                          Reservasi
                        </button>
                      </div>
                    </div>
                    <div className="pt-body">
                      <div className="pt-meta">
                        <span className="u-subhead">{bed.roomClass}</span>
                        <span className="u-caption">
                          {bed.availableBeds} dari {bed.totalBeds} bed siap huni
                        </span>
                      </div>
                      <p className="u-text text-sm text-slate-600">{bed.visitorRules}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 7. Interactive Patient Simulator Hub (Preserves all real functional tools) */}
        <section id="simulator" className="py-16 sm:py-24 max-w-[1260px] mx-auto px-4 sm:px-6 w-full">
          <div className="section-head mb-8 sm:mb-10">
            <h2 className="u-display" data-8b-motion="rise">
              <span className="u-line" style={{ ['--i' as any]: 0 }}>
                <span className="u-line__in">Simulasi biaya, jadwal,</span>
              </span>
              <span className="u-line" style={{ ['--i' as any]: 1 }}>
                <span className="u-line__in">BPJS, dan denah lantai.</span>
              </span>
            </h2>
            <p className="u-text">
              Hitung estimasi rawat inap VIP, periksa jadwal praktik dokter per hari, cek kesiapan berkas BPJS &amp; asuransi cashless, atau telusuri ruang tiap lantai.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Alat simulasi pasien"
            className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-3 mb-8 p-1.5 bg-slate-100 rounded-2xl max-w-3xl mx-auto border border-slate-200"
          >
            <button
              type="button"
              role="tab"
              aria-selected={hubTab === 'calculator'}
              onClick={() => setHubTab('calculator')}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm min-h-[44px] transition-colors ${
                hubTab === 'calculator'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-transparent text-slate-700 hover:bg-white'
              }`}
            >
              <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kamar VIP</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={hubTab === 'schedule'}
              onClick={() => setHubTab('schedule')}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm min-h-[44px] transition-colors ${
                hubTab === 'schedule'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-transparent text-slate-700 hover:bg-white'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Jadwal Dokter</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={hubTab === 'bpjs'}
              onClick={() => setHubTab('bpjs')}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm min-h-[44px] transition-colors ${
                hubTab === 'bpjs'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-transparent text-slate-700 hover:bg-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>BPJS &amp; Asuransi</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={hubTab === 'directory'}
              onClick={() => setHubTab('directory')}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm min-h-[44px] transition-colors ${
                hubTab === 'directory'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-transparent text-slate-700 hover:bg-white'
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Denah Lantai</span>
            </button>
          </div>

          {hubTab === 'calculator' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-8 lg:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
                <div className="lg:col-span-7 space-y-6">
                  <div>
                    <h3 className="text-lg sm:text-2xl font-extrabold text-[#0F172A] mb-1.5 flex items-center gap-2.5">
                      <Bed className="w-5 h-5 text-[#E11D48] shrink-0" aria-hidden="true" />
                      <span>Simulasi Tarif Rawat Inap &amp; Pilihan Ranjang</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Pilih tipe paviliun, durasi rawat inap, serta fasilitas pendamping untuk melihat estimasi biaya resmi.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                      Pilih Tipe Paviliun:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setCalcRoomType('aster');
                          setSelectedBedId('AST-401');
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          calcRoomType === 'aster'
                            ? 'border-[#E11D48] bg-rose-50/70 ring-2 ring-rose-300'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-extrabold text-sm text-[#0F172A]">VIP Aster</span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#BE123C] text-white">
                            4 Bed
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mb-2">Lantai 4 Gedung Utama</p>
                        <p className="text-xs font-extrabold text-[#BE123C]">Rp 1.650.000 /malam</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCalcRoomType('melati');
                          setSelectedBedId('MLT-405');
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          calcRoomType === 'melati'
                            ? 'border-[#E11D48] bg-rose-50/70 ring-2 ring-rose-300'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-extrabold text-sm text-[#0F172A]">VIP Melati</span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#BE123C] text-white">
                            2 Bed
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mb-2">Lantai 4 Wing Timur</p>
                        <p className="text-xs font-extrabold text-[#BE123C]">Rp 1.650.000 /malam</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCalcRoomType('vvip');
                          setSelectedBedId('VVIP-501');
                        }}
                        className={`p-4 rounded-2xl border text-left transition-all ${
                          calcRoomType === 'vvip'
                            ? 'border-[#E11D48] bg-rose-50/70 ring-2 ring-rose-300'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-extrabold text-sm text-[#0F172A]">VVIP Aster</span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#0F172A] text-white">
                            2 Suite
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mb-2">Lantai 5 Paviliun Aster</p>
                        <p className="text-xs font-extrabold text-[#BE123C]">Rp 2.850.000 /malam</p>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Durasi Menginap:
                      </span>
                      <span className="text-xs font-extrabold text-[#BE123C] bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200">
                        {calcNights} Malam
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:flex sm:items-center gap-2">
                      {[1, 2, 3, 5, 7].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setCalcNights(n)}
                          className={`sm:flex-1 py-2.5 px-2 rounded-xl text-xs font-bold border min-h-[44px] ${
                            calcNights === n
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {n} Malam
                        </button>
                      ))}
                      <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50 overflow-hidden min-h-[44px]">
                        <button
                          type="button"
                          onClick={() => setCalcNights(Math.max(1, calcNights - 1))}
                          className="flex-1 px-3 py-2 text-slate-700 hover:bg-slate-200 font-bold text-sm min-h-[44px]"
                          aria-label="Kurangi 1 malam"
                        >
                          -
                        </button>
                        <span className="w-px h-5 bg-slate-200" />
                        <button
                          type="button"
                          onClick={() => setCalcNights(calcNights + 1)}
                          className="flex-1 px-3 py-2 text-slate-700 hover:bg-slate-200 font-bold text-sm min-h-[44px]"
                          aria-label="Tambah 1 malam"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                      Fasilitas Pendamping (Opsional):
                    </span>
                    <div className="space-y-2.5">
                      <label className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={calcExtraSofa}
                            onChange={(e) => setCalcExtraSofa(e.target.checked)}
                            className="w-4 h-4 mt-0.5 accent-[#E11D48] shrink-0"
                          />
                          <div>
                            <p className="text-xs font-bold text-[#0F172A]">Ekstra Sofa Bed &amp; Selimut</p>
                            <p className="text-xs text-slate-600 mt-0.5">Tambahan tempat tidur untuk 1 penunggu pasien</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#BE123C] ml-7 sm:ml-0 whitespace-nowrap">
                          +Rp 150.000 /mlm
                        </span>
                      </label>

                      <label className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={calcGourmet}
                            onChange={(e) => setCalcGourmet(e.target.checked)}
                            className="w-4 h-4 mt-0.5 accent-[#E11D48] shrink-0"
                          />
                          <div>
                            <p className="text-xs font-bold text-[#0F172A]">Paket Nutrisi Keluarga</p>
                            <p className="text-xs text-slate-600 mt-0.5">Menu 3x makan untuk 1 orang penunggu</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#BE123C] ml-7 sm:ml-0 whitespace-nowrap">
                          +Rp 200.000 /mlm
                        </span>
                      </label>

                      <label className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={calcButler}
                            onChange={(e) => setCalcButler(e.target.checked)}
                            className="w-4 h-4 mt-0.5 accent-[#E11D48] shrink-0"
                          />
                          <div>
                            <p className="text-xs font-bold text-[#0F172A]">Pendampingan Admisi &amp; Logistik 24 Jam</p>
                            <p className="text-xs text-slate-600 mt-0.5">Pengurusan berkas admisi dan antar resep obat</p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#BE123C] ml-7 sm:ml-0 whitespace-nowrap">
                          +Rp 300.000 /mlm
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-between space-y-6 bg-slate-50 p-5 sm:p-6 rounded-3xl border border-slate-200">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Pilihan Ranjang Siap Huni:
                      </h4>
                      <span className="text-[11px] font-bold text-[#BE123C]">
                        Acuan SIMRS
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 mb-4">
                      {calcRoomType === 'aster' &&
                        [
                          { id: 'AST-401', label: 'Bed Aster 401', view: 'City View' },
                          { id: 'AST-402', label: 'Bed Aster 402', view: 'Garden View' },
                          { id: 'AST-403', label: 'Bed Aster 403', view: 'Courtyard' },
                          { id: 'AST-404', label: 'Bed Aster 404', view: 'Skyline' },
                        ].map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedBedId(b.id)}
                            className={`p-3 rounded-2xl border text-left transition-all min-h-[56px] ${
                              selectedBedId === b.id
                                ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <p className="text-xs font-extrabold">{b.label}</p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                selectedBedId === b.id ? 'text-rose-100' : 'text-slate-600'
                              }`}
                            >
                              {b.view}
                            </p>
                          </button>
                        ))}

                      {calcRoomType === 'melati' &&
                        [
                          { id: 'MLT-405', label: 'Bed Melati 405', view: 'Taman Timur' },
                          { id: 'MLT-406', label: 'Bed Melati 406', view: 'Courtyard' },
                        ].map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedBedId(b.id)}
                            className={`p-3 rounded-2xl border text-left transition-all min-h-[56px] ${
                              selectedBedId === b.id
                                ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <p className="text-xs font-extrabold">{b.label}</p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                selectedBedId === b.id ? 'text-rose-100' : 'text-slate-600'
                              }`}
                            >
                              {b.view}
                            </p>
                          </button>
                        ))}

                      {calcRoomType === 'vvip' &&
                        [
                          { id: 'VVIP-501', label: 'Suite VVIP 501', view: 'Penthouse View' },
                          { id: 'VVIP-502', label: 'Suite VVIP 502', view: 'Sky Suite' },
                        ].map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setSelectedBedId(b.id)}
                            className={`p-3 rounded-2xl border text-left transition-all min-h-[56px] ${
                              selectedBedId === b.id
                                ? 'bg-[#BE123C] text-white border-[#BE123C]'
                                : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <p className="text-xs font-extrabold">{b.label}</p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                selectedBedId === b.id ? 'text-rose-100' : 'text-slate-600'
                              }`}
                            >
                              {b.view}
                            </p>
                          </button>
                        ))}
                    </div>

                    <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
                      <span>
                        Ranjang dipilih: <strong className="text-[#0F172A]">{selectedBedId}</strong>
                      </span>
                      <span className="text-[#BE123C] font-bold">Siap Huni</span>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4 border-t border-slate-200">
                    <div className="space-y-1.5 text-xs text-slate-700">
                      <div className="flex justify-between gap-2">
                        <span>
                          Tarif Kamar ({calcNights} mlm x {formatRupiah(nightRoomRate)})
                        </span>
                        <span className="font-bold text-[#0F172A]">
                          {formatRupiah(nightRoomRate * calcNights)}
                        </span>
                      </div>
                      {extraPerNight > 0 && (
                        <div className="flex justify-between gap-2">
                          <span>Fasilitas Tambahan ({calcNights} malam)</span>
                          <span className="font-bold text-[#0F172A]">
                            {formatRupiah(extraPerNight * calcNights)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-white border-2 border-rose-200 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Total Estimasi Biaya
                        </p>
                        <p className="text-xl sm:text-2xl font-black text-[#BE123C]">
                          {formatRupiah(totalEstimate)}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-slate-700">{calcNights} Malam</span>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsRoomBookingOpen(true)}
                        className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-bold text-xs flex items-center justify-center gap-2"
                      >
                        <BedDouble className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Reservasi Kamar Sekarang</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchAssistant(
                            `Saya ingin menanyakan ketersediaan dan reservasi kamar ${
                              calcRoomType === 'vvip'
                                ? 'VVIP Aster Suite'
                                : calcRoomType === 'aster'
                                ? 'VIP Aster'
                                : 'VIP Melati'
                            } ranjang ${selectedBedId} untuk estimasi ${calcNights} malam inap.`
                          )
                        }
                        className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2"
                      >
                        <span>Tanyakan ke Asisten AI</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {hubTab === 'schedule' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-8 lg:p-10 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="text-lg sm:text-2xl font-extrabold text-[#0F172A] mb-1 flex items-center gap-2">
                    <Stethoscope className="w-5 h-5 text-[#E11D48] shrink-0" aria-hidden="true" />
                    <span>Jadwal Dokter Spesialis Siaga Harian</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Pilih hari dan spesialisasi untuk melihat jam praktik, ruangan poli, dan sisa kuota antrean.
                  </p>
                </div>

                <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl border border-slate-200 shrink-0">
                  {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setScheduleDay(day)}
                      className={`px-3 py-2 rounded-xl font-bold text-xs min-h-[40px] ${
                        scheduleDay === day
                          ? 'bg-[#E11D48] text-white'
                          : 'bg-transparent text-slate-700 hover:bg-white'
                      }`}
                    >
                      {day}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                <span className="text-xs font-bold text-slate-600 whitespace-nowrap mr-1">
                  Filter Poli:
                </span>
                {['Semua', 'Penyakit Dalam', 'Anak', 'Jantung', 'Kandungan', 'Bedah', 'Saraf', 'Kulit'].map(
                  (spec) => (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => setScheduleSpecialty(spec)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border min-h-[40px] ${
                        scheduleSpecialty === spec
                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {spec}
                    </button>
                  )
                )}
              </div>

              {filteredDoctors.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredDoctors.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-5 rounded-2xl border border-slate-200 flex flex-col justify-between bg-white"
                    >
                      <div>
                        <div className="flex items-start gap-3.5 mb-3.5">
                          {brokenAvatars[doc.id] ? (
                            <div className="w-14 h-14 rounded-2xl bg-[#FFE4E6] text-[#BE123C] font-extrabold flex items-center justify-center shrink-0">
                              DR
                            </div>
                          ) : (
                            <img
                              src={doc.avatarUrl}
                              width={56}
                              height={56}
                              alt={doc.name}
                              className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                              onError={() =>
                                setBrokenAvatars((prev) => ({ ...prev, [doc.id]: true }))
                              }
                            />
                          )}
                          <div className="min-w-0">
                            <span className="inline-block text-[11px] font-bold text-[#BE123C] bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200 mb-1">
                              {doc.specialty}
                            </span>
                            <h4 className="font-extrabold text-sm text-[#0F172A] leading-snug">
                              {doc.name}
                            </h4>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {doc.subSpecialty || doc.title}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 mb-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-600 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                              Jam Praktik:
                            </span>
                            <strong className="text-[#0F172A]">{doc.hours}</strong>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-600 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                              Ruang Poli:
                            </span>
                            <strong className="text-[#0F172A] text-right">{doc.room}</strong>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
                            <span className="text-slate-600">Sisa Kuota:</span>
                            <span className="font-extrabold text-[#BE123C]">
                              {doc.quotaAvailable} dari {doc.quotaTotal} Antrean
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchAssistant(
                            `Saya ingin reservasi antrean ${doc.name} (${doc.specialty}) hari ${scheduleDay} di ${doc.room}.`
                          )
                        }
                        className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-[#0F172A] hover:bg-[#BE123C] text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                      >
                        <span>Daftar Janji Temu via AI</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 px-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                  <AlertCircle className="w-8 h-8 text-[#E11D48] mx-auto" aria-hidden="true" />
                  <p className="font-bold text-sm text-[#0F172A]">
                    Tidak ada dokter poli {scheduleSpecialty} yang berjadwal pada hari {scheduleDay}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setScheduleSpecialty('Semua')}
                    className="px-4 py-2.5 rounded-xl bg-[#E11D48] text-white font-bold text-xs min-h-[44px]"
                  >
                    Tampilkan Semua Dokter Hari {scheduleDay}
                  </button>
                </div>
              )}
            </div>
          )}

          {hubTab === 'bpjs' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-8 lg:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
                <div className="lg:col-span-6 space-y-5">
                  <div>
                    <h3 className="text-lg sm:text-2xl font-extrabold text-[#0F172A] mb-1.5 flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-[#E11D48] shrink-0" aria-hidden="true" />
                      <span>Simulator Kesiapan Berkas BPJS</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Pilih jenis kunjungan untuk melihat syarat dokumen resmi di loket admisi.
                    </p>
                  </div>

                  <div className="p-1.5 bg-slate-100 rounded-2xl border border-slate-200 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBpjsEmergency(false)}
                      className={`py-2.5 px-3 rounded-xl font-bold text-xs min-h-[44px] ${
                        !bpjsEmergency
                          ? 'bg-white text-[#0F172A] shadow-sm'
                          : 'text-slate-700'
                      }`}
                    >
                      Rawat Jalan / Poli
                    </button>
                    <button
                      type="button"
                      onClick={() => setBpjsEmergency(true)}
                      className={`py-2.5 px-3 rounded-xl font-bold text-xs min-h-[44px] ${
                        bpjsEmergency
                          ? 'bg-[#BE123C] text-white shadow-sm'
                          : 'text-slate-700'
                      }`}
                    >
                      Gawat Darurat (IGD)
                    </button>
                  </div>

                  {bpjsEmergency ? (
                    <div className="p-5 rounded-2xl bg-rose-50 border-2 border-rose-300 space-y-3">
                      <div className="flex items-center gap-2 text-[#9F1239] font-extrabold text-sm">
                        <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                        <span>Bebas Surat Rujukan Faskes 1</span>
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed">
                        Pasien dalam kondisi gawat darurat (sesak napas akut, henti jantung, penurunan kesadaran, trauma perdarahan hebat, atau kejang) tidak memerlukan surat rujukan dari Puskesmas maupun klinik pratama.
                      </p>
                      <a
                        href="tel:+622180659911"
                        className="min-h-[44px] py-2.5 px-4 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-bold text-xs inline-flex items-center justify-center gap-2"
                      >
                        <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Hubungi Hotline IGD (021) 8065-9911</span>
                      </a>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70">
                        <input
                          type="checkbox"
                          checked={bpjsChecklist.rujukan}
                          onChange={(e) =>
                            setBpjsChecklist({ ...bpjsChecklist, rujukan: e.target.checked })
                          }
                          className="w-4 h-4 mt-0.5 accent-[#E11D48] shrink-0"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#0F172A]">Surat Rujukan Online Faskes 1 Aktif</p>
                          <p className="text-xs text-slate-600 mt-0.5">Dari Puskesmas / Klinik Pratama (berlaku 90 hari di PCare)</p>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70">
                        <input
                          type="checkbox"
                          checked={bpjsChecklist.ktp}
                          onChange={(e) =>
                            setBpjsChecklist({ ...bpjsChecklist, ktp: e.target.checked })
                          }
                          className="w-4 h-4 mt-0.5 accent-[#E11D48] shrink-0"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#0F172A]">e-KTP Asli / Kartu KIS Digital</p>
                          <p className="text-xs text-slate-600 mt-0.5">Kepesertaan aktif di aplikasi Mobile JKN</p>
                        </div>
                      </label>

                      <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70">
                        <input
                          type="checkbox"
                          checked={bpjsChecklist.antrean}
                          onChange={(e) =>
                            setBpjsChecklist({ ...bpjsChecklist, antrean: e.target.checked })
                          }
                          className="w-4 h-4 mt-0.5 accent-[#E11D48] shrink-0"
                        />
                        <div>
                          <p className="text-xs font-bold text-[#0F172A]">Surat Kontrol Ulang DPJP (Jika Kontrol)</p>
                          <p className="text-xs text-slate-600 mt-0.5">Wajib dibawa untuk kunjungan kontrol lanjutan</p>
                        </div>
                      </label>

                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                        <span className="text-slate-700">Kesiapan Berkas:</span>
                        <span className="font-extrabold text-[#BE123C]">
                          {(bpjsChecklist.rujukan ? 1 : 0) +
                            (bpjsChecklist.ktp ? 1 : 0) +
                            (bpjsChecklist.antrean ? 1 : 0)}{' '}
                          dari 3 Siap
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleLaunchAssistant(
                            'Bagaimana alur dan syarat rujukan BPJS Kesehatan untuk berobat ke poliklinik spesialis RS Umbrella?'
                          )
                        }
                        className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0F172A] hover:bg-[#BE123C] text-white font-bold text-xs flex items-center justify-center gap-2"
                      >
                        <span>Panduan Lengkap Alur BPJS via AI</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-6 space-y-4 bg-slate-50 p-5 sm:p-6 rounded-3xl border border-slate-200">
                  <div>
                    <h3 className="text-lg sm:text-2xl font-extrabold text-[#0F172A] mb-1.5 flex items-center gap-2">
                      <CreditCard className="w-5 h-5 text-[#E11D48] shrink-0" aria-hidden="true" />
                      <span>Cek Rekanan Asuransi Cashless</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Cari nama perusahaan asuransi atau TPA yang bermitra dengan RS Umbrella.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="insurance-search" className="sr-only">
                      Cari nama asuransi rekanan
                    </label>
                    <div className="relative">
                      <Search
                        className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="insurance-search"
                        type="text"
                        value={insuranceSearch}
                        onChange={(e) => setInsuranceSearch(e.target.value)}
                        placeholder="Ketik nama asuransi (misal: Prudential, Allianz, BPJS)"
                        className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-[#0F172A]"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {filteredInsurance.length > 0 ? (
                      filteredInsurance.map((ins) => (
                        <button
                          key={ins.name}
                          type="button"
                          onClick={() => setSelectedInsuranceName(ins.name)}
                          className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2 min-h-[48px] ${
                            selectedInsuranceName === ins.name
                              ? 'border-[#E11D48] bg-rose-50/70'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] truncate">{ins.name}</p>
                            <p className="text-[11px] text-slate-600">
                              {ins.category} · Hotline {ins.hotline}
                            </p>
                          </div>
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-slate-100 text-[#0F172A] shrink-0">
                            {ins.coverageMethod}
                          </span>
                        </button>
                      ))
                    ) : (
                      <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-600">
                        Tidak ditemukan mitra asuransi dengan kata kunci "{insuranceSearch}". Hubungi Admisi di (021) 8065-0000 untuk verifikasi polis korporat.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {hubTab === 'directory' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-8 lg:p-10 space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {FLOOR_DATA.map((f) => (
                  <button
                    key={f.floor}
                    type="button"
                    onClick={() => setSelectedFloor(f.floor)}
                    className={`p-3.5 rounded-2xl border text-left min-h-[60px] ${
                      selectedFloor === f.floor
                        ? 'bg-[#BE123C] text-white border-[#BE123C]'
                        : 'bg-slate-50 text-[#0F172A] border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <p className="font-extrabold text-sm">{f.title}</p>
                    <p
                      className={`text-xs mt-0.5 ${
                        selectedFloor === f.floor ? 'text-rose-100' : 'text-slate-600'
                      }`}
                    >
                      {f.subtitle}
                    </p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentFloor.items.map((item) => (
                  <div
                    key={item.key}
                    className={`p-5 rounded-2xl border ${
                      selectedFacilityKey === item.key
                        ? 'border-[#E11D48] bg-rose-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {item.hours}
                      </span>
                      <span className="text-xs font-bold text-[#BE123C]">{item.ext}</span>
                    </div>
                    <h4 className="font-extrabold text-sm text-[#0F172A] mb-1.5">{item.name}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed mb-3">{item.desc}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFacilityKey(item.key);
                        handleLaunchAssistant(
                          `Saya ingin informasi rute, jadwal layanan, dan prosedur di ${item.name}.`
                        );
                      }}
                      className="text-xs font-bold text-[#BE123C] hover:underline inline-flex items-center gap-1 py-1"
                    >
                      <span>Tanyakan ruangan ini ke Asisten AI</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 8. Prices: Dark Architectural Band with White Ledger */}
        <section id="prices" data-8b-section="prices">
          <div className="wrap pr-grid">
            <div className="pr-head">
              <h2 className="u-display" data-8b-motion="rise">
                <span className="u-line" style={{ ['--i' as any]: 0 }}>
                  <span className="u-line__in">Tarif resmi yang jelas</span>
                </span>
                <span className="u-line" style={{ ['--i' as any]: 1 }}>
                  <span className="u-line__in">sebelum tindakan.</span>
                </span>
              </h2>
              <p className="u-text">
                Rincian tarif kamar rawat inap per malam dan pemeriksaan diagnostik di RS Umbrella sesuai acuan SIMRS.
              </p>
              <aside className="pr-note">
                <span className="m-shape-6" aria-hidden="true" />
                <p className="u-text text-sm text-white">
                  Peserta BPJS Kesehatan Kelas 1, 2, dan 3 dengan indikasi medis dan rujukan aktif ditanggung sesuai ketentuan penjaminan.
                </p>
              </aside>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setIsRoomBookingOpen(true)}
                  className="u-btn"
                >
                  <span className="u-btn__label">Reservasi Kamar Rawat Inap</span>
                </button>
              </div>
              <span
                className="m-shape-2 pr-accent pr-accent--a"
                data-8b-motion="drift"
                aria-hidden="true"
                style={{
                  ['--drift-translate-y-from' as any]: '60px',
                  ['--drift-translate-y-to' as any]: '-60px',
                }}
              />
              <span
                className="m-shape-4 pr-accent pr-accent--b"
                data-8b-motion="drift"
                aria-hidden="true"
                style={{
                  ['--drift-translate-y-from' as any]: '-50px',
                  ['--drift-translate-y-to' as any]: '50px',
                }}
              />
            </div>

            <dl className="pr-ledger" data-8b-items=":scope > div">
              <div className="pr-row">
                <dt className="u-subhead">VVIP Paviliun Aster (Suite)</dt>
                <dd className="u-caption">Ruang tamu terpisah, butler 24 jam, nutrisi gourmet</dd>
                <dd className="pr-price">Rp 2.850.000 <small>/malam</small></dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">VIP Aster &amp; VIP Melati</dt>
                <dd className="u-caption">1 pasien 1 kamar, sofa bed penunggu, HEPA filter H13</dd>
                <dd className="pr-price">Rp 1.650.000 <small>/malam</small></dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">Rawat Inap Kelas 1 (Cempaka)</dt>
                <dd className="u-caption">Kapasitas 2 pasien per kamar, kamar mandi dalam</dd>
                <dd className="pr-price">Rp 850.000 <small>/malam</small></dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">Rawat Inap Kelas 2 &amp; Kelas 3</dt>
                <dd className="u-caption">Standar KRIS Kemenkes, ditanggung BPJS sesuai hak kelas</dd>
                <dd className="pr-price"><small>mulai</small> Rp 350.000</dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">Unit Perawatan Intensif (ICU)</dt>
                <dd className="u-caption">Perawat rasio 1:1, ventilator, dokter KIC 24/7</dd>
                <dd className="pr-price">Rp 3.200.000 <small>/malam</small></dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">NICU &amp; PICU / Isolasi Tekanan Negatif</dt>
                <dd className="u-caption">Perawatan intensif bayi-anak dan ruang karantina HEPA</dd>
                <dd className="pr-price"><small>mulai</small> Rp 2.100.000</dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">CT-Scan Kepala 128 Slices</dt>
                <dd className="u-caption">Hasil 2 jam, darurat IGD di bawah 30 menit</dd>
                <dd className="pr-price">Rp 1.450.000</dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">USG Kandungan 4D HD-Live</dt>
                <dd className="u-caption">Hasil langsung setelah pemeriksaan dokter Obgyn</dd>
                <dd className="pr-price">Rp 750.000</dd>
              </div>
              <div className="pr-row">
                <dt className="u-subhead">Darah Lengkap / Profil Lipid / Rontgen</dt>
                <dd className="u-caption">Pemeriksaan lab patologi klinik &amp; thorax PA/AP</dd>
                <dd className="pr-price"><small>mulai</small> Rp 145.000</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 9. Story / Governance: Sticky image beside 3 clinical safety principles */}
        <section id="story" data-8b-section="story">
          <div className="wrap st-grid">
            <div className="st-stage">
              <figure className="st-frame">
                <img
                  src={duoDoctorsImg}
                  width={1200}
                  height={900}
                  alt="Tim dokter RS Umbrella Healthcare"
                  loading="lazy"
                />
              </figure>
            </div>
            <div className="st-text">
              <h2 className="u-display" data-8b-motion="rise">
                <span className="u-line" style={{ ['--i' as any]: 0 }}>
                  <span className="u-line__in">Keselamatan pasien</span>
                </span>
                <span className="u-line" style={{ ['--i' as any]: 1 }}>
                  <span className="u-line__in">di atas segalanya.</span>
                </span>
              </h2>
              <article className="st-step">
                <p className="u-badge">Prinsip 01</p>
                <h3 className="u-subhead">Transparansi sistem Asisten AI</h3>
                <p className="u-text">
                  Antarmuka percakapan pasien beroperasi secara otomatis sebagai asisten informasi operasional dan tidak menyamar sebagai staf medis manusia.
                </p>
              </article>
              <article className="st-step">
                <p className="u-badge">Prinsip 02</p>
                <h3 className="u-subhead">Informasi non-diagnosis &amp; acuan SIMRS</h3>
                <p className="u-text">
                  Asisten AI tidak menerbitkan diagnosis medis resmi maupun resep obat keras. Seluruh data jadwal dokter dan tarif kamar bersumber dari satu acuan SIMRS.
                </p>
              </article>
              <article className="st-step">
                <p className="u-badge">Prinsip 03</p>
                <h3 className="u-subhead">Protokol darurat &amp; privasi Zero PHI</h3>
                <p className="u-text">
                  Untuk sesak napas akut, nyeri dada berat, atau penurunan kesadaran, segera menuju IGD (021) 8065-9911 atau hubungi 119. Riwayat percakapan dapat dihapus kapan saja.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 10. FAQ: Native <details> accordion from FAQ_BANK */}
        <section id="faq" data-8b-section="faq">
          <div className="wrap fq-grid">
            <div className="fq-head">
              <h2 className="u-display" data-8b-motion="rise">
                <span className="u-line" style={{ ['--i' as any]: 0 }}>
                  <span className="u-line__in">Sebelum Anda</span>
                </span>
                <span className="u-line" style={{ ['--i' as any]: 1 }}>
                  <span className="u-line__in">berkunjung.</span>
                </span>
              </h2>
              <p className="u-text text-slate-600">
                Butuh jawaban lebih lanjut? Hubungi Call Center{' '}
                <a className="u-link font-semibold text-[#0F172A]" href="tel:+622180650000">
                  (021) 8065-0000
                </a>{' '}
                atau tanyakan langsung melalui Asisten AI 24 Jam.
              </p>
            </div>
            <div className="fq-list" data-8b-items=":scope > details">
              {FAQ_BANK.map((faq) => (
                <details key={faq.id} className="fq-item">
                  <summary>
                    <span className="u-subhead text-left">{faq.question}</span>
                    <span className="m-shape-6 fq-sign" aria-hidden="true" />
                  </summary>
                  <p className="fq-answer">{faq.answer.replace(/\*\*/g, '')}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 11. Contact: Sweeping Crimson Arch Panel with Real Hospital Contacts & Visit Form */}
        <section id="contact" data-8b-section="contact">
          <div className="ct-panel">
            <div className="ct-head">
              <h2 className="u-display" data-8b-motion="rise">
                <span className="u-line" style={{ ['--i' as any]: 0 }}>
                  <span className="u-line__in">Kunjungi atau hubungi kami.</span>
                </span>
              </h2>
              <p className="u-text">
                Ajukan jadwal kunjungan rawat jalan, konsultasi kamar rawat inap, atau verifikasi jaminan asuransi di bawah ini.
              </p>
            </div>

            <div className="ct-grid">
              <div className="ct-info space-y-6">
                <div className="p-6 rounded-3xl bg-black/20 border border-white/20 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-100">
                    {HOSPITAL_METADATA.facilityName}
                  </p>
                  <p className="text-lg font-bold text-white">{HOSPITAL_METADATA.address}</p>
                  <button
                    type="button"
                    onClick={() => setLocationOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0F172A] font-bold text-xs min-h-[44px] hover:bg-rose-50 transition-colors"
                  >
                    <MapPin className="w-4 h-4 text-[#BE123C]" aria-hidden="true" />
                    <span>Buka Peta Lokasi RS</span>
                  </button>
                </div>

                <dl className="ct-facts">
                  <div className="ct-fact">
                    <dt>IGD 24 Jam</dt>
                    <dd>
                      <a className="u-link font-bold" href="tel:+622180659911">
                        (021) 8065-9911
                      </a>{' '}
                      (Ambulans 119)
                    </dd>
                  </div>
                  <div className="ct-fact">
                    <dt>Call Center</dt>
                    <dd>
                      <a className="u-link" href="tel:+622180650000">
                        (021) 8065-0000
                      </a>
                    </dd>
                  </div>
                  <div className="ct-fact">
                    <dt>WhatsApp Care</dt>
                    <dd>
                      <a
                        className="u-link"
                        href="https://wa.me/6281198760099"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        +62 811-9876-0099
                      </a>
                    </dd>
                  </div>
                  <div className="ct-fact">
                    <dt>Jam Layanan</dt>
                    <dd className="space-y-1">
                      <p>IGD, Lab &amp; Farmasi: 24 Jam Setiap Hari</p>
                      <p>Poliklinik: Senin - Sabtu, 08:00 - 21:00 WIB</p>
                    </dd>
                  </div>
                </dl>
              </div>

              <form className="ct-form" onSubmit={handleVisitSubmit}>
                <label className="ct-field">
                  <span className="ct-field__label">Nama Lengkap Pasien / Wali</span>
                  <input
                    className="ct-field__input"
                    name="name"
                    type="text"
                    placeholder="Nama lengkap Anda"
                    value={visitForm.name}
                    onChange={(e) => setVisitForm({ ...visitForm, name: e.target.value })}
                    required
                  />
                </label>

                <label className="ct-field">
                  <span className="ct-field__label">Nomor Telepon / WhatsApp</span>
                  <input
                    className="ct-field__input"
                    name="phone"
                    type="tel"
                    placeholder="08xxxxxxxxxx"
                    value={visitForm.phone}
                    onChange={(e) => setVisitForm({ ...visitForm, phone: e.target.value })}
                    required
                  />
                </label>

                <label className="ct-field">
                  <span className="ct-field__label">Jenis Layanan</span>
                  <select
                    className="ct-field__input"
                    name="service"
                    value={visitForm.service}
                    onChange={(e) => setVisitForm({ ...visitForm, service: e.target.value })}
                  >
                    <option>Konsultasi Poliklinik Spesialis</option>
                    <option>Reservasi Kamar Rawat Inap</option>
                    <option>Verifikasi Rujukan BPJS / Asuransi</option>
                    <option>Pemeriksaan Laboratorium / Radiologi</option>
                    <option>Informasi Layanan Lainnya</option>
                  </select>
                </label>

                <label className="ct-field">
                  <span className="ct-field__label">Poli / Kelas Kamar (Opsional)</span>
                  <input
                    className="ct-field__input"
                    name="unit"
                    type="text"
                    placeholder="Contoh: Poli Anak / VIP Aster"
                    value={visitForm.unit}
                    onChange={(e) => setVisitForm({ ...visitForm, unit: e.target.value })}
                  />
                </label>

                <label className="ct-field ct-wide">
                  <span className="ct-field__label">Keterangan / Pertanyaan</span>
                  <textarea
                    className="ct-field__input"
                    name="reason"
                    rows={3}
                    placeholder="Tuliskan jadwal yang diinginkan atau pertanyaan layanan..."
                    value={visitForm.reason}
                    onChange={(e) => setVisitForm({ ...visitForm, reason: e.target.value })}
                  />
                </label>

                <p className="ct-wide text-xs text-slate-600">
                  Untuk kondisi gawat darurat kritis, langsung hubungi IGD (021) 8065-9911 tanpa menunggu balasan formulir.
                </p>

                <div className="ct-wide flex flex-wrap items-center gap-3">
                  <button className="u-btn-3 disabled:opacity-60" type="submit" disabled={visitSubmitting}>
                    <span className="u-btn__label">
                      {visitSubmitting ? 'Menyimpan...' : 'Kirim Permintaan Kunjungan'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchAssistant()}
                    className="u-btn-2"
                  >
                    <span className="u-btn__label">Chat Asisten AI Sekarang</span>
                  </button>
                </div>

                {visitError && (
                  <div className="ct-status border-rose-300 bg-rose-50 text-[#9F1239] text-xs font-semibold" role="alert">
                    {visitError}
                  </div>
                )}

                {visitSubmitted && (
                  <div className="ct-status space-y-2" role="status">
                    <div className="flex items-center gap-2 text-[#9F1239] font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        Terima kasih, {visitSubmitted.name}. Permintaan untuk {visitSubmitted.service} telah dicatat.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleLaunchAssistant(
                          `Saya baru mengajukan permintaan kunjungan (${visitSubmitted.service})${
                            visitSubmitted.reason ? `: ${visitSubmitted.reason}` : '.'
                          } Mohon bantu informasikan langkah selanjutnya.`
                        )
                      }
                      className="text-xs font-bold text-[#BE123C] underline underline-offset-4"
                    >
                      Lanjutkan konsultasi dengan Asisten AI 24 Jam
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* 12. Footer: Asymmetric rounded 8B footer panel */}
      <footer id="footer" data-8b-section="footer">
        <div className="ft-panel">
          <div className="ft-shapes" aria-hidden="true">
            <span className="m-shape" />
            <span className="m-shape-2" />
            <span className="m-shape-3" />
            <span className="m-shape-4" />
          </div>

          <div className="ft-brand">
            <div className="flex items-center gap-2.5">
              <UmbrellaLogo size={28} />
              <span className="font-extrabold text-lg text-[#0F172A]">Umbrella Healthcare</span>
            </div>
            <p className="u-subhead">
              Layanan rumah sakit terpadu dan asisten pasien 24 jam.
            </p>
            <p className="u-caption">
              {HOSPITAL_METADATA.address}
              <br />
              {HOSPITAL_METADATA.accreditation}
            </p>
          </div>

          <nav className="ft-col" aria-label="Layanan RS">
            <p className="u-caption">Layanan</p>
            <a className="u-link-2" href="#doors">
              IGD &amp; Poliklinik
            </a>
            <a className="u-link-2" href="#care">
              Lab &amp; Radiologi
            </a>
            <a className="u-link-2" href="#prices">
              Tarif Resmi
            </a>
            <button
              type="button"
              className="u-link-2"
              onClick={() => setIsRoomBookingOpen(true)}
            >
              Reservasi Kamar
            </button>
          </nav>

          <nav className="ft-col" aria-label="Informasi Pasien">
            <p className="u-caption">Pasien</p>
            <a className="u-link-2" href="#team">
              Dokter Spesialis
            </a>
            <a className="u-link-2" href="#simulator">
              Simulator BPJS &amp; VIP
            </a>
            <a className="u-link-2" href="#faq">
              Pertanyaan Umum
            </a>
            <button
              type="button"
              className="u-link-2"
              onClick={() => handleLaunchAssistant()}
            >
              Asisten AI 24 Jam
            </button>
          </nav>

          <div className="ft-col">
            <p className="u-caption">Hubungi Kami</p>
            <a className="u-link-2" href="tel:+622180659911">
              IGD: (021) 8065-9911
            </a>
            <a className="u-link-2" href="tel:+622180650000">
              Call Center: (021) 8065-0000
            </a>
            <a
              className="u-link-2"
              href="https://wa.me/6281198760099"
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp Care
            </a>
            <button
              type="button"
              className="u-link-2"
              onClick={() => setLocationOpen(true)}
            >
              Peta Lokasi
            </button>
          </div>

          <div className="ft-base">
            <p className="u-caption">
              © 2026 PT Umbrella Corp Healthcare. Seluruh hak cipta dilindungi.
            </p>
            <a className="u-link-2" href="#story">
              Tata Kelola &amp; Privasi (Zero PHI)
            </a>
            <p className="u-caption">IGD 24 Jam · Poliklinik Senin-Sabtu 08:00-21:00</p>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authOpen}
        onClose={() => {
          setAuthOpen(false);
          setAuthPromptNotice(false);
        }}
        initialMode={authMode}
      />
      <RoomBookingModal
        isOpen={isRoomBookingOpen}
        onClose={() => setIsRoomBookingOpen(false)}
        defaultRoomClass={
          calcRoomType === 'vvip'
            ? 'VVIP Aster Suite'
            : calcRoomType === 'aster'
            ? 'VIP Aster'
            : 'VIP Melati'
        }
        defaultBedId={selectedBedId}
        defaultNights={calcNights}
      />
      <MedicalRecordsModal isOpen={medicalOpen} onClose={() => setMedicalOpen(false)} />
      <LocationMapModal isOpen={locationOpen} onClose={() => setLocationOpen(false)} />
    </div>
  );
};
