import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

const policy = [
  "default-src 'none'", "style-src 'unsafe-inline'", "img-src data:", "font-src data:",
  "base-uri 'none'", "form-action 'none'", "script-src 'none'", "frame-src 'none'",
].join('; ');

@Component({
  selector: 'jp-html-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<iframe title="HTML preview" sandbox="" referrerpolicy="no-referrer" [srcdoc]="page()"></iframe>',
  styles: [':host,iframe{display:block;flex:1;width:100%;height:100%;border:0;background:#fff;color-scheme:light}'],
})
export class HtmlPreview {
  readonly source = input.required<string>();
  private readonly sanitizer = inject(DomSanitizer);

  readonly page = computed(() => {
    // Parse offscreen, with no browsing context. Preserve inline styles without
    // giving the document a script context, navigation, or access to local files.
    const doc = document.implementation.createHTMLDocument('');
    doc.documentElement.innerHTML = this.source();
    for (const node of doc.querySelectorAll('script,meta,base,link,iframe,frame,object,embed,template,portal')) node.remove();
    for (const node of doc.querySelectorAll('*')) {
      for (const attribute of Array.from(node.attributes)) {
        if (/^(on|href$|xlink:href$|action$|formaction$|target$|autofocus$|srcdoc$|ping$)/i.test(attribute.name))
          node.removeAttributeNode(attribute);
      }
    }
    const meta = doc.createElement('meta');
    meta.httpEquiv = 'Content-Security-Policy';
    meta.content = policy;
    doc.head.prepend(meta);
    // Only bind this value to the statically sandboxed iframe above.
    return this.sanitizer.bypassSecurityTrustHtml('<!doctype html>'+doc.documentElement.outerHTML);
  });
}
