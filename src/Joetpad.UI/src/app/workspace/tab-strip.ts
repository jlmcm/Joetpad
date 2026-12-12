import { AfterViewInit, Component, ChangeDetectionStrategy, inject, output, signal } from '@angular/core';
import { WorkspaceService } from './workspace-service';
import { Desktop } from './desktop';
import type {DropPoint} from './tab-layout';
import { Icon } from '../shared/icon';

interface Grip extends DropPoint { pointer:number; id:string; name:string }

@Component({
  selector:'jp-tabs', imports:[Icon], templateUrl:'./tab-strip.html', styleUrl:'./tab-strip.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host:{'(document:keydown.escape)':'cancel()', '(document:pointermove)':'drag($event)',
        '(document:pointerup)':'drop($event)', '(document:pointercancel)':'cancel()'},
})
export class TabStrip implements AfterViewInit {
  readonly workspace = inject(WorkspaceService);
  readonly closeTab = output<string>();
  readonly openFolder = output<void>();
  readonly ghost = signal<Grip|null>(null);
  readonly marker = signal<number|null>(null);
  private readonly bridge = inject(Desktop).bridge;
  private grip?:Grip;
  private skipClick = false;

  ngAfterViewInit() {
    const bridge = this.bridge;
    if (!bridge) return;
    bridge.onTabHover(point=>{
      if (point) this.slot(point);
      else this.marker.set(null);
    });
    bridge.onTab(async(token,tab,point)=>{
      this.marker.set(null);
      try {
        const index = point ? this.slot(point,'',false) : 0;
        await this.workspace.acceptTab(tab,index,!point);
        bridge.answerTab(token,'');
      } catch (error) {
        bridge.answerTab(token,error instanceof Error ? error.message : 'Could not move this tab.');
      }
    });
    bridge.ready();
  }

  activate(id:string) {
    if (!this.skipClick) this.workspace.activate(id);
  }
  begin(event:PointerEvent,id:string,name:string) {
    if (event.button!==0 || !event.isPrimary || this.workspace.moving()) return;
    this.skipClick=false;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.grip={pointer:event.pointerId,id,name,x:event.clientX,y:event.clientY};
  }

  // Compare against tab midpoints. The insertion marker and final drop use the same coordinates.
  private slot(point:DropPoint,exclude='',paint=true) {
    const row = document.querySelector<HTMLElement>('.title-row')!;
    const bounds = row.getBoundingClientRect();
    const strip = row.querySelector<HTMLElement>('.tabs')!;
    const box = strip.getBoundingClientRect();
    if (paint && strip.scrollWidth>strip.clientWidth && point.y<=bounds.bottom) {
      if (point.x<box.left+18) strip.scrollLeft-=20;
      if (point.x>box.right-18) strip.scrollLeft+=20;
    }
    const tabs = Array.from(strip.querySelectorAll<HTMLElement>('.tab'))
      .filter(el=>el.dataset['tabId']!==exclude).map(el=>el.getBoundingClientRect());
    const before = tabs.findIndex(rect=>point.x<rect.left+rect.width/2);
    const slot = point.y>bounds.bottom || before<0 ? tabs.length : before;
    const x = tabs[slot]?.left ?? tabs.at(-1)?.right ?? box.left;
    if (paint) this.marker.set(Math.max(box.left,Math.min(box.right,x))-bounds.left);
    return slot;
  }

  drag(event:PointerEvent) {
    const grip=this.grip;
    if (!grip || grip.pointer!==event.pointerId) return;
    const point={x:event.clientX,y:event.clientY};
    if (!this.ghost() && Math.hypot(point.x-grip.x,point.y-grip.y)<6) return;
    this.skipClick=true;
    this.ghost.set({...grip,...point});
    if (this.outside(point)) {
      this.marker.set(null);
      this.bridge?.hoverTab(point);
    } else {
      this.bridge?.hoverTab(null);
      if (this.inRow(point)) this.slot(point,grip.id);
      else this.marker.set(null);
    }
  }
  drop(event:PointerEvent) {
    if (!this.grip || this.grip.pointer!==event.pointerId) return;
    const current=this.ghost();
    this.cancel();
    if (!current) return;
    event.preventDefault();
    const point={x:event.clientX,y:event.clientY};
    if (this.outside(point)) void this.workspace.moveToWindow(current.id,point);
    else if (this.inRow(point)) this.workspace.reposition(current.id,this.slot(point,current.id,false));
    else if (point.y>180 && this.bridge) void this.workspace.moveToWindow(current.id);
  }
  cancel() {
    if (!this.grip) return;
    if (this.ghost()) this.bridge?.hoverTab(null);
    this.grip=undefined;
    this.ghost.set(null);
    this.marker.set(null);
    if (this.skipClick) setTimeout(()=>this.skipClick=false,0);
  }
  private outside({x,y}:DropPoint) {
    return x<0 || y<0 || x>=innerWidth || y>=innerHeight;
  }
  private inRow({y}:DropPoint) {
    const row=document.querySelector('.title-row')!.getBoundingClientRect();
    return y>=row.top && y<=row.bottom;
  }
}
