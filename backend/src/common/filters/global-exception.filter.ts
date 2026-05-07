import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const logger = new Logger(GlobalExceptionFilter.name);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let error = 'Internal Server Error';
    let message = 'Iltimos biroz kuting, serverda nosozlik yuz berdi';
    let fieldErrors: Record<string, string[]> | undefined;

    if (exception instanceof BadRequestException) {
      status = HttpStatus.BAD_REQUEST;
      error = 'Bad Request';
      const responseBody = exception.getResponse();
      if (typeof responseBody === 'object' && responseBody !== null) {
        const body = responseBody as Record<string, unknown>;
        const msg = body.message;
        const rawFieldErrors = body.fieldErrors;

        if (rawFieldErrors && typeof rawFieldErrors === 'object' && !Array.isArray(rawFieldErrors)) {
          const normalized: Record<string, string[]> = {};
          for (const [key, value] of Object.entries(rawFieldErrors)) {
            if (Array.isArray(value)) {
              normalized[key] = value.filter((item): item is string => typeof item === 'string');
            } else if (typeof value === 'string') {
              normalized[key] = [value];
            }
          }

          if (Object.keys(normalized).length > 0) {
            error = 'Validation Failed';
            message = typeof msg === 'string' ? msg : "Yuborilgan ma'lumotlarda xatolik bor";
            fieldErrors = normalized;
            response.status(status).json({
              timestamp: new Date().toISOString(),
              status,
              error,
              message,
              fieldErrors,
            });
            return;
          }
        }

        if (Array.isArray(msg)) {
          error = 'Validation Failed';
          message = "Yuborilgan ma'lumotlarda xatolik bor";
          const errors: Record<string, string[]> = {};
          msg.forEach((item) => {
            if (typeof item === 'string') {
              errors._general = [...(errors._general ?? []), item];
            }
          });
          fieldErrors = errors;
        } else if (typeof msg === 'string') {
          message = msg;
        }
      }
    } else if (exception instanceof UnauthorizedException) {
      status = HttpStatus.UNAUTHORIZED;
      error = 'Unauthorized';
      message = 'Invalid username or password';
    } else if (exception instanceof ForbiddenException) {
      status = HttpStatus.FORBIDDEN;
      error = 'Forbidden';
      message = 'Access denied';
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const body = res as Record<string, unknown>;
        if (typeof body.message === 'string') {
          message = body.message;
        }
      }
      error = HttpStatus[status] ?? 'Error';
    } else if (
      exception instanceof Prisma.PrismaClientInitializationError ||
      exception instanceof Prisma.PrismaClientRustPanicError ||
      exception instanceof Prisma.PrismaClientUnknownRequestError
    ) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      error = 'Service Unavailable';
      message = 'Iltimos biroz kuting, serverda nosozlik yuz berdi';
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        error = 'Conflict';
        message = "Ma'lumot allaqachon mavjud";
      } else {
        status = HttpStatus.BAD_REQUEST;
        error = 'Bad Request';
        message = "So'rovni bajarishda xatolik yuz berdi";
      }
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = HttpStatus.BAD_REQUEST;
      error = 'Bad Request';
      message = "Yuborilgan ma'lumotlar noto'g'ri";
    } else if (exception instanceof Error) {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      error = 'Internal Server Error';
      message = 'Iltimos biroz kuting, serverda nosozlik yuz berdi';
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      logger.error(
        exception instanceof Error ? exception.message : 'Unknown exception',
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json({
      timestamp: new Date().toISOString(),
      status,
      error,
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
    });
  }
}
