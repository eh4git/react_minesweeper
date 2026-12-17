import React, { useState, useEffect } from "react";
import Button from "../Button";
import NumberDisplay from "../NumberDispaly";
import DifficultySettings from "../DifficultySettings";
import Modal from "../Modal";
import WinModal, { type WinResult } from "../WinModal";
import { loadScores, recordBest, saveScores, type Difficulty } from "../../scores";
import { generateCells, openMultipleCells } from "../../utils";
import { Cell, CellState, CellValue, Face } from "../../types";
import "./App.scss";

const difficultySettings: Record<Difficulty, { rows: number; columns: number; bombs: number }> = {
  easy: { rows: 9, columns: 9, bombs: 10 },
  intermediate: { rows: 14, columns: 16, bombs: 40 },
  hard: { rows: 18, columns: 24, bombs: 65 },
  expert: { rows: 16, columns: 30, bombs: 99 },
};

function createBoard(difficulty: Difficulty) {
  const { rows, columns, bombs } = difficultySettings[difficulty];
  return { difficulty, cells: generateCells(rows, columns, bombs) };
}

const App: React.FC = () => {
  const [board, setBoard] = useState(() => createBoard("hard"));
  const { difficulty, cells } = board;
  const { rows: totalRows, columns: totalColumns, bombs: totalBombs } = difficultySettings[difficulty];
  const [scores, setScores] = useState(loadScores);
  const [scoresOpen, setScoresOpen] = useState(false);
  const [winResult, setWinResult] = useState<WinResult | null>(null);
  const [winOpen, setWinOpen] = useState(false);
  const [winnerName, setWinnerName] = useState("");
  const [nameLocked, setNameLocked] = useState(false);
  const [face, setFace] = useState<Face>(Face.Smile);
  const [time, setTime] = useState<number>(0);
  const [live, setLive] = useState<boolean>(false);
  const [bombCounter, setBombCounter] = useState<number>(totalBombs);
  const [hasLost, setHasLost] = useState<boolean>(false);
  const [hasWon, setHasWon] = useState(false);
  const setCells = (nextCells: Cell[][]) => setBoard(current => ({ ...current, cells: nextCells }));

  const startGame = (nextDifficulty: Difficulty) => {
    const nextBoard = createBoard(nextDifficulty);
    setBoard(nextBoard);
    setBombCounter(difficultySettings[nextDifficulty].bombs);
    setLive(false);
    setTime(0);
    setHasWon(false);
    setHasLost(false);
    setFace(Face.Smile);
  };

  const handleDifficultyChange = (nextDifficulty: Difficulty) => {
    if (nextDifficulty !== difficulty) startGame(nextDifficulty);
  };

  useEffect(() => {
    const handleMouseDown = (e: any): void => {
      const { button } = e
      const { className } = e.target;

      if (hasWon || hasLost) return;
      if (className.includes("Button") && !className.includes("visible")) {
        button === 0 && setFace(Face.Oh);
      }
    };

    const handleMouseUp = (): void => {
      if (hasWon || hasLost) return;
      setFace(Face.Smile);
    };

    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [hasLost, hasWon]);

  useEffect(() => {
    if (live) {
      const timer = setInterval(() => {
        setTime(time + 1);
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [live, time]);

  useEffect(() => {
    if (hasLost) {
      setFace(Face.Lost);
      setLive(false);
    } else {
      setFace(Face.Smile);
    }
  }, [hasLost]);

  useEffect(() => {
    if (hasWon) {
      setFace(Face.Won);
      setLive(false);
    } else {
      setFace(Face.Smile);
    }
  }, [hasWon]);

  const handleCellClick = (
    rowParam: number,
    colParam: number,
    numberOfRows: number,
    numberOfColumns: number,
    numberOfBombs: number
  ) => (): void => {
    let newCells = cells.slice();
    //  ------Starting the Game on Click & Always Open Multiple Cells on First Click------
    if (hasLost || hasWon) return;
    if (!live) {
      if (
        newCells[rowParam][colParam].value === CellValue.Bomb ||
        newCells[rowParam][colParam].value !== CellValue.None
      ) {
        let badStart = true;
        while (badStart) {
          newCells = generateCells(
            numberOfRows,
            numberOfColumns,
            numberOfBombs
          );
          if (newCells[rowParam][colParam].value === CellValue.None) {
            badStart = false;
            break;
          }
        }
      }
      setLive(true);
    }
    const currentCell = newCells[rowParam][colParam];

    //  ------If the Cell is Flagged or Visible Do Nothing------
    if ([CellState.Flagged, CellState.Visible].includes(currentCell.state)) {
      return;
    }

    //  ------Clicking on a Bomb Tile------
    if (currentCell.value === CellValue.Bomb) {
      setHasLost(true);
      newCells[rowParam][colParam].red = true;
      newCells = showAllBombs();
      setCells(newCells);
      return;
      //  ------Clicking on a Tile that is Empty------
    } else if (currentCell.value === CellValue.None) {
      newCells = openMultipleCells(
        newCells,
        rowParam,
        colParam,
        numberOfRows,
        numberOfColumns
      );
      //  ------Clicking on a Tile that has a Number------
    } else {
      newCells[rowParam][colParam].state = CellState.Visible;
      setCells(newCells);
    }

    //  ------Check if the Win Conditions Exist------
    let safeOpenCellsExist = false;
    for (let row = 0; row < numberOfRows; row++) {
      for (let col = 0; col < numberOfColumns; col++) {
        const currentCell = newCells[row][col];

        if (
          currentCell.value !== CellValue.Bomb &&
          currentCell.state === CellState.Open
        ) {
          safeOpenCellsExist = true;
          break;
        }
      }
    }

    if (!safeOpenCellsExist) {
      newCells = newCells.map((row) =>
        row.map((cell) => {
          if (cell.value === CellValue.Bomb) {
            return {
              ...cell,
              state: CellState.Flagged,
            };
          }
          return cell;
        })
      );
      const updated = recordBest(scores, difficulty, time);
      if (updated !== scores) {
        setScores(updated);
        saveScores(updated);
      }
      setHasWon(true);
      setLive(false);
      setWinResult({ difficulty, time, submissionId: crypto.randomUUID() });
      setWinnerName("");
      setNameLocked(false);
      setWinOpen(true);
    }
    setCells(newCells);
  };

  // ------Right Clicking and Placing Flags------
  const handleCellContext = (rowParam: number, colParam: number) => (
    e: React.MouseEvent<HTMLDivElement, MouseEvent>
  ): void => {
    e.preventDefault();

    if (!live) {
      return;
    }

    const currentCells = cells.slice();
    const currentCell = cells[rowParam][colParam];

    if (currentCell.state === CellState.Visible) {
      return;
    } else if (currentCell.state === CellState.Open) {
      currentCells[rowParam][colParam].state = CellState.Flagged;
      setCells(currentCells);
      setBombCounter(bombCounter - 1);
    } else if (currentCell.state === CellState.Flagged) {
      currentCells[rowParam][colParam].state = CellState.Open;
      setCells(currentCells);
      setBombCounter(bombCounter + 1);
    }
  };

  const renderCells = (
    numberOfRows: number,
    numberOfColumns: number,
    numberOfBombs: number
  ): React.ReactNode => {
    return cells.map((row, rowIndex) =>
      row.map((cell, colIndex) => (
        <Button
          key={`${rowIndex}-${colIndex}`}
          state={cell.state}
          value={cell.value}
          onClick={() =>
            handleCellClick(
              rowIndex,
              colIndex,
              numberOfRows,
              numberOfColumns,
              numberOfBombs
            )
          }
          onContext={handleCellContext}
          red={cell.red}
          row={rowIndex}
          col={colIndex}
        />
      ))
    );
  };

  const showAllBombs = (): Cell[][] => {
    const currentCells = cells.slice();
    return currentCells.map((row) =>
      row.map((cell) => {
        if (cell.value === CellValue.Bomb) {
          return {
            ...cell,
            state: CellState.Visible,
          };
        }
        return cell;
      })
    );
  };

  return (
    <main className="game-window">
      <div className="title-bar">
        <div className="title-bar__name"><span aria-hidden="true">✹</span> MINESWEEPER <span className="title-bar__edition">/ CLASSIC EDITION</span></div>
        <span className="title-bar__controls" aria-hidden="true"><span>−</span><span>□</span><span>×</span></span>
      </div>
      <div className="window-content">
        <div className="game-intro"><div><p className="eyebrow">THE CLASSIC GAME</p><h1>Minesweeper<span>.</span></h1><p className="game-intro__copy">Clear the field. Watch your step.</p></div><div className="game-intro__badge" aria-hidden="true">✹<small>GOOD LUCK</small></div></div>
        <div className="settings-heading"><span>SELECT DIFFICULTY</span><div>{winResult && <button className="scores-trigger pending-score" type="button" onClick={() => setWinOpen(true)}>Save last win</button>}<button className="scores-trigger" type="button" onClick={() => setScoresOpen(true)}>High scores</button></div></div>
        <DifficultySettings difficulty={difficulty} setDifficulty={handleDifficultyChange} />
        <div className="App">
        <div className="Header">
          <div className="counter"><span>MINES LEFT</span><NumberDisplay value={bombCounter} /></div>
          <div
            className="Face"
            onClick={() => startGame(difficulty)}
            title="Start a new game"
          >
            <span role="img" aria-label="face">
              {face}
            </span>
          </div>
          <div className="counter counter--right"><span>TIME</span><NumberDisplay value={time} /></div>
        </div>
        <div
          id="Body"
          className={`Body ${difficulty}`}
          // style={{
          //   display: "grid",
          //   gridTemplateColumns: `${gridColsStyle}`,
          //   gridTemplateRows: `${gridRowsStyle}`,
          // }}
        >
          {renderCells(totalRows, totalColumns, totalBombs)}
        </div>
        </div>
        <div className="game-footer"><span><b>LEFT CLICK</b> REVEAL</span><span><b>RIGHT CLICK</b> FLAG</span><span className="game-footer__status">● {hasWon ? "FIELD CLEARED" : hasLost ? "GAME OVER" : live ? "GAME IN PROGRESS" : "READY TO PLAY"}</span></div>
      </div>
      <Modal open={scoresOpen} scores={scores} initialDifficulty={difficulty} onClose={() => setScoresOpen(false)} />
      {winOpen && winResult && <WinModal result={winResult} name={winnerName} locked={nameLocked} onNameChange={setWinnerName} onAttempt={() => setNameLocked(true)} onClose={() => setWinOpen(false)} onSaved={() => { setWinOpen(false); setWinResult(null); setScoresOpen(true); }} />}
    </main>
  );
};

export default App;
