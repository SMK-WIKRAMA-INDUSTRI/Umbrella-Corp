import React, { useState, useRef, useEffect } from 'react';
import { BookOpen, LogOut, User as UserIcon } from 'lucide-react';
import { MedicalRecordsModal } from './MedicalRecordsModal';
import { LocationMapModal } from './LocationMapModal';
import { UmbrellaLogo } from './UmbrellaLogo';
import { useAuth } from '../contexts/AuthContext';
import '../styles/umbrella-8b.css';

interface PlaygroundHeaderProps {
  onOpenTutorial: () => void;
  onBackToHome: () => void;
  messageCount: number;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

export const PlaygroundHeader: React.FC<PlaygroundHeaderProps> = ({
  onOpenTutorial,
  onBackToHome,
  messageCount,
  onOpenAuth,
}) => {
  const { user, profile, signOut } = useAuth();
  const [medicalOpen, setMedicalOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
<<<<<<< Updated upstream
  const [activeNav, setActiveNav] = useState<'beranda' | 'chatbot' | 'rekam-medis' | 'peta-lokasi'>('chatbot');
=======
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
>>>>>>> Stashed changes

  const navToggleRef = useRef<HTMLButtonElement>(null);
  const navCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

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
      } else if (medicalOpen) {
        setMedicalOpen(false);
      } else if (locationOpen) {
        setLocationOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMobileMenuOpen, medicalOpen, locationOpen]);

  const navItems = [
    {
      id: 'beranda' as const,
      label: 'Beranda',
      onClick: onBackToHome,
    },
    {
      id: 'chatbot' as const,
      label: 'Asisten AI',
      onClick: () => setActiveNav('chatbot'),
    },
    {
      id: 'rekam-medis' as const,
      label: 'Rekam Medis',
      onClick: () => setMedicalOpen(true),
    },
    {
      id: 'peta-lokasi' as const,
      label: 'Lokasi',
      onClick: () => setLocationOpen(true),
    },
  ];

  return (
    <>
      <header
        id="navigation"
        className="u-header !relative !inset-auto flex-shrink-0 w-full bg-[#F8FAFC]/95 border-b border-slate-200/80 select-none"
      >
        <button
          type="button"
          onClick={onBackToHome}
          className="nav__logo text-left"
          aria-label="Umbrella Healthcare, kembali ke beranda"
        >
          <UmbrellaLogo size={30} />
          <span className="nav__word" aria-hidden="true">
            Umbrella
            <span>Healthcare</span>
          </span>
        </button>

        <nav className="nav__menu" aria-label="Navigasi Asisten AI">
          {navItems.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  item.onClick();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`u-link-2 ${
                  isActive ? 'text-[#BE123C] bg-rose-50/90' : 'text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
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
                onClick={() => onOpenAuth?.('login')}
                className="nav__auth-btn"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth?.('register')}
                className="nav__auth-btn"
              >
                Daftar
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenTutorial}
            className="u-btn"
            title={messageCount > 0 ? `${messageCount} pesan dalam sesi` : 'Buka panduan asisten AI'}
          >
            <BookOpen className="w-4 h-4 relative z-10" aria-hidden="true" />
            <span className="u-btn__label">Panduan AI</span>
          </button>
        </div>

        <button
          ref={navToggleRef}
          className="nav__toggle"
          type="button"
          aria-expanded={isMobileMenuOpen}
          aria-controls="playground-nav-sheet"
          onClick={() => setIsMobileMenuOpen(true)}
        >
          <span className="nav__bars" aria-hidden="true">
            <i />
            <i />
          </span>
          <span>Menu</span>
        </button>

        <div className="nav__sheet" id="playground-nav-sheet" hidden={!isMobileMenuOpen}>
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

          <nav className="nav__sheet-links" aria-label="Navigasi seluler Asisten AI">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setIsMobileMenuOpen(false);
                  item.onClick();
                }}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                onOpenTutorial();
              }}
            >
              Panduan Penggunaan AI
            </button>
          </nav>

          <div className="grid gap-3">
            <button
              type="button"
              className="u-btn-3 w-full"
              onClick={() => {
                setIsMobileMenuOpen(false);
                onBackToHome();
              }}
            >
              <span className="u-btn__label">Kembali ke Beranda</span>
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
                    onOpenAuth?.('login');
                  }}
                  className="min-h-[46px] rounded-2xl bg-white text-[#0F172A] font-bold text-sm"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenAuth?.('register');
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
<<<<<<< Updated upstream
              Hotline IGD 24 Jam: (021) 8065-9911
            </a>
=======
              <span>Beranda</span>
            </button>

            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2.5 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#E11D48] transition-all border border-slate-200/80 active:scale-95 focus:outline-none shrink-0"
              aria-label={isMobileMenuOpen ? 'Tutup Menu Navigasi' : 'Buka Menu Navigasi'}
              aria-expanded={isMobileMenuOpen}
              aria-controls="chat-mobile-navigation"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              ) : (
                <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
              )}
            </button>
>>>>>>> Stashed changes
          </div>
        </div>
<<<<<<< Updated upstream
=======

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

        {/* Panel Mobile Hamburger Drawer (Solid White agar tidak tembus pandang ke konten belakang) */}
        {isMobileMenuOpen && (
          <div
            id="chat-mobile-navigation"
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
                  Navigasi Asisten AI
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#E11D48] bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200 whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48] animate-pulse"></span>
                  Online Siaga 24/7
                </span>
              </div>

              {/* List Item Navigasi */}
              <div className="grid grid-cols-1 gap-2">
                {navItems.map((item) => {
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveNav(item.id);
                        setIsMobileMenuOpen(false);
                        item.onClick?.();
                      }}
                      className={`w-full min-h-[46px] flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-left text-sm font-semibold transition-all ${isActive
                        ? 'bg-[#E11D48] text-white shadow-md shadow-rose-500/20'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-800'
                        }`}
                    >
                      <span>{item.label}</span>
                      {item.id === 'chatbot' ? (
                        <span
                          className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold whitespace-nowrap ${isActive ? 'bg-white text-[#E11D48]' : 'bg-rose-100 text-[#E11D48]'
                            }`}
                        >
                          AKTIF 24 JAM ✨
                        </span>
                      ) : item.id === 'beranda' ? (
                        <span className="text-xs opacity-75 whitespace-nowrap">← Kembali</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Tombol Panduan & Masuk/Daftar */}
              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <button
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onOpenTutorial();
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm flex items-center justify-center space-x-2 transition-all active:scale-95"
                >
                  <BookOpen className="w-4 h-4 text-[#E11D48] shrink-0" />
                  <span>Buka Panduan Penggunaan AI</span>
                </button>

                {!user ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        if (onOpenAuth) {
                          onOpenAuth('login');
                        } else {
                          setComingSoonFeature({
                            title: 'Portal Masuk Pasien',
                            desc: 'Layanan login autentikasi pasien sedang disiapkan untuk keamanan data medis terenkripsi.',
                          });
                        }
                      }}
                      className="w-full min-h-[44px] py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 font-semibold text-sm text-center transition-all active:scale-95"
                    >
                      Masuk
                    </button>
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        if (onOpenAuth) {
                          onOpenAuth('register');
                        } else {
                          setComingSoonFeature({
                            title: 'Pendaftaran Akun Pasien Baru',
                            desc: 'Fitur pendaftaran akun digital pasien baru akan segera dibuka pada rilis portal tahap berikutnya.',
                          });
                        }
                      }}
                      className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm text-center shadow-sm transition-all active:scale-95"
                    >
                      Daftar
                    </button>
                  </div>
                ) : (
                  <div className="text-center text-sm font-semibold text-slate-700 py-2 bg-slate-50 rounded-xl border border-slate-200/80">
                    Halo, {user.email?.split('@')[0]}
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
>>>>>>> Stashed changes
      </header>

      <MedicalRecordsModal isOpen={medicalOpen} onClose={() => setMedicalOpen(false)} />
      <LocationMapModal isOpen={locationOpen} onClose={() => setLocationOpen(false)} />
    </>
  );
};
