import { useEffect, useRef, useState } from "react";
import { difficulties, type Difficulty, type Scores } from "../../scores";
import "./Modal.scss";

interface Score { _id: string; name: string; time: number; }
interface ModalProps { open: boolean; scores: Scores; initialDifficulty: Difficulty; onClose: () => void; }

export default function Modal({ open, scores, initialDifficulty, onClose }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [leaderboard, setLeaderboard] = useState<Score[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => { if (open) setDifficulty(initialDifficulty); }, [open, initialDifficulty]);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setStatus("loading");
    fetch(`/api/scores?difficulty=${difficulty}`, { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(data => { if (!Array.isArray(data.scores)) throw new Error(); setLeaderboard(data.scores); setStatus("ready"); })
      .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, [open, difficulty]);

  return <dialog ref={dialog} className="scores-modal" aria-labelledby="scores-title" onClose={onClose}>
    <div className="scores-modal__titlebar"><span>✹ &nbsp; MINESWEEPER / HIGH SCORES</span><button type="button" onClick={onClose} aria-label="Close high scores">×</button></div>
    <div className="scores-modal__content">
      <p className="scores-modal__eyebrow">LEADERBOARD</p>
      <h2 id="scores-title">High scores<span>.</span></h2>
      <label className="win-label" htmlFor="score-difficulty">Difficulty</label>
      <select id="score-difficulty" className="win-input" value={difficulty} onChange={event => setDifficulty(event.target.value as Difficulty)}>{difficulties.map(level => <option key={level} value={level}>{level[0].toUpperCase() + level.slice(1)}</option>)}</select>
      <p className="scores-modal__intro">Your best on this device: <strong>{scores[difficulty] === undefined ? "—" : `${scores[difficulty]} seconds`}</strong></p>
      {status === "loading" && <p role="status">Loading high scores…</p>}
      {status === "error" && <p className="win-error" role="alert">High scores are unavailable. Close and reopen to retry.</p>}
      {status === "ready" && <div className="scores-modal__table">{leaderboard.length ? leaderboard.map((score, index) => <div className="scores-modal__row" key={score._id}><span>{index + 1}. {score.name}</span><strong>{score.time} sec</strong></div>) : <p>No scores yet. Be the first!</p>}</div>}
      <button className="scores-modal__done" type="button" onClick={onClose}>Done</button>
    </div>
  </dialog>;
}
