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
const TRANSLATIONS: [RegExp, string][] = [
    [/^SyntaxError: invalid syntax.*/gm, '❌ Erro de Sintaxe: Algo está escrito errado no código'],
    [/^SyntaxError: /gm, '❌ Erro de Sintaxe: '],
    [/^NameError: name '(.+?)' is not defined/gm, '❌ Ops! O nome "$1" não foi criado ainda'],
    [/^IndentationError/gm, '❌ Erro de Espaçamento: Verifique os espaços no início das linhas'],
    [/^TypeError/gm, '❌ Erro de Tipo: Você misturou tipos diferentes (como texto e número)'],
    [/^ZeroDivisionError/gm, '❌ Ops! Não podemos dividir por zero!'],
    [/^IndexError/gm, '❌ Erro de Índice: Você tentou acessar algo que não existe na lista'],
];

export function formatPythonError(error: string): string {
    // "File "seu_codigo.py", line 4" vira "Linha 4"
    const text = error.replace(/File ".*?", line (\d+)/g, 'Linha $1').replace(/File ".*?", /g, '');
    return TRANSLATIONS.reduce((message, [pattern, translation]) => message.replace(pattern, translation), text);
}
