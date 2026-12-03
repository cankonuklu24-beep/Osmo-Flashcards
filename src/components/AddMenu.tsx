import type { ReactNode } from 'react';
import { BookOpen, ChevronRight, ClipboardPaste, Globe, PenLine, Sparkles, X } from 'lucide-react';
import type { UiLanguage } from '../types/vocab';
import { t } from '../lib/i18n';

interface AddMenuProps {
  isOpen: boolean;
  uiLang: UiLanguage;
  onClose: () => void;
  onCreateDeck: (mode: 'write' | 'paste' | 'ai') => void;
  onBrowseDecks: () => void;
  onAllCourses: () => void;
}

/** "+ Add" sheet from the home screen: a bottom sheet on phones, a small dialog on bigger screens. */
export function AddMenu({ isOpen, uiLang, onClose, onCreateDeck, onBrowseDecks, onAllCourses }: AddMenuProps) {
  if (!isOpen) return null;

  const items: Array<{ icon: ReactNode; color: string; title: string; subtitle: string; onClick: () => void }> = [
    {
      icon: <Sparkles className="h-5 w-5" strokeWidth={2.5} />,
      color: '#E8A400',
      title: t(uiLang, 'Make a deck with AI', 'AI ile deste yap'),
      subtitle: t(uiLang, 'From a PDF, a photo of your notes, or text', 'PDF’ten, not fotoğrafından veya metinden'),
      onClick: () => onCreateDeck('ai'),
    },
    {
      icon: <PenLine className="h-5 w-5" strokeWidth={2.5} />,
      color: '#F2552C',
      title: t(uiLang, 'Make a deck', 'Deste oluştur'),
      subtitle: t(uiLang, 'Type your own cards, add pictures', 'Kendi kartlarını yaz, resim ekle'),
      onClick: () => onCreateDeck('write'),
    },
    {
      icon: <ClipboardPaste className="h-5 w-5" strokeWidth={2.5} />,
      color: '#2F9BFF',
      title: t(uiLang, 'Import from Quizlet or Anki', 'Quizlet veya Anki’den aktar'),
      subtitle: t(uiLang, 'Anki file (.apkg) or a pasted list', 'Anki dosyası (.apkg) veya yapıştırılan liste'),
      onClick: () => onCreateDeck('paste'),
    },
    {
      icon: <Globe className="h-5 w-5" strokeWidth={2.5} />,
      color: '#8E5CF7',
      title: t(uiLang, 'Get a deck from the community', 'Topluluktan deste al'),
      subtitle: t(uiLang, 'Exam decks like TYT, AYT, SAT and more', 'TYT, AYT, SAT gibi sınav desteleri'),
      onClick: onBrowseDecks,
    },
    {
      icon: <BookOpen className="h-5 w-5" strokeWidth={2.5} />,
      color: '#4CB71A',
      title: t(uiLang, 'Add a course', 'Kurs ekle'),
      subtitle: t(uiLang, 'All languages and levels', 'Tüm diller ve seviyeler'),
      onClick: onAllCourses,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-menu-title"
      onClick={onClose}
    >
      <div
        className="va-modal w-full max-w-md rounded-b-none p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:rounded-b-[inherit]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-600" aria-hidden="true" />
        <div className="mb-2 flex items-center justify-between">
          <h2 id="add-menu-title" className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
            {t(uiLang, 'Add', 'Ekle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(uiLang, 'Close', 'Kapat')}
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.title}>
              <button
                type="button"
                onClick={item.onClick}
                className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.18)]"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-slate-900 dark:text-slate-100">{item.title}</span>
                  <span className="block truncate text-sm text-slate-500">{item.subtitle}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
