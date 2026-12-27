import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { clockTime } from "~/lib/event";
import { MAX_PHOTO_BYTES } from "~/lib/photo";
import { textLink } from "./ui";

type Problem = "failed" | "signedOut" | "tooLarge" | "unsupported";
type Upload = { id: string; file: File; problem?: Problem };

/** Sends one photo. Its identifier is chosen here, so that trying again never adds it twice. */
async function send(treeId: string, { id, file }: Upload): Promise<Problem | undefined> {
  if (file.size > MAX_PHOTO_BYTES) return "tooLarge";
  try {
    const { status, type } = await fetch(
      `/arbres/${treeId}/photos/${id}/envoi?jour=${clockTime().slice(0, 10)}`,
      { method: "POST", body: file, redirect: "manual", headers: { "content-type": "application/octet-stream" } },
    );
    if (status === 204) return;
    if (type === "opaqueredirect") return "signedOut";
    if (status === 413) return "tooLarge";
    if (status === 415) return "unsupported";
  } catch {
    // The connection was lost.
  }
  return "failed";
}

/** Sends photos one after the other as soon as they are chosen. `onSent` runs after each one. */
export function usePhotoUpload(treeId: string, onSent: (photoId: string) => void) {
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [problems, setProblems] = useState<Upload[]>([]);
  const queue = useRef<Upload[]>([]);
  const running = useRef(false);
  const latestOnSent = useRef(onSent);
  latestOnSent.current = onSent;

  async function add(uploads: Upload[]) {
    queue.current.push(...uploads);
    setProgress(({ done, total }) => ({ done, total: total + uploads.length }));
    if (running.current) return;
    running.current = true;
    for (let upload = queue.current.shift(); upload; upload = queue.current.shift()) {
      const failed = { ...upload, problem: await send(treeId, upload) };
      if (failed.problem) setProblems((all) => [...all, failed]);
      else latestOnSent.current(upload.id);
      setProgress(({ done, total }) => ({ done: done + 1, total }));
    }
    running.current = false;
    setProgress({ done: 0, total: 0 });
  }

  return {
    ...progress,
    sending: progress.total > 0,
    problems,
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

const canRetry = ({ problem }: Upload) => problem === "failed" || problem === "signedOut";

export function PhotoUpload({ upload }: { upload: ReturnType<typeof usePhotoUpload> }) {
  const { t } = useTranslation();
  const { sending, done, total, problems } = upload;
  return (
    <div>
      {/* The iPhone then offers its camera and its photo library. */}
      <label
        className={`${textLink} cursor-pointer rounded has-focus-visible:outline-2 has-focus-visible:outline-moss`}
      >
        {t("photo.add")}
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
      <p role="status" className={sending ? "text-muted" : "sr-only"}>
        {sending && t("photo.sending", { current: Math.min(done + 1, total), total })}
      </p>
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
