import type { GradeBand, InputMode, OpMode, TimerSetting } from './types';

export interface ClassroomOverrides {
  grade?: GradeBand;
  timerSec?: TimerSetting;
  opMode?: OpMode;
  inputMode?: InputMode;
}

export function parseClassroomParams(search: string): ClassroomOverrides {
  const result: ClassroomOverrides = {};
  if (!search || typeof search !== 'string') return result;

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search);
  } catch {
    return result;
  }

  const rawGrade = (params.get('grade') || '').trim().toUpperCase();
  switch (rawGrade) {
    case 'K':
    case '1':
    case '2':
    case '3':
      result.grade = rawGrade;
      break;
    default:
      break;
  }

  const rawTimer = (params.get('timer') || '').trim().toLowerCase();
  switch (rawTimer) {
    case 'off':
    case 'none':
    case 'zen':
      result.timerSec = null;
      break;
    case '15':
      result.timerSec = 15;
      break;
    case '10':
      result.timerSec = 10;
      break;
    case '7':
      result.timerSec = 7;
      break;
    case '5':
      result.timerSec = 5;
      break;
    default:
      break;
  }

  const rawMode = (params.get('mode') || '').trim().toLowerCase();
  switch (rawMode) {
    case 'add':
    case 'addition':
      result.opMode = 'add';
      break;
    case 'sub':
    case 'subtraction':
      result.opMode = 'sub';
      break;
    case 'mult':
    case 'multiplication':
      result.opMode = 'mult';
      break;
    case 'mixed':
      result.opMode = 'mixed';
      break;
    default:
      break;
  }

  const rawInput = (params.get('input') || '').trim().toLowerCase();
  switch (rawInput) {
    case 'numpad':
      result.inputMode = 'numpad';
      break;
    case 'tiles':
      result.inputMode = 'tiles';
      break;
    default:
      break;
  }

  return result;
}
