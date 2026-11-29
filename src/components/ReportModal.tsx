import React, { useState } from 'react';
import { Flag, ShieldAlert, X } from 'lucide-react';
import { ReportPayload, ReportReason, ReportTargetType } from '../types/luxen';
import { BLUEPRINT_LIMITS } from '../utils/moderation';

interface ReportModalProps {
  target: {
    targetType: ReportTargetType;
    targetId: string;
    targetUserId: string;
    targetLabel: string;
    threadId?: string;
    messageExcerpt?: string;
  } | null;
  onClose: () => void;
  onSubmitReport: (payload: ReportPayload) => Promise<void> | void;
}

const REPORT_REASONS: { id: ReportReason; label: string; desc: string }[] = [
  {
    id: 'inappropriate',
    label: 'Inappropriate or explicit content',
    desc: 'Graphic, explicit, or non-compliant visual media or language.',
  },
  {
    id: 'harassment',
    label: 'Harassment or abusive behavior',
    desc: 'Targeted hostility, threats, or bullying.',
  },
  {
    id: 'spam',
    label: 'Spam or deceptive links',
    desc: 'Automated promotion, phishing, or repetitive noise.',
  },
  {
    id: 'impersonation',
    label: 'Impersonation',
    desc: 'Pretending to represent another creator or house.',
  },
  {
    id: 'misinformation',
    label: 'Misleading authenticity claim',
    desc: 'False provenance or fabricated attribution.',
  },
];

export const ReportModal: React.FC<ReportModalProps> = ({
  target,
  onClose,
  onSubmitReport,
}) => {
  const [reason, setReason] = useState<ReportReason>('inappropriate');
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  if (!target) return null;

  const targetTitle =
    target.targetType === 'post'
      ? 'Edition'
      : target.targetType === 'message'
        ? 'Message'
        : 'Account';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onSubmitReport({
        targetType: target.targetType,
        targetId: target.targetId,
        targetUserId: target.targetUserId,
        threadId: target.threadId,
        messageExcerpt: target.messageExcerpt,
        reason,
        details: details.trim(),
        alsoBlockUser: alsoBlock,
      });
      setDetails('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Report content"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md luxen-glass-elevated rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(5,8,22,0.92)] pb-safe max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-sky-300/12 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-400/35 flex items-center justify-center text-rose-300">
              <Flag className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-xl font-semibold text-[#F1F5FF]">
                Report {targetTitle}
              </h2>
              <p className="text-xs text-[#8B9BB8] truncate max-w-[230px]">
                {target.targetLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {target.targetType === 'message' && target.messageExcerpt && (
            <div className="p-3 rounded-xl bg-[#050816]/85 border border-rose-400/25">
              <p className="text-[11px] font-medium text-[#8B9BB8] mb-1">
                Reported Message Excerpt
              </p>
              <p className="text-xs text-[#F1F5FF] line-clamp-3">
                “{target.messageExcerpt}”
              </p>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#8B9BB8]">Select a reason</p>
            {REPORT_REASONS.map((item) => {
              const selected = reason === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setReason(item.id)}
                  className={`w-full p-3 rounded-xl text-left border transition-all ${
                    selected
                      ? 'bg-gradient-to-r from-[#2563EB]/20 to-[#9333EA]/20 border-[#38BDF8] text-[#F1F5FF]'
                      : 'bg-[#050816]/75 border-sky-300/12 text-[#CBD5E1] hover:border-sky-300/30'
                  }`}
                >
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p className="text-[11px] text-[#8B9BB8] mt-0.5">{item.desc}</p>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
              Additional Context (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={BLUEPRINT_LIMITS.REPORT_DETAILS_MAX}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide details for LUXEN moderation..."
              className="w-full p-3 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          <label className="flex items-center gap-3 p-3 rounded-xl bg-[#050816]/70 border border-sky-300/12 cursor-pointer">
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
              className="w-4 h-4 accent-[#38BDF8] rounded"
            />
            <span className="text-xs text-[#CBD5E1] flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />
              <span>Also block this account and hide all their posts</span>
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold shadow-[0_0_20px_rgba(99,102,241,0.38)] hover:brightness-110 disabled:opacity-50 transition-all"
          >
            {submitting ? 'Submitting Report...' : 'Submit Report'}
          </button>
        </form>
      </div>
    </div>
  );
};
