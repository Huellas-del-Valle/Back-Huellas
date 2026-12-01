import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { lastValueFrom, of } from 'rxjs';
import { AuditService } from './audit.service';
import { AuditLog } from './entities/audit-log.entity';
import { AuditInterceptor } from './interceptors/audit.interceptor';

describe('AuditService & AuditInterceptor', () => {
  let auditService: AuditService;
  let interceptor: AuditInterceptor;

  const mockQueryBuilder = {
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
  };

  const mockAuditRepo = {
    create: jest.fn((data: Partial<AuditLog>) => data as AuditLog),
    save: jest.fn((entity: AuditLog) =>
      Promise.resolve({
        ...entity,
        id: 'audit-uuid-1',
        createdAt: new Date('2026-10-21T18:00:00Z'),
      }),
    ),
    createQueryBuilder: jest.fn(() => mockQueryBuilder),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        AuditInterceptor,
        {
          provide: getRepositoryToken(AuditLog),
          useValue: mockAuditRepo,
        },
      ],
    }).compile();

    auditService = module.get<AuditService>(AuditService);
    interceptor = module.get<AuditInterceptor>(AuditInterceptor);
    jest.clearAllMocks();
  });

  it('should sanitize sensitive fields when logging an audit entry', async () => {
    const result = await auditService.log({
      userId: 'user-1',
      action: 'POST',
      endpoint: '/api/v1/auth/login',
      requestPayload: {
        email: 'vet@huellas.com',
        password: 'superSecretPassword',
        nested: { token: 'jwt-secret' },
      },
      ipAddress: '127.0.0.1',
    });

    expect(mockAuditRepo.create).toHaveBeenCalledWith({
      userId: 'user-1',
      action: 'POST',
      endpoint: '/api/v1/auth/login',
      requestPayload: {
        email: 'vet@huellas.com',
        password: '[REDACTED]',
        nested: { token: '[REDACTED]' },
      },
      ipAddress: '127.0.0.1',
    });
    expect(mockAuditRepo.save).toHaveBeenCalledTimes(1);
    expect(result.id).toBe('audit-uuid-1');
  });

  it('should return paginated audit logs', async () => {
    const logs = [{ id: '1', action: 'POST', endpoint: '/api/v1/clients' }] as AuditLog[];
    mockQueryBuilder.getManyAndCount.mockResolvedValue([logs, 1]);

    const res = await auditService.findAll({ page: 1, limit: 20 });

    expect(res.data).toEqual(logs);
    expect(res.meta).toEqual({
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it('AuditInterceptor should log mutable HTTP methods asynchronously', async () => {
    const logAsyncSpy = jest.spyOn(auditService, 'logAsync').mockImplementation(() => undefined);

    const mockContext = {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          originalUrl: '/api/v1/clients',
          body: { fullName: 'Juan Pérez' },
          ip: '10.0.0.5',
          headers: {},
          user: { id: 'user-uuid-123' },
        }),
      }),
    } as unknown as ExecutionContext;

    const next: CallHandler = { handle: () => of({ ok: true }) };
    await lastValueFrom(interceptor.intercept(mockContext, next));

    expect(logAsyncSpy).toHaveBeenCalledWith({
      userId: 'user-uuid-123',
      action: 'POST',
      endpoint: '/api/v1/clients',
      requestPayload: { fullName: 'Juan Pérez' },
      ipAddress: '10.0.0.5',
    });
  });

  it('AuditInterceptor should ignore GET requests', async () => {
    const logAsyncSpy = jest.spyOn(auditService, 'logAsync').mockImplementation(() => undefined);

    const mockContext = {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'GET',
          originalUrl: '/api/v1/reports/summary',
        }),
      }),
    } as unknown as ExecutionContext;

    const next: CallHandler = { handle: () => of({ data: [] }) };
    await lastValueFrom(interceptor.intercept(mockContext, next));

    expect(logAsyncSpy).not.toHaveBeenCalled();
  });
});

