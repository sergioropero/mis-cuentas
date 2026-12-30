import { useRegisterSW } from 'virtual:pwa-register/react';
import layout from './ui/layout.module.css';
import text from './ui/text.module.css';

/** The installed app keeps working with the old version until the owner accepts the new one. */
export function UpdateNotice() {
  const {
    needRefresh: [hasUpdate],
    updateServiceWorker,
  } = useRegisterSW();
  if (!hasUpdate) return null;
  return (
    <div className={`${layout.notice} ${layout.toast}`} role="status">
      <span>Hay una versión nueva</span>
      <button type="button" className={text.link} onClick={() => void updateServiceWorker(true)}>
        Actualizar
      </button>
    </div>
  );
}
