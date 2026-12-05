import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { editDocument, getDocument } from '../api/documents';
import { ApiError } from '../api/client';
import type { DocumentDetail } from '../api/types';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, Skeleton } from '../components/ui/States';
import { useAsync } from '../hooks/useAsync';
import { useSession } from '../state/useSession';
import { useToast } from '../state/useToast';

// The header fields and the two parties. Lines are shown read only in this version.
export function DocumentEditPage() {
  const { id = '' } = useParams();
  const { companyId } = useSession();
  const navigate = useNavigate();
  const toast = useToast();
  const detail = useAsync(() => getDocument(id, companyId), [id, companyId]);

  if (detail.error)
    return (
      <ErrorState
        message="The document could not be loaded."
        code={(detail.error as ApiError).code}
        onRetry={detail.reload}
      />
    );
  if (!detail.data) return <Skeleton rows={5} />;
  // Same rule as the server: an FTA verdict locks it; ERROR and REJECTED (by SAP DRC) can be corrected and sent again.
  if (
    detail.data.lockedAt ||
    detail.data.ftaVerdict ||
    !['VALIDATION_FAILED', 'READY', 'ERROR', 'REJECTED'].includes(detail.data.status)
  ) {
    return (
      <ErrorState
        message="This document can no longer be changed."
        code={detail.data.lockedAt ? 'locked' : 'not_editable'}
      />
    );
  }
  return (
    <EditForm
      key={detail.data.id}
      doc={detail.data}
      id={id}
      companyId={companyId}
      onSaved={() => {
        toast('Saved and checked again.', 'success');
        navigate(`/documents/${id}`);
      }}
    />
  );
}

function EditForm({
  doc,
  id,
  companyId,
  onSaved,
}: {
  doc: DocumentDetail;
  id: string;
  companyId?: string;
  onSaved: () => void;
}) {
  const [docNumber, setDocNumber] = useState(doc.docNumber);
  const [issueDate, setIssueDate] = useState(doc.issueDate ?? '');
  const [dueDate, setDueDate] = useState(doc.dueDate ?? '');
  const [currency, setCurrency] = useState(doc.currency);
  const [seller, setSeller] = useState({
    name: doc.seller.name,
    trn: doc.seller.trn ?? '',
    endpointId: doc.seller.endpointId ?? '',
  });
  const [buyer, setBuyer] = useState({
    name: doc.buyer.name,
    trn: doc.buyer.trn ?? '',
    endpointId: doc.buyer.endpointId ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    // The server replaces a whole party, so each party is sent with the stored fields (address and the rest) kept.
    const clean = (party: Record<string, string>) =>
      Object.fromEntries(Object.entries(party).filter(([, v]) => v !== ''));
    try {
      await editDocument(
        id,
        {
          docNumber,
          issueDate,
          currency,
          ...(dueDate ? { dueDate } : {}),
          seller: { ...doc.seller, ...clean(seller) },
          buyer: { ...doc.buyer, ...clean(buyer) },
        },
        companyId,
      );
      onSaved();
    } catch (err) {
      setMessage(err instanceof ApiError ? err.message : 'The change could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title={`Edit ${doc.docNumber}`}
        subtitle="Changes are checked again straight away."
        actions={
          <Link className="text-sm underline" to={`/documents/${id}`}>
            Cancel
          </Link>
        }
      />
      <form onSubmit={save} className="grid max-w-3xl gap-4 md:grid-cols-2">
        <Field label="Invoice number">
          {(fieldId) => (
            <Input id={fieldId} required value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
          )}
        </Field>
        <Field label="Currency">
          {(fieldId) => (
            <Input
              id={fieldId}
              required
              maxLength={3}
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            />
          )}
        </Field>
        <Field label="Issue date" hint="YYYY-MM-DD">
          {(fieldId) => (
            <Input id={fieldId} required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
          )}
        </Field>
        <Field label="Due date" hint="YYYY-MM-DD, optional">
          {(fieldId) => <Input id={fieldId} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />}
        </Field>

        <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <legend className="px-1 text-sm font-medium">Seller</legend>
          <Field label="Name">
            {(fieldId) => (
              <Input
                id={fieldId}
                required
                value={seller.name}
                onChange={(e) => setSeller({ ...seller, name: e.target.value })}
              />
            )}
          </Field>
          <Field label="TRN" hint="15 digits">
            {(fieldId) => (
              <Input
                id={fieldId}
                value={seller.trn}
                onChange={(e) => setSeller({ ...seller, trn: e.target.value })}
              />
            )}
          </Field>
          <Field label="Endpoint ID" hint="0235:<TIN>">
            {(fieldId) => (
              <Input
                id={fieldId}
                value={seller.endpointId}
                onChange={(e) => setSeller({ ...seller, endpointId: e.target.value })}
              />
            )}
          </Field>
        </fieldset>

        <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4 dark:border-slate-800">
          <legend className="px-1 text-sm font-medium">Buyer</legend>
          <Field label="Name">
            {(fieldId) => (
              <Input
                id={fieldId}
                required
                value={buyer.name}
                onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
              />
            )}
          </Field>
          <Field label="TRN" hint="15 digits, optional">
            {(fieldId) => (
              <Input
                id={fieldId}
                value={buyer.trn}
                onChange={(e) => setBuyer({ ...buyer, trn: e.target.value })}
              />
            )}
          </Field>
          <Field label="Endpoint ID" hint="0235:<TIN>">
            {(fieldId) => (
              <Input
                id={fieldId}
                value={buyer.endpointId}
                onChange={(e) => setBuyer({ ...buyer, endpointId: e.target.value })}
              />
            )}
          </Field>
        </fieldset>

        <div className="md:col-span-2">
          <p className="mb-2 text-sm font-medium">Lines ({doc.lines.length}), read only</p>
          <ul className="space-y-1 text-sm text-slate-600 dark:text-slate-400">
            {doc.lines.map((line, index) => (
              <li key={index}>
                {line.description}: {line.quantity} × {String(line.unitPrice)} ({line.vatCategory}{' '}
                {line.vatRate}%)
              </li>
            ))}
          </ul>
        </div>

        {message ? (
          <p role="alert" className="text-sm text-red-600 md:col-span-2 dark:text-red-400">
            {message}
          </p>
        ) : null}
        <div className="md:col-span-2">
          <Button type="submit" busy={busy}>
            Save and check
          </Button>
        </div>
      </form>
    </>
  );
}
