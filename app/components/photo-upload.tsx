import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBlocker } from "react-router";
import { clockTime } from "~/lib/event";
import { MAX_PHOTO_BYTES } from "~/lib/photo";
import type { PhotoView } from "~/lib/photos.server";
import { Icon } from "./icon";
import { iconButton, secondaryButton, textLink } from "./ui";

type Problem = "failed" | "stopped" | "signedOut" | "tooLarge" | "unsupported";
type Upload = { id: string; file: File; problem?: Problem };

/** Sends one photo. Its identifier is chosen here, so that trying again never adds it twice. */
async function send(treeId: string, { id, file }: Upload, signal: AbortSignal): Promise<PhotoView | Problem> {
  if (file.size > MAX_PHOTO_BYTES) return "tooLarge";
  try {
    const response = await fetch(
      `/arbres/${treeId}/photos/${id}/envoi?jour=${clockTime().slice(0, 10)}`,
      {
        method: "POST",
        body: file,
        redirect: "manual",
        headers: { "content-type": "application/octet-stream" },
        signal,
      },
    );
    const { ok, status, type } = response;
    if (ok) return (await response.json()) as PhotoView;
    if (type === "opaqueredirect") return "signedOut";
    if (status === 413) return "tooLarge";
    if (status === 415) return "unsupported";
  } catch {
    // The connection was lost.
  }
  return signal.aborted ? "stopped" : "failed";
}

/**
 * Sends photos one after the other as soon as they are chosen. `onSent` runs after each one.
 * It must not reload the page data: on a weak network, a failed reload replaces the page
 * by an error, and the photos still to send are gone.
 */
export function usePhotoUpload(treeId: string, onSent: (photo: PhotoView) => void) {
  const { t } = useTranslation();
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [problems, setProblems] = useState<Upload[]>([]);
  const queue = useRef<Upload[]>([]);
  const running = useRef<AbortController>(null);
  const latestOnSent = useRef(onSent);
  latestOnSent.current = onSent;

  async function add(uploads: Upload[]) {
    queue.current.push(...uploads);
    setProgress(({ done, total }) => ({ done, total: total + uploads.length }));
    if (running.current) return;
    const { signal } = (running.current = new AbortController());
    for (let upload = queue.current.shift(); upload; upload = queue.current.shift()) {
      const result = signal.aborted ? "stopped" : await send(treeId, upload, signal);
      if (typeof result === "string") setProblems((all) => [...all, { ...upload, problem: result }]);
      else latestOnSent.current(result);
      setProgress(({ done, total }) => ({ done: done + 1, total }));
    }
    running.current = null;
    setProgress({ done: 0, total: 0 });
  }

  // A photo just taken from the page may exist nowhere else.
  const sending = progress.total > 0;
  const unsent = sending || problems.some(canRetry);
  const mayLeave = useUnsentWarning(unsent);

  return {
    ...progress,
    sending,
    problems,
    mayLeave,
    stop: () => running.current?.abort(),
    choose: (files: Iterable<File>) => {
      setProblems((all) => all.filter(canRetry));
      void add(Array.from(files, (file) => ({ id: crypto.randomUUID(), file })));
    },
    retry: () => {
      setProblems([]);
      void add(problems.filter(canRetry));
    },
  };
}

const canRetry = ({ problem }: Upload) => problem !== "tooLarge" && problem !== "unsupported";

/** The photos of a page, with the ones sent since it was loaded. */
export function useGallery(treeId: string, loaded: PhotoView[]) {
  const [sent, setSent] = useState<PhotoView[]>([]);
  const upload = usePhotoUpload(treeId, (photo) => setSent((all) => [photo, ...all]));
  const added = sent.filter(({ id }) => loaded.every((photo) => photo.id !== id));
  const photos = [...added, ...loaded].sort((a, b) => b.takenOn.localeCompare(a.takenOn));
  return { upload, photos };
}

/**
 * Asks before leaving the page while something would be lost. While `saving`, only going back asks:
 * the page that follows a successful save opens by itself.
 * Returns the same question, for other ways out.
 */
export function useUnsentWarning(unsent: boolean, question: "photo.leave" | "design.leave" = "photo.leave", saving = false) {
  const { t } = useTranslation();
  const mayLeave = () => !unsent || window.confirm(t(question));
  useBlocker(
    ({ currentLocation, nextLocation, historyAction }) =>
      currentLocation.pathname !== nextLocation.pathname && !(saving && historyAction !== "POP") && !mayLeave(),
  );
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent]);
  return mayLeave;
}

type UploadState = ReturnType<typeof usePhotoUpload>;

/** `compact` shows only the icon: the text is then for screen readers. */
export function PhotoButton({ upload, compact = false }: { upload: UploadState; compact?: boolean }) {
  const { t } = useTranslation();
  return (
    // The iPhone then offers its camera and its photo library.
    <label
      className={`${compact ? iconButton : secondaryButton} relative cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}
    >
      <Icon name="camera" />
      <span className={compact ? "sr-only" : ""}>{t("photo.add")}</span>
      <input
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        onChange={(event) => {
          upload.choose(event.target.files ?? []);
          // Allows choosing the same photo again.
          event.target.value = "";
        }}
      />
    </label>
  );
}

/** What is being sent, and what could not be. */
export function PhotoUploadStatus({ upload }: { upload: UploadState }) {
  const { t } = useTranslation();
  const { sending, done, total, problems } = upload;
  return (
    <div>
      <p role="status" className={sending ? "text-muted" : "sr-only"}>
        {sending && t("photo.sending", { current: Math.min(done + 1, total), total })}
      </p>
      {sending && (
        <button type="button" onClick={upload.stop} className={textLink}>
          {t("photo.stop")}
        </button>
      )}
      {problems.length > 0 && (
        <div role="alert" className="mt-1 text-danger">
          <ul>
            {problems.map(({ id, file, problem }) => (
              <li key={id} className="wrap-anywhere">
                {t(`photo.problem.${problem!}`, { name: file.name })}
              </li>
            ))}
          </ul>
          {!sending && problems.some(canRetry) && (
            <button type="button" onClick={upload.retry} className={textLink}>
              {t("photo.retry")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
