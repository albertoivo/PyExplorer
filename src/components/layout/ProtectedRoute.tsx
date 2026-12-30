import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from 'react-i18next';
import { formatLocalizedPath, getLangFromPath } from '../../hooks/useLocalizedPath';
import './ProtectedRoute.css';

interface ProtectedRouteProps {
    children: React.ReactNode;
    /** Se true, permite acesso a convidados também */
    allowGuest?: boolean;
}

/**
 * Componente que protege rotas que requerem autenticação
 */
export function ProtectedRoute({ children, allowGuest = true }: ProtectedRouteProps) {
    const { t } = useTranslation('common');
    const { user, userData, loading, isGuest } = useAuth();
    const location = useLocation();
    const loginPath = formatLocalizedPath('/login', getLangFromPath(location.pathname));

    // Mostra loading enquanto verifica autenticação ou carrega o perfil do usuário
    if (loading || (user && !userData)) {
        return (
            <div className="protected-route__loading">
                <div className="protected-route__spinner"></div>
                <p className="protected-route__loading-text">{t('loading', 'Carregando...')}</p>
            </div>
        );
    }

    // Se não há usuário (nem convidado), redireciona para login
    if (!userData && !isGuest) {
        return <Navigate to={loginPath} state={{ from: location }} replace />;
    }

    // Se não permite convidado e é convidado, redireciona
    if (!allowGuest && isGuest) {
        return <Navigate to={loginPath} state={{ from: location, requireLogin: true }} replace />;
    }

    return (
        <>
            <Helmet>
                <meta name="robots" content="noindex, nofollow" />
            </Helmet>
            {children}
        </>
    );
}
