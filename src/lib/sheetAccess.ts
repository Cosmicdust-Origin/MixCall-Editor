import type { Prisma } from '@prisma/client'

export function editableSheetBy(userId: string): Prisma.CallSheetWhereInput {
  return { OR: [{ userId }, { collaborators: { some: { userId, acceptedAt: { not: null } } } }] }
}

export async function lockSheet(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "CallSheet" WHERE "id" = ${id} FOR UPDATE`
}
