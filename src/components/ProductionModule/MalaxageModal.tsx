import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Cog,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  Settings as SettingsIcon,
} from 'lucide-react';
import {
  AssignMalaxeurResult,
  MalaxeurAssignment,
  OliveReception,
} from '../../types/production';
import { MalaxeurConfigItem } from '../../types/stock';
import { Language, tr, isRtlLang, formatNumberLocalized } from '../../lib/i18n';
import {
  DEFAULT_MALAXEURS,
  findActiveMalaxeurConflict,
  getMalaxeurConflictMessage,
} from '../../lib/triturationWorkflow';

interface MalaxageModalProps {
  reception: OliveReception;
  activeAssignments: MalaxeurAssignment[];
  configuredMalaxeurs?: MalaxeurConfigItem[];
  lang: Language;
  onClose: () => void;
  onOpenSettingsMalaxeurs?: () => void;
  onAssignMalaxeur: (params: {
    receptionId: string;
    malaxeurNumber: number;
    releaseExisting: boolean;
    notes?: string;
  }) => Promise<AssignMalaxeurResult>;
  onAssignedSuccess?: () => void;
}

export const MalaxageModal: React.FC<MalaxageModalProps> = ({
  reception,
  activeAssignments,
  configuredMalaxeurs,
  lang,
  onClose,
  onOpenSettingsMalaxeurs,
  onAssignMalaxeur,
  onAssignedSuccess,
}) => {
  const isRtl = isRtlLang(lang);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittingNumber, setSubmittingNumber] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<{
    malaxeurNumber: number;
    malaxeurName?: string;
    existingClientName: string;
    existingTicket: string;
  } | null>(null);
  const submitLockRef = useRef<boolean>(false);

  const malaxeurs = (
    Array.isArray(configuredMalaxeurs) ? configuredMalaxeurs : DEFAULT_MALAXEURS
  )
    .slice()
    .sort((a, b) => a.number - b.number);

  useEffect(() => {
    setNotes('');
    setErrorMsg(null);
    setConflictPrompt(null);
    setSubmittingNumber(null);
    submitLockRef.current = false;
  }, [reception.id]);

  const activeByNumber = new Map<number, MalaxeurAssignment>();
  for (const a of activeAssignments || []) {
    if (a.status === 'ACTIVE') {
      activeByNumber.set(Number(a.malaxeur_number), a);
    }
  }

  const configuredNumbersSet = new Set(malaxeurs.map((m) => Number(m.number)));
  const extraOccupied = [...(activeAssignments || [])]
    .filter((a) => a.status === 'ACTIVE' && !configuredNumbersSet.has(Number(a.malaxeur_number)))
    .sort((a, b) => a.malaxeur_number - b.malaxeur_number);

  const getCustomName = (num: number): string | undefined => {
    const item = malaxeurs.find((m) => Number(m.number) === Number(num));
    if (!item) return undefined;
    const trimmed = item.name.trim();
    if (!trimmed || trimmed.toLowerCase() === `malaxeur ${num}`.toLowerCase()) {
      return undefined;
    }
    return trimmed;
  };

  const executeAssignment = async (malaxeurNumber: number, releaseExisting: boolean) => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setIsSubmitting(true);
    setSubmittingNumber(malaxeurNumber);
    setErrorMsg(null);

    try {
      const result = await onAssignMalaxeur({
        receptionId: reception.id,
        malaxeurNumber,
        releaseExisting,
        notes: notes.trim() || undefined,
      });

      if (result.conflict) {
        setConflictPrompt({
          malaxeurNumber,
          malaxeurName: getCustomName(malaxeurNumber),
          existingClientName:
            result.existing_party_name ||
            result.existing_assignment?.party_name ||
            tr(lang, 'Client', 'حريف'),
          existingTicket:
            result.existing_reception_ticket ||
            result.existing_assignment?.reception_ticket ||
            '',
        });
        return;
      }

      onAssignedSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          tr(
            lang,
            "Erreur lors de l'affectation du malaxeur.",
            'تعذّر تعيين المعلف، يرجى المحاولة مجدداً.'
          )
      );
      setConflictPrompt(null);
    } finally {
      setIsSubmitting(false);
      setSubmittingNumber(null);
      submitLockRef.current = false;
    }
  };

  const handleSelectMalaxeurBox = async (malaxeurNumber: number) => {
    if (submitLockRef.current || isSubmitting) return;
    setErrorMsg(null);

    const localConflict = findActiveMalaxeurConflict(
      activeAssignments,
      malaxeurNumber,
      reception.id
    );
    if (localConflict) {
      setConflictPrompt({
        malaxeurNumber,
        malaxeurName: getCustomName(malaxeurNumber),
        existingClientName: localConflict.party_name,
        existingTicket: localConflict.reception_ticket,
      });
      return;
    }

    await executeAssignment(malaxeurNumber, false);
  };

  const handleDeclineConflict = () => {
    setConflictPrompt(null);
    setErrorMsg(
      tr(
        lang,
        'Le malaxeur reste occupé par le client précédent. Veuillez choisir un autre malaxeur disponible ou patienter.',
        'المعلف لا يزال مستعملاً. يرجى اختيار معلف آخر متاح أو الانتظار حتى تخرج العجينة.'
      )
    );
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 erp-fade-enter"
    >
      <div className="erp-glass-surface rounded-t-3xl sm:rounded-3xl max-w-xl w-full overflow-hidden flex flex-col max-h-[92dvh] erp-sheet-enter">
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#1c1730]/95 shrink-0">
          <span className="w-10 h-1 rounded-full bg-white/25" />
        </div>
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#1c1730]/95 text-white border-b border-violet-300/12 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
              <Cog className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-extrabold text-sm sm:text-base truncate">
                {tr(lang, 'Malaxage — Choisir un Malaxeur', 'توجيه العجينة — اختيار المعلف')}
              </h2>
              <p className="text-[11px] text-violet-300/75 font-mono truncate">
                {reception.ticket_number} · {formatNumberLocalized(Number(reception.net_weight_kg), lang)}{' '}
                {tr(lang, 'KG', 'كغ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-9 h-9 shrink-0 flex items-center justify-center hover:bg-white/10 rounded-xl text-violet-300/70 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-6 overflow-y-auto flex-1 space-y-4">
          {/* Client + Reception Card */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#141022]/80 border border-violet-300/15 text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-violet-300/65 font-bold">
                {tr(lang, 'Client / Producteur', 'العميل / الفلاح')}
              </span>
              <span className="font-extrabold text-white text-sm block mt-0.5 truncate">
                {reception.party_name}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-violet-300/65 font-bold">
                {tr(lang, 'N° Réception / Bon', 'رقم الوصل / البون')}
              </span>
              <span className="font-mono font-bold text-amber-200 text-sm block mt-0.5">
                {reception.ticket_number}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-100 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Conflict Confirmation View */}
          {conflictPrompt ? (
            <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/35 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-200 uppercase tracking-wider">
                    {tr(
                      lang,
                      'Malaxeur N° {num} actuellement occupé',
                      'المعلف رقم {num} مشغول حالياً',
                      { num: conflictPrompt.malaxeurNumber }
                    )}
                    {conflictPrompt.malaxeurName ? ` · ${conflictPrompt.malaxeurName}` : ''}
                  </div>
                  <p className="text-sm font-bold text-white leading-relaxed">
                    {getMalaxeurConflictMessage(conflictPrompt.existingClientName, lang)}
                  </p>
                  {conflictPrompt.existingTicket && (
                    <p className="text-[11px] font-mono text-amber-200/80">
                      {tr(lang, 'Bon actuel :', 'وصل العميل الحالي:')} {conflictPrompt.existingTicket}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-amber-400/20">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleDeclineConflict}
                  className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/25 text-xs font-bold text-white cursor-pointer disabled:opacity-50 min-h-[42px]"
                >
                  {tr(lang, 'Non (Encore occupé)', 'لا (المعلف لا يزال مستعملاً)')}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => executeAssignment(conflictPrompt.malaxeurNumber, true)}
                  className="px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[42px]"
                >
                  {isSubmitting ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>{tr(lang, 'Oui (La pâte est sortie)', 'نعم (خرجت العجينة)')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-violet-100">
                  {tr(
                    lang,
                    'Cliquez sur le malaxeur pour affecter immédiatement *',
                    'انقر على المعلف لتسجيل العجينة فيه مباشرة *'
                  )}
                </label>
                {onOpenSettingsMalaxeurs && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      onClose();
                      onOpenSettingsMalaxeurs();
                    }}
                    className="text-[11px] font-semibold text-amber-200 hover:text-amber-100 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <SettingsIcon className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'Gérer', 'إدارة')}</span>
                  </button>
                )}
              </div>

              {malaxeurs.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {malaxeurs.map((item) => {
                    const activeAssign = activeByNumber.get(Number(item.number));
                    const isOccupiedByOther =
                      Boolean(activeAssign) && activeAssign?.reception_id !== reception.id;
                    const isAssignedToCurrent =
                      Boolean(activeAssign) && activeAssign?.reception_id === reception.id;
                    const isSpinning = submittingNumber === item.number && isSubmitting;

                    return (
                      <button
                        key={item.number}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleSelectMalaxeurBox(item.number)}
                        className={`group relative min-h-[100px] p-3.5 rounded-2xl border text-start flex flex-col justify-between gap-2 transition-all cursor-pointer disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                          isOccupiedByOther
                            ? 'bg-amber-500/12 hover:bg-amber-500/20 border-amber-400/40'
                            : isAssignedToCurrent
                              ? 'bg-sky-500/20 hover:bg-sky-500/25 border-sky-400/50'
                              : 'bg-[#141022]/90 hover:bg-violet-600/25 border-violet-300/25 hover:border-violet-400/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5 w-full">
                          <span className="font-mono tabular-nums text-2xl font-black text-white leading-none">
                            {item.number}
                          </span>

                          {isSpinning ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-violet-200">
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            </span>
                          ) : isOccupiedByOther ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-200">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>{tr(lang, 'Occupé', 'مشغول')}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isAssignedToCurrent
                                  ? tr(lang, 'Actuel', 'الحالي')
                                  : tr(lang, 'Libre', 'متاح')}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="space-y-0.5 w-full min-w-0">
                          <div className="text-xs font-extrabold text-amber-200 truncate">
                            {item.name}
                          </div>
                          {isOccupiedByOther && activeAssign && (
                            <div className="text-[11px] font-semibold text-white/85 truncate">
                              {activeAssign.party_name}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-[#141022]/85 border border-dashed border-violet-300/25 text-center space-y-3">
                  <p className="text-xs text-violet-200/80">
                    {tr(
                      lang,
                      'Aucun malaxeur configuré. Veuillez ajouter vos malaxeurs dans Paramètres > Malaxeurs.',
                      'لا توجد معالف مهيأة. يرجى إضافة المعالف في الإعدادات > المعالف.'
                    )}
                  </p>
                  {onOpenSettingsMalaxeurs && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettingsMalaxeurs();
                      }}
                      className="px-4 py-2 erp-pill-cta text-white rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <SettingsIcon className="w-3.5 h-3.5" />
                      <span>{tr(lang, 'Configurer dans Paramètres', 'إعداد المعالف')}</span>
                    </button>
                  )}
                </div>
              )}

              {extraOccupied.length > 0 && (
                <div className="p-3 rounded-xl bg-white/[0.04] border border-violet-300/12 space-y-1.5">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-violet-300/70">
                    {tr(lang, 'Autres malaxeurs actuellement occupés :', 'معالف أخرى مستعملة حالياً:')}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {extraOccupied.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => handleSelectMalaxeurBox(Number(a.malaxeur_number))}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/25 text-amber-200 font-semibold cursor-pointer"
                      >
                        N° {a.malaxeur_number} · {a.party_name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-violet-200/80 mb-1">
                  {tr(lang, 'Observations (optionnel)', 'ملاحظات (اختياري)')}
                </label>
                <input
                  type="text"
                  disabled={isSubmitting}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={tr(lang, 'Ex: Début du malaxage...', 'مثال: بداية العجن...')}
                  className="w-full p-2.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white placeholder-violet-300/40"
                />
              </div>

              <div className="flex items-center justify-end pt-3 border-t border-violet-300/12">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 border border-violet-300/20 hover:bg-white/[0.08] text-violet-100 rounded-full text-xs font-semibold cursor-pointer min-h-[42px]"
                >
                  {tr(lang, 'Annuler', 'إلغاء')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
