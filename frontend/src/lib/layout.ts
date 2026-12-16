import type { Track, Wagon } from './log';

export const WAGON_WIDTH = 96;
const TUNNEL_WIDTH = 148;
const START = 28; // room for the buffer stop

/** A run of offsets this page has no messages for. `to` is null when its length is unknown too. */
export type Tunnel = { from: number; to: number | null; cleared: boolean };
export type Piece =
  | { kind: 'wagon'; x: number; width: number; wagon: Wagon }
  | { kind: 'tunnel'; x: number; width: number; tunnel: Tunnel };

/** Places wagons left to right in offset order, with a tunnel over every gap. */
export function layoutTrack(track: Track): { pieces: Piece[]; tail: number } {
  const pieces: Piece[] = [];
  let x = START;
  let expected = 0;

  const addTunnel = (from: number, to: number | null) => {
    pieces.push({
      kind: 'tunnel', x, width: TUNNEL_WIDTH,
      tunnel: { from, to, cleared: to !== null && to < track.clearedBelow },
    });
    x += TUNNEL_WIDTH;
  };

  for (const wagon of track.wagons) {
    if (wagon.offset > expected) addTunnel(expected, wagon.offset - 1);
    pieces.push({ kind: 'wagon', x, width: WAGON_WIDTH, wagon });
    x += WAGON_WIDTH;
    expected = wagon.offset + 1;
  }
  if (track.end > expected) addTunnel(expected, track.end - 1);
  else if (track.end === 0 && !track.startedEmpty) addTunnel(0, null);

  return { pieces, tail: x };
}

/** Where the given offset ends on the track. */
export function positionAfter(pieces: Piece[], offset: number): number {
  for (const piece of pieces) {
    if (piece.kind === 'wagon' && piece.wagon.offset === offset) return piece.x + piece.width;
    if (piece.kind === 'tunnel' && piece.tunnel.to !== null && offset >= piece.tunnel.from && offset <= piece.tunnel.to) {
      return offset === piece.tunnel.to ? piece.x + piece.width : piece.x + piece.width / 2;
    }
  }
  return START;
}

/** Stretches of neighbouring wagons that the group was seen reading. */
export function readRuns(pieces: Piece[], groupId: string): { x: number; width: number }[] {
  const runs: { x: number; width: number }[] = [];
  for (const piece of pieces) {
    if (piece.kind !== 'wagon' || !piece.wagon.reads[groupId]) continue;
    const last = runs.at(-1);
    if (last && last.x + last.width === piece.x) last.width += piece.width;
    else runs.push({ x: piece.x, width: piece.width });
  }
  return runs;
}
