import {
  fsrs,
  createEmptyCard,
  computeDecayFactor,
  default_w,
  forgetting_curve,
  Rating,
  type Card,
  type Grade,
  type FSRS,
} from "ts-fsrs";

export type { Grade };
export { Rating, State, default_w } from "ts-fsrs";

/** スケジューラに渡す設定 */
export interface FsrsSettings {
  /** 目標保持率。既定 0.9 */
  requestRetention: number;
  /** 個人最適化したパラメータ21個。null なら既定値 */
  params: number[] | null;
}

export const DEFAULT_SETTINGS: FsrsSettings = {
  requestRetention: 0.9,
  params: null,
};

/**
 * スケジューラを組み立てる。
 *
 * enable_short_term: false で「1分後・10分後」といった当日中の再出題を
 * 無効にしている。演習問題は同じ日に解き直すものではないため。
 */
export function buildScheduler(settings: FsrsSettings = DEFAULT_SETTINGS): FSRS {
  return fsrs({
    enable_short_term: false,
    request_retention: settings.requestRetention,
    ...(settings.params ? { w: settings.params } : {}),
  });
}

/** review_states テーブルの行(DBに保存されている形) */
export interface ReviewStateRow {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review: string | null;
}

export function rowToCard(row: ReviewStateRow): Card {
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsed_days,
    scheduled_days: row.scheduled_days,
    learning_steps: row.learning_steps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    last_review: row.last_review ? new Date(row.last_review) : undefined,
  };
}

export function cardToRow(card: Card): ReviewStateRow {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : null,
  };
}

/** 新規演習項目を登録した際の初期FSRS状態 */
export function initialReviewState(now: Date = new Date()): ReviewStateRow {
  return cardToRow(createEmptyCard(now));
}

/** 現在のFSRS状態にレーティングを適用し、次の状態を算出する */
export function scheduleNext(
  row: ReviewStateRow,
  rating: Grade,
  now: Date = new Date(),
  settings: FsrsSettings = DEFAULT_SETTINGS,
) {
  const card = rowToCard(row);
  const { card: nextCard } = buildScheduler(settings).next(card, now, rating);
  return { nextRow: cardToRow(nextCard) };
}

/**
 * 4つの評価それぞれで次回がいつになるかを試算する(保存はしない)。
 * 評価ボタンの下に「3日後」と出すため。押す前に結果が分かると、言葉で迷いにくい。
 */
export function previewNextDues(
  row: ReviewStateRow,
  now: Date = new Date(),
  settings: FsrsSettings = DEFAULT_SETTINGS,
): Record<Grade, Date> {
  const scheduler = buildScheduler(settings);
  const card = rowToCard(row);
  const grades = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const;
  return Object.fromEntries(
    grades.map((g) => [g, scheduler.next(card, now, g).card.due]),
  ) as Record<Grade, Date>;
}

// ============================================================
// 忘却曲線(記録の画面のグラフ用)
// ============================================================

export interface ForgettingCurves {
  /** 横軸の経過日数 */
  days: number[];
  /** 最初に付けた評価(1〜4)ごとの、各日の想起確率(0〜1) */
  byGrade: { grade: Grade; values: number[]; daysToTarget: number }[];
  /** 比較用: 標準パラメータで「解けた」を付けた場合。個人最適化していなければ null */
  standardGood: { values: number[]; daysToTarget: number } | null;
}

/**
 * 初めて解いた問題を、その後どれくらいの確率で思い出せるかの曲線。
 *
 * FSRS の忘却曲線は R(t) = (1 + factor × t / S)^decay。初回の安定度 S は
 * 最初に付けた評価で決まり(パラメータの w[0]〜w[3])、曲がり方は w[20] で決まる。
 * 個人最適化するとこの5つが自分の履歴に合わせて変わるので、曲線も変わる。
 * daysToTarget は目標保持率まで下がる日数で、最初の復習日にあたる。
 */
export function forgettingCurves(settings: FsrsSettings, maxDays = 30): ForgettingCurves {
  const days = Array.from({ length: maxDays * 2 + 1 }, (_, i) => i / 2);
  const curvesFor = (w: readonly number[]) => {
    const { decay, factor } = computeDecayFactor(w);
    const toTarget = (s: number) =>
      (s / factor) * (Math.pow(settings.requestRetention, 1 / decay) - 1);
    return ([Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as const).map((grade) => {
      const s = w[grade - 1];
      return {
        grade: grade as Grade,
        values: days.map((t) => forgetting_curve(w, t, s)),
        daysToTarget: toTarget(s),
      };
    });
  };

  const byGrade = curvesFor(settings.params ?? default_w);
  const standard = settings.params ? curvesFor(default_w)[2] : null;
  return {
    days,
    byGrade,
    standardGood: standard && { values: standard.values, daysToTarget: standard.daysToTarget },
  };
}
