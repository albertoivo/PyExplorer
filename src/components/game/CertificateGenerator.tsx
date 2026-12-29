import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
// jsPDF and html2canvas are now lazy-loaded for performance
import './CertificateGenerator.css';

interface CertificateGeneratorProps {
    studentName: string;
    completionDate: string;
}

/** Tamanho fixo do certificado, para o PDF sair igual em qualquer aparelho */
const CERTIFICATE_WIDTH = 800;
const CERTIFICATE_HEIGHT = 600;

export function CertificateGenerator({ studentName, completionDate }: CertificateGeneratorProps) {
    const { t } = useTranslation('game');
    const certificateRef = useRef<HTMLDivElement>(null);
    const previewRef = useRef<HTMLDivElement>(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [previewScale, setPreviewScale] = useState(1);

    // Encolhe só a pré-visualização para caber na tela
    useEffect(() => {
        const preview = previewRef.current;
        if (!preview || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(([entry]) => {
            setPreviewScale(Math.min(1, entry.contentRect.width / CERTIFICATE_WIDTH));
        });
        observer.observe(preview);
        return () => observer.disconnect();
    }, []);

    const handleDownload = async () => {
        if (!certificateRef.current) {
            return;
        }
        setIsGenerating(true);

        try {
            // Lazy load jsPDF and html2canvas only when needed
            const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
                import('jspdf'),
                import('html2canvas')
            ]);

            const canvas = await html2canvas(certificateRef.current, {
                scale: 2, // Higher resolution
                useCORS: true,
                backgroundColor: '#1e1e2e', // Match theme
                // O PDF usa o tamanho real, não o da pré-visualização encolhida
                onclone: (_document, element) => {
                    element.style.transform = 'none';
                },
            });

            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({
                orientation: 'landscape',
                unit: 'px',
                format: [canvas.width, canvas.height]
            });

            pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
            pdf.save(`PyExplorer_Certificate_${studentName.replace(/\s+/g, '_')}.pdf`);
        } catch (error) {
            console.error('Error generating certificate:', error);
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="certificate-generator">
            <div className="certificate-preview-container">
                <div ref={previewRef} style={{ height: CERTIFICATE_HEIGHT * previewScale }}>
                    <div
                        ref={certificateRef}
                        className="certificate-frame"
                        style={previewScale < 1 ? { transform: `scale(${previewScale})` } : undefined}
                    >
                        <div className="certificate-border">
                            <div className="certificate-content">
                                <div className="certificate-header">
                                    <span className="certificate-icon">🐍</span>
                                    <h1>{t('certificate.certificateOfCompletion', 'Certificado de Conclusão')}</h1>
                                    <p className="certificate-subtitle">PyExplorer Academy</p>
                                </div>

                                <div className="certificate-body">
                                    <p className="certificate-text">{t('certificate.certifiedThat', 'Certificamos que')}</p>
                                    <h2 className="student-name">{studentName}</h2>
                                    <p className="certificate-text">
                                        {t('certificate.completedJourney', 'completou com sucesso a jornada do iniciante em')}
                                    </p>
                                    <h3 className="course-title">{t('certificate.pythonProgramming', 'Programação Python')}</h3>
                                </div>

                                <div className="certificate-footer">
                                    <div className="signature-block">
                                        <p>{t('certificate.masterPy', 'Mestre Py')}</p>
                                        <small>{t('certificate.chiefInstructor', 'Instrutor Chefe')}</small>
                                    </div>

                                    <div className="badge-block">
                                        <div className="completion-badge">🏆 100%</div>
                                    </div>

                                    <div className="date-block">
                                        <p className="date-text">
                                            {t('certificate.dateLabel', { defaultValue: 'Data: {{date}}', date: completionDate })}
                                        </p>
                                        <small>{t('certificate.verifiedAt', 'pyexplorer.firebaseapp.com')}</small>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="certificate-controls">
                <button
                    onClick={handleDownload}
                    className="download-btn"
                    disabled={isGenerating}
                >
                    {isGenerating
                        ? t('certificate.generatingPdf', 'Gerando PDF...')
                        : t('certificate.downloadPdf', '📥 Baixar Certificado (PDF)')}
                </button>
                <button
                    onClick={() => {
                        const shareData = {
                            title: t('certificate.shareTitle', 'PyExplorer - Certificado de Conclusão'),
                            text: t('certificate.shareText', 'Eu completei a jornada de Programação Python no PyExplorer! 🚀🐍'),
                            url: window.location.origin
                        };
                        if (navigator.share) {
                            navigator.share(shareData).catch(console.error);
                        } else {
                            navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
                            alert(t('certificate.linkCopied', 'Link copiado para a área de transferência!'));
                        }
                    }}
                    className="download-btn share-btn"
                >
                    📤 {t('certificate.share', 'Compartilhar')}
                </button>
            </div>
        </div>
    );
}
