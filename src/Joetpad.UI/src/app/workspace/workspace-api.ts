import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Workspace } from './document';

@Injectable({ providedIn: 'root' })
export class WorkspaceApi {
  private readonly http = inject(HttpClient);

  load() {
    return firstValueFrom(this.http.get<Workspace>('/api/workspace'));
  }

  async save(snapshot: Workspace) {
    const result = await firstValueFrom(this.http.put<{revision: number}>('/api/workspace', snapshot));
    return result.revision;
  }
}
