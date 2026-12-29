import { describe, expect, it } from 'vitest';
import { compareOutputs, formatPythonError } from '../pyodideLogic';

describe('formatPythonError', () => {
    it('traduz o erro sem mexer no código do aluno', () => {
        const message = formatPythonError('Linha 2: except ZeroDivisionError:\nZeroDivisionError: division by zero');
        expect(message).toContain('Linha 2: except ZeroDivisionError:');
        expect(message).toContain('❌ Ops! Não podemos dividir por zero!');
    });

    it('mostra a linha no lugar do nome do arquivo', () => {
        expect(formatPythonError('File "seu_codigo.py", line 4\nSyntaxError: invalid syntax')).toBe(
            'Linha 4\n❌ Erro de Sintaxe: Algo está escrito errado no código'
        );
    });
});

describe('compareOutputs', () => {
    it('compara dicionários sem depender da ordem das chaves', () => {
        expect(compareOutputs({ a: 1, b: [2, 3] }, { b: [2, 3], a: 1 })).toBe(true);
        expect(compareOutputs([1, 2], [2, 1])).toBe(false);
    });
});
