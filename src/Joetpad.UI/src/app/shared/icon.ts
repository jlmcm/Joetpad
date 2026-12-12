import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const paths: Record<string,string> = {
  plus: 'M5 12h14M12 5v14', close:'M6 6l12 12M18 6 6 18', chevron:'m6 9 6 6 6-6',
  file:'M6 2h8l5 5v15H5V2h1m8 0v6h5M9 12h6m-6 4h5',
  save:'M4 3h13l4 4v14H3V3h1m3 0v6h9V3M7 21v-8h10v8',
  folder:'M2 18V5a1 1 0 0 1 1-1h6l3 3h8v4M2 19l3-8h17l-3 9H2z',
  undo:'M4 10h10a6 6 0 1 1 0 12h-3M4 10l5-5m-5 5 5 5',
  redo:'M20 10H10a6 6 0 1 0 0 12h3m7-12-5-5m5 5-5 5',
  strong:'M6 3h7a4.5 4.5 0 1 1 0 9H6zm0 9h8a4.5 4.5 0 1 1 0 9H6z',
  em:'M10 4h9M5 20h9M15 4 9 20', strike:'M17 6c-2-4-12-4-12 1 0 2 2 3 4 4m5 2c7 2 4 9-3 8-3 0-5-1-6-3M2 12h20',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  bullets:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  numbers:'M10 6h11M10 12h11M10 18h11M3 5l2-1v5m-2 5c1-2 4-1 3 1l-3 4h4',
  quote:'M3 5h7v8l-5 6H3l3-6H3zM14 5h7v8l-5 6h-2l3-6h-3z',
  image:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM3 17l5-5 4 4 4-5 5 5M14 7a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
  link:'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
  table:'M3 4h18v16H3zM3 9h18M3 14h18M9 9v11M15 9v11',
  find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
  settings:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h3m4 0h11M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm7 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm-8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  write:'m4 16 13-13 4 4-13 13-5 1zM14 6l4 4', down:'M12 4v16m-7-7 7 7 7-7',
  up:'M12 20V4m-7 7 7-7 7 7', check:'m4 12 5 5L20 6', minus:'M5 12h14',
};
@Component({
  selector: 'jp-icon', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
   [attr.stroke-width]="name() === 'strong' ? 2.9 : 1.8" stroke-linecap="round" stroke-linejoin="round">
   <path [attr.d]="paths[name()]"></path></svg>`,
  styles: [':host, svg { display: block; width: var(--icon, 17px); height: var(--icon, 17px); flex: none; }'],
})
export class Icon {
  readonly name = input.required<string>();
  readonly paths = paths;
}
