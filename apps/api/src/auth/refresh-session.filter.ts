import { Prisma } from '@prisma/client';

export const unrevokedRefreshSessionWhere: Prisma.RefreshSessionWhereInput = {
  OR: [
    { revokedAt: null },
    { revokedAt: { isSet: false } },
  ],
};
