import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  Square,
  Video,
  X,
} from 'lucide-react';

export interface SelectedMediaPayload {
  type: 'image' | 'video';
  url: string;
}

/* 1. Media Source Action Sheet triggered by (+) button */
interface MediaSourceSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCamera: () => void;
  onSelectGalleryMedia: (media: SelectedMediaPayload) => void;
}

export const MediaSourceSheet: React.FC<MediaSourceSheetProps> = ({
  isOpen,
  onClose,
  onOpenCamera,
  onSelectGalleryMedia,
}) => {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('video/')) {
      const videoUrl = URL.createObjectURL(file);
      onSelectGalleryMedia({ type: 'video', url: videoUrl });
      e.target.value = '';
      onClose();
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelectGalleryMedia({ type: 'image', url: reader.result });
        onClose();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Create new edition"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md luxen-glass-elevated rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(5,8,22,0.9)] pb-safe luxen-page-enter"
      >
        <div className="sm:hidden w-10 h-1 bg-sky-300/25 rounded-full mx-auto mt-3" />

        <div className="px-5 py-4 border-b border-sky-300/12 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F1F5FF]">
              Create Edition
            </h2>
            <p className="text-xs text-[#8B9BB8]">
              Capture live or select a photo or video from your library
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {/* Option 1: Take Photo/Video */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCamera();
            }}
            className="w-full min-h-[68px] p-4 rounded-2xl bg-gradient-to-r from-[#2563EB]/20 via-[#6366F1]/20 to-[#9333EA]/20 border border-[#38BDF8]/35 hover:border-[#38BDF8]/70 hover:shadow-[0_0_24px_rgba(56,189,248,0.2)] flex items-center gap-4 text-left transition-all group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(99,102,241,0.4)] group-hover:scale-105 transition-transform">
              <Camera className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#F1F5FF]">Take Photo/Video</p>
              <p className="text-xs text-[#8B9BB8] mt-0.5">
                Open your camera to capture a photo or record video
              </p>
            </div>
          </button>

          {/* Option 2: Choose from Gallery */}
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="w-full min-h-[68px] p-4 rounded-2xl luxen-glass hover:border-[#A855F7]/60 hover:shadow-[0_0_24px_rgba(168,85,247,0.18)] flex items-center gap-4 text-left transition-all group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <span className="w-12 h-12 rounded-xl bg-[#0F1734] border border-sky-300/25 text-[#7DD3FC] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <ImageIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#F1F5FF]">Choose from Gallery</p>
              <p className="text-xs text-[#8B9BB8] mt-0.5">
                Select photos and videos from your device library
              </p>
            </div>
          </button>

          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleGalleryChange}
            className="sr-only"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
};

/* 2. Live Camera Capture Modal (Photo & Video + Native Camera Fallback) */
interface CameraCaptureModalProps {
  isOpen: boolean;
  photoOnly?: boolean;
  onClose: () => void;
  onCaptureComplete: (media: SelectedMediaPayload) => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  photoOnly = false,
  onClose,
  onCaptureComplete,
}) => {
  const [captureMode, setCaptureMode] = useState<'photo' | 'video'>('photo');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [capturedMedia, setCapturedMedia] = useState<SelectedMediaPayload | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const stopStream = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore stop errors
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopStream();
      setCapturedMedia(null);
      setCameraError(null);
      setRecordSeconds(0);
      return;
    }
    if (photoOnly) {
      setCaptureMode('photo');
    }

    if (capturedMedia) {
      stopStream();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Live camera preview is unavailable in this browser. Use your device camera below.'
        );
        return;
      }

      setIsStarting(true);
      setCameraError(null);
      stopStream();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: captureMode === 'video',
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } catch {
        // Retry without audio in case microphone permission is denied while camera is allowed
        if (captureMode === 'video') {
          try {
            const videoOnlyStream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: facingMode } },
              audio: false,
            });
            if (!cancelled) {
              streamRef.current = videoOnlyStream;
              if (videoRef.current) {
                videoRef.current.srcObject = videoOnlyStream;
                videoRef.current.play().catch(() => {});
              }
              setIsStarting(false);
              return;
            }
            videoOnlyStream.getTracks().forEach((t) => t.stop());
          } catch {
            // fall through to cameraError
          }
        }
        if (!cancelled) {
          setCameraError(
            'Camera access was blocked or no camera was detected. You can still launch your device camera below.'
          );
        }
      } finally {
        if (!cancelled) setIsStarting(false);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [isOpen, facingMode, captureMode, capturedMedia]);

  if (!isOpen) return null;

  const handleCapturePhoto = () => {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setCapturedMedia({ type: 'image', url: dataUrl });
  };

  const handleToggleVideoRecording = () => {
    if (isRecording) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsRecording(false);
      return;
    }

    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setCameraError(
        'In-browser video recording is unavailable here. Use the device camera button below.'
      );
      return;
    }

    chunksRef.current = [];
    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    const supportedMime = mimeCandidates.find((m) =>
      MediaRecorder.isTypeSupported(m)
    );

    try {
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: supportedMime || 'video/webm',
        });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setCapturedMedia({ type: 'video', url });
        }
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setCameraError(
        'Unable to start video recording here. Use your device camera button below.'
      );
    }
  };

  const handleNativeCameraFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      onCaptureComplete({ type: 'video', url });
      e.target.value = '';
      onClose();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onCaptureComplete({ type: 'image', url: reader.result });
        onClose();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const rem = (secs % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030612]/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="LUXEN Camera"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg luxen-glass-elevated rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(5,8,22,0.92)] pb-safe"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-sky-300/12 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F1F5FF]">
              {capturedMedia ? 'Preview Capture' : 'LUXEN Camera'}
            </h2>
            <p className="text-xs text-[#8B9BB8]">
              {capturedMedia
                ? 'Review before framing and applying filters'
                : captureMode === 'photo'
                  ? 'Photo capture'
                  : 'Video recording'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#8B9BB8] hover:text-[#F1F5FF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewport / Preview */}
        <div className="p-4 space-y-4">
          <div className="relative w-full aspect-[4/5] max-h-[58vh] rounded-2xl overflow-hidden bg-[#050816] border border-sky-300/20 flex items-center justify-center">
            {capturedMedia ? (
              capturedMedia.type === 'video' ? (
                <video
                  src={capturedMedia.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={capturedMedia.url}
                  alt="Captured preview"
                  className="w-full h-full object-cover"
                />
              )
            ) : cameraError ? (
              <div className="p-6 text-center space-y-4">
                <Camera className="w-10 h-10 text-[#38BDF8] mx-auto" />
                <p className="text-sm text-[#CBD5E1] max-w-xs mx-auto leading-relaxed">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-xs font-semibold shadow-[0_0_20px_rgba(99,102,241,0.38)] hover:brightness-110 transition-all"
                >
                  Open Device Camera
                </button>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    facingMode === 'user' ? '-scale-x-100' : ''
                  }`}
                />
                {isStarting && (
                  <div className="absolute inset-0 bg-[#050816]/70 flex items-center justify-center text-xs text-[#7DD3FC]">
                    Initializing camera...
                  </div>
                )}
                {isRecording && (
                  <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-[#050816]/80 border border-rose-400/50 text-xs font-semibold text-rose-300 tabular-nums flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span>REC {formatTimer(recordSeconds)}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                  }
                  disabled={isRecording}
                  aria-label="Flip camera"
                  className="absolute top-3 right-3 min-h-[40px] min-w-[40px] rounded-xl bg-[#050816]/75 backdrop-blur-md border border-sky-300/25 text-[#F1F5FF] flex items-center justify-center hover:border-[#38BDF8] disabled:opacity-40"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          <input
            ref={nativeCameraInputRef}
            type="file"
            accept={photoOnly ? 'image/*' : 'image/*,video/*'}
            capture="environment"
            onChange={handleNativeCameraFile}
            className="sr-only"
            aria-hidden="true"
          />

          {/* Bottom Controls */}
          {capturedMedia ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCapturedMedia(null)}
                className="min-h-[46px] px-4 rounded-xl luxen-glass text-sm font-semibold text-[#CBD5E1] hover:text-[#F1F5FF] flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCaptureComplete(capturedMedia);
                  onClose();
                }}
                className="min-h-[46px] px-4 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white text-sm font-semibold shadow-[0_0_20px_rgba(99,102,241,0.38)] flex items-center justify-center gap-2 hover:brightness-110 transition-all"
              >
                <Check className="w-4 h-4" />
                <span>Use {capturedMedia.type === 'video' ? 'Video' : 'Photo'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Photo vs Video Mode Toggle */}
              {!photoOnly && (
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => setCaptureMode('photo')}
                    className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      captureMode === 'photo'
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white shadow-[0_0_12px_rgba(99,102,241,0.35)]'
                        : 'luxen-glass text-[#8B9BB8] hover:text-[#F1F5FF]'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Photo</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRecording}
                    onClick={() => setCaptureMode('video')}
                    className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      captureMode === 'video'
                        ? 'bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white shadow-[0_0_12px_rgba(99,102,241,0.35)]'
                        : 'luxen-glass text-[#8B9BB8] hover:text-[#F1F5FF]'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Video</span>
                  </button>
                </div>
              )}

              {/* Shutter / Record Row */}
              {!cameraError && (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    disabled={isRecording}
                    className="min-h-[42px] px-3.5 rounded-xl luxen-glass text-xs font-medium text-[#7DD3FC] hover:border-[#38BDF8]/50 disabled:opacity-40 whitespace-nowrap"
                  >
                    Device Camera
                  </button>

                  {captureMode === 'photo' ? (
                    <button
                      type="button"
                      onClick={handleCapturePhoto}
                      disabled={isStarting}
                      aria-label="Capture photo"
                      className="w-16 h-16 rounded-full p-1 border-2 border-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.4)] active:scale-95 transition-transform disabled:opacity-40"
                    >
                      <span className="block w-full h-full rounded-full bg-gradient-to-br from-[#38BDF8] via-[#6366F1] to-[#A855F7]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleToggleVideoRecording}
                      disabled={isStarting}
                      aria-label={isRecording ? 'Stop recording' : 'Start recording'}
                      className={`w-16 h-16 rounded-full p-1 border-2 transition-all flex items-center justify-center ${
                        isRecording
                          ? 'border-rose-400 shadow-[0_0_24px_rgba(244,63,94,0.45)]'
                          : 'border-[#A855F7] shadow-[0_0_24px_rgba(168,85,247,0.4)]'
                      }`}
                    >
                      {isRecording ? (
                        <Square className="w-6 h-6 text-rose-400 fill-rose-400" />
                      ) : (
                        <span className="block w-full h-full rounded-full bg-gradient-to-br from-rose-500 to-[#9333EA]" />
                      )}
                    </button>
                  )}

                  <div className="w-[104px]" aria-hidden="true" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
