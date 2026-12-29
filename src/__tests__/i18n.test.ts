import { describe, it, expect } from 'vitest';
import i18n, { AVAILABLE_LANGUAGES, DEFAULT_LANGUAGE, supportedLanguages, languageNames, languageFlags } from '../i18n';
import type { SupportedLanguage } from '../i18n';
import {
    ACHIEVEMENTS,
    LEVELS,
    POWERUPS,
    SHOP_ITEMS,
    DAILY_MISSIONS,
    WEEKLY_MISSIONS,
    ENDGAME_MISSIONS,
} from '../data/gamificationData';

// Import all translation files dynamically to verify
const localeModules = import.meta.glob<{ default: Record<string, unknown> }>(
    '../i18n/locales/*/*.json',
    { eager: true }
);

const questionTranslationModules = import.meta.glob<{ default: Record<string, unknown> }>(
    '../data/questions/i18n/*/*.json',
    { eager: true }
);

function getNestedKeys(obj: Record<string, unknown>, prefix = ''): string[] {
    let keys: string[] = [];
    for (const [key, value] of Object.entries(obj)) {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            keys = keys.concat(getNestedKeys(value as Record<string, unknown>, fullKey));
        } else {
            keys.push(fullKey);
        }
    }
    return keys;
}

function extractVariables(text: string): string[] {
    const matches = text.match(/\{\{([^}]+)\}\}/g);
    if (!matches) return [];
    return matches.map(m => m.replace(/[{}]/g, '').trim()).sort();
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    const parts = path.split('.');
    let current: unknown = obj;
    for (const part of parts) {
        if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
            current = (current as Record<string, unknown>)[part];
        } else {
            return undefined;
        }
    }
    return current;
}

describe('i18n State of the Art Architecture & Translations', () => {
    const requiredNamespaces = [
        'common',
        'home',
        'auth',
        'about',
        'learn',
        'game',
        'gamification',
        'worlds',
        'notFound',
        'articles',
    ];

    const targetLanguages: SupportedLanguage[] = ['pt', 'en', 'es', 'hi'];

    it('should have all target languages in AVAILABLE_LANGUAGES and supportedLanguages', () => {
        expect(supportedLanguages).toEqual(expect.arrayContaining(targetLanguages));
        expect(AVAILABLE_LANGUAGES.map(l => l.code)).toEqual(expect.arrayContaining(targetLanguages));
    });

    it('should have default language set to "pt"', () => {
        expect(DEFAULT_LANGUAGE).toBe('pt');
    });

    it('should provide complete metadata for all languages (code, nativeName, flag, dir)', () => {
        AVAILABLE_LANGUAGES.forEach(lang => {
            expect(lang.code).toBeTruthy();
            expect(lang.name).toBeTruthy();
            expect(lang.nativeName).toBeTruthy();
            expect(lang.flag).toBeTruthy();
            expect(['ltr', 'rtl']).toContain(lang.dir);
            expect(languageNames[lang.code]).toBe(lang.nativeName);
            expect(languageFlags[lang.code]).toBe(lang.flag);
        });
    });

    it('should load all required namespaces for all supported languages', () => {
        const loadedLanguages = new Set<string>();
        const loadedNamespacesByLang: Record<string, Set<string>> = {};

        for (const path of Object.keys(localeModules)) {
            const match = path.match(/locales\/([^/]+)\/([^/]+)\.json$/);
            if (match) {
                const [, lang, ns] = match;
                loadedLanguages.add(lang);
                if (!loadedNamespacesByLang[lang]) {
                    loadedNamespacesByLang[lang] = new Set();
                }
                loadedNamespacesByLang[lang].add(ns);
            }
        }

        for (const lang of targetLanguages) {
            expect(loadedLanguages.has(lang)).toBe(true);
            for (const ns of requiredNamespaces) {
                expect(loadedNamespacesByLang[lang]?.has(ns)).toBe(true);
            }
        }
    });

    it('should have 100% key parity across all languages compared to PT (base)', () => {
        for (const ns of requiredNamespaces) {
            const ptModule = localeModules[`../i18n/locales/pt/${ns}.json`]?.default;
            expect(ptModule).toBeDefined();

            const ptKeys = getNestedKeys(ptModule).sort();

            for (const lang of ['en', 'es', 'hi'] as const) {
                const targetModule = localeModules[`../i18n/locales/${lang}/${ns}.json`]?.default;
                expect(targetModule).toBeDefined();

                const targetKeys = getNestedKeys(targetModule).sort();

                const missingInTarget = ptKeys.filter(k => !targetKeys.includes(k));
                const extraInTarget = targetKeys.filter(k => !ptKeys.includes(k));

                expect(missingInTarget, `Missing keys in [${lang}/${ns}.json]`).toEqual([]);
                expect(extraInTarget, `Unexpected extra keys in [${lang}/${ns}.json]`).toEqual([]);
                expect(targetKeys.length).toBe(ptKeys.length);
            }
        }
    });

    it('should have 100% interpolation variable parity across all languages', () => {
        for (const ns of requiredNamespaces) {
            const ptModule = localeModules[`../i18n/locales/pt/${ns}.json`]?.default;
            const ptKeys = getNestedKeys(ptModule);

            for (const key of ptKeys) {
                const ptVal = getNestedValue(ptModule, key);
                if (typeof ptVal === 'string') {
                    const ptVars = extractVariables(ptVal);

                    if (ptVars.length > 0) {
                        for (const lang of ['en', 'es', 'hi'] as const) {
                            const targetModule = localeModules[`../i18n/locales/${lang}/${ns}.json`]?.default;
                            const targetVal = getNestedValue(targetModule, key);

                            expect(typeof targetVal).toBe('string');
                            const targetVars = extractVariables(targetVal as string);

                            expect(
                                targetVars,
                                `Variable mismatch in [${lang}/${ns}.json] at key "${key}"`
                            ).toEqual(ptVars);
                        }
                    }
                }
            }
        }
    });

    it('should have no empty translation strings in any language', () => {
        for (const [path, mod] of Object.entries(localeModules)) {
            const keys = getNestedKeys(mod.default);
            for (const key of keys) {
                const val = getNestedValue(mod.default, key);
                if (typeof val === 'string') {
                    expect(val.trim().length, `Empty string at "${key}" in ${path}`).toBeGreaterThan(0);
                }
            }
        }
    });

    it('i18next instance should be initialized and capable of switching languages', async () => {
        await i18n.changeLanguage('en');
        expect(i18n.language).toMatch(/^en/);
        expect(i18n.t('common:nav.home')).toBe('Home');

        await i18n.changeLanguage('es');
        expect(i18n.language).toMatch(/^es/);
        expect(i18n.t('common:nav.home')).toBe('Inicio');

        await i18n.changeLanguage('hi');
        expect(i18n.language).toMatch(/^hi/);
        expect(i18n.t('common:nav.home')).toBe('होम');

        await i18n.changeLanguage('pt');
        expect(i18n.language).toMatch(/^pt/);
        expect(i18n.t('common:nav.home')).toBe('Início');
    });

    it('should never translate "Python" to incorrect variants (piton, pitón, अजगर)', () => {
        const forbiddenTerms = [/\bpit[oó]n\b/i, /अजगर/];

        for (const [path, mod] of Object.entries(localeModules)) {
            const rawContent = JSON.stringify(mod.default);
            for (const pattern of forbiddenTerms) {
                expect(
                    pattern.test(rawContent),
                    `Found forbidden translation matching ${pattern} in ${path}`
                ).toBe(false);
            }
        }
    });

    it('should never translate "Scratch" to incorrect literal translations (rasca, खरोंच)', () => {
        const forbiddenTerms = [/\brasca\b/i, /खरोंच/];

        for (const [path, mod] of Object.entries(localeModules)) {
            const rawContent = JSON.stringify(mod.default);
            for (const pattern of forbiddenTerms) {
                expect(
                    pattern.test(rawContent),
                    `Found forbidden Scratch translation matching ${pattern} in ${path}`
                ).toBe(false);
            }
        }
    });

    it('should only use valid code fences in markdown content', () => {
        const validFences = new Set(['```python', '```java', '```']);

        for (const [path, mod] of Object.entries(localeModules)) {
            const rawContent = JSON.stringify(mod.default);
            const matches = rawContent.match(/```[^\n\\]*/g) || [];
            for (const fence of matches) {
                expect(
                    validFences.has(fence),
                    `Invalid markdown code fence "${fence}" found in ${path}`
                ).toBe(true);
            }
        }
    });

    it('should not contain known brand, technical, or Hindi mistranslations in any locale or question translation', () => {
        const forbiddenTerms = [
            /\bpit[oó]n\b/i,
            /अजगर/,
            /\brasca\b/i,
            /खरोंच/,
            /पाइएक्सप्लोरर/,
            /पाइथॉन/,
            /मास्टर पाय(?![थ])/,
            /पाय ड्रैगन/,
            /लकीर/,
            /हेरफेर/,
            /दाखिल करना/,
            /घुंघराले ब्रेसिज़/,
            /घुंघराले ब्रैकेट/,
            /Xतरनाक/,
            /समीकरन/,
            /सावभान/,
            /वैर्ल्यू/,
            /घर वापस जाओ/,
            /PyExplorer की तरह\?/,
            /100% स्वतंत्र/,
        ];

        const allModules = { ...localeModules, ...questionTranslationModules };
        for (const [path, mod] of Object.entries(allModules)) {
            const rawContent = JSON.stringify(mod.default);
            for (const pattern of forbiddenTerms) {
                expect(
                    pattern.test(rawContent),
                    `Found forbidden translation matching ${pattern} in ${path}`
                ).toBe(false);
            }
            if (path.includes('/en/')) {
                expect(
                    rawContent.includes('means \\"se\\" in Portuguese'),
                    `Found Portuguese calque in ${path}`
                ).toBe(false);
            }
        }
    });

    it('should have gamification translations for every runtime achievement, level, power-up, shop item, and mission', () => {
        const ptGamification = localeModules['../i18n/locales/pt/gamification.json']?.default as Record<string, unknown>;
        expect(ptGamification).toBeDefined();

        const achievementItems = ptGamification.achievements && (ptGamification.achievements as Record<string, unknown>).items as Record<string, unknown>;
        for (const achievement of ACHIEVEMENTS) {
            expect(achievementItems?.[achievement.id], `Missing achievement translation: ${achievement.id}`).toBeDefined();
        }

        const levels = ptGamification.levels as Record<string, unknown>;
        for (const level of LEVELS) {
            expect(levels?.[String(level.level)], `Missing level translation: ${level.level}`).toBeDefined();
        }

        const powerups = ptGamification.powerups as Record<string, unknown>;
        for (const powerup of POWERUPS) {
            expect(powerups?.[powerup.id], `Missing powerup translation: ${powerup.id}`).toBeDefined();
        }

        const shopItems = ptGamification.shopItems as Record<string, unknown>;
        for (const item of SHOP_ITEMS) {
            expect(shopItems?.[item.id], `Missing shop item translation: ${item.id}`).toBeDefined();
        }

        const missionItems = ptGamification.missions && (ptGamification.missions as Record<string, unknown>).items as Record<string, unknown>;
        for (const mission of [...DAILY_MISSIONS, ...WEEKLY_MISSIONS, ...ENDGAME_MISSIONS]) {
            expect(mission.translationKey, `Missing translationKey on mission: ${mission.title}`).toBeTruthy();
            expect(missionItems?.[mission.translationKey!], `Missing mission translation: ${mission.translationKey}`).toBeDefined();
        }
    });
});
