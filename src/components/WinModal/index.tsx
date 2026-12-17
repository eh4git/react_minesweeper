import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Difficulty } from "../../scores";
import "../Modal/Modal.scss";

export interface WinResult { difficulty: Difficulty; time: number; submissionId: string; }
interface Props { result: WinResult; name: string; locked: boolean; onNameChange: (value: string) => void; onAttempt: () => void; onClose: () => void; onSaved: () => void; }

export default function WinModal({ result, name, locked, onNameChange, onAttempt, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => { if (element?.open) element.close(); }; }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 15) { setError("Enter a name of 1 to 15 characters."); return; }
    if (sending.current) return;
    sending.current = true;
    onAttempt();
    setPending(true); setError("");
    try {
      const response = await fetch("/api/scores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...result, name: trimmed }) });
      if (!response.ok) throw new Error("Unable to save");
      onSaved();
    } catch {
      setError("Couldn’t save your score. Check your connection and try again.");
      sending.current = false;
      setPending(false);
    }
  }

  return <dialog ref={dialog} className="scores-modal" aria-labelledby="win-title" aria-describedby="win-description" onCancel={event => { event.preventDefault(); if (!pending) onClose(); }}>
    <div className="scores-modal__titlebar"><span>✹ &nbsp; MINESWEEPER / VICTORY</span><button type="button" onClick={onClose} disabled={pending} aria-label="Close congratulations">×</button></div>
    <div className="scores-modal__content">
      <p className="scores-modal__eyebrow">FIELD CLEARED</p>
      <h2 id="win-title">Congratulations<span>!</span></h2>
      <p className="scores-modal__intro" id="win-description">You cleared <strong className="win-difficulty">{result.difficulty}</strong> in <strong>{result.time} seconds</strong>.</p>
      <form onSubmit={submit}>
        <label className="win-label" htmlFor="winner-name">Your name</label>
        <input id="winner-name" className="win-input" value={name} onChange={event => onNameChange(event.target.value)} maxLength={15} required autoComplete="nickname" autoFocus disabled={pending} readOnly={locked} aria-describedby="win-name-help" />
        <p className="win-help" id="win-name-help">{locked ? "The name is fixed for this submission so a retry won’t create a duplicate." : "Up to 15 characters. Your name will appear on the high scores board."}</p>
        {error && <p className="win-error" role="alert">{error}</p>}
        <div className="win-actions"><button className="scores-modal__done" type="button" onClick={onClose} disabled={pending}>Later</button><button className="scores-modal__done win-submit" type="submit" disabled={pending}>{pending ? "Saving…" : "Save score"}</button></div>
      </form>
    </div>
  </dialog>;
}
