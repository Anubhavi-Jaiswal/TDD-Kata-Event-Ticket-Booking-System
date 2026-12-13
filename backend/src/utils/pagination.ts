export interface PageRequest {
  page: number;
  limit: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export function toSkipTake({ page, limit }: PageRequest) {
  return { skip: (page - 1) * limit, take: limit };
}

export function buildPaginationMeta({
  page,
  limit,
  totalItems,
}: PageRequest & { totalItems: number }): PaginationMeta {
  const totalPages = Math.ceil(totalItems / limit);
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
