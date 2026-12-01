import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogsQueryDto } from './dto/audit-logs-query.dto';
import { PaginatedAuditLogsResponseDto } from './dto/audit-logs-response.dto';
import { AuditLog } from './entities/audit-log.entity';

export interface CreateAuditLogInput {
  userId?: string | null;
  action: string;
  endpoint: string;
  requestPayload?: unknown;
  ipAddress?: string | null;
}

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'authorization',
]);

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogRepository: Repository<AuditLog>,
  ) {}

  async log(entry: CreateAuditLogInput): Promise<AuditLog> {
    const sanitizedPayload = this.sanitizePayload(entry.requestPayload);

    const record = this.auditLogRepository.create({
      userId: entry.userId ?? null,
      action: entry.action,
      endpoint: entry.endpoint.slice(0, 255),
      requestPayload: sanitizedPayload,
      ipAddress: entry.ipAddress ? entry.ipAddress.slice(0, 45) : null,
    });

    return this.auditLogRepository.save(record);
  }

  logAsync(entry: CreateAuditLogInput): void {
    void this.log(entry).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Error al registrar traza de auditoría: ${message}`);
    });
  }

  async findAll(query: AuditLogsQueryDto): Promise<PaginatedAuditLogsResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.auditLogRepository
      .createQueryBuilder('audit')
      .orderBy('audit.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.userId) {
      qb.andWhere('audit.userId = :userId', { userId: query.userId });
    }

    if (query.action) {
      qb.andWhere('audit.action = :action', { action: query.action.toUpperCase() });
    }

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  private sanitizePayload(payload: unknown): Record<string, unknown> | null {
    if (payload === null || payload === undefined) {
      return null;
    }

    if (typeof payload !== 'object' || Array.isArray(payload)) {
      return { value: payload } as Record<string, unknown>;
    }

    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else if (value && typeof value === 'object' && !Array.isArray(value)) {
        sanitized[key] = this.sanitizePayload(value);
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }
}

