import { useState } from 'react';
import { useI18n } from '../i18n';
import { setToken, getToken, AuthError, api } from '../api';

export default function Login({ onSuccess }: { onSuccess: () => void }) {
  const { t } = useI18n();
  const [token, setTokenVal] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setToken(token.trim());
    if (!token.trim()) return;
    try {
      await api.stats(); // 用 stats 探活鉴权
      onSuccess();
    } catch (err) {
      if (err instanceof AuthError) {
        setTokenVal('');
        setToken('');
        setError(t('tokenError'));
      } else {
        setError(String(err));
      }
    }
  };

  return (
    <div className="login-wrap">
      <form className="panel login-card" onSubmit={submit}>
        <h2 style={{ margin: 0 }}>{t('loginTitle')}</h2>
        <input
          type="password"
          value={token}
          onChange={(e) => setTokenVal(e.target.value)}
          placeholder={t('tokenPlaceholder')}
        />
        {error && <div className="badge bad" style={{ fontSize: 14 }}>{error}</div>}
        <button type="submit">{t('login')}</button>
        {getToken() ? null : null}
      </form>
    </div>
  );
}
