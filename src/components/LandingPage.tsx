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

<<<<<<< Updated upstream
  // Initialize 8B scroll-driven measurements & observers
=======
  // State menu navigasi seluler (Hamburger menu untuk layar HP & Tablet)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isRoomBookingOpen, setIsRoomBookingOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);

  // State & Ref untuk Navigasi Pill Ager-Ager (Glasses Jelly Highlight yang meluncur halus mengikuti kursor)
  const [activeNav, setActiveNav] = useState('beranda');
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [indicatorStyle, setIndicatorStyle] = useState<{ left: number; width: number; opacity: number }>({
    left: 4,
    width: 80,
    opacity: 1,
  });

  const navContainerRef = useRef<HTMLElement | null>(null);
  const navItemsRef = useRef<{ [key: string]: HTMLElement | null }>({});
  const indicatorRef = useRef<HTMLDivElement | null>(null);

  const updateIndicator = useCallback((targetId: string) => {
    const container = navContainerRef.current;
    const targetEl = navItemsRef.current[targetId];
    if (container && targetEl) {
      const containerRect = container.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const targetLeft = targetRect.left - containerRect.left;
      const targetWidth = targetRect.width;

      setIndicatorStyle({
        left: targetLeft,
        width: targetWidth,
        opacity: 1,
      });

      if (indicatorRef.current) {
        try {
          animate(indicatorRef.current, {
            left: `${targetLeft}px`,
            width: `${targetWidth}px`,
            opacity: 1,
            ease: 'outElastic',
            duration: 550,
          });
        } catch (_) { }
      }
    }
  }, []);

>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
      navCloseRef.current?.focus();
=======
      document.body.style.overflow = 'hidden';
      const timer = window.setTimeout(() => {
        mobileDrawerRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
      }, 0);
      const handleEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          setIsMobileMenuOpen(false);
          window.requestAnimationFrame(() => mobileMenuButtonRef.current?.focus());
        }
      };
      window.addEventListener('keydown', handleEscape);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener('keydown', handleEscape);
        document.body.style.overflow = '';
      };
    } else {
      document.body.style.overflow = '';
>>>>>>> Stashed changes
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

  const handleVisitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitForm.name.trim() || !visitForm.phone.trim()) return;
    setVisitSubmitted({
      name: visitForm.name.trim(),
      service: visitForm.service,
      reason: visitForm.reason.trim(),
    });
    setVisitForm({
      name: '',
      phone: '',
      service: 'Konsultasi Poliklinik Spesialis',
      unit: '',
      reason: '',
    });
  };

  const formatRupiah = (amount: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);

<<<<<<< Updated upstream
  const featuredDoctors = [
    INITIAL_DOCTORS[0],
    INITIAL_DOCTORS[1],
    INITIAL_DOCTORS[4],
    INITIAL_DOCTORS[5],
=======
  // Daftar Menu Navigasi Utama
  const navItems = [
    {
      id: 'beranda',
      label: 'Beranda',
      href: '#beranda',
      isAnchor: true,
    },
    {
      id: 'chatbot',
      label: 'Chatbot AI',
      onClick: () => handleLaunchAssistant(),
    },
    {
      id: 'rekam-medis',
      label: 'Rekam Medis',
      onClick: () => setMedicalOpen(true),
    },
    {
      id: 'peta-lokasi',
      label: 'Peta Lokasi',
      onClick: () => setLocationOpen(true),
    },
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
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
=======
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="px-3 py-2 rounded-full bg-rose-50 text-[#E11D48] border border-rose-200 text-xs font-bold flex items-center space-x-1.5 active:scale-95 shadow-2xs whitespace-nowrap shrink-0"
            >
              <span>Beranda</span>
>>>>>>> Stashed changes
            </button>

            <button
              ref={mobileMenuButtonRef}
              type="button"
<<<<<<< Updated upstream
              role="tab"
              aria-selected={hubTab === 'schedule'}
              onClick={() => setHubTab('schedule')}
              className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm min-h-[44px] transition-colors ${
                hubTab === 'schedule'
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-transparent text-slate-700 hover:bg-white'
              }`}
=======
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#E11D48] transition-all border border-slate-200/80 active:scale-95 focus:outline-none shrink-0"
              aria-label={isMobileMenuOpen ? 'Tutup Menu Navigasi' : 'Buka Menu Navigasi'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="landing-mobile-navigation"
>>>>>>> Stashed changes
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

<<<<<<< Updated upstream
          {hubTab === 'calculator' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-8 lg:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10">
                <div className="lg:col-span-7 space-y-6">
=======
        </div>

        {/* Backdrop Mobile Drawer */}
        {isMobileMenuOpen && (
          <div
            onClick={() => {
              setIsMobileMenuOpen(false);
              window.requestAnimationFrame(() => mobileMenuButtonRef.current?.focus());
            }}
            className="lg:hidden fixed inset-0 top-[61px] sm:top-[77px] bg-slate-950/60 backdrop-blur-sm z-40 transition-opacity animate-fade-in"
          />
        )}

        {/* Panel Mobile Hamburger Drawer (Solid White agar tidak tembus pandang ke hero belakang) */}
        {isMobileMenuOpen && (
          <div
            id="landing-mobile-navigation"
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="lg:hidden absolute top-full left-0 right-0 w-full bg-white border-b border-slate-200 shadow-2xl p-4 sm:p-6 z-50 animate-slide-down max-h-[calc(100dvh-64px)] overflow-y-auto"
          >
            <div className="space-y-4">

              {/* Header Info Singkat di Menu Mobile */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Navigasi Layanan Medis
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#E11D48] bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200 whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48] animate-pulse"></span>
                  Sistem AI Aktif
                </span>
              </div>

              {/* List Item Navigasi Utama */}
              <div className="grid grid-cols-1 gap-2">
                {navItems.map((item) => {
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveNav(item.id);
                        setIsMobileMenuOpen(false);
                        if (item.isAnchor) {
                          window.location.hash = item.href || '#';
                        } else {
                          item.onClick?.();
                        }
                      }}
                      className={`w-full min-h-[46px] flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-left text-sm font-semibold transition-all ${
                        isActive
                          ? 'bg-[#E11D48] text-white shadow-md shadow-rose-500/20'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.id === 'chatbot' ? (
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold whitespace-nowrap ${
                            isActive ? 'bg-white text-[#E11D48]' : 'bg-rose-100 text-[#E11D48]'
                          }`}
                        >
                          AKTIF 24 JAM ✨
                        </span>
                      ) : item.id === 'beranda' ? (
                        <span className="text-xs opacity-75 whitespace-nowrap">Utama</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Tombol Aksi Masuk & Daftar / Info Akun Pasien untuk Mobile */}
              <div className="pt-3 border-t border-slate-100">
                {user ? (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-800 min-w-0 truncate">
                      <UserIcon className="w-4 h-4 text-[#E11D48] shrink-0" />
                      <span className="truncate">{profile?.username || user.email?.split('@')[0]}</span>
                    </span>
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        signOut();
                      }}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Keluar</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setAuthMode('login');
                        setAuthOpen(true);
                      }}
                      className="w-full min-h-[44px] py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 font-semibold text-sm text-center transition-all active:scale-95"
                    >
                      Masuk
                    </button>
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setAuthMode('register');
                        setAuthOpen(true);
                      }}
                      className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm text-center shadow-sm transition-all active:scale-95"
                    >
                      Daftar
                    </button>
                  </div>
                )}
              </div>

              {/* Hotline IGD Darurat Mobile Banner */}
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-left text-xs text-slate-700 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="font-bold text-[#BE123C] leading-snug">Hotline IGD Darurat: (021) 8065-9911</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">Ambulans Siaga 24 Jam: 119</div>
                </div>
                <a
                  href="tel:02180659911"
                  className="px-3.5 py-2 rounded-lg bg-[#E11D48] text-white font-bold text-xs shadow-sm flex items-center space-x-1.5 whitespace-nowrap shrink-0"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Panggil</span>
                </a>
              </div>

            </div>
          </div>
        )}
      </header>

      {/* Bagian Hero: Animatif (ColdEmailCrowdHero) */}
      <section id="beranda" className="border-b border-[#E2E8F0] bg-white">
        <ColdEmailCrowdHero
          brand="Umbrella Healthcare"
          onLaunchAssistant={handleLaunchAssistant}
        />
      </section>

      {/* Pusat Eksplorasi Pasien & Fasilitas Rumah Sakit (Fitur Interaktif Nyata & Edukatif) */}
      <section id="fitur-layanan" className="pt-8 sm:pt-14 pb-12 sm:pb-24 max-w-[1300px] mx-auto px-4 sm:px-6 w-full">

        {/* Header Bagian: Terpusat, Elegan, Interaktif */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 space-y-3">
          <span className="text-[11px] sm:text-xs font-bold text-[#E11D48] tracking-widest uppercase inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-50 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48] animate-pulse"></span>
            PUSAT INTERAKTIF PASIEN &amp; RS UMBRELLA
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-[#0F172A] leading-tight">
            Eksplorasi Fasilitas &amp; Simulasi Pasien
          </h2>
          <p className="text-[13.5px] sm:text-base text-slate-600 leading-relaxed font-normal">
            Bukan sekadar daftar informasi statis—gunakan simulator interaktif kami untuk menghitung estimasi biaya rawat inap VIP, memeriksa jadwal dokter spesialis siaga hari ini, menguji kesiapan berkas BPJS, hingga meninjau direktori denah tiap lantai gedung kami.
          </p>
        </div>

        {/* Tab Navigasi Interaktif (4 Tab Berbasis Warna Merah, Putih, Hitam) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-2 sm:gap-3 mb-8 sm:mb-10 p-1.5 bg-slate-100/90 rounded-2xl max-w-3xl mx-auto border border-slate-200 shadow-inner">
          <button
            onClick={() => setHubTab('calculator')}
            className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 min-h-[42px] ${
              hubTab === 'calculator'
                ? 'bg-[#E11D48] text-white shadow-md'
                : 'bg-transparent text-slate-700 hover:text-[#0F172A] hover:bg-white/80'
            }`}
          >
            <Calculator className="w-4 h-4 shrink-0" />
            <span className="truncate">Kamar VIP</span>
          </button>

          <button
            onClick={() => setHubTab('schedule')}
            className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 min-h-[42px] ${
              hubTab === 'schedule'
                ? 'bg-[#E11D48] text-white shadow-md'
                : 'bg-transparent text-slate-700 hover:text-[#0F172A] hover:bg-white/80'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span className="truncate">Jadwal Dokter</span>
          </button>

          <button
            onClick={() => setHubTab('bpjs')}
            className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 min-h-[42px] ${
              hubTab === 'bpjs'
                ? 'bg-[#E11D48] text-white shadow-md'
                : 'bg-transparent text-slate-700 hover:text-[#0F172A] hover:bg-white/80'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">BPJS &amp; Asuransi</span>
          </button>

          <button
            onClick={() => setHubTab('directory')}
            className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 min-h-[42px] ${
              hubTab === 'directory'
                ? 'bg-[#E11D48] text-white shadow-md'
                : 'bg-transparent text-slate-700 hover:text-[#0F172A] hover:bg-white/80'
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span className="truncate">Denah Lantai</span>
          </button>
        </div>

        {/* Konten Tab 1: Kalkulator Biaya & Visualisasi Ranjang VIP */}
        {hubTab === 'calculator' && (
          <div className="bg-[#FCFBF8] rounded-[28px] border border-stone-200/80 shadow-[0_16px_45px_-28px_rgba(71,62,56,0.28)] p-4 sm:p-8 lg:p-10 transition-all">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12">
              
              {/* Kolom Kiri: Konfigurasi Kamar & Opsi Inap (7 Kolom) */}
              <div className="lg:col-span-7 space-y-5 sm:space-y-6">
                <div>
                  <h3 className="text-lg sm:text-2xl font-semibold text-[#253042] tracking-normal mb-1.5 flex items-start sm:items-center gap-2.5 leading-snug">
                    <Bed className="w-5 h-5 sm:w-6 sm:h-6 text-rose-700/75 shrink-0 mt-0.5 sm:mt-0" />
                    <span>Simulasi Tarif Rawat Inap &amp; Ketersediaan Ranjang</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 font-normal leading-relaxed">
                    Pilih tipe paviliun, jumlah malam rawat inap, serta fasilitas pendamping untuk mendapatkan rincian estimasi biaya transparan.
                  </p>
                </div>

                {/* Pemilihan Tipe Kamar */}
                <div className="space-y-2.5">
                  <label className="text-[13px] font-semibold text-slate-700 block">
                    Pilih tipe paviliun kamar
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCalcRoomType('aster');
                        setSelectedBedId('AST-401');
                      }}
                      className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
                        calcRoomType === 'aster'
                          ? 'border-rose-200 bg-[#FFF7F6] shadow-[inset_3px_0_0_#D7A5A4]'
                          : 'border-stone-200/90 bg-white/80 hover:border-rose-200 hover:bg-[#FFFCFB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-sm text-[#253042]">VIP Aster</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4EAEA] text-[#765D5D] whitespace-nowrap shrink-0">
                          4 Bed
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mb-2">Lantai 4 Gedung Utama</p>
                      <p className="text-xs font-semibold text-[#A84F54] whitespace-nowrap">Rp 1.650.000 <span className="font-normal text-[11px] text-slate-500">/malam</span></p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCalcRoomType('melati');
                        setSelectedBedId('MLT-405');
                      }}
                      className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
                        calcRoomType === 'melati'
                          ? 'border-rose-200 bg-[#FFF7F6] shadow-[inset_3px_0_0_#D7A5A4]'
                          : 'border-stone-200/90 bg-white/80 hover:border-rose-200 hover:bg-[#FFFCFB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-sm text-[#253042]">VIP Melati</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4EAEA] text-[#765D5D] whitespace-nowrap shrink-0">
                          2 Bed
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mb-2">Lantai 4 Wing Timur</p>
                      <p className="text-xs font-semibold text-[#A84F54] whitespace-nowrap">Rp 1.650.000 <span className="font-normal text-[11px] text-slate-500">/malam</span></p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCalcRoomType('vvip');
                        setSelectedBedId('VVIP-501');
                      }}
                      className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
                        calcRoomType === 'vvip'
                          ? 'border-rose-200 bg-[#FFF7F6] shadow-[inset_3px_0_0_#D7A5A4]'
                          : 'border-stone-200/90 bg-white/80 hover:border-rose-200 hover:bg-[#FFFCFB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-sm text-[#253042]">VVIP Aster Suite</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EAEAE5] text-[#60655F] whitespace-nowrap shrink-0">
                          2 Suite
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mb-2">Lantai 5 Penthouse</p>
                      <p className="text-xs font-semibold text-[#A84F54] whitespace-nowrap">Rp 2.850.000 <span className="font-normal text-[11px] text-slate-500">/malam</span></p>
                    </button>
                  </div>
                </div>

                {/* Durasi Menginap */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-semibold text-slate-700">
                      Durasi menginap pasien
                    </label>
                    <span className="text-xs font-semibold text-[#A84F54] bg-[#FFF7F6] px-2.5 py-1 rounded-lg border border-rose-200/70 whitespace-nowrap shrink-0">
                      {calcNights} Malam
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:flex sm:items-center gap-2">
                    {[1, 2, 3, 5, 7].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setCalcNights(n)}
                        className={`sm:flex-1 py-2.5 px-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
                          calcNights === n
                            ? 'bg-[#F4E9E7] text-[#554A49] border-[#DEC7C4] shadow-[inset_0_-2px_0_#CDA9A5]'
                            : 'bg-[#FAFAF8] text-slate-700 border-stone-200 hover:border-rose-200 hover:bg-[#FFFDFC]'
                        }`}
                      >
                        {n} Malam
                      </button>
                    ))}
                    <div className="flex items-center border border-stone-200 rounded-xl bg-[#FAFAF8] overflow-hidden min-h-[44px]">
                      <button
                        type="button"
                        onClick={() => setCalcNights(Math.max(1, calcNights - 1))}
                        className="flex-1 px-3 py-2 text-slate-700 hover:bg-slate-200 font-black text-sm transition-colors"
                        title="Kurangi 1 Malam"
                      >
                        -
                      </button>
                      <span className="w-px h-5 bg-slate-200" />
                      <button
                        type="button"
                        onClick={() => setCalcNights(calcNights + 1)}
                        className="flex-1 px-3 py-2 text-slate-700 hover:bg-slate-200 font-black text-sm transition-colors"
                        title="Tambah 1 Malam"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Layanan Fasilitas Pendamping Tambahan */}
                <div className="space-y-2.5">
                  <label className="text-[13px] font-semibold text-slate-700 block">
                    Fasilitas pendamping tambahan <span className="font-normal text-slate-500">(opsional)</span>
                  </label>
                  <div className="space-y-2.5">
                    <label className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      calcExtraSofa ? 'border-rose-200/80 bg-[#FFF9F8]' : 'border-stone-200/90 bg-[#FAFAF8] hover:border-stone-300'
                    }`}>
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={calcExtraSofa}
                          onChange={(e) => setCalcExtraSofa(e.target.checked)}
                          className="w-4 h-4 mt-0.5 accent-[#B96A6D] rounded cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] sm:text-xs font-semibold text-[#253042] leading-snug">Ekstra Sofa Bed &amp; Selimut Pasien</p>
                          <p className="text-xs sm:text-[11px] text-slate-500 leading-relaxed mt-0.5">Kenyamanan ekstra untuk 1 orang anggota keluarga penunggu</p>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-[#E11D48] sm:text-slate-700 bg-rose-50 sm:bg-transparent px-2.5 py-1 sm:p-0 rounded-lg border border-rose-200/70 sm:border-0 self-start sm:self-auto ml-7 sm:ml-0 whitespace-nowrap shrink-0">
                        +Rp 150.000 /mlm
                      </span>
                    </label>

                    <label className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      calcGourmet ? 'border-rose-200/80 bg-[#FFF9F8]' : 'border-stone-200/90 bg-[#FAFAF8] hover:border-stone-300'
                    }`}>
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={calcGourmet}
                          onChange={(e) => setCalcGourmet(e.target.checked)}
                          className="w-4 h-4 mt-0.5 accent-[#B96A6D] rounded cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] sm:text-xs font-semibold text-[#253042] leading-snug">Paket Nutrisi Gourmet Keluarga</p>
                          <p className="text-xs sm:text-[11px] text-slate-500 leading-relaxed mt-0.5">Menu makanan lezat racikan Chef RS untuk 1 orang penunggu (3x makan)</p>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-[#E11D48] sm:text-slate-700 bg-rose-50 sm:bg-transparent px-2.5 py-1 sm:p-0 rounded-lg border border-rose-200/70 sm:border-0 self-start sm:self-auto ml-7 sm:ml-0 whitespace-nowrap shrink-0">
                        +Rp 200.000 /mlm
                      </span>
                    </label>

                    <label className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      calcButler ? 'border-rose-200/80 bg-[#FFF9F8]' : 'border-stone-200/90 bg-[#FAFAF8] hover:border-stone-300'
                    }`}>
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={calcButler}
                          onChange={(e) => setCalcButler(e.target.checked)}
                          className="w-4 h-4 mt-0.5 accent-[#B96A6D] rounded cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] sm:text-xs font-semibold text-[#253042] leading-snug">Butler Medis Pribadi 24 Jam</p>
                          <p className="text-xs sm:text-[11px] text-slate-500 leading-relaxed mt-0.5">Pendampingan khusus pengurusan admisi, resep obat, &amp; logistik kamar</p>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-[#E11D48] sm:text-slate-700 bg-rose-50 sm:bg-transparent px-2.5 py-1 sm:p-0 rounded-lg border border-rose-200/70 sm:border-0 self-start sm:self-auto ml-7 sm:ml-0 whitespace-nowrap shrink-0">
                        +Rp 300.000 /mlm
                      </span>
                    </label>
                  </div>
                </div>

                {/* Fasilitas Kamar Default */}
                <div className="p-4 rounded-2xl bg-[#F5F7F3] border border-[#E3E7DE] text-xs space-y-2.5">
                  <p className="font-semibold text-slate-800 flex items-start sm:items-center gap-2 leading-snug">
                    <CheckCircle2 className="w-4 h-4 text-[#71806E] shrink-0 mt-0.5 sm:mt-0" />
                    <span>Fasilitas standar sudah termasuk di setiap kamar</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#91A08E] shrink-0"></span>
                      <span>Ranjang Elektrik Hill-Rom Remote</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#91A08E] shrink-0"></span>
                      <span>Kamar Mandi Dalam Water Heater</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#91A08E] shrink-0"></span>
                      <span>Smart TV LED + WiFi RS Cepat</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#91A08E] shrink-0"></span>
                      <span>Air Purifier Medis HEPA H13</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* Kolom Kanan: Visual Denah Ranjang & Kalkulasi Biaya (5 Kolom) */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-5 sm:space-y-6 bg-[#F7F5F1] p-4 sm:p-6 rounded-[24px] border border-stone-200/80">
                
                {/* Visualisasi Ranjang Kamar yang Siap Huni */}
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 mb-2.5">
                    <h4 className="text-[13px] font-semibold text-slate-700">
                      Visualisasi ranjang siap huni
                    </h4>
                    <span className="text-[11px] font-semibold text-[#687866] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                      <span className="w-2 h-2 rounded-full bg-[#93A691]"></span>
                      Status Live SIMRS
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed mb-3">
                    Klik salah satu ranjang untuk memilih posisi ruangan pasien:
                  </p>

                  <div className="grid grid-cols-2 gap-2.5 mb-4">
                    {calcRoomType === 'aster' && [
                      { id: 'AST-401', label: 'Bed Aster 401', view: 'City View' },
                      { id: 'AST-402', label: 'Bed Aster 402', view: 'Garden View' },
                      { id: 'AST-403', label: 'Bed Aster 403', view: 'Courtyard' },
                      { id: 'AST-404', label: 'Bed Aster 404', view: 'Skyline' },
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBedId(b.id)}
                        className={`p-3 rounded-2xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
                          selectedBedId === b.id
                            ? 'bg-[#FFF7F6] text-[#253042] border-rose-200 shadow-[inset_3px_0_0_#CDA5A3]'
                            : 'bg-white/90 text-slate-700 border-stone-200/90 hover:border-rose-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold truncate">{b.label}</span>
                          <Bed className="w-3.5 h-3.5 opacity-80 shrink-0" />
                        </div>
                        <span className={`text-[10.5px] block mt-1 truncate ${selectedBedId === b.id ? 'text-[#816C6B]' : 'text-slate-500'}`}>
                          {b.view} • Steril
                        </span>
                      </button>
                    ))}

                    {calcRoomType === 'melati' && [
                      { id: 'MLT-405', label: 'Bed Melati 405', view: 'Taman Timur' },
                      { id: 'MLT-406', label: 'Bed Melati 406', view: 'Courtyard Hening' },
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBedId(b.id)}
                        className={`p-3 rounded-2xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
                          selectedBedId === b.id
                            ? 'bg-[#FFF7F6] text-[#253042] border-rose-200 shadow-[inset_3px_0_0_#CDA5A3]'
                            : 'bg-white/90 text-slate-700 border-stone-200/90 hover:border-rose-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold truncate">{b.label}</span>
                          <Bed className="w-3.5 h-3.5 opacity-80 shrink-0" />
                        </div>
                        <span className={`text-[10.5px] block mt-1 truncate ${selectedBedId === b.id ? 'text-[#816C6B]' : 'text-slate-500'}`}>
                          {b.view} • Steril
                        </span>
                      </button>
                    ))}

                    {calcRoomType === 'vvip' && [
                      { id: 'VVIP-501', label: 'Suite VVIP 501', view: 'Penthouse View' },
                      { id: 'VVIP-502', label: 'Suite VVIP 502', view: 'Sky Suite 180°' },
                    ].map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBedId(b.id)}
                        className={`p-3 rounded-2xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 ${
                          selectedBedId === b.id
                            ? 'bg-[#FFF7F6] text-[#253042] border-rose-200 shadow-[inset_3px_0_0_#CDA5A3]'
                            : 'bg-white/90 text-slate-700 border-stone-200/90 hover:border-rose-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold truncate">{b.label}</span>
                          <Bed className="w-3.5 h-3.5 opacity-80 shrink-0" />
                        </div>
                        <span className={`text-[10.5px] block mt-1 truncate ${selectedBedId === b.id ? 'text-[#816C6B]' : 'text-slate-500'}`}>
                          {b.view} • Steril
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="p-3 rounded-xl bg-white/75 border border-stone-200/80 text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span className="truncate">Ranjang: <strong className="text-[#0F172A]">{selectedBedId}</strong></span>
                    <span className="text-[#687866] font-semibold whitespace-nowrap shrink-0">Siap huni</span>
                  </div>
                </div>

                {/* Ringkasan Perhitungan Biaya Transparan */}
                <div className="space-y-3 pt-4 border-t border-slate-200">
                  <h4 className="text-[13px] font-semibold text-slate-700">
                    Rincian perhitungan biaya
                  </h4>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between items-start gap-2 text-slate-600">
                      <span className="leading-snug">Tarif Kamar ({calcNights} mlm x {calcRoomType === 'vvip' ? 'Rp 2.850.000' : 'Rp 1.650.000'}):</span>
                      <span className="font-bold text-slate-800 whitespace-nowrap shrink-0">
                        {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
                          (calcRoomType === 'vvip' ? 2850000 : 1650000) * calcNights
                        )}
                      </span>
                    </div>

                    {((calcExtraSofa ? 150000 : 0) + (calcGourmet ? 200000 : 0) + (calcButler ? 300000 : 0)) > 0 && (
                      <div className="flex justify-between items-start gap-2 text-slate-600">
                        <span className="leading-snug">Layanan Tambahan ({calcNights} malam):</span>
                        <span className="font-bold text-slate-800 whitespace-nowrap shrink-0">
                          {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
                            ((calcExtraSofa ? 150000 : 0) + (calcGourmet ? 200000 : 0) + (calcButler ? 300000 : 0)) * calcNights
                          )}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between items-center gap-2 text-slate-600">
                      <span>Biaya Registrasi &amp; SIMRS:</span>
                      <span className="font-bold text-[#E11D48] whitespace-nowrap shrink-0">GRATIS (Rp 0)</span>
                    </div>
                  </div>

                  {/* Total Estimasi */}
                  <div className="p-4 rounded-2xl bg-[#FFF8F6] border border-rose-200/80 shadow-[0_10px_24px_-20px_rgba(113,76,73,0.35)] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-slate-500">Total estimasi biaya</p>
                      <p className="text-lg sm:text-2xl font-semibold text-[#9B4D50] whitespace-nowrap">
                        {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
                          ((calcRoomType === 'vvip' ? 2850000 : 1650000) +
                            (calcExtraSofa ? 150000 : 0) +
                            (calcGourmet ? 200000 : 0) +
                            (calcButler ? 300000 : 0)) *
                            calcNights
                        )}
                      </p>
                    </div>
                    <div className="text-right text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                      <span>Estimasi</span>
                      <p className="text-slate-600 font-semibold">{calcNights} Malam</p>
                    </div>
                  </div>

                  {/* Tombol Aksi Menghubungkan ke Chatbot AI */}
                  <div className="space-y-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleLaunchAssistant(
                          `Halo, saya ingin menanyakan ketersediaan dan reservasi kamar ${
                            calcRoomType === 'vvip' ? 'VVIP Aster Suite' : calcRoomType === 'aster' ? 'VIP Aster' : 'VIP Melati'
                          } ranjang ${selectedBedId} untuk estimasi ${calcNights} malam inap.`
                        )
                      }
                      className="w-full min-h-[44px] py-3 px-3 sm:px-4 rounded-xl bg-[#D33A50] hover:bg-[#B92F43] text-white font-semibold text-[12px] sm:text-[13px] flex items-center justify-center gap-1.5 sm:gap-2 shadow-[0_8px_20px_-12px_rgba(190,18,60,0.45)] transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2"
                    >
                      <span>Tanya &amp; Reservasi ke Asisten AI</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>

                    <a
                      href="tel:+622180659911"
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/90 hover:bg-white text-slate-700 font-semibold text-xs border border-stone-200 flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2"
                    >
                      <PhoneCall className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
                      <span>Admisi Rawat Inap (021) 8065-9911</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => setIsRoomBookingOpen(true)}
                      className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#718071] hover:bg-[#626F62] text-white font-semibold text-xs border border-[#657263] flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9BAA99] focus-visible:ring-offset-2"
                    >
                      <BedDouble className="w-3.5 h-3.5 shrink-0" />
                      <span>Reservasi Kamar</span>
                    </button>
                  </div>

                </div>

              </div>

            </div>
          </div>
        )}

        {/* Konten Tab 2: Cek Jadwal Dokter Spesialis Siaga Harian */}
        {hubTab === 'schedule' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-4 sm:p-8 lg:p-10 transition-all space-y-5 sm:space-y-6">
            
            {/* Filter Hari Praktik (Senin - Sabtu) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg sm:text-2xl font-black text-[#0F172A] tracking-tight mb-1 flex items-start sm:items-center gap-2 leading-snug">
                  <Stethoscope className="w-5 h-5 sm:w-6 sm:h-6 text-[#E11D48] shrink-0 mt-0.5 sm:mt-0" />
                  <span>Jadwal Dokter Spesialis Siaga Harian</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 font-normal leading-relaxed">
                  Pilih hari untuk melihat daftar dokter spesialis yang sedang siaga, jam praktik, dan sisa kuota antrean hari ini.
                </p>
              </div>

              {/* Hari Praktik Selector */}
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl border border-slate-200 shrink-0">
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setScheduleDay(day)}
                    className={`px-3 py-2 sm:py-1.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
                      scheduleDay === day
                        ? 'bg-[#E11D48] text-white shadow-sm'
                        : 'bg-transparent text-slate-700 hover:text-[#0F172A] hover:bg-white'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Spesialisasi */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              <span className="text-xs font-bold text-slate-500 whitespace-nowrap mr-1 shrink-0">Filter Poli:</span>
              {['Semua', 'Penyakit Dalam', 'Anak', 'Jantung', 'Kandungan', 'Bedah', 'Saraf', 'Kulit'].map((spec) => (
                <button
                  key={spec}
                  type="button"
                  onClick={() => setScheduleSpecialty(spec)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-all ${
                    scheduleSpecialty === spec
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {spec}
                </button>
              ))}
            </div>

            {/* Grid Kartu Dokter yang Siaga pada Hari Tersebut */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {INITIAL_DOCTORS.filter((doc) => {
                const matchDay = doc.days.includes(scheduleDay);
                if (!matchDay) return false;
                if (scheduleSpecialty === 'Semua') return true;
                return doc.specialty.toLowerCase().includes(scheduleSpecialty.toLowerCase());
              }).map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 sm:p-5 rounded-2xl border border-slate-200 hover:border-[#E11D48] hover:shadow-lg transition-all duration-300 flex flex-col justify-between bg-white group"
                >
>>>>>>> Stashed changes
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

<<<<<<< Updated upstream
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
=======
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700 leading-relaxed">
              <div className="p-4 bg-white rounded-xl border border-rose-100 hover:border-rose-300 hover:shadow-md hover:-translate-y-1 transition-all duration-300">
                <strong className="block text-slate-900 font-semibold mb-1">
                  1. Transparansi Sistem AI
                </strong>
                Antarmuka percakapan ini menggunakan OpenRouter dengan model yang dikonfigurasi. Sistem ini beroperasi secara otomatis dan tidak menyamar sebagai staf medis manusia.
              </div>
>>>>>>> Stashed changes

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
<<<<<<< Updated upstream
                      {f.subtitle}
=======
                      <span>Chatbot AI</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-[9.5px] border border-rose-200">
                        Aktif ✨
                      </span>
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => setMedicalOpen(true)}
                      className="hover:text-[#E11D48] transition-colors text-left block"
                    >
                      Rekam Medis
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => setLocationOpen(true)}
                      className="hover:text-[#E11D48] transition-colors text-left block"
                    >
                      Peta Lokasi
                    </button>
                  </li>
                </ul>
              </div>

              {/* Kolom 3: Informasi & Akun */}
              <div className="lg:col-span-2 space-y-3.5">
                <h4 className="text-xs font-bold text-slate-900 tracking-wider uppercase">
                  Informasi &amp; Akun
                </h4>
                <ul className="space-y-2.5 text-xs text-slate-600 font-medium">
                  <li>
                    <a href="#standar-tata-kelola" className="hover:text-[#E11D48] transition-colors block">
                      Profil RS &amp; Akreditasi
                    </a>
                  </li>
                  <li>
                    <button
                      onClick={() =>
                        setComingSoonFeature({
                          title: 'Direktori & Jadwal Praktik Dokter',
                          desc: 'Sistem booking 17 poliklinik dokter spesialis sedang dalam pengembangan terintegrasi.',
                        })
                      }
                      className="hover:text-[#E11D48] transition-colors text-left block"
                    >
                      Jadwal Dokter
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() =>
                        setComingSoonFeature({
                          title: 'Panduan Alur BPJS Kesehatan',
                          desc: 'Panduan integrasi PCare dan rujukan berjenjang BPJS sedang disiapkan.',
                        })
                      }
                      className="hover:text-[#E11D48] transition-colors text-left block"
                    >
                      Alur Rujukan BPJS
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() =>
                        setComingSoonFeature({
                          title: 'Portal Masuk Pasien Terdaftar',
                          desc: 'Autentikasi login pasien dengan enkripsi SIMRS sedang dalam pengujian keamanan.',
                        })
                      }
                      className="hover:text-[#E11D48] transition-colors text-left block"
                    >
                      Login Pasien
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() =>
                        setComingSoonFeature({
                          title: 'Pendaftaran Pasien Baru',
                          desc: 'Pendaftaran akun pasien baru secara online sedang dalam integrasi SatuSehat Kemenkes.',
                        })
                      }
                      className="hover:text-[#E11D48] transition-colors text-left block"
                    >
                      Registrasi
                    </button>
                  </li>
                </ul>
              </div>

              {/* Kolom 4: Box Inovasi Kesehatan & Langganan (Sesuai Referensi Gambar) */}
              <div className="lg:col-span-4 bg-slate-50 border border-slate-200/90 rounded-2xl sm:rounded-3xl p-5 sm:p-7 flex flex-col justify-between shadow-sm hover:border-[#E11D48] transition-all">
                <div className="space-y-2">
                  <h4 className="text-sm font-extrabold text-[#0F172A] tracking-tight leading-snug">
                    Inovasi Kesehatan AI. Tetap terhubung dengan RS Umbrella.
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed font-normal">
                    Dapatkan info ketersediaan kamar, jadwal dokter spesialis, dan panduan kesehatan terpercaya langsung ke email Anda.
                  </p>
                </div>

                <form onSubmit={handleNewsletterSubmit} className="mt-4">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-0 sm:bg-white sm:border sm:border-slate-200 sm:rounded-full sm:p-1.5 sm:focus-within:border-[#E11D48] sm:focus-within:ring-2 sm:focus-within:ring-rose-100 transition-all sm:shadow-inner w-full">
                    <input
                      type="email"
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="Masukkan email Anda"
                      required
                      className="w-full min-w-0 flex-1 px-4 sm:pl-3.5 sm:pr-2 py-2.5 sm:py-2 text-sm sm:text-xs text-slate-800 placeholder-slate-400 bg-white sm:bg-transparent border border-slate-200 sm:border-0 rounded-xl sm:rounded-none focus:outline-none focus:border-[#E11D48] sm:focus:border-transparent shadow-inner sm:shadow-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[42px] sm:min-h-0 px-4 sm:px-5 py-2.5 rounded-xl sm:rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs font-bold transition-all shadow-sm flex-shrink-0 active:scale-95 flex items-center justify-center space-x-1.5 whitespace-nowrap"
                    >
                      <span>Langganan</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                  {newsletterSubscribed && (
                    <p className="text-[#E11D48] text-[11px] font-semibold mt-2.5 pl-1 sm:pl-2 flex items-center space-x-1 animate-fade-in">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>Terima kasih! Email Anda telah terdaftar.</span>
>>>>>>> Stashed changes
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
                  <button className="u-btn-3" type="submit">
                    <span className="u-btn__label">Kirim Permintaan Kunjungan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchAssistant()}
                    className="u-btn-2"
                  >
                    <span className="u-btn__label">Chat Asisten AI Sekarang</span>
                  </button>
                </div>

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
            <p className="u-caption">IGD 24 Jam · Poliklinik Sen-Sab 08:00-21:00</p>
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
