import i18n from '../i18n';

/** Compara o retorno de uma função com o esperado (listas e dicionários por conteúdo) */
export function compareOutputs(actual: unknown, expected: unknown): boolean {
    if (actual === expected) return true;

    if (typeof actual === 'string' && typeof expected === 'string') {
        return actual.trim() === expected.trim();
    }

    if (typeof actual === 'number' && typeof expected === 'number') {
        return Math.abs(actual - expected) < 0.0001;
    }

    if (Array.isArray(actual) && Array.isArray(expected)) {
        return actual.length === expected.length &&
            actual.every((item, i) => compareOutputs(item, expected[i]));
    }

    if (
        actual && expected &&
        typeof actual === 'object' && typeof expected === 'object' &&
        !Array.isArray(actual) && !Array.isArray(expected)
    ) {
        const a = actual as Record<string, unknown>;
        const b = expected as Record<string, unknown>;
        const keys = Object.keys(a);
        return keys.length === Object.keys(b).length &&
            keys.every(key => key in b && compareOutputs(a[key], b[key]));
    }

    return false;
}

/**
 * Traduz mensagens de erro do Python para uma linguagem mais amigável.
 *
 * O nome do erro só é trocado no começo da linha, onde o Python o escreve. O código do
 * aluno também aparece na mensagem e pode citar esses nomes (ex.: except ZeroDivisionError).
 */
export function formatPythonError(error: string): string {
    const t = (key: string, def: string, options?: Record<string, unknown>) => {
        try {
            return i18n.t(`pythonErrors.${key}` as never, { defaultValue: def, ns: 'game', ...options });
        } catch {
            return def;
        }
    };

    // "File "seu_codigo.py", line 4" vira "Linha 4" (no idioma ativo)
    let formatted = error
        .replace(/File ".*?", line (\d+)/g, (_, line) => t('line', `Linha ${line}`, { line }))
        .replace(/File ".*?", /g, '')
        .replace(/^Linha (\d+):/gm, (_, line) => `${t('line', `Linha ${line}`, { line })}:`)
        .replace(
            '🔁 Seu código ficou repetindo sem parar! Confira se o loop tem um jeito de terminar.',
            t('infiniteLoop', '🔁 Seu código ficou repetindo sem parar! Confira se o loop tem um jeito de terminar.')
        )
        .replace(
            'Seu navegador não abriu a janela para digitar a resposta. Tente pelo Chrome ou Safari.',
            t('promptBlocked', 'Seu navegador não abriu a janela para digitar a resposta. Tente pelo Chrome ou Safari.')
        );

    const translations: [RegExp, (...args: string[]) => string][] = [
        [/^SyntaxError: invalid syntax.*/gm, () => t('syntaxError', '❌ Erro de Sintaxe: Algo está escrito errado no código')],
        [/^SyntaxError: /gm, () => t('syntaxErrorPrefix', '❌ Erro de Sintaxe: ')],
        [/^NameError: name '(.+?)' is not defined/gm, (_, name) => t('nameError', `❌ Ops! O nome "${name}" não foi criado ainda`, { name })],
        [/^IndentationError/gm, () => t('indentationError', '❌ Erro de Espaçamento: Verifique os espaços no início das linhas')],
        [/^TypeError/gm, () => t('typeError', '❌ Erro de Tipo: Você misturou tipos diferentes (como texto e número)')],
        [/^ZeroDivisionError/gm, () => t('zeroDivisionError', '❌ Ops! Não podemos dividir por zero!')],
        [/^IndexError/gm, () => t('indexError', '❌ Erro de Índice: Você tentou acessar algo que não existe na lista')],
    ];

    for (const [pattern, replacer] of translations) {
        formatted = formatted.replace(pattern, replacer);
    }

    return formatted;
}
