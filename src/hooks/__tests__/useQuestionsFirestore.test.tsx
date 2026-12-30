import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useQuestionsFirestore } from '../useQuestionsFirestore';
import { fetchAllLocalizedQuestions, autoSyncQuestions } from '../../firebase/questionsService';
import type { LocalizedQuestionDocument } from '../../types/question';
import i18n from '../../i18n';

vi.mock('../../firebase/questionsService', () => ({
    fetchAllLocalizedQuestions: vi.fn(),
    autoSyncQuestions: vi.fn(),
}));

const question = {
    id: 'q1',
    world: 'loops',
    title: { pt: 'Olá', en: 'Hello' },
} as unknown as LocalizedQuestionDocument;

describe('useQuestionsFirestore', () => {
    beforeEach(async () => {
        vi.clearAllMocks();
        await i18n.changeLanguage('pt');
        vi.mocked(fetchAllLocalizedQuestions).mockResolvedValue([question]);
    });

    it('loads the questions even when the sync never finishes (no connection)', async () => {
        vi.mocked(autoSyncQuestions).mockReturnValue(new Promise(() => {}));

        const { result } = renderHook(() => useQuestionsFirestore());

        await waitFor(() => expect(result.current.loading).toBe(false));
        expect(result.current.questions).toHaveLength(1);
    });

    it('translates the questions on language change without loading them again', async () => {
        vi.mocked(autoSyncQuestions).mockResolvedValue({ synced: false, count: 0, message: '' });

        const { result } = renderHook(() => useQuestionsFirestore());
        await waitFor(() => expect(result.current.questions[0]?.title).toBe('Olá'));

        await act(async () => {
            await i18n.changeLanguage('en');
        });

        expect(result.current.questions[0].title).toBe('Hello');
        expect(fetchAllLocalizedQuestions).toHaveBeenCalledTimes(1);
        expect(autoSyncQuestions).toHaveBeenCalledTimes(1);
    });
});
