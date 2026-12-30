import { collection, doc, setDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db } from './firebaseConfig';
import i18n from 'i18next';
import { COMPLETE_QUESTIONS } from '../data/completeQuestions';
import { resolveQuestion, toLocalizedQuestion } from '../data/questions/localize';
import type { LocalizedQuestionDocument, QuestionDocument, TestCase } from '../types/question';

const QUESTIONS_COLLECTION = 'questions';

/** Questões canônicas (código local) já com todas as traduções embutidas — formato do Firestore. */
const ALL_QUESTIONS: LocalizedQuestionDocument[] = COMPLETE_QUESTIONS.map(toLocalizedQuestion);

/**
 * Sanitiza dados para o Firestore (converte nested arrays para JSON strings)
 * O Firestore não suporta arrays aninhados, então serializamos os inputs complexos
 */
function sanitizeForFirestore(question: LocalizedQuestionDocument): Record<string, unknown> {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, ...data } = question;

    // Se tem testes, serializa inputs que são arrays
    if (data.tests && Array.isArray(data.tests)) {
        data.tests = data.tests.map(test => ({
            ...test,
            // Serializa input se for array (para evitar nested arrays)
            input: Array.isArray(test.input) ? JSON.stringify(test.input) : test.input,
            inputSerialized: Array.isArray(test.input),
        }));
    }

    // O Firestore recusa o lote inteiro se houver um campo undefined (ex.: bossMetadata fora dos chefes)
    return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
}

/**
 * Desserializa dados vindos do Firestore
 */
function deserializeFromFirestore(data: Record<string, unknown>, id: string): LocalizedQuestionDocument {
    const question = { ...data, id } as LocalizedQuestionDocument;

    // Desserializa inputs que foram serializados (ou que estão em formato JSON)
    if (question.tests && Array.isArray(question.tests)) {
        question.tests = question.tests.map((test: TestCase & { inputSerialized?: boolean }) => {
            let input = test.input;
            if (typeof input === 'string') {
                const trimmed = input.trim();
                if (test.inputSerialized || (trimmed.startsWith('[') && trimmed.endsWith(']')) || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
                    try {
                        input = JSON.parse(input);
                    } catch {
                        // Mantém original se falhar
                    }
                }
            }
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            const { inputSerialized, ...rest } = test;
            return { ...rest, input };
        });
    }

    return question;
}

/**
 * Sincroniza automaticamente as questões se houver diferenças
 * Compara a quantidade e IDs das questões locais vs Firestore
 */
export async function autoSyncQuestions(): Promise<{ synced: boolean; count: number; message: string }> {
    try {
        const localCount = ALL_QUESTIONS.length;
        const localIds = new Set(ALL_QUESTIONS.map(q => q.id));

        // Busca questões existentes
        const existingDocs = await getDocs(collection(db, QUESTIONS_COLLECTION));


        // Questões que precisam ser removidas (estão no Firestore mas não no código)
        const toRemove = existingDocs.docs.filter(d => !localIds.has(d.id));

        // Simplificação: Sempre atualiza TODAS as questões locais para garantir que mudanças de conteúdo
        // sejam refletidas (ex: mudança no enunciado ou testes).
        // Isso cobre tanto ADIÇÃO quanto ATUALIZAÇÃO.
        const toUpsert = ALL_QUESTIONS;

        // Usa batch para operações em lote (limite de 500 por batch)
        const BATCH_SIZE = 450; // Margem de segurança

        // Processa upserts em batches
        for (let i = 0; i < toUpsert.length; i += BATCH_SIZE) {
            const batch = writeBatch(db);
            const chunk = toUpsert.slice(i, i + BATCH_SIZE);

            for (const question of chunk) {
                const docRef = doc(db, QUESTIONS_COLLECTION, question.id);
                const sanitizedData = sanitizeForFirestore(question);
                batch.set(docRef, sanitizedData); // Sobrescreve dados
            }

            await batch.commit();
        }

        // Remove questões obsoletas
        for (let i = 0; i < toRemove.length; i += BATCH_SIZE) {
            const batch = writeBatch(db);
            const chunk = toRemove.slice(i, i + BATCH_SIZE);

            for (const docSnap of chunk) {
                batch.delete(doc(db, QUESTIONS_COLLECTION, docSnap.id));
            }

            await batch.commit();
        }

        const message = `Sincronizado: ${toUpsert.length} atualizadas/verificadas, ${toRemove.length > 0 ? `-${toRemove.length} removidas` : ''}`.trim();

        return { synced: true, count: localCount, message };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';

        // Se for erro de permissão, silencia - usuário não é admin e isso é esperado
        if (errorMessage.includes('permission') || errorMessage.includes('Permission')) {
            return { synced: false, count: ALL_QUESTIONS.length, message: 'Usando questões locais' };
        }

        console.error('❌ Erro ao sincronizar:', errorMessage);
        return { synced: false, count: 0, message: `Erro: ${errorMessage}` };
    }
}

/**
 * Popula o Firestore com as questões (primeira vez)
 * Se já existem questões, usa autoSync para atualizar
 */
export async function seedQuestions(): Promise<{ success: boolean; count: number; error?: string }> {
    try {
        // Usa o auto-sync ao invés da lógica antiga
        const result = await autoSyncQuestions();
        return { success: true, count: result.count };
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Erro desconhecido';
        console.error('❌ Erro ao popular Firestore:', message);
        return { success: false, count: 0, error: message };
    }
}

/**
 * Busca todas as questões do Firestore
 * Retorna as questões mock como fallback se houver erro
 */
export async function fetchAllQuestions(language: string = i18n.language): Promise<QuestionDocument[]> {
    const localized = await fetchAllLocalizedQuestions();
    return localized.map(q => resolveQuestion(q, language));
}

/**
 * Busca as questões no formato persistido (todas as traduções), sem resolver idioma.
 * Permite trocar de idioma sem refazer a requisição.
 */
export async function fetchAllLocalizedQuestions(): Promise<LocalizedQuestionDocument[]> {
    try {
        const querySnapshot = await getDocs(collection(db, QUESTIONS_COLLECTION));

        if (querySnapshot.empty) {
            return ALL_QUESTIONS;
        }

        const firestoreQuestions = querySnapshot.docs.map(docSnap =>
            deserializeFromFirestore(docSnap.data(), docSnap.id)
        );

        // As questões no código local (ALL_QUESTIONS) são a fonte de verdade canônica do jogo.
        // As questões locais sempre têm precedência para garantir que atualizações e correções no código
        // entrem em vigor imediatamente no cliente.
        const localMap = new Map(ALL_QUESTIONS.map(q => [q.id, q]));

        // Adiciona quaisquer questões extras criadas dinamicamente no Firestore que não existam no código local
        const extraFirestoreQuestions = firestoreQuestions.filter(q => !localMap.has(q.id));

        return [...ALL_QUESTIONS, ...extraFirestoreQuestions];
    } catch (error) {
        console.warn('Erro ao buscar questões do Firestore, usando fallback local:', error);
        return ALL_QUESTIONS;
    }
}

/**
 * Atualiza uma questão existente no Firestore
 */
// fallow-ignore-next-line unused-export
export async function updateQuestion(question: LocalizedQuestionDocument): Promise<void> {
    const docRef = doc(db, QUESTIONS_COLLECTION, question.id);
    const sanitizedData = sanitizeForFirestore(question);
    await setDoc(docRef, sanitizedData, { merge: true });
}

/**
 * Adiciona uma nova questão ao Firestore
 */
// fallow-ignore-next-line unused-export
export async function addQuestion(question: LocalizedQuestionDocument): Promise<void> {
    const docRef = doc(db, QUESTIONS_COLLECTION, question.id);
    const sanitizedData = sanitizeForFirestore(question);
    await setDoc(docRef, sanitizedData);
}

/**
 * Força o re-seed (deleta tudo e insere de novo)
 * ⚠️ Use com cuidado! Isso apaga todas as questões existentes.
 */
export async function forceSeedQuestions(): Promise<{ success: boolean; count: number; error?: string }> {
    try {
        // Deleta todas as questões existentes primeiro
        const existingDocs = await getDocs(collection(db, QUESTIONS_COLLECTION));
        const deleteBatch = writeBatch(db);

        existingDocs.docs.forEach(docSnap => {
            deleteBatch.delete(doc(db, QUESTIONS_COLLECTION, docSnap.id));
        });

        await deleteBatch.commit();

        // Agora insere as novas
        const insertBatch = writeBatch(db);

        for (const question of ALL_QUESTIONS) {
            const docRef = doc(db, QUESTIONS_COLLECTION, question.id);
            const sanitizedData = sanitizeForFirestore(question);
            insertBatch.set(docRef, sanitizedData);
        }

        await insertBatch.commit();

        return { success: true, count: ALL_QUESTIONS.length };
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Erro desconhecido';
        console.error('❌ Erro ao popular Firestore:', message);
        return { success: false, count: 0, error: message };
    }
}

