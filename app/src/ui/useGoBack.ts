import { useNavigate } from 'react-router-dom';

/** Returns to the previous screen, or to `fallback` when this one was opened directly. */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  return () => {
    const historyState = window.history.state as { idx?: number } | null;
    if (historyState?.idx) navigate(-1);
    else navigate(fallback, { replace: true });
  };
}
