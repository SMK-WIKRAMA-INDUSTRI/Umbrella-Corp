import React, { useState, useRef, useEffect } from 'react';
import { BookOpen, LogOut, User as UserIcon } from 'lucide-react';
import { MedicalRecordsModal } from './MedicalRecordsModal';
import { LocationMapModal } from './LocationMapModal';
import { MarketplaceModal } from './MarketplaceModal';
import { UmbrellaLogo } from './UmbrellaLogo';
import { useAuth } from '../contexts/AuthContext';
import type { ReferralLetterData } from '../services/referralLetterService';
import '../styles/umbrella-8b.css';

interface PlaygroundHeaderProps {
  onOpenTutorial: () => void;
  onBackToHome: () => void;
  messageCount: number;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  referralLetter?: ReferralLetterData | null;
  onClearReferral?: () => void;
}

export const PlaygroundHeader: React.FC<PlaygroundHeaderProps> = ({
  onOpenTutorial,
  onBackToHome,
  messageCount,
  onOpenAuth,
  referralLetter,
  onClearReferral,
}) => {
  const { user, profile, signOut } = useAuth();
  const [medicalOpen, setMedicalOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [marketplaceOpen, setMarketplaceOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<'beranda' | 'chatbot' | 'rekam-medis' | 'marketplace' | 'peta-lokasi'>('chatbot');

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
    const openFromChat = () => setMarketplaceOpen(true);
    window.addEventListener('umbrella:add-to-cart', openFromChat as EventListener);
    return () => window.removeEventListener('umbrella:add-to-cart', openFromChat as EventListener);
  }, []);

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
      } else if (medicalOpen) {
        setMedicalOpen(false);
      } else if (marketplaceOpen) {
        setMarketplaceOpen(false);
      } else if (locationOpen) {
        setLocationOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isMobileMenuOpen, medicalOpen, marketplaceOpen, locationOpen]);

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
      id: 'marketplace' as const,
      label: 'Marketplace Obat',
      onClick: () => setMarketplaceOpen(true),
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
                {profile?.role === 'admin' && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-700 text-[10px] font-extrabold uppercase">Admin</span>
                )}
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
              Hotline IGD 24 Jam: (021) 8065-9911
            </a>
          </div>
        </div>
      </header>

      <MedicalRecordsModal
        isOpen={medicalOpen}
        onClose={() => setMedicalOpen(false)}
        referralLetter={referralLetter}
        onClearReferral={onClearReferral}
      />
      <MarketplaceModal isOpen={marketplaceOpen} onClose={() => setMarketplaceOpen(false)} />
      <LocationMapModal isOpen={locationOpen} onClose={() => setLocationOpen(false)} />
    </>
  );
};
