import { describe, expect, it } from 'vitest';
import type { UserProgress } from '../../types/question';
import { calculateAttemptResult } from '../progressLogic';

const completed: UserProgress = {
    uid: 'u', questionId: 'q', status: 'completed', score: 30, stars: 3, attempts: 1,
    bestTimeSeconds: 10, lastAttemptAt: new Date(), userAnswer: 'print(1)',
};

describe('calculateAttemptResult ao refazer uma questão concluída', () => {
    it('errar não apaga a conclusão, os pontos, as estrelas nem a resposta', () => {
        const { newProgress, additionalScore } = calculateAttemptResult('u', 'q', completed, false, 0);
        expect(newProgress).toMatchObject({ status: 'completed', score: 30, stars: 3, attempts: 2, userAnswer: 'print(1)' });
        expect(additionalScore).toBe(0);
    });

    it('acertar de novo não dá pontos extras', () => {
        expect(calculateAttemptResult('u', 'q', completed, true, 60).additionalScore).toBe(0);
    });

    it('errar uma questão nova continua deixando em progresso', () => {
        expect(calculateAttemptResult('u', 'q', undefined, false).newProgress.status).toBe('in_progress');
    });
});
