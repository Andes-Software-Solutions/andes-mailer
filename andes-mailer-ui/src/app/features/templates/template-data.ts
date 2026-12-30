import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { EmailAttachment } from '@core/api/email-content.model';
import {
  CreateEmailTemplateRequest,
  EmailTemplate,
  UpdateEmailTemplateRequest,
} from '@core/api/email-template.model';
import { Observable } from 'rxjs';

export function templatesUrl(teamId: string): string {
  return `/api/teams/${teamId}/templates`;
}

/** `/api/teams/{teamId}/templates` and each template's attachments. */
@Service()
export class TemplateData {
  private readonly _http = inject(HttpClient);

  get(teamId: string, id: string): Observable<EmailTemplate> {
    return this._http.get<EmailTemplate>(`${templatesUrl(teamId)}/${id}`);
  }

  create(teamId: string, request: CreateEmailTemplateRequest): Observable<EmailTemplate> {
    return this._http.post<EmailTemplate>(templatesUrl(teamId), request);
  }

  update(
    teamId: string,
    id: string,
    request: UpdateEmailTemplateRequest,
  ): Observable<EmailTemplate> {
    return this._http.put<EmailTemplate>(`${templatesUrl(teamId)}/${id}`, request);
  }

  /** The API names the copy, as "X (copy)" or the next free "X (copy N)". */
  duplicate(teamId: string, id: string): Observable<EmailTemplate> {
    return this._http.post<EmailTemplate>(`${templatesUrl(teamId)}/${id}/duplicate`, {
      name: null,
    });
  }

  remove(teamId: string, id: string): Observable<void> {
    return this._http.delete<void>(`${templatesUrl(teamId)}/${id}`);
  }

  /** Answers once the file is received; poll `attachment` for the upload to storage. */
  attach(teamId: string, id: string, file: File): Observable<EmailAttachment> {
    const body = new FormData();
    body.append('file', file);

    return this._http.post<EmailAttachment>(`${templatesUrl(teamId)}/${id}/attachments`, body);
  }

  attachment(teamId: string, id: string, attachmentId: string): Observable<EmailAttachment> {
    return this._http.get<EmailAttachment>(
      `${templatesUrl(teamId)}/${id}/attachments/${attachmentId}`,
    );
  }

  detach(teamId: string, id: string, attachmentId: string): Observable<void> {
    return this._http.delete<void>(`${templatesUrl(teamId)}/${id}/attachments/${attachmentId}`);
  }
}
