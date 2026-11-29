import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  CalendarClock,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crop,
  Flag,
  Heart,
  Image as ImageIcon,
  ImagePlus,
  MessageCircle,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { CURATED_UPLOAD_PRESETS, PHOTO_FILTERS } from '../data/mockData';
import {
  DiscoverCategory,
  PhotoFilterId,
  PostItem,
  StoryItem,
  UserProfile,
} from '../types/luxen';
import {
  BLUEPRINT_LIMITS,
  compressImageDataUrl,
  normalizeUsername,
  validateUsername,
} from '../utils/moderation';
import { CreatorAvatar, PostVisual, VerifiedMark } from './VisualMedia';

/* 1. Comments Bottom Sheet / Modal */
interface CommentsModalProps {
  post: PostItem | null;
  users: Record<string, UserProfile>;
  onClose: () => void;
  onAddComment: (postId: string, text: string) => void;
  onOpenAuthor: (userId: string) => void;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({
  post,
  users,
  onClose,
  onAddComment,
  onOpenAuthor,
}) => {
  const [commentText, setCommentText] = useState('');

  if (!post) return null;
  const author = users[post.authorId];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(post.id, commentText.trim());
    setCommentText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Comments"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg luxen-glass-elevated rounded-t-3xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-[0_24px_64px_rgba(5,8,22,0.85)]"
      >
        {/* Drag Handle on Mobile */}
        <div className="sm:hidden w-10 h-1 bg-sky-300/25 rounded-full mx-auto mt-3" />

        <div className="px-5 py-3.5 border-b border-sky-300/12 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F1F5FF]">Comments</h2>
            {author && (
              <p className="text-xs text-[#8B9BB8]">
                {author.name} · {post.comments.length}{' '}
                {post.comments.length === 1 ? 'note' : 'notes'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {post.comments.length > 0 ? (
            post.comments.map((c) => {
              const commentUser = users[c.authorId];
              return (
                <div key={c.id} className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthor(c.authorId);
                    }}
                    className="shrink-0"
                  >
                    <CreatorAvatar
                      user={
                        commentUser || {
                          name: c.authorName,
                          initials: c.authorInitials,
                          avatarUrl: c.authorAvatarUrl,
                          monogramTone: 'electric',
                        }
                      }
                      size="sm"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAuthor(c.authorId);
                        }}
                        className="font-semibold text-[#F1F5FF] hover:text-[#7DD3FC]"
                      >
                        {c.authorName}
                      </button>
                      <span className="text-[#64748B]">{c.createdAt}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#CBD5E1] leading-relaxed">{c.text}</p>
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-sm text-[#8B9BB8] text-center py-6">
              Be the first to share a note on this edition.
            </p>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-sky-300/12 bg-[#060A1C]/85 flex items-center gap-2 pb-safe"
        >
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Write a thoughtful comment..."
            aria-label="Add comment"
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
          />
          <button
            type="submit"
            disabled={!commentText.trim()}
            aria-label="Post comment"
            className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white font-semibold flex items-center justify-center shadow-[0_0_14px_rgba(99,102,241,0.35)] hover:brightness-110 disabled:opacity-40 transition-all"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

/* 2. Post Detail Modal */
interface PostDetailModalProps {
  post: PostItem | null;
  users: Record<string, UserProfile>;
  currentUserId: string;
  onClose: () => void;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onToggleFollow: (userId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onOpenAuthor: (userId: string) => void;
  onReportPost?: (post: PostItem) => void;
}

export const PostDetailModal: React.FC<PostDetailModalProps> = ({
  post,
  users,
  currentUserId,
  onClose,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onAddComment,
  onOpenAuthor,
  onReportPost,
}) => {
  const [reply, setReply] = useState('');

  if (!post) return null;
  const author = users[post.authorId];
  if (!author) return null;

  const isOwn = author.id === currentUserId;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim()) return;
    onAddComment(post.id, reply.trim());
    setReply('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edition detail"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl luxen-glass-elevated rounded-2xl overflow-hidden max-h-[92vh] grid grid-cols-1 md:grid-cols-2 shadow-[0_24px_64px_rgba(5,8,22,0.9)]"
      >
        <div className="bg-[#050816] flex items-center justify-center overflow-hidden">
          <PostVisual
            mediaType={post.mediaType}
            imageUrl={post.imageUrl}
            videoUrl={post.videoUrl}
            plateId={post.plateId}
            photoFilter={post.photoFilter}
            alt={post.caption}
            aspectRatio="4/3"
            className="h-full"
          />
        </div>

        <div className="flex flex-col max-h-[60vh] md:max-h-[92vh]">
          {/* Header */}
          <div className="p-4 border-b border-sky-300/12 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuthor(author.id);
              }}
              className="flex items-center gap-3 min-w-0 text-left group"
            >
              <CreatorAvatar user={author} size="sm" ring="prism" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F1F5FF] group-hover:text-[#7DD3FC] truncate flex items-center gap-1">
                  {author.name}
                  {author.verified && <VerifiedMark />}
                </p>
                <p className="text-xs text-[#8B9BB8] truncate">
                  {post.location} · {post.createdAt}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5">
              {!isOwn && (
                <>
                  <button
                    type="button"
                    onClick={() => onToggleFollow(author.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      author.isFollowing || author.followStatus === 'pending'
                        ? 'bg-[#0F1734] text-[#7DD3FC] border border-[#38BDF8]/30'
                        : 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_12px_rgba(99,102,241,0.3)]'
                    }`}
                  >
                    {author.followStatus === 'pending'
                      ? 'Requested'
                      : author.isFollowing
                        ? 'Following'
                        : 'Follow'}
                  </button>
                  {onReportPost && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onReportPost(post);
                      }}
                      aria-label="Report post"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-rose-300"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close detail"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Caption & Comments */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div>
              <span className="text-xs text-[#38BDF8] font-medium">
                {post.category} · @{author.handle}
              </span>
              <p className="mt-1.5 text-sm leading-relaxed text-[#E2E8F0]">{post.caption}</p>
            </div>

            <div className="pt-3 border-t border-sky-300/12 space-y-3">
              {post.comments.map((c) => (
                <div key={c.id} className="text-sm">
                  <span className="font-semibold text-[#7DD3FC] mr-2">{c.authorName}</span>
                  <span className="text-[#CBD5E1]">{c.text}</span>
                </div>
              ))}
              {post.comments.length === 0 && (
                <p className="text-xs text-[#64748B]">No comments yet.</p>
              )}
            </div>
          </div>

          {/* Actions & Reply */}
          <div className="p-4 border-t border-sky-300/12 bg-[#060A1C]/85 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onToggleLike(post.id)}
                  className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      post.isLiked ? 'text-[#C084FC] fill-[#A855F7]' : 'text-[#CBD5E1]'
                    }`}
                  />
                  <span className="tabular-nums">{post.likesCount.toLocaleString()}</span>
                </button>
                <span className="flex items-center gap-1.5 text-xs text-[#8B9BB8] tabular-nums">
                  <MessageCircle className="w-5 h-5" />
                  {post.comments.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onToggleSave(post.id)}
                aria-label="Save post"
                className="p-1.5"
              >
                <Bookmark
                  className={`w-5 h-5 ${
                    post.isSaved ? 'text-[#38BDF8] fill-[#38BDF8]' : 'text-[#CBD5E1]'
                  }`}
                />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
              />
              <button
                type="submit"
                disabled={!reply.trim()}
                className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-xs font-semibold disabled:opacity-40"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 3. Create Post Modal */
type CropRatioId = '1/1' | '4/5' | '16/9';

const CROP_RATIOS: {
  id: CropRatioId;
  label: string;
  hint: string;
  outWidth: number;
  outHeight: number;
}[] = [
  { id: '1/1', label: '1:1', hint: 'Square', outWidth: 1080, outHeight: 1080 },
  { id: '4/5', label: '4:5', hint: 'Portrait', outWidth: 1080, outHeight: 1350 },
  { id: '16/9', label: '16:9', hint: 'Wide', outWidth: 1280, outHeight: 720 },
];

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getDefaultScheduleDate(): Date {
  return new Date(Date.now() + 60 * 60 * 1000);
}

interface CreatePostModalProps {
  isOpen: boolean;
  initialMedia?: { type: 'image' | 'video'; url: string } | null;
  onClose: () => void;
  onPublish: (payload: {
    caption: string;
    location: string;
    category: Exclude<DiscoverCategory, 'All'>;
    mediaType: 'image' | 'video';
    imageUrl?: string;
    videoUrl?: string;
    photoFilter: PhotoFilterId;
    aspectRatio: CropRatioId;
    scheduledFor?: Date;
  }) => Promise<void> | void;
}

export const CreatePostModal: React.FC<CreatePostModalProps> = ({
  isOpen,
  initialMedia,
  onClose,
  onPublish,
}) => {
  const [step, setStep] = useState<'crop' | 'style'>('crop');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [sourceImageUrl, setSourceImageUrl] = useState(CURATED_UPLOAD_PRESETS[0].url);
  const [croppedImageUrl, setCroppedImageUrl] = useState(CURATED_UPLOAD_PRESETS[0].url);
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined);
  const [aspectRatio, setAspectRatio] = useState<CropRatioId>('4/5');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const [photoFilter, setPhotoFilter] = useState<PhotoFilterId>('original');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('Milan, Italy');
  const [category, setCategory] =
    useState<Exclude<DiscoverCategory, 'All'>>('Architecture');
  const [publishMode, setPublishMode] = useState<'now' | 'schedule'>('now');
  const [scheduledAtInput, setScheduledAtInput] = useState(() =>
    toLocalDateTimeInputValue(getDefaultScheduleDate())
  );
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cropBoxRef = useRef<HTMLDivElement | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (!isOpen) return;
    setStep('crop');
    setPhotoFilter('original');
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setPublishMode('now');
    setScheduledAtInput(toLocalDateTimeInputValue(getDefaultScheduleDate()));
    setScheduleError(null);
    setSubmitting(false);
    if (initialMedia) {
      if (initialMedia.type === 'video') {
        setMediaType('video');
        setVideoUrl(initialMedia.url);
      } else {
        setMediaType('image');
        setVideoUrl(undefined);
        setSourceImageUrl(initialMedia.url);
        setCroppedImageUrl(initialMedia.url);
      }
    } else {
      setMediaType('image');
      setVideoUrl(undefined);
    }
  }, [isOpen, initialMedia]);

  const clampOffset = (nextX: number, nextY: number, targetZoom: number) => {
    const box = cropBoxRef.current?.getBoundingClientRect();
    if (!box || naturalSize.w === 0 || naturalSize.h === 0) {
      return { x: 0, y: 0 };
    }
    const baseScale = Math.max(box.width / naturalSize.w, box.height / naturalSize.h);
    const scale = baseScale * targetZoom;
    const dispW = naturalSize.w * scale;
    const dispH = naturalSize.h * scale;
    const maxX = Math.max(0, (dispW - box.width) / 2);
    const maxY = Math.max(0, (dispH - box.height) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  };

  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aspectRatio, zoom, naturalSize.w, naturalSize.h]);

  if (!isOpen) return null;

  const activeFilterMeta =
    PHOTO_FILTERS.find((f) => f.id === photoFilter) || PHOTO_FILTERS[0];
  const activeRatioMeta =
    CROP_RATIOS.find((r) => r.id === aspectRatio) || CROP_RATIOS[1];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      const nextVideoUrl = URL.createObjectURL(file);
      setMediaType('video');
      setVideoUrl(nextVideoUrl);
      setStep('crop');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaType('image');
        setVideoUrl(undefined);
        setSourceImageUrl(reader.result);
        setCroppedImageUrl(reader.result);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setStep('crop');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPreset = (url: string, presetCategory: Exclude<DiscoverCategory, 'All'>) => {
    setMediaType('image');
    setVideoUrl(undefined);
    setSourceImageUrl(url);
    setCroppedImageUrl(url);
    setCategory(presetCategory);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mediaType === 'video') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || mediaType === 'video') return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const renderCroppedDataUrl = (): string => {
    const img = cropImgRef.current;
    const box = cropBoxRef.current?.getBoundingClientRect();
    if (!img || !box || img.naturalWidth === 0 || img.naturalHeight === 0) {
      return sourceImageUrl;
    }

    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    const baseScale = Math.max(box.width / natW, box.height / natH);
    const scale = baseScale * zoom;
    const dispW = natW * scale;
    const dispH = natH * scale;

    const cropXDisp = (dispW - box.width) / 2 - offset.x;
    const cropYDisp = (dispH - box.height) / 2 - offset.y;

    const sx = Math.max(0, cropXDisp / scale);
    const sy = Math.max(0, cropYDisp / scale);
    const sw = Math.min(natW - sx, box.width / scale);
    const sh = Math.min(natH - sy, box.height / scale);

    const canvas = document.createElement('canvas');
    canvas.width = activeRatioMeta.outWidth;
    canvas.height = activeRatioMeta.outHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return sourceImageUrl;

    try {
      ctx.drawImage(
        img,
        sx,
        sy,
        sw,
        sh,
        0,
        0,
        activeRatioMeta.outWidth,
        activeRatioMeta.outHeight
      );
      return canvas.toDataURL('image/jpeg', 0.92);
    } catch {
      return sourceImageUrl;
    }
  };

  const handleApplyCropAndContinue = () => {
    if (mediaType === 'image') {
      const output = renderCroppedDataUrl();
      setCroppedImageUrl(output);
    }
    setStep('style');
  };

  const applyQuickSchedulePreset = (preset: '1h' | 'tomorrow9' | '3d') => {
    const base = new Date();
    if (preset === '1h') {
      base.setHours(base.getHours() + 1);
    } else if (preset === 'tomorrow9') {
      base.setDate(base.getDate() + 1);
      base.setHours(9, 0, 0, 0);
    } else {
      base.setDate(base.getDate() + 3);
      base.setHours(18, 0, 0, 0);
    }
    setScheduledAtInput(toLocalDateTimeInputValue(base));
    setScheduleError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() || submitting) return;

    let scheduledFor: Date | undefined;
    if (publishMode === 'schedule') {
      const parsed = new Date(scheduledAtInput);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now() + 30_000) {
        setScheduleError('Please choose a date and time in the future.');
        return;
      }
      scheduledFor = parsed;
    }

    setScheduleError(null);
    setSubmitting(true);
    try {
      await onPublish({
        caption: caption.trim(),
        location: location.trim() || 'Milan, Italy',
        category,
        mediaType,
        imageUrl: mediaType === 'image' ? croppedImageUrl : undefined,
        videoUrl: mediaType === 'video' ? videoUrl : undefined,
        photoFilter,
        aspectRatio,
        scheduledFor,
      });
      setCaption('');
      setPhotoFilter('original');
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setPublishMode('now');
      setStep('crop');
      onClose();
    } catch (err) {
      setScheduleError(
        err instanceof Error ? err.message : 'Unable to save edition. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const baseScale =
    cropBoxRef.current && naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(
          cropBoxRef.current.clientWidth / naturalSize.w,
          cropBoxRef.current.clientHeight / naturalSize.h
        )
      : 1;

  const cropBoxClass =
    aspectRatio === '1/1'
      ? 'w-full max-w-[300px] aspect-square'
      : aspectRatio === '4/5'
        ? 'w-full max-w-[272px] aspect-[4/5]'
        : 'w-full aspect-video';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create new post"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg luxen-glass-elevated rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-[0_24px_64px_rgba(5,8,22,0.9)]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-sky-300/12 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F1F5FF]">New Edition</h2>
            <p className="text-xs text-[#8B9BB8]">
              {step === 'crop'
                ? mediaType === 'video'
                  ? 'Preview video and select aspect ratio'
                  : 'Select aspect ratio and frame your shot'
                : 'Apply film grade and publish'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two-Step Segmented Bar */}
        <div className="px-5 pt-4">
          <div
            role="tablist"
            aria-label="Composer steps"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#050816]/80 border border-sky-300/15"
          >
            <button
              type="button"
              role="tab"
              aria-selected={step === 'crop'}
              onClick={() => setStep('crop')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                step === 'crop'
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_12px_rgba(99,102,241,0.35)]'
                  : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              <span>{mediaType === 'video' ? '1. Frame Video' : '1. Crop Frame'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={step === 'style'}
              onClick={handleApplyCropAndContinue}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                step === 'style'
                  ? 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white shadow-[0_0_12px_rgba(99,102,241,0.35)]'
                  : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>2. Filters &amp; Post</span>
            </button>
          </div>
        </div>

        {step === 'crop' ? (
          <div className="p-5 space-y-4">
            {/* Aspect Ratio Selector */}
            <div className="flex items-center justify-between gap-2">
              <div
                role="radiogroup"
                aria-label="Crop aspect ratio"
                className="flex items-center gap-2"
              >
                {CROP_RATIOS.map((ratio) => {
                  const active = aspectRatio === ratio.id;
                  return (
                    <button
                      key={ratio.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setAspectRatio(ratio.id)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[#0F1734] text-[#7DD3FC] border border-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.25)]'
                          : 'bg-[#050816]/75 text-[#8B9BB8] border border-sky-300/15 hover:text-[#F1F5FF]'
                      }`}
                    >
                      <span className="tabular-nums">{ratio.label}</span>
                      <span className="text-[10px] opacity-75">{ratio.hint}</span>
                    </button>
                  );
                })}
              </div>

              <label className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#050816]/80 border border-[#38BDF8]/35 text-xs font-semibold text-[#7DD3FC] flex items-center gap-1.5 cursor-pointer hover:border-[#A855F7]/60 transition-colors whitespace-nowrap shrink-0">
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Library</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Interactive Pan & Zoom Crop Viewport (or Video Framing Preview) */}
            <div className="bg-[#050816]/90 rounded-2xl p-3 border border-sky-300/12 flex items-center justify-center">
              <div
                ref={cropBoxRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`relative ${cropBoxClass} overflow-hidden rounded-xl border-2 border-[#38BDF8]/80 shadow-[0_0_24px_rgba(56,189,248,0.2)] ${
                  mediaType === 'video' ? '' : 'cursor-grab active:cursor-grabbing touch-none'
                } select-none bg-[#0B1126] transition-all duration-200`}
              >
                {mediaType === 'video' && videoUrl ? (
                  <video
                    src={videoUrl}
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <img
                      ref={cropImgRef}
                      src={sourceImageUrl}
                      alt="Crop preview"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onLoad={(e) => {
                        const el = e.currentTarget;
                        setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                      }}
                      style={{
                        width: naturalSize.w ? `${naturalSize.w * baseScale}px` : '100%',
                        height: naturalSize.h ? `${naturalSize.h * baseScale}px` : '100%',
                        transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                      }}
                      className="absolute top-1/2 left-1/2 max-w-none pointer-events-none select-none object-cover"
                    />

                    {/* Rule-of-Thirds Grid Overlay */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3"
                    >
                      <div className="border-r border-b border-sky-200/20" />
                      <div className="border-r border-b border-sky-200/20" />
                      <div className="border-b border-sky-200/20" />
                      <div className="border-r border-b border-sky-200/20" />
                      <div className="border-r border-b border-sky-200/20" />
                      <div className="border-b border-sky-200/20" />
                      <div className="border-r border-sky-200/20" />
                      <div className="border-r border-sky-200/20" />
                      <div />
                    </div>

                    {/* Corner Framing Brackets */}
                    <span className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#7DD3FC] pointer-events-none" />
                    <span className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#7DD3FC] pointer-events-none" />
                    <span className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#C084FC] pointer-events-none" />
                    <span className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#C084FC] pointer-events-none" />
                  </>
                )}
              </div>
            </div>

            {/* Zoom & Reset Controls (for Images) */}
            {mediaType === 'image' && (
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-[#8B9BB8] shrink-0">Zoom</span>
                <input
                  type="range"
                  min={1}
                  max={2.2}
                  step={0.05}
                  value={zoom}
                  aria-label="Crop zoom"
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="flex-1 accent-[#38BDF8] cursor-pointer"
                />
                <span className="text-xs font-medium text-[#7DD3FC] tabular-nums w-10 text-right">
                  {zoom.toFixed(1)}x
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  aria-label="Reset crop"
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#050816]/80 border border-sky-300/15 text-xs text-[#CBD5E1] hover:text-[#7DD3FC] flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            )}

            {/* Studio Plate Quick Selector */}
            <div>
              <p className="text-xs font-medium text-[#8B9BB8] mb-2">Or select studio plate</p>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {CURATED_UPLOAD_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectPreset(preset.url, preset.category)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-all ${
                      mediaType === 'image' && sourceImageUrl === preset.url
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white border-transparent shadow-[0_0_12px_rgba(99,102,241,0.3)]'
                        : 'bg-[#050816]/80 text-[#CBD5E1] border-sky-300/15 hover:border-[#38BDF8]/40'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplyCropAndContinue}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(99,102,241,0.4)] hover:brightness-110 transition-all"
            >
              <Check className="w-4 h-4" />
              <span>
                {mediaType === 'video'
                  ? `Apply ${activeRatioMeta.label} Frame & Continue`
                  : `Apply ${activeRatioMeta.label} Crop & Continue`}
              </span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Cropped & Filtered Preview */}
            <div className="relative rounded-2xl overflow-hidden border border-sky-300/20 bg-[#050816] flex items-center justify-center">
              <div
                className={
                  aspectRatio === '4/5'
                    ? 'w-full max-w-[260px]'
                    : aspectRatio === '1/1'
                      ? 'w-full max-w-[290px]'
                      : 'w-full'
                }
              >
                <PostVisual
                  mediaType={mediaType}
                  imageUrl={mediaType === 'image' ? croppedImageUrl : undefined}
                  videoUrl={mediaType === 'video' ? videoUrl : undefined}
                  photoFilter={photoFilter}
                  alt="Media post preview"
                  aspectRatio={aspectRatio}
                />
              </div>
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#050816]/75 backdrop-blur-md border border-sky-300/20 text-[11px] font-medium text-[#7DD3FC]">
                {activeRatioMeta.label} · {activeFilterMeta.label}
              </div>
              <button
                type="button"
                onClick={() => setStep('crop')}
                className="absolute bottom-3 right-3 min-h-[36px] px-3 py-1.5 rounded-xl bg-[#050816]/85 backdrop-blur-md border border-[#38BDF8]/40 text-xs font-semibold text-[#7DD3FC] flex items-center gap-1.5 hover:border-[#A855F7]/60 transition-colors"
              >
                <Crop className="w-3.5 h-3.5" />
                <span>{mediaType === 'video' ? 'Reframe' : 'Re-crop'}</span>
              </button>
            </div>

            {/* Black & White / Vintage Film Filter Strip */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-[#8B9BB8]">
                  Film &amp; Monochrome Grade
                </p>
                <span className="text-[11px] text-[#38BDF8] font-medium">
                  {activeFilterMeta.label}
                </span>
              </div>
              <div
                role="radiogroup"
                aria-label="Photo filter presets"
                className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1"
              >
                {PHOTO_FILTERS.map((filter) => {
                  const isSelected = photoFilter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setPhotoFilter(filter.id)}
                      className="shrink-0 w-20 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-xl transition-transform active:scale-95"
                    >
                      <div
                        className={`w-20 h-14 rounded-xl overflow-hidden border-2 transition-all ${
                          isSelected
                            ? 'border-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                            : 'border-sky-300/15 group-hover:border-sky-300/40'
                        }`}
                      >
                        <PostVisual
                          mediaType={mediaType}
                          imageUrl={mediaType === 'image' ? croppedImageUrl : undefined}
                          videoUrl={mediaType === 'video' ? videoUrl : undefined}
                          photoFilter={filter.id}
                          alt={`${filter.label} filter preview`}
                          aspectRatio="4/3"
                          showVideoControls={false}
                          className="h-full"
                        />
                      </div>
                      <p
                        className={`mt-1 text-[11px] font-medium truncate text-center ${
                          isSelected ? 'text-[#7DD3FC]' : 'text-[#8B9BB8]'
                        }`}
                      >
                        {filter.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as Exclude<DiscoverCategory, 'All'>)
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] focus:outline-none focus:border-[#38BDF8]"
                >
                  <option value="Architecture">Architecture</option>
                  <option value="Horology">Horology</option>
                  <option value="Atelier">Atelier</option>
                  <option value="Gastronomy">Gastronomy</option>
                  <option value="Automotive">Automotive</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                Editorial Caption
              </label>
              <textarea
                rows={3}
                required
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Share the story, material, or light study behind this frame..."
                className="w-full p-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            {/* Publish Timing: Publish Now vs Schedule */}
            <div className="p-3.5 rounded-2xl bg-[#050816]/80 border border-sky-300/15 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#8B9BB8] flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Release Timing</span>
                </span>
                <div
                  role="radiogroup"
                  aria-label="Release timing"
                  className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-[#0B1126] border border-sky-300/15"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={publishMode === 'now'}
                    onClick={() => {
                      setPublishMode('now');
                      setScheduleError(null);
                    }}
                    className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                      publishMode === 'now'
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white'
                        : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
                    }`}
                  >
                    Publish Now
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={publishMode === 'schedule'}
                    onClick={() => {
                      setPublishMode('schedule');
                      setScheduleError(null);
                      const currentParsed = new Date(scheduledAtInput);
                      if (
                        Number.isNaN(currentParsed.getTime()) ||
                        currentParsed.getTime() <= Date.now()
                      ) {
                        setScheduledAtInput(
                          toLocalDateTimeInputValue(getDefaultScheduleDate())
                        );
                      }
                    }}
                    className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all whitespace-nowrap ${
                      publishMode === 'schedule'
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white'
                        : 'text-[#8B9BB8] hover:text-[#F1F5FF]'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>Schedule</span>
                  </button>
                </div>
              </div>

              {publishMode === 'schedule' && (
                <div className="space-y-2.5 pt-1 border-t border-sky-300/10">
                  <div>
                    <label
                      htmlFor="schedule-datetime-input"
                      className="block text-[11px] font-medium text-[#CBD5E1] mb-1.5"
                    >
                      Select Future Date &amp; Time
                    </label>
                    <input
                      id="schedule-datetime-input"
                      type="datetime-local"
                      min={toLocalDateTimeInputValue(new Date(Date.now() + 60_000))}
                      value={scheduledAtInput}
                      onChange={(e) => {
                        setScheduledAtInput(e.target.value);
                        setScheduleError(null);
                      }}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B1126] border border-[#38BDF8]/35 text-sm text-[#F1F5FF] [color-scheme:dark] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyQuickSchedulePreset('1h')}
                      className="px-2.5 py-1 rounded-lg bg-[#0B1126] border border-sky-300/15 hover:border-[#38BDF8]/40 text-[11px] font-medium text-[#CBD5E1]"
                    >
                      In 1 hour
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickSchedulePreset('tomorrow9')}
                      className="px-2.5 py-1 rounded-lg bg-[#0B1126] border border-sky-300/15 hover:border-[#38BDF8]/40 text-[11px] font-medium text-[#CBD5E1]"
                    >
                      Tomorrow 9:00 AM
                    </button>
                    <button
                      type="button"
                      onClick={() => applyQuickSchedulePreset('3d')}
                      className="px-2.5 py-1 rounded-lg bg-[#0B1126] border border-sky-300/15 hover:border-[#38BDF8]/40 text-[11px] font-medium text-[#CBD5E1]"
                    >
                      In 3 days
                    </button>
                  </div>

                  {scheduleError ? (
                    <p className="text-xs text-rose-300">{scheduleError}</p>
                  ) : (
                    (() => {
                      const d = new Date(scheduledAtInput);
                      return !Number.isNaN(d.getTime()) ? (
                        <p className="text-[11px] text-[#7DD3FC]">
                          Scheduled for{' '}
                          {d.toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </p>
                      ) : null;
                    })()
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!caption.trim() || submitting}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(99,102,241,0.4)] hover:brightness-110 disabled:opacity-40 transition-all"
            >
              {publishMode === 'schedule' && <CalendarClock className="w-4 h-4" />}
              <span>
                {submitting
                  ? publishMode === 'schedule'
                    ? 'Scheduling Edition...'
                    : 'Publishing...'
                  : publishMode === 'schedule'
                    ? 'Schedule Edition'
                    : 'Publish to LUXEN'}
              </span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

/* 4. Story Viewer Modal */
interface StoryViewerModalProps {
  stories: StoryItem[];
  activeStoryId: string | null;
  users: Record<string, UserProfile>;
  onClose: () => void;
  onSelectStory: (storyId: string) => void;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  stories,
  activeStoryId,
  users,
  onClose,
  onSelectStory,
}) => {
  const currentIndex = stories.findIndex((s) => s.id === activeStoryId);

  useEffect(() => {
    if (currentIndex === -1) return;
    const timer = window.setTimeout(() => {
      if (currentIndex < stories.length - 1) {
        onSelectStory(stories[currentIndex + 1].id);
      } else {
        onClose();
      }
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [currentIndex, stories, onSelectStory, onClose]);

  if (currentIndex === -1) return null;
  const story = stories[currentIndex];
  const author = users[story.authorId];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/95 backdrop-blur-md flex items-center justify-center p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md h-full sm:h-[82vh] bg-[#0B1126] sm:rounded-3xl overflow-hidden border border-sky-300/20 flex flex-col shadow-[0_24px_64px_rgba(37,99,235,0.25)]"
      >
        {/* Progress Bars */}
        <div className="absolute top-3 inset-x-3 z-20 flex gap-1.5">
          {stories.map((s, idx) => (
            <div key={s.id} className="h-1 flex-1 rounded-full bg-white/20 overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r from-[#38BDF8] to-[#A855F7] transition-all duration-300 ${
                  idx <= currentIndex ? 'w-full' : 'w-0'
                }`}
              />
            </div>
          ))}
        </div>

        {/* Author Header */}
        <div className="absolute top-7 inset-x-4 z-20 flex items-center justify-between">
          {author && (
            <div className="flex items-center gap-2.5">
              <CreatorAvatar user={author} size="sm" ring="prism" />
              <div>
                <p className="text-sm font-semibold text-[#F1F5FF] drop-shadow">{author.name}</p>
                <p className="text-[11px] text-[#7DD3FC] drop-shadow">
                  {story.title} · {story.createdAt}
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#050816]/60 text-white backdrop-blur-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Media */}
        <div className="relative flex-1 bg-[#050816]">
          <PostVisual
            imageUrl={story.imageUrl}
            plateId={story.plateId}
            alt={story.subtitle}
            aspectRatio="3/4"
            className="h-full"
          />

          {/* Prev / Next Hit Zones */}
          {currentIndex > 0 && (
            <button
              type="button"
              aria-label="Previous story"
              onClick={() => onSelectStory(stories[currentIndex - 1].id)}
              className="absolute left-2 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#050816]/60 text-white flex items-center justify-center hover:bg-[#050816]/85"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {currentIndex < stories.length - 1 && (
            <button
              type="button"
              aria-label="Next story"
              onClick={() => onSelectStory(stories[currentIndex + 1].id)}
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-[#050816]/60 text-white flex items-center justify-center hover:bg-[#050816]/85"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-[#050816]/95 via-[#050816]/55 to-transparent">
            <p className="font-display text-2xl font-semibold text-[#F1F5FF]">{story.title}</p>
            <p className="mt-1 text-sm text-[#CBD5E1]">{story.subtitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 5. Edit Profile Modal */
interface EditProfileModalProps {
  isOpen: boolean;
  profile: UserProfile;
  capturedAvatarUrl?: string | null;
  onClearCapturedAvatar?: () => void;
  onRequestAvatarCamera: () => void;
  onClose: () => void;
  onSave: (updates: {
    name: string;
    handle: string;
    role: string;
    location: string;
    bio: string;
    avatarUrl?: string;
    removeAvatar?: boolean;
    isPrivate: boolean;
  }) => Promise<void> | void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  isOpen,
  profile,
  capturedAvatarUrl,
  onClearCapturedAvatar,
  onRequestAvatarCamera,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState(profile.handle);
  const [role, setRole] = useState(profile.role);
  const [location, setLocation] = useState(profile.location);
  const [bio, setBio] = useState(profile.bio);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [isPrivate, setIsPrivate] = useState(Boolean(profile.isPrivate));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const avatarGalleryRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(profile.name);
    setHandle(profile.handle);
    setRole(profile.role);
    setLocation(profile.location);
    setBio(profile.bio);
    setAvatarUrl(profile.avatarUrl);
    setRemoveAvatar(false);
    setIsPrivate(Boolean(profile.isPrivate));
    setErrorMsg(null);
  }, [profile, isOpen]);

  useEffect(() => {
    if (capturedAvatarUrl) {
      compressImageDataUrl(
        capturedAvatarUrl,
        320,
        BLUEPRINT_LIMITS.AVATAR_URL_MAX,
        true
      ).then((compressed) => {
        setAvatarUrl(compressed);
        setRemoveAvatar(false);
        onClearCapturedAvatar?.();
      });
    }
  }, [capturedAvatarUrl, onClearCapturedAvatar]);

  if (!isOpen) return null;

  const handleGalleryAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressImageDataUrl(
          reader.result,
          320,
          BLUEPRINT_LIMITS.AVATAR_URL_MAX,
          true
        );
        setAvatarUrl(compressed);
        setRemoveAvatar(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Display name is required.');
      return;
    }

    const cleanHandle = normalizeUsername(handle);
    const unameCheck = validateUsername(cleanHandle);
    if (!unameCheck.valid) {
      setErrorMsg(unameCheck.error || 'Invalid username.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        handle: cleanHandle,
        role: role.trim(),
        location: location.trim(),
        bio: bio.trim(),
        avatarUrl: removeAvatar ? undefined : avatarUrl,
        removeAvatar,
        isPrivate,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save profile changes.');
    } finally {
      setSaving(false);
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
        aria-label="Edit profile"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md luxen-glass-elevated rounded-t-3xl sm:rounded-2xl max-h-[92vh] overflow-y-auto shadow-[0_24px_64px_rgba(5,8,22,0.9)]"
      >
        <div className="px-5 py-4 border-b border-sky-300/12 flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#F1F5FF]">Edit Profile</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit profile"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 pb-safe">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/35 text-xs text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {/* Profile Photo Upload (Camera + Gallery) */}
          <div className="p-4 rounded-2xl bg-[#050816]/75 border border-sky-300/12 flex items-center gap-4">
            <CreatorAvatar
              user={{
                name: name || profile.name,
                initials: profile.initials,
                avatarUrl: removeAvatar ? undefined : avatarUrl,
                monogramTone: profile.monogramTone,
              }}
              size="lg"
              ring="prism"
            />
            <div className="flex-1 min-w-0 space-y-2">
              <p className="text-xs font-medium text-[#CBD5E1]">Profile Photo</p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onRequestAvatarCamera}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => avatarGalleryRef.current?.click()}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0F1734] border border-[#38BDF8]/35 text-[#7DD3FC] text-xs font-semibold flex items-center gap-1.5"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Gallery</span>
                </button>
                {avatarUrl && !removeAvatar && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl(undefined);
                      setRemoveAvatar(true);
                    }}
                    aria-label="Remove profile photo"
                    className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-rose-300 hover:bg-rose-500/10 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <input
                ref={avatarGalleryRef}
                type="file"
                accept="image/*"
                onChange={handleGalleryAvatar}
                className="sr-only"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.FULL_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                Username
              </label>
              <div className="relative">
                <span className="text-sm text-[#38BDF8] font-semibold absolute left-3 top-1/2 -translate-y-1/2">
                  @
                </span>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.USERNAME_MAX}
                  value={handle}
                  onChange={(e) => setHandle(normalizeUsername(e.target.value))}
                  className="w-full min-h-[42px] pl-7 pr-3 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                Discipline / Title
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.ROLE_MAX}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">
                Location
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8B9BB8] mb-1.5">Bio</label>
            <textarea
              rows={3}
              maxLength={BLUEPRINT_LIMITS.BIO_MAX}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[#050816]/85 border border-sky-300/15 text-sm text-[#F1F5FF] focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          {/* Account Privacy Quick Switch */}
          <div className="p-3.5 rounded-xl bg-[#050816]/75 border border-sky-300/12 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#F1F5FF]">Private Account</p>
              <p className="text-[11px] text-[#8B9BB8]">
                Approve followers before they can see your posts
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPrivate}
              onClick={() => setIsPrivate((v) => !v)}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                isPrivate
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA]'
                  : 'bg-[#121B3A] border border-sky-300/20'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                  isPrivate ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold shadow-[0_0_20px_rgba(99,102,241,0.38)] hover:brightness-110 disabled:opacity-50 transition-all"
          >
            {saving ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
};
