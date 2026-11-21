import { BookOpen } from 'lucide-react';
import { OFFICIAL_MASCOT_AB_IMAGE } from '../domain/catalog';
import { ConsultationProfile, MascotMood } from '../domain/consultantEngine';

interface MascotPanelProps {
  mood: MascotMood;
  profile: ConsultationProfile;
  onOpenCatalog: () => void;
}

const MOOD_COPY: Record<MascotMood, string> = {
  welcoming: 'Pronto para receber você',
  listening: 'Acompanhando sua conversa',
  thinking: 'Selecionando notas olfativas...',
  recommending: 'Separou sugestões para o seu perfil',
};

export function MascotPanel({
  mood,
  profile,
  onOpenCatalog,
}: MascotPanelProps) {
  const profileRows = [
    { label: 'Objetivo', value: profile.goalLabel },
    { label: 'Para quem', value: profile.recipientLabel },
    { label: 'Ocasião', value: profile.occasionLabel },
    { label: 'Caminho olfativo', value: profile.familyLabel },
    { label: 'Intensidade', value: profile.intensityLabel },
    { label: 'Referência', value: profile.referenceNote },
  ].filter((row): row is { label: string; value: string } => Boolean(row.value));

  return (
    <aside
      aria-label="Apresentação do consultor AB e perfil olfativo"
      className="flex flex-col gap-3 h-full min-h-0"
    >
      {/* Official AB Mascot Presentation Card */}
      <section className="bg-white border border-[#E5E1D8] rounded-2xl p-3.5 flex flex-col gap-2.5 shrink-0">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-semibold text-[#1F2421] leading-tight">
              AB
            </h1>
            <p className="text-[11px] text-[#5C6660] mt-0.5">
              Consultor Olfativo · Artesanal Blumenau
            </p>
          </div>
          <span className="text-[11px] text-[#9A7B4F] font-medium whitespace-nowrap">
            Ateliê Virtual
          </span>
        </div>

        {/* Full-body Official Mascot Frame — Exact original artwork, zero distortion */}
        <div
          data-testid="mascot-ab-slot"
          className="relative h-[180px] xl:h-[200px] w-full rounded-xl bg-white border border-[#EAE6DD] overflow-hidden flex items-center justify-center p-1.5"
        >
          <img
            src={OFFICIAL_MASCOT_AB_IMAGE}
            alt="Mascote oficial AB da Artesanal Blumenau"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain object-center"
          />
        </div>

        <div className="pt-2 border-t border-[#EFECE5] flex items-center justify-between gap-2">
          <p className="text-[11px] text-[#5C6660] truncate" aria-live="polite">
            {MOOD_COPY[mood]}
          </p>
          <span className="text-[11px] text-[#6B746E] whitespace-nowrap shrink-0">
            Consultoria AB
          </span>
        </div>
      </section>

      {/* Live Consultation Profile Notepad */}
      <section className="bg-white border border-[#E5E1D8] rounded-2xl p-4 flex-1 flex flex-col justify-between gap-3 min-h-0">
        <div className="overflow-y-auto atelier-scroll pr-1 min-h-0">
          <h2 className="font-display text-base font-semibold text-[#1F2421]">
            Caderno de Consultoria
          </h2>
          <p className="text-[11px] text-[#5C6660] mt-0.5 leading-relaxed">
            Conforme conversamos, AB anota suas preferências para afinar cada recomendação.
          </p>

          {profileRows.length > 0 ? (
            <dl className="mt-3 divide-y divide-[#EFECE5] border-t border-[#EFECE5]">
              {profileRows.map((row) => (
                <div key={row.label} className="py-2 flex items-baseline justify-between gap-2">
                  <dt className="text-[11px] text-[#6B746E] shrink-0">{row.label}</dt>
                  <dd className="text-[11px] font-medium text-[#1F2421] text-right">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="mt-3 pt-2.5 border-t border-[#EFECE5] space-y-2">
              <div className="text-[11px] text-[#525C56] leading-relaxed">
                <span className="font-semibold text-[#1F2421]">01. Ocasião</span> — Dia a dia, trabalho, encontros ou eventos especiais.
              </div>
              <div className="text-[11px] text-[#525C56] leading-relaxed">
                <span className="font-semibold text-[#1F2421]">02. Personalidade</span> — Do frescor cítrico às madeiras e notas ambaradas.
              </div>
              <div className="text-[11px] text-[#525C56] leading-relaxed">
                <span className="font-semibold text-[#1F2421]">03. Memória olfativa</span> — Perfumes que você já usa ou quer presentear.
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCatalog}
          className="w-full shrink-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] hover:bg-[#EFECE5] text-xs font-medium text-[#1F2421] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#234736]" aria-hidden="true" />
          <span>Explorar catálogo da loja</span>
        </button>
      </section>
    </aside>
  );
}
