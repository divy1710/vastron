import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, RefreshCw, X, Check, RotateCcw, AlertCircle, Loader2, Sparkles, Upload } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (file: File) => Promise<void> | void;
  isUploading?: boolean;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  isUploading = false,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cameraLoading, setCameraLoading] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [availableDevicesCount, setAvailableDevicesCount] = useState<number>(1);
  const [isFlashing, setIsFlashing] = useState<boolean>(false);

  // Stop current active stream tracks
  const stopStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      setStream(null);
    }
  }, [stream]);

  // Start Camera Stream
  const startCamera = useCallback(async (mode: 'user' | 'environment') => {
    setCameraLoading(true);
    setErrorMessage(null);

    // Stop existing stream if any
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }

    // Check mediaDevices support
    if (!navigator?.mediaDevices?.getUserMedia) {
      setErrorMessage(
        'Direct camera access is not supported by your browser or requires a secure HTTPS / localhost connection.'
      );
      setCameraLoading(false);
      return;
    }

    try {
      // Check available cameras
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setAvailableDevicesCount(videoInputs.length);
      } catch {
        // enumeration can fail without permissions
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.warn('Camera access error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErrorMessage(
          'Camera permission was denied. Please allow camera access in your browser site settings and try again.'
        );
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setErrorMessage('No camera device was detected on your computer or mobile.');
      } else {
        setErrorMessage(err.message || 'Unable to start camera. Please verify device permissions.');
      }
    } finally {
      setCameraLoading(false);
    }
  }, [stream]);

  // Handle open / close lifecycle
  useEffect(() => {
    if (isOpen) {
      setCapturedPreview(null);
      setCapturedBlob(null);
      setErrorMessage(null);
      startCamera(facingMode);
    } else {
      stopStream();
      setCapturedPreview(null);
      setCapturedBlob(null);
    }

    return () => {
      stopStream();
    };
  }, [isOpen]);

  // Attach stream to video element when stream or videoRef changes
  useEffect(() => {
    if (stream && videoRef.current && !capturedPreview) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream, capturedPreview]);

  // Switch between front and rear cameras
  const toggleFacingMode = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  // Capture Photo from Video Feed
  const handleSnapPhoto = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    if (video.videoWidth === 0 || video.videoHeight === 0) return;

    // Flash animation
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 200);

    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // If using user (front) camera, mirror horizontally for natural photo
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setCapturedBlob(blob);
        const previewUrl = URL.createObjectURL(blob);
        setCapturedPreview(previewUrl);

        // Pause / stop video stream while reviewing
        stopStream();
      },
      'image/jpeg',
      0.92
    );
  };

  // Retake photo
  const handleRetake = () => {
    if (capturedPreview) {
      URL.revokeObjectURL(capturedPreview);
    }
    setCapturedPreview(null);
    setCapturedBlob(null);
    startCamera(facingMode);
  };

  // Confirm and upload captured photo
  const handleConfirmPhoto = async () => {
    if (!capturedBlob) return;
    const filename = `employee_photo_${Date.now()}.jpg`;
    const file = new File([capturedBlob], filename, { type: 'image/jpeg' });
    await onCapture(file);
  };

  // Fallback direct device camera trigger
  const handleFallbackFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onCapture(file);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Click Employee Photo"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className={`relative border rounded-2xl sm:rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[92vh] ${
          isLight
            ? 'bg-white border-[#E6E0D8] text-[#30251F]'
            : 'bg-slate-900 border-slate-800 text-slate-200'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className={`flex items-center justify-between px-5 py-3.5 border-b ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
              isLight
                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
            }`}>
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`font-bold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Click Employee Photo</h3>
              <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Position face centered inside the guide frame</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera modal"
            className={`p-1.5 rounded-lg transition-colors ${
              isLight
                ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#FAF8F5]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewport / Photo Area */}
        <div className={`relative p-4 sm:p-5 flex-1 flex flex-col items-center justify-center ${
          isLight ? 'bg-[#FAF8F5]' : 'bg-slate-950/50'
        }`}>
          <div className="relative w-full aspect-[4/3] sm:aspect-[4/3] max-w-md bg-black rounded-2xl overflow-hidden border-2 border-slate-800 shadow-2xl flex items-center justify-center">
            {/* Shutter Flash Animation */}
            {isFlashing && (
              <div className="absolute inset-0 bg-white z-30 transition-opacity duration-150 animate-pulse pointer-events-none" />
            )}

            {/* Error State */}
            {errorMessage && !capturedPreview && (
              <div className="p-6 text-center space-y-3 z-10 max-w-sm">
                <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto text-rose-400">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-rose-300">Camera Unavailable</h4>
                  <p className="text-xs text-slate-400 mt-1">{errorMessage}</p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-300" />
                    <span>Try Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fallbackInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Use Device Camera</span>
                  </button>
                </div>
              </div>
            )}

            {/* Loading Camera */}
            {cameraLoading && !errorMessage && !capturedPreview && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/80 z-20 space-y-2">
                <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
                <p className="text-xs text-slate-300 font-medium">Connecting camera...</p>
              </div>
            )}

            {/* Live Video Feed */}
            {!capturedPreview && !errorMessage && (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  className={`w-full h-full object-cover ${
                    facingMode === 'user' ? 'scale-x-[-1]' : ''
                  }`}
                />

                {/* Face Framing Guide Overlay */}
                <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                  {/* Subtle oval face guide */}
                  <div className="w-44 h-56 sm:w-52 sm:h-64 rounded-[50%] border-2 border-dashed border-emerald-400/50 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] flex items-center justify-center">
                    <div className="w-full h-0.5 bg-emerald-400/20" />
                  </div>
                  <div className="absolute bottom-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-sm border border-slate-700 text-[11px] text-emerald-300 font-medium">
                    Center face within guide
                  </div>
                </div>

                {/* Flip Camera Button (if device has multiple cameras or mobile) */}
                {(availableDevicesCount > 1 || 'ontouchstart' in window) && (
                  <button
                    type="button"
                    onClick={toggleFacingMode}
                    title="Switch Front/Back Camera"
                    className="absolute top-3 right-3 z-10 p-2 rounded-xl bg-black/60 backdrop-blur-md border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                )}
              </>
            )}

            {/* Captured Preview */}
            {capturedPreview && (
              <div className="relative w-full h-full flex items-center justify-center bg-black">
                <img
                  src={capturedPreview}
                  alt="Captured employee photo"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[11px] font-semibold flex items-center gap-1 shadow-md">
                  <Sparkles className="w-3 h-3" />
                  <span>Photo Captured</span>
                </div>
              </div>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />

          {/* Hidden fallback file input with capture="user" */}
          <input
            ref={fallbackInputRef}
            type="file"
            accept="image/*"
            capture="user"
            onChange={handleFallbackFileChange}
            className="hidden"
          />
        </div>

        {/* Footer Controls */}
        <div className={`px-5 py-4 border-t flex items-center justify-between gap-3 ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
        }`}>
          {!capturedPreview ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors border ${
                  isLight
                    ? 'bg-white hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800 border-transparent'
                }`}
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                {/* Fallback Mobile Camera Trigger */}
                <button
                  type="button"
                  onClick={() => fallbackInputRef.current?.click()}
                  title="Capture using native device camera"
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors sm:inline-flex hidden border ${
                    isLight
                      ? 'bg-white hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-transparent'
                  }`}
                >
                  Device Camera
                </button>

                {/* Shutter Capture Button */}
                <button
                  type="button"
                  onClick={handleSnapPhoto}
                  disabled={cameraLoading || Boolean(errorMessage)}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all active:scale-95 shadow-sm disabled:opacity-50 ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                  }`}
                >
                  <div className={`w-3 h-3 rounded-full animate-pulse ${isLight ? 'bg-white ring-2 ring-white/40' : 'bg-slate-950 ring-2 ring-slate-950/40'}`} />
                  <span>Click Photo</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Retake Button */}
              <button
                type="button"
                onClick={handleRetake}
                disabled={isUploading}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors border ${
                  isLight
                    ? 'bg-white hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-transparent'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retake</span>
              </button>

              {/* Confirm / Use Button */}
              <button
                type="button"
                onClick={handleConfirmPhoto}
                disabled={isUploading}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm disabled:opacity-50 ${
                  isLight
                    ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                }`}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Photo...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Use This Photo</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
