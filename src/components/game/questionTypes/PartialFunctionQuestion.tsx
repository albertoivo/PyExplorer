import type { QuestionDocument } from '../../../types/question';
import PythonEditor from '../../editor/PythonEditor';
import { QuestionHeader } from './QuestionTypeShared';
import {
    beginCodeExecution,
    runCodeQuestionTests,
    useCodeQuestionRuntime,
} from './QuestionTypeRuntime';
import { useTranslation } from 'react-i18next';
import './QuestionTypes.css';

interface PartialFunctionQuestionProps {
    question: QuestionDocument;
    onAnswer: (isCorrect: boolean, code: string) => void;
    disabled?: boolean;
    showResult?: boolean;
}

/**
 * Componente para questões de completar parte de uma função
 */
export function PartialFunctionQuestion({
    question,
    onAnswer,
    disabled = false,
    showResult = false,
}: PartialFunctionQuestionProps) {
    const { t } = useTranslation('game');
    const {
        code,
        setCode,
        isRunning,
        setIsRunning,
        output,
        setOutput,
        runPython,
        ready,
    } = useCodeQuestionRuntime(question);

    const handleSubmit = async () => {
        if (!beginCodeExecution(disabled, ready, setIsRunning, setOutput)) return;

        try {
            const result = await runCodeQuestionTests(runPython, code, question);
            const typedResult = result as {
                hasError: boolean;
                stderr?: string;
                allTestsPassed?: boolean;
                stdout?: string;
                testResults?: Array<{
                    passed: boolean;
                    input?: unknown;
                    expectedOutput?: unknown;
                    actualOutput?: unknown;
                }>;
            };

            if (typedResult.hasError) {
                setOutput(typedResult.stderr || t('parsons.unknownError', 'Erro desconhecido'));
                onAnswer(false, code);
            } else {
                const allPassed = typedResult.allTestsPassed ?? false;

                let outputText = typedResult.stdout || '';
                if (typedResult.testResults) {
                    outputText += `\n\n${t('question.testResultsHeader', '📊 Resultados dos Testes:')}\n`;
                    typedResult.testResults.forEach((test, i) => {
                        outputText += `${test.passed ? t('question.testItemPassed', { num: i + 1, defaultValue: '✅ Teste {{num}}: Passou!' }) : t('question.testItemFailed', { num: i + 1, defaultValue: '❌ Teste {{num}}: Falhou' })}\n`;
                        if (!test.passed) {
                            outputText += `   ${t('question.testInput', 'Entrada:')} ${JSON.stringify(test.input)}\n`;
                            outputText += `   ${t('question.testExpected', 'Esperado:')} ${JSON.stringify(test.expectedOutput)}\n`;
                            outputText += `   ${t('question.testActual', 'Obtido:')} ${JSON.stringify(test.actualOutput)}\n`;
                        }
                    });
                }

                setOutput(outputText);
                onAnswer(allPassed, code);
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : t('parsons.unknownError', 'Erro desconhecido');
            setOutput(t('parsons.error', { defaultValue: '❌ Erro: {{message}}', message }));
            onAnswer(false, code);
        } finally {
            setIsRunning(false);
        }
    };

    return (
        <div className="question-container question-container--code">
            <QuestionHeader
                badgeClassName="question-type-badge--partial"
                badgeText={t('questionTypes.badgePartial', '🧩 Complete a Função')}
                difficulty={question.difficulty}
                title={question.title}
                prompt={question.prompt}
            />

            <div className="question-hint">
                {t('question.hint', '💡 Dica:')} {t('question.partialHint', 'Complete apenas as partes faltantes do código.')}
            </div>

            <div className="question-editor-container">
                <div className="question-editor-header">
                    <span>{t('question.editorPython', '🐍 Editor Python')}</span>
                    {!ready && <span className="editor-loading">{t('question.loadingPython', 'Carregando Python...')}</span>}
                </div>
                <PythonEditor
                    code={code}
                    onChange={setCode}
                    disabled={disabled || !ready}
                    height="250px"
                />
            </div>

            {output && (
                <div className={`question-output ${showResult ? 'question-output--result' : ''}`}>
                    <div className="question-output__header">{t('tutorials.output', '📤 Saída:')}</div>
                    <pre className="question-output__content">{output}</pre>
                </div>
            )}

            {!showResult && (
                <button
                    className="question-submit-btn"
                    onClick={handleSubmit}
                    disabled={disabled || !ready || isRunning}
                >
                    {isRunning ? t('question.checking', 'Verificando...') : t('question.checkAnswer', 'Verificar Resposta 🚀')}
                </button>
            )}
        </div>
    );
}
