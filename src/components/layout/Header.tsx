import { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { useGamification } from '../../context/GamificationContext';
import { SHOP_ITEMS } from '../../data/gamificationData';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useLocalizedPath } from '../../hooks/useLocalizedPath';
import './Header.css';

/**
 * Componente Header com navegação e informações do usuário
 * Design moderno com Glassmorphism, Quick Stats Pill e Drawer Responsivo
 */
export function Header() {
    const { userData, isGuest, logout, loading } = useAuth();
    const { gamification, currentLevel } = useGamification();
    const { getLocalizedPath } = useLocalizedPath();

    const { t } = useTranslation(['common', 'gamification']);
    const [menuOpen, setMenuOpen] = useState(false);

    // Previne scroll da página quando o menu drawer mobile está aberto
    useEffect(() => {
        if (menuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [menuOpen]);

    const handleLogout = async () => {
        try {
            setMenuOpen(false);
            await logout();
        } catch (err) {
            console.error('Erro ao fazer logout:', err);
        }
    };



    // Prioritize gamification streak (source of truth)
    const currentStreak = gamification?.streak?.currentStreak || 0;

    return (
        <header className="header">
            <div className="header__container">
                {/* Logo e Nome do PyExplorer */}
                <Link to={getLocalizedPath('/')} className="header__logo" aria-label={t('aria.homePage', 'PyExplorer Página Inicial')}>
                    <span className="header__logo-icon-wrapper">
                        {(() => {
                            if (!userData && !isGuest) return <span className="header__logo-emoji">🐍</span>;
                            const equippedAvatarId = gamification?.inventory?.equippedAvatar || 'avatar_snake_green';
                            const avatarItem = SHOP_ITEMS.find(i => i.id === equippedAvatarId);
                            const avatarIcon = avatarItem?.icon || '🐍';
                            const equippedFrameId = gamification?.inventory?.equippedFrame;
                            const frameItem = equippedFrameId ? SHOP_ITEMS.find(i => i.id === equippedFrameId) : null;

                            if (frameItem?.color) {
                                const borderColor = frameItem.color === 'rainbow'
                                    ? 'linear-gradient(45deg, red, orange, yellow, green, blue, indigo, violet)'
                                    : frameItem.color;
                                return (
                                    <span className="header__logo-avatar-frame" style={{
                                        border: frameItem.color === 'rainbow' ? '2px solid transparent' : `2px solid ${borderColor}`,
                                        background: frameItem.color === 'rainbow' ? borderColor : 'transparent',
                                    }}>
                                        <span className="header__logo-emoji">{avatarIcon}</span>
                                    </span>
                                );
                            }
                            return <span className="header__logo-emoji">{avatarIcon}</span>;
                        })()}
                    </span>
                    <span className="header__logo-text">PyExplorer</span>
                </Link>

                {/* Quick Stats Pill para Mobile (Visível apenas em telas pequenas quando logado) */}
                {userData && (
                    <div className="header__quick-stats" aria-label={t('nav.stats')}>
                        <span className="quick-stat" title={t('diamonds')}>
                            <span aria-hidden="true">💎</span> {userData.balance || 0}
                        </span>
                        <span className="quick-stat" title={t('streak')}>
                            <span aria-hidden="true">🔥</span> {currentStreak}
                        </span>
                    </div>
                )}

                {/* Ações do Header à Direita (Desktop & Botão Hambúrguer Mobile) */}
                <div className="header__actions">
                    <LanguageSwitcher />
                    <button
                        className={`header__hamburger ${menuOpen ? 'header__hamburger--active' : ''}`}
                        onClick={() => setMenuOpen(!menuOpen)}
                        aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
                        aria-expanded={menuOpen}
                    >
                        <span className="header__hamburger-bar"></span>
                        <span className="header__hamburger-bar"></span>
                        <span className="header__hamburger-bar"></span>
                    </button>
                </div>

                {/* Navegação principal + Perfil User (Mobile Drawer / Desktop Inline) */}
                <nav className={`header__nav ${menuOpen ? 'header__nav--open' : ''}`}>
                    {/* Cabeçalho do Perfil dentro do Drawer Mobile */}
                    {userData && (
                        <div className="header__mobile-profile">
                            <div className="mobile-profile__avatar-container">
                                {(() => {
                                    const equippedAvatarId = gamification?.inventory?.equippedAvatar || 'avatar_snake_green';
                                    const avatarItem = SHOP_ITEMS.find(i => i.id === equippedAvatarId);
                                    const avatarIcon = avatarItem?.icon || '🐍';
                                    return <div className="mobile-profile__avatar">{avatarIcon}</div>;
                                })()}
                                <span className="mobile-profile__level-badge">{t('nav.level')} {currentLevel?.level || 1}</span>
                            </div>
                            <div className="mobile-profile__info">
                                <span className="mobile-profile__name">{userData.displayName || t('nav.explorer', 'Explorador')}</span>
                                {isGuest && <span className="header__user-guest">({t('nav.guest')})</span>}
                                <span className="mobile-profile__title">{currentLevel ? t(`gamification:levels.${currentLevel.level}.name`, currentLevel.name) : t('nav.explorer')}</span>
                            </div>
                        </div>
                    )}

                    {/* Links de Navegação */}
                    <div className="header__nav-links">
                        <NavLink
                            to={getLocalizedPath('/')}
                            className={({ isActive }) => `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`}
                            onClick={() => setMenuOpen(false)}
                            end
                        >
                            <span className="nav-icon" aria-hidden="true">🏠</span> {t('nav.home')}
                        </NavLink>

                        <NavLink
                            to={getLocalizedPath('/learn')}
                            className={({ isActive }) => `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`}
                            onClick={() => setMenuOpen(false)}
                        >
                            <span className="nav-icon" aria-hidden="true">📚</span> {t('nav.learn')}
                        </NavLink>

                        {userData && (
                            <>
                                <NavLink
                                    to={getLocalizedPath('/game')}
                                    className={({ isActive }) => `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`}
                                    onClick={() => setMenuOpen(false)}
                                >
                                    <span className="nav-icon" aria-hidden="true">🎮</span> {t('nav.play')}
                                </NavLink>

                                <NavLink
                                    to={getLocalizedPath('/certificate')}
                                    className={({ isActive }) => `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`}
                                    onClick={() => setMenuOpen(false)}
                                >
                                    <span className="nav-icon" aria-hidden="true">📜</span> {t('nav.certificate')}
                                </NavLink>

                                <NavLink
                                    to={getLocalizedPath('/rewards')}
                                    className={({ isActive }) => `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`}
                                    onClick={() => setMenuOpen(false)}
                                >
                                    <span className="nav-icon" aria-hidden="true">🏆</span> {t('nav.rewards')}
                                </NavLink>

                                <NavLink
                                    to={getLocalizedPath('/profile')}
                                    className={({ isActive }) => `header__nav-link ${isActive ? 'header__nav-link--active' : ''}`}
                                    onClick={() => setMenuOpen(false)}
                                >
                                    <span className="nav-icon" aria-hidden="true">👤</span> {t('nav.profile')}
                                </NavLink>
                            </>
                        )}
                    </div>

                    {/* Área do usuário / Auth no Desktop & Footer do Drawer no Mobile */}
                    <div className="header__user-desktop">
                        {loading ? (
                            <div className="header__loading">{t('nav.loading')}</div>
                        ) : userData ? (
                            <div className="header__user-pill">
                                <div className="user-pill__stats">
                                    <span className="stat-item" title={t('diamonds')}>
                                        <span aria-hidden="true">💎</span> {userData.balance || 0}
                                    </span>
                                    <span className="stat-item" title={t('streak')}>
                                        <span aria-hidden="true">🔥</span> {currentStreak}
                                    </span>
                                </div>
                                <Link to={getLocalizedPath('/profile')} className="user-pill__profile-link" title={`${userData.displayName} - ${t('nav.level')} ${currentLevel?.level || 1}`}>
                                    {(() => {
                                        const equippedAvatarId = gamification?.inventory?.equippedAvatar || 'avatar_snake_green';
                                        const avatarItem = SHOP_ITEMS.find(i => i.id === equippedAvatarId);
                                        const avatarIcon = avatarItem?.icon || '🐍';
                                        return <div className="user-pill__avatar">{avatarIcon}</div>;
                                    })()}
                                    <span className="user-pill__name">{userData.displayName || t('nav.explorer', 'Explorador')}</span>
                                    {isGuest && <span className="header__user-guest">({t('nav.guest')})</span>}
                                </Link>
                                <button onClick={handleLogout} className="header__logout-icon-btn" title={t('nav.logout')} aria-label={t('nav.logout')}>
                                    <span aria-hidden="true">{t('nav.logout')}</span>
                                </button>
                            </div>
                        ) : (
                            <div className="header__auth-links">
                                <Link to={getLocalizedPath('/login')} className="header__auth-link" onClick={() => setMenuOpen(false)}>
                                    {t('nav.login')}
                                </Link>
                                <Link to={getLocalizedPath('/register')} className="header__auth-link header__auth-link--primary" onClick={() => setMenuOpen(false)}>
                                    {t('nav.register')}
                                </Link>
                            </div>
                        )}
                    </div>
                </nav>
            </div>
        </header>
    );
}

