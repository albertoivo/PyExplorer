import { useState, useEffect, useCallback, useMemo } from 'react';
import i18next from 'i18next';
import { useTranslation } from 'react-i18next';
import type { LocalizedQuestionDocument, QuestionDocument, World } from '../types/question';
import { fetchAllLocalizedQuestions, autoSyncQuestions } from '../firebase/questionsService';
import { resolveQuestion } from '../data/questions/localize';

/**
 * Hook para gerenciar questões do Firestore
 * Sincroniza automaticamente questões novas e carrega do Firestore
 */
export function useQuestionsFirestore() {
    const { i18n } = useTranslation('common');
    const [localizedQuestions, setLocalizedQuestions] = useState<LocalizedQuestionDocument[]>([]);
    const questions = useMemo(
        () => localizedQuestions.map(q => resolveQuestion(q, i18n.language)),
        [localizedQuestions, i18n.language]
    );
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [source, setSource] = useState<'firestore' | 'local' | 'loading'>('loading');
    const [syncStatus, setSyncStatus] = useState<string | null>(null);

    /**
     * Carrega todas as questões (com auto-sync)
     */
    const loadQuestions = useCallback(async (doSync: boolean = false) => {
        setLoading(true);
        setError(null);

        try {
            // Auto-sync em segundo plano: as questões locais têm precedência, então o jogo não
            // precisa esperar. Sem conexão, a gravação do Firestore fica pendente para sempre.
            if (doSync) {
                setSyncStatus('Sincronizando...');
                void autoSyncQuestions().then(syncResult => {
                    setSyncStatus(syncResult.synced ? `✅ ${syncResult.message}` : null);
                });
            }

            const data = await fetchAllLocalizedQuestions();
            setLocalizedQuestions(data);
            setSource(data.length > 0 ? 'firestore' : 'local');
        } catch (err) {
            const message = err instanceof Error ? err.message : i18next.t('errors.loadQuestions', { ns: 'common', defaultValue: 'Erro ao carregar questões' });
            setError(message);
            console.error('Erro ao carregar questões:', err);
        } finally {
            setLoading(false);
        }
        // Sem depender do idioma: trocá-lo não recarrega nem sincroniza as questões de novo
    }, []);

    /**
     * Força re-sincronização
     */
    const resync = useCallback(async () => {
        await loadQuestions(true);
    }, [loadQuestions]);

    // Carrega questões na montagem do componente (com auto-sync)
    useEffect(() => {
        const initializeQuestions = async () => {
            await loadQuestions(true);
        };
        initializeQuestions();
    }, [loadQuestions]);

    /**
     * Agrupa questões por mundo
     */
    const questionsByWorld = useMemo(() => {
        const groups = new Map<World, QuestionDocument[]>();

        for (const question of questions) {
            const worldQuestions = groups.get(question.world) || [];
            worldQuestions.push(question);
            groups.set(question.world, worldQuestions);
        }

        return groups;
    }, [questions]);

    /**
     * Filtra questões por mundo
     * ⚡ O(1) lookup using cached map
     */
    const getQuestionsByWorld = useCallback((world: World): QuestionDocument[] => {
        return questionsByWorld.get(world) || [];
    }, [questionsByWorld]);

    /**
     * Lista de mundos disponíveis
     */
    const availableWorlds = useMemo(() => {
        return Array.from(new Set(questions.map(q => q.world)));
    }, [questions]);

    return {
        questions,
        loading,
        error,
        source,
        questionsByWorld,
        availableWorlds,
        getQuestionsByWorld,
        reload: loadQuestions,
        syncStatus,
        resync,
    };
}
