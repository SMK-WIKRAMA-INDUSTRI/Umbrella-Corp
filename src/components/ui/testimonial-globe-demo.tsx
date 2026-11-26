"use client";

import { TestimonialGlobe } from "@/components/ui/testimonial-globe";
import type { GlobeTestimonial } from "@/components/ui/testimonial-globe";

export const TESTIMONIAL_GLOBE_REVIEWS: GlobeTestimonial[] = [
  {
    id: "london",
    quote: "Kami mengganti tiga spreadsheet dengan satu papan bersama. Semua akhirnya bekerja dari angka yang sama.",
    name: "Tom Whitfield",
    role: "Head of Operations",
    company: "Halden Freight",
    city: "London",
    country: "GB",
    lat: 51.51,
    lng: -0.13,
    image: "https://cdn.21st.dev/assets/mirror/c7/c7c0ce8b744e9b0be993f4c77ca6a1fd143613009ac78d7259b1382f8f5d5ee7.jpg",
    rating: 5,
    tone: 1,
  },
  {
    id: "sao-paulo",
    quote: "Tim dukungan kami beralih dalam satu sore. Pelanggan menyadari balasan lebih cepat sebelum kami mengumumkan apa pun.",
    name: "Renata Alves",
    role: "Customer Care Lead",
    company: "Serra Saúde",
    city: "São Paulo",
    country: "BR",
    lat: -23.55,
    lng: -46.63,
    image: "https://cdn.21st.dev/assets/mirror/16/16d32005c4f9f9dd69f5592556706adfe25e2390ef09620f58c75a579347fa12.jpg",
    rating: 5,
    tone: 2,
  },
  {
    id: "toronto",
    quote: "Pengaturan memakan waktu lebih sedikit dari rapat mingguan kami. Ia diam-diam menjadi alat yang pertama dibuka semua orang.",
    name: "Claire Donovan",
    role: "Engineering Manager",
    company: "Northpine",
    city: "Toronto",
    country: "CA",
    lat: 43.65,
    lng: -79.38,
    image: "https://cdn.21st.dev/assets/mirror/04/048421df3dd90eb34a8ea8d887d0919a5cdd68d423e61f241838e08ea86bd4b8.jpg",
    rating: 4,
    tone: 3,
  },
  {
    id: "san-francisco",
    quote: "API adalah integrasi termudah yang kami kirim tahun ini. Dua insinyur menayangkannya dalam seminggu.",
    name: "Daniel Ferreira",
    role: "CTO",
    company: "Fogline Labs",
    city: "San Francisco",
    country: "US",
    lat: 37.78,
    lng: -122.42,
    image: "https://cdn.21st.dev/assets/mirror/ca/ca3e4b8395345600b418e5e1c3071c2a2f20023935080f4bf1b4ec6aa1c4bf77.jpg",
    rating: 5,
    tone: 4,
  },
  {
    id: "sydney",
    quote: "Saya menjalankan studio kecil, jadi saya butuh alat yang tidak mengganggu. Alat ini memenuhi, dan klien menyukai laporannya.",
    name: "Ethan Cruz",
    role: "Founder",
    company: "Saltwater Studio",
    city: "Sydney",
    country: "AU",
    lat: -33.87,
    lng: 151.21,
    image: "https://cdn.21st.dev/assets/mirror/8d/8dfac02ac82a4da74a97aa7204ddeab94472747b4a5ca901b315fd3b5d0b0442.jpg",
    rating: 5,
    tone: 5,
  },
  {
    id: "seoul",
    quote: "Desainer dan insinyur kini meninjau hal yang sama di satu tempat. Serah terima yang dulu butuh hari kini terjadi dalam satu utas.",
    name: "Jiho Shin",
    role: "Design Lead",
    company: "Maru Commerce",
    city: "Seoul",
    country: "KR",
    lat: 37.57,
    lng: 126.98,
    image: "https://cdn.21st.dev/assets/mirror/6e/6e13bf20f9b06ba3ae6de1bba3c439c3a99c9ed4ad8b4fabaf49805e0e06ef3e.jpg",
    rating: 4,
    tone: 1,
  },
];

export default function TestimonialGlobeDemo({ autoplay = true }: { autoplay?: boolean }) {
  return (
    <div data-globe-demo className="flex min-h-svh w-full items-center justify-center bg-background text-foreground">
      <TestimonialGlobe
        items={TESTIMONIAL_GLOBE_REVIEWS}
        eyebrow="Dipercaya di berbagai benua"
        heading="Apa kata pelanggan, dari mana mereka mengatakannya."
        autoplay={autoplay}
        interval={3000}
        action={
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Read all reviews
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8h9.5M8.5 4l4 4-4 4" />
            </svg>
          </button>
        }
      />
    </div>
  );
}
