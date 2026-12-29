/**
 * Código Python que prepara o ambiente de execução do jogo.
 *
 * Fica separado do React para poder ser testado com o mesmo Pyodide
 * de produção, sem montar a interface.
 *
 * Garantias:
 * - Cada execução começa "do zero": variáveis de uma questão não vazam para a outra.
 * - Loops infinitos são interrompidos em vez de travar a aba do navegador.
 */
export const PYTHON_RUNTIME_SETUP = `
import ast
import sys
import json
import builtins
import traceback
from io import StringIO

_USER_FILE = "seu_codigo.py"
_STEP_LIMIT = 200000

def _ask(prompt):
    import js
    try:
        return js.prompt(str(prompt))
    except Exception:
        # Navegadores embutidos em outros apps não abrem a janela de pergunta
        raise EOFError("Seu navegador não abriu a janela para digitar a resposta. Tente pelo Chrome ou Safari.") from None

# input() usa window.prompt do navegador
def _input_shim(prompt=""):
    print(prompt, end="")  # Imprime a pergunta no stdout para aparecer na saída
    result = _ask(prompt)
    if result is None:
        result = ""  # Cancelar equivale a não digitar nada
    return str(result)

builtins.input = _input_shim

class CaptureOutput:
    def __init__(self):
        self.reset()

    def reset(self):
        self.stdout = StringIO()
        self.stderr = StringIO()

    def get_stdout(self):
        return self.stdout.getvalue()

    def get_stderr(self):
        return self.stderr.getvalue()

_capture = CaptureOutput()

# BaseException: assim um "except Exception" do aluno não esconde o loop infinito
class LoopInfinito(BaseException):
    pass

_user_ns = {"__name__": "__main__"}

# O Python 3.11 não gera eventos de linha em "while True: pass" (uma instrução que pula
# para ela mesma). Quando a condição do while é fixa, contamos cada instrução.
def _has_fixed_while(tree):
    return any(
        isinstance(node, ast.While)
        and not any(isinstance(part, (ast.Name, ast.Call)) for part in ast.walk(node.test))
        for node in ast.walk(tree)
    )

_trace_opcodes = False

def _limit_steps(action):
    steps = 0

    def tracer(frame, event, arg):
        nonlocal steps
        if frame.f_code.co_filename != _USER_FILE:
            return None
        if _trace_opcodes:
            frame.f_trace_opcodes = True
        steps += 1
        if steps > _STEP_LIMIT:
            raise LoopInfinito("Seu código ficou repetindo sem parar! Confira se o loop tem um jeito de terminar.")
        return tracer

    sys.settrace(tracer)
    try:
        return action()
    finally:
        sys.settrace(None)

def _describe_error(error, code=""):
    if isinstance(error, LoopInfinito):
        return f"🔁 {error}"
    last = traceback.format_exception_only(type(error), error)
    text = "".join(last).strip()
    lines = [f.lineno for f in traceback.extract_tb(error.__traceback__) if f.filename == _USER_FILE]
    if lines and not isinstance(error, SyntaxError):
        source = code.split("\\n")
        number = lines[-1]
        shown = source[number - 1].strip() if 0 < number <= len(source) else ""
        text = f"Linha {number}: {shown}\\n{text}"
    return text

def _run_user_code(code, turtle_mode=False):
    """Executa o código do aluno num espaço limpo. Devolve None ou o texto do erro."""
    global _user_ns, _trace_opcodes
    _user_ns = {"__name__": "__main__"}
    if turtle_mode:
        import turtle
        _user_ns.update({k: v for k, v in vars(turtle).items() if not k.startswith("_")})
        _user_ns["turtle"] = turtle
    try:
        compiled = compile(code, _USER_FILE, "exec")
        _trace_opcodes = _has_fixed_while(ast.parse(code))
        _limit_steps(lambda: exec(compiled, _user_ns))
    except (Exception, LoopInfinito, SystemExit) as error:
        return _describe_error(error, code)
    return None

def _call_user_function(name, args_json):
    if name not in _user_ns:
        raise NameError(f"name '{name}' is not defined")
    args = json.loads(args_json)
    result = _limit_steps(lambda: _user_ns[name](*args))
    if isinstance(result, (int, float, bool, str, type(None))):
        return result
    return "__json__:" + json.dumps(result, default=str)
`;

const JSON_PREFIX = '__json__:';

/** Literal de string seguro para embutir em código Python (JSON é compatível) */
const pyString = (value: string): string => JSON.stringify(value);

export function buildRunCommand(code: string, turtleMode = false): string {
    return `_run_user_code(${pyString(code)}, ${turtleMode ? 'True' : 'False'})`;
}

export function buildFunctionCallCommand(functionName: string, input: unknown): string {
    let args: unknown[];
    if (Array.isArray(input)) args = input;
    else if (input === undefined || input === null) args = [];
    else args = [input];
    return `_call_user_function(${pyString(functionName)}, ${pyString(JSON.stringify(args))})`;
}

/** Listas e dicionários voltam do Python como JSON marcado; os demais valores passam direto */
export function parseFunctionResult(value: unknown): unknown {
    return typeof value === 'string' && value.startsWith(JSON_PREFIX)
        ? JSON.parse(value.slice(JSON_PREFIX.length))
        : value;
}
