import type { PaginationQueryDto } from './pagination-query.dto';

export interface PaginationMetaDto {
  readonly page: number;
  readonly limit: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

export interface PaginatedResponseDto<T> {
  readonly items: readonly T[];
  readonly pagination: PaginationMetaDto;
}

export function createPaginatedResponse<T>(
  items: readonly T[],
  totalItems: number,
  query: Pick<PaginationQueryDto, 'page' | 'limit'>,
): PaginatedResponseDto<T> {
  if (!Number.isSafeInteger(query.page) || query.page < 1) {
    throw new RangeError('page must be a positive safe integer');
  }

  if (!Number.isSafeInteger(query.limit) || query.limit < 1) {
    throw new RangeError('limit must be a positive safe integer');
  }

  if (!Number.isSafeInteger(totalItems) || totalItems < 0) {
    throw new RangeError('totalItems must be a non-negative safe integer');
  }

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / query.limit);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPreviousPage: query.page > 1 && totalPages > 0,
    },
  };
}
