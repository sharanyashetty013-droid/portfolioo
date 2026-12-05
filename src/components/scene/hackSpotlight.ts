import { portfolioData } from '../../data/portfolioData';

/**
 * The Hackathons island shows ONE hackathon at a time instead of a pile of labels.
 * The spotlight drifts through them on its own; hovering or tapping a trophy
 * takes it over (and holds it there for a while).
 */
const HOLD = 2.6;   // seconds each hackathon stays in the spotlight
const PAUSE = 6;    // after you pick one, wait this long before drifting again

export const spotlight = { hovered: null as string | null, picked: null as string | null, pickedAt: -1e9, tourStart: 0 };

// best result first: winners, then finals, pitched, and participations last
const RANK: Record<string, number> = { 'Runner-up': 0, '2nd Runner-up': 1, 'Internal finals': 2, Pitched: 3, Participant: 4 };
export const hackathonsByResult = [...portfolioData.hackathons].sort(
  (a, b) => (RANK[a.badge] ?? 5) - (RANK[b.badge] ?? 5),
);

/** Start the tour again from the top winner (called when you arrive at the island). */
export const restartSpotlight = (time: number) => {
  spotlight.tourStart = time;
  spotlight.picked = null;
  spotlight.pickedAt = -1e9;
};

export const pickSpotlight = (id: string, time: number) => { spotlight.picked = id; spotlight.pickedAt = time; };

/** Which hackathon is in the spotlight at this moment (clock time in seconds). */
export function spotlightId(time: number, reducedMotion = false): string {
  const list = hackathonsByResult;
  if (spotlight.hovered) return spotlight.hovered;
  if (spotlight.picked && (reducedMotion || time - spotlight.pickedAt < PAUSE)) return spotlight.picked;
  if (reducedMotion) return list[0].id;
  // resume the tour from where the visitor left it
  const startIdx = spotlight.picked ? Math.max(0, list.findIndex((h) => h.id === spotlight.picked)) : 0;
  const since = spotlight.picked ? time - spotlight.pickedAt - PAUSE + HOLD : time - spotlight.tourStart;
  return list[(startIdx + Math.floor(since / HOLD)) % list.length].id;
}
