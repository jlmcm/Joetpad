import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const paths: Record<string,string> = {
  puzzle:'M4 4h6a2.5 2.5 0 1 1 5 0h5v6a2.5 2.5 0 1 1 0 5v5h-6a2.5 2.5 0 1 0-5 0H4v-6a2.5 2.5 0 1 0 0-5Z',
  eye:'M2 12Q6 5 12 5T22 12Q18 19 12 19T2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  page:'M5 2h14v20H5z M8 6h8M8 10h8M8 14h8M8 18h5',
  sidebar:'M3 4h18v16H3zM9 4v16M5.5 8h1M5.5 11h1M5.5 14h1',
  plus: 'M5 12h14M12 5v14', close:'M6 6l12 12M18 6 6 18', chevron:'m6 9 6 6 6-6',
  file:'M6 2h8l5 5v15H5V2h1m8 0v6h5M9 12h6m-6 4h5',
  save:'M4 3h13l4 4v14H3V3h1m3 0v6h9V3M7 21v-8h10v8',
  refresh:'M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 15-3l2 4M3 14l2 4a8.5 8.5 0 0 0 15-3',
  promote:'M12 20V7m-5 5 5-5 5 5M4 3h16',
  folder:'M2 18V5a1 1 0 0 1 1-1h6l3 3h8v4M2 19l3-8h17l-3 9H2z',
  undo:'M4 10h10a6 6 0 1 1 0 12h-3M4 10l5-5m-5 5 5 5',
  redo:'M20 10H10a6 6 0 1 0 0 12h3m7-12-5-5m5 5-5 5',
  strong:'M6 3h7a4.5 4.5 0 1 1 0 9H6zm0 9h8a4.5 4.5 0 1 1 0 9H6z',
  em:'M10 4h9M5 20h9M15 4 9 20', strike:'M17 6c-2-4-12-4-12 1 0 2 2 3 4 4m5 2c7 2 4 9-3 8-3 0-5-1-6-3M2 12h20',
  snippet:'M9 4H7Q5 4 5 7v2q0 3-3 3 3 0 3 3v2q0 3 2 3h2M15 4h2q2 0 2 3v2q0 3 3 3-3 0-3 3v2q0 3-2 3h-2',
  numbersMargin:'M3 4h2v5m-2 6q2-3 3 0l-3 4h3M10 6h11M10 12h11M10 18h11',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  bullets:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  numbers:'M10 6h11M10 12h11M10 18h11M3 5l2-1v5m-2 5c1-2 4-1 3 1l-3 4h4',
  quote:'M3 5h7v8l-5 6H3l3-6H3zM14 5h7v8l-5 6h-2l3-6h-3z',
  image:'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM3 17l5-5 4 4 4-5 5 5M14 7a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
  link:'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
  table:'M3 4h18v16H3zM3 9h18M3 14h18M9 9v11M15 9v11',
  find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
  settings:'M9.6 2h4.8l.6 2.6 1.9.9 2.4-1 2.3 4-2 1.9v3.2l2 1.9-2.3 4-2.4-1-1.9.9-.6 2.6H9.6L9 19.4l-1.9-.9-2.4 1-2.3-4 2-1.9v-3.2l-2-1.9 2.3-4 2.4 1L9 4.6z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 1 1 6.8 0z',
  back:'M21 12H3m8-8-8 8 8 8',
  palette:'M12 2a10 10 0 1 0 0 20c3 0 0-5 2-6 2-1 8 1 8-4A10 10 0 0 0 12 2zM6 11h.8 M9 7h.8 M14 6h.8 M17 10h.8',
  font:'M2 16 7 3l5 13M4 11h6m1 10 5-13 6 13m-9-4h7',
  wrap:'M3 5h18M3 11h14a4 4 0 0 1 0 8h-5m3-3-3 3 3 3M3 18h4',
  format:'M4 3l17 17-4 1L3 7zM14 8l5-5 2 2-5 5M9 14l-6 7 4-1 4-4',
  external:'M13 4h8v8M21 4l-9 9m-1-7H5v14h14v-6M2 9v14h14',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM12 6v6l4 2',
  spell:'M2 11l3-8 3 8m-4-3h3m4-5v8h3a2 2 0 0 0 0-4h-3 3a2 2 0 0 0 0-4zM22 3h-1a4 4 0 0 0 0 8h1M7 17l4 4 7-7',
  window:'M3 4h18v16H3zM3 9h18M7 4v5',
  center:'M3 5h18M7 10h10M3 15h18M7 20h10',
  status:'M3 4h18v16H3zM3 15h18M8 15v5',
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
