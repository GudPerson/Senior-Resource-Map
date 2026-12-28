import careAroundMark from '../assets/carearound-mark-small.png';
import { useLocale } from '../contexts/LocaleContext.jsx';

export default function AuthHandoffScreen({ fallbackVisible = false, onContinue }) {
    const { t } = useLocale();

    return (
        <div className="auth-handoff-screen flex flex-col items-center justify-center gap-6 px-4 py-8">
            <div role="status">
                <img
                    src={careAroundMark}
                    alt=""
                    width={192}
                    height={188}
                    className="auth-handoff-logo block h-auto w-20 sm:w-24"
                />
                <span className="sr-only">{t('authHandoffLoading')}</span>
            </div>
            {fallbackVisible && onContinue ? (
                <div className="text-center">
                    <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>{t('authHandoffSlowMessage')}</p>
                    <button type="button" onClick={onContinue} className="btn-primary mt-3 justify-center">
                        {t('authHandoffContinueNow')}
                    </button>
                </div>
            ) : null}
        </div>
    );
}
