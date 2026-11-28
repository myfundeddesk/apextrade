'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, FileCheck2, ShieldAlert, Upload, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/client-api';
import { formatDateTime } from '@/lib/money';
import { Badge, Button, Card, PageHeader } from '@/components/ui/AppleUI';

interface MeResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    kycStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
    country: string | null;
  } | null;
  phone: string | null;
  dateOfBirth: string | null;
  addressLine: string | null;
  city: string | null;
  postalCode: string | null;
}

interface KycDoc {
  id: string;
  type: 'ID_FRONT' | 'ID_BACK' | 'PROOF_OF_ADDRESS' | 'SELFIE';
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote: string | null;
  createdAt: string;
}

interface KycResponse {
  kycStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  kycNote: string | null;
  documents: KycDoc[];
}

const DOC_TYPES: { value: KycDoc['type']; label: string }[] = [
  { value: 'ID_FRONT', label: 'Government ID (Front)' },
  { value: 'ID_BACK', label: 'Government ID (Back)' },
  { value: 'PROOF_OF_ADDRESS', label: 'Proof of Address (Utility / Bank)' },
  { value: 'SELFIE', label: 'Live Selfie with ID' },
];

const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-black/50 border border-black/[0.08] dark:border-white/[0.1] text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 dark:focus:border-white transition-colors';

function statusBadge(status: string) {
  if (status === 'APPROVED') {
    return (
      <Badge tone="green">
        <CheckCircle2 className="w-3 h-3" />
        Approved
      </Badge>
    );
  }
  if (status === 'PENDING') {
    return (
      <Badge tone="amber">
        <Clock className="w-3 h-3" />
        Pending Review
      </Badge>
    );
  }
  if (status === 'REJECTED') {
    return (
      <Badge tone="red">
        <XCircle className="w-3 h-3" />
        Rejected
      </Badge>
    );
  }
  return <Badge tone="neutral">Not Submitted</Badge>;
}

export default function VerificationPage() {
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');

  const [kycStatus, setKycStatus] = useState<'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED'>('NONE');
  const [kycNote, setKycNote] = useState<string | null>(null);
  const [documents, setDocuments] = useState<KycDoc[]>([]);

  const [docType, setDocType] = useState<KycDoc['type']>('ID_FRONT');
  const [file, setFile] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [me, kyc] = await Promise.all([
        apiFetch<MeResponse>('/api/auth/me'),
        apiFetch<KycResponse>('/api/kyc'),
      ]);
      if (me.user) {
        setEmail(me.user.email);
        setFirstName(me.user.firstName || '');
        setLastName(me.user.lastName || '');
        setCountry(me.user.country || '');
      }
      setPhone(me.phone || '');
      setDateOfBirth(me.dateOfBirth || '');
      setAddressLine(me.addressLine || '');
      setCity(me.city || '');
      setPostalCode(me.postalCode || '');

      setKycStatus(kyc.kycStatus);
      setKycNote(kyc.kycNote);
      setDocuments(kyc.documents);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          firstName,
          lastName,
          phone: phone || null,
          country: country || null,
          dateOfBirth: dateOfBirth || null,
          addressLine: addressLine || null,
          city: city || null,
          postalCode: postalCode || null,
        }),
      });
      setNotice('Personal information saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Please select a document file (PNG, JPG, or PDF).');
      return;
    }
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('type', docType);
      fd.append('file', file);
      await apiFetch('/api/kyc', { method: 'POST', body: fd });
      setFile(null);
      const input = document.getElementById('kyc-file-input') as HTMLInputElement | null;
      if (input) input.value = '';
      setNotice('Document uploaded for compliance review.');
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Profile & Verification"
        subtitle="Manage your personal details and identity documents to unlock withdrawals and transfers."
        actions={statusBadge(kycStatus)}
      />

      {error && (
        <div className="rounded-xl border border-[#FF3B30]/30 bg-[#FF3B30]/10 px-4 py-3 text-sm text-[#D70015] dark:text-[#FF453A]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-[#34C759]/30 bg-[#34C759]/10 px-4 py-3 text-sm text-[#248A3D] dark:text-[#30D158]">
          {notice}
        </div>
      )}

      {kycStatus === 'REJECTED' && kycNote && (
        <Card className="p-4 border-[#FF3B30]/30">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#FF3B30] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">Verification Note</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{kycNote}</p>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Personal Information</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Must match the name and address on your government-issued documents.
            </p>
          </div>
          {email && <span className="text-xs text-zinc-500 dark:text-zinc-400">{email}</span>}
        </div>

        {loading ? (
          <div className="py-8 text-sm text-zinc-500">Loading profile…</div>
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  First Name
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Last Name
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="tel"
                  placeholder="+1 555 0199"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Country of Residence
                </label>
                <input
                  type="text"
                  placeholder="United Kingdom"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  placeholder="London"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Street Address
                  </label>
                  <input
                    type="text"
                    placeholder="221B Baker Street"
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Postal Code
                  </label>
                  <input
                    type="text"
                    placeholder="NW1 6XE"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? 'Saving…' : 'Save Personal Info'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      <Card className="p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Upload KYC Document</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Accepted formats: PNG, JPG, or PDF up to 10 MB.
          </p>
        </div>

        <form onSubmit={handleUpload} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Document Type
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as KycDoc['type'])}
              className={inputCls}
            >
              {DOC_TYPES.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
              Select File
            </label>
            <input
              id="kyc-file-input"
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-zinc-600 dark:text-zinc-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-full file:border-0 file:text-xs file:font-medium file:bg-black/[0.06] dark:file:bg-white/[0.1] file:text-zinc-900 dark:file:text-white hover:file:bg-black/[0.1] cursor-pointer"
            />
          </div>

          <div className="flex sm:justify-end">
            <Button type="submit" disabled={uploading || !file}>
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading…' : 'Submit Document'}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Submitted Documents</h2>
          </div>
          <span className="text-xs text-zinc-500">{documents.length} total</span>
        </div>

        {documents.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            No documents uploaded yet. Upload your government ID and proof of address above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Type</th>
                  <th className="px-6 py-3 font-medium">File</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Review Note</th>
                  <th className="px-6 py-3 font-medium">Uploaded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                    <td className="px-6 py-3.5 font-medium text-zinc-900 dark:text-white">
                      {DOC_TYPES.find((t) => t.value === doc.type)?.label || doc.type}
                    </td>
                    <td className="px-6 py-3.5 text-zinc-600 dark:text-zinc-300">
                      <span className="truncate max-w-[200px] inline-block align-bottom">
                        {doc.originalName}
                      </span>
                      <span className="text-xs text-zinc-400 ml-1.5">
                        ({Math.max(1, Math.round(doc.sizeBytes / 1024))} KB)
                      </span>
                    </td>
                    <td className="px-6 py-3.5">{statusBadge(doc.status)}</td>
                    <td className="px-6 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {doc.reviewNote || '—'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatDateTime(doc.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
