import React from "react";
import "./DifficultySetting.scss";
import { difficulties, type Difficulty } from "../../scores";
interface DifficultySettingsProps {
  difficulty: Difficulty;
  setDifficulty(difficulty: Difficulty): void;
}

const DifficultySettings: React.FC<DifficultySettingsProps> = ({
  difficulty,
  setDifficulty,
}) => {
  return (
    <div className="difficultySettings">
      {difficulties.map((setting) => (
        <button
          key={setting}
          onClick={() => setDifficulty(setting)}
          className={`settingBtn${difficulty === setting ? " is-selected" : ""}`}
          aria-pressed={difficulty === setting}
        >
          {setting}
        </button>
      ))}
    </div>
  );
};

export default DifficultySettings;
