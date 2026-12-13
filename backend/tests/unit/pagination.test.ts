import { describe, expect, it } from 'vitest';
import { buildPaginationMeta, toSkipTake } from '../../src/utils/pagination.js';

describe('buildPaginationMeta', () => {
  it('describes a middle page', () => {
    expect(buildPaginationMeta({ page: 2, limit: 5, totalItems: 12 })).toEqual({
      page: 2,
      limit: 5,
      totalItems: 12,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  it('describes the last, partially filled page', () => {
    expect(buildPaginationMeta({ page: 3, limit: 5, totalItems: 12 })).toMatchObject({
      totalPages: 3,
      hasNextPage: false,
      hasPrevPage: true,
    });
  });

  it('describes an exact multiple of the page size', () => {
    expect(buildPaginationMeta({ page: 2, limit: 5, totalItems: 10 })).toMatchObject({
      totalPages: 2,
      hasNextPage: false,
    });
  });

  it('describes an empty result', () => {
    expect(buildPaginationMeta({ page: 1, limit: 10, totalItems: 0 })).toEqual({
      page: 1,
      limit: 10,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    });
  });

  it('describes a page past the end', () => {
    expect(buildPaginationMeta({ page: 9, limit: 5, totalItems: 12 })).toMatchObject({
      totalPages: 3,
      hasNextPage: false,
      hasPrevPage: true,
    });
  });
});

describe('toSkipTake', () => {
  it('converts page/limit to an offset', () => {
    expect(toSkipTake({ page: 1, limit: 10 })).toEqual({ skip: 0, take: 10 });
    expect(toSkipTake({ page: 3, limit: 5 })).toEqual({ skip: 10, take: 5 });
  });
});
