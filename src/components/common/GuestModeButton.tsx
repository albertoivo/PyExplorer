import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { useLocalizedPath } from '../../hooks/useLocalizedPath';

/** Adjetivos e substantivos divertidos para geração de nomes aleatórios */
const ADJECTIVES = ['Veloz', 'Esperto', 'Curioso', 'Valente', 'Sábio', 'Alegre'];
const NOUNS = ['Viajante', 'Explorador', 'Aventureiro', 'Cientista', 'Mago', 'Ninja'];

/**
 * Botão reutilizável para entrar como convidado.
 * Gera um nome aleatório divertido e navega para /game.
 */
export function GuestModeButton() {
    const { t, i18n } = useTranslation(['auth', 'common']);
    const { enterAsGuest } = useAuth();
    const navigate = useNavigate();
    const { getLocalizedPath } = useLocalizedPath();

    const handleGuestMode = () => {
        const rawAdj = t('common:guestNames.adjectives', { returnObjects: true, defaultValue: ADJECTIVES });
        const rawNoun = t('common:guestNames.nouns', { returnObjects: true, defaultValue: NOUNS });
        const adjectives = Array.isArray(rawAdj) && rawAdj.length > 0 ? (rawAdj as string[]) : ADJECTIVES;
        const nouns = Array.isArray(rawNoun) && rawNoun.length > 0 ? (rawNoun as string[]) : NOUNS;
        const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
        const noun = nouns[Math.floor(Math.random() * nouns.length)];
        const lang = (i18n.language || 'pt').split('-')[0].toLowerCase();
        const guestName = lang === 'en' || lang === 'hi' ? `${adj} ${noun}` : `${noun} ${adj}`;
        enterAsGuest(guestName);
        navigate(getLocalizedPath('/game'), { replace: true });
    };

    return (
        <>
            <button
                type="button"
                className="auth-btn auth-btn--guest"
                onClick={handleGuestMode}
            >
                👤 {t('guestMode.playAsGuest', 'Jogar como Convidado')}
            </button>

            <p className="auth-guest-note">
                💡 {t('guestMode.guestNote', 'No modo convidado, seu progresso fica salvo apenas neste dispositivo')}
            </p>
        </>
    );
}
