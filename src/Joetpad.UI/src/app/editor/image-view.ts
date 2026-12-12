import { Node as DocNode } from 'prosemirror-model';
import { NodeView, EditorView } from 'prosemirror-view';
import { limitWidth, raster } from './markdown';

export class ImageView implements NodeView {
  readonly dom = document.createElement('span');
  private readonly picture = document.createElement('img');
  private readonly handle = document.createElement('span');

  constructor(private readonly node: DocNode, private readonly view: EditorView,
              private readonly position: () => number | undefined) {
    this.dom.className = 'picture';
    this.dom.contentEditable = 'false';
    this.picture.alt = node.attrs['alt'] || 'Image';
    if (raster.test(node.attrs['src'])) this.picture.src = node.attrs['src'];
    else this.picture.title = 'External image disabled. Paste a local copy to embed it.';
    if (node.attrs['width']) this.picture.width = limitWidth(Number(node.attrs['width']));
    this.handle.className = 'resize';
    this.handle.title = 'Drag to resize · Double-click to restore original size';
    this.handle.addEventListener('pointerdown', e => this.resize(e));
    this.handle.addEventListener('dblclick', () => this.commit(this.picture.naturalWidth));
    this.dom.append(this.picture, this.handle);
  }

  private resize(event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();
    const origin = event.clientX;
    const width = this.picture.getBoundingClientRect().width;
    this.handle.setPointerCapture(event.pointerId);
    this.dom.classList.add('resizing');
    this.handle.onpointermove = e => {
      this.picture.width = limitWidth(width + e.clientX - origin);
      this.dom.dataset['size'] = this.picture.width + ' px';
    };
    this.handle.onlostpointercapture = () => {
      this.handle.onpointermove = null;
      this.dom.classList.remove('resizing');
      this.commit(this.picture.width);
    };
  }
  private commit(width: number) {
    const pos = this.position();
    if (pos !== undefined && width > 0 && width !== this.node.attrs['width']) {
      this.view.dispatch(this.view.state.tr.setNodeMarkup(pos, undefined, {...this.node.attrs, width:limitWidth(width)}));
    }
  }
  stopEvent(event: Event) { return event.target === this.handle; }
  ignoreMutation() { return true; }
}
