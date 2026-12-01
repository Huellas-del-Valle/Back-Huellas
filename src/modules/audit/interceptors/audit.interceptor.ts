import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AuditService } from '../audit.service';

const MUTABLE_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

interface AuditableRequest {
  method: string;
  originalUrl?: string;
  url?: string;
  body?: unknown;
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
  user?: {
    id?: string;
    sub?: string;
  };
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<AuditableRequest>();
    const method = request.method?.toUpperCase();

    if (!method || !MUTABLE_HTTP_METHODS.has(method)) {
      return next.handle();
    }

    const endpoint = request.originalUrl || request.url || '/';
    const ipAddress = this.extractIp(request);

    return next.handle().pipe(
      tap(() => {
        const userId = request.user?.id ?? request.user?.sub ?? null;

        this.auditService.logAsync({
          userId,
          action: method,
          endpoint,
          requestPayload: request.body ?? null,
          ipAddress,
        });
      }),
    );
  }

  private extractIp(request: AuditableRequest): string | null {
    const forwarded = request.headers?.['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      return forwarded.split(',')[0].trim();
    }
    if (Array.isArray(forwarded) && forwarded.length > 0) {
      return forwarded[0].trim();
    }
    return request.ip ?? null;
  }
}

