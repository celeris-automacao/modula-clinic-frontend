import { useEffect, useRef, useState } from "react";
import { useParams } from "wouter";
import { useGetPublicClinicPage } from "@workspace/api-client-react";
import { StorageImage } from "@/components/StorageImage";
import { PublicClinicContactRequest } from "@/components/PublicClinicContactRequest";
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  Clock,
  Instagram,
  Facebook,
  Globe as GlobeIcon,
  MessageCircle,
  Loader2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const SOCIAL_ICONS: Record<string, typeof Instagram> = {
  instagram: Instagram,
  facebook: Facebook,
  whatsapp: MessageCircle,
  website: GlobeIcon,
};

const SOCIAL_LABELS: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  whatsapp: "WhatsApp",
  website: "Site",
};

const SPECIALTY_LABELS: Record<string, string> = {
  nutritionist: "Nutricionista",
  psychologist: "Psicólogo(a)",
  endocrinologist: "Endocrinologista",
  general: "Profissional de Saúde",
  other: "Especialista",
};

function PhotoCarousel({ photos }: { photos: { id: number; url: string; caption?: string | null }[] }) {
  const [current, setCurrent] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function next() {
    setCurrent((c) => (c + 1) % photos.length);
  }
  function prev() {
    setCurrent((c) => (c - 1 + photos.length) % photos.length);
  }

  useEffect(() => {
    if (photos.length <= 1) return;
    timerRef.current = setInterval(() => {
      setCurrent((c) => (c + 1) % photos.length);
    }, 4000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [photos.length]);

  function resetTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (photos.length <= 1) return;
    timerRef.current = setInterval(() => {
      setCurrent((c) => (c + 1) % photos.length);
    }, 4000);
  }

  if (photos.length === 0) return null;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-secondary" style={{ aspectRatio: "16/7" }}>
      {photos[current].url && (
        <StorageImage
          key={current}
          src={photos[current].url}
          alt={photos[current].caption ?? ""}
          className="w-full h-full object-cover transition-opacity duration-500"
          fallback={null}
        />
      )}

      {photos.length > 1 && (
        <>
          <button
            onClick={() => { prev(); resetTimer(); }}
            className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            onClick={() => { next(); resetTimer(); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {photos.map((_, i) => (
              <button
                key={i}
                onClick={() => { setCurrent(i); resetTimer(); }}
                className={`h-2 rounded-full transition-all ${i === current ? "w-6 bg-white" : "w-2 bg-white/50"}`}
              />
            ))}
          </div>
        </>
      )}

      {photos[current].caption && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent px-4 py-3">
          <p className="text-white text-sm">{photos[current].caption}</p>
        </div>
      )}
    </div>
  );
}

export default function PublicClinicPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [bookingOpen, setBookingOpen] = useState(false);
  const { data, isLoading, isError } = useGetPublicClinicPage(slug, {
    query: { enabled: !!slug, retry: false, queryKey: ["public-clinic-page", slug] },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col min-h-[100dvh] items-center justify-center bg-background px-4 text-center">
        <Building2 className="h-10 w-10 text-muted-foreground mb-4" />
        <h1 className="text-xl font-semibold text-foreground">Página não encontrada</h1>
        <p className="text-muted-foreground mt-1 max-w-sm">
          Esta página não existe ou ainda não foi publicada pela clínica.
        </p>
      </div>
    );
  }

  const coverUrl = data.coverImageUrl;
  const logoUrl = data.logoUrl;
  const socialEntries = Object.entries(data.socialLinks ?? {});
  const hoursEntries = Object.entries(data.businessHours ?? {});
  const services = data.services ?? [];
  const team = data.team ?? [];
  const gallery = data.gallery ?? [];
  const tagline = data.tagline;

  const primaryColor = data.primaryColor ?? "#3b82f6";

  return (
    <div className="min-h-[100dvh] bg-background">
      {bookingOpen && <PublicClinicContactRequest key={slug} slug={slug} onClose={() => setBookingOpen(false)} />}
      {/* Hero */}
      <div
        className="relative flex flex-col items-center justify-center text-center px-4 py-20 sm:py-28"
        style={{
          backgroundColor: primaryColor,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {coverUrl && (
          <StorageImage
            src={coverUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            fallback={null}
          />
        )}
        {/* gradient overlay */}
        <div
          className="absolute inset-0"
          style={{
            background: coverUrl
              ? "linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.65) 100%)"
              : `linear-gradient(135deg, ${primaryColor}cc 0%, ${primaryColor}99 100%)`,
          }}
        />

        <div className="relative z-10 flex flex-col items-center gap-4 max-w-2xl mx-auto">
          {logoUrl && (
            <StorageImage
              src={logoUrl}
              alt={data.clinicName}
              className="h-24 w-24 rounded-2xl object-cover shadow-xl border-2 border-white/20"
              fallback={null}
            />
          )}
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight drop-shadow-sm" data-testid="text-clinic-name">
              {data.clinicName}
            </h1>
            {tagline ? (
              <p className="text-lg sm:text-xl text-white/85 italic font-light" data-testid="text-clinic-tagline">
                {tagline}
              </p>
            ) : !data.about ? (
              <p className="text-base sm:text-lg text-white/75" data-testid="text-clinic-default-tagline">
                Monte sua clínica do seu jeito
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setBookingOpen(true)}
            className="mt-2 inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold text-sm shadow-lg transition-all hover:scale-105 active:scale-95"
            style={{ backgroundColor: "white", color: primaryColor }}
          >
            <MessageCircle className="h-4 w-4" />
            Falar com a clínica
          </button>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-14">
        {/* Gallery carousel */}
        {gallery.length > 0 && (
          <section>
            <PhotoCarousel photos={gallery} />
          </section>
        )}

        {/* About */}
        {data.about && (
          <section>
            <div className="max-w-3xl mx-auto text-center space-y-3">
              <h2 className="text-2xl font-bold text-foreground">Sobre nós</h2>
              <div className="w-12 h-1 rounded-full mx-auto" style={{ backgroundColor: primaryColor }} />
              <p className="text-muted-foreground whitespace-pre-line leading-relaxed text-base">{data.about}</p>
            </div>
          </section>
        )}

        {/* Services */}
        {services.length > 0 && (
          <section>
            <div className="text-center mb-8 space-y-2">
              <h2 className="text-2xl font-bold text-foreground">Serviços</h2>
              <div className="w-12 h-1 rounded-full mx-auto" style={{ backgroundColor: primaryColor }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {services.map((service) => (
                <div key={service.id} className="rounded-xl border border-border p-5 bg-card flex gap-3 hover:shadow-md transition-shadow">
                  <div className="flex-shrink-0 mt-0.5">
                    <CheckCircle2 className="h-5 w-5" style={{ color: primaryColor }} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{service.title}</p>
                    {service.description && (
                      <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{service.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Team */}
        {team.length > 0 && (
          <section>
            <div className="text-center mb-8 space-y-2">
              <h2 className="text-2xl font-bold text-foreground">Nossa equipe</h2>
              <div className="w-12 h-1 rounded-full mx-auto" style={{ backgroundColor: primaryColor }} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {team.map((member) => {
                const avatarUrl = member.avatarUrl;
                const specialtyLabel = SPECIALTY_LABELS[member.specialty] ?? member.specialty;
                return (
                  <div key={member.id} className="rounded-2xl border border-border bg-card overflow-hidden hover:shadow-lg transition-shadow flex flex-col">
                    {/* Portrait photo */}
                    <div className="aspect-square bg-secondary overflow-hidden">
                      {avatarUrl ? (
                        <StorageImage
                          src={avatarUrl}
                          alt={member.name}
                          className="w-full h-full object-cover"
                          fallback={<span className="text-6xl font-bold" style={{ color: primaryColor }}>{member.name.charAt(0).toUpperCase()}</span>}
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{ backgroundColor: `${primaryColor}18` }}
                        >
                          <span className="text-6xl font-bold" style={{ color: primaryColor }}>
                            {member.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                    </div>
                    {/* Info */}
                    <div className="p-5 flex-1 flex flex-col gap-2">
                      <div className="text-center space-y-1">
                        <h3 className="font-bold text-foreground text-lg leading-tight">{member.name}</h3>
                        <span
                          className="inline-block text-xs font-semibold px-3 py-1 rounded-full"
                          style={{ backgroundColor: `${primaryColor}18`, color: primaryColor }}
                        >
                          {specialtyLabel}
                        </span>
                      </div>
                      {member.bio && (
                        <p className="text-sm text-muted-foreground leading-relaxed text-center mt-1">{member.bio}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Contact + hours */}
        {(data.address || data.phone || data.contactEmail || hoursEntries.length > 0 || socialEntries.length > 0) && (
          <section>
            <div className="text-center mb-8 space-y-2">
              <h2 className="text-2xl font-bold text-foreground">Contato & Horários</h2>
              <div className="w-12 h-1 rounded-full mx-auto" style={{ backgroundColor: primaryColor }} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Contact info */}
              {(data.address || data.phone || data.contactEmail || socialEntries.length > 0) && (
                <div className="rounded-xl border border-border p-6 bg-card space-y-4">
                  <h3 className="font-semibold text-foreground">Informações</h3>
                  {data.address && (
                    <div className="flex items-start gap-3 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: primaryColor }} />
                      <span>{data.address}</span>
                    </div>
                  )}
                  {data.phone && (
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <Phone className="h-4 w-4 flex-shrink-0" style={{ color: primaryColor }} />
                      <a href={`tel:${data.phone}`} className="hover:underline">{data.phone}</a>
                    </div>
                  )}
                  {data.contactEmail && (
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <Mail className="h-4 w-4 flex-shrink-0" style={{ color: primaryColor }} />
                      <a href={`mailto:${data.contactEmail}`} className="hover:underline">{data.contactEmail}</a>
                    </div>
                  )}
                  {socialEntries.length > 0 && (
                    <div className="flex items-center gap-3 pt-1 flex-wrap">
                      {socialEntries.map(([key, url]) => {
                        const Icon = SOCIAL_ICONS[key] ?? GlobeIcon;
                        return (
                          <a
                            key={key}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-2 text-sm font-medium transition-opacity hover:opacity-70"
                            style={{ color: primaryColor }}
                            title={SOCIAL_LABELS[key] ?? key}
                          >
                            <Icon className="h-5 w-5" />
                            <span>{SOCIAL_LABELS[key] ?? key}</span>
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Hours */}
              {hoursEntries.length > 0 && (
                <div className="rounded-xl border border-border p-6 bg-card">
                  <div className="flex items-center gap-2 mb-4">
                    <Clock className="h-4 w-4" style={{ color: primaryColor }} />
                    <h3 className="font-semibold text-foreground">Horário de funcionamento</h3>
                  </div>
                  <div className="divide-y divide-border">
                    {hoursEntries.map(([day, h]) => (
                      <div key={day} className="py-2 grid grid-cols-2 text-sm gap-2">
                        <span className="font-medium text-foreground">{day}</span>
                        <span className="text-muted-foreground">{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* CTA banner at bottom */}
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setBookingOpen(true)}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-full font-bold text-white shadow-lg transition-all hover:scale-105 active:scale-95 text-base"
                style={{ backgroundColor: primaryColor }}
              >
                <MessageCircle className="h-5 w-5" />
                Falar com a clínica
              </button>
            </div>
          </section>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-border py-10 mt-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          {socialEntries.length > 0 && (
            <div className="flex items-center gap-4">
              {socialEntries.map(([key, url]) => {
                const Icon = SOCIAL_ICONS[key] ?? GlobeIcon;
                return (
                  <a
                    key={key}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="transition-opacity hover:opacity-70"
                    title={SOCIAL_LABELS[key] ?? key}
                    style={{ color: primaryColor }}
                  >
                    <Icon className="h-6 w-6" />
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
