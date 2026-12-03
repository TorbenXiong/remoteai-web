import { createI18n } from '@remoteai/i18n';
import { resources } from '@remoteai/i18n/desktop';
import type { Language } from '../../../../shared/localization/browserClient';
import type { CompanionPetTranslate } from '../../../../shared/companionPet/types';

let engine: ReturnType<typeof createI18n> | undefined;

export function petText(language: Language,
  key: Parameters<CompanionPetTranslate>[0] | 'companionPet.taskOnDevice' | 'settings.sections.pets.title',
  values?: Record<string, string | number>) {
  engine ??= createI18n({ locale: language, resources });
  return engine.text(key, values, language);
}
