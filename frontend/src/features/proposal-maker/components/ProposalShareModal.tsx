import React, { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MessageCircle,
  Paperclip,
  RefreshCw,
  ShieldOff,
} from 'lucide-react';
import {
  Badge,
  Button,
  Field,
  Modal,
  inputBaseClass,
  textareaBaseClass,
} from '../../../components/ui';
import type {
  DemoProposalRecord,
  DemoShareLink,
} from '../demo/proposalDemoStore';
import { formatInr } from '../utils/proposalCalculations';

interface ProposalShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: DemoProposalRecord | null;
  links: DemoShareLink[];
  onCreateLink: (versionNumber: number, expiresAt: string) => void;
  onRevokeLink: (token: string) => void;
  onDemoDispatch: (channel: 'email' | 'whatsapp', recipient: string, message: string) => void;
}

export const ProposalShareModal: React.FC<ProposalShareModalProps> = ({
  isOpen,
  onClose,
  proposal,
  links,
  onCreateLink,
  onRevokeLink,
  onDemoDispatch,
}) => {
  const [tab, setTab] = useState<'link' | 'whatsapp' | 'email'>('link');
  const [expiryDays, setExpiryDays] = useState(14);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  if (!proposal) return null;

  const proposalLinks = links.filter((l) => l.proposalRef === proposal.proposalNumber);
  const activeLink = proposalLinks.find((l) => l.status === 'active');
  const latestSnapshot =
    proposal.versions.find((v) => v.versionNumber === proposal.currentVersion) ||
    proposal.versions[proposal.versions.length - 1];

  const shareUrl = activeLink
    ? `${window.location.origin}/public/proposal/${activeLink.token}`
    : `${window.location.origin}/public/proposal/<generate-link-first>`;

  const defaultWhatsappText = `Hello ${proposal.contactPerson || proposal.clientName},\n\nPlease review our proposal *"${proposal.title}"* (${proposal.proposalNumber} · ${formatInr(latestSnapshot.grandTotal)}).\n\nView proposal securely here:\n${shareUrl}\n\nValid until: ${proposal.validUntil.slice(0, 10)}\n\nRegards,\n${proposal.salespersonName}\nArthoVista Advisory`;

  const resolvedEmailTo = emailTo || proposal.clientEmail;
  const resolvedEmailSubject =
    emailSubject || `Proposal: ${proposal.title} (${proposal.proposalNumber})`;
  const resolvedEmailBody =
    emailBody ||
    `Dear ${proposal.contactPerson || proposal.clientName},\n\nThank you for discussing your requirements with ArthoVista Advisory. Please find your customized commercial proposal (${proposal.proposalNumber}, Total: ${formatInr(latestSnapshot.grandTotal)}) ready for review:\n\n${shareUrl}\n\nValid until: ${proposal.validUntil.slice(0, 10)}\n\nBest regards,\n${proposal.salespersonName}`;

  const handleCreate = () => {
    const exp = new Date(Date.now() + expiryDays * 86400000).toISOString();
    onCreateLink(proposal.currentVersion, exp);
    setNotice(`Generated new cryptographically secure demo link for v${proposal.currentVersion}.`);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleCopy = async (token: string) => {
    const url = `${window.location.origin}/public/proposal/${token}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback ignored safely
    }
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const handleDemoEmailSend = (e: React.FormEvent) => {
    e.preventDefault();
    onDemoDispatch('email', resolvedEmailTo, resolvedEmailSubject);
    setNotice(`Demo Email Preview logged for ${resolvedEmailTo}. No real email was sent.`);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleDemoWhatsapp = () => {
    onDemoDispatch('whatsapp', proposal.clientPhone, defaultWhatsappText);
    setNotice('Manual/Demo WhatsApp share logged. No real WhatsApp message was sent.');
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Share Proposal · ${proposal.proposalNumber}`}
      subtitle={`Demo share links use 256-bit random tokens stored locally (zero backend writes).`}
      maxWidth="xl"
    >
      <div className="space-y-4">
        <div className="px-3 py-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E]">
          <strong>Demo Mode Sharing:</strong> Tokens are stored only in isolated browser demo storage — no real emails or WhatsApp messages are dispatched.
        </div>

        {notice && (
          <div className="px-3 py-2 rounded-lg bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
            {notice}
          </div>
        )}

        <div className="inline-flex p-1 rounded-lg bg-[#F8F8F7] dark:bg-[#171B22] border border-[#E5E5E3] dark:border-[#343B46] gap-1">
          {[
            { id: 'link', label: 'Share Links', icon: Link2 },
            { id: 'whatsapp', label: 'WhatsApp (Demo)', icon: MessageCircle },
            { id: 'email', label: 'Email (Demo)', icon: Mail },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'link' | 'whatsapp' | 'email')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 ${
                  tab === t.id
                    ? 'bg-white dark:bg-[#20252E] text-[#EA580C] shadow-xs'
                    : 'text-[#667085]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'link' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 p-3 rounded-xl bg-[#F8F8F7] border border-[#E5E5E3]">
              <div className="flex-1">
                <Field label="Demo Link Expiry">
                  <select
                    value={expiryDays}
                    onChange={(e) => setExpiryDays(Number(e.target.value))}
                    className={inputBaseClass}
                  >
                    <option value={7}>7 days</option>
                    <option value={14}>14 days</option>
                    <option value={30}>30 days</option>
                    <option value={60}>60 days</option>
                  </select>
                </Field>
              </div>
              <Button
                variant="primary"
                size="sm"
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={handleCreate}
              >
                {activeLink ? 'Generate New Link' : 'Generate Share Link'}
              </Button>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {proposalLinks.length === 0 ? (
                <p className="text-xs text-[#667085] text-center py-6">
                  No demo share links generated yet. Click &ldquo;Generate Share Link&rdquo; above.
                </p>
              ) : (
                proposalLinks.map((lnk) => {
                  const fullUrl = `${window.location.origin}/public/proposal/${lnk.token}`;
                  return (
                    <div
                      key={lnk.token}
                      className="p-3 rounded-xl border border-[#E5E5E3] bg-white space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge
                            tone={
                              lnk.status === 'active'
                                ? 'success'
                                : lnk.status === 'revoked'
                                  ? 'danger'
                                  : 'graphite'
                            }
                            dot
                          >
                            {lnk.status.toUpperCase()}
                          </Badge>
                          <span className="text-[11px] font-semibold text-[#20252E]">
                            Snapshot v{lnk.versionNumber}
                          </span>
                          <span className="text-[11px] text-[#667085]">
                            Expires {lnk.expiresAt.slice(0, 10)}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#667085] tabular-nums">
                          {lnk.viewCount} view(s) • {lnk.downloadCount} download(s)
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          readOnly
                          value={fullUrl}
                          className="flex-1 h-8 px-2.5 text-[11px] font-mono rounded-lg bg-[#F8F8F7] border border-[#E5E5E3] text-[#475467]"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={
                            copiedToken === lnk.token ? (
                              <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )
                          }
                          onClick={() => void handleCopy(lnk.token)}
                        >
                          {copiedToken === lnk.token ? 'Copied' : 'Copy'}
                        </Button>
                        {lnk.status === 'active' && (
                          <>
                            <a
                              href={`/public/proposal/${lnk.token}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[#E5E5E3] text-[11px] font-semibold text-[#EA580C] hover:bg-[#FFF1E8]"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Open</span>
                            </a>
                            <Button
                              variant="danger"
                              size="sm"
                              icon={<ShieldOff className="h-3.5 w-3.5" />}
                              onClick={() => onRevokeLink(lnk.token)}
                            >
                              Revoke
                            </Button>
                          </>
                        )}
                      </div>

                      {lnk.accessHistory.length > 0 && (
                        <div className="pt-1 border-t border-[#E5E5E3] space-y-1">
                          <p className="text-[10px] font-bold uppercase text-[#667085]">
                            Demo Access History
                          </p>
                          {lnk.accessHistory.slice(0, 3).map((acc) => (
                            <div
                              key={acc.id}
                              className="flex items-center justify-between text-[10px] text-[#667085]"
                            >
                              <span>{acc.note}</span>
                              <span className="tabular-nums">
                                {new Date(acc.timestamp).toLocaleString('en-IN')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {tab === 'whatsapp' && (
          <div className="space-y-3">
            <Field label="Manual / Demo WhatsApp Message Preview">
              <textarea
                rows={7}
                readOnly
                value={defaultWhatsappText}
                className={textareaBaseClass}
              />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#667085]">
                Manual preview only — clicking below logs a demo share event.
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() => {
                    void navigator.clipboard?.writeText(defaultWhatsappText);
                    setNotice('Copied WhatsApp message preview.');
                    setTimeout(() => setNotice(null), 2500);
                  }}
                >
                  Copy Message
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<MessageCircle className="h-3.5 w-3.5" />}
                  onClick={handleDemoWhatsapp}
                >
                  Log Demo WhatsApp Share
                </Button>
              </div>
            </div>
          </div>
        )}

        {tab === 'email' && (
          <form onSubmit={handleDemoEmailSend} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Client Email">
                <input
                  type="email"
                  value={resolvedEmailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className={inputBaseClass}
                />
              </Field>
              <Field label="Subject">
                <input
                  type="text"
                  value={resolvedEmailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className={inputBaseClass}
                />
              </Field>
            </div>
            <Field label="Email Body">
              <textarea
                rows={5}
                value={resolvedEmailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                className={textareaBaseClass}
              />
            </Field>
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F8F8F7] border border-[#E5E5E3] text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#475467]">
                <Paperclip className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>
                  Attachment preview: <strong>{proposal.proposalNumber}_v{proposal.currentVersion}.pdf</strong>
                </span>
              </span>
              <Badge tone="warning">Demo Only</Badge>
            </div>
            <div className="flex justify-end">
              <Button
                variant="primary"
                size="sm"
                type="submit"
                icon={<Mail className="h-3.5 w-3.5" />}
              >
                Confirm Demo Email Preview
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
