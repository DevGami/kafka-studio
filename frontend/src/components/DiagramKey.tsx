import type { ReactNode } from 'react';
import { WagonDrawing } from './Wagon';

/** Explains the drawing, like the key on a map. */
export function DiagramKey() {
  return (
    <section aria-label="How to read the diagram" className="grid gap-x-8 gap-y-5 border-t border-steel-300 bg-steel-100 px-4 py-5 sm:grid-cols-2 sm:px-6 xl:grid-cols-4">
      <Item sample={<Sample><WagonDrawing colour="var(--color-wagon-1)" /></Sample>}>
        <b>With a key.</b> The same key has the same colour and always joins the same track, so its messages stay in order.
      </Item>
      <Item sample={<Sample><WagonDrawing colour={null} /></Sample>}>
        <b>Without a key.</b> These take turns over all tracks, which spreads the load but gives no order between them.
      </Item>
      <Item sample={<span className="lane-unread !relative block h-3 w-24" />}>
        <b>Not read yet.</b> The tape runs from a group&rsquo;s last read to the end of the track. The messages above it are its lag.
      </Item>
      <Item sample={<span className="tunnel !relative !top-0 w-24"><b>Offsets</b></span>}>
        <b>Out of sight.</b> This page only sees what it sends and what groups read. Other offsets are unknown to it.
      </Item>
    </section>
  );
}

const Sample = ({ children }: { children: ReactNode }) => (
  <span className="relative block h-[66px] w-24">{children}</span>
);

const Item = ({ sample, children }: { sample: ReactNode; children: ReactNode }) => (
  <div className="flex items-center gap-4">
    <span className="shrink-0" aria-hidden="true">{sample}</span>
    <p className="text-[15px] leading-snug">{children}</p>
  </div>
);
