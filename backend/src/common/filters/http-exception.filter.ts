import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  PrismaClientKnownRequestError,
  PrismaClientValidationError,
} from '@prisma/client/runtime/client';
import * as fs from 'fs';
import * as path from 'path';

const LOG_DIR = path.join(process.cwd(), 'logs');
const LOG_FILE = path.join(LOG_DIR, 'db-errors.log');

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpErrorFilter');

  private logDbError(entry: Record<string, unknown>) {
    try {
      if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
      fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + '\n');
    } catch (writeErr) {
      this.logger.error(`Failed to write db-errors.log: ${writeErr}`);
    }
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const user = (request as any).user as
      | { id?: string; email?: string | null; academyId?: string | null }
      | undefined;

    let status: number;
    let message: string | string[];
    let error: string | null = null;
    // Extra fields of a structured HttpException body (e.g. ROOM_CONFLICT's
    // `code` / `conflicts` / `canOverride`) are passed through to the client.
    let extra: Record<string, unknown> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      const resObj =
        typeof res === 'object' && res !== null
          ? (res as Record<string, unknown>)
          : null;
      message = (resObj?.message as string | string[]) ?? (res as string);
      error = (resObj?.error as string) ?? null;
      if (resObj) {
        const { message: _m, error: _e, statusCode: _s, ...rest } = resObj;
        void _m;
        void _e;
        void _s;
        extra = rest;
      }
    } else if (exception instanceof PrismaClientKnownRequestError) {
      this.logDbError({
        timestamp: new Date().toISOString(),
        method: request.method,
        path: request.url,
        userId: user?.id ?? null,
        email: user?.email ?? null,
        academyId: user?.academyId ?? null,
        prismaCode: exception.code,
        message: exception.message,
      });
      this.logger.error(
        `Prisma ${exception.code} on ${request.method} ${request.url}: ${exception.message}`,
      );
      switch (exception.code) {
        case 'P2002':
          status = HttpStatus.CONFLICT;
          message = 'A record with this value already exists.';
          error = 'Conflict';
          break;
        case 'P2025':
          status = HttpStatus.NOT_FOUND;
          message = 'Record not found.';
          error = 'Not Found';
          break;
        case 'P2003':
          status = HttpStatus.BAD_REQUEST;
          message = 'Related record not found (foreign key constraint failed).';
          error = 'Bad Request';
          break;
        default:
          status = HttpStatus.INTERNAL_SERVER_ERROR;
          message = `Database error: ${exception.code}`;
          error = 'Internal Server Error';
      }
    } else if (exception instanceof PrismaClientValidationError) {
      status = HttpStatus.BAD_REQUEST;
      message = 'Invalid data provided to the database.';
      error = 'Bad Request';
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = 'Internal server error';
      error = null;
      const err = exception as Error;
      this.logDbError({
        timestamp: new Date().toISOString(),
        method: request.method,
        path: request.url,
        userId: user?.id ?? null,
        email: user?.email ?? null,
        academyId: user?.academyId ?? null,
        prismaCode: null,
        message: err?.message ?? String(exception),
        stack: err?.stack ?? null,
      });
      this.logger.error(
        `Unhandled error on ${request.method} ${request.url}: ${err?.message ?? exception}`,
        err?.stack,
      );
    }

    const errorResponse = {
      ...extra,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
      error,
    };

    response.status(status).json(errorResponse);
  }
}
