import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import toast from "react-hot-toast";
import MdiCheck from "~icons/mdi/check";
import MdiContentCopy from "~icons/mdi/content-copy";
import type { FileEntry } from "../../../../../types";
import {
  STANDARD_AUDIO_CLASS_NAME,
  STANDARD_VIDEO_CLASS_NAME,
} from "../../../../components/previewModalLayout";
import { cn } from "../../../../utils/cn";
import { copyImageElementToClipboard } from "./copyPreviewImage";
import { PreviewUnsupportedMessage } from "./PreviewUnsupportedMessage";
import {
  formatImageOriginalDimensions,
  type ImageOriginalDimensions,
} from "./previewImageDimensions";
import { PREVIEW_MEDIA_VOLUME_STORAGE_KEY } from "./previewLimits";

const COPY_FEEDBACK_RESET_DELAY_MS = 1800;
const EMPTY_CAPTIONS_TRACK_SRC = "data:text/vtt;charset=utf-8,WEBVTT%0A";

type ImagePreviewLoadState = {
  dimensions?: ImageOriginalDimensions;
  previewUrl: string;
  status: "error" | "loaded" | "loading";
};

type ImageCopyState = {
  previewUrl: string;
  status: "copied" | "copying" | "idle";
};

function getBrowserLocalStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readStoredPreviewMediaVolume(): number | null {
  const storage = getBrowserLocalStorage();
  if (!storage) {
    return null;
  }

  let storedVolume: string | null;
  try {
    storedVolume = storage.getItem(PREVIEW_MEDIA_VOLUME_STORAGE_KEY);
  } catch {
    return null;
  }

  if (storedVolume === null) {
    return null;
  }

  const volume = Number(storedVolume);
  return Number.isFinite(volume) && volume >= 0 && volume <= 1 ? volume : null;
}

function writeStoredPreviewMediaVolume(volume: number): void {
  const storage = getBrowserLocalStorage();
  if (!storage || !Number.isFinite(volume)) {
    return;
  }

  const normalizedVolume = Math.min(1, Math.max(0, volume));

  try {
    storage.setItem(PREVIEW_MEDIA_VOLUME_STORAGE_KEY, String(normalizedVolume));
  } catch {
    // Ignore storage failures so private browsing or quota errors do not break preview playback.
  }
}

function restoreStoredPreviewMediaVolume(element: HTMLMediaElement | null): void {
  if (!element) {
    return;
  }

  const storedVolume = readStoredPreviewMediaVolume();
  if (storedVolume !== null) {
    element.volume = storedVolume;
  }
}

function handlePreviewMediaVolumeChange(event: SyntheticEvent<HTMLMediaElement>): void {
  writeStoredPreviewMediaVolume(event.currentTarget.volume);
}

export function ImagePreview({
  file,
  previewUrl,
  isFullscreen,
}: {
  file: FileEntry;
  isFullscreen: boolean;
  previewUrl: string;
}) {
  const imageRef = useRef<HTMLImageElement | null>(null);
  const copyFeedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loadState, setLoadState] = useState<ImagePreviewLoadState>({
    previewUrl,
    status: "loading",
  });
  const [copyState, setCopyState] = useState<ImageCopyState>({
    previewUrl,
    status: "idle",
  });

  const clearCopyFeedbackTimeout = () => {
    if (copyFeedbackTimeoutRef.current !== null) {
      clearTimeout(copyFeedbackTimeoutRef.current);
      copyFeedbackTimeoutRef.current = null;
    }
  };

  useEffect(() => clearCopyFeedbackTimeout, []);

  const loadStatus = loadState.previewUrl === previewUrl ? loadState.status : "loading";
  const originalDimensions =
    loadState.previewUrl === previewUrl && loadStatus === "loaded" ? loadState.dimensions : null;
  const copyStatus = copyState.previewUrl === previewUrl ? copyState.status : "idle";
  const isCopying = copyStatus === "copying";
  const isCopied = copyStatus === "copied";

  const handleCopyImage = async () => {
    const imageElement = imageRef.current;
    if (!imageElement || isCopying) {
      return;
    }

    const targetPreviewUrl = previewUrl;
    clearCopyFeedbackTimeout();
    setCopyState({ previewUrl: targetPreviewUrl, status: "copying" });

    try {
      await copyImageElementToClipboard(imageElement);
      setCopyState({ previewUrl: targetPreviewUrl, status: "copied" });
      copyFeedbackTimeoutRef.current = setTimeout(() => {
        copyFeedbackTimeoutRef.current = null;
        setCopyState((current) =>
          current.previewUrl === targetPreviewUrl && current.status === "copied"
            ? { previewUrl: targetPreviewUrl, status: "idle" }
            : current,
        );
      }, COPY_FEEDBACK_RESET_DELAY_MS);
    } catch (error) {
      setCopyState((current) =>
        current.previewUrl === targetPreviewUrl
          ? { previewUrl: targetPreviewUrl, status: "idle" }
          : current,
      );
      toast.error(error instanceof Error ? error.message : "复制图片失败");
    }
  };

  if (loadStatus === "error") {
    return <PreviewUnsupportedMessage reason="图片加载失败，请稍后重试" />;
  }

  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center gap-2",
        isFullscreen ? "h-full w-full" : "max-w-full",
        !isFullscreen && loadStatus === "loading" && "min-h-40 w-[min(24rem,80vw)]",
      )}
    >
      {originalDimensions ? (
        <div className="flex w-full items-center justify-end gap-2">
          <p className="whitespace-nowrap text-xs text-base-content/70">
            {formatImageOriginalDimensions(originalDimensions)}
          </p>
          <button
            type="button"
            className={cn(
              "btn btn-ghost btn-xs min-w-[5.25rem] shrink-0 transition-colors duration-200",
              isCopied && "text-success",
            )}
            onClick={() => void handleCopyImage()}
            disabled={isCopying}
            data-copy-state={isCopied ? "copied" : "idle"}
            aria-label={isCopied ? "图片已复制" : "复制图片"}
            aria-live="polite"
          >
            {isCopying ? (
              <span className="loading loading-spinner loading-xs" aria-hidden="true" />
            ) : isCopied ? (
              <MdiCheck className="h-3.5 w-3.5" />
            ) : (
              <MdiContentCopy className="h-3.5 w-3.5" />
            )}
            {isCopied ? "已复制" : "复制图片"}
          </button>
        </div>
      ) : null}
      {loadStatus === "loading" ? (
        <div role="status" className="absolute inset-0 flex items-center justify-center">
          <span className="loading loading-spinner loading-lg text-primary" aria-hidden="true" />
          <span className="sr-only">图片加载中</span>
        </div>
      ) : null}
      <div
        className={cn(
          "relative flex min-h-0 max-w-full items-center justify-center",
          isFullscreen && "h-full w-full flex-1",
        )}
      >
        <img
          ref={imageRef}
          src={previewUrl}
          alt={file.name}
          onLoad={(event) =>
            setLoadState({
              dimensions: {
                height: event.currentTarget.naturalHeight,
                width: event.currentTarget.naturalWidth,
              },
              previewUrl,
              status: "loaded",
            })
          }
          onError={() => setLoadState({ previewUrl, status: "error" })}
          className={cn(
            "block h-auto w-auto max-w-full object-contain rounded",
            isFullscreen ? "max-h-full" : "max-h-[calc(70vh-2rem)]",
            loadStatus === "loading" && "opacity-0",
          )}
        />
      </div>
    </div>
  );
}

export function VideoPreview({
  previewUrl,
  isFullscreen,
}: {
  isFullscreen: boolean;
  previewUrl: string;
}) {
  return (
    <video
      ref={restoreStoredPreviewMediaVolume}
      src={previewUrl}
      aria-label="Video preview"
      controls
      onVolumeChange={handlePreviewMediaVolumeChange}
      className={cn(isFullscreen ? "max-h-full max-w-full rounded" : STANDARD_VIDEO_CLASS_NAME)}
    >
      <track kind="captions" src={EMPTY_CAPTIONS_TRACK_SRC} label="Captions" />
    </video>
  );
}

export function AudioPreview({
  previewUrl,
  isFullscreen,
}: {
  isFullscreen: boolean;
  previewUrl: string;
}) {
  return (
    <div
      className={cn(
        isFullscreen ? "flex h-full items-center justify-center" : "flex justify-center py-8",
      )}
    >
      <audio
        ref={restoreStoredPreviewMediaVolume}
        src={previewUrl}
        aria-label="Audio preview"
        controls
        onVolumeChange={handlePreviewMediaVolumeChange}
        className={STANDARD_AUDIO_CLASS_NAME}
      >
        <track kind="captions" src={EMPTY_CAPTIONS_TRACK_SRC} label="Captions" />
      </audio>
    </div>
  );
}
