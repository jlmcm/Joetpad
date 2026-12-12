import { computed, effect, Injectable, signal } from '@angular/core';

const defaults = {
  theme: 'system', font: 'Consolas', style: 'Regular', formatting: true, opening:'tab', recentFiles:true, size: 15, zoom: 100, wrap: true, lineNumbers: false, spell: true,
  status: true, pageView: false, htmlPreview: false, restore: true, direction: 'auto',
};
type Preferences = typeof defaults;

@Injectable({providedIn: 'root'})
export class UiService {
  readonly prefs = signal<Preferences>(this.read());
  readonly menu = signal('');
  readonly menuPosition = signal({x:0, y:0});
  readonly panel = signal('');
  readonly message = signal('');
  readonly recent = signal<string[]>([]);
  readonly systemDark = signal(matchMedia('(prefers-color-scheme: dark)').matches);
  readonly dark = computed(() => this.prefs().theme === 'dark' ||
    (this.prefs().theme === 'system' && this.systemDark()));
  private timer = 0;

  constructor() {
    window.joetpad?.onPreferences(json=>this.prefs.set({...defaults,...JSON.parse(json)}));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => this.systemDark.set(e.matches));
    effect(() => {
      const p = this.prefs();
      const root = document.documentElement;
      root.classList.toggle('dark', this.dark());
      root.style.setProperty('--font', p.font);
      root.style.setProperty('--weight', p.style.includes('Bold') ? '700' : '400');
      root.style.setProperty('--posture', p.style.includes('Italic') ? 'italic' : 'normal');
      window.joetpad?.command(p.spell ? 'spelling-on' : 'spelling-off');
      root.style.setProperty('--size', p.size * p.zoom / 100 + 'px');
      window.joetpad?.command((this.panel() === 'settings' ? 'settings-' : '') + (this.dark() ? 'dark' : 'light'));
      window.joetpad?.command('preferences:' + JSON.stringify(p));
      localStorage.setItem('preferences', JSON.stringify(p));
    });
  }

  private read(): Preferences {
    try { return {...defaults, ...JSON.parse(window.joetpad?.preferences ?? localStorage.getItem('preferences') ?? '{}')}; }
    catch { return {...defaults}; }
  }
  set(change: Partial<Preferences>) {
    this.prefs.update(value => ({...value, ...change}));
  }
  zoom(delta: number) {
    this.set({zoom: delta === 0 ? 100 : Math.min(400, Math.max(30, this.prefs().zoom + delta))});
  }
  toggle(menu: string, trigger: HTMLElement) {
    const {left,bottom} = trigger.getBoundingClientRect();
    this.menuPosition.set({x:left,y:bottom+4});
    this.menu.update(value => value === menu ? '' : menu);
  }
  toast(message: string) {
    this.message.set(message);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.message.set(''), 4200);
  }
  error(error: unknown) {
    this.toast(error instanceof Error ? error.message : 'Something went wrong. Try again.');
  }
}
