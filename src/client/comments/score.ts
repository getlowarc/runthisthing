export type Scored = { up: number; down: number; vote?: 1 | -1 };
export const score = (c: Scored) => c.up - c.down + (c.vote ?? 0);
