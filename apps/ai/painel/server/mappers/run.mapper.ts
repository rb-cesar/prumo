import type { RunDto } from "../../shared/run.ts";
import { readProgress, readScore, readValidation } from "../domain/output.ts";
import {
  CRUD_SCORE_FILE,
  CURRENT_SCORE_FILE,
  MINE_SCORE_FILE,
  SCORE_FILE,
  TRAINING_STEP,
} from "../domain/pipeline.ts";
import type { RunRecord, RunRepository } from "../repositories/run.repository.ts";

/** Só o fim da saída da etapa interessa para saber o andamento. */
const PROGRESS_TAIL = 4_000;
const WHOLE_LOG = 2_000_000;

export function toRunDto(run: RunRecord, repository: RunRepository): RunDto {
  const { stepOffset, ...fields } = run;
  const score = (file: string) => readScore(repository.readFile(run.id, file));
  return {
    ...fields,
    crud: run.crud === true,
    progress: readProgress(repository.readLog(run.id, PROGRESS_TAIL, stepOffset)),
    canPause: run.status === "rodando" && run.steps[run.currentStep] === TRAINING_STEP,
    canResume: run.status !== "rodando" && repository.hasCheckpoint(run.id),
    score: score(SCORE_FILE),
    crudScore: score(CRUD_SCORE_FILE),
    mineScore: score(MINE_SCORE_FILE),
    currentMineScore: score(CURRENT_SCORE_FILE),
    validation: readValidation(repository.readLog(run.id, WHOLE_LOG)),
  };
}
