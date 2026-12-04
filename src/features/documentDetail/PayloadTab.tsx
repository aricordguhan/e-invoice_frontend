import { useState } from 'react';
import { API_V1, ApiError } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { XmlView } from './XmlView';

// The generated UBL XML: highlighted, with copy and download.
export function PayloadTab({
  docNumber,
  companyId,
  documentId,
  xml,
  error,
  loading,
  onRetry,
  onToast,
}: {
  docNumber: string;
  companyId?: string;
  documentId: string;
  xml: string | null;
  error: Error | null;
  loading: boolean;
  onRetry: () => void;
  onToast: (message: string, tone: 'success' | 'error') => void;
}) {
  const [copying, setCopying] = useState(false);
  if (error) {
    return (
      <ErrorState
        message={error instanceof ApiError ? error.message : 'The XML could not be loaded.'}
        code={error instanceof ApiError ? error.code : undefined}
        onRetry={onRetry}
      />
    );
  }
  if (loading && xml === null) return <Skeleton rows={4} />;
  if (xml === null || xml === '')
    return <EmptyState title="No XML has been generated for this document yet." />;

  const query = companyId ? `?companyId=${encodeURIComponent(companyId)}` : '';
  async function copy() {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(xml ?? '');
      onToast('XML copied.', 'success');
    } catch {
      onToast('The browser did not allow copying. Use Download instead.', 'error');
    } finally {
      setCopying(false);
    }
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" busy={copying} onClick={() => void copy()}>
          Copy
        </Button>
        <a
          className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm dark:border-slate-700"
          href={`${API_V1}/documents/${documentId}/xml${query}`}
          download={`${docNumber}.xml`}
        >
          Download XML
        </a>
      </div>
      <XmlView source={xml} />
    </div>
  );
}
