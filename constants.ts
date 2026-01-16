import { LevelInfo } from './types';

export const SCORE_PER_QUESTION = 10;
export const QUESTION_TIME_LIMIT = 30; // seconds
export const TOTAL_QUESTIONS_PER_LEVEL = 10; // Number of questions per level

export const LEVELS: LevelInfo[] = [
  { id: 2, name: 'Cấp độ 1', minMultiplier: 2, maxMultiplier: 2, rewardTitle: 'Tân học sinh' },
  { id: 3, name: 'Cấp độ 2', minMultiplier: 3, maxMultiplier: 3, rewardTitle: 'Nhà khám phá nhỏ' },
  { id: 4, name: 'Cấp độ 3', minMultiplier: 4, maxMultiplier: 4, rewardTitle: 'Ngôi sao thông minh' },
  { id: 5, name: 'Cấp độ 4', minMultiplier: 5, maxMultiplier: 5, rewardTitle: 'Chiến binh trí tuệ' },
  { id: 6, name: 'Cấp độ 5', minMultiplier: 6, maxMultiplier: 6, rewardTitle: 'Thủ lĩnh học tập' },
  { id: 7, name: 'Cấp độ 6', minMultiplier: 7, maxMultiplier: 7, rewardTitle: 'Hiệp sĩ chinh phục' },
  { id: 8, name: 'Cấp độ 7', minMultiplier: 8, maxMultiplier: 8, rewardTitle: 'Bậc thầy tri thức' },
  { id: 9, name: 'Cấp độ 8', minMultiplier: 9, maxMultiplier: 9, rewardTitle: 'Nhà vô địch Roboki' },
];

export const TUTOR_LINK = 'https://roboki.vn/g/67ddbd59923d0072befa1365';

export const SOUND_CORRECT_ANSWER = '/sounds/ting.mp3'; // Placeholder path
export const SOUND_WRONG_ANSWER = '/sounds/oops.mp3';   // Placeholder path
export const SOUND_BACKGROUND_MUSIC = '/sounds/bg_music.mp3'; // Placeholder path

export const FEEDBACK_CORRECT = 'Chính xác!';
export const FEEDBACK_WRONG = 'Thử lại nhé!';
export const FEEDBACK_TIMEOUT = 'Hết giờ! Cố gắng lần sau nhé!';
